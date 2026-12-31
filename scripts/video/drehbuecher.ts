/**
 * Alle Drehbücher nach Schlüssel. `schluss-b` ist das Schlussbild der
 * Langfassung einzeln. Die Themen-Videos haben je Sprache eigene Dauern; wer rendert, mischt oder
 * Zeiten ausgibt, holt das Buch mit `drehbuchFuer(name, sprache)`.
 */
import type { Drehbuch, Sprache } from './drehbuch.ts';
import { FRAGE_SHORTS } from './drehbuch-fragen.ts';
import { LANG, SCHLUSS_B } from './drehbuch-lang.ts';
import { GALILEI, SONNENNAEHE } from './drehbuch-januar.ts';
import { JUPITER_MARS } from './drehbuch-jupiter-mars.ts';
import { SOFI_RING, SOFI_TOTAL } from './drehbuch-sofi.ts';
import { SHORT_A, SHORT_B_OBEN, SHORT_B_UNTEN } from './drehbuch-short.ts';
import { marsBuecher } from './drehbuch-mars.ts';
import { mondBuecher } from './drehbuch-mond.ts';
import { riesenBuecher } from './drehbuch-riesen.ts';
import { themenShorts } from './drehbuch-themen.ts';
import { WISSEN } from './drehbuch-wissen.ts';

export const drehbuecherFuer = (sprache: Sprache): Record<string, Drehbuch> => ({
  ...FRAGE_SHORTS,
  ...themenShorts(sprache),
  ...marsBuecher(sprache),
  ...mondBuecher(sprache),
  ...riesenBuecher(sprache),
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
});

/** Die Bücher, deren Dauern nicht von der Sprache abhängen (alle außer den Themen-Videos). */
const FEST = drehbuecherFuer('de');

/** Short B als ein Drehbuch für Texte und Ton: Einstellungen von `short-b-oben`, dann der Schluss aus `short-a`; 540×960. */
export function shortBGesamt(): Drehbuch {
  const oben = FEST['short-b-oben'];
  const schluss = FEST['short-a']?.einstellungen.find((e) => e.id === 'schluss');
  if (!oben || !schluss) throw new Error('short-b braucht short-b-oben und short-a mit Schluss.');
  return { id: 'short-b', breite: 540, hoehe: 960, fps: oben.fps, einstellungen: [...oben.einstellungen, schluss] };
}

/** Das Drehbuch `name` (auch `short-b`) in der Sprache der Ausgabe. */
export function drehbuchFuer(name: string, sprache: Sprache): Drehbuch {
  if (name === 'short-b') return shortBGesamt();
  const alle = drehbuecherFuer(sprache);
  const d = alle[name];
  if (!d) throw new Error(`Unbekanntes Drehbuch „${name}“. Vorhanden: short-b, ${Object.keys(alle).join(', ')}`);
  return d;
}
