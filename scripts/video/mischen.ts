/**
 * Mischt die Stimmen aus dem Zwischenspeicher zur Tonspur eines gerenderten
 * Videos, schreibt die Untertitel aus den echten Tonzeiten und setzt den Ton
 * an das Bild (Bild unverändert kopiert).
 * Aufruf: node scripts/video/mischen.ts <name> --sprache de|en (--runde <N> | --fassung ende) [--musik <datei>]
 * Liest:  <wurzel>/<name>[-<sprache>].mp4 (Ausgabe von rendern.ts), tonlaengen.json, .video/ton/
 * Schreibt nach <wurzel> (.video/runde-<N> oder .video/ende):
 *   <name>-ton-<sprache>.wav, <name>-untertitel-<sprache>.srt (ersetzt die geplante SRT),
 *   <name>-<sprache>-mit-ton.mp4
 * `--musik` legt eine Datei leise unter die Stimme (sie muss so lang sein wie das Video).
 * `short-b` nutzt das zusammengesetzte Drehbuch (`shortBGesamt`).
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { Drehbuch, Sprache } from './drehbuch.ts';
import { gesamtdauer, sprechfassung, startzeiten } from './drehbuch.ts';
import { DREHBUECHER, shortBGesamt } from './drehbuecher.ts';
import { ausgabeName, pruefeProjektstamm, pruefeVideoLaenge, wurzelFuer } from './hilfen.ts';
import { fuehreFfmpegAus } from './schnitt.ts';
import { TON_VORLAUF, alsMessung, aufnahmeBasis, argsMusik, argsMux, argsTonspur, argsTonspurMessung, ladeAufnahme, loudnormJson, srtAusTon, tonplan } from './ton.ts';

const TON_ORDNER = join('.video', 'ton');
const LAENGEN = join('scripts', 'video', 'tonlaengen.json');

interface Optionen { name: string; sprache: Sprache; fassung: 'entwurf' | 'ende'; runde: number; musik?: string }

function liesArgumente(argv: string[]): Optionen {
  const [name, ...rest] = argv;
  const aufruf = 'Aufruf: node scripts/video/mischen.ts <name> --sprache de|en (--runde <N> | --fassung ende) [--musik <datei>]';
  if (!name || name.startsWith('--')) throw new Error(aufruf);
  const wert = (flag: string): string | undefined => {
    const i = rest.indexOf(flag);
    return i < 0 ? undefined : rest[i + 1];
  };
  const sprache = wert('--sprache');
  if (sprache !== 'de' && sprache !== 'en') throw new Error(`--sprache braucht de oder en. ${aufruf}`);
  const fassung = wert('--fassung');
  if (fassung !== undefined && fassung !== 'ende') throw new Error('--fassung braucht ende.');
  const musik = wert('--musik');
  if (rest.includes('--musik') && (!musik || !existsSync(musik))) throw new Error('--musik braucht eine vorhandene Datei.');
  const mitMusik = musik === undefined ? {} : { musik: resolve(musik) };
  const rundeText = wert('--runde');
  if (fassung === 'ende') return { name, sprache, fassung: 'ende', runde: 0, ...mitMusik };
  const runde = Number(rundeText);
  if (rundeText === undefined || !Number.isInteger(runde) || runde < 0) throw new Error(`--runde <N> fehlt. ${aufruf}`);
  return { name, sprache, fassung: 'entwurf', runde, ...mitMusik };
}

function buchFuer(name: string): Drehbuch {
  if (name === 'short-b') return shortBGesamt();
  const d = DREHBUECHER[name];
  if (!d) throw new Error(`Unbekanntes Drehbuch „${name}“. Vorhanden: short-b, ${Object.keys(DREHBUECHER).join(', ')}`);
  return d;
}

/** ffmpeg mit `cwd`; liefert die Fehlerausgabe (dort steht die loudnorm-Messung). */
function ffmpegAusgabe(args: string[], cwd: string): Promise<string> {
  return new Promise((ok, fehler) => {
    const p = spawn('ffmpeg', ['-hide_banner', '-nostats', ...args], { cwd });
    let err = '';
    p.stderr.on('data', (c: Buffer) => { err += c.toString(); });
    p.on('error', fehler);
    p.on('close', (code) => (code === 0 ? ok(err) : fehler(new Error(`ffmpeg endete mit ${code}: ${err.slice(-600)}`))));
  });
}

async function main(): Promise<void> {
  pruefeProjektstamm(() => readFileSync('package.json', 'utf8'));
  const o = liesArgumente(process.argv.slice(2));
  const d = buchFuer(o.name);
  const wurzel = wurzelFuer(o.fassung, o.runde);
  const videoDatei = ausgabeName(o.name, o.sprache);
  if (!existsSync(join(wurzel, videoDatei))) throw new Error(`Video fehlt: ${join(wurzel, videoDatei)} (zuerst rendern.ts).`);

  const gesamt = gesamtdauer(d);
  const laengeVon = (datei: string): number =>
    Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', datei], { encoding: 'utf8' }).trim());
  pruefeVideoLaenge(laengeVon(join(wurzel, videoDatei)), gesamt);
  if (o.musik !== undefined && laengeVon(o.musik) < gesamt) throw new Error(`Musik ist kürzer als das Video (${gesamt.toFixed(1)} s).`);

  const laengen = JSON.parse(readFileSync(LAENGEN, 'utf8')) as Record<string, Partial<Record<Sprache, number>>>;
  const einstellungen = new Map(d.einstellungen.map((e) => [e.id, e]));
  const basisFuer = (id: string): string => aufnahmeBasis(TON_ORDNER, d, o.sprache, id, sprechfassung(einstellungen.get(id)!, o.sprache).trim());
  const plan = tonplan(
    d,
    (id) => (sprechfassung(einstellungen.get(id)!, o.sprache).trim() === '' ? undefined : laengen[`${d.id}/${id}`]?.[o.sprache]),
    (id) => resolve(`${basisFuer(id)}.mp3`),
  );
  const fehlend = plan.filter((p) => !existsSync(p.datei));
  if (fehlend.length > 0) throw new Error(`Aufnahmen fehlen im Zwischenspeicher: ${fehlend.map((p) => p.einstellung).join(', ')}.`);
  const sprechende = d.einstellungen.filter((e) => sprechfassung(e, o.sprache).trim() !== '');
  const ohneLaenge = sprechende.filter((e) => !plan.some((p) => p.einstellung === e.id));
  if (ohneLaenge.length > 0) throw new Error(`Keine Länge in tonlaengen.json für: ${ohneLaenge.map((e) => e.id).join(', ')}.`);

  mkdirSync(wurzel, { recursive: true });
  const wav = `${o.name}-ton-${o.sprache}.wav`;
  const messung = alsMessung(loudnormJson(await ffmpegAusgabe(argsTonspurMessung(plan, gesamt), wurzel)));
  let zweiter = loudnormJson(await ffmpegAusgabe(argsTonspur(plan, gesamt, wav, messung), wurzel));
  // Fällt loudnorm wegen der Spitzen auf `dynamic` zurück (linear risse die Spitzengrenze), unterschießt es das Ziel
  // etwas; dann einmal um die Abweichung nachregeln. Eine höhere LRA ändert daran nichts (gemessen mit 15 und 20).
  const abweichung = Number(zweiter['output_i']) + 14;
  if (Number.isFinite(abweichung) && Math.abs(abweichung) > 0.3) {
    zweiter = loudnormJson(await ffmpegAusgabe(argsTonspur(plan, gesamt, wav, messung, Math.round((-14 - abweichung) * 100) / 100), wurzel));
  }
  console.log(`Lautheit: gemessen ${messung.input_i} LUFS / ${messung.input_tp} dBTP, Normalisierung ${zweiter['normalization_type'] ?? '?'}, danach ${zweiter['output_i'] ?? '?'} LUFS / ${zweiter['output_tp'] ?? '?'} dBTP`);
  console.log(`Tonspur: ${join(wurzel, wav)} (${gesamt.toFixed(2)} s, ${plan.length} Stimmen)`);

  const starts = startzeiten(d);
  const srt = srtAusTon(
    d, o.sprache, (i) => starts[i]! + TON_VORLAUF,
    (i) => ladeAufnahme(basisFuer(d.einstellungen[i]!.id))?.ausrichtung,
  );
  const srtDatei = `${o.name}-untertitel-${o.sprache}.srt`;
  writeFileSync(join(wurzel, srtDatei), srt, 'utf8');
  console.log(`Untertitel: ${join(wurzel, srtDatei)}`);

  let tonDatei = wav;
  if (o.musik !== undefined) {
    tonDatei = `${o.name}-ton-musik-${o.sprache}.wav`;
    await fuehreFfmpegAus(argsMusik(wav, o.musik, gesamt, tonDatei), wurzel);
    console.log(`Mit Musik: ${join(wurzel, tonDatei)}`);
  }

  const mitTon = `${o.name}-${o.sprache}-mit-ton.mp4`;
  await fuehreFfmpegAus(argsMux(videoDatei, tonDatei, mitTon), wurzel);
  console.log(`Fertig: ${join(wurzel, mitTon)}`);
}

main().catch((f: unknown) => {
  console.error(f instanceof Error ? f.message : f);
  process.exit(1);
});
