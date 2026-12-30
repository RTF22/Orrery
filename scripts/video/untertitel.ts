/**
 * Texte zum Video: Bildtexte als ASS zum Einbrennen, der Sprechtext als
 * SRT-Untertiteldatei für YouTube (nicht im Bild).
 * Importiert nichts aus `src/`.
 */
import type { Drehbuch, Einstellung, Sprache } from './drehbuch.ts';
import { jdBei, ortszeit, sprechzeit, startzeiten } from './drehbuch.ts';

/** Höchstzahl Zeichen je SRT-Eintrag: zwei Zeilen zu 42 Zeichen. */
export const SRT_MAX_ZEICHEN = 84;

/** Sekunden als SRT-Zeit `HH:MM:SS,mmm`. */
export function zeitstempelSrt(sek: number): string {
  const ms = Math.round(Math.max(0, sek) * 1000);
  const zwei = (n: number): string => String(n).padStart(2, '0');
  return `${zwei(Math.floor(ms / 3600000))}:${zwei(Math.floor((ms % 3600000) / 60000))}:${zwei(Math.floor((ms % 60000) / 1000))},${String(ms % 1000).padStart(3, '0')}`;
}

/** Sekunden als ASS-Zeit `H:MM:SS.cc`. */
export function zeitstempelAss(sek: number): string {
  const hundertstel = Math.round(Math.max(0, sek) * 100);
  const h = Math.floor(hundertstel / 360000);
  const m = Math.floor((hundertstel % 360000) / 6000);
  const s = Math.floor((hundertstel % 6000) / 100);
  const c = hundertstel % 100;
  const zwei = (n: number): string => String(n).padStart(2, '0');
  return `${h}:${zwei(m)}:${zwei(s)}.${zwei(c)}`;
}

/** Maskiert ASS-Klammern und wandelt Zeilenumbrüche in `\N`. */
function maskiere(text: string): string {
  return text
    .replace(/\{/g, '\\{')
    .replace(/\}/g, '\\}')
    .replace(/\r?\n/g, '\\N');
}

const ABKUERZUNGEN = new Set(['z.', 'B.', 'z.B.', 'ca.', 'Nr.', 'Dr.', 'bzw.', 'usw.', 'vgl.', 'u.', 'a.', 'd.', 'h.', 'St.', 'Chr.']);
const MAX_WOERTER = 14;

const woerter = (t: string): number => t.trim().split(/\s+/).filter((w) => w.length > 0).length;

/** Teilt an Satzenden (`.`, `!`, `?`, `…` plus Leerraum plus Großbuchstabe oder Anführung); Abkürzungen und Dezimalzahlen bleiben heil. */
export function teileInSaetze(text: string): string[] {
  const teile: string[] = [];
  let aktuell = '';
  for (const wort of text.trim().split(/\s+/).filter((w) => w.length > 0)) {
    aktuell = aktuell.length > 0 ? `${aktuell} ${wort}` : wort;
    // Satzende erst, wenn das Wort so endet; das nächste Wort entscheidet nicht (Dezimalzahlen haben keinen Leerraum).
    if (/[.!?…]["“”»«]?$/.test(wort) && !ABKUERZUNGEN.has(wort) && !/^\d+\.$/.test(wort)) {
      teile.push(aktuell);
      aktuell = '';
    }
  }
  if (aktuell.length > 0) teile.push(aktuell);
  return teile;
}

/** Teilt einen Satz, der über MAX_WOERTER oder `maxZeichen` hinausgeht, am Komma nahe der Mitte, sonst am mittleren Wort; wiederholt. */
export function teileLangenSatz(satz: string, maxZeichen = Infinity): string[] {
  const n = woerter(satz);
  if (n <= 1 || (n <= MAX_WOERTER && satz.length <= maxZeichen)) return [satz];
  const ws = satz.trim().split(/\s+/);
  let beste = -1;
  let abstand = Infinity;
  for (let i = 0; i < ws.length - 1; i++) {
    if (/,["“”]?$/.test(ws[i]!)) {
      const d = Math.abs((i + 1) - ws.length / 2);
      if (d < abstand) { abstand = d; beste = i + 1; }
    }
  }
  if (beste < 0) {
    beste = Math.ceil(ws.length / 2);
    // Nicht hinter einer Zahl trennen: „2 000 km“ und „42 Jahre“ bleiben beisammen.
    while (beste > 1 && /^\d/.test(ws[beste - 1]!)) beste--;
  }
  return [...teileLangenSatz(ws.slice(0, beste).join(' '), maxZeichen), ...teileLangenSatz(ws.slice(beste).join(' '), maxZeichen)];
}

/** Sprechtext in Häppchen mit Zeiten anteilig zur Wortzahl, lückenlos von `start` bis `start + dauer`. */
export function haeppchen(text: string, start: number, dauer: number, maxZeichen = Infinity): { text: string; von: number; bis: number }[] {
  const teile = teileInSaetze(text).flatMap((x) => teileLangenSatz(x, maxZeichen));
  const gesamt = teile.reduce((s, t) => s + woerter(t), 0);
  let summe = 0;
  return teile.map((t, i) => {
    const von = start + dauer * summe / gesnull(gesamt);
    summe += woerter(t);
    const bis = i === teile.length - 1 ? start + dauer : start + dauer * summe / gesnull(gesamt);
    return { text: t, von, bis };
  });
}
const gesnull = (n: number): number => (n === 0 ? 1 : n);

const ORT_TAG = { oben: '', mitte: '{\\an5}', unten: '{\\an2}' } as const;

/** Laufende Uhr einer Einstellung mit `boden.uhr`: je Minute ein Eintrag mit Ort und Ortszeit. */
function uhrzeilen(d: Drehbuch, e: Einstellung, start: number, sprache: Sprache, bildGroesse: number): string[] {
  const uhr = e.boden?.uhr;
  if (!e.boden || !uhr) return [];
  const zeilen: string[] = [];
  const bilder = Math.round(Math.min(uhr.bis ?? e.dauer, e.dauer) * d.fps);
  let von = 0;
  for (let i = 1; i <= bilder; i++) {
    const jetzt = ortszeit(jdBei(e.boden.zeit, von / d.fps), uhr.stunden);
    if (i < bilder && ortszeit(jdBei(e.boden.zeit, i / d.fps), uhr.stunden) === jetzt) continue;
    zeilen.push(`Dialogue: 0,${zeitstempelAss(start + von / d.fps)},${zeitstempelAss(start + i / d.fps)},Bildtext,,0,0,${Math.round(d.hoehe * 0.25)},,{\\an2}{\\fs${Math.round(bildGroesse * 0.95)}}${maskiere(uhr.name[sprache])}\\N{\\fs${Math.round(bildGroesse * 1.5)}}${jetzt}`);
    von = i;
  }
  return zeilen;
}

/** Bildtexte nach Ort als ASS; der Sprechtext steht nur in `srtAus`. */
export function assAus(d: Drehbuch, sprache: Sprache): string {
  const bildGroesse = Math.round(Math.min(d.breite, d.hoehe) * 0.06);
  const rand = Math.max(1, Math.round(d.hoehe * 0.004));
  const randV = Math.round(d.hoehe * 0.06);
  const zeilen: string[] = [
    '[Script Info]',
    'ScriptType: v4.00+',
    `PlayResX: ${d.breite}`,
    `PlayResY: ${d.hoehe}`,
    'WrapStyle: 0',
    'ScaledBorderAndShadow: yes',
    '',
    '[V4+ Styles]',
    'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
    `Style: Bildtext,Segoe UI,${bildGroesse},&H00FFFFFF,&H00FFFFFF,&H00202020,&H80000000,1,0,0,0,100,100,0,0,1,${rand},0,8,${Math.round(d.breite * 0.05)},${Math.round(d.breite * 0.05)},${randV},1`,
    '',
    '[Events]',
    'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
  ];
  const starts = startzeiten(d);
  d.einstellungen.forEach((e, i) => {
    const start = starts[i] ?? 0;
    for (const b of e.bildtexte ?? []) {
      const text = b.text[sprache];
      if (text.trim().length === 0) continue;
      const schrift = b.groesse === undefined ? '' : `{\\fs${Math.round(bildGroesse * b.groesse)}}`;
      // Unten bleibt Platz für die Bedienung der Shorts, wenn der Text eigene Größen nutzt.
      const rand2 = b.groesse === undefined ? 0
        : b.ort === 'unten' ? Math.round(d.hoehe * (b.zeile === 2 ? 0.215 : 0.25))
          : Math.round(d.hoehe * (b.zeile === 2 ? 0.155 : 0.09));
      const lage = b.y === undefined ? ORT_TAG[b.ort] : `{\\an5\\pos(${Math.round(d.breite / 2)},${Math.round(d.hoehe * b.y)})}`;
      zeilen.push(`Dialogue: 1,${zeitstempelAss(start + b.von)},${zeitstempelAss(start + b.bis)},Bildtext,,0,0,${rand2},,${lage}${schrift}${maskiere(text)}`);
    }
    zeilen.push(...uhrzeilen(d, e, start, sprache, bildGroesse));
  });
  return `${zeilen.join('\n')}\n`;
}

/** Sprechtext als SRT, Häppchen wie im Sprechablauf (vor Blenden endend); leer ohne Sprechtext. */
export function srtAus(d: Drehbuch, sprache: Sprache): string {
  const starts = startzeiten(d);
  const bloecke: string[] = [];
  d.einstellungen.forEach((e, i) => {
    const sprech = e.sprechtext[sprache];
    if (sprech.trim().length === 0) return;
    for (const h of haeppchen(sprech, starts[i] ?? 0, sprechzeit(d, i), SRT_MAX_ZEICHEN)) {
      bloecke.push(`${bloecke.length + 1}\n${zeitstempelSrt(h.von)} --> ${zeitstempelSrt(h.bis)}\n${h.text}\n`);
    }
  });
  return bloecke.join('\n');
}
