import { useLayoutEffect } from 'react';
import type { RefObject } from 'react';
import { easeInOutCubic } from './tween';
import { wenigerBewegung } from './bewegung';
import { blendeDunkel } from './blende';

/**
 * Bildmitte: Der offene Infotext verdeckt einen Teil des Bildes; das Bild
 * rückt so weit, dass seine Mitte in der freien Fläche liegt. Der Infotext
 * meldet hier seinen Platz, die Bildschleife (app/main.tsx) reicht den
 * gezeigten Versatz je Bild an `RenderContext.setBildmitte`.
 */

/** Dauer der Verschiebung beim Öffnen und Schließen. */
export const BILDMITTE_MS = 700;

/** Versatz der Bildmitte in CSS-Pixeln: nach rechts und nach unten. */
export interface Versatz { x: number; y: number }

/** Wo der Infotext steht: Spalte rechts, Bogen unten (Hochformat) oder links (Querformat). */
export type InfoLage = 'rechts' | 'unten' | 'links';

const NULL: Versatz = { x: 0, y: 0 };

/** Versatz von der Fenstermitte zur Mitte der Fläche, die neben dem Kasten frei bleibt. */
export function versatzFuer(
  lage: InfoLage, kasten: { links: number; oben: number; breite: number }, fenster: { breite: number; hoehe: number },
): Versatz {
  switch (lage) {
    case 'rechts': return { x: (kasten.links - fenster.breite) / 2, y: 0 };
    case 'unten': return { x: 0, y: (kasten.oben - fenster.hoehe) / 2 };
    case 'links': return { x: (kasten.links + kasten.breite) / 2, y: 0 };
  }
}

let gemeldet: { lage: InfoLage | null; versatz: Versatz } = { lage: null, versatz: NULL };
let gesperrt = false;
/** Steht die Oberfläche? Bis dahin gilt eine Meldung ohne Übergang. */
let geladen = false;
let von: Versatz = NULL;
let ziel: Versatz = NULL;
let zielLage: InfoLage | null = null;
let startMs = Number.NEGATIVE_INFINITY;

function fuehre(jetztMs: number): void {
  const lage = gesperrt ? null : gemeldet.lage;
  // Nur Öffnen, Schließen und ein Wechsel der Seite gleiten. Ändert der offene
  // Infotext seine Größe (Griff, Fenster), folgt das Bild sofort; ebenso im
  // Dunkel einer Blende.
  if (lage !== zielLage) {
    von = bildmitteBei(jetztMs);
    startMs = !geladen || wenigerBewegung() || blendeDunkel() ? Number.NEGATIVE_INFINITY : jetztMs;
    zielLage = lage;
  }
  ziel = lage === null ? NULL : gemeldet.versatz;
}

/** Meldet den Platz des Infotexts; `null`: Es gibt keinen, der das Bild verschiebt. */
export function bildmitteMelden(lage: InfoLage | null, versatz: Versatz = NULL, jetztMs = performance.now()): void {
  gemeldet = { lage, versatz };
  fuehre(jetztMs);
}

/** Die Oberfläche steht: Ab jetzt gleitet das Bild beim Öffnen und Schließen. */
export function bildmitteGeladen(): void {
  geladen = true;
}

/** Hält die Verschiebung auf null, gleich was gemeldet ist; danach gilt wieder die Meldung. */
export function bildmitteSperren(an: boolean, jetztMs = performance.now()): void {
  gesperrt = an;
  fuehre(jetztMs);
}

/** Gezeigter Versatz zu diesem Zeitpunkt. */
export function bildmitteBei(jetztMs: number): Versatz {
  const t = Math.min(Math.max((jetztMs - startMs) / BILDMITTE_MS, 0), 1);
  if (t >= 1) return ziel;
  const k = easeInOutCubic(t);
  return { x: von.x + (ziel.x - von.x) * k, y: von.y + (ziel.y - von.y) * k };
}

/** Versatz, auf den das Bild zuläuft oder in dem es ruht. */
export const bildmitteZiel = (): Versatz => ziel;

/** Für Tests: alles vergessen. */
export function bildmitteZuruecksetzen(): void {
  gemeldet = { lage: null, versatz: NULL };
  gesperrt = false;
  geladen = false;
  von = NULL;
  ziel = NULL;
  zielLage = null;
  startMs = Number.NEGATIVE_INFINITY;
}

/**
 * Lage im Fenster ohne Transformation: getBoundingClientRect läge während der
 * Einblendung daneben.
 */
function kastenVon(el: HTMLElement): { links: number; oben: number; breite: number } {
  let links = 0;
  let oben = 0;
  for (let e: Element | null = el; e instanceof HTMLElement; e = e.offsetParent) {
    links += e.offsetLeft;
    oben += e.offsetTop;
  }
  return { links, oben, breite: el.offsetWidth };
}

/**
 * Meldet den Platz des Infotexts, solange er im Bild ist; `lage` null: Er ist
 * zu oder verschiebt das Bild nicht (Kino). Hängt die Oberfläche aus, geht
 * das Bild zurück in die Fenstermitte.
 */
export function useBildmitte(ref: RefObject<HTMLElement | null>, lage: InfoLage | null): void {
  useLayoutEffect(() => {
    const el = ref.current;
    if (lage === null || el === null) return;
    const messen = (): void => {
      bildmitteMelden(lage, versatzFuer(lage, kastenVon(el), { breite: window.innerWidth, hoehe: window.innerHeight }));
    };
    messen();
    window.addEventListener('resize', messen);
    const waechter = typeof ResizeObserver === 'function' ? new ResizeObserver(messen) : null;
    waechter?.observe(el);
    return () => {
      window.removeEventListener('resize', messen);
      waechter?.disconnect();
      bildmitteMelden(null);
    };
  }, [ref, lage]);
}
