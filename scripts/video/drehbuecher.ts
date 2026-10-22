/**
 * Alle Drehbücher nach Schlüssel. Die Schlussbilder `schluss-a` und
 * `schluss-b` kommen mit der Zusammensetzung dazu.
 */
import type { Drehbuch } from './drehbuch.ts';
import { AUFTAKT_B, LANG, STATION_MARS_SCHLEIFE } from './drehbuch-lang.ts';
import { SHORT_A, SHORT_B_OBEN, SHORT_B_UNTEN } from './drehbuch-short.ts';

export const DREHBUECHER: Record<string, Drehbuch> = {
  'lang': LANG,
  'auftakt-b': AUFTAKT_B,
  'station-mars-schleife': STATION_MARS_SCHLEIFE,
  'short-a': SHORT_A,
  'short-b-oben': SHORT_B_OBEN,
  'short-b-unten': SHORT_B_UNTEN,
};
