/**
 * Anfang und Teaser der Riesen-Woche (Hoch- und Querformat): die Vorbeiflüge von Voyager 2 aus JPL Horizons
 * (`voyager-bahn.ts`), Uranus auf der Seite mit Ringen und Monden, Größe und Abstand der beiden Riesen.
 * Blick senkrecht auf die Flugbahn, leicht gekippt, damit sich die Ringe öffnen.
 */
import { bodyIndex } from '../../src/data/index';
import { URANUS_RINGPROFIL } from '../../src/data/bodies/uranus';
import { dateToJd, jdToDate } from '../../src/sim/time';
import type { Vec3 } from '../../src/sim/types';
import { kreuz, laenge, mal, minus, normiert, plus, punkt } from '../../src/sim/vektor';
import { JD_RIESEN } from './drehbuch-riesen';
import { nachthimmel, scheibe } from './einblendungen-groesse';
import { GOLD, GRAD, jeSprache, koerperName, linie, punktMitName, schrift, type Punkt } from './einblendungen-helfer';
import { anteil, hinweis, hochformat, mische, weich } from './einblendungen-mond-helfer';
import { zahl, MONATE } from './einblendungen-riesen-encke';
import { basis, drehachse, ebene, kreis, mondOrt, projiziere, zug, type Basis } from './einblendungen-riesen-raum';
import { naechsteNaehe, sondenOrt, VOYAGER_NEPTUN, VOYAGER_URANUS, type Flug } from './voyager-bahn';

const gold = `rgb(${GOLD})`;
const BLAU = '#9bd8de';

const radius = (id: string): number => bodyIndex[id]!.physical.radiusKm;

/** Ringe des Uranus als Kreise um den Pol, in Uranusradien; `seite` zeichnet nur eine Hälfte. */
function uranusRinge(ctx: CanvasRenderingContext2D, b: Basis, m: Punkt, rPx: number, seite: 'vorn' | 'hinten'): void {
  const [e1, e2] = ebene(drehachse('uranus'));
  for (const r of URANUS_RINGPROFIL) {
    if (r.art !== 'schmal') continue;
    const haupt = r.name === 'ε';
    zug(ctx, kreis(e1, e2, r.radiusKm / radius('uranus')).map((v) => projiziere(b, m, rPx, v)),
      haupt ? 'rgba(215, 235, 245, 0.95)' : 'rgba(190, 215, 230, 0.5)', haupt ? 3.5 : 1.2, seite);
  }
}

/** Achse als Stäbchen aus beiden Polen. */
function achse(ctx: CanvasRenderingContext2D, b: Basis, m: Punkt, rPx: number, id: 'uranus' | 'neptune', lang = 1.45): void {
  const w = drehachse(id);
  for (const s of [1, -1]) {
    const [a, z] = [projiziere(b, m, rPx, mal(w, s)), projiziere(b, m, rPx, mal(w, s * lang))];
    // Die hintere Seite beginnt erst am Rand der Kugel.
    linie(ctx, a, z, gold, 4);
  }
}

/** Uranus samt Ringen und Achse. */
function uranusMitRingen(ctx: CanvasRenderingContext2D, b: Basis, m: Punkt, rPx: number, mitAchse = true): void {
  uranusRinge(ctx, b, m, rPx, 'hinten');
  if (mitAchse) achse(ctx, b, m, rPx, 'uranus');
  scheibe(ctx, 'uranus', m, 2 * rPx);
  uranusRinge(ctx, b, m, rPx, 'vorn');
}

/* ---------- Vorbeiflüge ---------- */

/**
 * Blick auf den Flug: rechts (quer) bzw. oben (hoch) die Flugrichtung, fast senkrecht auf die Bahnebene.
 * Die größte Annäherung liegt quer unter, hoch links neben dem Planeten.
 */
export function flugSicht(f: Flug, hoch: boolean, kipp = 20): Basis {
  const { jd } = naechsteNaehe(f);
  const nah = sondenOrt(f, jd);
  const v = normiert(minus(sondenOrt(f, f.jdVon + 0.1), sondenOrt(f, f.jdVon)));
  const tempo = normiert(minus(sondenOrt(f, jd + 0.01), sondenOrt(f, jd - 0.01)));
  let n = normiert(kreuz(nah, tempo));
  const probe = (d: Vec3): Basis => {
    const obenHin = hoch ? v : kreuz(d, v);
    return basis(d, obenHin);
  };
  const b0 = probe(n);
  // Seite der Ebene wählen, von der die Sonde unten (quer) bzw. links (hoch) vorbeizieht.
  const seite = hoch ? punkt(nah, b0.rechts) : punkt(nah, b0.oben);
  if (seite > 0) n = mal(n, -1);
  return probe(normiert(plus(mal(n, Math.cos(kipp * GRAD)), mal(v, Math.sin(kipp * GRAD)))));
}

const datum = (t: number): string => {
  const d = jdToDate(t);
  const [tag, monat] = [d.getUTCDate(), d.getUTCMonth()];
  return jeSprache(`${tag}. ${MONATE.de[monat]} ${d.getUTCFullYear()}`, `${tag} ${MONATE.en[monat]} ${d.getUTCFullYear()}`);
};
const uhrzeit = (t: number): string => {
  // Auf die Minute gerundet.
  const d = jdToDate(t + 0.5 / 1440);
  return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')} UTC`;
};

/** Zeitfenster um die größte Annäherung, in Tagen; in der Mitte der Einstellung läuft es langsamer. */
export function flugZeit(f: Flug, p: number, halbTage: number): number {
  const u = 2 * Math.min(1, Math.max(0, p)) - 1;
  return naechsteNaehe(f).jd + halbTage * (0.45 * u + 0.55 * u ** 3);
}

function flug(
  ctx: CanvasRenderingContext2D, f: Flug, b: Basis, m: Punkt, rPx: number, id: string, t: number, halb: number,
): { sonde: Punkt; nah: Punkt } {
  const masse = rPx / radius(id);
  const bei = (z: number) => projiziere(b, m, masse, sondenOrt(f, z));
  const { jd } = naechsteNaehe(f);
  const ganz = Array.from({ length: 241 }, (_, i) => bei(jd - halb * 1.6 + 3.2 * halb * i / 240));
  ctx.save();
  ctx.setLineDash([5, 9]);
  zug(ctx, ganz, 'rgba(255, 255, 255, 0.35)', 2);
  ctx.restore();
  zug(ctx, Array.from({ length: 121 }, (_, i) => bei(jd - halb * 1.6 + (t - jd + halb * 1.6) * i / 120)), gold, 3.5);
  const sonde = bei(t);
  punktMitName(ctx, sonde, 'rgba(255, 255, 255, 0.35)', 14);
  punktMitName(ctx, sonde, '#ffffff', 6);
  return { sonde, nah: bei(jd) };
}

/** Name der Sonde neben dem Lichtpunkt, im Bild gehalten. */
function sondenName(ctx: CanvasRenderingContext2D, p: Punkt): void {
  const rechts = hochformat() || p.x < window.innerWidth - 200;
  schrift(ctx, 'Voyager 2', p.x + (rechts ? 20 : -20), p.y + (hochformat() ? 0 : 30), { groesse: 28, lage: rechts ? 'left' : 'right' });
}

export const HALB_URANUS = 0.13;
export const HALB_NEPTUN = 0.14;

function zeichneVoyager(ctx: CanvasRenderingContext2D): void {
  const p = anteil();
  if (p === undefined) return;
  const hoch = hochformat();
  nachthimmel(ctx);
  const m = hoch ? { x: 318, y: 480 } : { x: 480, y: 228 };
  const rPx = hoch ? 50 : 42;
  const b = flugSicht(VOYAGER_URANUS, hoch);
  uranusMitRingen(ctx, b, m, rPx, false);
  const t = flugZeit(VOYAGER_URANUS, p, HALB_URANUS);
  const { sonde } = flug(ctx, VOYAGER_URANUS, b, m, rPx, 'uranus', t, HALB_URANUS);
  if (sonde.y > (hoch ? 215 : 90) && sonde.y < window.innerHeight - 70) sondenName(ctx, sonde);
  schrift(ctx, koerperName('uranus'), m.x, m.y + 2.1 * rPx + (hoch ? 34 : 24), { groesse: 30, farbe: BLAU, lage: 'center' });
  const nah = naechsteNaehe(VOYAGER_URANUS);
  if (t >= nah.jd) {
    schrift(ctx, jeSprache('am nächsten:', 'closest:'), hoch ? 345 : 790, hoch ? 700 : 150, { groesse: 24, farbe: gold, lage: 'center' });
    schrift(ctx, uhrzeit(nah.jd), hoch ? 345 : 790, hoch ? 733 : 183, { groesse: 30, farbe: gold, lage: 'center' });
  }
  hinweis(ctx, 'Sonde vergrößert · Ringe heller', 'probe enlarged · rings brighter', hoch ? 350 : 24, hoch ? 776 : 130, hoch ? 'center' : 'left');
}

function zeichneNeptun(ctx: CanvasRenderingContext2D): void {
  const p = anteil();
  if (p === undefined) return;
  const hoch = hochformat();
  nachthimmel(ctx);
  const m = hoch ? { x: 340, y: 480 } : { x: 480, y: 250 };
  const rPx = hoch ? 80 : 72;
  const b = flugSicht(VOYAGER_NEPTUN, hoch, 10);
  scheibe(ctx, 'neptun', m, 2 * rPx);
  const t = flugZeit(VOYAGER_NEPTUN, p, HALB_NEPTUN);
  const { sonde } = flug(ctx, VOYAGER_NEPTUN, b, m, rPx, 'neptune', t, HALB_NEPTUN);
  if (sonde.y > (hoch ? 215 : 90) && sonde.y < window.innerHeight - 70) sondenName(ctx, sonde);
  // Hoch unten rechts: Oben und links zieht die Sonde mit ihrem Namen vorbei.
  schrift(ctx, koerperName('neptune'), hoch ? m.x + 40 : m.x, hoch ? m.y + rPx + 34 : m.y - rPx - 30, { groesse: 30, farbe: '#8fc3ff', lage: 'center' });
  hinweis(ctx, 'Sonde vergrößert', 'probe enlarged', hoch ? 350 : 936, hoch ? 776 : 466, hoch ? 'center' : 'right');
  schrift(ctx, datum(naechsteNaehe(VOYAGER_NEPTUN).jd), hoch ? 350 : 140, hoch ? 735 : 130, { groesse: 26, farbe: gold, lage: 'center' });
}

/* ---------- Größe und Abstand ---------- */

/** Wie viel Mal so breit wie die Erde. */
export const breiteJeErde = (id: 'uranus' | 'neptune'): number => radius(id) / radius('earth');
/** Große Halbachse in Vielfachen Erde–Sonne. */
export const bahnradiusAe = (id: 'earth' | 'uranus' | 'neptune'): number => bodyIndex[id]!.orbit!.a;

function zeichneWeit(ctx: CanvasRenderingContext2D): void {
  const p = anteil();
  if (p === undefined) return;
  const hoch = hochformat();
  nachthimmel(ctx);
  const d = hoch ? 172 : 160;
  const y = hoch ? 355 : 192;
  const xs = hoch ? [62, 188, 377] : [190, 400, 660];
  const scheiben = [
    ['erdevoll', 'earth', d / breiteJeErde('uranus')], ['uranus', 'uranus', d], ['neptun', 'neptune', d * radius('neptune') / radius('uranus')],
  ] as const;
  scheiben.forEach(([name, id, breit], i) => {
    scheibe(ctx, name, { x: xs[i]!, y }, breit);
    schrift(ctx, koerperName(id), xs[i]!, y + d / 2 + 30, { groesse: 28, lage: 'center' });
    if (id !== 'earth' && p > 0.18) {
      schrift(ctx, jeSprache(`${zahl(breiteJeErde(id), 0)} × so breit`, `${zahl(breiteJeErde(id), 0)} × as wide`),
        xs[i]!, y + d / 2 + 64, { groesse: 24, farbe: gold, lage: 'center' });
    }
  });
  if (p <= 0.48) {
    hinweis(ctx, 'Größen maßstäblich', 'sizes to scale', hoch ? 270 : 480, hoch ? 776 : 466);
    return;
  }
  const u = weich(p, 0.5, 0.75);
  const von = hoch ? 50 : 140;
  const bis = hoch ? 450 : 820;
  const ly = hoch ? 645 : 398;
  const x = (ae: number): number => von + (bis - von) * ae / bahnradiusAe('neptune');
  linie(ctx, { x: von, y: ly }, { x: mische(von, bis, u), y: ly }, 'rgba(255, 255, 255, 0.6)', 3);
  punktMitName(ctx, { x: von, y: ly }, '#ffdf7a', 13);
  schrift(ctx, koerperName('sun'), von, ly - 34, { groesse: 22, lage: 'center' });
  for (const [id, farbe, r] of [['earth', '#5aa2ff', 5], ['uranus', BLAU, 10], ['neptune', '#6fb1ff', 10]] as const) {
    const ae = bahnradiusAe(id);
    if (u * bahnradiusAe('neptune') < ae - 0.01) continue;
    punktMitName(ctx, { x: x(ae), y: ly }, farbe, r);
    // Die Erde steht dicht an der Sonne: ihre Zahl nach unten, ohne Namen.
    schrift(ctx, `${Math.round(ae)} ×`, id === 'earth' ? x(ae) + 8 : x(ae), ly + 34, { groesse: 30, farbe: gold, lage: 'center' });
    if (id !== 'earth') schrift(ctx, koerperName(id), x(ae), ly - 34, { groesse: 22, farbe, lage: 'center' });
  }
  schrift(ctx, jeSprache('Abstand zur Sonne (Erde = 1)', 'Distance from the Sun (Earth = 1)'), hoch ? 262 : 480, ly + 68, { groesse: 23, lage: 'center' });
  hinweis(ctx, 'Körper auf der Linie vergrößert', 'bodies on the line enlarged', hoch ? 270 : 480, hoch ? 776 : 96);
}

/* ---------- Teaser: Uranus auf der Seite ---------- */

export const URANUSMONDE = ['miranda', 'ariel', 'umbriel', 'titania', 'oberon'] as const;

/** Blick in der Bahnebene (Ekliptik oben), 65° gegen die Achse: Uranus liegt, die Ringe sind offen. */
export function liegeSicht(): Basis {
  const w = drehachse('uranus');
  const lang = Math.atan2(w.y, w.x) + 65 * GRAD;
  return basis({ x: Math.cos(lang), y: Math.sin(lang), z: 0 }, { x: 0, y: 0, z: 1 });
}

/** Ringe, fünf Monde mit Bahnen (Abstände gestaucht) und die Ebene der Umlaufbahn. */
function liegend(ctx: CanvasRenderingContext2D, m: Punkt, rPx: number, p: number): void {
  const b = liegeSicht();
  const [e1, e2] = ebene(drehachse('uranus'));
  const radien = [2.6, 3.05, 3.5, 3.95, 4.4];
  const bahnen = radien.map((r) => kreis(e1, e2, r).map((v) => projiziere(b, m, rPx, v)));
  const monde = URANUSMONDE.map((id, i) => projiziere(b, m, rPx, mal(normiert(mondOrt(id, JD_RIESEN + 2.5 * p)), radien[i]!)));
  const mond = (i: number): void => { punktMitName(ctx, monde[i]!, '#e8e4da', 6); };
  ctx.save();
  ctx.setLineDash([10, 9]);
  linie(ctx, { x: 24, y: m.y }, { x: window.innerWidth - 24, y: m.y }, 'rgba(255, 255, 255, 0.35)', 2);
  ctx.restore();
  for (const z of bahnen) zug(ctx, z, 'rgba(255, 255, 255, 0.28)', 1.5, 'hinten');
  monde.forEach((q, i) => { if (q.tiefe < 0) mond(i); });
  uranusMitRingen(ctx, b, m, rPx, false);
  achse(ctx, b, m, rPx, 'uranus', 2.3);
  const ende = projiziere(b, m, rPx, mal(drehachse('uranus'), 2.3));
  schrift(ctx, jeSprache('Achse', 'axis'), ende.x + (ende.x < m.x ? -8 : 8), ende.y + (ende.y < m.y ? -18 : 22), { groesse: 24, farbe: gold, lage: ende.x < m.x ? 'right' : 'left' });
  for (const z of bahnen) zug(ctx, z, 'rgba(255, 255, 255, 0.45)', 1.5, 'vorn');
  monde.forEach((q, i) => { if (q.tiefe >= 0) mond(i); });
}

function zeichneKurz(ctx: CanvasRenderingContext2D): void {
  const p = anteil();
  if (p === undefined) return;
  const hoch = hochformat();
  nachthimmel(ctx);
  const m = hoch ? { x: 262, y: 478 } : { x: 480, y: 290 };
  const rPx = hoch ? 47 : 40;
  liegend(ctx, m, rPx, p);
  const zeilen = [
    [jeSprache('Achse liegt fast in der Bahn', 'axis lies almost in the orbit'), gold, 0.1],
    [jeSprache('Ringe und Monde stehen aufrecht', 'rings and moons stand upright'), '#ffffff', 0.45],
  ] as const;
  zeilen.forEach(([text, farbe, ab], i) => {
    if (p > ab) schrift(ctx, text, hoch ? 262 : 24, hoch ? 718 + 32 * i : 130 + 34 * i, { groesse: 24, farbe, lage: hoch ? 'center' : 'left' });
  });
  schrift(ctx, jeSprache('Bahnebene', 'orbit plane'), 24, m.y - 16, { groesse: 20, farbe: '#9aa3b5' });
  hinweis(ctx, 'Abstände der Monde nicht maßstäblich', 'moon distances not to scale', hoch ? 262 : 936, hoch ? 782 : 466, hoch ? 'center' : 'right');
}

function zeichneMehr(ctx: CanvasRenderingContext2D): void {
  const p = anteil();
  if (p === undefined) return;
  const hoch = hochformat();
  nachthimmel(ctx);
  const u = hoch ? { x: 270, y: 385 } : { x: 290, y: 290 };
  const n = hoch ? { x: 270, y: 640 } : { x: 680, y: 290 };
  const rPx = hoch ? 70 : 80;
  uranusMitRingen(ctx, liegeSicht(), u, rPx, false);
  scheibe(ctx, 'neptun', n, mische(2 * rPx, 2.1 * rPx, p) * radius('neptune') / radius('uranus'));
  schrift(ctx, koerperName('uranus'), u.x + 100, u.y, { groesse: 32, farbe: BLAU });
  schrift(ctx, koerperName('neptune'), n.x + 100, n.y, { groesse: 32, farbe: '#8fc3ff' });
}

export const VOYAGER_EINBLENDUNGEN: Record<string, (ctx: CanvasRenderingContext2D) => void> = {
  riesenvoyager: zeichneVoyager,
  riesenneptun: zeichneNeptun,
  riesenweit: zeichneWeit,
  riesenkurz: zeichneKurz,
  riesenmehr: zeichneMehr,
};

/** Größte Annäherung in km und Tag (für die Prüfung). */
export const naehe = (f: Flug): { utc: string; km: number } => {
  const n = naechsteNaehe(f);
  return { utc: jdToDate(n.jd).toISOString(), km: laenge(sondenOrt(f, n.jd)) };
};
export const JD_VOYAGER = dateToJd(new Date('1986-01-24T17:59Z'));
