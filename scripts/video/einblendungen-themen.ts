/**
 * Zeichnungen der Themen-Shorts (`drehbuch-themen.ts`): schematische Draufsichten und Himmelsbilder über dem
 * Bild der App. Alle Lagen kommen aus der Simulation; die Uhrzeit ist die des gezeigten Bildes. Läuft in der
 * Seite (per Vite) und in Vitest; `einblendungen.ts` ruft die Zeichnung nach ihrem Namen auf.
 */
import { bodyIndex } from '../../src/data/index';
import { richtungAmOrt } from '../../src/sim/beobachter';
import { positionAt } from '../../src/sim/orbit';
import { JD_VENUS, MORGEN_ORT, NACHT_RATE } from './drehbuch-themen';
import { zeichneCeresBahn, zeichneCeresHeute, zeichneCeresSpur } from './einblendungen-ceres';
import {
  GOLD, GRAD, bildJd, jeSprache, koerperName, linie, punktMitName, ring, schrift, winkelbogen, type Punkt,
} from './einblendungen-helfer';
import {
  zeichneFinsternisOrt, zeichneIoFernrohr, zeichneIoKurve, zeichneJupiterSchatten, zeichneMondBahnen, zeichneMondSchatten,
  zeichneMondTakt,
} from './einblendungen-jupiter';
import { MARS_EINBLENDUNGEN } from './einblendungen-mars';

/* ---------- Venus: Draufsicht ---------- */

/** Größte Elongation, die die Venus überhaupt erreicht, aufgerundet wie im Text. */
export const VENUS_HOECHSTENS_GRAD = 48;
/** Lage der Erde im Bild und Länge einer Astronomischen Einheit in Pixeln (bei 540 × 960). */
const ERDE: Punkt = { x: 270, y: 628 };
const AE_PX = 265;

export interface VenusDraufsicht {
  erde: Punkt; sonne: Punkt; venus: Punkt;
  /** Winkel an der Erde zwischen Sonne und Venus in Grad. */
  elongationGrad: number;
  /** Punkt im Bild zu einer heliozentrischen Lage in der Ekliptik (km). */
  bild: (km: { x: number; y: number }) => Punkt;
}

/**
 * Draufsicht von Norden, mitgedreht: Die Erde steht fest, die Sonne senkrecht über ihr. Westliche Elongation
 * (Morgenhimmel) liegt dann rechts.
 */
export function venusDraufsicht(jd: number): VenusDraufsicht {
  const e = positionAt('earth', bodyIndex, jd);
  const v = positionAt('venus', bodyIndex, jd);
  const r = Math.hypot(e.x, e.y);
  const hoch = { x: -e.x / r, y: -e.y / r };
  const massstab = AE_PX / 149_597_870.7;
  const bild = (km: { x: number; y: number }): Punkt => {
    const dx = km.x - e.x;
    const dy = km.y - e.y;
    return {
      x: ERDE.x + (dx * hoch.y - dy * hoch.x) * massstab,
      y: ERDE.y - (dx * hoch.x + dy * hoch.y) * massstab,
    };
  };
  const s = { x: -e.x, y: -e.y, z: -e.z };
  const g = { x: v.x - e.x, y: v.y - e.y, z: v.z - e.z };
  const cos = (s.x * g.x + s.y * g.y + s.z * g.z) / (Math.hypot(s.x, s.y, s.z) * Math.hypot(g.x, g.y, g.z));
  return { erde: ERDE, sonne: bild({ x: 0, y: 0 }), venus: bild(v), elongationGrad: Math.acos(cos) / GRAD, bild };
}

/** Keil, Bahn, Sichtlinien, Sonne und Venus; die Erde zeichnet der Aufrufer. */
function zeichneVenusBahn(ctx: CanvasRenderingContext2D, jd: number): VenusDraufsicht {
  const d = venusDraufsicht(jd);
  const { erde, sonne, venus } = d;

  // Keil: In diesem Bereich am Himmel kann die Venus stehen.
  const laenge = AE_PX * 1.22;
  const mitte = -Math.PI / 2;
  const halb = VENUS_HOECHSTENS_GRAD * GRAD;
  const keil = ctx.createRadialGradient(erde.x, erde.y, 0, erde.x, erde.y, laenge);
  keil.addColorStop(0, `rgba(${GOLD}, 0.30)`);
  keil.addColorStop(1, `rgba(${GOLD}, 0.10)`);
  ctx.fillStyle = keil;
  ctx.beginPath();
  ctx.moveTo(erde.x, erde.y);
  ctx.arc(erde.x, erde.y, laenge, mitte - halb, mitte + halb);
  ctx.closePath();
  ctx.fill();
  for (const s of [-1, 1]) {
    const w = mitte + s * halb;
    linie(ctx, erde, { x: erde.x + Math.cos(w) * laenge, y: erde.y + Math.sin(w) * laenge }, `rgba(${GOLD}, 0.55)`, 1.5);
  }

  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i <= 180; i++) {
    const p = d.bild(positionAt('venus', bodyIndex, JD_VENUS + i * 224.701 / 180));
    if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();
  ctx.restore();

  linie(ctx, erde, sonne, 'rgba(255, 255, 255, 0.7)', 2);
  linie(ctx, erde, venus, `rgb(${GOLD})`, 4);
  winkelbogen(ctx, erde, sonne, venus, 84);

  const schein = ctx.createRadialGradient(sonne.x, sonne.y, 0, sonne.x, sonne.y, 52);
  schein.addColorStop(0, 'rgba(255, 244, 200, 1)');
  schein.addColorStop(0.42, 'rgba(255, 190, 60, 0.95)');
  schein.addColorStop(1, 'rgba(255, 160, 30, 0)');
  punktMitName(ctx, sonne, schein as unknown as string, 52);
  // Vor der Sonne ist die Venus sonst nicht zu erkennen.
  punktMitName(ctx, venus, 'rgba(0, 0, 0, 0.7)', 16);
  // Namen stehen über den Punkten: So stoßen sie nicht an den Bildrand und springen nicht.
  punktMitName(ctx, venus, '#f4e3b5', 12, { text: koerperName('venus'), dx: 0, dy: -30, lage: 'center' });
  schrift(ctx, koerperName('sun'), sonne.x, sonne.y - 56, { lage: 'center' });
  return d;
}

/** Laufende Elongation links neben der Erde. */
function zeichneGrad(ctx: CanvasRenderingContext2D, d: VenusDraufsicht): void {
  schrift(ctx, `${Math.round(d.elongationGrad)}°`, d.erde.x - 62, d.erde.y - 6, { groesse: 52, farbe: `rgb(${GOLD})`, lage: 'right' });
}

function zeichneVenusPendel(ctx: CanvasRenderingContext2D): void {
  const jd = bildJd();
  if (jd === undefined) return;
  const d = zeichneVenusBahn(ctx, jd);
  punktMitName(ctx, d.erde, '#5b9dff', 14, { text: koerperName('earth'), dx: 26, dy: 4 });
  zeichneGrad(ctx, d);
}

/** Erde als Scheibe mit Tag- und Nachtseite; der Pfeil zeigt, wohin man um Mitternacht blickt. */
function zeichneVenusNacht(ctx: CanvasRenderingContext2D): void {
  const jd = bildJd();
  if (jd === undefined) return;
  const d = zeichneVenusBahn(ctx, jd);
  const { x, y } = d.erde;
  const radius = 30;
  for (const [von, bis, farbe] of [[Math.PI, 2 * Math.PI, '#79b4ff'], [0, Math.PI, '#14233f']] as const) {
    ctx.fillStyle = farbe;
    ctx.beginPath();
    ctx.arc(x, y, radius, von, bis);
    ctx.fill();
  }
  ring(ctx, d.erde, radius, 'rgba(255, 255, 255, 0.85)', 2);
  schrift(ctx, koerperName('earth'), x + 44, y + 4);
  zeichneGrad(ctx, d);

  // Der Pfeil wächst in der ersten Sekunde aus der Nachtseite.
  const lokal = (jd - JD_VENUS) / NACHT_RATE;
  const u = Math.min(1, Math.max(0, (lokal - 0.4) / 1.1));
  if (u <= 0) return;
  const anfang = { x, y: y + radius + 4 };
  const spitze = y + radius + 4 + 66 * u * u * (3 - 2 * u);
  linie(ctx, anfang, { x, y: spitze - 8 }, '#9cc8ff', 9);
  ctx.fillStyle = '#9cc8ff';
  ctx.beginPath();
  ctx.moveTo(x, spitze + 14);
  ctx.lineTo(x - 19, spitze - 12);
  ctx.lineTo(x + 19, spitze - 12);
  ctx.closePath();
  ctx.fill();
  if (u >= 1) schrift(ctx, jeSprache('Mitternacht', 'Midnight'), x, spitze + 38, { groesse: 34, lage: 'center' });
}

/* ---------- Venus: Morgenhimmel ---------- */

/** Oberkante des flachen Horizonts, Pixel je Grad und Azimut der Bildmitte. */
const HORIZONT_Y = 690;
const PX_JE_GRAD = 8.4;
const MITTE_AZ = 153;

const amHimmel = (azimutDeg: number, hoeheDeg: number): Punkt =>
  ({ x: 270 + (azimutDeg - MITTE_AZ) * PX_JE_GRAD, y: HORIZONT_Y - hoeheDeg * PX_JE_GRAD });

/** Ort der Venus im Morgenbild samt Stand von Venus und Sonne. */
export function venusAmMorgen(jd: number): { punkt: Punkt; azimutDeg: number; hoeheDeg: number; sonneHoeheDeg: number; sonneAzimutDeg: number } {
  const v = richtungAmOrt(bodyIndex, MORGEN_ORT, jd, 'venus');
  const s = richtungAmOrt(bodyIndex, MORGEN_ORT, jd, 'sun');
  return { punkt: amHimmel(v.azimutDeg, v.hoeheDeg), ...v, sonneHoeheDeg: s.hoeheDeg, sonneAzimutDeg: s.azimutDeg };
}

/** Fester Zufall, damit Sterne in jedem Bild an ihrer Stelle stehen. */
const zufall = (n: number): number => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

const misch = (a: readonly number[], b: readonly number[], u: number): string =>
  `rgb(${a.map((w, i) => Math.round(w + (b[i]! - w) * u)).join(', ')})`;

function zeichneVenusMorgen(ctx: CanvasRenderingContext2D): void {
  const jd = bildJd();
  if (jd === undefined) return;
  const v = venusAmMorgen(jd);
  const breite = window.innerWidth;
  const hoehe = window.innerHeight;
  // 0: Nacht (Sonne 20° unter dem Horizont), 1: helle Dämmerung (6° darunter).
  const tag = Math.min(1, Math.max(0, (v.sonneHoeheDeg + 20) / 14));

  const himmel = ctx.createLinearGradient(0, 0, 0, HORIZONT_Y);
  himmel.addColorStop(0, misch([3, 6, 18], [18, 38, 84], tag));
  himmel.addColorStop(0.62, misch([7, 14, 38], [52, 90, 150], tag));
  himmel.addColorStop(0.86, misch([16, 26, 58], [150, 128, 150], tag));
  himmel.addColorStop(1, misch([40, 34, 60], [255, 150, 70], tag));
  ctx.fillStyle = himmel;
  ctx.fillRect(0, 0, breite, hoehe);

  // Das Morgenrot steht dort, wo die Sonne unter dem Horizont ist.
  const glut = amHimmel(v.sonneAzimutDeg, 0);
  const rot = ctx.createRadialGradient(glut.x, HORIZONT_Y, 0, glut.x, HORIZONT_Y, 560);
  rot.addColorStop(0, `rgba(255, 170, 60, ${0.85 * tag})`);
  rot.addColorStop(0.45, `rgba(255, 110, 50, ${0.4 * tag})`);
  rot.addColorStop(1, 'rgba(255, 110, 50, 0)');
  ctx.fillStyle = rot;
  ctx.fillRect(0, 0, breite, HORIZONT_Y);

  for (let i = 0; i < 160; i++) {
    const y = zufall(i + 500) * (HORIZONT_Y - 90);
    ctx.globalAlpha = Math.max(0, (0.25 + 0.6 * zufall(i + 900)) * (1 - 1.1 * tag * (0.4 + y / HORIZONT_Y)));
    punktMitName(ctx, { x: zufall(i) * breite, y }, '#ffffff', 0.6 + 1.1 * zufall(i + 300) ** 3);
  }
  ctx.globalAlpha = 1;

  const p = v.punkt;
  const schein = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 58);
  schein.addColorStop(0, 'rgba(255, 255, 255, 1)');
  schein.addColorStop(0.16, 'rgba(255, 250, 230, 0.75)');
  schein.addColorStop(1, 'rgba(255, 245, 215, 0)');
  punktMitName(ctx, p, schein as unknown as string, 58);
  for (const [dx, dy] of [[1, 0], [0, 1]] as const) {
    linie(ctx, { x: p.x - 34 * dx, y: p.y - 34 * dy }, { x: p.x + 34 * dx, y: p.y + 34 * dy }, 'rgba(255, 255, 255, 0.6)', 1.5);
  }
  punktMitName(ctx, p, '#ffffff', 8, { text: koerperName('venus'), dx: 40, dy: 2, groesse: 38 });

  // Landschaft als Silhouette: sanfte Hügel, ein paar Bäume, ein Kirchturm.
  const kamm = (x: number): number => HORIZONT_Y - 13 - 9 * Math.sin(x / 71 + 1) - 5 * Math.sin(x / 29);
  ctx.fillStyle = '#04050a';
  ctx.beginPath();
  ctx.moveTo(0, hoehe);
  for (let x = 0; x <= breite; x += 6) ctx.lineTo(x, kamm(x));
  ctx.lineTo(breite, hoehe);
  ctx.closePath();
  ctx.fill();
  // Kahle Winterbäume als runde Kronen, in zwei Gruppen.
  for (let i = 0; i < 22; i++) {
    const x = (i < 11 ? 10 : 340) + zufall(i + 40) * 150;
    const r = 7 + 9 * zufall(i + 60);
    ctx.beginPath();
    ctx.ellipse(x, kamm(x) - r, r * 0.85, r * 1.15, 0, 0, 2 * Math.PI);
    ctx.fill();
  }
  ctx.fillRect(268, kamm(276) - 26, 16, 34);
  ctx.beginPath();
  ctx.moveTo(266, kamm(276) - 26);
  ctx.lineTo(276, kamm(276) - 58);
  ctx.lineTo(286, kamm(276) - 26);
  ctx.fill();

  for (const [az, text] of [[135, jeSprache('SO', 'SE')], [180, 'S']] as const) {
    const x = amHimmel(az, 0).x;
    linie(ctx, { x, y: HORIZONT_Y + 4 }, { x, y: HORIZONT_Y + 18 }, 'rgba(255, 255, 255, 0.75)', 3);
    schrift(ctx, text, x, HORIZONT_Y + 40, { groesse: 34, lage: 'center' });
  }
}

/* ---------- Venus: Fernrohr ---------- */

/** Beleuchteter Anteil der Venusscheibe, von der Erde aus. */
export function venusPhase(jd: number): number {
  const v = positionAt('venus', bodyIndex, jd);
  const e = positionAt('earth', bodyIndex, jd);
  const zurErde = { x: e.x - v.x, y: e.y - v.y, z: e.z - v.z };
  const cos = -(v.x * zurErde.x + v.y * zurErde.y + v.z * zurErde.z)
    / (Math.hypot(v.x, v.y, v.z) * Math.hypot(zurErde.x, zurErde.y, zurErde.z));
  return (1 + cos) / 2;
}

/** Halbachse der Schattengrenze als Anteil des Radius; positiv wölbt sie sich in die dunkle Hälfte. */
export const grenzBogen = (anteil: number): number => 2 * anteil - 1;

/**
 * Die Venus, wie sie im Fernrohr wirkt: eine glatte Wolkenscheibe ohne Oberfläche, links beleuchtet (die
 * Sonne steht am Morgen links unter ihr). Das Bild der App wird dabei verdeckt.
 */
function zeichneVenusScheibe(ctx: CanvasRenderingContext2D): void {
  const jd = bildJd();
  if (jd === undefined) return;
  const mitte = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  const r = 205;
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, window.innerWidth, window.innerHeight);
  const b = grenzBogen(venusPhase(jd)) * r;

  ctx.save();
  ctx.beginPath();
  ctx.arc(mitte.x, mitte.y, r, 0, 2 * Math.PI);
  ctx.clip();
  // Weiche Schattengrenze: die helle Form unscharf, der Rand der Scheibe bleibt scharf.
  ctx.filter = `blur(${9 * window.devicePixelRatio}px)`;
  ctx.beginPath();
  // Linker Halbkreis, außen um 30 px weiter, damit die Unschärfe den Rand nicht abdunkelt.
  ctx.arc(mitte.x, mitte.y, r + 30, Math.PI / 2, -Math.PI / 2);
  ctx.lineTo(mitte.x, mitte.y - r);
  ctx.ellipse(mitte.x, mitte.y, Math.abs(b), r, 0, -Math.PI / 2, Math.PI / 2, b < 0);
  ctx.closePath();
  const licht = ctx.createRadialGradient(mitte.x - 0.35 * r, mitte.y, 0, mitte.x, mitte.y, r);
  licht.addColorStop(0, '#fffaea');
  licht.addColorStop(0.65, '#f4ead0');
  licht.addColorStop(1, '#c9bb98');
  ctx.fillStyle = licht;
  ctx.fill();
  ctx.restore();

  ring(ctx, mitte, 252, 'rgba(255, 255, 255, 0.35)', 2);
}

/* ---------- Zuordnung ---------- */

export const THEMEN_EINBLENDUNGEN = {
  venuspendel: zeichneVenusPendel,
  venusnacht: zeichneVenusNacht,
  venusmorgen: zeichneVenusMorgen,
  venusscheibe: zeichneVenusScheibe,
  ceresspur: zeichneCeresSpur,
  ceresbahn: zeichneCeresBahn,
  ceresheute: zeichneCeresHeute,
  jupiterschatten: zeichneJupiterSchatten,
  finsternisort: zeichneFinsternisOrt,
  mondtakt: zeichneMondTakt,
  mondbahnen: zeichneMondBahnen,
  mondschatten: zeichneMondSchatten,
  iokurve: zeichneIoKurve,
  iofernrohr: zeichneIoFernrohr,
  ...MARS_EINBLENDUNGEN,
} satisfies Record<string, (ctx: CanvasRenderingContext2D) => void>;

export type ThemenEinblendung = keyof typeof THEMEN_EINBLENDUNGEN;

/** Zeichnet die Themen-Einblendung `art`, falls es eine ist. */
export function zeichneThema(art: string | null, ctx: CanvasRenderingContext2D): void {
  if (art !== null && Object.hasOwn(THEMEN_EINBLENDUNGEN, art)) THEMEN_EINBLENDUNGEN[art as ThemenEinblendung](ctx);
}
