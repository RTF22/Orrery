/**
 * Übernimmt Aufnahmen, die über den angemeldeten ElevenLabs-Zugang (statt mit
 * einem Schlüssel) entstanden sind, in den Zwischenspeicher `.video/ton/`.
 *
 *   node scripts/video/einlesen.ts <ergebnis.json> …
 *
 * Jede Datei ist die Statusabfrage eines Laufs: `media[]` mit Text, Stimme,
 * Modell, Adresse der mp3 und Wortzeiten. Zugeordnet wird über den Text der
 * Sprechfassung; Stimme und Modell müssen zu `STIMMEN` passen. Vorhandene
 * Aufnahmen bleiben. Danach trägt `vertonen.ts` die Längen ohne neue Anfrage ein.
 */
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { drehbuecherFuer, shortBGesamt } from './drehbuecher.ts';
import { pruefeProjektstamm } from './hilfen.ts';
import type { WortZeit } from './ton.ts';
import { ANFRAGE_ZEIT_MS, STIMMEN, aufnahmeBasis, ausrichtungAusWoertern, mitZwischenspeicher } from './ton.ts';

const TON_ORDNER = '.video/ton';

interface Medium { prompt: string; url: string; model_id: string; voice: { voice_id: string }; words: WortZeit[] }

async function main(): Promise<void> {
  pruefeProjektstamm(() => readFileSync('package.json', 'utf8'));
  const dateien = process.argv.slice(2);
  if (dateien.length === 0) throw new Error('Aufruf: node scripts/video/einlesen.ts <ergebnis.json> …');
  const medien = dateien.flatMap((p) => (JSON.parse(readFileSync(p, 'utf8')) as { media?: Medium[] }).media ?? []);
  let fehlend = 0;
  const DREHBUECHER = drehbuecherFuer('de');
  for (const buch of [DREHBUECHER['lang']!, shortBGesamt(), DREHBUECHER['sofi-ring']!, DREHBUECHER['sofi-total']!, DREHBUECHER['sonnennaehe']!, DREHBUECHER['galilei']!, DREHBUECHER['jupiter-mars']!]) {
    for (const sprache of ['de', 'en'] as const) {
      const s = STIMMEN[sprache];
      for (const x of mitZwischenspeicher(buch, sprache, TON_ORDNER)) {
        const name = `${buch.id}/${x.id} (${sprache})`;
        if (!x.offen) { console.log(`${name}: vorhanden`); continue; }
        const m = medien.find((k) => k.prompt === x.text && k.voice.voice_id === s.stimme && k.model_id === s.modell);
        if (!m) { fehlend++; console.log(`${name}: FEHLT`); continue; }
        const ausrichtung = ausrichtungAusWoertern(x.text, m.words);
        const antwort = await fetch(m.url, { signal: AbortSignal.timeout(ANFRAGE_ZEIT_MS) });
        if (!antwort.ok) throw new Error(`Antwort ${antwort.status} bei ${name}.`);
        const basis = aufnahmeBasis(TON_ORDNER, buch, sprache, x.id, x.text);
        mkdirSync(dirname(basis), { recursive: true });
        writeFileSync(`${basis}.mp3`, Buffer.from(await antwort.arrayBuffer()));
        writeFileSync(`${basis}.json.tmp`, JSON.stringify({ text: x.text, sprache, ausrichtung, kosten: 0 }));
        renameSync(`${basis}.json.tmp`, `${basis}.json`);
        console.log(`${name}: übernommen`);
      }
    }
  }
  if (fehlend > 0) throw new Error(`${fehlend} Aufnahmen fehlen.`);
}

main().catch((f: unknown) => {
  console.error(f instanceof Error ? f.message : f);
  process.exit(1);
});
