import { FANG_PX } from '../render/treffer';
import type { Zeigerart } from '../render/treffer';

/** So kurz nacheinander gelten zwei Tipps an derselben Stelle als Doppelklick. */
export const DOPPELTIPP_MS = 500;

/**
 * Ziel eines Tipps im Bild. Der zweite Tipp eines Doppelklicks meint dasselbe
 * Ziel wie der erste: Die Fahrt hat dann schon begonnen, und unter dem Zeiger
 * liegt inzwischen nichts oder ein anderer Körper.
 */
export function erstelleTippZiel(
  trefferBei: (x: number, y: number, art: Zeigerart) => string | null,
  jetzt: () => number = () => performance.now(),
): (x: number, y: number, art: Zeigerart) => string | null {
  let vorher: { x: number; y: number; ms: number; id: string } | null = null;
  return (x, y, art) => {
    const ms = jetzt();
    const doppelt = vorher !== null && ms - vorher.ms <= DOPPELTIPP_MS
      && Math.hypot(x - vorher.x, y - vorher.y) <= 2 * FANG_PX[art];
    const id = doppelt && vorher !== null ? vorher.id : trefferBei(x, y, art);
    vorher = id === null ? null : { x, y, ms, id };
    return id;
  };
}
