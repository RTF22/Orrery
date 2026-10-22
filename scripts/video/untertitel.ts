/**
 * Untertitel im ASS-Format: der Sprechtext unten, Bildtexte nach Ort.
 * Importiert nichts aus `src/`.
 */
import type { Drehbuch, Sprache } from './drehbuch.ts';
import { startzeiten } from './drehbuch.ts';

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

const ORT_TAG = { oben: '', mitte: '{\\an5}', unten: '{\\an2}' } as const;

export function assAus(d: Drehbuch, sprache: Sprache): string {
  const sprechGroesse = Math.round(d.hoehe * 0.045);
  const bildGroesse = Math.round(d.hoehe * 0.06);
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
      zeilen.push(`Dialogue: 0,${zeitstempelAss(start)},${zeitstempelAss(start + e.dauer)},Sprechtext,,0,0,0,,${maskiere(sprech)}`);
    }
    for (const b of e.bildtexte ?? []) {
      const text = b.text[sprache];
      if (text.trim().length === 0) continue;
      zeilen.push(`Dialogue: 1,${zeitstempelAss(start + b.von)},${zeitstempelAss(start + b.bis)},Bildtext,,0,0,0,,${ORT_TAG[b.ort]}${maskiere(text)}`);
    }
  });
  return `${zeilen.join('\n')}\n`;
}
