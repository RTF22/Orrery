/**
 * Kapitel „Wintermond“ (Hoch- und Querformat): die wahren Bahnen von Sonne und Vollmond über dem
 * Südhorizont (Kassel bzw. New York, aus der Simulation) und ein Schema mit der geneigten Erdachse.
 */
import { bodyIndex } from '../../src/data/index';
import { richtungAmOrt } from '../../src/sim/beobachter';
import { erdAchsenEkliptik } from '../../src/sim/erde';
import { positionAt } from '../../src/sim/orbit';
import { dateToJd } from '../../src/sim/time';
import { normiert, punkt } from '../../src/sim/vektor';
import { JD_VOLLMOND_JANUAR } from './drehbuch-mond';
import { scheibe } from './einblendungen-groesse';
import { GOLD, GRAD, jeSprache, linie, punktMitName, ring, schrift, type Punkt } from './einblendungen-helfer';
import { AUFGANG } from './einblendungen-mond';
import { anteil, hinweis, hochformat, mische, weich, zufall } from './einblendungen-mond-helfer';

const gold = `rgb(${GOLD})`;
const sonnenfarbe = '#ffb347';
type Sprache = 'de' | 'en';
const sprache = (): Sprache => (jeSprache('de', 'en') === 'en' ? 'en' : 'de');

export interface Bahnpunkt { jd: number; azimutDeg: number; hoeheDeg: number }
export interface Tagbogen { punkte: Bahnpunkt[]; gipfel: Bahnpunkt }

/** Die vier Bögen: Vollmond im Januar und Juni, Sonne am selben Januartag und zur Sommersonnenwende. */
export const BOEGEN = {
  wintermond: { id: 'moon', um: '2027-01-23T00:00' },
  sommermond: { id: 'moon', um: '2027-06-19T00:00' },
  wintersonne: { id: 'sun', um: '2027-01-22T12:00' },
  sommersonne: { id: 'sun', um: '2027-06-21T12:00' },
} as const;

const gemerkt = new Map<string, Tagbogen>();

/** Weg über den Himmel vom Auf- bis zum Untergang, rund um die Zeit `um` (Ortsmitternacht bzw. Ortsmittag). */
export function tagbogen(name: keyof typeof BOEGEN, wo: Sprache): Tagbogen {
  const schluessel = `${name}-${wo}`;
  let bogen = gemerkt.get(schluessel);
  if (!bogen) {
    const { id, um } = BOEGEN[name];
    const { ort } = AUFGANG[wo];
    const mitte = dateToJd(new Date(`${um}Z`)) - ort.laengeDeg / 360;
    const alle: Bahnpunkt[] = [];
    for (let jd = mitte - 0.5; jd <= mitte + 0.5; jd += 1 / 288) alle.push({ jd, ...richtungAmOrt(bodyIndex, ort, jd, id) });
    const punkte = alle.filter((p) => p.hoeheDeg >= 0);
    const gipfel = punkte.reduce((a, b) => (b.hoeheDeg > a.hoeheDeg ? b : a));
    bogen = { punkte, gipfel };
    gemerkt.set(schluessel, bogen);
  }
  return bogen;
}

interface Bild { horizont: number; k: number; ort: (azimutDeg: number, hoeheDeg: number) => Punkt }

/** Azimut 45° bis 315° über die Bildbreite, Süden in der Mitte; die Höhe ist gestreckt. */
function bild(): Bild {
  const hoch = hochformat();
  const horizont = hoch ? 652 : 390;
  const k = hoch ? 5.2 : 3.5;
  const b = window.innerWidth;
  return { horizont, k, ort: (az, alt) => ({ x: (az - 45) / 270 * b, y: horizont - alt * k }) };
}

function himmel(ctx: CanvasRenderingContext2D, b: Bild, tag: boolean): void {
  const { innerWidth: w, innerHeight: h } = window;
  const g = ctx.createLinearGradient(0, 0, 0, b.horizont);
  g.addColorStop(0, tag ? '#10315f' : '#050a1c');
  g.addColorStop(1, tag ? '#5e8cc4' : '#24325e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  if (!tag) {
    for (let i = 0; i < 90; i++) {
      punktMitName(ctx, { x: zufall(i) * w, y: zufall(i + 200) * b.horizont }, 'rgba(255, 255, 255, 0.5)', 0.5 + zufall(i + 400) ** 3);
    }
  }
  ctx.fillStyle = '#0a0d14';
  ctx.fillRect(0, b.horizont, w, h - b.horizont);
  for (const [az, de, en] of [[90, 'Ost', 'East'], [180, 'Süden', 'South'], [270, 'West', 'West']] as const) {
    const x = b.ort(az, 0).x;
    linie(ctx, { x, y: b.horizont }, { x, y: b.horizont + 12 }, '#ffffff', 3);
    schrift(ctx, jeSprache(de, en), x, b.horizont + 32, { groesse: 28, lage: 'center' });
  }
  // Ort und Hinweis: hoch untereinander, quer links und rechts, damit sie über den unteren 12 % bleiben.
  const hoch = hochformat();
  schrift(ctx, AUFGANG[sprache()].name, hoch ? w / 2 : 24, b.horizont + (hoch ? 74 : 62),
    { groesse: 26, farbe: '#c9d2e6', lage: hoch ? 'center' : 'left' });
  hinweis(ctx, 'Höhen gestreckt gezeichnet', 'heights stretched', hoch ? w / 2 : w - 24, b.horizont + (hoch ? 108 : 62),
    hoch ? 'center' : 'right');
}

/** Gestrichelter oder voller Bogen bis zum Anteil `bis` seiner Punkte; gibt das Ende zurück. */
function weg(ctx: CanvasRenderingContext2D, b: Bild, t: Tagbogen, farbe: string, bis = 1, gestrichelt = false): Punkt {
  const n = Math.max(1, Math.round((t.punkte.length - 1) * bis));
  ctx.save();
  ctx.strokeStyle = farbe;
  ctx.lineWidth = 4;
  if (gestrichelt) ctx.setLineDash([9, 9]);
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const p = b.ort(t.punkte[i]!.azimutDeg, t.punkte[i]!.hoeheDeg);
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();
  ctx.restore();
  return b.ort(t.punkte[n]!.azimutDeg, t.punkte[n]!.hoeheDeg);
}

function sonne(ctx: CanvasRenderingContext2D, p: Punkt, r = 26): void {
  const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 2.4 * r);
  g.addColorStop(0, 'rgba(255, 220, 130, 0.9)');
  g.addColorStop(1, 'rgba(255, 200, 90, 0)');
  punktMitName(ctx, p, g as unknown as string, 2.4 * r);
  punktMitName(ctx, p, '#ffd35a', r);
}

/** Anteil des Bogens, an dem er am höchsten steht. */
const bisGipfel = (t: Tagbogen): number => t.punkte.indexOf(t.gipfel) / (t.punkte.length - 1);

function zeichneFrage(ctx: CanvasRenderingContext2D): void {
  const p = anteil();
  if (p === undefined) return;
  const b = bild();
  const t = tagbogen('wintermond', sprache());
  himmel(ctx, b, false);
  weg(ctx, b, t, 'rgba(255, 255, 255, 0.3)', 1, true);
  const mond = weg(ctx, b, t, gold, mische(0.12, bisGipfel(t), weich(p, 0, 0.75)));
  scheibe(ctx, 'mond', mond, 64);
  schrift(ctx, jeSprache('Vollmond im Januar', 'January full Moon'), window.innerWidth / 2, hochformat() ? 250 : 92,
    { groesse: 32, farbe: gold, lage: 'center' });
}

function zeichneSonne(ctx: CanvasRenderingContext2D): void {
  const p = anteil();
  if (p === undefined) return;
  const b = bild();
  const t = tagbogen('wintersonne', sprache());
  himmel(ctx, b, true);
  weg(ctx, b, t, 'rgba(255, 255, 255, 0.45)', 1, true);
  const ort = weg(ctx, b, t, sonnenfarbe, mische(0.1, bisGipfel(t), weich(p, 0, 0.6)));
  sonne(ctx, ort);
  if (p > 0.55) {
    schrift(ctx, jeSprache('Januar, mittags:', 'January, noon:'), window.innerWidth / 2, ort.y - 118, { groesse: 30, lage: 'center' });
    schrift(ctx, jeSprache(`nur ${Math.round(t.gipfel.hoeheDeg)}° hoch`, `only ${Math.round(t.gipfel.hoeheDeg)}° high`),
      window.innerWidth / 2, ort.y - 76, { groesse: 40, farbe: '#ffe1a0', lage: 'center' });
  }
}

/** Neigung der Erdachse weg von der Sonne in Grad (Januar: positiv). */
export function neigungVonDerSonne(jd = JD_VOLLMOND_JANUAR): number {
  const e = positionAt('earth', bodyIndex, jd);
  return -Math.asin(punkt(erdAchsenEkliptik(jd).nordpol, normiert({ x: -e.x, y: -e.y, z: -e.z }))) / GRAD;
}

/**
 * Höhe von Sonne (mittags) bzw. Gegenpunkt der Sonne (nachts) im Schema: Winkel zwischen Zenit des Orts und
 * der Waagrechten, in der Sonne und Mond stehen.
 */
export function schemaHoehe(breiteDeg: number, neigungDeg: number, nachts: boolean): number {
  return 90 - breiteDeg + (nachts ? neigungDeg : -neigungDeg);
}

/** Erde von der Seite: Sonne links, Vollmond rechts, die Nordhälfte der Achse neigt sich zum Mond. */
function schema(ctx: CanvasRenderingContext2D, p: number): void {
  const hoch = hochformat();
  const { innerWidth: w, innerHeight: h } = window;
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i++) {
    punktMitName(ctx, { x: zufall(i) * w, y: zufall(i + 200) * h }, 'rgba(255, 255, 255, 0.4)', 0.5 + zufall(i + 400) ** 3);
  }
  const m = hoch ? { x: 250, y: 470 } : { x: 480, y: 300 };
  const r = hoch ? 100 : 110;
  const sx = hoch ? -30 : 110;
  sonne(ctx, { x: sx, y: m.y }, hoch ? 66 : 62);
  const mond = { x: hoch ? 448 : 800, y: m.y };
  scheibe(ctx, 'mond', mond, hoch ? 62 : 80);
  // Erde: Tagseite links hell, Nachtseite rechts dunkel.
  punktMitName(ctx, m, '#3d7fd6', r);
  ctx.save();
  ctx.fillStyle = 'rgba(0, 5, 20, 0.62)';
  ctx.beginPath();
  ctx.arc(m.x, m.y, r, -Math.PI / 2, Math.PI / 2);
  ctx.fill();
  ctx.restore();

  const n = neigungVonDerSonne() * GRAD;
  const achse = { x: Math.sin(n), y: -Math.cos(n) };
  const zurSonne = { x: -Math.cos(n), y: -Math.sin(n) };
  linie(ctx, { x: m.x - achse.x * (r + 40), y: m.y - achse.y * (r + 40) }, { x: m.x + achse.x * (r + 40), y: m.y + achse.y * (r + 40) }, '#ffffff', 3);
  linie(ctx, { x: m.x - zurSonne.x * r, y: m.y - zurSonne.y * r }, { x: m.x + zurSonne.x * r, y: m.y + zurSonne.y * r }, 'rgba(255, 255, 255, 0.35)', 2);
  schrift(ctx, 'N', m.x + achse.x * (r + 62), m.y + achse.y * (r + 62), { groesse: 30, lage: 'center' });

  const phi = AUFGANG[sprache()].ort.breiteDeg * GRAD;
  const ort = (nachts: boolean): Punkt => {
    const s = nachts ? -1 : 1;
    return {
      x: m.x + r * (s * Math.cos(phi) * zurSonne.x + Math.sin(phi) * achse.x),
      y: m.y + r * (s * Math.cos(phi) * zurSonne.y + Math.sin(phi) * achse.y),
    };
  };
  const blick = (nachts: boolean, farbe: string): void => {
    const o = ort(nachts);
    const u = { x: (o.x - m.x) / r, y: (o.y - m.y) / r };
    // Horizont am Ort und Blick zur Sonne bzw. zum Mond.
    linie(ctx, { x: o.x - 55 * u.y, y: o.y + 55 * u.x }, { x: o.x + 55 * u.y, y: o.y - 55 * u.x }, '#ffffff', 3);
    linie(ctx, o, { x: o.x + (nachts ? 105 : -105), y: o.y }, farbe, 5);
    punktMitName(ctx, o, farbe, 9);
  };
  blick(false, sonnenfarbe);
  if (p > 0.22) blick(true, gold);

  const yText = hoch ? 236 : 120;
  const xs = hoch ? [110, 380] : [260, 700];
  schrift(ctx, jeSprache('mittags:', 'at noon:'), xs[0]!, yText, { groesse: 30, lage: 'center' });
  schrift(ctx, jeSprache('Sonne tief', 'Sun low'), xs[0]!, yText + 38, { groesse: 34, farbe: sonnenfarbe, lage: 'center' });
  if (p > 0.22) {
    schrift(ctx, jeSprache('nachts:', 'at night:'), xs[1]!, yText, { groesse: 30, lage: 'center' });
    schrift(ctx, jeSprache('Mond hoch', 'Moon high'), xs[1]!, yText + 38, { groesse: 34, farbe: gold, lage: 'center' });
  }
  schrift(ctx, jeSprache('Erdachse geneigt', 'tilted axis'), m.x, m.y + r + (hoch ? 86 : 58), { groesse: 28, lage: 'center' });
  hinweis(ctx, 'Januar, nicht maßstäblich', 'January, not to scale', w / 2, hoch ? 750 : 505);
}

/** Erst das Schema mit der Achse, dann der Vergleich: Wintermond nachts, Sommersonne mittags. */
function zeichneGegenueber(ctx: CanvasRenderingContext2D): void {
  const p = anteil();
  if (p === undefined) return;
  if (p < 0.55) {
    schema(ctx, p);
    return;
  }
  const b = bild();
  const wo = sprache();
  const s = tagbogen('sommersonne', wo);
  const m = tagbogen('wintermond', wo);
  himmel(ctx, b, false);
  weg(ctx, b, s, sonnenfarbe, 1, true);
  weg(ctx, b, m, gold);
  // Beide Körper auf ihrer Bahn, etwas versetzt, damit keiner den anderen verdeckt.
  const auf = (t: Tagbogen, azimut: number): Punkt => {
    const q = t.punkte.find((x) => x.azimutDeg >= azimut)!;
    return b.ort(q.azimutDeg, q.hoeheDeg);
  };
  const sp = auf(s, 158);
  const mp = auf(m, 205);
  const oben = b.ort(s.gipfel.azimutDeg, s.gipfel.hoeheDeg).y;
  sonne(ctx, sp, 22);
  scheibe(ctx, 'mond', mp, 58);
  // Im Querformat nicht höher als 90: Die Sommersonne steht in New York so hoch, dass der Text sonst am Titel klebt.
  schrift(ctx, jeSprache('Sommersonne, mittags', 'summer Sun at noon'), window.innerWidth / 2, Math.max(oben - 62, hochformat() ? 0 : 90),
    { groesse: 30, farbe: sonnenfarbe, lage: 'center' });
  // Im Hochformat zwei Zeilen: In einer läge der Text auf der Mondbahn.
  const zeilen = hochformat()
    ? [jeSprache('Wintervollmond,', 'winter full Moon'), jeSprache('nachts', 'at night')]
    : [jeSprache('Wintervollmond, nachts', 'winter full Moon at night')];
  zeilen.forEach((zeile, i) => {
    schrift(ctx, zeile, window.innerWidth / 2, mp.y + 92 + i * 38, { groesse: 30, farbe: gold, lage: 'center' });
  });
}

/** Januar- und Junivollmond übereinander, mit den gesprochenen (gerundeten) Höhen. */
function zeichneHoehe(ctx: CanvasRenderingContext2D): void {
  const p = anteil();
  if (p === undefined) return;
  const b = bild();
  const wo = sprache();
  const w = tagbogen('wintermond', wo);
  const s = tagbogen('sommermond', wo);
  himmel(ctx, b, false);
  const mitte = window.innerWidth / 2;
  const stab = (t: Tagbogen, x: number, farbe: string): Punkt => {
    const oben = { x, y: b.horizont - t.gipfel.hoeheDeg * b.k };
    linie(ctx, { x, y: b.horizont }, oben, farbe, 4);
    return oben;
  };
  weg(ctx, b, w, gold);
  const wp = b.ort(w.gipfel.azimutDeg, w.gipfel.hoeheDeg);
  scheibe(ctx, 'mond', wp, 58);
  stab(w, mitte, gold);
  scheibe(ctx, 'mond', wp, 58);
  schrift(ctx, jeSprache('Januar: rund 60°', 'January: about 65°'), mitte, wp.y - 56, { groesse: 36, farbe: gold, lage: 'center' });
  if (p > 0.52) {
    weg(ctx, b, s, '#8fd6ff');
    const sp = b.ort(s.gipfel.azimutDeg, s.gipfel.hoeheDeg);
    scheibe(ctx, 'mond', sp, 48);
    ring(ctx, sp, 30, '#8fd6ff', 3);
    schrift(ctx, jeSprache('Juni: etwa 10°', 'June: about 20°'), mitte, sp.y - 48, { groesse: 36, farbe: '#8fd6ff', lage: 'center' });
  }
}

export const WINTER_EINBLENDUNGEN = {
  winterfrage: zeichneFrage,
  wintersonne: zeichneSonne,
  wintergegenueber: zeichneGegenueber,
  winterhoehe: zeichneHoehe,
} satisfies Record<string, (ctx: CanvasRenderingContext2D) => void>;
