/**
 * Nimmt eine Wissensseite Bild für Bild auf (Einstellung der Art `webseite`). Die Seite bekommt
 * eine virtuelle Uhr: Rollen, CSS-Animationen, Zeitgeber und die Wiedergabe der Vorlese-Aufnahme
 * rücken nur mit `schritt` vor. Zu hören ist dabei nichts, den Ton legt `mischen.ts` an.
 * Quelle ist die gebaute Seite (`npm run build`, dann `npx vite preview --port 4173`).
 * Importiert nichts aus `src/`.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import type { Page } from 'playwright-core';
import type { Einstellung, Sprache, WebseitenAngaben } from './drehbuch.ts';
import { TON_VORLAUF } from './ton.ts';

export const SEITEN_BASIS = 'http://localhost:4173/Orrery/wissen/';

/** Läuft in der Seite und wird als Text eingespritzt: nichts von außerhalb verwenden. */
function installiereFilm(win: Window & typeof globalThis): void {
  const w = win as unknown as Record<string, unknown> & typeof globalThis;
  let zeit = 1000;
  let nummer = 0;
  let bilder = new Map<number, FrameRequestCallback>();
  const wecker = new Map<number, { ab: number; tu: () => void }>();
  win.requestAnimationFrame = (cb): number => { bilder.set(++nummer, cb); return nummer; };
  win.cancelAnimationFrame = (h): void => { bilder.delete(h); };
  win.performance.now = (): number => zeit;
  win.setTimeout = ((cb: () => void, ms = 0): number => { wecker.set(++nummer, { ab: zeit + ms, tu: cb }); return nummer; }) as unknown as typeof win.setTimeout;
  win.clearTimeout = ((h: number): void => { wecker.delete(h); }) as typeof win.clearTimeout;

  // Die Aufnahme zum Vorlesen spielt nur in Gedanken: `currentTime` läuft mit der virtuellen Uhr.
  const spieler = new Map<HTMLMediaElement, { t: number; laeuft: boolean }>();
  const stand = (a: HTMLMediaElement): { t: number; laeuft: boolean } => {
    let s = spieler.get(a);
    if (!s) spieler.set(a, (s = { t: 0, laeuft: false }));
    return s;
  };
  const p = win.HTMLMediaElement.prototype;
  Object.defineProperty(p, 'currentTime', { get(this: HTMLMediaElement) { return stand(this).t; }, set(this: HTMLMediaElement, t: number) { stand(this).t = t; } });
  Object.defineProperty(p, 'paused', { get(this: HTMLMediaElement) { return !stand(this).laeuft; } });
  p.play = function (): Promise<void> { stand(this).laeuft = true; this.dispatchEvent(new Event('play')); return Promise.resolve(); };
  p.pause = function (): void { stand(this).laeuft = false; this.dispatchEvent(new Event('pause')); };

  // Rollen bestimmt allein das Drehbuch.
  const rolle = win.scrollTo.bind(win);
  win.scrollTo = (() => undefined) as typeof win.scrollTo;
  win.scrollBy = (() => undefined) as typeof win.scrollBy;
  win.Element.prototype.scrollIntoView = () => undefined;

  const seit = new Map<Animation, number>();
  // Beendete Animationen mit `fill` bleiben in `getAnimations()` stehen und begännen sonst von vorn.
  const fertig = new WeakSet<Animation>();
  const bewege = (ms: number): void => {
    for (const a of document.getAnimations()) {
      // Vom Rollen getriebene Animationen folgen dem Rollen von selbst.
      if (a.timeline !== document.timeline || fertig.has(a)) continue;
      if (!seit.has(a)) { a.pause(); seit.set(a, 0); }
      const e = a.effect as KeyframeEffect | null;
      if (!e?.target) continue;
      if (a instanceof CSSAnimation) {
        // `animation-play-state` gilt nach dem Anhalten nicht mehr von selbst.
        const stil = getComputedStyle(e.target, e.pseudoElement);
        const i = stil.animationName.split(', ').indexOf(a.animationName);
        const zustaende = stil.animationPlayState.split(', ');
        if (zustaende[Math.max(0, i) % zustaende.length] === 'paused') { a.currentTime = seit.get(a)!; continue; }
      }
      const t = seit.get(a)! + ms;
      seit.set(a, t);
      const ende = Number(e.getComputedTiming().endTime);
      if (Number.isFinite(ende) && t >= ende) { a.finish(); fertig.add(a); seit.delete(a); } else a.currentTime = t;
    }
  };

  const oben = (sel: string, versatz: number): number => {
    if (sel === '') return versatz;
    const e = document.querySelector(sel);
    if (!e) throw new Error(`Nicht auf der Seite: ${sel}`);
    return e.getBoundingClientRect().top + win.scrollY + versatz;
  };
  const glatt = (u: number): number => u * u * (3 - 2 * u);
  const zwischen = <T extends { t: number }>(punkte: T[], t: number): [T, T, number] => {
    let i = 0;
    while (i < punkte.length - 2 && t >= punkte[i + 1]!.t) i += 1;
    const a = punkte[i]!;
    const b = punkte[Math.min(i + 1, punkte.length - 1)]!;
    return [a, b, b.t > a.t ? glatt(Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t)))) : 0];
  };

  let zeiger: HTMLElement | null = null;
  w['__film'] = {
    schritt(ms: number): void {
      zeit += ms;
      for (const [a, s] of spieler) if (s.laeuft) { s.t += (ms / 1000) * a.playbackRate; a.dispatchEvent(new Event('timeupdate')); }
      for (const [h, x] of [...wecker]) if (x.ab <= zeit) { wecker.delete(h); x.tu(); }
      const jetzt = bilder;
      bilder = new Map();
      for (const cb of jetzt.values()) cb(zeit);
      bewege(ms);
    },
    rolle(punkte: { t: number; sel: string; versatz: number }[], t: number): void {
      const [a, b, u] = zwischen(punkte, t);
      const [ya, yb] = [oben(a.sel, a.versatz), oben(b.sel, b.versatz)];
      rolle({ top: Math.max(0, ya + (yb - ya) * u), behavior: 'instant' });
    },
    /** Mauszeiger; `klick` ist der Abstand zum nächsten Klick in Sekunden (negativ: schon geschehen). */
    zeige(punkte: { t: number; sel: string; dx: number; dy: number }[], t: number, klick: number | null): void {
      if (!zeiger) {
        zeiger = document.createElement('div');
        zeiger.style.cssText = 'position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;width:0;height:0';
        zeiger.innerHTML = '<i style="position:absolute;left:-28px;top:-28px;width:56px;height:56px;border-radius:50%;border:3px solid #ffd666;box-sizing:border-box"></i>'
          + '<svg viewBox="0 0 24 24" width="30" height="30" style="position:absolute;left:-4px;top:-2px;filter:drop-shadow(0 2px 4px #000b)"><path d="M3 2l7.5 19 2.6-8 8-2.6z" fill="#fff" stroke="#111" stroke-width="1.4" stroke-linejoin="round"/></svg>';
        document.body.appendChild(zeiger);
      }
      const ort = (q: { sel: string; dx: number; dy: number }): [number, number] => {
        if (q.sel === '') return [q.dx * win.innerWidth, q.dy * win.innerHeight];
        const r = document.querySelector(q.sel)!.getBoundingClientRect();
        return [r.left + r.width * q.dx, r.top + r.height * q.dy];
      };
      const [a, b, u] = zwischen(punkte, t);
      const [[xa, ya], [xb, yb]] = [ort(a), ort(b)];
      zeiger.style.transform = `translate(${xa + (xb - xa) * u}px, ${ya + (yb - ya) * u}px)`;
      const [ring, pfeil] = [zeiger.children[0] as HTMLElement, zeiger.children[1] as HTMLElement];
      const v = klick === null || klick > 0 ? -1 : -klick / 0.5;
      ring.style.opacity = v < 0 || v > 1 ? '0' : String(1 - v);
      ring.style.transform = `scale(${0.3 + 0.9 * Math.max(0, v)})`;
      pfeil.style.transform = klick !== null && Math.abs(klick) < 0.12 ? 'scale(.85)' : 'none';
    },
    schild(o: { text: string; hoehe: number }): void {
      const e = document.createElement('div');
      e.textContent = o.text;
      // Auf dem Handy füllt das Schild fast die Breite, im Querformat gut ein Drittel.
      e.style.cssText = `position:fixed;left:50%;top:${o.hoehe * 100}%;transform:translate(-50%,-50%);z-index:2147483646;white-space:nowrap;pointer-events:none;`
        + `font:600 ${win.innerWidth < 600 ? 32 : 46}px/1.2 "Segoe UI",sans-serif;color:#14100a;background:#ffc861;padding:.22em .7em .32em;border-radius:99px;box-shadow:0 6px 30px #000c`;
      document.body.appendChild(e);
    },
    klicke(sel: string): void {
      const e = document.querySelector<HTMLElement>(sel);
      if (!e) throw new Error(`Nicht auf der Seite: ${sel}`);
      // Verweise nur zeigen, nicht verlassen.
      if (e.closest('a')) e.addEventListener('click', (x) => x.preventDefault(), { once: true });
      e.click();
    },
    tonstelle(sek: number): void { for (const s of spieler.values()) s.t = sek; },
  };
}

interface Film {
  schritt(ms: number): void; rolle(p: unknown, t: number): void; zeige(p: unknown, t: number, k: number | null): void;
  klicke(sel: string): void; tonstelle(s: number): void;
}

export interface Seitenbild {
  /** Spielt die Zeit `t` (Sekunden seit Beginn der Einstellung) ein und schreibt das Bild. */
  bild(t: number, ms: number, pfad: string): Promise<void>;
  schliessen(): Promise<void>;
}

const setze = (seite: Page, a: WebseitenAngaben, t: number, ms: number): Promise<void> => seite.evaluate(([x, zeit, dauer]) => {
  const f = (window as unknown as { __film: Film }).__film;
  const klicks = x.klicks ?? [];
  for (const k of klicks) if (k.t > zeit - dauer / 1000 && k.t <= zeit) f.klicke(k.sel);
  f.schritt(dauer);
  f.rolle(x.weg, zeit);
  if (x.zeiger) {
    const naechster = [...klicks].sort((p, q) => Math.abs(p.t - zeit) - Math.abs(q.t - zeit))[0];
    f.zeige(x.zeiger, zeit, naechster ? naechster.t - zeit : null);
  }
}, [a, t, ms] as const);

/** Öffnet die Seite einer Einstellung `webseite` unsichtbar; `faktor` sind Bildpixel je CSS-Pixel. */
export async function oeffneSeite(e: Einstellung, sprache: Sprache, hoehe: number, faktor: number, aufnahme: 'png' | 'jpeg'): Promise<Seitenbild> {
  const a = e.webseite;
  if (!a) throw new Error(`Einstellung ${e.id}: Angaben zur Webseite fehlen.`);
  const adresse = `${SEITEN_BASIS}${a.pfad[sprache]}`;
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--hide-scrollbars', ...(process.env['ORRERY_GERAET'] === 'cpu' ? ['--disable-gpu'] : [])] });
  try {
    const kontext = await browser.newContext({
      viewport: { width: a.breite, height: hoehe }, deviceScaleFactor: faktor, colorScheme: 'dark', locale: sprache === 'de' ? 'de-DE' : 'en-US',
      ...(a.breite < 600 ? { isMobile: true, hasTouch: true } : {}),
    });
    const seite = await kontext.newPage();
    // Der Werkzeuglauf lässt Funktionsnamen stehen; `__name` gibt es in der Seite nicht.
    await seite.addInitScript({ content: `window.__name = (f) => f; (${installiereFilm.toString()})(window)` });
    const antwort = await seite.goto(adresse, { waitUntil: 'load' }).catch(() => null);
    if (!antwort?.ok()) throw new Error(`${adresse} nicht erreichbar – erst \`npm run build\`, dann \`npx vite preview --port 4173\`.`);
    await seite.evaluate(async () => {
      const bilder = Array.from(document.images);
      for (const b of bilder) { b.loading = 'eager'; b.decoding = 'sync'; }
      await Promise.all(bilder.map((b) => b.decode().catch(() => undefined)));
      await document.fonts.ready;
    });
    const film = (tu: string, x: unknown): Promise<void> => seite.evaluate(([n, y]) => {
      ((window as unknown as { __film: Record<string, (z: unknown) => void> }).__film)[n as string]!(y);
    }, [tu, x] as const);
    if (a.schild) await film('schild', a.schild);
    for (const sel of a.vorab ?? []) {
      await film('klicke', sel);
      for (let i = 0; i < 60; i += 1) await film('schritt', 1000 / 30);
    }
    if (a.vorlesenAb !== undefined) {
      const slug = a.pfad[sprache].split('/')[1]!;
      const ton = JSON.parse(readFileSync(join('public', 'wissen', 'ton', sprache, `${slug}.json`), 'utf8')) as { bloecke: { von: number }[] };
      await film('tonstelle', ton.bloecke[a.vorlesenAb]!.von - TON_VORLAUF - (a.vorlaufSek ?? 0));
    }
    for (let i = 0; i < (a.vorlaufSek ?? 0) * 30; i += 1) await film('schritt', 1000 / 30);
    return {
      async bild(t, ms, pfad) {
        await setze(seite, a, t, ms);
        await seite.screenshot({ path: pfad, animations: 'allow', caret: 'hide', ...(aufnahme === 'jpeg' ? { type: 'jpeg', quality: 95 } : { type: 'png' }) });
      },
      schliessen: () => browser.close(),
    };
  } catch (f) {
    await browser.close();
    throw f;
  }
}
