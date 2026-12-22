import { create } from 'zustand';

/** `demo`: wie man die Demo beendet; `steuern`: wie man sich danach bewegt. */
export type HinweisArt = 'demo' | 'steuern';

interface HinweisZustand {
  art: HinweisArt;
  an: boolean;
  /** Text für Vorleseprogramme: einmal je Demo, nicht bei jeder Mausbewegung. */
  ansage: HinweisArt | null;
  /** Ohne Ausblenden verschwunden: Etwas anderes nimmt seinen Platz ein. */
  sofort: boolean;
}

export const useDemoHinweis = create<HinweisZustand>(() => ({ art: 'demo', an: false, ansage: null, sofort: false }));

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
/** Steht der Hinweis zur Steuerung noch aus? */
let steuernGeplant = false;

export function hinweisAus(): void {
  clearTimeout(uhr);
  steuernGeplant = false;
  useDemoHinweis.setState({ an: false, ansage: null, sofort: false });
}

/** Der Hinweis zur Steuerung, auch ein noch ausstehender, weicht sofort dem, was gerade aufgeht. */
export function steuerhinweisWeicht(): void {
  const { an, art } = useDemoHinweis.getState();
  if (!steuernGeplant && !(an && art === 'steuern')) return;
  hinweisAus();
  useDemoHinweis.setState({ sofort: true });
}

/** Blendet den Hinweis ein; steht er schon, verlängert sich nur seine Zeit (jede Mausbewegung meldet ihn neu). */
export function hinweisZeigen(art: HinweisArt, dauerMs: number, ansagen = true): void {
  const steht = useDemoHinweis.getState();
  const jetzt = Date.now();
  bisMs = steht.an && steht.art === art ? Math.max(bisMs, jetzt + dauerMs) : jetzt + dauerMs;
  clearTimeout(uhr);
  steuernGeplant = false;
  uhr = setTimeout(hinweisAus, bisMs - jetzt);
  if (!steht.an || steht.art !== art) {
    useDemoHinweis.setState({ art, an: true, sofort: false, ...(ansagen ? { ansage: art } : {}) });
  }
}

/** Zeigt den Hinweis erst nach einer Pause; ein anderer Hinweis oder das Ausschalten geht vor. */
export function hinweisSpaeter(art: HinweisArt, nachMs: number, dauerMs: number): void {
  clearTimeout(uhr);
  steuernGeplant = art === 'steuern';
  uhr = setTimeout(() => { hinweisZeigen(art, dauerMs); }, nachMs);
}
