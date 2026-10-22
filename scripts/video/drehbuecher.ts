/**
 * Alle Drehbücher nach Schlüssel. `schluss-a` und `schluss-b` sind
 * die Schlussbild-Varianten der Langfassung einzeln.
 */
import type { Drehbuch } from './drehbuch.ts';
import { AUFTAKT_B, LANG, SCHLUSS_A, SCHLUSS_B, STATION_MARS_SCHLEIFE } from './drehbuch-lang.ts';
import { SHORT_A, SHORT_B_OBEN, SHORT_B_UNTEN } from './drehbuch-short.ts';

export const DREHBUECHER: Record<string, Drehbuch> = {
  'lang': LANG,
  'auftakt-b': AUFTAKT_B,
  'schluss-a': SCHLUSS_A,
  'schluss-b': SCHLUSS_B,
  'station-mars-schleife': STATION_MARS_SCHLEIFE,
  'short-a': SHORT_A,
  'short-b-oben': SHORT_B_OBEN,
  'short-b-unten': SHORT_B_UNTEN,
};
