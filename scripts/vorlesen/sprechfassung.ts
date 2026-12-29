/**
 * Macht aus dem sichtbaren Text einer Wissensseite den gesprochenen: Zahlen, Einheiten, Zeichen
 * und Abkürzungen ausgeschrieben, dazu Schreibweisen gegen Aussprachefehler. Der Sinn ändert
 * sich nie; der Text der Seite bleibt, wie er ist. Die Regeln je Sprache stehen in
 * sprechfassung-de.ts und sprechfassung-en.ts.
 */
import type { Sprache } from '../doku-bauen.ts';
import { LAUTSCHRIFT_DE, sprichDeutsch } from './sprechfassung-de.ts';
import { LAUTSCHRIFT_EN, sprichEnglisch } from './sprechfassung-en.ts';

const REGELN: Record<Sprache, (text: string) => string> = { de: sprichDeutsch, en: sprichEnglisch };

export function sprechfassung(text: string, sprache: Sprache = 'de'): string {
  let t = REGELN[sprache](text.replace(/\s+/g, ' ').trim());
  // Ein gerades Zeichen als Schlusszeichen kommt in den Texten vor.
  t = t.replace(/"/g, '“').replace(/ {2,}/g, ' ');
  // Ohne Satzzeichen am Ende bleibt die Stimme bei Titeln in der Schwebe.
  return /[.!?:;,]["“”)]*$/.test(t) ? t : `${t}.`;
}

/** Lautschrift als [Muster, Ersatz] für pruefen.py; der Ersatz `$&` buchstabiert den Treffer. */
export const lautschrift = (sprache: Sprache): [string, string][] =>
  (sprache === 'de' ? LAUTSCHRIFT_DE : LAUTSCHRIFT_EN).map(([muster, ersatz]) => [muster.source, ersatz]);

/** Zerlegt einen langen Sprechtext an Satzgrenzen; ein einzelner Satz bleibt ganz. */
export function satzTeile(text: string, hoechstens = 450): string[] {
  const saetze = text.split(/(?<=[.!?][“”)]?) (?=[„“(]?[A-ZÄÖÜ])/);
  const teile: string[] = [];
  for (const satz of saetze) {
    const letzter = teile.at(-1);
    if (letzter !== undefined && letzter.length + satz.length < hoechstens) teile[teile.length - 1] = `${letzter} ${satz}`;
    else teile.push(satz);
  }
  return teile;
}
