/**
 * Nimmt die Wissensseiten zum Vorlesen auf. Aufruf aus dem Projektstamm:
 *
 *   npm run vorlesen -- --sprache de [--nur saturn,mond]
 *
 * Für `--sprache en` liegt die Stimme bereit, die englische Sprechfassung fehlt noch.
 *
 * Ablauf: Abschnitte je Seite (texte.ts) → Sprechtext (sprechfassung.ts) → je Abschnitt eine
 * Aufnahme (sprechen.py) → Rückschrift (pruefen.py), Auffälliges mit anderem Startwert bis zu
 * dreimal neu → je Seite eine MP3 und eine JSON-Datei unter public/wissen/ton/<sprache>/.
 * Vorhandene Aufnahmen unter .video/vorlesen/bloecke/ werden wiederverwendet. Außerdem
 * entstehen .video/vorlesen/bericht-<sprache>.txt und die Hörseite .video/vorlesen/index.html.
 *
 * Voraussetzungen: ffmpeg, die Umgebung aus scripts/vorlesen/requirements.txt unter
 * .cache/werkzeuge/qwen-tts/.venv und ein Python mit faster-whisper und num2words
 * (Variable PYTHON, sonst `python`).
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { Sprache } from '../doku-bauen.ts';
import { sprechfassung, satzTeile } from './sprechfassung.ts';
import { abschnitte, seitenHtml, seitenNamen } from './texte.ts';
import type { Abschnitt } from './texte.ts';
import { fuegeZusammen, leseWav, schreibeWav } from './montage.ts';
import { hoerseite } from './hoerseite.ts';
import type { HoerSeite } from './hoerseite.ts';

const MODELL = 'Qwen/Qwen3-TTS-12Hz-1.7B-Base';
/** Referenzton je Sprache: `<name>.wav` und der darin gesprochene Text in `<name>.json`. */
const STIMMEN: Record<Sprache, string> = {
  de: 'scripts/vorlesen/stimmen/de-erzaehler',
  en: 'scripts/vorlesen/stimmen/en-erzaehler',
};
const ARBEIT = '.video/vorlesen';
const VENV_PYTHON = '.cache/werkzeuge/qwen-tts/.venv/Scripts/python.exe';
/** Erste Fassung und bis zu drei neue. */
const VERSUCHE = 4;
const LAUTHEIT = 'I=-18:TP=-1.5:LRA=11';

interface Block extends Abschnitt { sprechtext: string; kennung: string }
interface Befund { ok: boolean; fehler: number; woerter: number; dauer: number; plausibel: boolean; rueck: string; versuch: number }

function argumente(argv: string[]): { sprache: Sprache; namen: string[] } {
  const wert = (flag: string): string | undefined => (argv.includes(flag) ? argv[argv.indexOf(flag) + 1] : undefined);
  const sprache = wert('--sprache');
  if (sprache !== 'de' && sprache !== 'en') throw new Error('Aufruf: npm run vorlesen -- --sprache de|en [--nur saturn,mond]');
  if (sprache === 'en') throw new Error('Englisch geht noch nicht: Die Stimme liegt bereit, die englische Sprechfassung fehlt.');
  const alle = seitenNamen(sprache);
  const namen = wert('--nur')?.split(',') ?? alle;
  const fremd = namen.filter((n) => !alle.includes(n));
  if (fremd.length > 0) throw new Error(`Unbekannte Seiten: ${fremd.join(', ')}`);
  return { sprache, namen };
}

const pruefsumme = (...teile: (string | Buffer)[]): string => {
  const h = createHash('sha256');
  for (const t of teile) h.update(t).update('\0');
  return h.digest('hex');
};

function starte(programm: string, args: string[]): void {
  const lauf = spawnSync(programm, args, { stdio: 'inherit', env: { ...process.env, PYTHONIOENCODING: 'utf-8' } });
  if (lauf.status !== 0) throw new Error(`${programm} ${args.join(' ')} endete mit ${lauf.status ?? lauf.error?.message}`);
}

/** ffmpeg; liefert die Fehlerausgabe, dort steht die Lautheitsmessung. */
function ffmpeg(args: string[]): string {
  const lauf = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-y', ...args], { encoding: 'utf8' });
  if (lauf.status !== 0) throw new Error(`ffmpeg endete mit ${lauf.status}: ${lauf.stderr?.slice(-600)}`);
  return lauf.stderr;
}

/** Zweipassig auf −18 LUFS, mono, 64 kbit/s. */
function alsMp3(wav: string, ziel: string): void {
  const aus = ffmpeg(['-i', wav, '-af', `loudnorm=${LAUTHEIT}:print_format=json`, '-f', 'null', '-']);
  const m = JSON.parse(aus.slice(aus.lastIndexOf('{'), aus.lastIndexOf('}') + 1)) as Record<string, string>;
  const gemessen = `measured_I=${m['input_i']}:measured_TP=${m['input_tp']}:measured_LRA=${m['input_lra']}:measured_thresh=${m['input_thresh']}:offset=${m['target_offset']}`;
  ffmpeg(['-i', wav, '-af', `loudnorm=${LAUTHEIT}:${gemessen}:linear=true`, '-ar', '44100', '-ac', '1', '-b:a', '64k', ziel]);
}

/** Spricht und prüft alle Abschnitte, für die noch keine endgültige Aufnahme vorliegt. */
function aufnehmen(bloecke: Block[], ordner: string, sprache: Sprache): void {
  const referenz = STIMMEN[sprache];
  const fertig = (b: Block): boolean => existsSync(join(ordner, `${b.kennung}.wav`)) && existsSync(join(ordner, `${b.kennung}.json`));
  const befund = (b: Block, v: number): Befund => JSON.parse(readFileSync(join(ordner, `${b.kennung}.v${v}.json`), 'utf8')) as Befund;
  for (let versuch = 0; versuch < VERSUCHE; versuch += 1) {
    const offen = bloecke.filter((b) => !fertig(b));
    if (offen.length === 0) return;
    console.log(`Durchgang ${versuch + 1}: ${offen.length} Abschnitte`);
    const auftrag = join(ARBEIT, 'auftrag.json');
    writeFileSync(auftrag, JSON.stringify({
      modell: MODELL,
      sprache,
      stimme: { wav: resolve(`${referenz}.wav`), text: (JSON.parse(readFileSync(`${referenz}.json`, 'utf8')) as { text: string }).text },
      ordner: resolve(ordner),
      versuch,
      bloecke: offen.map((b) => ({ kennung: b.kennung, teil: b.teil, sprechtext: b.sprechtext, teile: satzTeile(b.sprechtext) })),
    }, null, 1), 'utf8');
    starte(VENV_PYTHON, ['-I', 'scripts/vorlesen/sprechen.py', auftrag]);
    starte(process.env['PYTHON'] ?? 'python', ['-I', 'scripts/vorlesen/pruefen.py', auftrag]);
    for (const b of offen) {
      const fassungen = Array.from({ length: versuch + 1 }, (_, v) => befund(b, v));
      // Beste Fassung: erst eine glaubhafte Dauer, dann die wenigsten Wortfehler.
      const beste = [...fassungen].sort((x, y) => Number(y.plausibel) - Number(x.plausibel) || x.fehler - y.fehler)[0]!;
      if (!beste.ok && versuch + 1 < VERSUCHE) continue;
      copyFileSync(join(ordner, `${b.kennung}.v${beste.versuch}.wav`), join(ordner, `${b.kennung}.wav`));
      writeFileSync(join(ordner, `${b.kennung}.json`), JSON.stringify({ ...beste, sprechtext: b.sprechtext }, null, 1), 'utf8');
    }
  }
}

function main(): void {
  const { sprache, namen } = argumente(process.argv.slice(2));
  const stimme = pruefsumme(readFileSync(`${STIMMEN[sprache]}.wav`), readFileSync(`${STIMMEN[sprache]}.json`));
  const seiten = namen.map((name) => ({
    name,
    bloecke: abschnitte(seitenHtml(name, sprache)).map((a): Block => {
      const sprechtext = sprechfassung(a.text, sprache);
      return { ...a, sprechtext, kennung: pruefsumme(sprechtext, stimme, MODELL).slice(0, 16) };
    }),
  }));
  const ordner = join(ARBEIT, 'bloecke', sprache);
  mkdirSync(ordner, { recursive: true });
  const einmalig = [...new Map(seiten.flatMap((s) => s.bloecke).map((b) => [b.kennung, b])).values()];
  console.log(`${seiten.length} Seiten, ${einmalig.length} Abschnitte, ${einmalig.reduce((s, b) => s + b.sprechtext.length, 0)} Zeichen`);
  const beginn = Date.now();
  aufnehmen(einmalig, ordner, sprache);
  console.log(`Sprechen und Prüfen: ${((Date.now() - beginn) / 60000).toFixed(1)} min`);

  const tonOrdner = join('public', 'wissen', 'ton', sprache);
  mkdirSync(tonOrdner, { recursive: true });
  const meldungen: string[] = [];
  const hoeren: HoerSeite[] = seiten.map(({ name, bloecke }) => {
    const befunde = bloecke.map((b) => JSON.parse(readFileSync(join(ordner, `${b.kennung}.json`), 'utf8')) as Befund);
    const { ton, zeiten } = fuegeZusammen(bloecke.map((b) => ({ art: b.art, teil: b.teil, ton: leseWav(readFileSync(join(ordner, `${b.kennung}.wav`))) })));
    const wav = join(ARBEIT, 'seite.wav');
    const mp3 = join(ARBEIT, 'seite.mp3');
    writeFileSync(wav, schreibeWav(ton));
    alsMp3(wav, mp3);
    const datei = `${name}-${pruefsumme(readFileSync(mp3)).slice(0, 8)}.mp3`;
    const alt = new RegExp(`^${name}-[0-9a-f]{8}\\.mp3$`);
    for (const d of readdirSync(tonOrdner)) if (alt.test(d)) rmSync(join(tonOrdner, d));
    copyFileSync(mp3, join(tonOrdner, datei));
    rmSync(wav);
    rmSync(mp3);
    const dauer = Math.round((ton.werte.length / ton.rate) * 1000) / 1000;
    writeFileSync(join(tonOrdner, `${name}.json`), `${JSON.stringify({
      datei, dauer, bloecke: bloecke.map((b, i) => ({ teil: b.teil, text: b.text, ...zeiten[i]! })),
    }, null, 1)}\n`, 'utf8');
    const hinweise = befunde.map((f) => (f.ok ? '' : `${f.fehler} von ${f.woerter} Wörtern abweichend${f.plausibel ? '' : `, Dauer ${f.dauer.toFixed(1)} s auffällig`}; Rückschrift: ${f.rueck}`));
    hinweise.forEach((h, i) => { if (h !== '') meldungen.push(`${name}, Abschnitt ${i + 1}: ${h}\n  Sprechtext: ${bloecke[i]!.sprechtext}`); });
    console.log(`${name}: ${datei}, ${dauer.toFixed(1)} s`);
    return {
      titel: bloecke[0]!.text,
      datei,
      dauer,
      abschnitte: bloecke.map((b, i) => ({ text: b.text, sprechtext: b.sprechtext, von: zeiten[i]!.von, befund: hinweise[i]! })),
    };
  });
  const bericht = join(ARBEIT, `bericht-${sprache}.txt`);
  writeFileSync(bericht, [`${seiten.length} Seiten, ${meldungen.length} Abschnitte über der Grenze`, ...meldungen].join('\n\n') + '\n', 'utf8');
  writeFileSync(join(ARBEIT, 'index.html'), hoerseite(hoeren, `../../public/wissen/ton/${sprache}`), 'utf8');
  console.log(`Bericht: ${bericht} (${meldungen.length} Meldungen), Hörseite: ${join(ARBEIT, 'index.html')}`);
}

try {
  main();
} catch (fehler) {
  console.error(fehler instanceof Error ? fehler.message : fehler);
  process.exitCode = 1;
}
