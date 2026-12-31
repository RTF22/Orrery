/**
 * Zeichnungen der Mars-Woche (`drehbuch-mars.ts`): die Spur des Mars vor den Sternen, die Erde beim
 * Überholen und das Muster, das der Mars um die festgehaltene Erde zeichnet. Alle Lagen kommen aus
 * `positionAt`; die Uhrzeit ist die des gezeigten Bildes. Jede Zeichnung richtet sich nach der Größe des
 * Fensters und passt so ins Hoch- und ins Querformat.
 */
import { bodyIndex } from '../../src/data/index';
import { equatorialToEcliptic } from '../../src/render/starfield';
import { naechsteOpposition } from '../../src/sim/geozentrisch';
import { AU_KM, positionAt } from '../../src/sim/orbit';
import { jdToDate } from '../../src/sim/time';
import type { Vec3 } from '../../src/sim/types';
import {
  JD_MUSTER_BIS, JD_MUSTER_VON, JD_NEUER_BOGEN, JD_NOVEMBER, JD_OPPOSITION_MARS, JD_SCHLEIFE_BIS, JD_SCHLEIFE_VON,
  JD_SPUR, JD_STILLSTAND, JD_WIEDER_VOR,
} from './drehbuch-mars';
import { richtungImBild, zeichneSterne } from './einblendungen-ceres';
import { ERDBLICK_EINBLENDUNGEN } from './einblendungen-erdblick';
import { FENSTER_EINBLENDUNGEN } from './einblendungen-fenster';
import { GROESSE_EINBLENDUNGEN } from './einblendungen-groesse';
import { PHOBOS_EINBLENDUNGEN } from './einblendungen-phobos';
import { GOLD, GRAD, bildJd, jeSprache, koerperName, linie, punktMitName, ring, schrift, type Punkt } from './einblendungen-helfer';

const MARS_FARBE = '#ff7a45';
const ERD_FARBE = '#5b9dff';
const WEISS = 'rgba(255, 255, 255, 0.85)';

interface Bild { b: number; h: number; hoch: boolean }
const bild = (): Bild => ({ b: window.innerWidth, h: window.innerHeight, hoch: window.innerHeight > window.innerWidth });

const anteil = (x: number, von: number, bis: number): number => Math.min(1, Math.max(0, (x - von) / (bis - von)));

/** Mars von der Erde aus (km, ekliptikal). */
export function marsVonErde(jd: number): Vec3 {
  const m = positionAt('mars', bodyIndex, jd);
  const e = positionAt('earth', bodyIndex, jd);
  return { x: m.x - e.x, y: m.y - e.y, z: m.z - e.z };
}

/** Geozentrische ekliptikale Länge des Mars in Grad, 0 bis 360. */
export function marsLaenge(jd: number): number {
  const d = marsVonErde(jd);
  return (Math.atan2(d.y, d.x) / GRAD + 360) % 360;
}

/** Entfernung Erde–Mars in Millionen Kilometern. */
export function marsAbstandMio(jd: number): number {
  const d = marsVonErde(jd);
  return Math.hypot(d.x, d.y, d.z) / 1e6;
}

/** Läuft der Mars an diesem Tag rückwärts? */
export const rueckwaerts = (jd: number): boolean => jd > JD_STILLSTAND && jd < JD_WIEDER_VOR;

const datum = (jd: number, tag = true): string => new Intl.DateTimeFormat(jeSprache('de-DE', 'en-GB'), {
  ...(tag ? { day: 'numeric' as const } : {}), month: 'long', year: 'numeric', timeZone: 'UTC',
}).format(jdToDate(jd));

const mio = (jd: number): string => jeSprache(`${Math.round(marsAbstandMio(jd))} Mio. km`, `${Math.round(marsAbstandMio(jd))} million km`);

/** Weicher Schein um einen Punkt. */
function schein(ctx: CanvasRenderingContext2D, p: Punkt, radius: number, rgb: string, mitte = 1): void {
  const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, radius);
  g.addColorStop(0, `rgba(${rgb}, ${mitte})`);
  g.addColorStop(0.35, `rgba(${rgb}, ${0.45 * mitte})`);
  g.addColorStop(1, `rgba(${rgb}, 0)`);
  punktMitName(ctx, p, g as unknown as string, radius);
}

const sonneZeichnen = (ctx: CanvasRenderingContext2D, p: Punkt, radius: number): void => {
  schein(ctx, p, radius * 1.6, '255, 190, 60');
  punktMitName(ctx, p, '#ffd66b', radius * 0.55);
};

function pfad(ctx: CanvasRenderingContext2D, punkte: readonly (Punkt | null)[], farbe: string, breite: number): void {
  ctx.save();
  ctx.strokeStyle = farbe;
  ctx.lineWidth = breite;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  let offen = false;
  for (const p of punkte) {
    if (!p) { offen = false; continue; }
    if (offen) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y);
    offen = true;
  }
  ctx.stroke();
  ctx.restore();
}

/** Zeiten von `von` bis `bis` in Schritten von höchstens `schritt` Tagen, beide Enden eingeschlossen. */
function zeiten(von: number, bis: number, schritt: number): number[] {
  const n = Math.max(1, Math.ceil((bis - von) / schritt));
  return Array.from({ length: n + 1 }, (_, i) => von + (bis - von) * i / n);
}

/* ---------- Am Himmel ---------- */

/** Sternbild Löwe: Rektaszension und Deklination der hellen Sterne (Grad). */
const LOEWE: Record<string, readonly [number, number]> = {
  regulus: [152.09, 11.97], eta: [151.83, 16.76], gamma: [154.99, 19.84], zeta: [154.17, 23.42], my: [148.19, 26.01],
  epsilon: [146.46, 23.77], theta: [168.56, 15.43], delta: [168.53, 20.52], beta: [177.26, 14.57],
};
const LOEWE_LINIEN = [
  ['regulus', 'eta', 'gamma', 'zeta', 'my', 'epsilon'], ['gamma', 'delta', 'beta', 'theta', 'regulus'], ['delta', 'theta'],
] as const;

const stern = (name: string): Punkt | null => richtungImBild(equatorialToEcliptic(...LOEWE[name]!));

function zeichneLoewe(ctx: CanvasRenderingContext2D): void {
  for (const zug of LOEWE_LINIEN) pfad(ctx, zug.map(stern), 'rgba(140, 175, 255, 0.35)', 1.5);
  for (const name of Object.keys(LOEWE)) {
    const p = stern(name);
    if (p) punktMitName(ctx, p, 'rgba(225, 235, 255, 0.95)', name === 'regulus' ? 4.5 : 3);
  }
  // Im Querformat steht der Name oben links, frei von Titel und Spur.
  const { b, h, hoch } = bild();
  const g = stern('gamma');
  if (g) {
    schrift(ctx, jeSprache('Sternbild Löwe', 'Constellation Leo'), hoch ? g.x : b * 0.14, hoch ? g.y - 62 : h * 0.06,
      { groesse: 24, farbe: '#a9c2f5', lage: 'center' });
  }
}

/** Vom Beginn des 10. Januar (UTC) an ein paar Tage lang. */
export const stehtStill = (jd: number): boolean => jd >= JD_STILLSTAND - 0.5 && jd < JD_STILLSTAND + 4;

/** Richtungspfeil unter der Schleife: nach Osten (links) oder zurück nach Westen (rechts). */
function zeichneRichtung(ctx: CanvasRenderingContext2D, jd: number, y: number): void {
  const { b } = bild();
  // Um die Wenden steht er; „Stillstand“ aber erst ab dem Tag, den das Video nennt.
  const steht = stehtStill(jd) || Math.abs(jd - JD_WIEDER_VOR) < 4;
  const zurueck = rueckwaerts(jd);
  const farbe = steht || zurueck ? `rgb(${GOLD})` : '#ffffff';
  const text = steht ? jeSprache('Stillstand', 'Standstill')
    : zurueck ? jeSprache('rückwärts, nach Westen', 'backwards, to the west')
      : jd < JD_STILLSTAND ? jeSprache('nach Osten', 'eastwards') : jeSprache('wieder nach Osten', 'eastwards again');
  schrift(ctx, text, b / 2, y, { groesse: 34, farbe, lage: 'center' });
  if (steht) return;
  const r = zurueck ? 1 : -1;
  const spitze = { x: b / 2 + r * 95, y: y + 46 };
  linie(ctx, { x: b / 2 - r * 95, y: y + 46 }, spitze, farbe, 8);
  for (const s of [-1, 1]) linie(ctx, spitze, { x: spitze.x - r * 26, y: spitze.y + s * 17 }, farbe, 8);
}

/** Mars als heller Lichtpunkt, dahinter seine Spur: rückläufig golden, sonst weiß, ein Punkt je zehn Tage. */
function zeichneMarsSpur(ctx: CanvasRenderingContext2D): void {
  const jd = bildJd();
  const jetzt = jd === undefined ? null : richtungImBild(marsVonErde(jd));
  if (jd === undefined || !jetzt) return;
  const { b, h, hoch } = bild();
  zeichneSterne(ctx);
  zeichneLoewe(ctx);

  const am = (t: number): Punkt | null => richtungImBild(marsVonErde(t));
  for (const [von, bis, farbe] of [
    [JD_SPUR, JD_STILLSTAND, WEISS], [JD_STILLSTAND, JD_WIEDER_VOR, `rgb(${GOLD})`], [JD_WIEDER_VOR, Infinity, WEISS],
  ] as const) {
    if (jd <= von) continue;
    pfad(ctx, zeiten(von, Math.min(jd, bis), 1).map(am), farbe, 5);
  }
  for (let tag = JD_SPUR; tag <= jd; tag += 10) {
    const p = am(tag);
    if (p) punktMitName(ctx, p, rueckwaerts(tag) ? `rgb(${GOLD})` : '#ffffff', 4.5);
  }
  // Die beiden Wendepunkte bleiben markiert.
  for (const [t, text, dy] of [
    [JD_STILLSTAND, jeSprache('10. Januar', '10 January'), 40], [JD_WIEDER_VOR, jeSprache('Anfang April', 'early April'), 44],
  ] as const) {
    const p = am(t);
    if (!p || jd < t + 5) continue;
    ring(ctx, p, 11, `rgb(${GOLD})`, 3);
    schrift(ctx, text, p.x, p.y + dy, { groesse: 24, farbe: `rgb(${GOLD})`, lage: 'center' });
  }

  schein(ctx, jetzt, 46, '255, 120, 70');
  // Nach der Schleife steht der Name unter dem Punkt, sonst läge er auf der früheren Spur.
  punktMitName(ctx, jetzt, '#ffb08a', 11,
    { text: koerperName('mars'), dx: 0, dy: jd > JD_WIEDER_VOR + 30 ? 46 : -46, lage: 'center', groesse: 38 });
  if (stehtStill(jd)) ring(ctx, jetzt, 27, `rgb(${GOLD})`, 4);

  schrift(ctx, datum(jd), b / 2, h * (hoch ? 0.64 : 0.7), { groesse: 32, lage: 'center' });
  zeichneRichtung(ctx, jd, h * (hoch ? 0.7 : 0.78));
}

/* ---------- Die Erde überholt ---------- */

/** Richtung am oberen Bildrand: die Länge der Opposition. */
export const OBEN_2027 = 150.6;

interface Ueberholbild {
  sonne: Punkt; erde: Punkt; mars: Punkt;
  /** Länge eines Bahnpunkts (km) auf dem Bildschirm. */
  ort: (km: Vec3) => Punkt;
  /** Ort des Mars auf dem Himmelsstreifen: hängt allein von der Richtung ab, wie bei unendlich fernen Sternen. */
  himmel: (jd: number) => number;
  streifen: { oben: number; unten: number; halb: number };
}

/** Draufsicht von Norden; die Richtung der Opposition liegt oben. */
export function ueberholbild(jd: number): Ueberholbild {
  const { b, hoch } = bild();
  const sonne = { x: b / 2, y: hoch ? 660 : 405 };
  const ae = hoch ? 150 : 122;
  const ort = (km: Vec3): Punkt => {
    const w = (90 - OBEN_2027) * GRAD;
    return {
      x: sonne.x + (km.x * Math.cos(w) - km.y * Math.sin(w)) * ae / AU_KM,
      y: sonne.y - (km.x * Math.sin(w) + km.y * Math.cos(w)) * ae / AU_KM,
    };
  };
  const jeGrad = hoch ? 17 : 22;
  return {
    sonne, ort, erde: ort(positionAt('earth', bodyIndex, jd)), mars: ort(positionAt('mars', bodyIndex, jd)),
    himmel: (t) => b / 2 - (marsLaenge(t) - OBEN_2027) * jeGrad,
    streifen: { oben: hoch ? 196 : 90, unten: hoch ? 330 : 176, halb: hoch ? 250 : 320 },
  };
}

function zeichneMarsUeberholt(ctx: CanvasRenderingContext2D): void {
  const jd = bildJd();
  if (jd === undefined) return;
  const { b, hoch } = bild();
  const u = ueberholbild(jd);
  const { sonne, erde, mars, streifen } = u;
  const mitte = b / 2;

  // Himmelsstreifen: was wir sehen.
  ctx.save();
  ctx.fillStyle = 'rgba(40, 60, 110, 0.4)';
  ctx.strokeStyle = 'rgba(140, 175, 255, 0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(mitte - streifen.halb, streifen.oben, 2 * streifen.halb, streifen.unten - streifen.oben, 16);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  for (let i = 0; i < 26; i++) {
    const zufall = (n: number): number => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
    punktMitName(ctx, {
      x: mitte - streifen.halb + 12 + zufall(i) * (2 * streifen.halb - 24),
      y: streifen.oben + 34 + zufall(i + 50) * (streifen.unten - streifen.oben - 44),
    }, 'rgba(255, 255, 255, 0.7)', 1 + 1.4 * zufall(i + 90));
  }
  schrift(ctx, jeSprache('So sehen wir den Mars am Himmel', 'Mars as we see it in the sky'), mitte, streifen.oben + 20,
    { groesse: 22, farbe: '#bcd0ff', lage: 'center' });

  // Die Spur auf dem Streifen rutscht mit der Zeit nach unten, so bleibt Hin und Zurück zu sehen.
  const hoehe = streifen.unten - streifen.oben;
  const aufStreifen = (t: number): Punkt =>
    ({ x: u.himmel(t), y: streifen.oben + hoehe * (0.42 + 0.46 * anteil(t, JD_NOVEMBER, JD_WIEDER_VOR + 61)) });
  for (const [von, bis, farbe] of [
    [JD_NOVEMBER, JD_STILLSTAND, WEISS], [JD_STILLSTAND, JD_WIEDER_VOR, `rgb(${GOLD})`], [JD_WIEDER_VOR, Infinity, WEISS],
  ] as const) {
    if (jd > von) pfad(ctx, zeiten(von, Math.min(jd, bis), 3).map(aufStreifen), farbe, 4);
  }
  const am = aufStreifen(jd);
  schein(ctx, am, 26, '255, 120, 70');
  punktMitName(ctx, am, '#ffb08a', 9);

  // Bahnen, Sonne, Planeten.
  for (const id of ['earth', 'mars'] as const) {
    const umlauf = id === 'earth' ? 365.25 : 687;
    pfad(ctx, zeiten(jd - umlauf, jd, 5).map((t) => u.ort(positionAt(id, bodyIndex, t))),
      id === 'earth' ? 'rgba(91, 157, 255, 0.5)' : 'rgba(232, 105, 60, 0.5)', 2);
  }
  sonneZeichnen(ctx, sonne, 30);

  // Sichtlinie von der Erde durch den Mars; dahinter läuft sie aus. Gestrichelt die feste Richtung zu den Sternen.
  const d = { x: mars.x - erde.x, y: mars.y - erde.y };
  const lang = Math.max(0, (erde.y - streifen.unten - 12) / -d.y);
  const ende = { x: erde.x + d.x * lang, y: erde.y + d.y * lang };
  ctx.save();
  ctx.setLineDash([7, 9]);
  linie(ctx, erde, { x: erde.x, y: ende.y }, 'rgba(255, 255, 255, 0.45)', 2);
  ctx.restore();
  const verlauf = ctx.createLinearGradient(erde.x, erde.y, ende.x, ende.y);
  verlauf.addColorStop(0, `rgba(${GOLD}, 1)`);
  verlauf.addColorStop(0.7, `rgba(${GOLD}, 0.95)`);
  verlauf.addColorStop(1, `rgba(${GOLD}, 0.35)`);
  linie(ctx, erde, ende, verlauf as unknown as string, 4);

  // Am rechten Rand steht der Name links vom Punkt.
  const rechts = mars.x > b - 115;
  punktMitName(ctx, mars, MARS_FARBE, 11, { text: koerperName('mars'), dx: rechts ? -20 : 20, dy: 0, lage: rechts ? 'right' : 'left' });
  punktMitName(ctx, erde, ERD_FARBE, 11, { text: koerperName('earth'), dx: 0, dy: 34, lage: 'center' });
  if (Math.abs(jd - JD_OPPOSITION_MARS) < 8) ring(ctx, erde, 21, `rgb(${GOLD})`, 3);

  const zurueck = rueckwaerts(jd);
  schrift(ctx, zurueck ? jeSprache('scheinbar rückwärts', 'seems to go backwards') : jeSprache('vorwärts', 'forwards'),
    hoch ? mitte : 150, hoch ? streifen.unten + 28 : 260, { groesse: hoch ? 30 : 26, farbe: zurueck ? `rgb(${GOLD})` : '#ffffff', lage: 'center' });
}

/* ---------- Das Muster um die festgehaltene Erde ---------- */

interface Feld { erde: Punkt; ae: number }

/** Ganzes Muster: die Erde in der Mitte. */
function ganzesFeld(): Feld {
  const { b, hoch } = bild();
  return hoch ? { erde: { x: b / 2, y: 500 }, ae: 96 } : { erde: { x: b / 2, y: 290 }, ae: 70 };
}

/** Punkt des Musters: Mars minus Erde, Ekliptik von Norden. */
const musterPunkt = (f: Feld) => (jd: number): Punkt => {
  const d = marsVonErde(jd);
  return { x: f.erde.x + d.x * f.ae / AU_KM, y: f.erde.y - d.y * f.ae / AU_KM };
};

function festeErde(ctx: CanvasRenderingContext2D, p: Punkt, text = koerperName('earth')): void {
  schein(ctx, p, 30, '91, 157, 255', 0.8);
  punktMitName(ctx, p, ERD_FARBE, 11, { text, dx: 0, dy: 32, lage: 'center', groesse: 28 });
}

function marsAmMuster(ctx: CanvasRenderingContext2D, p: Punkt, name = false, radius = 10): void {
  schein(ctx, p, radius * 3, '255, 120, 70');
  punktMitName(ctx, p, '#ff9a6b', radius, name ? { text: koerperName('mars'), dx: 0, dy: -30, lage: 'center' } : undefined);
}

function zeichneMusterFrage(ctx: CanvasRenderingContext2D): void {
  const jd = bildJd();
  if (jd === undefined) return;
  const f = ganzesFeld();
  const am = musterPunkt(f);
  pfad(ctx, zeiten(JD_MUSTER_VON, JD_MUSTER_BIS, 4).map(am), `rgba(${GOLD}, 0.6)`, 2.5);
  // Ein Lichtpunkt läuft darauf, hinter ihm leuchtet die Linie.
  pfad(ctx, zeiten(jd - 240, jd, 3).map(am), '#fff1c4', 4);
  marsAmMuster(ctx, am(jd), true);
  festeErde(ctx, f.erde);
}

/** Kasten, in den die eine Schleife samt Erde eingepasst wird. */
function schleifenFeld(): Feld {
  const { b, hoch } = bild();
  const kasten = hoch ? { x: 45, y: 215, b: b - 90, h: 500 } : { x: 190, y: 100, b: b - 380, h: 360 };
  let [links, rechts, unten, oben] = [0, 0, 0, 0];
  for (const t of zeiten(JD_SCHLEIFE_VON, JD_SCHLEIFE_BIS, 4)) {
    const d = marsVonErde(t);
    links = Math.min(links, d.x / AU_KM);
    rechts = Math.max(rechts, d.x / AU_KM);
    unten = Math.min(unten, d.y / AU_KM);
    oben = Math.max(oben, d.y / AU_KM);
  }
  const ae = Math.min(kasten.b / (rechts - links), kasten.h / (oben - unten));
  return { ae, erde: { x: kasten.x + kasten.b / 2 - ae * (links + rechts) / 2, y: kasten.y + kasten.h / 2 + ae * (unten + oben) / 2 } };
}

function zeichneMusterFest(ctx: CanvasRenderingContext2D): void {
  const jd = bildJd();
  if (jd === undefined) return;
  const { b, h, hoch } = bild();
  const f = schleifenFeld();
  const am = musterPunkt(f);
  const jetzt = am(jd);
  pfad(ctx, zeiten(JD_SCHLEIFE_VON, jd, 2).map(am), `rgb(${GOLD})`, 5);
  linie(ctx, f.erde, jetzt, 'rgba(255, 255, 255, 0.4)', 2);
  marsAmMuster(ctx, jetzt, true, 12);
  festeErde(ctx, f.erde, jeSprache('Erde', 'Earth'));
  const x = hoch ? b / 2 : b - 165;
  schrift(ctx, datum(jd, false), x, hoch ? h * 0.175 : h * 0.4, { groesse: 30, lage: 'center' });
  schrift(ctx, mio(jd), x, hoch ? h * 0.775 : h * 0.5, { groesse: hoch ? 46 : 42, farbe: `rgb(${GOLD})`, lage: 'center' });
}

let oppositionen: number[] | undefined;
/** Oppositionen zwischen `JD_MUSTER_VON` und `JD_MUSTER_BIS`: je eine Schleife. */
export function schleifenZeiten(): number[] {
  if (oppositionen) return oppositionen;
  const liste: number[] = [];
  for (let t = JD_MUSTER_VON; ;) {
    const o = naechsteOpposition('mars', bodyIndex, t);
    if (o === null || o > JD_MUSTER_BIS) break;
    liste.push(o);
    t = o + 60;
  }
  return (oppositionen = liste);
}

function zeichneMusterJahre(ctx: CanvasRenderingContext2D): void {
  const jd = bildJd();
  if (jd === undefined) return;
  const { b, h, hoch } = bild();
  const f = ganzesFeld();
  const am = musterPunkt(f);
  pfad(ctx, zeiten(JD_MUSTER_VON, jd, 3).map(am), `rgb(${GOLD})`, 3);
  const anfang = am(JD_MUSTER_VON);
  ring(ctx, anfang, 11, '#ffffff', 3);
  marsAmMuster(ctx, am(jd));
  festeErde(ctx, f.erde);
  // Die Schleife zählt, sobald der Mars an ihrem innersten Punkt war.
  const zahl = schleifenZeiten().filter((o) => o <= jd).length;
  const fertig = jd >= JD_MUSTER_BIS - 1;
  const jahr = String(jdToDate(jd).getUTCFullYear());
  const fast = jeSprache('fast geschlossen', 'almost closed');
  const wort = jeSprache(zahl === 1 ? 'Schleife' : 'Schleifen', zahl === 1 ? 'loop' : 'loops');
  if (hoch) {
    schrift(ctx, fertig ? `${jahr}: ${fast}` : jahr, b / 2, h * 0.19, { groesse: 34, lage: 'center' });
    schrift(ctx, `${zahl} ${wort}`, b / 2, h * 0.79, { groesse: 52, farbe: `rgb(${GOLD})`, lage: 'center' });
  } else {
    schrift(ctx, jahr, 130, h * 0.38, { groesse: 40, lage: 'center' });
    schrift(ctx, String(zahl), 130, h * 0.53, { groesse: 84, farbe: `rgb(${GOLD})`, lage: 'center' });
    schrift(ctx, wort, 130, h * 0.66, { groesse: 30, farbe: `rgb(${GOLD})`, lage: 'center' });
  }
  if (fertig) {
    ring(ctx, am(jd), 18, '#ffffff', 3);
    if (!hoch) schrift(ctx, fast, b - 135, h * 0.53, { groesse: 30, lage: 'center' });
  }
}

function zeichneMusterWahr(ctx: CanvasRenderingContext2D): void {
  const jd = bildJd();
  if (jd === undefined) return;
  const { b, hoch } = bild();
  const sonne = hoch ? { x: b / 2, y: 500 } : { x: b / 2, y: 290 };
  const ae = hoch ? 148 : 108;
  const ort = (id: string, t: number): Punkt => {
    const p = positionAt(id, bodyIndex, t);
    return { x: sonne.x + p.x * ae / AU_KM, y: sonne.y - p.y * ae / AU_KM };
  };
  for (const [id, umlauf, farbe] of [['earth', 365.25, '91, 157, 255'], ['mars', 687, '232, 105, 60']] as const) {
    pfad(ctx, zeiten(jd - umlauf, jd, 5).map((t) => ort(id, t)), `rgba(${farbe}, 0.45)`, 2);
    // Ein kurzer Schweif zeigt die Laufrichtung.
    pfad(ctx, zeiten(jd - 60, jd, 3).map((t) => ort(id, t)), `rgba(${farbe}, 1)`, 7);
  }
  sonneZeichnen(ctx, sonne, 34);
  schrift(ctx, koerperName('sun'), sonne.x, sonne.y + 56, { lage: 'center' });
  const erde = ort('earth', jd);
  const mars = ort('mars', jd);
  linie(ctx, erde, mars, 'rgba(255, 255, 255, 0.4)', 2);
  // Der Name der Erde steht außen, damit er nie auf dem der Sonne liegt.
  const r = Math.hypot(erde.x - sonne.x, erde.y - sonne.y);
  punktMitName(ctx, erde, ERD_FARBE, 13,
    { text: koerperName('earth'), dx: (erde.x - sonne.x) / r * 56, dy: (erde.y - sonne.y) / r * 34, lage: 'center' });
  punktMitName(ctx, mars, MARS_FARBE, 13, { text: koerperName('mars'), dx: 0, dy: -30, lage: 'center' });
}

function zeichneMusterJetzt(ctx: CanvasRenderingContext2D): void {
  const jd = bildJd();
  if (jd === undefined) return;
  const { b, h, hoch } = bild();
  const f = ganzesFeld();
  const am = musterPunkt(f);
  pfad(ctx, zeiten(JD_MUSTER_VON, JD_NEUER_BOGEN, 4).map(am), `rgba(${GOLD}, 0.3)`, 2);
  pfad(ctx, zeiten(JD_NEUER_BOGEN, jd, 2).map(am), '#fff1c4', 7);
  const jetzt = am(jd);
  festeErde(ctx, f.erde);
  linie(ctx, f.erde, jetzt, 'rgba(255, 255, 255, 0.5)', 2);
  marsAmMuster(ctx, jetzt, true);
  const x = hoch ? b / 2 : 135;
  if (jd >= JD_OPPOSITION_MARS - 1) {
    ring(ctx, jetzt, 24, `rgb(${GOLD})`, 4);
    schrift(ctx, jeSprache('Februar 2027', 'February 2027'), x, hoch ? h * 0.77 : h * 0.44, { groesse: 36, farbe: `rgb(${GOLD})`, lage: 'center' });
    schrift(ctx, jeSprache(`nur ${mio(jd)}`, `just ${mio(jd)}`), x, hoch ? h * 0.815 : h * 0.54, { groesse: 30, lage: 'center' });
  } else {
    schrift(ctx, datum(jd, false), x, hoch ? h * 0.77 : h * 0.44, { groesse: 32, lage: 'center' });
  }
}

/* ---------- Zuordnung ---------- */

export const MARS_EINBLENDUNGEN = {
  ...GROESSE_EINBLENDUNGEN,
  ...PHOBOS_EINBLENDUNGEN,
  ...FENSTER_EINBLENDUNGEN,
  ...ERDBLICK_EINBLENDUNGEN,
  marsspur: zeichneMarsSpur,
  marsueberholt: zeichneMarsUeberholt,
  musterfrage: zeichneMusterFrage,
  musterfest: zeichneMusterFest,
  musterjahre: zeichneMusterJahre,
  musterwahr: zeichneMusterWahr,
  musterjetzt: zeichneMusterJetzt,
} satisfies Record<string, (ctx: CanvasRenderingContext2D) => void>;
