/**
 * Browsersitzung für die Bildaufnahme: ein eigenes Chrome-Fenster mit
 * virtueller Uhr (`zeitsteuerung.ts`) auf dem laufenden Entwicklungsserver.
 * Importiert nichts aus `src/`.
 */
import { chromium } from 'playwright-core';
import type { Browser, Page } from 'playwright-core';
import { STANDARD_BASIS_URL, basisPfad } from './hilfen.ts';
import type { Sprache } from './drehbuch.ts';
import { zeitsteuerungsSkript } from './zeitsteuerung.ts';

export interface SitzungsOptionen {
  breite: number; hoehe: number; geraet?: 'desktop' | 'a55'; basisUrl?: string;
  /** Geräte-Pixelverhältnis des Desktopfensters (Endfassung: Überabtastung, ohne Angabe 1). */
  geraetefaktor?: number;
  /** App-Sprache; ohne Angabe bleibt die der App. */
  sprache?: Sprache;
  /** Bildformat von `bild()`; ohne Angabe PNG. */
  aufnahme?: 'png' | 'jpeg';
}

export interface Sitzung {
  seite: Page;
  /** Pfadteil der Basisadresse (z. B. `/Orrery/`) für Importe in der Seite. */
  basis: string;
  schritt(ms: number): Promise<void>;
  warteAufTexturen(ziel: string): Promise<number>;
  /** `lupeErlaubt`: der Lupenhinweis „Größen überhöht (n×)“ ist dann kein Befund. */
  pruefeOberflaeche(erlaubt: boolean, lupeErlaubt?: boolean): Promise<void>;
  bild(pfad: string): Promise<void>;
  schliessen(): Promise<void>;
}

/** Ein Bild bei 30 Bildern/s in Millisekunden. */
const BILDMS = 1000 / 30;
/** So viele Schritte muss der Texturstand unverändert bleiben (1 s virtuell). */
const STABIL = 30;
const MAX_SCHRITTE = 900;

/**
 * Selektor der kleinen Leiste aus `src/ui/Minileiste.tsx`. Sie wird per Stil
 * versteckt und deshalb nicht mehr geprüft.
 */
const LEISTE = '.minileiste';
/** Hülle aller Panels (`src/ui/App.tsx`); sie fehlt im DOM, solange `ui.hidden` gilt. */
const EBENE = '.ui-ebene';
/**
 * Meldungen der App (Gesten-, Tempo-, Lupenhinweis, Kopfzeile) liegen in
 * `aria-live`-Bereichen oder `role=status`/`alert`; sichtbar ist nur ein
 * Bereich mit Text.
 */
const MELDUNGEN = '[aria-live], [role=status], [role=alert]';
/** Anfang des Lupenhinweises (`himmel.groessenUeberhoeht` in de.ts und en.ts). */
const LUPENHINWEIS = ['Größen überhöht (', 'Sizes exaggerated ('];

export async function oeffneSitzung(o: SitzungsOptionen): Promise<Sitzung> {
  const basisUrl = o.basisUrl ?? STANDARD_BASIS_URL;
  try {
    await fetch(basisUrl, { signal: AbortSignal.timeout(5000) });
  } catch {
    throw new Error(`Entwicklungsserver unter ${basisUrl} nicht erreichbar – bitte \`npm run dev\` starten.`);
  }
  const browser: Browser = await chromium.launch({ channel: 'chrome', headless: false });
  try {
    return await baueSitzung(browser, o, basisUrl);
  } catch (f) {
    await browser.close().catch(() => undefined);
    throw f;
  }
}

async function baueSitzung(browser: Browser, o: SitzungsOptionen, basisUrl: string): Promise<Sitzung> {
  const kontext = await browser.newContext(
    o.geraet === 'a55'
      ? { viewport: { width: 412, height: 915 }, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true }
      : { viewport: { width: o.breite, height: o.hoehe }, deviceScaleFactor: o.geraetefaktor ?? 1 },
  );
  const seite = await kontext.newPage();
  // Sofort nach vorn, sonst drosselt der Browser die Seite.
  await seite.bringToFront();
  await seite.addInitScript({ content: zeitsteuerungsSkript() });
  await seite.goto(basisUrl);
  // Nie mit polling: 'raf' warten: die Seite bekommt keine echten Bilder mehr.
  try {
    await seite.waitForFunction(
      () => (window as unknown as { store?: unknown; texturStand?: unknown }).store !== undefined
        && (window as unknown as { texturStand?: unknown }).texturStand !== undefined,
      undefined,
      { polling: 100, timeout: 60_000 },
    );
  } catch {
    throw new Error('Seite bereit, aber ohne DEV-Hilfen (`window.store`/`texturStand`) – läuft der Server im Entwicklungsmodus?');
  }

  await seite.evaluate(() => {
    const st = (window as unknown as { store: { setState(p: unknown): void; getState(): Record<string, (a: unknown) => void> } }).store;
    st.setState({ quality: { tier: 'high' } });
    const s = st.getState();
    s['setUi']?.({ hidden: true });
    s['setCinema']?.({ running: false, pauseOnInput: false });
    s['setTime']?.({ paused: true });
  });
  const faktor = o.geraetefaktor ?? 1;
  // Der Pixeldeckel der Stufe „high“ (2,0) würde die Leinwand begrenzen: anheben, dann die Stufe
  // aus- und einschalten, damit die Schleife in `main.tsx` den Deckel neu setzt.
  if (o.geraet !== 'a55' && faktor > 2) {
    await seite.evaluate(async ({ basis, f }) => {
      const q = await import(/* @vite-ignore */ `${basis}src/app/quality.ts`) as { QUALITY_SETTINGS: Record<string, { pixelRatioCap: number }> };
      q.QUALITY_SETTINGS['high']!.pixelRatioCap = f;
      const st = (window as unknown as { store: { setState(p: unknown): void } }).store;
      st.setState({ quality: { tier: 'medium' } });
      (window as unknown as { __aufnahme: { schritt(x: number): number } }).__aufnahme.schritt(34);
      st.setState({ quality: { tier: 'high' } });
      (window as unknown as { __aufnahme: { schritt(x: number): number } }).__aufnahme.schritt(34);
      (window as unknown as { __aufnahme: { schritt(x: number): number } }).__aufnahme.schritt(34);
    }, { basis: basisPfad(basisUrl), f: faktor });
    const soll = Math.round(o.breite * faktor);
    const ist = await seite.evaluate(() => document.querySelector('canvas')?.width ?? 0);
    if (ist !== soll) throw new Error(`Pixeldeckel nicht angehoben (Leinwand ${ist}, erwartet ${soll})`);
  }
  if (o.sprache) {
    await seite.evaluate((l) => {
      (window as unknown as { store: { getState(): { setUi(p: unknown): void } } }).store.getState().setUi({ language: l });
    }, o.sprache);
    // Erst nach dem Evaluate schrittweise weiter: Reacts Commit (setSprache in `useSprache`) ist ein Microtask
    // und muss vor dem Bild laufen, das die Beschriftungen der Szene neu setzt.
    await seite.waitForTimeout(100);
    await seite.evaluate(() => (window as unknown as { __aufnahme: { schritt(x: number): number } }).__aufnahme.schritt(34));
    const lang = await seite.evaluate(() => document.documentElement.lang);
    if (lang !== o.sprache) throw new Error(`App-Sprache nicht gesetzt (lang „${lang}“, erwartet „${o.sprache}“)`);
  }
  // Eine offene Karte (Info-Karte beim ersten Besuch) schließen, dann die Leiste verstecken.
  await seite.keyboard.press('Escape');
  await seite.addStyleTag({ content: `${LEISTE} { display: none !important; }` });

  const schritt = async (ms: number): Promise<void> => {
    await seite.evaluate((m) => (window as unknown as { __aufnahme: { schritt(x: number): number } }).__aufnahme.schritt(m), ms);
  };

  return {
    seite,
    basis: basisPfad(basisUrl),
    schritt,
    async warteAufTexturen(ziel) {
      let letzte = -1;
      let gleich = 0;
      for (let i = 0; i < MAX_SCHRITTE; i++) {
        await schritt(BILDMS);
        // Das Laden läuft in echter Zeit; kurz warten, sonst zählt der Lauf nur virtuell.
        await seite.waitForTimeout(20);
        const breite = await seite.evaluate(
          (z) => ((window as unknown as { texturStand(): Record<string, number> }).texturStand()[z] ?? 0),
          ziel,
        );
        gleich = breite === letzte ? gleich + 1 : 0;
        letzte = breite;
        if (breite > 0 && gleich >= STABIL) return breite;
      }
      throw new Error(`Texturen von „${ziel}“ nach ${MAX_SCHRITTE} Schritten nicht stabil geladen (letzte Breite ${letzte}).`);
    },
    async pruefeOberflaeche(erlaubt, lupeErlaubt = false) {
      if (erlaubt) return;
      const befund = await seite.evaluate(({ sel, lupe, ebeneSel }) => {
        const sichtbar = (e: Element): boolean => {
          const r = e.getBoundingClientRect();
          const st = getComputedStyle(e);
          return r.width > 0 && r.height > 0 && st.display !== 'none' && st.visibility !== 'hidden';
        };
        const fremd = (e: Element): boolean => {
          const text = (e.textContent ?? '').trim();
          return sichtbar(e) && text !== '' && !(lupe !== null && e.matches('[role=status]') && lupe.some((a) => text.startsWith(a)));
        };
        return {
          dialog: Array.from(document.querySelectorAll('[role=dialog]')).some(sichtbar),
          meldung: Array.from(document.querySelectorAll(sel)).some(fremd),
          ebene: Array.from(document.querySelectorAll(ebeneSel)).some(sichtbar),
        };
      }, { sel: MELDUNGEN, lupe: lupeErlaubt ? LUPENHINWEIS : null, ebeneSel: EBENE });
      if (befund.dialog) throw new Error('Fremde Oberfläche im Bild: ein Dialog ist sichtbar.');
      if (befund.ebene) throw new Error('Fremde Oberfläche im Bild: die Oberflächenebene ist sichtbar.');
      if (befund.meldung) throw new Error('Fremde Oberfläche im Bild: eine Meldung der App ist sichtbar.');
    },
    async bild(pfad) {
      if (o.aufnahme === 'jpeg') await seite.screenshot({ path: pfad, type: 'jpeg', quality: 95 });
      else await seite.screenshot({ path: pfad, type: 'png' });
    },
    async schliessen() {
      await browser.close();
    },
  };
}
