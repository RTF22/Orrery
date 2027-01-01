/**
 * Zeichnungen für Anfang und Schluss der Mond-Woche: Supermond neben Feuerring, die Mondbahn von oben
 * (maßstäblich, Erde und Mond vergrößert), die Ringspur auf der Erde und der Mondaufgang. Alle Lagen, Größen
 * und Zeiten kommen aus der Simulation. `einblendungen.ts` ruft `zeichneMond`.
 */
import { bodyIndex } from '../../src/data/index';
import { letztePose } from '../../src/render/camera/controller';
import { beobachte, besterOrt, richtungAmOrt, type Ort } from '../../src/sim/beobachter';
import { erdAchsenEkliptik } from '../../src/sim/erde';
import { positionAt } from '../../src/sim/orbit';
import { zentralpunkt } from '../../src/sim/sonnenfinsternis';
import type { Vec3 } from '../../src/sim/types';
import { laenge, minus, normiert, punkt } from '../../src/sim/vektor';
import {
  JD_APOGAEUM, JD_APOGAEUM_FEBRUAR, JD_FINSTERNIS, JD_PERIGAEUM, JD_VOLLMOND_JANUAR,
} from './drehbuch-mond';
import { bildschirmPunkt } from './einblendungen';
import { nachthimmel, scheibe } from './einblendungen-groesse';
import {
  GOLD, GRAD, bildJd, jeSprache, koerperName, linie, punktMitName, ring, schrift, type Punkt,
} from './einblendungen-helfer';
import { REIHE_EINBLENDUNGEN } from './einblendungen-mond-reihe';
import { NAEHE_EINBLENDUNGEN } from './einblendungen-mond-naehe';
import { JUPITER_EINBLENDUNGEN } from './einblendungen-mond-jupiter';
import { WINTER_EINBLENDUNGEN } from './einblendungen-mond-winter';
import { SUPER_EINBLENDUNGEN } from './einblendungen-mond-super';
import { VOLLMOND_EINBLENDUNGEN } from './einblendungen-mond-vollmond';
import { anteil, hinweis, hochformat, kmText, mische, mondAbstandKm, mondVonErde, radiusKm, weich } from './einblendungen-mond-helfer';

/* ---------- Scheinbare Größen ---------- */

/** Scheinbarer Durchmesser in Bogenminuten, vom Erdmittelpunkt aus. */
export function durchmesserMinuten(id: 'sun' | 'moon', jd: number): number {
  const erde = positionAt('earth', bodyIndex, jd);
  const d = laenge(minus(positionAt(id, bodyIndex, jd), erde));
  return 2 * Math.asin(radiusKm(id) / d) / GRAD * 60;
}

let ringOrt: { sonne: number; mond: number } | undefined;

/** Sonne und Mond am besten Ort der Finsternis vom 06.02.2027: Durchmesser in Bogenminuten. */
export function feuerring(): { sonne: number; mond: number } {
  if (!ringOrt) {
    const b = besterOrt(bodyIndex, JD_FINSTERNIS)!;
    const l = beobachte(bodyIndex, b.ort, b.jd);
    ringOrt = { sonne: 120 * l.sonne.radiusDeg, mond: 120 * l.mond.radiusDeg };
  }
  return ringOrt;
}

/** Sonne mit Randverdunklung, davor der Mond, um `weg` (in Sonnendurchmessern) nach rechts oben versetzt. */
export function ringsonne(ctx: CanvasRenderingContext2D, mitte: Punkt, ppm: number, weg: number): void {
  const f = feuerring();
  const r = f.sonne * ppm / 2;
  const hof = ctx.createRadialGradient(mitte.x, mitte.y, r, mitte.x, mitte.y, 1.25 * r);
  hof.addColorStop(0, 'rgba(255, 150, 40, 0.45)');
  hof.addColorStop(1, 'rgba(255, 150, 40, 0)');
  punktMitName(ctx, mitte, hof as unknown as string, 1.25 * r);
  const g = ctx.createRadialGradient(mitte.x, mitte.y, 0, mitte.x, mitte.y, r);
  g.addColorStop(0, '#fff3c4');
  g.addColorStop(0.75, '#ffc54a');
  g.addColorStop(1, '#f07a12');
  punktMitName(ctx, mitte, g as unknown as string, r);
  const versatz = weg * f.sonne * ppm;
  punktMitName(ctx, { x: mitte.x + versatz * 0.92, y: mitte.y - versatz * 0.4 }, '#05060b', f.mond * ppm / 2);
}

/* ---------- Supermond neben Feuerring ---------- */

function zeichneZwei(ctx: CanvasRenderingContext2D): void {
  const p = anteil();
  if (p === undefined) return;
  nachthimmel(ctx);
  const hoch = hochformat();
  const a = hoch ? { x: 270, y: 362 } : { x: 250, y: 285 };
  const b = hoch ? { x: 270, y: 624 } : { x: 710, y: 285 };
  // Ein Maßstab für beide: Pixel je Bogenminute.
  const ppm = hoch ? 6.1 : 8;
  scheibe(ctx, 'mond', a, durchmesserMinuten('moon', JD_VOLLMOND_JANUAR) * ppm);
  schrift(ctx, jeSprache('22. Januar', '22 January'), a.x, hoch ? 484 : 450, { groesse: 30, lage: 'center' });
  ctx.save();
  ctx.globalAlpha = weich(p, 0.28, 0.4);
  ringsonne(ctx, b, ppm, 1.3 * (1 - weich(p, 0.38, 0.72)));
  schrift(ctx, jeSprache('6. Februar', '6 February'), b.x, hoch ? 748 : 450, { groesse: 30, lage: 'center' });
  ctx.restore();
  hinweis(ctx, 'gleicher Maßstab', 'same scale', hoch ? 440 : 480, hoch ? 484 : 450);
}

/* ---------- Mondbahn von oben ---------- */

interface Draufsicht {
  erde: Punkt; s: number;
  /** Lage des Monds zur Erde (km, Ekliptik) im Bild. */
  bild: (v: { x: number; y: number }) => Punkt;
}

/** Draufsicht von Norden, gedreht: Die Erdnähe vom 21.01. liegt hochkant unten, quer rechts. */
export function draufsicht(hoch = hochformat()): Draufsicht {
  const erde = hoch ? { x: 270, y: 466 } : { x: 462, y: 296 };
  const s = hoch ? 0.000495 : 0.00044;
  const n = mondVonErde(JD_PERIGAEUM);
  const dreh = (hoch ? Math.PI / 2 : 0) - Math.atan2(-n.y, n.x);
  const [c, sn] = [Math.cos(dreh), Math.sin(dreh)];
  return { erde, s, bild: (v) => ({ x: erde.x + s * (v.x * c + v.y * sn), y: erde.y + s * (v.x * sn - v.y * c) }) };
}

/** Halbmesser des Vergleichskreises: Mitte zwischen nächster und fernster Lage. */
export const vergleichsKm = (): number => (mondAbstandKm(JD_APOGAEUM) + mondAbstandKm(JD_PERIGAEUM)) / 2;

let bahnpunkte: Vec3[] | undefined;
const bahn = (): Vec3[] => (bahnpunkte ??= Array.from({ length: 221 }, (_, i) =>
  mondVonErde(JD_APOGAEUM + (JD_APOGAEUM_FEBRUAR - JD_APOGAEUM) * i / 220)));

/** Vergleichskreis, Bahn und Erde. */
function grundriss(ctx: CanvasRenderingContext2D, d: Draufsicht): void {
  nachthimmel(ctx);
  ctx.save();
  ctx.setLineDash([4, 8]);
  ring(ctx, d.erde, vergleichsKm() * d.s, 'rgba(255, 255, 255, 0.55)', 2);
  ctx.restore();
  const punkte = bahn().map(d.bild);
  for (let i = 1; i < punkte.length; i++) linie(ctx, punkte[i - 1]!, punkte[i]!, `rgb(${GOLD})`, 3);
  scheibe(ctx, 'erdevoll', d.erde, 34);
  schrift(ctx, koerperName('earth'), d.erde.x, d.erde.y + 34, { groesse: 22, lage: 'center' });
}

/** Mond als Kugel von oben, die der Sonne zugewandte Hälfte hell. */
function mondOben(ctx: CanvasRenderingContext2D, d: Draufsicht, jd: number): Punkt {
  const p = d.bild(mondVonErde(jd));
  const e = positionAt('earth', bodyIndex, jd);
  const sonne = d.bild({ x: -e.x, y: -e.y });
  const w = Math.atan2(sonne.y - d.erde.y, sonne.x - d.erde.x);
  punktMitName(ctx, p, '#454b5c', 14);
  ctx.fillStyle = '#f2efe4';
  ctx.beginPath();
  ctx.arc(p.x, p.y, 14, w - Math.PI / 2, w + Math.PI / 2);
  ctx.fill();
  return p;
}

/** Marke auf der Bahn mit Name und Entfernung außen daneben. */
function marke(ctx: CanvasRenderingContext2D, d: Draufsicht, jd: number, name: string): void {
  const p = d.bild(mondVonErde(jd));
  ring(ctx, p, 19, '#ffffff', 2.5);
  const zeilen = [name, kmText(Math.round(mondAbstandKm(jd) / 1000) * 1000)];
  const oben = p.y < d.erde.y;
  zeilen.forEach((text, i) => {
    const stil = { groesse: i === 1 ? 30 : 23, farbe: i === 1 ? `rgb(${GOLD})` : '#ffffff' };
    if (hochformat()) schrift(ctx, text, p.x, p.y + (oben ? -66 + 32 * i : 40 + 32 * i), { ...stil, lage: 'center' });
    else {
      const rechts = p.x > d.erde.x;
      schrift(ctx, text, p.x + (rechts ? 32 : -32), p.y - 16 + 32 * i, { ...stil, lage: rechts ? 'left' : 'right' });
    }
  });
}

/** Ein Umlauf von der Erdferne bis zur nächsten; die Entfernung zählt mit. */
function umlauf(ctx: CanvasRenderingContext2D, p: number, immer: boolean): void {
  const d = draufsicht();
  grundriss(ctx, d);
  const jd = mische(JD_APOGAEUM, JD_APOGAEUM_FEBRUAR, weich(p, 0.04, 0.94));
  if (immer || jd >= JD_PERIGAEUM - 0.4) marke(ctx, d, JD_PERIGAEUM, jeSprache('nah', 'close'));
  marke(ctx, d, JD_APOGAEUM, jeSprache('fern', 'far'));
  const mond = mondOben(ctx, d, jd);
  linie(ctx, d.erde, mond, 'rgba(255, 255, 255, 0.7)', 2);
  const mitte = { x: (d.erde.x + mond.x) / 2, y: (d.erde.y + mond.y) / 2 };
  schrift(ctx, kmText(mondAbstandKm(jd)), mitte.x + 10, mitte.y - 14, { groesse: 24 });
  const z = hochformat() ? { x: 24, y: 738, lage: 'left' as const } : { x: 24, y: 440, lage: 'left' as const };
  ctx.save();
  ctx.setLineDash([4, 8]);
  linie(ctx, { x: z.x, y: z.y }, { x: z.x + 34, y: z.y }, 'rgba(255, 255, 255, 0.55)', 2);
  ctx.restore();
  hinweis(ctx, 'Kreis zum Vergleich', 'circle for comparison', z.x + 42, z.y, z.lage);
  hinweis(ctx, 'Erde und Mond vergrößert', 'Earth and Moon enlarged', hochformat() ? 24 : 24, hochformat() ? 764 : 466, 'left');
}

function zeichneBahn(ctx: CanvasRenderingContext2D): void {
  const p = anteil();
  if (p !== undefined) umlauf(ctx, p, false);
}

function zeichneKurz(ctx: CanvasRenderingContext2D): void {
  const p = anteil();
  if (p !== undefined) umlauf(ctx, p, true);
}

/** Drei Pfeile aus der Richtung der Sonne, am Rand des Bildes. */
function sonnenlicht(ctx: CanvasRenderingContext2D, d: Draufsicht, jd: number): void {
  const e = positionAt('earth', bodyIndex, jd);
  const q = d.bild({ x: -e.x, y: -e.y });
  const u = { x: q.x - d.erde.x, y: q.y - d.erde.y };
  const l = Math.hypot(u.x, u.y);
  const s = { x: u.x / l, y: u.y / l };
  const hoch = hochformat();
  const start = hoch ? { x: 92, y: 262 } : { x: 96, y: 210 };
  for (let i = -1; i < 2; i++) {
    const a = { x: start.x + 34 * i * -s.y, y: start.y + 34 * i * s.x };
    const spitze = { x: a.x - 34 * s.x, y: a.y - 34 * s.y };
    const fuss = { x: a.x + 34 * s.x, y: a.y + 34 * s.y };
    linie(ctx, fuss, spitze, '#ffdc8a', 4);
    for (const dreh of [0.5, -0.5]) {
      const w = Math.atan2(s.y, s.x) + dreh;
      linie(ctx, spitze, { x: spitze.x + 14 * Math.cos(w), y: spitze.y + 14 * Math.sin(w) }, '#ffdc8a', 4);
    }
  }
  schrift(ctx, jeSprache('Sonnenlicht', 'Sunlight'), start.x, hoch ? 198 : 130, { groesse: 22, farbe: '#ffdc8a', lage: 'center' });
}

function zeichneVoll(ctx: CanvasRenderingContext2D): void {
  const p = anteil();
  if (p === undefined) return;
  const d = draufsicht();
  grundriss(ctx, d);
  const hoch = hochformat();
  const jd = mische(JD_PERIGAEUM - 9, JD_VOLLMOND_JANUAR, weich(p, 0, 0.5));
  sonnenlicht(ctx, d, jd);
  ring(ctx, d.bild(mondVonErde(JD_PERIGAEUM)), 6, '#ffffff', 2.5);
  const mond = mondOben(ctx, d, jd);
  const nahe = d.bild(mondVonErde(JD_PERIGAEUM));
  const t = hoch ? { x: nahe.x - 30, y: nahe.y + 22, lage: 'right' as const } : { x: nahe.x + 30, y: nahe.y - 40, lage: 'left' as const };
  if (jd >= JD_PERIGAEUM) schrift(ctx, jeSprache('nächster Punkt', 'closest point'), t.x, t.y, { groesse: 23, lage: t.lage });
  if (p > 0.5) {
    const v = hoch ? { x: mond.x - 30, y: mond.y + 56, lage: 'right' as const } : { x: mond.x + 30, y: mond.y + 22, lage: 'left' as const };
    schrift(ctx, jeSprache('Vollmond', 'Full Moon'), v.x, v.y, { groesse: 27, farbe: `rgb(${GOLD})`, lage: v.lage });
    schrift(ctx, jeSprache('14 Stunden später', '14 hours later'), v.x, v.y + 30, { groesse: 22, farbe: `rgb(${GOLD})`, lage: v.lage });
  }
  if (p > 0.6) {
    const e = hoch ? { x: 405, y: 676, r: 54 } : { x: 866, y: 122, r: 60 };
    scheibe(ctx, 'mond', e, 2 * e.r);
    schrift(ctx, jeSprache('so sehen wir ihn', 'what we see'), e.x, e.y + e.r + 20, { groesse: 21, lage: 'center' });
  }
  hinweis(ctx, 'Erde und Mond vergrößert', 'Earth and Moon enlarged', 24, hoch ? 764 : 466, 'left');
}

/** Erst die Bahn: der Mond wandert auf die ferne Seite. Dann sein Gang vor die Sonne. */
function zeichneNeu(ctx: CanvasRenderingContext2D): void {
  const p = anteil();
  if (p === undefined) return;
  const hoch = hochformat();
  if (p < 0.38) {
    const d = draufsicht();
    grundriss(ctx, d);
    const jd = mische(JD_VOLLMOND_JANUAR, JD_FINSTERNIS, weich(p, 0.02, 0.27));
    sonnenlicht(ctx, d, jd);
    const mond = mondOben(ctx, d, jd);
    const v = hoch ? { x: mond.x + 30, y: mond.y - 34, lage: 'left' as const } : { x: mond.x - 30, y: mond.y - 6, lage: 'right' as const };
    if (p > 0.27) {
      schrift(ctx, jeSprache('Neumond', 'New Moon'), v.x, v.y, { groesse: 27, farbe: `rgb(${GOLD})`, lage: v.lage });
      schrift(ctx, kmText(mondAbstandKm(JD_FINSTERNIS)), v.x, v.y + 32, { groesse: 27, farbe: `rgb(${GOLD})`, lage: v.lage });
    }
    hinweis(ctx, 'Erde und Mond vergrößert', 'Earth and Moon enlarged', 24, hoch ? 764 : 466, 'left');
    return;
  }
  nachthimmel(ctx);
  const mitte = hoch ? { x: 270, y: 460 } : { x: 480, y: 285 };
  const ppm = hoch ? 10.5 : 8.6;
  const weg = 1.25 * (1 - weich(p, 0.42, 0.8));
  ringsonne(ctx, mitte, ppm, weg);
  // Zum Vergleich: so groß wäre der Mond vom 22. Januar.
  if (p > 0.55 && p < 0.86) {
    ctx.save();
    ctx.setLineDash([7, 7]);
    const v = weg * feuerring().sonne * ppm;
    ring(ctx, { x: mitte.x + v * 0.92, y: mitte.y - v * 0.4 }, durchmesserMinuten('moon', JD_VOLLMOND_JANUAR) * ppm / 2, '#8fd6ff', 3);
    ctx.restore();
    schrift(ctx, jeSprache('gestrichelt: Mond am 22. Januar', 'dashed: Moon on 22 January'), mitte.x, hoch ? 672 : 118,
      { groesse: 22, farbe: '#8fd6ff', lage: 'center' });
  }
  schrift(ctx, p < 0.84 ? jeSprache('Der Mond ist zu klein', 'The Moon is too small') : jeSprache('Feuerring', 'Ring of fire'),
    mitte.x, hoch ? 720 : 456, { groesse: p < 0.84 ? 30 : 42, farbe: `rgb(${GOLD})`, lage: 'center' });
}

/* ---------- Ringspur auf der Erde ---------- */

export interface Spurpunkt { jd: number; breiteDeg: number; laengeDeg: number }

let spur: Spurpunkt[] | undefined;

/** Zentrallinie der Finsternis vom 06.02.2027, alle zwei Minuten. */
export function ringspur(): Spurpunkt[] {
  if (!spur) {
    spur = [];
    for (let jd = JD_FINSTERNIS - 0.13; jd <= JD_FINSTERNIS + 0.13; jd += 2 / 1440) {
      const z = zentralpunkt(bodyIndex, jd);
      if (z) spur.push({ jd, breiteDeg: z.breiteDeg, laengeDeg: z.laengeDeg });
    }
  }
  return spur;
}

/** Punkt der Erdoberfläche im Bild; null auf der abgewandten Seite. */
function aufErde(ort: Ort, jd: number): Punkt | null {
  const pose = letztePose();
  if (!pose) return null;
  const { nordpol, nullmeridian, osten } = erdAchsenEkliptik(jd);
  const [b, l] = [ort.breiteDeg * GRAD, ort.laengeDeg * GRAD];
  const [x, y, z] = [Math.cos(b) * Math.cos(l), Math.cos(b) * Math.sin(l), Math.sin(b)];
  const n = {
    x: x * nullmeridian.x + y * osten.x + z * nordpol.x,
    y: x * nullmeridian.y + y * osten.y + z * nordpol.y,
    z: x * nullmeridian.z + y * osten.z + z * nordpol.z,
  };
  const kamera = minus(pose.positionKm, positionAt('earth', bodyIndex, pose.jd));
  if (punkt(n, normiert(kamera)) < radiusKm('earth') / laenge(kamera) + 0.04) return null;
  return bildschirmPunkt('earth', n);
}

const LAENDER = [
  { breiteDeg: -6, laengeDeg: -58, de: 'Südamerika', en: 'South America' },
  { breiteDeg: 20, laengeDeg: -4, de: 'Westafrika', en: 'West Africa' },
] as const;

function zeichneOrt(ctx: CanvasRenderingContext2D): void {
  const jd = bildJd();
  if (jd === undefined) return;
  const linienzug = (bis: number, farbe: string, breite: number): void => {
    let vorher: Punkt | null = null;
    for (const s of ringspur()) {
      if (s.jd > bis) break;
      const q = aufErde(s, jd);
      if (q && vorher) linie(ctx, vorher, q, farbe, breite);
      vorher = q;
    }
  };
  linienzug(Infinity, 'rgba(255, 204, 77, 0.45)', 3);
  linienzug(jd, `rgb(${GOLD})`, 8);
  const z = zentralpunkt(bodyIndex, jd);
  const q = z && aufErde(z, jd);
  if (q) ring(ctx, q, 16, '#ffffff', 3);
  for (const land of LAENDER) {
    const o = aufErde(land, jd);
    if (o) schrift(ctx, jeSprache(land.de, land.en), o.x, o.y, { groesse: 26, lage: 'center' });
  }
  const { innerWidth: b } = window;
  const stil = { groesse: 23, farbe: `rgb(${GOLD})`, lage: 'center' } as const;
  if (hochformat()) {
    schrift(ctx, jeSprache('Gold: hier ist der Ring zu sehen', 'Gold: where the ring is visible'), b / 2, 750, stil);
    return;
  }
  // Im Querformat neben dem Globus, darunter läge der Text auf der Kugel.
  schrift(ctx, jeSprache('Gold: hier ist', 'Gold: where the'), 805, 350, stil);
  schrift(ctx, jeSprache('der Ring zu sehen', 'ring is visible'), 805, 380, stil);
}

/* ---------- Mondaufgang ---------- */

/** Ort und Zonenzeit je Sprache: Kassel (MEZ) und New York (Eastern). */
export const AUFGANG = {
  de: { ort: { breiteDeg: 51.3, laengeDeg: 9.5 }, stunden: 1, name: 'Kassel' },
  en: { ort: { breiteDeg: 40.7, laengeDeg: -74 }, stunden: -5, name: 'New York' },
} as const;

const aufgaenge = new Map<string, number>();

/** Aufgang des Monds (Mitte am Horizont) am Abend des 22.01.2027. */
export function mondaufgang(ort: Ort): number {
  const schluessel = `${ort.breiteDeg}`;
  let jd = aufgaenge.get(schluessel);
  if (jd === undefined) {
    // Ab 14 Uhr UTC suchen: Da steht der Mond an beiden Orten unter dem Horizont.
    jd = 2461428.0 + 2 / 24;
    while (richtungAmOrt(bodyIndex, ort, jd, 'moon').hoeheDeg < 0) jd += 1 / 1440;
    aufgaenge.set(schluessel, jd);
  }
  return jd;
}

function uhrzeit(jd: number, stunden: number, en: boolean): string {
  const minuten = Math.round(((jd + 0.5 + stunden / 24) % 1) * 1440);
  const [h, m] = [Math.floor(minuten / 60), String(minuten % 60).padStart(2, '0')];
  return en ? `${((h + 11) % 12) + 1}:${m} ${h < 12 ? 'am' : 'pm'}` : `${h}:${m} Uhr`;
}

export function zeichneAufgang(ctx: CanvasRenderingContext2D): void {
  const p = anteil();
  if (p === undefined) return;
  const hoch = hochformat();
  const en = jeSprache('de', 'en') === 'en';
  const o = AUFGANG[en ? 'en' : 'de'];
  const jd = mondaufgang(o.ort) + mische(4, 70, p) / 1440;
  const m = richtungAmOrt(bodyIndex, o.ort, jd, 'moon');
  const { innerWidth: b, innerHeight: h } = window;
  const horizont = hoch ? 640 : 320;
  // Waagrecht der Azimut von 20° bis 105°, senkrecht dieselbe Teilung mal 1,8, damit der Aufgang auffällt.
  const x = (az: number): number => (az - 20) / 85 * b;
  const jeGrad = b / 85;

  const himmel = ctx.createLinearGradient(0, 0, 0, horizont);
  himmel.addColorStop(0, '#050a1c');
  himmel.addColorStop(0.7, '#1b2a55');
  himmel.addColorStop(1, '#6a5a7c');
  ctx.fillStyle = himmel;
  ctx.fillRect(0, 0, b, h);
  const zufall = (n: number): number => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  for (let i = 0; i < 90; i++) {
    punktMitName(ctx, { x: zufall(i) * b, y: zufall(i + 200) * horizont * 0.7 }, 'rgba(255, 255, 255, 0.55)', 0.5 + zufall(i + 400) ** 3);
  }

  const r = hoch ? 58 : 46;
  const mond = { x: x(m.azimutDeg), y: horizont - m.hoeheDeg * jeGrad * (hoch ? 2.6 : 1.8) };
  const hof = ctx.createRadialGradient(mond.x, mond.y, r, mond.x, mond.y, 2.6 * r);
  hof.addColorStop(0, 'rgba(255, 214, 150, 0.5)');
  hof.addColorStop(1, 'rgba(255, 214, 150, 0)');
  punktMitName(ctx, mond, hof as unknown as string, 2.6 * r);
  scheibe(ctx, 'mond', mond, 2 * r);

  // Land: Hügel mit Bäumen und einem Dach, davor verschwindet der Mond noch.
  ctx.fillStyle = '#0a0d14';
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let px = 0; px <= b; px += 6) ctx.lineTo(px, horizont - 7 * Math.sin(px / 57) - 5 * Math.sin(px / 23));
  ctx.lineTo(b, h);
  ctx.closePath();
  ctx.fill();
  for (let i = 0; i < 26; i++) {
    const px = zufall(i + 40) * b;
    const hoehe = 16 + 26 * zufall(i + 80);
    ctx.beginPath();
    ctx.moveTo(px - 9, horizont);
    ctx.lineTo(px, horizont - hoehe);
    ctx.lineTo(px + 9, horizont);
    ctx.closePath();
    ctx.fill();
  }

  for (const [az, de, eng] of [[45, 'Nordost', 'Northeast'], [90, 'Ost', 'East']] as const) {
    const gold = az === 45;
    linie(ctx, { x: x(az), y: horizont + 14 }, { x: x(az), y: horizont + 30 }, gold ? `rgb(${GOLD})` : '#ffffff', 3);
    schrift(ctx, jeSprache(de, eng), x(az), horizont + 50,
      { groesse: gold ? 34 : 24, farbe: gold ? `rgb(${GOLD})` : '#ffffff', lage: 'center' });
  }
  schrift(ctx, `${o.name} · ${uhrzeit(jd, o.stunden, en)}`, b / 2, horizont + (hoch ? 92 : 80), { groesse: 26, lage: 'center' });
  hinweis(ctx, 'Mond vergrößert gezeichnet', 'Moon drawn enlarged', hoch ? 24 : b - 24, hoch ? 250 : 130, hoch ? 'left' : 'right');
}

/* ---------- Verteiler ---------- */

export const MOND_EINBLENDUNGEN: Record<string, (ctx: CanvasRenderingContext2D) => void> = {
  mondzwei: zeichneZwei,
  mondbahn: zeichneBahn,
  mondkurz: zeichneKurz,
  mondvoll: zeichneVoll,
  mondneu: zeichneNeu,
  mondort: zeichneOrt,
  mondaufgang: zeichneAufgang,
};

/** Zeichnet die Einblendung `art` der Mond-Woche, falls es eine ist. */
export function zeichneMond(art: string | null, ctx: CanvasRenderingContext2D): void {
  if (art === null) return;
  const alle: Record<string, ((ctx: CanvasRenderingContext2D) => void) | undefined> = {
    ...MOND_EINBLENDUNGEN, ...REIHE_EINBLENDUNGEN, ...VOLLMOND_EINBLENDUNGEN, ...SUPER_EINBLENDUNGEN, ...WINTER_EINBLENDUNGEN, ...JUPITER_EINBLENDUNGEN, ...NAEHE_EINBLENDUNGEN,
  };
  if (Object.hasOwn(alle, art)) alle[art]!(ctx);
}
