/**
 * Untertitel im ASS-Format: der Sprechtext unten, Bildtexte nach Ort.
 * Importiert nichts aus `src/`.
 */
import type { Drehbuch, Sprache } from './drehbuch.ts';
import { oberflaecheSichtbar, sprechzeit, startzeiten } from './drehbuch.ts';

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

/** Höchstzahl Zeichen für zwei Zeilen: 90 % der Breite, mittlere Zeichenbreite 0,5 Schrifthöhen. */
export function maxZeichenFuer(breite: number, schriftgroesse: number): number {
  return 2 * Math.floor(0.9 * breite / (0.5 * schriftgroesse));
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
  if (beste < 0) beste = Math.ceil(ws.length / 2);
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

export function assAus(d: Drehbuch, sprache: Sprache): string {
  const sprechGroesse = Math.round(Math.min(d.breite, d.hoehe) * 0.045);
  const maxZeichen = maxZeichenFuer(d.breite, sprechGroesse);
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
    `Style: Sprechtext,Segoe UI,${sprechGroesse},&H00FFFFFF,&H00FFFFFF,&H00202020,&H80000000,0,0,0,0,100,100,0,0,1,${rand},0,2,${Math.round(d.breite * 0.05)},${Math.round(d.breite * 0.05)},${randV},1`,
    // Hoch: über der Oberfläche der Bedienmomente (Rand unten 16 % der Bildhöhe).
    `Style: SprechtextHoch,Segoe UI,${sprechGroesse},&H00FFFFFF,&H00FFFFFF,&H00202020,&H80000000,0,0,0,0,100,100,0,0,1,${rand},0,2,${Math.round(d.breite * 0.05)},${Math.round(d.breite * 0.05)},${Math.round(d.hoehe * 0.16)},1`,
    `Style: Bildtext,Segoe UI,${bildGroesse},&H00FFFFFF,&H00FFFFFF,&H00202020,&H80000000,1,0,0,0,100,100,0,0,1,${rand},0,8,${Math.round(d.breite * 0.05)},${Math.round(d.breite * 0.05)},${randV},1`,
    '',
    '[Events]',
    'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
  ];
  const starts = startzeiten(d);
  d.einstellungen.forEach((e, i) => {
    const start = starts[i] ?? 0;
    const sprech = e.sprechtext[sprache];
    if (sprech.trim().length > 0) {
      for (const h of haeppchen(sprech, start, sprechzeit(d, i), maxZeichen)) {
        const hoch = typeof e.oberflaeche === 'object' && oberflaecheSichtbar(e, h.von - start);
        zeilen.push(`Dialogue: 0,${zeitstempelAss(h.von)},${zeitstempelAss(h.bis)},${hoch ? 'SprechtextHoch' : 'Sprechtext'},,0,0,0,,${maskiere(h.text)}`);
      }
    }
    for (const b of e.bildtexte ?? []) {
      const text = b.text[sprache];
      if (text.trim().length === 0) continue;
      zeilen.push(`Dialogue: 1,${zeitstempelAss(start + b.von)},${zeitstempelAss(start + b.bis)},Bildtext,,0,0,0,,${ORT_TAG[b.ort]}${maskiere(text)}`);
    }
  });
  return `${zeilen.join('\n')}\n`;
}
