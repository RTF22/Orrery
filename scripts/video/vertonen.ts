/**
 * Vertont ein Drehbuch mit ElevenLabs (Zwischenspeicher unter `.video/ton/`).
 *
 *   node scripts/video/vertonen.ts <name> --sprache de|en [--nur <einstellung>] [--trocken] [--max-zeichen <N>]
 *
 * `--trocken` zählt nur Zeichen: kein Netz, keine Schlüsseldatei. `short-b`
 * vertont `shortBGesamt()`. Nach einem Fehler setzt ein neuer Lauf im
 * Zwischenspeicher fort. Importiert nichts aus `src/`.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Drehbuch, Sprache } from './drehbuch.ts';
import { DREHBUECHER, shortBGesamt } from './drehbuecher.ts';
import { pruefeProjektstamm } from './hilfen.ts';
import { mitZwischenspeicher, schreibeTonlaengen, vertone } from './ton.ts';

// Relativ zum Projektstamm; überschreibbar über ELEVENLABS_SCHLUESSEL_DATEI.
const SCHLUESSEL_DATEI = process.env['ELEVENLABS_SCHLUESSEL_DATEI'] ?? join('..', '..', 'TextME', '.docs', '.elevenlabs_api');
const TON_ORDNER = '.video/ton';
const TONLAENGEN = 'scripts/video/tonlaengen.json';

interface Optionen { name: string; sprache: Sprache; nur?: string; trocken: boolean; maxZeichen: number }

function liesArgumente(args: string[]): Optionen {
  const o: Optionen = { name: '', sprache: 'de', trocken: false, maxZeichen: 2500 };
  let sprache: string | undefined;
  for (let i = 0; i < args.length; i++) {
    const a = args[i]!;
    const wert = (): string => {
      const w = args[++i];
      if (w === undefined) throw new Error(`${a} braucht einen Wert.`);
      return w;
    };
    if (a === '--sprache') sprache = wert();
    else if (a === '--nur') o.nur = wert();
    else if (a === '--trocken') o.trocken = true;
    else if (a === '--max-zeichen') {
      o.maxZeichen = Number(wert());
      if (!Number.isInteger(o.maxZeichen) || o.maxZeichen < 0) throw new Error('--max-zeichen braucht eine ganze Zahl.');
    } else if (a.startsWith('--')) throw new Error(`Unbekannte Option ${a}`);
    else if (o.name === '') o.name = a;
    else throw new Error(`Überzähliges Argument ${a}`);
  }
  if (o.name === '') throw new Error('Aufruf: node scripts/video/vertonen.ts <name> --sprache de|en [--nur <einstellung>] [--trocken] [--max-zeichen <N>]');
  if (sprache !== 'de' && sprache !== 'en') throw new Error('--sprache de|en ist nötig.');
  o.sprache = sprache;
  return o;
}

function buchFuer(name: string): Drehbuch {
  if (name === 'short-b') return shortBGesamt();
  const b = DREHBUECHER[name];
  if (!b) throw new Error(`Unbekanntes Drehbuch „${name}“. Vorhanden: short-b, ${Object.keys(DREHBUECHER).join(', ')}`);
  return b;
}

/** Liest den Schlüssel; die Fehlermeldung nennt den Pfad, nie den Inhalt. */
function leseSchluessel(pfad: string): string {
  try {
    return readFileSync(pfad, 'utf8').trim();
  } catch {
    throw new Error(`Schlüsseldatei nicht lesbar: ${pfad} (anderer Ort über ELEVENLABS_SCHLUESSEL_DATEI).`);
  }
}

async function main(): Promise<void> {
  pruefeProjektstamm(() => readFileSync('package.json', 'utf8'));
  const o = liesArgumente(process.argv.slice(2));
  const buch = buchFuer(o.name);
  if (o.trocken) {
    const liste = mitZwischenspeicher(buch, o.sprache, TON_ORDNER, o.nur);
    for (const x of liste) console.log(`${x.id}: ${x.text.length} Zeichen${x.offen ? '' : ' (im Zwischenspeicher)'}`);
    const summe = liste.reduce((s, x) => s + x.text.length, 0);
    const offen = liste.filter((x) => x.offen).reduce((s, x) => s + x.text.length, 0);
    console.log(`Summe ${buch.id} (${o.sprache}): ${summe} Zeichen gesamt, davon offen ${offen}, Deckel ${o.maxZeichen}${offen > o.maxZeichen ? ' (von den offenen Zeichen überschritten)' : ''}`);
    return;
  }
  const r = await vertone(buch, o.sprache, {
    holen: (url, init) => fetch(url, init),
    schluessel: () => leseSchluessel(SCHLUESSEL_DATEI),
    ordner: TON_ORDNER,
    maxZeichen: o.maxZeichen,
    protokoll: (zeile) => console.log(zeile),
  }, o.nur);
  schreibeTonlaengen(TONLAENGEN, buch, o.sprache, r.aufnahmen);
  console.log(`Fertig: ${r.aufnahmen.size} Aufnahmen, ${r.zeichen} neue Zeichen. Längen in ${TONLAENGEN}.`);
}

main().catch((f: unknown) => {
  console.error(f instanceof Error ? f.message : f);
  process.exit(1);
});
