/**
 * Die Abschnitte einer Wissensseite, die vorgelesen werden: Titel, „Kurz erklärt“ und
 * „Genauer erklärt“ mit Absätzen und Listenpunkten. Was nicht dazugehört, trägt im HTML das
 * Merkmal `data-stumm` (scripts/wissen-bauen.ts). Die Auswahl folgt sonst dem Vorleseskript
 * der Seiten (scripts/doku-vorlesen.ts), damit beide dieselben Abschnitte bestimmen.
 */
import { JSDOM } from 'jsdom';
import type { Sprache } from '../doku-bauen.ts';
import { uebersichtHtml, wissenSeiteHtml } from '../wissen-bauen.ts';
import { WISSEN_SEITEN } from '../wissen-daten.ts';

export type Art = 'titel' | 'zwischen' | 'absatz' | 'punkt';

/** Titel und die beiden Texte lassen sich in der Wiedergabe getrennt starten. */
export type Teil = 'titel' | 'kurz' | 'genauer';

export interface Abschnitt {
  art: Art;
  /** Die Zwischenüberschrift gehört zu dem Teil, den sie einleitet. */
  teil: Teil;
  /** Sichtbarer Text, Leerraum wie im Vorleseskript zusammengefasst. */
  text: string;
}

export const UEBERSICHT = 'uebersicht';

const BLOECKE = 'h1, h2, h3, h4, p, li, blockquote';

export function abschnitte(html: string): Abschnitt[] {
  const main = new JSDOM(html).window.document.querySelector('main');
  if (main === null) throw new Error('Seite ohne <main>');
  let lauf: Teil = 'kurz';
  return [...main.querySelectorAll(BLOECKE)].flatMap((el): Abschnitt[] => {
    if (el.closest('[data-stumm], table, pre, nav') !== null) return [];
    if (el.tagName === 'BLOCKQUOTE' && el.querySelector('p, li') !== null) return [];
    if (el.tagName === 'P' && el.closest('li') !== null) return [];
    const kopie = el.cloneNode(true) as Element;
    for (const kind of kopie.querySelectorAll('ul, ol, table, pre')) kind.remove();
    const text = (kopie.textContent ?? '').replace(/\s+/g, ' ').trim();
    if (text === '') return [];
    const art: Art = el.tagName === 'H1' ? 'titel' : /^H\d$/.test(el.tagName) ? 'zwischen' : el.tagName === 'LI' ? 'punkt' : 'absatz';
    if (el.id === 'genauer') lauf = 'genauer';
    return [{ art, teil: art === 'titel' ? 'titel' : lauf, text }];
  });
}

/** Kennungen aller vorzulesenden Seiten einer Sprache: die Übersicht, dann die Slugs. */
export const seitenNamen = (sprache: Sprache): string[] => [UEBERSICHT, ...WISSEN_SEITEN.map((s) => s.slug[sprache])];

/** HTML einer Seite, wie der Build es schreibt. Aufruf aus dem Projektstamm. */
export function seitenHtml(name: string, sprache: Sprache): string {
  if (name === UEBERSICHT) return uebersichtHtml(sprache);
  const seite = WISSEN_SEITEN.find((s) => s.slug[sprache] === name);
  if (seite === undefined) throw new Error(`Unbekannte Seite „${name}“`);
  return wissenSeiteHtml(seite, sprache);
}
