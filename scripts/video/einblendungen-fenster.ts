/**
 * Zeichnungen des Kapitels „Startfenster“ der Mars-Woche: Draufsicht von Norden mit Erde, Mars und einer
 * energiearmen Beispielbahn. Die Lagen der Planeten kommen aus `positionAt`; die Sonde läuft nach dem
 * Kepler-Zeitgesetz auf der Ellipse, die ihr Perihel am Startort hat und den Ort des Mars bei der Ankunft
 * trifft (in der Ebene der Ekliptik).
 */
import { bodyIndex } from '../../src/data/index';
import { AU_KM, positionAt } from '../../src/sim/orbit';
import { jdToDate } from '../../src/sim/time';
import { BAHN_VORLAUF, JD_ANKUNFT, JD_START } from './drehbuch-mars';
import { nachthimmel, scheibe } from './einblendungen-groesse';
import { GOLD, GRAD, bildJd, jeSprache, koerperName, linie, punktMitName, ring, schrift, type Punkt } from './einblendungen-helfer';

interface Polar { r: number; laenge: number }

/** Heliozentrisch in der Ekliptik: Abstand in AE, Länge in Grad. */
export function polar(id: 'earth' | 'mars', jd: number): Polar {
  const p = positionAt(id, bodyIndex, jd);
  return { r: Math.hypot(p.x, p.y) / AU_KM, laenge: (Math.atan2(p.y, p.x) / GRAD + 360) % 360 };
}

/** Winkel, um den der Mars der Erde von der Sonne aus voraus ist, 0 bis 360 Grad. */
export const vorsprung = (jd: number): number => (polar('mars', jd).laenge - polar('earth', jd).laenge + 360) % 360;

export interface Transfer { a: number; e: number; winkel: number; tage: number; start: Polar }

/** Tage vom Perihel bis zur wahren Anomalie `nu` (Bogenmaß, 0 bis π). */
function tageBis(nu: number, a: number, e: number): number {
  const E = 2 * Math.atan2(Math.sqrt(1 - e) * Math.sin(nu / 2), Math.sqrt(1 + e) * Math.cos(nu / 2));
  return (E - e * Math.sin(E)) * 365.25 * a ** 1.5 / (2 * Math.PI);
}

let bahn: Transfer | undefined;
export function transfer(): Transfer {
  if (bahn) return bahn;
  const start = polar('earth', JD_START);
  const ziel = polar('mars', JD_ANKUNFT);
  const winkel = ((ziel.laenge - start.laenge + 360) % 360) * GRAD;
  const e = (ziel.r - start.r) / (start.r - ziel.r * Math.cos(winkel));
  const a = start.r / (1 - e);
  return (bahn = { a, e, winkel: winkel / GRAD, tage: tageBis(Math.min(winkel, Math.PI), a, e), start });
}

const ellipse = (nu: number): Polar => {
  const { a, e, start } = transfer();
  return { r: a * (1 - e * e) / (1 + e * Math.cos(nu * GRAD)), laenge: start.laenge + nu };
};

/** Ort der Sonde; die Flugzeit ist auf die Tage zwischen Start und Ankunft gelegt. */
export function sonde(jd: number): Polar {
  const { a, e, winkel, tage } = transfer();
  const t = Math.min(1, Math.max(0, (jd - JD_START) / (JD_ANKUNFT - JD_START))) * tage;
  let [lo, hi] = [0, winkel];
  for (let i = 0; i < 40; i++) {
    const mitte = (lo + hi) / 2;
    if (tageBis(Math.min(mitte * GRAD, Math.PI), a, e) < t) lo = mitte; else hi = mitte;
  }
  return ellipse((lo + hi) / 2);
}

/** Um so viele Grad verfehlt eine halbe Bahn, die an diesem Tag beginnt, den Mars (positiv: er ist schon weiter). */
export function verfehlt(jd: number): number {
  const e = polar('earth', jd);
  let tage = 259;
  for (let i = 0; i < 6; i++) tage = 365.25 * ((e.r + polar('mars', jd + tage).r) / 2) ** 1.5 / 2;
  return ((polar('mars', jd + tage).laenge - e.laenge - 180 + 540) % 360) - 180;
}

let naechstes: number | undefined;
/** Nächster Tag nach dem Start, an dem eine halbe Bahn wieder genau beim Mars endet. */
export function naechstesFenster(): number {
  if (naechstes !== undefined) return naechstes;
  // Gut zwei Jahre später wird der Fehlwinkel wieder null (fallend; bei ±180 springt er nur).
  let jd = JD_START + 600;
  while (!(verfehlt(jd) >= 0 && verfehlt(jd + 1) < 0 && verfehlt(jd) < 10)) jd++;
  return (naechstes = jd + verfehlt(jd) / (verfehlt(jd) - verfehlt(jd + 1)));
}

export const monateSeitStart = (jd: number): number => (jd - JD_START) / (365.25 / 12);

/* ---------- Zeichnen ---------- */

const hochformat = (): boolean => window.innerHeight > window.innerWidth;
const ERD_FARBE = '#5b9dff';
const gold = `rgb(${GOLD})`;

function feld(): { sonne: Punkt; ae: number } {
  return hochformat() ? { sonne: { x: 270, y: 500 }, ae: 122 } : { sonne: { x: 480, y: 292 }, ae: 108 };
}

/** Der Startort liegt unten; gezählt wird gegen den Uhrzeigersinn (Blick von Norden). */
function ort(p: Polar): Punkt {
  const { sonne, ae } = feld();
  const w = (p.laenge - transfer().start.laenge - 90) * GRAD;
  return { x: sonne.x + Math.cos(w) * p.r * ae, y: sonne.y - Math.sin(w) * p.r * ae };
}

function zug(ctx: CanvasRenderingContext2D, punkte: readonly Punkt[], farbe: string, breite: number, strich: number[] = []): void {
  ctx.save();
  ctx.strokeStyle = farbe;
  ctx.lineWidth = breite;
  ctx.lineCap = 'round';
  ctx.setLineDash(strich);
  ctx.beginPath();
  punkte.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.stroke();
  ctx.restore();
}

/** Himmel, Sonne und die beiden Planetenbahnen. */
function grund(ctx: CanvasRenderingContext2D): void {
  nachthimmel(ctx);
  for (const [id, umlauf, farbe] of [['earth', 365.25, '91, 157, 255'], ['mars', 687, '232, 105, 60']] as const) {
    zug(ctx, Array.from({ length: 121 }, (_, i) => ort(polar(id, JD_START + i * umlauf / 120))), `rgba(${farbe}, 0.55)`, 2);
  }
  const { sonne } = feld();
  const g = ctx.createRadialGradient(sonne.x, sonne.y, 0, sonne.x, sonne.y, 44);
  g.addColorStop(0, 'rgba(255, 214, 107, 1)');
  g.addColorStop(0.4, 'rgba(255, 190, 60, 0.5)');
  g.addColorStop(1, 'rgba(255, 190, 60, 0)');
  punktMitName(ctx, sonne, g as unknown as string, 44);
  punktMitName(ctx, sonne, '#ffd66b', 16);
  schrift(ctx, koerperName('sun'), sonne.x, sonne.y + 40, { groesse: 22, lage: 'center' });
}

/** Name neben dem Planeten, von der Sonne weg (`weit` < 0: zur Sonne hin); am Bildrand rutscht er darüber. */
function name(ctx: CanvasRenderingContext2D, p: Punkt, text: string, weit: number): void {
  const { sonne } = feld();
  const d = Math.hypot(p.x - sonne.x, p.y - sonne.y) / Math.sign(weit);
  const [ux, uy] = [(p.x - sonne.x) / d, (p.y - sonne.y) / d];
  const abstand = Math.abs(weit);
  if (p.x + ux * abstand > window.innerWidth - 80) {
    schrift(ctx, text, p.x, p.y - abstand - 8, { groesse: 26, lage: 'center' });
    return;
  }
  const lage: CanvasTextAlign = ux > 0.5 ? 'left' : ux < -0.5 ? 'right' : 'center';
  schrift(ctx, text, p.x + ux * abstand, p.y + uy * (abstand + 6), { groesse: 26, lage });
}

/** Die Erde; `innen` setzt den Namen zur Sonne hin, wenn außen die Sonde fliegt. */
const erde = (ctx: CanvasRenderingContext2D, jd: number, innen = false): Punkt => {
  const p = ort(polar('earth', jd));
  punktMitName(ctx, p, ERD_FARBE, 12);
  name(ctx, p, koerperName('earth'), innen ? -26 : 24);
  return p;
};

const mars = (ctx: CanvasRenderingContext2D, jd: number, durchmesser = 30): Punkt => {
  const p = ort(polar('mars', jd));
  scheibe(ctx, 'mars', p, durchmesser);
  name(ctx, p, koerperName('mars'), durchmesser / 2 + 14);
  return p;
};

/** Fliegt die Sonde im Bild dicht an der Erde vorbei? */
const nahBeiDerErde = (jd: number): boolean => {
  const [a, b] = [ort(sonde(jd)), ort(polar('earth', jd))];
  return jd > JD_START + 20 && Math.hypot(a.x - b.x, a.y - b.y) < 70;
};

const datum = (jd: number): string => new Intl.DateTimeFormat(jeSprache('de-DE', 'en-GB'), {
  day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
}).format(jdToDate(jd));

/** Plätze für die Zeilen: hoch unter der Zeichnung, quer links und rechts daneben. */
function zeile(n: 0 | 1): { x: number; y: number } {
  return hochformat() ? { x: 270, y: [236, 712][n]! } : { x: [135, 848][n]!, y: 250 };
}

function hinweis(ctx: CanvasRenderingContext2D): void {
  const hoch = hochformat();
  schrift(ctx, jeSprache('energiearme Beispielbahn', 'example of a low-energy path'), hoch ? 270 : 825, hoch ? 758 : 440,
    { groesse: hoch ? 20 : 18, farbe: '#8e99b0', lage: 'center' });
}

function flugbahn(ctx: CanvasRenderingContext2D, bis: number, ganz: number): void {
  const punkte = (ende: number): Punkt[] => Array.from({ length: 61 }, (_, i) => ort(ellipse(i / 60 * ende)));
  const { winkel } = transfer();
  if (ganz > 0) zug(ctx, punkte(winkel * ganz), `rgba(${GOLD}, 0.85)`, 3, [9, 9]);
  if (bis > JD_START) {
    const jetzt = sonde(bis);
    zug(ctx, punkte(jetzt.laenge - transfer().start.laenge), gold, 6);
  }
}

function sondePunkt(ctx: CanvasRenderingContext2D, jd: number): void {
  const p = ort(sonde(jd));
  punktMitName(ctx, p, '#ffffff', 8);
  ring(ctx, p, 13, gold, 3);
  const { sonne } = feld();
  // Innen neben der Bahn, damit der Name nie auf dem des Mars liegt; neben der Erde außen.
  const d = Math.hypot(sonne.x - p.x, sonne.y - p.y) * (nahBeiDerErde(jd) ? -1 : 1);
  schrift(ctx, jeSprache('Sonde', 'Probe'), p.x + (sonne.x - p.x) / d * 46, p.y + (sonne.y - p.y) / d * 30,
    { groesse: 24, farbe: gold, lage: 'center' });
}

function zeichneFensterFrage(ctx: CanvasRenderingContext2D): void {
  const jd = bildJd();
  if (jd === undefined) return;
  grund(ctx);
  const e = ort(polar('earth', jd));
  const m = ort(polar('mars', jd));
  zug(ctx, [e, m], 'rgba(255, 255, 255, 0.5)', 2, [6, 10]);
  erde(ctx, jd);
  mars(ctx, jd);
  schrift(ctx, jeSprache('Blick von Norden', 'Seen from the north'), hochformat() ? 270 : 825, hochformat() ? 772 : 440,
    { groesse: 20, farbe: '#8e99b0', lage: 'center' });
}

function zeichneFensterBahn(ctx: CanvasRenderingContext2D): void {
  const uhr = bildJd();
  if (uhr === undefined) return;
  const t = uhr - (JD_START - BAHN_VORLAUF);
  const jd = Math.max(JD_START, uhr);
  const stufe = (von: number, bis: number): number => Math.min(1, Math.max(0, (t - von) / (bis - von)));
  grund(ctx);

  // Der falsche Weg: geradeaus dorthin, wo der Mars beim Start steht.
  const a = ort(polar('earth', JD_START));
  const b = ort(polar('mars', JD_START));
  const u = stufe(0.2, 1.1);
  // Ist der falsche Weg gezeigt, verschwindet er ganz: Er soll nicht neben der fliegenden Sonde stehen bleiben.
  ctx.save();
  ctx.globalAlpha = 1 - stufe(2.4, 3.0);
  if (u > 0) zug(ctx, [a, { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u }], '#ffffff', 3, [8, 10]);
  if (t > 1.3) {
    const mitte = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    for (const s of [-1, 1]) linie(ctx, { x: mitte.x - 20, y: mitte.y - 20 * s }, { x: mitte.x + 20, y: mitte.y + 20 * s }, '#ff3b30', 9);
    schrift(ctx, jeSprache('nicht geradeaus', 'not straight'), mitte.x, mitte.y + 70, { groesse: 25, farbe: '#ff8a80', lage: 'center' });
  }
  ctx.restore();

  flugbahn(ctx, jd, stufe(1.9, BAHN_VORLAUF));
  erde(ctx, jd, nahBeiDerErde(jd));
  mars(ctx, jd);
  if (t > BAHN_VORLAUF - 0.6) sondePunkt(ctx, jd);
  const z = zeile(0);
  schrift(ctx, jd <= JD_START + 0.5 ? jeSprache('Start', 'Launch') : jeSprache('unterwegs', 'on the way'), z.x,
    hochformat() ? z.y - 34 : z.y - 40, { groesse: 30, farbe: gold, lage: 'center' });
  schrift(ctx, datum(jd), z.x, z.y, { groesse: hochformat() ? 30 : 27, lage: 'center' });
  hinweis(ctx);
}

function zeichneFensterZiel(ctx: CanvasRenderingContext2D): void {
  const jd = bildJd();
  if (jd === undefined) return;
  const hoch = hochformat();
  const da = jd >= JD_ANKUNFT - 0.5;
  grund(ctx);
  flugbahn(ctx, jd, 1);
  const treff = ort(polar('mars', JD_ANKUNFT));
  ctx.save();
  ctx.setLineDash([6, 6]);
  ring(ctx, treff, 24, gold, 3);
  ctx.restore();
  erde(ctx, jd, !da && nahBeiDerErde(jd));
  mars(ctx, jd);
  if (!da) sondePunkt(ctx, jd);
  else {
    ring(ctx, treff, 24, gold, 6);
    ring(ctx, treff, 36, `rgba(${GOLD}, 0.5)`, 4);
    schrift(ctx, jeSprache('Treffpunkt', 'Rendezvous'), treff.x + 44, treff.y - 16, { groesse: 27, farbe: gold });
  }
  const z = zeile(0);
  schrift(ctx, da ? jeSprache('Ankunft', 'Arrival') : jeSprache('unterwegs', 'on the way'), z.x, hoch ? z.y - 34 : z.y - 40,
    { groesse: 30, farbe: gold, lage: 'center' });
  schrift(ctx, datum(jd), z.x, z.y, { groesse: hoch ? 30 : 27, lage: 'center' });
  const n = zeile(1);
  const tag = `${jeSprache('Tag', 'Day')} ${Math.round(jd - JD_START)}`;
  schrift(ctx, tag, n.x, n.y, { groesse: hoch ? 46 : 44, farbe: gold, lage: 'center' });
  hinweis(ctx);
}

/** Winkel an der Sonne zwischen Erde und Mars. */
function keil(ctx: CanvasRenderingContext2D, jd: number, passt: boolean): void {
  const { sonne } = feld();
  const winkel = (id: 'earth' | 'mars'): number => {
    const p = ort(polar(id, jd));
    linie(ctx, sonne, p, passt ? `rgba(${GOLD}, 0.9)` : 'rgba(255, 255, 255, 0.35)', passt ? 4 : 2);
    return Math.atan2(p.y - sonne.y, p.x - sonne.x);
  };
  const von = winkel('earth');
  const bis = winkel('mars');
  ctx.save();
  ctx.fillStyle = passt ? `rgba(${GOLD}, 0.35)` : 'rgba(255, 255, 255, 0.12)';
  ctx.beginPath();
  ctx.moveTo(sonne.x, sonne.y);
  // Gegen den Uhrzeigersinn von der Erde zum Mars, so zählt der Vorsprung.
  ctx.arc(sonne.x, sonne.y, 62, von, bis, true);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function zeichneFensterTakt(ctx: CanvasRenderingContext2D): void {
  const jd = bildJd();
  if (jd === undefined) return;
  const hoch = hochformat();
  const ende = jd >= naechstesFenster() - 1;
  const passt = ende || jd < JD_START + 12;
  grund(ctx);
  keil(ctx, jd, passt);
  erde(ctx, jd);
  mars(ctx, jd);
  const z = zeile(0);
  if (passt) {
    schrift(ctx, ende ? jeSprache('wieder Startfenster', 'launch window again') : jeSprache('Startfenster', 'Launch window'),
      z.x, hoch ? z.y - 34 : z.y - 40, { groesse: hoch ? 30 : 27, farbe: gold, lage: 'center' });
  }
  const monat = new Intl.DateTimeFormat(jeSprache('de-DE', 'en-GB'), { month: 'long', year: 'numeric', timeZone: 'UTC' })
    .format(jdToDate(jd));
  schrift(ctx, ende ? jeSprache('Ende 2028', 'Late 2028') : monat, z.x, z.y, { groesse: 30, lage: 'center' });
  // Der Abstand schwankt, weil die Bahnen keine Kreise sind; darum steht hier das Mittel und zählt nicht hoch.
  // Im Hochformat stehen zwei Zeilen unter der Marsbahn und noch über dem unteren Fünftel.
  const n = zeile(1);
  // Im Querformat über der Höhe, auf der am Ende der Name „Mars“ rechts neben der Bahn steht.
  const [oben, unten] = hoch ? [n.y + 14, n.y + 54] : [n.y - 74, n.y - 30];
  const gross = { groesse: hoch ? 46 : 36, farbe: gold, lage: 'center' as const };
  const klein = { groesse: hoch ? 28 : 26, lage: 'center' as const };
  if (jeSprache('de', 'en') === 'de') {
    schrift(ctx, 'im Mittel alle', n.x, oben, klein);
    schrift(ctx, '26 Monate', n.x, unten, gross);
  } else {
    schrift(ctx, 'every 26 months', n.x, oben, { ...gross, groesse: hoch ? 42 : 27 });
    schrift(ctx, 'on average', n.x, unten, klein);
  }
}

export const FENSTER_EINBLENDUNGEN = {
  fensterfrage: zeichneFensterFrage,
  fensterbahn: zeichneFensterBahn,
  fensterziel: zeichneFensterZiel,
  fenstertakt: zeichneFensterTakt,
} satisfies Record<string, (ctx: CanvasRenderingContext2D) => void>;
