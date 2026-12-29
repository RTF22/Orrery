/**
 * Bindet beim Bau die Aufnahmen aus public/wissen/ton/ in die Wissensseiten ein. Eine Aufnahme
 * gilt nur, wenn alle Abschnitte der Seite wortgleich passen; sonst liest die Stimme des
 * Browsers. In dist/wissen/ton/ bleiben nur die benutzten MP3-Dateien, damit nichts Veraltetes
 * hochgeladen wird. Aus public/ wird ausschließlich gelesen.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import type { Sprache } from '../doku-bauen.ts';
import { abschnitte } from './abschnitte.ts';

export type Stand = 'mit' | 'ohne' | 'veraltet';

interface Aufnahme {
  datei: string;
  bloecke: { teil: string; text: string; von: number; bis: number }[];
}

/** Die JSON-Datei einer Aufnahme, oder `undefined`, wenn sie unbrauchbar ist. */
function lesen(pfad: string): Aufnahme | undefined {
  try {
    const a = JSON.parse(readFileSync(pfad, 'utf8')) as Aufnahme;
    const gut = typeof a.datei === 'string' && /^[a-z0-9-]+\.mp3$/.test(a.datei) && Array.isArray(a.bloecke) &&
      a.bloecke.every((b) => Number.isFinite(b.von) && Number.isFinite(b.bis));
    return gut ? a : undefined;
  } catch {
    return undefined;
  }
}

export interface Ergebnis {
  html: string;
  stand: Stand;
  /** Benutzte MP3, relativ zum Tonordner: `<sprache>/<datei>`. */
  ton?: string;
}

/**
 * Ergänzt die Seite um Dateipfad und Zeiten der Abschnitte. `tonOrdner` ist der Ordner mit den
 * Unterordnern je Sprache, `tonAdresse` der Weg dorthin von der Seite aus.
 */
export function einbinden(html: string, name: string, sprache: Sprache, tonOrdner: string, tonAdresse: string): Ergebnis {
  const json = join(tonOrdner, sprache, `${name}.json`);
  if (!existsSync(json)) return { html, stand: 'ohne' };
  const aufnahme = lesen(json);
  if (aufnahme === undefined || !existsSync(join(tonOrdner, sprache, aufnahme.datei))) return { html, stand: 'veraltet' };
  const seite = abschnitte(html);
  const passt = seite.length === aufnahme.bloecke.length &&
    seite.every((a, i) => a.text === aufnahme.bloecke[i]!.text && a.teil === aufnahme.bloecke[i]!.teil);
  if (!passt) return { html, stand: 'veraltet' };
  const daten = JSON.stringify({
    datei: `${tonAdresse}/${sprache}/${aufnahme.datei}`,
    zeiten: aufnahme.bloecke.map((b) => [b.von, b.bis]),
  }).replace(/</g, '\\u003c');
  return {
    // Funktion statt Zeichenkette: `$` in den Daten bliebe sonst nicht wörtlich.
    html: html.replace('</main>', () => `</main>\n<script type="application/json" id="vorlesen-aufnahme">${daten}</script>`),
    stand: 'mit',
    ton: `${sprache}/${aufnahme.datei}`,
  };
}

const dateien = (ordner: string): string[] =>
  readdirSync(ordner, { withFileTypes: true }).flatMap((e) =>
    (e.isDirectory() ? dateien(join(ordner, e.name)) : [join(ordner, e.name)]));

/** Kopiert die benutzten Aufnahmen nach `ziel` und entfernt dort alles andere. */
export function tonAufraeumen(quelle: string, ziel: string, benutzt: ReadonlySet<string>): void {
  for (const ton of benutzt) {
    mkdirSync(dirname(join(ziel, ton)), { recursive: true });
    copyFileSync(join(quelle, ton), join(ziel, ton));
  }
  if (!existsSync(ziel)) return;
  for (const datei of dateien(ziel)) {
    if (!benutzt.has(relative(ziel, datei).replaceAll('\\', '/'))) rmSync(datei);
  }
  for (const e of readdirSync(ziel)) {
    if (readdirSync(join(ziel, e)).length === 0) rmSync(join(ziel, e), { recursive: true });
  }
  if (readdirSync(ziel).length === 0) rmSync(ziel, { recursive: true });
}
