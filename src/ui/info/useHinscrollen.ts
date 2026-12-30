import { useEffect } from 'react';
import type { RefObject } from 'react';
import { wenigerBewegung } from '../bewegung';

/**
 * Holt die hervorgehobene Karte ins Bild. `hervorgehoben` trägt einen Vorsatz
 * ('quelle:', 'literatur:'); `karten` führt die Karten ohne ihn.
 */
export function useHinscrollen(
  karten: RefObject<Map<string, HTMLElement>>,
  hervorgehoben: string | null,
  praefix: string,
): void {
  useEffect(() => {
    if (hervorgehoben === null || !hervorgehoben.startsWith(praefix)) return;
    // jsdom kennt scrollIntoView nicht; im Browser ist es immer da.
    karten.current.get(hervorgehoben.slice(praefix.length))?.scrollIntoView?.({ block: 'nearest', behavior: wenigerBewegung() ? 'auto' : 'smooth' });
  }, [karten, hervorgehoben, praefix]);
}
