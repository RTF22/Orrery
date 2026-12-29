/**
 * Die Seiten zum Vorlesen: ihre Kennungen und ihr HTML, wie der Build es schreibt. Die
 * Zerlegung in Abschnitte steht in abschnitte.ts.
 */
import type { Sprache } from '../doku-bauen.ts';
import { uebersichtHtml, wissenSeiteHtml } from '../wissen-bauen.ts';
import { WISSEN_SEITEN } from '../wissen-daten.ts';

export { abschnitte } from './abschnitte.ts';
export type { Abschnitt, Art, Teil } from './abschnitte.ts';

export const UEBERSICHT = 'uebersicht';

/** Kennungen aller vorzulesenden Seiten einer Sprache: die Übersicht, dann die Slugs. */
export const seitenNamen = (sprache: Sprache): string[] => [UEBERSICHT, ...WISSEN_SEITEN.map((s) => s.slug[sprache])];

/** HTML einer Seite, wie der Build es schreibt. Aufruf aus dem Projektstamm. */
export function seitenHtml(name: string, sprache: Sprache): string {
  if (name === UEBERSICHT) return uebersichtHtml(sprache);
  const seite = WISSEN_SEITEN.find((s) => s.slug[sprache] === name);
  if (seite === undefined) throw new Error(`Unbekannte Seite „${name}“`);
  return wissenSeiteHtml(seite, sprache);
}
