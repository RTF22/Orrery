import { create } from 'zustand';

/** `demo`: wie man die Demo beendet; `steuern`: wie man sich danach bewegt. */
export type HinweisArt = 'demo' | 'steuern';

interface HinweisZustand {
  art: HinweisArt;
  an: boolean;
  /** Text für Vorleseprogramme: einmal je Demo, nicht bei jeder Mausbewegung. */
  ansage: HinweisArt | null;
}

export const useDemoHinweis = create<HinweisZustand>(() => ({ art: 'demo', an: false, ansage: null }));

/** Standzeiten der Hinweise in Millisekunden. */
export const HINWEIS_START_MS = 5000;
export const HINWEIS_MAUS_MS = 2500;
export const HINWEIS_STEUERN_MS = 6000;
/** So lange muss der Hinweis zur Steuerung zu sehen sein, bis er als gesehen gilt. */
export const HINWEIS_GESEHEN_MS = 1500;
/** So lange nach dem Aufwachen erscheint der Hinweis zur Steuerung. */
export const HINWEIS_STEUERN_NACH_MS = 900;

let uhr: ReturnType<typeof setTimeout> | undefined;
let bisMs = 0;

export function hinweisAus(): void {
  clearTimeout(uhr);
  useDemoHinweis.setState({ an: false, ansage: null });
}

/** Blendet den Hinweis ein; steht er schon, verlängert sich nur seine Zeit (jede Mausbewegung meldet ihn neu). */
export function hinweisZeigen(art: HinweisArt, dauerMs: number, ansagen = true): void {
  const steht = useDemoHinweis.getState();
  const jetzt = Date.now();
  bisMs = steht.an && steht.art === art ? Math.max(bisMs, jetzt + dauerMs) : jetzt + dauerMs;
  clearTimeout(uhr);
  uhr = setTimeout(hinweisAus, bisMs - jetzt);
  if (!steht.an || steht.art !== art) useDemoHinweis.setState(ansagen ? { art, an: true, ansage: art } : { art, an: true });
}

/** Zeigt den Hinweis erst nach einer Pause; ein anderer Hinweis oder das Ausschalten geht vor. */
export function hinweisSpaeter(art: HinweisArt, nachMs: number, dauerMs: number): void {
  clearTimeout(uhr);
  uhr = setTimeout(() => { hinweisZeigen(art, dauerMs); }, nachMs);
}
