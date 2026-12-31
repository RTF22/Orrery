/**
 * Kapitel „Mond und Jupiter“ (Hoch- und Querformat): der Himmel am Abend des 23.01.2027 mit wahrem
 * Winkelabstand (Kassel 23:10 MEZ, New York 20:00 EST), die Entfernungen im Maßstab, die Jupitermonde im
 * Fernglas und der Weg des Monds in drei Nächten. Alle Lagen aus der Simulation; die Jupitermonde stimmen
 * zu diesen Zeiten auf wenige Bogensekunden mit JPL Horizons überein.
 */
import { bodyIndex } from '../../src/data/index';
import { richtungAmOrt } from '../../src/sim/beobachter';
import { positionAt } from '../../src/sim/orbit';
import { dateToJd } from '../../src/sim/time';
import { laenge, minus } from '../../src/sim/vektor';
import { JD_JUPITER } from './drehbuch-mond';
import { nachthimmel, scheibe } from './einblendungen-groesse';
import { GOLD, GRAD, jeSprache, koerperName, linie, punktMitName, ring, schrift, type Punkt } from './einblendungen-helfer';
import { AUFGANG } from './einblendungen-mond';
import { anteil, hinweis, hochformat, mische, mondAbstandKm, mondVonErde, radiusKm, weich } from './einblendungen-mond-helfer';

const gold = `rgb(${GOLD})`;
type Sprache = 'de' | 'en';
const sprache = (): Sprache => (jeSprache('de', 'en') === 'en' ? 'en' : 'de');

/** Beobachtungszeit je Sprache: 23.01., 23:10 Uhr MEZ bzw. 20:00 EST. */
export const ABEND = {
  de: dateToJd(new Date('2027-01-23T22:10Z')),
  en: dateToJd(new Date('2027-01-24T01:00Z')),
} as const;

export interface AmAbend {
  /** Lage des Jupiters gegen den Mond in Grad: rechts und oben, Horizont waagerecht. */
  rechts: number; oben: number; abstandDeg: number; hoeheDeg: number; azimutDeg: number; mondDeg: number;
}

/** Versatz zweier Richtungen am Ort in Grad (kleine Winkel). */
function versatz(wo: Sprache, von: string, zu: string): { rechts: number; oben: number } {
  const a = richtungAmOrt(bodyIndex, AUFGANG[wo].ort, ABEND[wo], von);
  const b = richtungAmOrt(bodyIndex, AUFGANG[wo].ort, ABEND[wo], zu);
  return { rechts: (b.azimutDeg - a.azimutDeg) * Math.cos(a.hoeheDeg * GRAD), oben: b.hoeheDeg - a.hoeheDeg };
}

export function mondUndJupiter(wo: Sprache): AmAbend {
  const v = versatz(wo, 'moon', 'jupiter');
  const m = richtungAmOrt(bodyIndex, AUFGANG[wo].ort, ABEND[wo], 'moon');
  return {
    ...v, abstandDeg: Math.hypot(v.rechts, v.oben), hoeheDeg: m.hoeheDeg, azimutDeg: m.azimutDeg,
    mondDeg: 2 * Math.asin(radiusKm('moon') / mondAbstandKm(ABEND[wo])) / GRAD,
  };
}

export const MONDE = ['io', 'europa', 'ganymede', 'callisto'] as const;

/** Lage der vier großen Monde gegen Jupiter in Bogensekunden, wie am Ort gesehen. */
export function jupitermonde(wo: Sprache): { id: string; rechts: number; oben: number }[] {
  return MONDE.map((id) => {
    const v = versatz(wo, 'jupiter', id);
    return { id, rechts: v.rechts * 3600, oben: v.oben * 3600 };
  });
}

/** Jupiter wie mit bloßem Auge: heller Punkt. */
function glanz(ctx: CanvasRenderingContext2D, p: Punkt, r = 9): void {
  const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 4 * r);
  g.addColorStop(0, 'rgba(255, 250, 235, 0.95)');
  g.addColorStop(1, 'rgba(255, 240, 210, 0)');
  punktMitName(ctx, p, g as unknown as string, 4 * r);
  punktMitName(ctx, p, '#fff8e6', r);
}

/** Mond und Jupiter im wahren Winkelmaßstab (`ppg` Pixel je Grad), um die Bildmitte. */
function paarAmHimmel(ctx: CanvasRenderingContext2D, ppg: number): { mond: Punkt; jupiter: Punkt } {
  const a = mondUndJupiter(sprache());
  const m = hochformat() ? { x: 250, y: 470 } : { x: 480, y: 300 };
  const mond = { x: m.x - a.rechts * ppg / 2, y: m.y + a.oben * ppg / 2 };
  const jupiter = { x: m.x + a.rechts * ppg / 2, y: m.y - a.oben * ppg / 2 };
  nachthimmel(ctx);
  const hof = ctx.createRadialGradient(mond.x, mond.y, 0, mond.x, mond.y, 1.6 * a.mondDeg * ppg);
  hof.addColorStop(0, 'rgba(200, 215, 255, 0.4)');
  hof.addColorStop(1, 'rgba(200, 215, 255, 0)');
  punktMitName(ctx, mond, hof as unknown as string, 1.6 * a.mondDeg * ppg);
  scheibe(ctx, 'mond', mond, a.mondDeg * ppg);
  return { mond, jupiter };
}

/** Pixel je Grad: Im Hochformat füllt der weitere Abstand in New York noch das Bild. */
const gradmass = (): number => (hochformat() ? 130 : 100);

const zeitZeile = (): string => jeSprache(`${AUFGANG.de.name}, 23. Januar, 23:10 Uhr`, `${AUFGANG.en.name}, 23 January, 8 pm`);

function zeichneFrage(ctx: CanvasRenderingContext2D): void {
  const p = anteil();
  if (p === undefined) return;
  const { mond, jupiter } = paarAmHimmel(ctx, gradmass() * mische(0.92, 1, p));
  glanz(ctx, jupiter);
  ring(ctx, jupiter, 34 + 4 * Math.sin(14 * p), gold, 4);
  schrift(ctx, '?', jupiter.x + 62, jupiter.y, { groesse: 80, farbe: gold, lage: 'center' });
  schrift(ctx, koerperName('moon'), mond.x, mond.y + 66, { groesse: 30, lage: 'center' });
  // Quer oben links: Unten steht in New York der Mond.
  if (hochformat()) schrift(ctx, zeitZeile(), window.innerWidth / 2, 730, { groesse: 28, lage: 'center' });
  else schrift(ctx, zeitZeile(), 24, 120, { groesse: 26 });
}

/** Aus dem Punkt wird die Kugel; daneben die Erde im selben Maßstab. */
function zeichneJupiter(ctx: CanvasRenderingContext2D): void {
  const p = anteil();
  if (p === undefined) return;
  const u = weich(p, 0.14, 0.5);
  const { mond, jupiter } = paarAmHimmel(ctx, gradmass());
  if (u > 0) {
    ctx.save();
    ctx.globalAlpha = u;
    nachthimmel(ctx);
    ctx.restore();
  }
  const hoch = hochformat();
  const ziel = hoch ? { x: 250, y: 440 } : { x: 440, y: 270 };
  const d = hoch ? 340 : 320;
  if (u <= 0) {
    glanz(ctx, jupiter);
    schrift(ctx, koerperName('jupiter'), jupiter.x, jupiter.y - 58, { groesse: 36, farbe: gold, lage: 'center' });
    schrift(ctx, koerperName('moon'), mond.x, mond.y + 66, { groesse: 30, lage: 'center' });
    return;
  }
  const ort = { x: mische(jupiter.x, ziel.x, u), y: mische(jupiter.y, ziel.y, u) };
  scheibe(ctx, 'jupiter', ort, mische(16, d, u));
  if (u >= 1) {
    const erde = d * radiusKm('earth') / radiusKm('jupiter');
    const e = hoch ? { x: 250, y: 668 } : { x: 750, y: 270 };
    scheibe(ctx, 'erdevoll', e, erde);
    schrift(ctx, jeSprache('Erde, gleicher Maßstab', 'Earth, same scale'), e.x, e.y + 40, { groesse: 28, lage: 'center' });
    schrift(ctx, jeSprache('größter Planet', 'biggest planet'), ziel.x, hoch ? 232 : 462, { groesse: 36, farbe: gold, lage: 'center' });
  }
}

export interface Entfernungen { mondKm: number; jupiterKm: number }

export function entfernungen(jd = JD_JUPITER): Entfernungen {
  return {
    mondKm: mondAbstandKm(jd),
    jupiterKm: laenge(minus(positionAt('jupiter', bodyIndex, jd), positionAt('earth', bodyIndex, jd))),
  };
}

/** Erde und Mond, dann wird herausgezoomt, bis Jupiter ins Bild kommt: alle Abstände maßstäblich. */
function zeichneWeit(ctx: CanvasRenderingContext2D): void {
  const p = anteil();
  if (p === undefined) return;
  const { mondKm, jupiterKm } = entfernungen();
  const faktor = jupiterKm / mondKm;
  const hoch = hochformat();
  // Hochformat: senkrecht; quer: waagerecht von links nach rechts.
  const start = hoch ? { x: 150, y: 710 } : { x: 110, y: 290 };
  const lang = hoch ? 430 : 740;
  const zurueck = faktor ** weich(p, 0.2, 0.75);
  const mondPx = (hoch ? 300 : 420) / zurueck;
  const jupiterPx = mondPx * faktor;
  const bei = (px: number): Punkt => (hoch ? { x: start.x, y: start.y - px } : { x: start.x + px, y: start.y });
  nachthimmel(ctx);
  linie(ctx, start, bei(Math.min(jupiterPx, lang + 400)), 'rgba(255, 255, 255, 0.45)', 2);
  punktMitName(ctx, start, '#5aa2ff', 9);
  schrift(ctx, koerperName('earth'), start.x - (hoch ? 26 : 0), start.y + (hoch ? 0 : 34), { groesse: 30, lage: hoch ? 'right' : 'center' });
  const mond = bei(mondPx);
  if (mondPx > 20) {
    punktMitName(ctx, mond, '#d9d6cc', 6);
    schrift(ctx, koerperName('moon'), mond.x + (hoch ? 24 : 0), mond.y - (hoch ? 0 : 34), { groesse: 30, lage: hoch ? 'left' : 'center' });
  } else {
    schrift(ctx, jeSprache('← Mond ganz nah an der Erde', '← Moon right next to Earth'),
      start.x + (hoch ? 22 : -40), start.y - (hoch ? 30 : 40), { groesse: 23 });
  }
  if (jupiterPx <= lang + 1) {
    const j = bei(jupiterPx);
    scheibe(ctx, 'jupiter', j, 44);
    schrift(ctx, koerperName('jupiter'), j.x + (hoch ? 36 : 0), j.y - (hoch ? 0 : 44), { groesse: 32, lage: hoch ? 'left' : 'center' });
  } else {
    const rand = hoch ? { x: start.x + 24, y: 250 } : { x: 936, y: start.y - 34 };
    schrift(ctx, hoch ? 'Jupiter ↑' : 'Jupiter →', rand.x, rand.y, { groesse: 32, lage: hoch ? 'left' : 'right' });
  }
  const t = hoch ? { x: 190, y: 480 } : { x: 480, y: 120 };
  const lage: CanvasTextAlign = hoch ? 'left' : 'center';
  if (p > 0.75) {
    schrift(ctx, jeSprache('1800-mal', '1,800 times'), t.x, t.y, { groesse: 56, farbe: gold, lage });
    schrift(ctx, jeSprache('so weit weg', 'farther away'), t.x, t.y + 52, { groesse: 36, farbe: gold, lage });
  } else if (p < 0.3) {
    const zeilen = [jeSprache('Nah? Nur', 'Close? Only'), jeSprache('am Himmel!', 'in the sky!')];
    zeilen.forEach((z, i) => schrift(ctx, z, hoch ? 200 : 480, (hoch ? 560 : 110) + 48 * i, { groesse: 40, lage }));
  }
  hinweis(ctx, 'Abstände maßstäblich, Körper vergrößert', 'distances to scale, bodies enlarged',
    window.innerWidth / 2, hoch ? 765 : 462);
}

/** Rundes Blickfeld: Jupiter mit seinen vier großen Monden, Lagen wie am Ort gesehen. */
function zeichneMonde(ctx: CanvasRenderingContext2D): void {
  const p = anteil();
  if (p === undefined) return;
  const wo = sprache();
  const hoch = hochformat();
  const m = hoch ? { x: 250, y: 470 } : { x: 370, y: 285 };
  const r = hoch ? 215 : 180;
  const monde = jupitermonde(wo);
  const weit = Math.max(...monde.map((x) => Math.hypot(x.rechts, x.oben)));
  const pps = 0.8 * r / weit;
  nachthimmel(ctx);
  ctx.save();
  ctx.beginPath();
  ctx.arc(m.x, m.y, r, 0, 2 * Math.PI);
  ctx.fillStyle = '#050a18';
  ctx.fill();
  ctx.restore();
  ring(ctx, m, r, '#8a94a8', 8);
  const jupiterSek = Math.asin(radiusKm('jupiter') / entfernungen(ABEND[wo]).jupiterKm) / GRAD * 3600;
  scheibe(ctx, 'jupiter', m, Math.max(16, 2 * jupiterSek * pps));
  schrift(ctx, koerperName('jupiter'), m.x + 24, m.y + 20, { groesse: 28 });
  if (p > 0.2) {
    const orte = monde.map((x) => ({ id: x.id, x: m.x + x.rechts * pps, y: m.y - x.oben * pps }));
    for (const o of orte) punktMitName(ctx, o, '#ffffff', 5.5);
    // Stehen Io und Europa dicht beisammen, bekommen beide einen gemeinsamen Namen.
    const [io, europa] = [orte[0]!, orte[1]!];
    const dicht = Math.hypot(io.x - europa.x, io.y - europa.y) < 40;
    for (const o of orte) {
      if (dicht && o.id === 'europa') continue;
      const name = dicht && o.id === 'io'
        ? `${koerperName('io')} ${jeSprache('und', 'and')} ${koerperName('europa')}` : koerperName(o.id);
      const links = o.x < m.x;
      schrift(ctx, name, o.x + (links ? 16 : -16), o.y + (links ? 24 : -24), { groesse: 26, lage: links ? 'left' : 'right' });
    }
  }
  const t = hoch ? { x: m.x, y: 718 } : { x: 740, y: 270 };
  schrift(ctx, jeSprache('Blick durchs Fernglas', 'through binoculars'), t.x, t.y, { groesse: 30, lage: 'center' });
  hinweis(ctx, 'Monde heller gezeichnet', 'moons drawn brighter', t.x, t.y + 34);
}

/** Ekliptikale Länge und Breite eines Körpers von der Erde aus, in Grad. */
export function amEkliptikhimmel(id: 'moon' | 'jupiter', jd: number): { laengeDeg: number; breiteDeg: number } {
  const v = id === 'moon' ? mondVonErde(jd) : minus(positionAt('jupiter', bodyIndex, jd), positionAt('earth', bodyIndex, jd));
  return { laengeDeg: Math.atan2(v.y, v.x) / GRAD, breiteDeg: Math.atan2(v.z, Math.hypot(v.x, v.y)) / GRAD };
}

/** Drei Nächte: Der Mond rückt jeden Tag nach Osten (im Bild nach links), Jupiter bleibt fast stehen. */
function zeichneTaeglich(ctx: CanvasRenderingContext2D): void {
  const p = anteil();
  if (p === undefined) return;
  const hoch = hochformat();
  const jd0 = ABEND[sprache()];
  const orte = [0, 1, 2].map((n) => amEkliptikhimmel('moon', jd0 + n));
  const ppg = hoch ? 12.5 : 22;
  const mitte = (orte[0]!.laengeDeg + orte[2]!.laengeDeg) / 2;
  const m = hoch ? { x: 250, y: 470 } : { x: 480, y: 270 };
  const bei = (o: { laengeDeg: number; breiteDeg: number }): Punkt =>
    ({ x: m.x - (((o.laengeDeg - mitte + 540) % 360) - 180) * ppg, y: m.y - o.breiteDeg * ppg });
  nachthimmel(ctx);
  const jupiter = bei(amEkliptikhimmel('jupiter', jd0));
  glanz(ctx, jupiter, 7);
  schrift(ctx, koerperName('jupiter'), jupiter.x, jupiter.y - 50, { groesse: 28, lage: 'center' });
  const schritt = weich(p, 0.12, 0.42) + weich(p, 0.52, 0.82);
  const daten = [jeSprache('23. Jan', '23 Jan'), jeSprache('24. Jan', '24 Jan'), jeSprache('25. Jan', '25 Jan')];
  // Klein genug, dass der Mond am 23. den Jupiter nicht verdeckt.
  const d = hoch ? 34 : 50;
  orte.forEach((o, n) => {
    if (schritt < n) return;
    const z = bei(o);
    ctx.save();
    ctx.globalAlpha = schritt >= n + 1 ? 0.45 : 1;
    scheibe(ctx, 'mond', z, d);
    ctx.restore();
    schrift(ctx, daten[n]!, z.x, z.y + d / 2 + 34, { groesse: 28, lage: 'center' });
  });
  const n = Math.min(1, Math.floor(schritt));
  const u = Math.min(1, schritt - n);
  if (schritt > 0 && schritt < 2 && u > 0) {
    const [a, b] = [bei(orte[n]!), bei(orte[n + 1]!)];
    scheibe(ctx, 'mond', { x: mische(a.x, b.x, u), y: mische(a.y, b.y, u) }, d);
  }
  const y = m.y - (hoch ? 120 : 110);
  linie(ctx, { x: m.x + 100, y }, { x: m.x - 100, y }, gold, 5);
  for (const s of [-1, 1]) linie(ctx, { x: m.x - 100, y }, { x: m.x - 80, y: y + 14 * s }, gold, 5);
  schrift(ctx, jeSprache('nach Osten', 'eastward'), m.x, y - 36, { groesse: 32, farbe: gold, lage: 'center' });
  schrift(ctx, jeSprache('rund 15° je Tag', 'about 15° a day'), m.x, hoch ? 660 : 430, { groesse: 40, farbe: gold, lage: 'center' });
  hinweis(ctx, 'Mond vergrößert gezeichnet', 'Moon drawn enlarged', window.innerWidth / 2, hoch ? 752 : 462);
}

export const JUPITER_EINBLENDUNGEN = {
  nebenfrage: zeichneFrage,
  nebenjupiter: zeichneJupiter,
  nebenweit: zeichneWeit,
  nebenmonde: zeichneMonde,
  nebentaeglich: zeichneTaeglich,
} satisfies Record<string, (ctx: CanvasRenderingContext2D) => void>;
