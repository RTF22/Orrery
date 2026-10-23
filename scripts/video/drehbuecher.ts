/**
 * Alle Drehbücher nach Schlüssel. `schluss-b` ist das Schlussbild der
 * Langfassung einzeln.
 */
import type { Drehbuch } from './drehbuch.ts';
import { LANG, SCHLUSS_B } from './drehbuch-lang.ts';
import { SHORT_A, SHORT_B_OBEN, SHORT_B_UNTEN } from './drehbuch-short.ts';

export const DREHBUECHER: Record<string, Drehbuch> = {
  'lang': LANG,
  'schluss-b': SCHLUSS_B,
  'short-a': SHORT_A,
  'short-b-oben': SHORT_B_OBEN,
  'short-b-unten': SHORT_B_UNTEN,
};
