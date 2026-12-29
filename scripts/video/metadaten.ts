/**
 * Metadaten für die YouTube-Beschreibung: Kapitel mit Zeitmarken und je Kapitel
 * ein Link „Diese Szene selbst öffnen“ auf orrery3d.de.
 *
 *   node scripts/video/metadaten.ts <name> --sprache de|en
 *
 * Gibt je Kapitel eine Zeile „M:SS Titel“ aus, darunter (eingerückt) den Link,
 * falls es einen gibt. Die Links tragen Datum, Körper und Sprache, keine
 * Kameraposition. Importiert nichts aus `src/`.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Drehbuch, Einstellung, Sprache } from './drehbuch.ts';
import { startzeiten } from './drehbuch.ts';
import { DREHBUECHER, shortBGesamt } from './drehbuecher.ts';
import { pruefeProjektstamm } from './hilfen.ts';

const ADRESSE = 'https://orrery3d.de/';
const MS_JE_TAG = 86400000;
const JD_UNIX_NULL = 2440587.5;

function zweistellig(n: number): string {
  return String(n).padStart(2, '0');
}

/** Julianisches Datum als „JJJJ-MM-TTTHH:MMZ“ (UTC), auf die Minute gerundet. */
export function jdZuIso(jd: number): string {
  const minuten = Math.round(((jd - JD_UNIX_NULL) * MS_JE_TAG) / 60000);
  const d = new Date(minuten * 60000);
  return `${String(d.getUTCFullYear()).padStart(4, '0')}-${zweistellig(d.getUTCMonth() + 1)}-${zweistellig(d.getUTCDate())}`
    + `T${zweistellig(d.getUTCHours())}:${zweistellig(d.getUTCMinutes())}Z`;
}

function zeitmarke(sekunden: number): string {
  const s = Math.floor(sekunden);
  return `${Math.floor(s / 60)}:${zweistellig(s % 60)}`;
}

/** Eine Zeile „M:SS Titel“ je Einstellung mit Kapitel; die erste liegt bei 0:00. */
export function kapitelAus(d: Drehbuch, sprache: Sprache): string {
  const starts = startzeiten(d);
  const zeilen: string[] = [];
  d.einstellungen.forEach((e, i) => {
    if (e.kapitel) zeilen.push(`${zeitmarke(starts[i] ?? 0)} ${e.kapitel[sprache]}`);
  });
  return zeilen.join('\n');
}

/** Link auf die Szene: Kamera und Himmel über Datum und Körper, Szene über ihre Kennung, Webseite über ihre Adresse, Schluss ohne Link. */
export function deeplinkFuer(e: Einstellung, sprache: Sprache): string | null {
  if (e.art === 'schluss') return null;
  if (e.art === 'webseite') return e.webseite ? `${ADRESSE}wissen/${e.webseite.pfad[sprache]}` : null;
  if (e.art === 'szene') return e.szene ? `${ADRESSE}#scene=${e.szene.id}&lang=${sprache}` : null;
  const ziel = e.art === 'himmel' ? e.himmel?.ziel : e.punkte?.[0]?.ziel;
  if (!ziel) return null;
  return `${ADRESSE}#date=${jdZuIso(e.jdStart)}&body=${ziel}&lang=${sprache}`;
}

/** Kapitelzeilen, darunter eingerückt der Link (falls vorhanden). */
function ausgabeFuer(d: Drehbuch, sprache: Sprache): string {
  const starts = startzeiten(d);
  const zeilen: string[] = [];
  d.einstellungen.forEach((e, i) => {
    if (!e.kapitel) return;
    zeilen.push(`${zeitmarke(starts[i] ?? 0)} ${e.kapitel[sprache]}`);
    const link = deeplinkFuer(e, sprache);
    if (link) zeilen.push(`    ${link}`);
  });
  return zeilen.join('\n');
}

function main(): void {
  pruefeProjektstamm(() => readFileSync('package.json', 'utf8'));
  const args = process.argv.slice(2);
  let name = '';
  let sprache: string | undefined;
  for (let i = 0; i < args.length; i++) {
    const a = args[i]!;
    if (a === '--sprache') {
      sprache = args[++i];
      if (sprache === undefined) throw new Error('--sprache braucht einen Wert.');
    } else if (a.startsWith('--')) throw new Error(`Unbekannte Option ${a}`);
    else if (name === '') name = a;
    else throw new Error(`Überzähliges Argument ${a}`);
  }
  if (name === '') throw new Error('Aufruf: node scripts/video/metadaten.ts <name> --sprache de|en');
  if (sprache !== 'de' && sprache !== 'en') throw new Error('--sprache de|en ist nötig.');
  const buch = name === 'short-b' ? shortBGesamt() : DREHBUECHER[name];
  if (!buch) throw new Error(`Unbekanntes Drehbuch „${name}“. Vorhanden: short-b, ${Object.keys(DREHBUECHER).join(', ')}`);
  console.log(ausgabeFuer(buch, sprache));
}

// Nur beim direkten Aufruf starten, nicht beim Import.
if (process.argv[1] !== undefined && fileURLToPath(import.meta.url) === process.argv[1]) {
  try {
    main();
  } catch (f: unknown) {
    console.error(f instanceof Error ? f.message : f);
    process.exit(1);
  }
}
