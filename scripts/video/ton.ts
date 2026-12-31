/**
 * Vertonung der Einstellungen über ElevenLabs: Anfrage, Zwischenspeicher,
 * Kostendeckel und Zeichenzeiten für die Untertitel.
 * Importiert nichts aus `src/`. Der Schlüssel wird nur über
 * `Vertonung.schluessel()` geholt, erst unmittelbar vor der ersten echten Anfrage.
 */
import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Drehbuch, Sprache } from './drehbuch.ts';
import { sprechfassung, sprechzeit, startzeiten } from './drehbuch.ts';
import { SRT_MAX_ZEICHEN, haeppchen, teileInSaetze, zeitstempelSrt } from './untertitel.ts';

export const STIMMEN: Record<Sprache, { stimme: string; modell: 'eleven_v4'; stability: number }> = {
  de: { stimme: 'NBqeXKdZHweef6y0B67V', modell: 'eleven_v4', stability: 0.5 }, // Christian
  en: { stimme: 'me4hfvMdsVIdVDhOoFHJ', modell: 'eleven_v4', stability: 0.5 }, // Nicholas
};

/** Zeichenzeiten aus `alignment` der Antwort (Sekunden). */
export interface Ausrichtung { zeichen: string[]; von: number[]; bis: number[] }

export interface Aufnahme { text: string; sprache: Sprache; datei: string; ausrichtung: Ausrichtung; kosten: number }

const API = 'https://api.elevenlabs.io/v1/text-to-speech';

export function anfrageFuer(text: string, sprache: Sprache): { url: string; body: string } {
  const s = STIMMEN[sprache];
  return {
    url: `${API}/${s.stimme}/with-timestamps?output_format=mp3_44100_128`,
    body: JSON.stringify({ text, model_id: s.modell, voice_settings: { stability: s.stability } }),
  };
}

/** Sha256 über Stimme, Modell, Einstellungen und Text; die ersten 16 Hexzeichen. */
export function cacheSchluessel(text: string, sprache: Sprache): string {
  const s = STIMMEN[sprache];
  return createHash('sha256').update(JSON.stringify([s.stimme, s.modell, s.stability, text])).digest('hex').slice(0, 16);
}

/** Ein gesprochenes Wort samt Satzzeichen mit seinen Zeiten (Sekunden). */
export interface WortZeit { text: string; start: number; end: number }

/**
 * Zeichenzeiten aus Wortzeiten: Jedes Wort verteilt seine Dauer gleichmäßig auf
 * seine Zeichen, Leerraum füllt die Lücke bis zum nächsten Wort. Wirft, wenn die
 * Wörter nicht der Reihe nach den ganzen Text ergeben.
 */
export function ausrichtungAusWoertern(text: string, woerter: WortZeit[]): Ausrichtung {
  const teile = text.match(/\S+|\s+/g) ?? [];
  const a: Ausrichtung = { zeichen: [], von: [], bis: [] };
  const fuege = (teil: string, von: number, bis: number): void => {
    const z = Array.from(teil);
    const schritt = (bis - von) / z.length;
    z.forEach((c, i) => {
      a.zeichen.push(c);
      a.von.push(von + i * schritt);
      a.bis.push(i === z.length - 1 ? bis : von + (i + 1) * schritt);
    });
  };
  let k = 0;
  for (const teil of teile) {
    if (teil.trim() === '') {
      const von = a.bis.at(-1) ?? 0;
      fuege(teil, von, Math.max(von, woerter[k]?.start ?? von));
      continue;
    }
    const w = woerter[k++];
    if (w?.text !== teil) throw new Error(`Wortzeiten passen nicht zum Text: erwartet „${teil}“, bekommen „${w?.text ?? '–'}“.`);
    fuege(teil, w.start, w.end);
  }
  if (k !== woerter.length) throw new Error(`Wortzeiten passen nicht zum Text: ${woerter.length - k} Wörter zu viel.`);
  return a;
}

/** Erstes und letztes Zeichen, das kein Leerraum ist. */
export function sprechIntervall(a: Ausrichtung): { von: number; bis: number } {
  const nichtLeer = (z: string): boolean => z.trim().length > 0;
  const erst = a.zeichen.findIndex(nichtLeer);
  let letzt = -1;
  a.zeichen.forEach((z, i) => { if (nichtLeer(z)) letzt = i; });
  if (erst < 0 || letzt < 0) throw new Error('Ausrichtung ohne Sprechzeichen.');
  return { von: a.von[erst]!, bis: a.bis[letzt]! };
}

/**
 * Zeitspanne jedes Satzes im Zeichenstrom; die Sätze werden der Reihe nach
 * gesucht, Leerraum zählt dabei nicht (Umbrüche im Text stören nicht).
 */
export function satzZeiten(a: Ausrichtung, saetze: string[]): { von: number; bis: number }[] {
  const index: number[] = [];
  let kompakt = '';
  a.zeichen.forEach((z, i) => {
    for (const c of z) if (c.trim().length > 0) { kompakt += c; index.push(i); }
  });
  let pos = 0;
  return saetze.map((satz) => {
    const gesucht = satz.replace(/\s+/g, '');
    const treffer = kompakt.indexOf(gesucht, pos);
    if (gesucht.length === 0 || treffer < 0) throw new Error(`Satz nicht in der Ausrichtung gefunden: „${satz.slice(0, 40)}“`);
    pos = treffer + gesucht.length;
    return { von: a.von[index[treffer]!]!, bis: a.bis[index[pos - 1]!]! };
  });
}

/**
 * Sprechtext als SRT nach den Zeichenzeiten der Aufnahme. Satz k der
 * Sprechfassung gehört zu Satz k des Sprechtexts (mit Ziffern).
 */
export function srtAusTon(
  d: Drehbuch, sprache: Sprache, tonStart: (i: number) => number, ausrichtung: (i: number) => Ausrichtung | undefined,
): string {
  const bloecke: string[] = [];
  d.einstellungen.forEach((e, i) => {
    const anzeige = teileInSaetze(e.sprechtext[sprache]);
    if (anzeige.length === 0) return;
    const a = ausrichtung(i);
    if (!a) throw new Error(`Keine Ausrichtung für Einstellung „${e.id}“.`);
    const spruch = teileInSaetze(sprechfassung(e, sprache));
    if (spruch.length !== anzeige.length) throw new Error(`Satzzahl von Sprechfassung und Sprechtext weicht ab in „${e.id}“.`);
    const zeiten = satzZeiten(a, spruch);
    anzeige.forEach((satz, k) => {
      const z = zeiten[k]!;
      for (const h of haeppchen(satz, tonStart(i) + z.von, z.bis - z.von, SRT_MAX_ZEICHEN)) {
        bloecke.push(`${bloecke.length + 1}\n${zeitstempelSrt(h.von)} --> ${zeitstempelSrt(h.bis)}\n${h.text}\n`);
      }
    });
  });
  return bloecke.join('\n');
}

export interface Vertonung {
  holen: (url: string, init: RequestInit) => Promise<Response>;
  schluessel: () => string;
  ordner: string;
  maxZeichen: number;
  protokoll: (zeile: string) => void;
}

/** Einstellungen mit Sprechfassung (optional nur eine) samt Text für die Stimme. */
export function zuVertonen(d: Drehbuch, sprache: Sprache, nur?: string): { id: string; index: number; text: string }[] {
  const liste = d.einstellungen
    .map((e, index) => ({ id: e.id, index, text: sprechfassung(e, sprache).trim() }))
    .filter((x) => x.text.length > 0);
  if (nur !== undefined && !liste.some((x) => x.id === nur)) throw new Error(`Einstellung „${nur}“ hat keinen Sprechtext oder fehlt.`);
  return nur === undefined ? liste : liste.filter((x) => x.id === nur);
}

/** Pfad (ohne Endung) der Aufnahme im Zwischenspeicher `ordner`. */
export const aufnahmeBasis = (ordner: string, d: Drehbuch, sprache: Sprache, id: string, text: string): string =>
  join(ordner, sprache, d.id, `${id}-${cacheSchluessel(text, sprache)}`);

const pfadFuer = (v: Vertonung, d: Drehbuch, sprache: Sprache, id: string, text: string): string =>
  aufnahmeBasis(v.ordner, d, sprache, id, text);

/** Zeitgrenze je Anfrage in Millisekunden. */
export const ANFRAGE_ZEIT_MS = 120_000;

/** Aufnahme aus dem Zwischenspeicher; nur gültig, wenn `.mp3` und `.json` da sind und die `.json` eine Ausrichtung trägt. */
export function ladeAufnahme(basis: string): Aufnahme | undefined {
  if (!existsSync(`${basis}.mp3`) || !existsSync(`${basis}.json`)) return undefined;
  try {
    const j = JSON.parse(readFileSync(`${basis}.json`, 'utf8')) as Partial<Aufnahme>;
    const a = j.ausrichtung;
    const okFeld = (x: unknown): boolean => Array.isArray(x);
    if (typeof j.text !== 'string' || !a || !okFeld(a.zeichen) || !okFeld(a.von) || !okFeld(a.bis) || a.zeichen.length === 0) return undefined;
    if (a.von.length !== a.zeichen.length || a.bis.length !== a.zeichen.length) return undefined;
    return { text: j.text, sprache: j.sprache ?? 'de', datei: `${basis}.mp3`, ausrichtung: a, kosten: Number(j.kosten) || 0 };
  } catch {
    return undefined;
  }
}

/** Liste wie `zuVertonen`, dazu `offen`: liegt noch nicht (gültig) im Zwischenspeicher. */
export function mitZwischenspeicher(d: Drehbuch, sprache: Sprache, ordner: string, nur?: string): { id: string; index: number; text: string; offen: boolean }[] {
  return zuVertonen(d, sprache, nur).map((x) => ({
    ...x, offen: ladeAufnahme(aufnahmeBasis(ordner, d, sprache, x.id, x.text)) === undefined,
  }));
}

/** Gekürzter Antworttext, in dem der Schlüssel ersetzt ist. */
function kuerze(text: string, schluessel: string): string {
  const ohne = schluessel.length > 0 ? text.split(schluessel).join('***') : text;
  return ohne.replace(/\s+/g, ' ').slice(0, 200);
}

/**
 * Vertont alle Einstellungen mit Sprechtext. Fertige Aufnahmen kommen aus dem
 * Zwischenspeicher. Der Kostendeckel gilt für die neu anzufragenden Zeichen und
 * greift vor der ersten Anfrage. Keine Wiederholung bei Fehlern: Ein Fehler
 * bricht ab, fertige Aufnahmen bleiben liegen. `zeichen` = neu angefragte Zeichen.
 */
export async function vertone(
  d: Drehbuch, sprache: Sprache, v: Vertonung, nur?: string,
): Promise<{ aufnahmen: Map<string, Aufnahme>; zeichen: number }> {
  const liste = zuVertonen(d, sprache, nur);
  const offen = liste.filter((x) => ladeAufnahme(pfadFuer(v, d, sprache, x.id, x.text)) === undefined);
  const noetig = offen.reduce((s, x) => s + x.text.length, 0);
  if (noetig > v.maxZeichen) {
    throw new Error(`Kostendeckel: ${noetig} neue Zeichen übersteigen --max-zeichen ${v.maxZeichen}.`);
  }
  const aufnahmen = new Map<string, Aufnahme>();
  let zeichen = 0;
  let schluessel: string | undefined;
  for (const x of liste) {
    const basis = pfadFuer(v, d, sprache, x.id, x.text);
    const bekannt = ladeAufnahme(basis);
    if (bekannt) {
      aufnahmen.set(x.id, bekannt);
      continue;
    }
    schluessel ??= v.schluessel();
    const anf = anfrageFuer(x.text, sprache);
    let antwort: Response;
    try {
      antwort = await v.holen(anf.url, {
        method: 'POST',
        headers: { 'xi-api-key': schluessel, 'Content-Type': 'application/json', Accept: 'application/json' },
        body: anf.body,
        signal: AbortSignal.timeout(ANFRAGE_ZEIT_MS),
      });
    } catch (f) {
      const name = f instanceof Error ? f.name : '';
      if (name === 'TimeoutError' || name === 'AbortError') {
        throw new Error(`Zeitüberschreitung nach ${ANFRAGE_ZEIT_MS / 1000} s bei „${x.id}“; kein neuer Versuch, ein neuer Lauf setzt fort.`, { cause: f });
      }
      throw new Error(`Anfrage bei „${x.id}“ fehlgeschlagen: ${kuerze(f instanceof Error ? f.message : String(f), schluessel)}`, { cause: f });
    }
    if (!antwort.ok) {
      throw new Error(`ElevenLabs-Antwort ${antwort.status} bei „${x.id}“: ${kuerze(await antwort.text(), schluessel)}`);
    }
    const kopf = Number(antwort.headers.get('character-cost'));
    const kosten = Number.isFinite(kopf) ? kopf : 0;
    const j = (await antwort.json()) as {
      audio_base64: string;
      alignment: { characters: string[]; character_start_times_seconds: number[]; character_end_times_seconds: number[] };
    };
    const ausrichtung: Ausrichtung = {
      zeichen: j.alignment.characters, von: j.alignment.character_start_times_seconds, bis: j.alignment.character_end_times_seconds,
    };
    mkdirSync(join(v.ordner, sprache, d.id), { recursive: true });
    writeFileSync(`${basis}.mp3`, Buffer.from(j.audio_base64, 'base64'));
    const aufnahme: Aufnahme = { text: x.text, sprache, datei: `${basis}.mp3`, ausrichtung, kosten };
    // Die Json-Datei kommt zuletzt: Ein Abbruch davor hinterlässt keine halbe Aufnahme.
    // Atomar: erst in eine Temp-Datei, dann umbenennen.
    writeFileSync(`${basis}.json.tmp`, JSON.stringify({ text: x.text, sprache, ausrichtung, kosten }));
    renameSync(`${basis}.json.tmp`, `${basis}.json`);
    appendFileSync(join(v.ordner, 'verbrauch.csv'), `${new Date().toISOString()};${d.id};${x.id};${sprache};${x.text.length};${kosten}\n`);
    v.protokoll(`${d.id}/${x.id} (${sprache}): ${x.text.length} Zeichen, character-cost ${kosten}`);
    aufnahmen.set(x.id, aufnahme);
    zeichen += x.text.length;
  }
  return { aufnahmen, zeichen };
}

/** Trägt die Sprechdauern (auf 0,01 s) in die Längendatei ein; vorhandene Einträge bleiben. */
export function schreibeTonlaengen(pfad: string, d: Drehbuch, sprache: Sprache, aufnahmen: Map<string, Aufnahme>): void {
  const alt: Record<string, Partial<Record<Sprache, number>>> = existsSync(pfad)
    ? (JSON.parse(readFileSync(pfad, 'utf8')) as Record<string, Partial<Record<Sprache, number>>>)
    : {};
  for (const [id, a] of aufnahmen) {
    const { von, bis } = sprechIntervall(a.ausrichtung);
    const schluessel = `${d.id}/${id}`;
    alt[schluessel] = { ...alt[schluessel], [sprache]: Math.round((bis - von) * 100) / 100 };
  }
  writeFileSync(pfad, `${JSON.stringify(alt, null, 2)}\n`);
}

/** Sekunden zwischen Einstellungsbeginn und Stimme. */
export const TON_VORLAUF = 0.5;
/** Sekunden zwischen Stimme und Ende der Sprechzeit. */
export const TON_NACHLAUF = 0.5;

export interface TonEintrag { einstellung: string; datei: string; start: number; laenge: number }

/**
 * Wann welche Aufnahme im fertigen Film beginnt: `startzeiten[i] + vorlauf` (`Drehbuch.ton`, sonst `TON_VORLAUF`).
 * Einstellungen ohne Länge fehlen im Plan. Die Länge aus `tonlaengen.json` ist die
 * Dateilänge der Aufnahme: Die Ausrichtung reicht von 0 bis zum Dateiende, die mp3
 * beginnt also bei `start`. Passt eine Stimme nicht in die
 * Sprechzeit ihrer Einstellung (abzüglich Nachlauf), wirft die Funktion mit
 * der Kennung; so überlappen sich Stimmen nie.
 */
export function tonplan(d: Drehbuch, laengen: (id: string) => number | undefined, datei: (id: string) => string): TonEintrag[] {
  const starts = startzeiten(d);
  const { vorlauf, nachlauf } = d.ton ?? { vorlauf: TON_VORLAUF, nachlauf: TON_NACHLAUF };
  const plan: TonEintrag[] = [];
  d.einstellungen.forEach((e, i) => {
    const laenge = laengen(e.id);
    if (laenge === undefined) return;
    const beginn = starts[i]!;
    const start = beginn + vorlauf;
    const grenze = beginn + sprechzeit(d, i) - nachlauf;
    if (start + laenge > grenze + 1e-9) {
      throw new Error(`Stimme passt nicht in „${e.id}“: endet bei ${(start + laenge).toFixed(2)} s, erlaubt bis ${grenze.toFixed(2)} s.`);
    }
    plan.push({ einstellung: e.id, datei: datei(e.id), start, laenge });
  });
  return plan;
}

/** Messwerte des ersten loudnorm-Durchgangs (Zeichenketten, wie ffmpeg sie ausgibt). */
export interface LoudnormMessung { input_i: string; input_tp: string; input_lra: string; input_thresh: string; target_offset: string }

const ziel = (lufs: number): string => `I=${lufs}:TP=-1.5:LRA=11`;

function tonKette(plan: TonEintrag[], gesamt: number, loudnorm: string): { eingaben: string[]; filter: string } {
  if (plan.length === 0) throw new Error('Tonplan ist leer.');
  const eingaben = plan.flatMap((p) => ['-i', p.datei]);
  const verzoegert = plan.map((p, i) => {
    const ms = Math.round(p.start * 1000);
    return `[${i}:a]adelay=${ms}|${ms}[a${i}]`;
  });
  const quellen = plan.map((_, i) => `[a${i}]`).join('');
  const kette = `${quellen}amix=inputs=${plan.length}:normalize=0,apad=whole_dur=${gesamt},atrim=0:${gesamt},${loudnorm},aresample=48000[out]`;
  return { eingaben, filter: [...verzoegert, kette].join(';') };
}

/** Erster Durchgang: dieselbe Mischkette, loudnorm gibt die Messung als JSON aus; Ausgabe ins Nichts. */
export function argsTonspurMessung(plan: TonEintrag[], gesamt: number): string[] {
  const { eingaben, filter } = tonKette(plan, gesamt, `loudnorm=${ziel(-14)}:print_format=json`);
  return ['-y', ...eingaben, '-filter_complex', filter, '-map', '[out]', '-f', 'null', '-'];
}

/**
 * ffmpeg-Argumente: Aufnahmen verzögern, mischen, auf `gesamt` Sekunden bringen, auf −14 LUFS
 * normalisieren, 48 kHz. Mit `messung` (zweiter Durchgang) mit den gemessenen Werten und `linear=true`;
 * `lufs` ist das Ziel (nur zum Nachregeln, wenn der Peak-Begrenzer im dynamischen Modus unterschießt).
 */
export function argsTonspur(plan: TonEintrag[], gesamt: number, aus: string, messung?: LoudnormMessung, lufs = -14): string[] {
  const zweiter = messung
    ? `:measured_I=${messung.input_i}:measured_TP=${messung.input_tp}:measured_LRA=${messung.input_lra}:measured_thresh=${messung.input_thresh}:offset=${messung.target_offset}:linear=true:print_format=json`
    : '';
  const { eingaben, filter } = tonKette(plan, gesamt, `loudnorm=${ziel(lufs)}${zweiter}`);
  return ['-y', ...eingaben, '-filter_complex', filter, '-map', '[out]', '-ar', '48000', aus];
}

/** Zieht den letzten JSON-Block von loudnorm aus der Fehlerausgabe von ffmpeg; wirft, wenn keiner da ist. */
export function loudnormJson(stderr: string): Record<string, string> {
  const ende = stderr.lastIndexOf('}');
  const anfang = ende < 0 ? -1 : stderr.lastIndexOf('{', ende);
  if (anfang < 0) throw new Error('Keine loudnorm-Messung in der ffmpeg-Ausgabe.');
  const j = JSON.parse(stderr.slice(anfang, ende + 1)) as Record<string, string>;
  if (j['input_i'] === undefined) throw new Error('loudnorm-Messung ohne input_i.');
  return j;
}

/** Prüft die Felder der Messung und übernimmt sie für den zweiten Durchgang. */
export function alsMessung(j: Record<string, string>): LoudnormMessung {
  for (const k of ['input_i', 'input_tp', 'input_lra', 'input_thresh', 'target_offset']) {
    if (j[k] === undefined) throw new Error(`loudnorm-Messung ohne ${k}.`);
  }
  return { input_i: j['input_i']!, input_tp: j['input_tp']!, input_lra: j['input_lra']!, input_thresh: j['input_thresh']!, target_offset: j['target_offset']! };
}

/** ffmpeg-Argumente: Bild unverändert kopieren, Ton als AAC 320k, 48 kHz, Index vorn. */
export function argsMux(video: string, ton: string, aus: string): string[] {
  return ['-y', '-i', video, '-i', ton, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '320k', '-ar', '48000', '-movflags', '+faststart', aus];
}

/** Lautheit der Hintergrundmusik in LUFS; die Stimme liegt bei −14. */
export const MUSIK_LUFS = -32;
const MUSIK_EIN_S = 2;
const MUSIK_AUS_S = 3;

/**
 * Legt Hintergrundmusik unter die fertige Stimmspur: fester Pegel, weich ein-
 * und ausgeblendet, auf `gesamt` Sekunden geschnitten. Die Stimme bleibt
 * unverändert; der Begrenzer hält die Spitzen unter −1,5 dB.
 */
export function argsMusik(stimme: string, musik: string, gesamt: number, aus: string, lufs = MUSIK_LUFS): string[] {
  const filter = [
    `[1:a]atrim=0:${gesamt},loudnorm=I=${lufs}:TP=-6:LRA=11,aresample=48000,afade=t=in:d=${MUSIK_EIN_S},afade=t=out:st=${gesamt - MUSIK_AUS_S}:d=${MUSIK_AUS_S}[m]`,
    '[0:a]aformat=channel_layouts=stereo[s]',
    '[s][m]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.84:level=disabled[out]',
  ].join(';');
  return ['-y', '-i', stimme, '-i', musik, '-filter_complex', filter, '-map', '[out]', '-ar', '48000', aus];
}
