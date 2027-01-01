/**
 * Kapitel „Encke“ (Hoch- und Querformat): die Bahn von oben mit den Bahnen von Merkur bis Jupiter (Abstände
 * maßstäblich, Körper vergrößert), der Schweif nahe der Sonne und der Abendhimmel Ende Januar 2027. Der Komet
 * kommt aus `komet-encke.ts`, Planeten und Sonne aus der Simulation.
 */
import { bodyIndex } from '../../src/data/index';
import { richtungAmOrt, type Himmelsrichtung, type Ort } from '../../src/sim/beobachter';
import { erdAchsenEkliptik } from '../../src/sim/erde';
import { AU_KM, positionAt } from '../../src/sim/orbit';
import { dateToJd, jdToDate } from '../../src/sim/time';
import type { Vec3 } from '../../src/sim/types';
import { laenge, mal, minus, punkt } from '../../src/sim/vektor';
import { nachthimmel } from './einblendungen-groesse';
import { GOLD, GRAD, jeSprache, koerperName, linie, punktMitName, ring, schrift, type Punkt } from './einblendungen-helfer';
import { AUFGANG } from './einblendungen-mond';
import { anteil, hinweis, hochformat, mische, weich, zufall } from './einblendungen-mond-helfer';
import { ENCKE, ENCKE_UMLAUF_TAGE, enckeBahnpunkt, enckeOrt } from './komet-encke';

const gold = `rgb(${GOLD})`;
const jd = (utc: string): number => dateToJd(new Date(`${utc}Z`));

export const MONATE = {
  de: ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
} as const;

const monatJahr = (t: number): string => {
  const d = jdToDate(t);
  return `${jeSprache(MONATE.de[d.getUTCMonth()]!, MONATE.en[d.getUTCMonth()]!)} ${d.getUTCFullYear()}`;
};

export const zahl = (n: number, stellen: number): string => n.toFixed(stellen).replace('.', jeSprache(',', '.'));

const PLANETEN = [
  ['mercury', '#b9b4aa'], ['venus', '#e8d9a8'], ['earth', '#5aa2ff'], ['mars', '#ff7a52'], ['jupiter', '#d9b382'],
] as const;

/** Sonnennähe, ein Umlauf davor und die Sonnenferne dazwischen. */
export const JD_PERIHEL = ENCKE.jdPerihel;
export const JD_PERIHEL_ZUVOR = JD_PERIHEL - ENCKE_UMLAUF_TAGE;
export const JD_APHEL = JD_PERIHEL - ENCKE_UMLAUF_TAGE / 2;

interface Draufsicht { sonne: Punkt; s: number; bild: (v: Vec3) => Punkt }

/** Draufsicht von Norden, so gedreht, dass die Sonnenferne hochkant oben, quer rechts liegt. */
export function sicht(sonne: Punkt, s: number, hoch = hochformat()): Draufsicht {
  const fern = enckeBahnpunkt(Math.PI);
  const dreh = (hoch ? Math.PI / 2 : 0) - Math.atan2(fern.y, fern.x);
  const [c, sn] = [Math.cos(dreh), Math.sin(dreh)];
  return { sonne, s, bild: (v) => ({ x: sonne.x + s * (v.x * c - v.y * sn), y: sonne.y - s * (v.x * sn + v.y * c) }) };
}

const bahnCache = new Map<string, Vec3[]>();
function planetenbahn(id: string): Vec3[] {
  let p = bahnCache.get(id);
  if (!p) {
    const umlauf = { mercury: 87.97, venus: 224.7, earth: 365.26, mars: 686.98, jupiter: 4332.6 }[id]!;
    p = Array.from({ length: 181 }, (_, i) => mal(positionAt(id, bodyIndex, JD_PERIHEL + umlauf * i / 180), 1 / AU_KM));
    bahnCache.set(id, p);
  }
  return p;
}

function zug(ctx: CanvasRenderingContext2D, punkte: readonly Punkt[], farbe: string, breite: number): void {
  ctx.save();
  ctx.strokeStyle = farbe;
  ctx.lineWidth = breite;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  punkte.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.stroke();
  ctx.restore();
}

/** Sonne, Planetenbahnen mit den Planeten zum Datum und die Bahn des Kometen. */
function grundriss(ctx: CanvasRenderingContext2D, d: Draufsicht, t: number, planeten: number = PLANETEN.length): void {
  nachthimmel(ctx);
  for (const [id, farbe] of PLANETEN.slice(0, planeten)) {
    ctx.save();
    ctx.globalAlpha = 0.6;
    zug(ctx, planetenbahn(id).map(d.bild), farbe, 2);
    ctx.restore();
    punktMitName(ctx, d.bild(mal(positionAt(id, bodyIndex, t), 1 / AU_KM)), farbe, id === 'jupiter' ? 9 : 5);
  }
  zug(ctx, Array.from({ length: 241 }, (_, i) => d.bild(enckeBahnpunkt(2 * Math.PI * i / 240))), gold, 3);
  sonnenscheibe(ctx, d.sonne, 9);
}

function sonnenscheibe(ctx: CanvasRenderingContext2D, p: Punkt, r: number): void {
  const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 3 * r);
  g.addColorStop(0, 'rgba(255, 214, 90, 0.9)');
  g.addColorStop(1, 'rgba(255, 170, 40, 0)');
  punktMitName(ctx, p, g as unknown as string, 3 * r);
  punktMitName(ctx, p, '#ffdf7a', r);
}

/** Komet mit Schein; der Schweif weist von der Sonne weg und ist `lang` Pixel lang. */
function komet(ctx: CanvasRenderingContext2D, p: Punkt, sonne: Punkt, lang: number, deckung = 1): void {
  const l = Math.hypot(p.x - sonne.x, p.y - sonne.y) || 1;
  const u = { x: (p.x - sonne.x) / l, y: (p.y - sonne.y) / l };
  const n = { x: -u.y, y: u.x };
  const ende = { x: p.x + u.x * lang, y: p.y + u.y * lang };
  ctx.save();
  ctx.globalAlpha = deckung;
  const g = ctx.createLinearGradient(p.x, p.y, ende.x, ende.y);
  g.addColorStop(0, 'rgba(170, 225, 255, 0.95)');
  g.addColorStop(1, 'rgba(120, 180, 255, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(p.x + n.x * 5, p.y + n.y * 5);
  ctx.lineTo(ende.x + n.x * (4 + lang * 0.12), ende.y + n.y * (4 + lang * 0.12));
  ctx.lineTo(ende.x - n.x * (4 + lang * 0.12), ende.y - n.y * (4 + lang * 0.12));
  ctx.lineTo(p.x - n.x * 5, p.y - n.y * 5);
  ctx.closePath();
  ctx.fill();
  const k = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 16);
  k.addColorStop(0, 'rgba(225, 248, 255, 1)');
  k.addColorStop(0.35, 'rgba(160, 220, 255, 0.8)');
  k.addColorStop(1, 'rgba(120, 190, 255, 0)');
  punktMitName(ctx, p, k as unknown as string, 16);
  ctx.restore();
}

/** Schweiflänge in Pixeln: wächst zur Sonne hin (überhöht gezeichnet). */
export const schweifPx = (abstandAe: number, grund: number): number => Math.min(190, grund * abstandAe ** -1.5);

/** Legende der Bahnfarben: nebeneinander unten, im Querformat untereinander rechts. */
function legende(ctx: CanvasRenderingContext2D, planeten: number = PLANETEN.length): void {
  const namen = [...PLANETEN.slice(0, planeten).map(([id, farbe]) => [koerperName(id), farbe] as const), ['Encke', gold] as const];
  if (!hochformat()) {
    namen.forEach(([name, farbe], i) => {
      punktMitName(ctx, { x: 808, y: 160 + 40 * i }, farbe, 7);
      schrift(ctx, name, 824, 160 + 40 * i, { groesse: 24 });
    });
    return;
  }
  namen.forEach(([name, farbe], i) => {
    const x = 74 + 150 * (i % 3);
    const y = 798 + 30 * Math.floor(i / 3);
    punktMitName(ctx, { x, y }, farbe, 7);
    schrift(ctx, name, x + 16, y, { groesse: 22 });
  });
}

const bahnsicht = (): Draufsicht => (hochformat() ? sicht({ x: 270, y: 590 }, 76) : sicht({ x: 230, y: 285 }, 104));

/** Ein voller Umlauf von der letzten Sonnennähe bis zur nächsten. */
function zeichneFrage(ctx: CanvasRenderingContext2D): void {
  const p = anteil();
  if (p === undefined) return;
  const t = mische(JD_PERIHEL_ZUVOR, JD_PERIHEL, weich(p, 0.02, 0.92) * 0.6 + 0.4 * Math.min(1, p / 0.92));
  const d = bahnsicht();
  grundriss(ctx, d, t);
  const ort = enckeOrt(t);
  komet(ctx, d.bild(ort), d.sonne, schweifPx(laenge(ort), 14) * 0.6);
  legende(ctx);
  const hoch = hochformat();
  schrift(ctx, monatJahr(t), 24, hoch ? 196 : 130, { groesse: 26 });
  if (p > 0.6) {
    const m = hoch ? { x: 270, y: 390 } : { x: 440, y: 268 };
    schrift(ctx, jeSprache('Umlauf:', 'One orbit:'), m.x, m.y, { groesse: 24, farbe: gold, lage: 'center' });
    schrift(ctx, jeSprache(`${zahl(ENCKE_UMLAUF_TAGE / 365.25, 1)} Jahre`, `${zahl(ENCKE_UMLAUF_TAGE / 365.25, 1)} years`),
      m.x, m.y + 36, { groesse: 34, farbe: gold, lage: 'center' });
  }
  koerperHinweis(ctx);
}

function koerperHinweis(ctx: CanvasRenderingContext2D): void {
  const hoch = hochformat();
  hinweis(ctx, 'Körper vergrößert', 'bodies enlarged', hoch ? 516 : 936, hoch ? 196 : 462, 'right');
}

/** Von der Sonnenferne nach innen; erst die Ferne, dann die Nähe benannt. */
function zeichneBahn(ctx: CanvasRenderingContext2D): void {
  const p = anteil();
  if (p === undefined) return;
  const t = mische(JD_APHEL, JD_PERIHEL, weich(p, 0.05, 0.95));
  const d = bahnsicht();
  const hoch = hochformat();
  // Ohne Jupiter: dessen Bahn liefe durch die Beschriftung der Sonnenferne.
  grundriss(ctx, d, t, 4);
  const ort = enckeOrt(t);
  komet(ctx, d.bild(ort), d.sonne, schweifPx(laenge(ort), 14) * 0.6);
  legende(ctx, 4);
  const fern = d.bild(enckeBahnpunkt(Math.PI));
  ring(ctx, fern, 12, '#ffffff', 2.5);
  const fernText = [jeSprache('jenseits des Mars:', 'beyond Mars:'), jeSprache(`${zahl(ENCKE.aAe * (1 + ENCKE.e), 1)} × Erde–Sonne`, `${zahl(ENCKE.aAe * (1 + ENCKE.e), 1)} × Earth–Sun`)];
  fernText.forEach((z, i) => schrift(ctx, z, hoch ? fern.x : fern.x + 26, (hoch ? fern.y - 58 : fern.y - 92) + 30 * i,
    { groesse: 24, lage: hoch ? 'center' : 'right' }));
  if (p > 0.45) {
    const nah = d.bild(enckeBahnpunkt(0));
    ring(ctx, nah, 12, '#ffffff', 2.5);
    // Hochformat unter den Bahnen, quer rechts unter der Ellipse.
    const z = hoch ? { x: 270, y: 736 } : { x: 520, y: 438 };
    linie(ctx, { x: nah.x, y: nah.y + 13 }, hoch ? { x: z.x, y: z.y - 18 } : { x: z.x - 122, y: z.y }, 'rgba(255, 255, 255, 0.8)', 2);
    const zeilen = [jeSprache('innerhalb der Merkurbahn:', 'inside Mercury’s orbit:'), jeSprache(`${zahl(ENCKE.qAe, 2)} × Erde–Sonne`, `${zahl(ENCKE.qAe, 2)} × Earth–Sun`)];
    zeilen.forEach((text, i) => schrift(ctx, text, z.x, z.y + 28 * i, { groesse: 23, lage: 'center' }));
  }
  koerperHinweis(ctx);
}

/** Zeitfenster um die Sonnennähe. */
export const SCHWEIF_VON = jd('2026-11-20T00:00');
export const SCHWEIF_BIS = jd('2027-03-31T00:00');

/** Nahaufnahme innerhalb der Marsbahn: Der Schweif wächst zur Sonne hin und zeigt immer von ihr weg. */
function zeichneSchweif(ctx: CanvasRenderingContext2D): void {
  const p = anteil();
  if (p === undefined) return;
  const t = mische(SCHWEIF_VON, SCHWEIF_BIS, p);
  const hoch = hochformat();
  const d = hoch ? sicht({ x: 270, y: 490 }, 140) : sicht({ x: 420, y: 290 }, 122);
  ctx.save();
  if (hoch) {
    // Oben bleibt Platz für Titel und Datum: Die lange Ellipse endet darunter.
    nachthimmel(ctx);
    ctx.beginPath();
    ctx.rect(0, 250, window.innerWidth, window.innerHeight - 250);
    ctx.clip();
  }
  grundriss(ctx, d, t, 4);
  const ort = enckeOrt(t);
  const k = d.bild(ort);
  linie(ctx, d.sonne, k, 'rgba(255, 220, 130, 0.35)', 2);
  komet(ctx, k, d.sonne, schweifPx(laenge(ort), 34));
  ctx.restore();
  const x = hoch ? 24 : 690;
  schrift(ctx, monatJahr(t), x, hoch ? 196 : 200, { groesse: 28 });
  schrift(ctx, jeSprache('Abstand zur Sonne:', 'Distance from the Sun:'), x, hoch ? 736 : 320, { groesse: 23 });
  schrift(ctx, jeSprache(`${zahl(laenge(ort), 2)} × Erde–Sonne`, `${zahl(laenge(ort), 2)} × Earth–Sun`), x, hoch ? 770 : 356, { groesse: 30, farbe: gold });
  hinweis(ctx, 'Schweif überhöht gezeichnet', 'tail exaggerated', hoch ? 24 : 936, hoch ? 228 : 462, hoch ? 'left' : 'right');
}

/* ---------- Abendhimmel ---------- */

/** Ende der nautischen Dämmerung (Sonne 12° unter dem Horizont) am Abend des `tag`. Januar 2027. */
export function daemmerung(ort: Ort, tag: number): number {
  // Ab dem wahren Mittag des Orts suchen.
  let von = jd('2027-01-01T12:00') + tag - 1 - ort.laengeDeg / 360;
  let bis = von + 0.4;
  for (let i = 0; i < 30; i++) {
    const m = (von + bis) / 2;
    if (richtungAmOrt(bodyIndex, ort, m, 'sun').hoeheDeg > -12) von = m;
    else bis = m;
  }
  return von;
}

/** Richtung des Kometen am Himmel des Orts (ohne Parallaxe und Lichtlaufzeit, bei 0,6 AE unter 0,01°). */
export function kometAmHimmel(ort: Ort, t: number): Himmelsrichtung {
  const v = minus(mal(enckeOrt(t), AU_KM), positionAt('earth', bodyIndex, t));
  const { nordpol, nullmeridian, osten } = erdAchsenEkliptik(t);
  const [x, y, z] = [punkt(v, nullmeridian), punkt(v, osten), punkt(v, nordpol)];
  const [b, l] = [ort.breiteDeg * GRAD, ort.laengeDeg * GRAD];
  const ost = -x * Math.sin(l) + y * Math.cos(l);
  const nord = -x * Math.sin(b) * Math.cos(l) - y * Math.sin(b) * Math.sin(l) + z * Math.cos(b);
  const oben = x * Math.cos(b) * Math.cos(l) + y * Math.cos(b) * Math.sin(l) + z * Math.sin(b);
  return { azimutDeg: (Math.atan2(ost, nord) / GRAD + 360) % 360, hoeheDeg: Math.atan2(oben, Math.hypot(ost, nord)) / GRAD };
}

const abende = new Map<string, Himmelsrichtung[]>();
export const ERSTER_ABEND = 20;
export const LETZTER_ABEND = 31;

/** Uhrzeit in Ortszeit (MEZ bzw. EST). */
export function uhrzeit(t: number, stunden: number, en: boolean): string {
  const minuten = Math.round(((t + 0.5 + stunden / 24) % 1) * 1440);
  const [h, m] = [Math.floor(minuten / 60), String(minuten % 60).padStart(2, '0')];
  return en ? `${((h + 11) % 12) + 1}:${m} ${h < 12 ? 'am' : 'pm'}` : `${h}:${m} Uhr`;
}

function zeichneJetzt(ctx: CanvasRenderingContext2D): void {
  const p = anteil();
  if (p === undefined) return;
  const hoch = hochformat();
  const en = jeSprache('de', 'en') === 'en';
  const o = AUFGANG[en ? 'en' : 'de'];
  let lagen = abende.get(o.name);
  if (!lagen) {
    lagen = Array.from({ length: LETZTER_ABEND - ERSTER_ABEND + 1 }, (_, i) => kometAmHimmel(o.ort, daemmerung(o.ort, ERSTER_ABEND + i)));
    abende.set(o.name, lagen);
  }
  const { innerWidth: b, innerHeight: h } = window;
  const horizont = hoch ? 630 : 400;
  // Gleiche Teilung waagrecht und senkrecht; Westsüdwest in der Mitte.
  const jeGrad = b / (hoch ? 60 : 96);
  const bild = (r: Himmelsrichtung): Punkt => ({ x: b / 2 + (r.azimutDeg - 247.5) * jeGrad, y: horizont - r.hoeheDeg * jeGrad });

  const himmel = ctx.createLinearGradient(0, 0, 0, horizont);
  himmel.addColorStop(0, '#04081a');
  himmel.addColorStop(0.65, '#16244a');
  himmel.addColorStop(1, '#8a5a4a');
  ctx.fillStyle = himmel;
  ctx.fillRect(0, 0, b, h);
  for (let i = 0; i < 90; i++) {
    punktMitName(ctx, { x: zufall(i) * b, y: zufall(i + 200) * horizont * 0.75 }, 'rgba(255, 255, 255, 0.5)', 0.5 + zufall(i + 400) ** 3);
  }
  ctx.fillStyle = '#05060a';
  ctx.fillRect(0, horizont, b, h - horizont);

  const tag = mische(0, lagen.length - 1, weich(p, 0.08, 0.92));
  const i = Math.min(lagen.length - 2, Math.floor(tag));
  const a = lagen[i]!;
  const z = lagen[i + 1]!;
  const jetzt = { azimutDeg: mische(a.azimutDeg, z.azimutDeg, tag - i), hoeheDeg: mische(a.hoeheDeg, z.hoeheDeg, tag - i) };
  for (let k = 0; k <= i; k++) punktMitName(ctx, bild(lagen[k]!), 'rgba(170, 225, 255, 0.45)', 3);
  const ort = bild(jetzt);
  const datum = ERSTER_ABEND + Math.round(tag);
  const zeit = daemmerung(o.ort, datum);
  const sonne = richtungAmOrt(bodyIndex, o.ort, zeit, 'sun');
  // Unscharf und klein wie im Feldstecher; der Schweif weist von der Sonne unter dem Horizont weg.
  komet(ctx, ort, bild(sonne), 46, 0.85);
  ring(ctx, ort, 30, gold, 2);
  schrift(ctx, 'Encke', ort.x + 40, ort.y + 14, { groesse: 30, farbe: gold });

  for (const [az, de, eng] of [[225, 'Südwest', 'Southwest'], [247.5, 'Westsüdwest', 'West-southwest'], [270, 'West', 'West']] as const) {
    const haupt = az === 247.5;
    const x = b / 2 + (az - 247.5) * jeGrad;
    linie(ctx, { x, y: horizont }, { x, y: horizont + 14 }, haupt ? gold : '#ffffff', 3);
    schrift(ctx, jeSprache(de, eng), x, horizont + 36, { groesse: haupt ? 28 : 22, farbe: haupt ? gold : '#ffffff', lage: 'center' });
  }
  const tagText = en ? `${datum} January` : `${datum}. Januar`;
  if (hoch) {
    schrift(ctx, `${o.name} · ${tagText}`, b / 2, horizont + 78, { groesse: 28, lage: 'center' });
    schrift(ctx, uhrzeit(zeit, o.stunden, en), b / 2, horizont + 112, { groesse: 24, lage: 'center' });
    schrift(ctx, jeSprache('nur mit Fernglas oder Fernrohr', 'binoculars or telescope needed'), b / 2, horizont + 150, { groesse: 25, farbe: gold, lage: 'center' });
  } else {
    schrift(ctx, `${o.name} · ${tagText} · ${uhrzeit(zeit, o.stunden, en)}`, 24, 120, { groesse: 26 });
    schrift(ctx, jeSprache('nur mit Fernglas oder Fernrohr', 'binoculars or telescope needed'), 24, 155, { groesse: 24, farbe: gold });
  }
  hinweis(ctx, 'Komet heller gezeichnet', 'comet drawn brighter', hoch ? 24 : b - 24, hoch ? 250 : 120, hoch ? 'left' : 'right');
}

export const ENCKE_EINBLENDUNGEN: Record<string, (ctx: CanvasRenderingContext2D) => void> = {
  enckefrage: zeichneFrage,
  enckebahn: zeichneBahn,
  enckeschweif: zeichneSchweif,
  enckejetzt: zeichneJetzt,
};
