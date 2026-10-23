/**
 * Entwurfs- und Endformat der Videos. Reine Berechnung ohne Laufzeitimporte.
 * Die Endfassung nimmt in `UEBERABTASTUNG`-facher Auflösung auf und mittelt
 * beim Clipbau auf die Ausgabegröße herunter.
 */
import type { Drehbuch } from './drehbuch.ts';

export type Fassung = 'entwurf' | 'ende';

/** Aufnahme in dieser Vielfachen der Ausgabegröße (Mittelung 2×2). */
export const UEBERABTASTUNG = 2;
export const ENDE_FPS = 60;
/** Ausgabebreite der Endfassung je Entwurfsbreite. */
export const ENDBREITE: Readonly<Record<number, number>> = { 960: 2560, 540: 1080 };

export interface Format {
  fassung: Fassung;
  /** CSS-Pixel, wie im Drehbuch. */
  fenster: { breite: number; hoehe: number };
  geraetefaktor: number;
  ausgabe: { breite: number; hoehe: number };
  fps: number;
  aufnahme: 'png' | 'jpeg';
}

/** Rundet auf die nächste gerade Zahl (yuv420p). */
const gerade = (v: number): number => Math.round(v / 2) * 2;

export function formatFuer(d: Pick<Drehbuch, 'breite' | 'hoehe' | 'fps'>, fassung: Fassung): Format {
  const fenster = { breite: d.breite, hoehe: d.hoehe };
  if (fassung === 'entwurf') {
    return { fassung, fenster, geraetefaktor: 1, ausgabe: { ...fenster }, fps: d.fps, aufnahme: 'png' };
  }
  const endBreite = ENDBREITE[d.breite];
  if (endBreite === undefined) throw new Error(`keine Endbreite für ${d.breite}`);
  const skala = endBreite / d.breite;
  return {
    fassung,
    fenster,
    geraetefaktor: skala * UEBERABTASTUNG,
    ausgabe: { breite: endBreite, hoehe: gerade(d.hoehe * skala) },
    fps: ENDE_FPS,
    aufnahme: 'jpeg',
  };
}
