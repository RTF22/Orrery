/**
 * Legt die Stimme der Videos zu den Wissensseiten im Zwischenspeicher der Tonspur ab. Einstellungen
 * mit `seite` bekommen den passenden Ausschnitt aus der Vorlese-Aufnahme der Wissensseite, die
 * übrigen spricht dieselbe Stimme neu (`scripts/vorlesen/sprechen.py`).
 * Aufruf: node scripts/video/seitenton.ts --sprache de|en [--nur frage-mond] [--ohne-neue]
 * Liest:   public/wissen/ton/<sprache>/, .video/vorlesen/bloecke/<sprache>/
 * Schreibt: .video/ton/<sprache>/<drehbuch>/, tonlaengen.json und fragen-dauern.ts (je Sprache und Höchstwert)
 * `--ohne-neue` lässt die neu zu sprechenden Sätze aus.
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { leseWav, schreibeWav } from '../vorlesen/montage.ts';
import { lautschrift, satzTeile, sprechfassung as vorlesefassung } from '../vorlesen/sprechfassung.ts';
import type { Drehbuch, Einstellung, Sprache } from './drehbuch.ts';
import { sprechfassung } from './drehbuch.ts';
import { FRAGE_SHORTS } from './drehbuch-fragen.ts';
import { marsBuecher } from './drehbuch-mars.ts';
import { mondBuecher } from './drehbuch-mond.ts';
import { riesenBuecher } from './drehbuch-riesen.ts';
import { themenShorts } from './drehbuch-themen.ts';
import { WISSEN } from './drehbuch-wissen.ts';
import { aufnahmeBasis, ausrichtungAusWoertern, schreibeTonlaengen } from './ton.ts';
import type { Aufnahme, WortZeit } from './ton.ts';
import { teileInSaetze } from './untertitel.ts';

const TON_ORDNER = join('.video', 'ton');
const ARBEIT = join('.video', 'vorlesen', 'video');
const LAENGEN = join('scripts', 'video', 'tonlaengen.json');
const DAUERN = join('scripts', 'video', 'fragen-dauern.ts');
const VENV_PYTHON = '.cache/werkzeuge/qwen-tts/.venv/Scripts/python.exe';
/** Stille, die am Rand eines Ausschnitts stehen bleibt. */
const RAND_S = 0.05;
/** So weit neben der gemessenen Wortgrenze wird die leiseste Stelle gesucht. */
const SUCHE_S = 0.25;
const SCHWELLE = 10 ** (-45 / 20);

type Zeiten = [number, number][];
interface Ton { rate: number; werte: Int16Array }

const woerter = (text: string): string[] => text.trim().split(/\s+/);

/** Lautstärke je 10 ms, 0 bis 1. */
function pegel(ton: Ton, von: number, bis: number): { wert: number; s: number }[] {
  const n = Math.floor(ton.rate * 0.01);
  const liste: { wert: number; s: number }[] = [];
  for (let i = Math.max(0, Math.floor(von * ton.rate)); i + n <= Math.min(ton.werte.length, bis * ton.rate); i += n) {
    let summe = 0;
    for (let k = i; k < i + n; k += 1) summe += (ton.werte[k]! / 32768) ** 2;
    liste.push({ wert: Math.sqrt(summe / n), s: i / ton.rate });
  }
  return liste;
}

/** Leiseste Stelle zwischen zwei Wörtern; dort wird geschnitten. */
function schnittstelle(ton: Ton, ende: number, anfang: number): number {
  const fenster = pegel(ton, ende - SUCHE_S, anfang + SUCHE_S);
  // Drei Fenster zusammen, damit kein kurzer Verschlusslaut gewinnt.
  let beste = { wert: Infinity, s: (ende + anfang) / 2 };
  for (let i = 1; i + 1 < fenster.length; i += 1) {
    const wert = fenster[i - 1]!.wert + fenster[i]!.wert + fenster[i + 1]!.wert;
    if (wert < beste.wert) beste = { wert, s: fenster[i]!.s + 0.005 };
  }
  return beste.s;
}

/** Ausschnitt ohne Stille am Rand und sein Beginn in der Quelle. */
function ausschnitt(ton: Ton, von: number, bis: number): { ton: Ton; beginn: number } {
  const laut = pegel(ton, von, bis).filter((p) => p.wert > SCHWELLE);
  if (laut.length === 0) throw new Error(`Nur Stille zwischen ${von.toFixed(2)} und ${bis.toFixed(2)} s.`);
  const beginn = Math.max(von, laut[0]!.s - RAND_S);
  const ende = Math.min(bis, laut.at(-1)!.s + 0.01 + RAND_S);
  return { ton: { rate: ton.rate, werte: ton.werte.slice(Math.round(beginn * ton.rate), Math.round(ende * ton.rate)) }, beginn };
}

/**
 * Zeiten der angezeigten Wörter: Satz k der Anzeige dauert so lange wie Satz k der gesprochenen
 * Fassung, darin verteilen sich die Wörter nach ihrer Länge (gesprochen heißt „3D“ anders).
 */
export function anzeigeZeiten(anzeige: string, gesprochen: string, zeiten: Zeiten): WortZeit[] {
  const [a, g] = [teileInSaetze(anzeige), teileInSaetze(gesprochen)];
  if (a.length !== g.length) throw new Error(`Satzzahl weicht ab: „${anzeige.slice(0, 40)}“`);
  let k = 0;
  return a.flatMap((satz, i) => {
    const n = woerter(g[i]!).length;
    const [von, bis] = [zeiten[k]![0], zeiten[k + n - 1]![1]];
    k += n;
    const liste = woerter(satz);
    const je = (bis - von) / liste.reduce((s, w) => s + w.length, 0);
    let t = von;
    return liste.map((text): WortZeit => ({ text, start: t, end: (t += text.length * je) }));
  });
}

const starte = (programm: string, args: string[]): void => {
  const lauf = spawnSync(programm, args, { stdio: 'inherit', env: { ...process.env, PYTHONIOENCODING: 'utf-8' } });
  if (lauf.status !== 0) throw new Error(`${programm} ${args.join(' ')} endete mit ${lauf.status ?? lauf.error?.message}`);
};

interface Stueck { wav: string; gesprochen: string; von: number; anzahl: number }

/** Fertige Vorlese-Aufnahmen nach gesprochenem Text. */
function vorleseAufnahmen(sprache: Sprache): Map<string, string> {
  const ordner = join('.video', 'vorlesen', 'bloecke', sprache);
  return new Map(readdirSync(ordner).filter((n) => /^[0-9a-f]{16}\.json$/.test(n)).map((n) => [
    (JSON.parse(readFileSync(join(ordner, n), 'utf8')) as { sprechtext: string }).sprechtext, join(ordner, n.replace(/json$/, 'wav')),
  ]));
}

function ausSeite(e: Einstellung, sprache: Sprache, aufnahmen: Map<string, string>): Stueck {
  const { name, abschnitt } = e.seite!;
  const seite = JSON.parse(readFileSync(join('public', 'wissen', 'ton', sprache, `${name[sprache]}.json`), 'utf8')) as { bloecke: { text: string }[] };
  const ganz = vorlesefassung(seite.bloecke[abschnitt]!.text, sprache);
  const wav = aufnahmen.get(ganz);
  if (!wav) throw new Error(`Keine Aufnahme zu ${name[sprache]}, Abschnitt ${abschnitt}.`);
  const teil = vorlesefassung(e.sprechtext[sprache], sprache);
  const stelle = ganz.indexOf(teil);
  if (stelle < 0) throw new Error(`„${teil.slice(0, 50)}“ steht nicht in ${name[sprache]}, Abschnitt ${abschnitt}.`);
  return { wav, gesprochen: teil, von: stelle === 0 ? 0 : woerter(ganz.slice(0, stelle)).length, anzahl: woerter(teil).length };
}

/** Spricht die Sätze ohne Seite; Vorhandenes bleibt liegen. */
function sprichNeu(texte: string[], sprache: Sprache): Map<string, string> {
  const ordner = join(ARBEIT, sprache);
  mkdirSync(ordner, { recursive: true });
  const stimme = `scripts/vorlesen/stimmen/${sprache}-erzaehler`;
  const bloecke = [...new Set(texte)].map((t) => ({ kennung: createHash('sha256').update(t).digest('hex').slice(0, 16), sprechtext: t, teile: satzTeile(t) }));
  const datei = (kennung: string): string => join(ordner, `${kennung}.v0.wav`);
  if (bloecke.some((b) => !existsSync(datei(b.kennung)))) {
    const auftrag = join(ARBEIT, 'auftrag.json');
    writeFileSync(auftrag, JSON.stringify({
      modell: 'Qwen/Qwen3-TTS-12Hz-1.7B-Base', sprache, ordner: resolve(ordner), versuch: 0, bloecke, lautschrift: lautschrift(sprache),
      stimme: { wav: resolve(`${stimme}.wav`), text: (JSON.parse(readFileSync(`${stimme}.json`, 'utf8')) as { text: string }).text },
    }), 'utf8');
    starte(VENV_PYTHON, ['-I', 'scripts/vorlesen/sprechen.py', auftrag]);
  }
  return new Map(bloecke.map((b) => [b.sprechtext, datei(b.kennung)]));
}

/** Misst die Wortzeiten der Aufnahmen, zu denen noch keine vorliegen. */
function messeWortzeiten(aufnahmen: Map<string, string>, sprache: Sprache): Map<string, Zeiten> {
  const ordner = join(ARBEIT, 'wortzeiten');
  mkdirSync(ordner, { recursive: true });
  // Der Name hängt am Ton: Eine neue Aufnahme desselben Texts wird neu gemessen.
  const ziele = new Map([...aufnahmen].map(([wav, text]) => [wav, {
    text, aus: join(ordner, `${createHash('sha256').update(text).update(readFileSync(wav)).digest('hex').slice(0, 16)}.json`),
  }]));
  const offen = [...ziele].filter(([, z]) => !existsSync(z.aus));
  if (offen.length > 0) {
    const auftrag = join(ARBEIT, 'wortzeiten.json');
    writeFileSync(auftrag, JSON.stringify({ sprache, stuecke: offen.map(([wav, z]) => ({ wav: resolve(wav), text: z.text, aus: resolve(z.aus) })) }), 'utf8');
    starte(process.env['PYTHON'] ?? 'python', ['-I', 'scripts/video/wortzeiten.py', auftrag]);
  }
  return new Map([...ziele].map(([wav, z]) => [wav, JSON.parse(readFileSync(z.aus, 'utf8')) as Zeiten]));
}

/**
 * Schreibt die Sprechdauern der Einstellungen für die Drehbücher: je Sprache (Themen-Videos) und die
 * längere der beiden (alle übrigen).
 */
export function schreibeDauern(buecher: Drehbuch[]): void {
  const alle = JSON.parse(readFileSync(LAENGEN, 'utf8')) as Record<string, Partial<Record<Sprache, number>>>;
  const dauern = new Map<string, Partial<Record<Sprache, number>>>();
  for (const d of buecher) for (const e of d.einstellungen) {
    const l = alle[`${d.id}/${e.id}`];
    if (l) dauern.set(e.id, l);
  }
  const zeilen = [...dauern].map(([id, l]) => `  '${id}': ${Math.max(l.de ?? 0, l.en ?? 0)},`);
  const je = [...dauern].map(([id, l]) => `  '${id}': { ${(['de', 'en'] as const).filter((s) => l[s] !== undefined).map((s) => `${s}: ${l[s]}`).join(', ')} },`);
  writeFileSync(DAUERN, [
    '/** Sprechdauer je Einstellung in Sekunden, die längere der beiden Sprachen. Geschrieben von seitenton.ts. */',
    'export const SPRECHDAUER: Readonly<Record<string, number>> = {', ...zeilen, '};', '',
    '/** Dieselben Aufnahmen je Sprache. */',
    'export const SPRECHDAUER_JE: Readonly<Record<string, Readonly<Partial<Record<\'de\' | \'en\', number>>>>> = {', ...je, '};', '',
  ].join('\n'), 'utf8');
}

/** Alle Bücher, deren Stimme von hier kommt. */
export const stimmBuecher = (): Drehbuch[] =>
  [...Object.values(FRAGE_SHORTS), ...Object.values(themenShorts('de')), ...Object.values(marsBuecher('de')),
    ...Object.values(mondBuecher('de')),
    ...Object.values(riesenBuecher('de')), WISSEN];

function main(): void {
  const args = process.argv.slice(2);
  const wert = (flag: string): string | undefined => (args.includes(flag) ? args[args.indexOf(flag) + 1] : undefined);
  const sprache = wert('--sprache');
  if (sprache !== 'de' && sprache !== 'en') throw new Error('Aufruf: node scripts/video/seitenton.ts --sprache de|en [--nur <drehbuch>] [--ohne-neue]');
  const alle = stimmBuecher();
  const nur = wert('--nur');
  const buecher = alle.filter((d) => nur === undefined || d.id === nur);
  if (buecher.length === 0) throw new Error(`Unbekanntes Drehbuch „${nur}“.`);
  const faelle = buecher.flatMap((d) => d.einstellungen.map((e) => ({ d, e })))
    .filter(({ e }) => sprechfassung(e, sprache).trim() !== '' && (e.seite !== undefined || !args.includes('--ohne-neue')));

  const vorhanden = vorleseAufnahmen(sprache);
  const neue = faelle.filter(({ e }) => !e.seite).map(({ e }) => vorlesefassung(sprechfassung(e, sprache), sprache));
  const gesprochen = neue.length > 0 ? sprichNeu(neue, sprache) : new Map<string, string>();
  const ganzerText = new Map<string, string>([...vorhanden, ...gesprochen].map(([text, wav]) => [wav, text]));
  const stuecke = faelle.map(({ d, e }) => {
    if (e.seite) return { d, e, s: ausSeite(e, sprache, vorhanden) };
    const text = vorlesefassung(sprechfassung(e, sprache), sprache);
    return { d, e, s: { wav: gesprochen.get(text)!, gesprochen: text, von: 0, anzahl: woerter(text).length } };
  });
  const zeiten = messeWortzeiten(new Map(stuecke.map(({ s }) => [s.wav, ganzerText.get(s.wav)!])), sprache);

  const aufnahmen = new Map<Drehbuch, Map<string, Aufnahme>>();
  for (const { d, e, s } of stuecke) {
    const ton = leseWav(readFileSync(s.wav)) as Ton;
    const z = zeiten.get(s.wav)!;
    const letztes = s.von + s.anzahl - 1;
    const von = s.von === 0 ? 0 : schnittstelle(ton, z[s.von - 1]![1], z[s.von]![0]);
    const bis = letztes === z.length - 1 ? ton.werte.length / ton.rate : schnittstelle(ton, z[letztes]![1], z[letztes + 1]![0]);
    const teil = ausschnitt(ton, von, bis);
    const dauer = teil.ton.werte.length / ton.rate;
    const lokal = z.slice(s.von, letztes + 1).map(([a, b]): [number, number] => {
      const klemme = (x: number): number => Math.min(dauer, Math.max(0, x - teil.beginn));
      return [klemme(a), klemme(b)];
    });
    // Die Aufnahme beginnt und endet mit dem ersten und letzten Wort; so ist die Länge die der Datei.
    lokal[0]![0] = 0;
    lokal.at(-1)![1] = dauer;
    const text = sprechfassung(e, sprache).trim();
    const basis = aufnahmeBasis(TON_ORDNER, d, sprache, e.id, text);
    mkdirSync(dirname(basis), { recursive: true });
    const wav = `${basis}.wav`;
    writeFileSync(wav, schreibeWav(teil.ton));
    const lauf = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', wav, '-ar', '44100', '-b:a', '128k', `${basis}.mp3`], { encoding: 'utf8' });
    if (lauf.status !== 0) throw new Error(`ffmpeg: ${lauf.stderr}`);
    const ausrichtung = ausrichtungAusWoertern(text, anzeigeZeiten(text, s.gesprochen, lokal));
    writeFileSync(`${basis}.json`, JSON.stringify({ text, sprache, ausrichtung, kosten: 0 }), 'utf8');
    const liste = aufnahmen.get(d) ?? new Map<string, Aufnahme>();
    aufnahmen.set(d, liste.set(e.id, { text, sprache, datei: `${basis}.mp3`, ausrichtung, kosten: 0 }));
    console.log(`${d.id}/${e.id} (${sprache}): ${dauer.toFixed(2)} s`);
  }
  for (const [d, liste] of aufnahmen) schreibeTonlaengen(LAENGEN, d, sprache, liste);
  schreibeDauern(alle);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
