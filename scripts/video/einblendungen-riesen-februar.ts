/**
 * Februar-Vorschau: die vier Ereignisse im Überblick, Merkur am Abendhimmel, Jupiter und Mars im Löwen, der
 * Vollmond im Halbschatten und das Kalenderblatt. Lagen und Zeiten aus der Simulation, die Sterne des Löwen
 * mit den Koordinaten (ICRS J2000) und Helligkeiten aus den Artikeln zu den einzelnen Sternen in der
 * englischen Wikipedia (dort nach van Leeuwen 2007, Hipparcos).
 */
import { bodyIndex } from '../../src/data/index';
import { richtungAmOrt, type Himmelsrichtung, type Ort } from '../../src/sim/beobachter';
import { erdAchsenEkliptik } from '../../src/sim/erde';
import { positionAt } from '../../src/sim/orbit';
import { dateToJd } from '../../src/sim/time';
import type { Vec3 } from '../../src/sim/types';
import { kreuz, laenge, mal, minus, normiert, plus, punkt } from '../../src/sim/vektor';
import { nachthimmel, scheibe } from './einblendungen-groesse';
import { GOLD, GRAD, jeSprache, koerperName, linie, punktMitName, ring, schrift, type Punkt } from './einblendungen-helfer';
import { AUFGANG, ringsonne, feuerring } from './einblendungen-mond';
import { anteil, hinweis, hochformat, masslinie, mische, radiusKm, weich, zufall } from './einblendungen-mond-helfer';
import { uhrzeit } from './einblendungen-riesen-encke';
import { mondOrt } from './einblendungen-riesen-raum';
import { schattenblick } from './einblendungen-mond-vollmond';

const gold = `rgb(${GOLD})`;
const jd = (utc: string): number => dateToJd(new Date(`${utc}Z`));
const sprache = (): 'de' | 'en' => jeSprache('de', 'en') as 'de' | 'en';

export const JD_JUPITER_BILD = 2461447.543;
export const JD_MARS_BILD = 2461456.154;
/** 11.02.2027, 04:48 UTC: alle vier großen Monde deutlich neben der Scheibe, im Fernrohr einzeln zu sehen. */
export const JD_FERNROHR = 2461447.7;

/* ---------- Überblick ---------- */

function ringbild(ctx: CanvasRenderingContext2D, m: Punkt, d: number): void {
  ringsonne(ctx, m, d / feuerring().sonne, 0);
}

function zeichneStart(ctx: CanvasRenderingContext2D): void {
  const p = anteil();
  if (p === undefined) return;
  const hoch = hochformat();
  nachthimmel(ctx);
  const d = hoch ? 124 : 150;
  const orte = hoch
    ? [{ x: 140, y: 370 }, { x: 375, y: 370 }, { x: 140, y: 605 }, { x: 375, y: 605 }]
    : [135, 365, 595, 825].map((x) => ({ x, y: 270 }));
  const felder = [
    [(m: Punkt) => ringbild(ctx, m, d * 0.85), jeSprache('Feuerring', 'Ring of fire'), jeSprache('6. Februar', '6 February')],
    [(m: Punkt) => scheibe(ctx, 'jupiter', m, d), koerperName('jupiter'), jeSprache('11. Februar', '11 February')],
    [(m: Punkt) => scheibe(ctx, 'mars', m, d * 0.66), koerperName('mars'), jeSprache('19. Februar', '19 February')],
    [(m: Punkt) => scheibe(ctx, 'merkur', m, d * 0.45), koerperName('mercury'), jeSprache('um den 3. Februar', 'around 3 February')],
  ] as const;
  felder.forEach(([male, name, datum], i) => {
    // Nacheinander, in der Reihenfolge des Sprechtexts; der Feuerring steht schon im ersten Bild.
    const u = i === 0 ? 1 : weich(p, 0.04 + 0.16 * i, 0.12 + 0.16 * i);
    if (u <= 0) return;
    const m = orte[i]!;
    ctx.save();
    ctx.globalAlpha = u;
    male(m);
    schrift(ctx, name, m.x, m.y + d / 2 + 26, { groesse: hoch ? 30 : 32, lage: 'center' });
    schrift(ctx, datum, m.x, m.y + d / 2 + 62, { groesse: hoch ? 24 : 26, farbe: gold, lage: 'center' });
    ctx.restore();
  });
  hinweis(ctx, 'Größen nicht maßstäblich', 'sizes not to scale', hoch ? 262 : 480, hoch ? 762 : 456);
}

/* ---------- Merkur am Abend ---------- */

export const merkurAmHimmel = (ort: Ort, t: number): Himmelsrichtung => richtungAmOrt(bodyIndex, ort, t, 'mercury');

/** Beginn (bürgerliche Dämmerung zu Ende) und Untergang Merkurs am 3. Februar am Ort. */
export function merkurAbend(ort: Ort): { von: number; bis: number } {
  const suche = (tief: (t: number) => boolean): number => {
    let von = jd('2027-02-03T12:00') - ort.laengeDeg / 360;
    let bis = von + 0.4;
    for (let i = 0; i < 30; i++) {
      const m = (von + bis) / 2;
      if (tief(m)) bis = m;
      else von = m;
    }
    return von;
  };
  return {
    von: suche((t) => richtungAmOrt(bodyIndex, ort, t, 'sun').hoeheDeg < -6),
    bis: suche((t) => merkurAmHimmel(ort, t).hoeheDeg < 0),
  };
}

function zeichneMerkur(ctx: CanvasRenderingContext2D): void {
  const p = anteil();
  if (p === undefined) return;
  const o = AUFGANG[sprache()];
  const { innerWidth: b, innerHeight: h } = window;
  const horizont = 390;
  const jeGrad = b / 54;
  const bild = (r: Himmelsrichtung): Punkt => ({ x: b / 2 + (r.azimutDeg - 247.5) * jeGrad, y: horizont - r.hoeheDeg * jeGrad });
  const { von, bis } = merkurAbend(o.ort);
  const u = Math.min(1, Math.max(0, (p - 0.08) / 0.82));
  const t = mische(von, bis, u);

  const himmel = ctx.createLinearGradient(0, 0, 0, horizont);
  himmel.addColorStop(0, '#04081a');
  himmel.addColorStop(0.55, mischfarbe([28, 52, 100], [9, 16, 40], u));
  himmel.addColorStop(1, mischfarbe([214, 120, 72], [62, 40, 52], u));
  ctx.fillStyle = himmel;
  ctx.fillRect(0, 0, b, h);
  for (let i = 0; i < 90; i++) {
    punktMitName(ctx, { x: zufall(i) * b, y: zufall(i + 200) * horizont * 0.7 },
      `rgba(255, 255, 255, ${0.15 + 0.4 * u})`, 0.5 + zufall(i + 400) ** 3);
  }
  ctx.fillStyle = '#05060a';
  ctx.fillRect(0, horizont, b, h - horizont);

  ctx.save();
  ctx.setLineDash([4, 8]);
  for (let i = 0; i < 40; i++) {
    linie(ctx, bild(merkurAmHimmel(o.ort, mische(von, t, i / 40))), bild(merkurAmHimmel(o.ort, mische(von, t, (i + 1) / 40))),
      'rgba(255, 255, 255, 0.45)', 2);
  }
  ctx.restore();
  const m = bild(merkurAmHimmel(o.ort, t));
  if (u < 0.99) {
    punktMitName(ctx, m, 'rgba(255, 240, 210, 0.35)', 15);
    punktMitName(ctx, m, '#fff3d8', 7);
    ring(ctx, m, 26, gold, 2.5);
    schrift(ctx, koerperName('mercury'), m.x + 38, m.y - 8, { groesse: 30, farbe: gold });
  }

  for (const [az, de, en] of [[225, 'Südwest', 'Southwest'], [247.5, 'Westsüdwest', 'West-southwest'], [270, 'West', 'West']] as const) {
    const x = b / 2 + (az - 247.5) * jeGrad;
    linie(ctx, { x, y: horizont }, { x, y: horizont + 14 }, '#ffffff', 3);
    schrift(ctx, jeSprache(de, en), x, horizont + 36, { groesse: 24, lage: 'center' });
  }
  schrift(ctx, `${o.name} · ${jeSprache('3. Februar', '3 February')}`, 24, 118, { groesse: 26 });
  schrift(ctx, uhrzeit(t, o.stunden, sprache() === 'en'), 24, 156, { groesse: 34, farbe: gold });
  if (u >= 0.99) schrift(ctx, jeSprache('untergegangen', 'set'), m.x, horizont - 30, { groesse: 30, farbe: gold, lage: 'center' });
  hinweis(ctx, 'Merkur vergrößert', 'Mercury enlarged', b - 24, 118, 'right');
}

const mischfarbe = (a: readonly number[], b: readonly number[], u: number): string =>
  `rgb(${a.map((v, i) => Math.round(mische(v, b[i]!, u))).join(', ')})`;

/* ---------- Jupiter und Mars im Löwen ---------- */

const hms = (h: number, m: number, s: number): number => 15 * (h + m / 60 + s / 3600);
const gms = (g: number, m: number, s: number): number => g + m / 60 + s / 3600;

/** Name, Rektaszension und Deklination in Grad, scheinbare Helligkeit. */
export const LOEWE = [
  ['Regulus', hms(10, 8, 22.3), gms(11, 58, 2), 1.4], ['Eta', hms(10, 7, 20), gms(16, 45, 46), 3.49],
  ['Gamma', hms(10, 19, 58.4), gms(19, 50, 29), 2.08], ['Zeta', hms(10, 16, 41.4), gms(23, 25, 2), 3.33],
  ['My', hms(9, 52, 45.8), gms(26, 0, 25), 3.88], ['Epsilon', hms(9, 45, 51.1), gms(23, 46, 27), 2.98],
  ['Delta', hms(11, 14, 6.5), gms(20, 31, 25), 2.56], ['Theta', hms(11, 14, 14.4), gms(15, 25, 46), 3.32],
  ['Denebola', hms(11, 49, 3.6), gms(14, 34, 19), 2.14], ['Omikron', hms(9, 41, 9), gms(9, 53, 32), 3.52],
] as const;

export interface Aequator { ra: number; dek: number }

/** Planet von der Erde aus: Rektaszension und Deklination (J2000) in Grad. */
export function planetAmHimmel(id: 'jupiter' | 'mars', t: number): Aequator {
  const v = minus(positionAt(id, bodyIndex, t), positionAt('earth', bodyIndex, t));
  const e = 23.4392911 * GRAD;
  const y = v.y * Math.cos(e) - v.z * Math.sin(e);
  const z = v.y * Math.sin(e) + v.z * Math.cos(e);
  return { ra: (Math.atan2(y, v.x) / GRAD + 360) % 360, dek: Math.atan2(z, Math.hypot(v.x, y)) / GRAD };
}

export function winkelAbstand(a: Aequator, b: Aequator): number {
  const c = Math.sin(a.dek * GRAD) * Math.sin(b.dek * GRAD)
    + Math.cos(a.dek * GRAD) * Math.cos(b.dek * GRAD) * Math.cos((a.ra - b.ra) * GRAD);
  return Math.acos(Math.min(1, c)) / GRAD;
}

/** Sternkarte: Norden oben, Osten links. */
export const karte = (a: Aequator): Punkt => ({ x: 480 - (a.ra - 159) * 0.955 * 18.5, y: 285 - (a.dek - 17.5) * 18.5 });

function sterne(ctx: CanvasRenderingContext2D): void {
  nachthimmel(ctx);
  for (const [name, ra, dek, mag] of LOEWE) {
    const q = karte({ ra, dek });
    punktMitName(ctx, q, '#dbe6ff', Math.max(2, 7.5 - 1.5 * mag));
    if (name === 'Regulus') schrift(ctx, name, q.x, q.y + 26, { groesse: 22, farbe: '#b9c6ee', lage: 'center' });
  }
  schrift(ctx, jeSprache('Sternbild Löwe', 'Constellation Leo'), 250, 420, { groesse: 26, farbe: '#b9c6ee', lage: 'center' });
}

function planet(ctx: CanvasRenderingContext2D, id: 'jupiter' | 'mars', t: number, p: number, gross: boolean): Punkt {
  const q = karte(planetAmHimmel(id, t));
  const farbe = id === 'jupiter' ? '255, 236, 200' : '255, 130, 90';
  const r = id === 'jupiter' ? 11 : 8;
  const aussen = r * (gross ? 3.6 + 0.3 * Math.sin(12 * p) : 2.4);
  const g = ctx.createRadialGradient(q.x, q.y, 0, q.x, q.y, aussen);
  g.addColorStop(0, `rgba(${farbe}, 0.9)`);
  g.addColorStop(1, `rgba(${farbe}, 0)`);
  punktMitName(ctx, q, g as unknown as string, aussen);
  punktMitName(ctx, q, `rgb(${farbe})`, r);
  schrift(ctx, koerperName(id), q.x, q.y - 40, { groesse: gross ? 34 : 28, farbe: id === 'jupiter' ? gold : '#ff9a7a', lage: 'center' });
  return q;
}

/** Ab diesem Anteil der Blick durchs Fernrohr. */
export const FERNROHR_AB = 0.55;

/** Jupiters Monde von der Erde aus, in Jupiterradien: rechts und oben (Norden der Ekliptik oben). */
export function monde(t: number): { id: string; x: number; y: number; vorn: boolean }[] {
  const blick = normiert(minus(positionAt('jupiter', bodyIndex, t), positionAt('earth', bodyIndex, t)));
  const oben = normiert(minus({ x: 0, y: 0, z: 1 }, mal(blick, blick.z)));
  const rechts = kreuz(blick, oben);
  return ['io', 'europa', 'ganymede', 'callisto'].map((id) => {
    const v = mal(mondOrt(id, t), 1 / radiusKm('jupiter'));
    return { id, x: punkt(v, rechts), y: punkt(v, oben), vorn: punkt(v, blick) < 0 };
  });
}

function fernrohr(ctx: CanvasRenderingContext2D, t: number): void {
  nachthimmel(ctx);
  const m = { x: 480, y: 275 };
  const R = 172;
  punktMitName(ctx, m, '#070b18', R);
  ring(ctx, m, R, '#8b93a8', 6);
  const alle = monde(t);
  const jeRadius = (R - 24) / Math.max(10, ...alle.map((q) => Math.abs(q.x)));
  const rj = Math.max(18, jeRadius);
  scheibe(ctx, 'jupiter', m, 2 * rj);
  for (const q of alle) {
    if (!q.vorn && Math.hypot(q.x, q.y) < 1) continue;
    punktMitName(ctx, { x: m.x + q.x * jeRadius, y: m.y - q.y * jeRadius }, '#f4f0e6', 4.5);
  }
  schrift(ctx, koerperName('jupiter'), m.x, m.y - rj - 30, { groesse: 30, farbe: gold, lage: 'center' });
  // Links neben dem Okular, im Kreis wäre die Zeile zu breit.
  schrift(ctx, jeSprache('im Fernrohr', 'in a telescope'), 150, 240, { groesse: 30, lage: 'center' });
  schrift(ctx, jeSprache('mit seinen vier', 'with its four'), 150, 290, { groesse: 25, lage: 'center' });
  schrift(ctx, jeSprache('großen Monden', 'big moons'), 150, 322, { groesse: 25, lage: 'center' });
  if (rj > jeRadius) hinweis(ctx, 'Jupiter vergrößert', 'Jupiter enlarged', 930, 456, 'right');
}

function zeichneJupiter(ctx: CanvasRenderingContext2D): void {
  const p = anteil();
  if (p === undefined) return;
  if (p >= FERNROHR_AB) {
    fernrohr(ctx, JD_FERNROHR);
    return;
  }
  sterne(ctx);
  planet(ctx, 'mars', JD_JUPITER_BILD, p, false);
  planet(ctx, 'jupiter', JD_JUPITER_BILD, p, true);
  if (p > 0.22) {
    schrift(ctx, jeSprache('heller als jeder Stern', 'brighter than any star'), 930, 130, { groesse: 30, farbe: gold, lage: 'right' });
    schrift(ctx, jeSprache('die ganze Nacht am Himmel', 'up all night'), 930, 170, { groesse: 25, lage: 'right' });
  }
  hinweis(ctx, 'Sternkarte · Norden oben', 'star chart · north up', 930, 456, 'right');
}

function zeichneMars(ctx: CanvasRenderingContext2D): void {
  const p = anteil();
  if (p === undefined) return;
  sterne(ctx);
  const j = planet(ctx, 'jupiter', JD_MARS_BILD, p, false);
  const m = planet(ctx, 'mars', JD_MARS_BILD, p, true);
  if (p > 0.35) {
    const l = Math.hypot(j.x - m.x, j.y - m.y);
    const ab = (q: Punkt, z: Punkt): Punkt => ({ x: q.x + (z.x - q.x) * 26 / l, y: q.y + (z.y - q.y) * 26 / l });
    masslinie(ctx, ab(m, j), ab(j, m), gold, 3);
    const grad = Math.round(winkelAbstand(planetAmHimmel('jupiter', JD_MARS_BILD), planetAmHimmel('mars', JD_MARS_BILD)));
    schrift(ctx, jeSprache(`eine Faustbreite · ${grad}°`, `one fist · ${grad}°`), (j.x + m.x) / 2, Math.max(j.y, m.y) + 34,
      { groesse: 30, farbe: gold, lage: 'center' });
  }
  schrift(ctx, jeSprache('Faust am ausgestreckten Arm', 'fist at arm’s length'), 930, 130, { groesse: 24, lage: 'right' });
  hinweis(ctx, 'Sternkarte · Norden oben', 'star chart · north up', 930, 456, 'right');
}

/* ---------- Vollmond im Halbschatten ---------- */

/**
 * Lage auf dem Mond, wie man ihn am Ort sieht, als Winkel im Bild (0 = rechts, 90° = oben): `schatten` ist
 * die Richtung zur Mitte des Erdschattens, `nord` die zum Nordpol der Ekliptik.
 */
export function mondLage(ort: Ort, t: number): { schatten: number; nord: number } {
  const { nordpol, nullmeridian, osten } = erdAchsenEkliptik(t);
  const [b, l] = [ort.breiteDeg * GRAD, ort.laengeDeg * GRAD];
  const aussen = plus(mal(nullmeridian, Math.cos(l)), mal(osten, Math.sin(l)));
  const zenit = plus(mal(aussen, Math.cos(b)), mal(nordpol, Math.sin(b)));
  const erde = positionAt('earth', bodyIndex, t);
  const mond = normiert(minus(positionAt('moon', bodyIndex, t), erde));
  const quer = (v: Vec3): Vec3 => minus(v, mal(mond, punkt(v, mond)));
  const oben = normiert(quer(zenit));
  const rechts = kreuz(mond, oben);
  const winkel = (v: Vec3): number => Math.atan2(punkt(quer(v), oben), punkt(quer(v), rechts)) / GRAD;
  // Gegenpunkt der Sonne: von der Erde weg, weiter in Richtung Sonne → Erde.
  return { schatten: winkel(mal(erde, 1 / laenge(erde))), nord: winkel({ x: 0, y: 0, z: 1 }) };
}

/** Mond, gedreht wie am Ort gesehen, die Seite zum Schatten verstärkt abgedunkelt. */
function schattenMond(ctx: CanvasRenderingContext2D, m: Punkt, d: number, lage: { schatten: number; nord: number }, tief: number): void {
  ctx.save();
  ctx.translate(m.x, m.y);
  ctx.rotate((90 - lage.nord) * GRAD);
  scheibe(ctx, 'mond', { x: 0, y: 0 }, d);
  ctx.restore();
  const r = d / 2;
  const u = { x: Math.cos(lage.schatten * GRAD), y: -Math.sin(lage.schatten * GRAD) };
  const g = ctx.createLinearGradient(m.x + u.x * r, m.y + u.y * r, m.x - u.x * r, m.y - u.y * r);
  g.addColorStop(0, `rgba(14, 8, 16, ${0.9 * tief})`);
  g.addColorStop(0.3, `rgba(14, 8, 16, ${0.55 * tief})`);
  g.addColorStop(0.65, 'rgba(14, 8, 16, 0)');
  punktMitName(ctx, m, g as unknown as string, r);
}

/** Zeitfenster der gezeigten Uhr in UT, je Sprache (Kassel um Mitternacht, New York beim Aufgang). */
export const MOND_ZEIT = {
  de: ['2027-02-20T21:40', '2027-02-20T23:13'], en: ['2027-02-20T22:55', '2027-02-20T23:20'],
} as const;

function zeichneMond(ctx: CanvasRenderingContext2D): void {
  const p = anteil();
  if (p === undefined) return;
  const s = sprache();
  const o = AUFGANG[s];
  const t = mische(jd(MOND_ZEIT[s][0]), jd(MOND_ZEIT[s][1]), weich(p, 0.05, 0.85));
  const lage = mondLage(o.ort, t);
  // Tiefe im Halbschatten: 0 am Rand, 1 bei der größten Phase.
  const w = schattenblick(t);
  const tief = Math.min(1, Math.max(0, (w.halbDeg + w.mondDeg - Math.hypot(w.ost, w.nord)) / (2 * w.mondDeg * 0.927)));
  const { innerWidth: b, innerHeight: h } = window;
  let m: Punkt = { x: 480, y: 285 };
  let d = 280;
  if (s === 'de') {
    nachthimmel(ctx);
  } else {
    const horizont = 420;
    const himmel = ctx.createLinearGradient(0, 0, 0, horizont);
    himmel.addColorStop(0, '#0c1736');
    himmel.addColorStop(1, '#66607e');
    ctx.fillStyle = himmel;
    ctx.fillRect(0, 0, b, h);
    const r = richtungAmOrt(bodyIndex, o.ort, t, 'moon');
    const jeGrad = b / 50;
    m = { x: b / 2 + (r.azimutDeg - 80) * jeGrad, y: horizont - r.hoeheDeg * jeGrad * 1.4 };
    d = 150;
    schattenMond(ctx, m, d, lage, tief);
    ctx.fillStyle = '#05060a';
    ctx.fillRect(0, horizont, b, h - horizont);
    for (const [az, text] of [[67.5, 'East-northeast'], [90, 'East']] as const) {
      const x = b / 2 + (az - 80) * jeGrad;
      linie(ctx, { x, y: horizont }, { x, y: horizont + 14 }, '#ffffff', 3);
      schrift(ctx, text, x, horizont + 36, { groesse: 24, lage: 'center' });
    }
  }
  if (s === 'de') schattenMond(ctx, m, d, lage, tief);
  // Zeiger auf den dunkleren Rand.
  const u = { x: Math.cos(lage.schatten * GRAD), y: -Math.sin(lage.schatten * GRAD) };
  if (p > 0.45) {
    const rand = { x: m.x + u.x * d * 0.4, y: m.y + u.y * d * 0.4 };
    const ende = { x: s === 'de' ? 690 : 250, y: s === 'de' ? 190 : Math.max(220, m.y + u.y * d * 0.5 - 30) };
    linie(ctx, rand, ende, gold, 3);
    punktMitName(ctx, rand, gold, 5);
    schrift(ctx, jeSprache('leicht dunkler', 'slightly darker'), ende.x + (s === 'de' ? 10 : -10), ende.y,
      { groesse: 30, farbe: gold, lage: s === 'de' ? 'left' : 'right' });
  }
  schrift(ctx, `${o.name} · ${jeSprache('20./21. Februar', '20 February')}`, 24, 118, { groesse: 26 });
  schrift(ctx, uhrzeit(t, o.stunden, s === 'en'), 24, 156, { groesse: 34, farbe: gold });
  hinweis(ctx, 'Schatten verstärkt', 'shadow enhanced', b - 24, 118, 'right');
}

/* ---------- Kalenderblatt ---------- */

/** Markierte Tage je Sprache: Tag, Farbe und Name. */
export function februarTage(s: 'de' | 'en'): readonly (readonly [readonly number[], string, string, string])[] {
  return [
    [[3], '#c9b8ff', 'Merkur', 'Mercury'],
    [[6], '#ff9a3c', 'Feuerring', 'Ring of fire'],
    [[11], '#e9c99a', 'Jupiter', 'Jupiter'],
    [[19], '#ff7a63', 'Mars', 'Mars'],
    [s === 'de' ? [20, 21] : [20], '#8fb0ff', 'Mondschatten', 'Moon shadow'],
  ].map(([tage, farbe, de, en]) => [tage, farbe, de, en] as [number[], string, string, string]);
}

function zeichneMehr(ctx: CanvasRenderingContext2D): void {
  const p = anteil();
  if (p === undefined) return;
  nachthimmel(ctx);
  const s = sprache();
  const [x0, y0, breit, hoch] = [44, 330, 62, 70];
  schrift(ctx, jeSprache('Februar 2027', 'February 2027'), x0 + 3.5 * breit, 262, { groesse: 38, lage: 'center' });
  // Deutsch ab Montag, Englisch ab Sonntag; der 1. Februar 2027 ist ein Montag.
  const tage = s === 'de' ? ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'] : ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
  tage.forEach((n, i) => schrift(ctx, n, x0 + (i + 0.5) * breit, y0 - 16, { groesse: 20, farbe: '#9aa3b5', lage: 'center' }));
  const versatz = s === 'de' ? 0 : 1;
  const marken = februarTage(s);
  for (let tag = 1; tag <= 28; tag++) {
    const k = tag - 1 + versatz;
    const x = x0 + (k % 7) * breit;
    const y = y0 + Math.floor(k / 7) * hoch;
    const i = marken.findIndex(([t]) => t.includes(tag));
    const an = i >= 0 && p > 0.05 + 0.13 * i;
    ctx.save();
    ctx.fillStyle = an ? marken[i]![1] : '#121a30';
    ctx.beginPath();
    ctx.roundRect(x + 3, y + 3, breit - 6, hoch - 6, 10);
    ctx.fill();
    ctx.fillStyle = an ? '#05070f' : '#e4e8f2';
    ctx.font = `600 26px "Segoe UI", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(tag), x + breit / 2, y + hoch / 2);
    ctx.restore();
  }
  const unten = y0 + 5 * hoch + 26;
  marken.forEach(([t, farbe, de, en], i) => {
    if (p <= 0.05 + 0.13 * i) return;
    const x = x0 + 12 + (i % 2) * 220;
    const y = unten + Math.floor(i / 2) * 34;
    punktMitName(ctx, { x, y }, farbe, 8);
    schrift(ctx, `${t.map((n) => `${n}${jeSprache('.', '')}`).join('/')} ${jeSprache(de, en)}`, x + 18, y, { groesse: 23 });
  });
}

export const FEBRUAR_EINBLENDUNGEN: Record<string, (ctx: CanvasRenderingContext2D) => void> = {
  febstart: zeichneStart,
  febmerkur: zeichneMerkur,
  febjupiter: zeichneJupiter,
  febmars: zeichneMars,
  febmond: zeichneMond,
  febmehr: zeichneMehr,
};
