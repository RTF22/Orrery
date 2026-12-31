/**
 * Alle Drehbücher nach Schlüssel. `schluss-b` ist das Schlussbild der
 * Langfassung einzeln.
 */
import type { Drehbuch } from './drehbuch.ts';
import { FRAGE_SHORTS } from './drehbuch-fragen.ts';
import { LANG, SCHLUSS_B } from './drehbuch-lang.ts';
import { GALILEI, SONNENNAEHE } from './drehbuch-januar.ts';
import { JUPITER_MARS } from './drehbuch-jupiter-mars.ts';
import { SOFI_RING, SOFI_TOTAL } from './drehbuch-sofi.ts';
import { SHORT_A, SHORT_B_OBEN, SHORT_B_UNTEN } from './drehbuch-short.ts';
import { MARS_BUECHER } from './drehbuch-mars.ts';
import { THEMEN_SHORTS } from './drehbuch-themen.ts';
import { WISSEN } from './drehbuch-wissen.ts';

export const DREHBUECHER: Record<string, Drehbuch> = {
  ...FRAGE_SHORTS,
  ...THEMEN_SHORTS,
  ...MARS_BUECHER,
  'galilei': GALILEI,
  'jupiter-mars': JUPITER_MARS,
  'lang': LANG,
  'schluss-b': SCHLUSS_B,
  'short-a': SHORT_A,
  'short-b-oben': SHORT_B_OBEN,
  'short-b-unten': SHORT_B_UNTEN,
  'sofi-ring': SOFI_RING,
  'sofi-total': SOFI_TOTAL,
  'sonnennaehe': SONNENNAEHE,
  'wissen': WISSEN,
};

/** Short B als ein Drehbuch für Texte und Ton: Einstellungen von `short-b-oben`, dann der Schluss aus `short-a`; 540×960. */
export function shortBGesamt(): Drehbuch {
  const oben = DREHBUECHER['short-b-oben'];
  const schluss = DREHBUECHER['short-a']?.einstellungen.find((e) => e.id === 'schluss');
  if (!oben || !schluss) throw new Error('short-b braucht short-b-oben und short-a mit Schluss.');
  return { id: 'short-b', breite: 540, hoehe: 960, fps: oben.fps, einstellungen: [...oben.einstellungen, schluss] };
}
