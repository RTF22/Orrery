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
  /** Pixelfaktor der 3D-Leinwand; ohne Angabe wieder der volle Gerätefaktor. Im Entwurf ohne Wirkung. */
  setzeLeinwand(faktor?: number): Promise<void>;
  bild(pfad: string): Promise<void>;
  schliessen(): Promise<void>;
}

/** Ein Bild bei 30 Bildern/s in Millisekunden. */
const BILDMS = 1000 / 30;
/** So viele Schritte muss der Texturstand unverändert bleiben (1 s virtuell). */
const STABIL = 30;
const MAX_SCHRITTE = 900;

/**
 * Kleine Leiste (`src/ui/Minileiste.tsx`) und Hinweiszeile der Finsternisse
 * (`src/ui/EreignisHinweis.tsx`). Sie werden per Stil versteckt und deshalb nicht mehr geprüft.
 */
const LEISTE = '.minileiste, .ereignis-hinweis';
/** Vorhang beim Laden und Fläche der Blenden: Die Aufnahme setzt den Zustand selbst und blendet im Schnitt. */
const ABDUNKLUNG = '.vorhang, .blende';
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

/**
 * Lage der Chrome-Fenster: linker Monitor, die Sprachen nebeneinander. Fehlt dort ein Monitor, holt
 * Chrome das Fenster selbst ins Bild. Andere Lage über ORRERY_FENSTER, z. B. `40,40`.
 */
const fensterLage = (sprache?: Sprache): string => process.env['ORRERY_FENSTER'] ?? (sprache === 'en' ? '-1800,40' : '-2500,40');

export async function oeffneSitzung(o: SitzungsOptionen): Promise<Sitzung> {
  const basisUrl = o.basisUrl ?? STANDARD_BASIS_URL;
  try {
    await fetch(basisUrl, { signal: AbortSignal.timeout(5000) });
  } catch {
    throw new Error(`Entwicklungsserver unter ${basisUrl} nicht erreichbar – bitte \`npm run dev\` starten.`);
  }
  // Stumm: Die App spielt sonst während der ganzen Aufnahme ihre Musik.
  const browser: Browser = await chromium.launch({ channel: 'chrome', headless: false, args: ['--mute-audio', `--window-position=${fensterLage(o.sprache)}`] });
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
  // Mit Link beginnt die App ohne Demo; `ui=off` blendet zugleich die Oberfläche aus.
  await seite.goto(`${basisUrl}#ui=off`);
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
    s['setUi']?.({ hidden: true, demoBeiRuhe: false });
    s['setCinema']?.({ running: false, pauseOnInput: false });
    s['setTime']?.({ paused: true });
  });
  const faktor = o.geraetefaktor ?? 1;
  // Der Pixeldeckel der Stufe „high“ (2,0) würde die Leinwand begrenzen: anheben, dann die Stufe
  // aus- und einschalten, damit die Schleife in `main.tsx` den Deckel neu setzt.
  let leinwand = 0;
  const setzeLeinwand = async (wunsch: number = faktor): Promise<void> => {
    const neu = Math.min(wunsch, faktor);
    if (o.geraet === 'a55' || faktor <= 2 || neu === leinwand) return;
    await seite.evaluate(async ({ basis, f }) => {
      const q = await import(/* @vite-ignore */ `${basis}src/app/quality.ts`) as { QUALITY_SETTINGS: Record<string, { pixelRatioCap: number }> };
      q.QUALITY_SETTINGS['high']!.pixelRatioCap = f;
      const st = (window as unknown as { store: { setState(p: unknown): void } }).store;
      st.setState({ quality: { tier: 'medium' } });
      (window as unknown as { __aufnahme: { schritt(x: number): number } }).__aufnahme.schritt(34);
      st.setState({ quality: { tier: 'high' } });
      (window as unknown as { __aufnahme: { schritt(x: number): number } }).__aufnahme.schritt(34);
      (window as unknown as { __aufnahme: { schritt(x: number): number } }).__aufnahme.schritt(34);
    }, { basis: basisPfad(basisUrl), f: neu });
    const soll = Math.round(o.breite * neu);
    const ist = await seite.evaluate(() => document.querySelector('canvas')?.width ?? 0);
    if (ist !== soll) throw new Error(`Pixeldeckel nicht gesetzt (Leinwand ${ist}, erwartet ${soll})`);
    leinwand = neu;
  };
  await setzeLeinwand();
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
  await seite.addStyleTag({ content: `${LEISTE}, ${ABDUNKLUNG} { display: none !important; }` });

  const schritt = async (ms: number): Promise<void> => {
    await seite.evaluate((m) => (window as unknown as { __aufnahme: { schritt(x: number): number } }).__aufnahme.schritt(m), ms);
  };

  return {
    setzeLeinwand,
    seite,
    basis: basisPfad(basisUrl),
    schritt,
    async warteAufTexturen(ziel) {
      // Auch die übrigen Körper im Bild, der Himmel und die Erdkarten (Wolken, Lichter) sollen fertig sein.
      const mitErde = ziel === 'earth' || ziel === 'moon';
      // Beim Mond ist die Erde oft gar nicht im Bild; dann werden ihre Karten nie geladen.
      const ohneErdeReicht = ziel === 'moon' ? 5 * STABIL : Infinity;
      let letzte = '';
      let breite = 0;
      let gleich = 0;
      for (let i = 0; i < MAX_SCHRITTE; i++) {
        await schritt(BILDMS);
        // Das Laden läuft in echter Zeit; kurz warten, sonst zählt der Lauf nur virtuell.
        await seite.waitForTimeout(20);
        const stand = await seite.evaluate((z) => {
          const w = window as unknown as { texturStand(): Record<string, number>; himmelStand(): unknown; erdkartenStand(): number };
          const t = w.texturStand();
          return { breite: t[z] ?? 0, erde: w.erdkartenStand(), alles: JSON.stringify([t, w.himmelStand(), w.erdkartenStand()]) };
        }, ziel);
        breite = stand.breite;
        gleich = stand.alles === letzte ? gleich + 1 : 0;
        letzte = stand.alles;
        if (breite > 0 && (!mitErde || stand.erde > 0 || gleich >= ohneErdeReicht) && gleich >= STABIL) return breite;
      }
      throw new Error(`Texturen von „${ziel}“ nach ${MAX_SCHRITTE} Schritten nicht stabil geladen (letzte Breite ${breite}).`);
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
