/**
 * Kapitel „Uranusnacht“ (Hoch- und Querformat): die Achse im Bild der App, die Neigung neben der der Erde,
 * die Bahn von oben mit vier Stellungen und die Seitenansicht von heute. Pol und Lagen aus der Simulation.
 */
import { bodyIndex } from '../../src/data/index';
import { poleVector } from '../../src/sim/frames';
import { positionAt } from '../../src/sim/orbit';
import { dateToJd } from '../../src/sim/time';
import type { Vec3 } from '../../src/sim/types';
import { mal, normiert, punkt } from '../../src/sim/vektor';
import { JD_RIESEN } from './drehbuch-riesen';
import { bildschirmPunkt } from './einblendungen';
import { nachthimmel, scheibe } from './einblendungen-groesse';
import { GOLD, GRAD, jeSprache, koerperName, linie, punktMitName, ring, schrift, winkelbogen, type Punkt } from './einblendungen-helfer';
import { anteil, hinweis, hochformat, mische, weich } from './einblendungen-mond-helfer';

const gold = `rgb(${GOLD})`;
const BLAU = '#9bd8de';

/** Nordpol nach IAU (Ekliptik J2000): Er liegt 82° von der Bahnnormalen, der Drehsinn weist entgegengesetzt (98°). */
export function nordpol(): Vec3 {
  const p = bodyIndex['uranus']!.physical.pole;
  return poleVector(p.raDeg, p.decDeg);
}

/** Breite auf dem Uranus, über der die Sonne senkrecht steht, in Grad (Nordpol positiv). */
export function sonnenbreite(jd: number): number {
  return Math.asin(punkt(nordpol(), normiert(mal(positionAt('uranus', bodyIndex, jd), -1)))) / GRAD;
}

const jahresbeginn = (jahr: number): number => dateToJd(new Date(Date.UTC(Math.floor(jahr), 0, 1))) + (jahr % 1) * 365.25;

/** Achse über dem Bild der App, an beiden Enden aus der Kugel heraus. */
function zeichneFrage(ctx: CanvasRenderingContext2D): void {
  const n = nordpol();
  const bei = (r: number): Punkt | null => bildschirmPunkt('uranus', mal(n, r));
  for (const s of [1, -1]) {
    const [a, b] = [bei(1.02 * s), bei(1.6 * s)];
    if (a && b) linie(ctx, a, b, gold, 4);
  }
  const spitze = bei(1.6);
  if (spitze) {
    // Über dem Ende der Achse, mit Abstand zum Bildrand.
    schrift(ctx, jeSprache('Nordpol', 'north pole'), Math.min(window.innerWidth - 90, Math.max(86, spitze.x - 20)), spitze.y - 30,
      { groesse: 28, farbe: gold, lage: 'center' });
  }
}

function gestrichelt(ctx: CanvasRenderingContext2D, a: Punkt, b: Punkt, farbe: string): void {
  ctx.save();
  ctx.setLineDash([8, 8]);
  linie(ctx, a, b, farbe, 2);
  ctx.restore();
}

/** Planet mit Achse, um `grad` gegen die Senkrechte zur Bahn gekippt; die Spitze gibt den Drehsinn an. */
function gekippt(ctx: CanvasRenderingContext2D, m: Punkt, d: number, grad: number, id: 'erdevoll' | 'uranus'): void {
  const r = d / 2;
  gestrichelt(ctx, { x: m.x - r - 50, y: m.y }, { x: m.x + r + 50, y: m.y }, 'rgba(255, 255, 255, 0.45)');
  gestrichelt(ctx, { x: m.x, y: m.y }, { x: m.x, y: m.y - r - 46 }, 'rgba(255, 255, 255, 0.7)');
  ctx.save();
  ctx.translate(m.x, m.y);
  ctx.rotate(grad * GRAD);
  scheibe(ctx, id, { x: 0, y: 0 }, d);
  ctx.restore();
  const u = { x: Math.sin(grad * GRAD), y: -Math.cos(grad * GRAD) };
  const bei = (l: number): Punkt => ({ x: m.x + u.x * l, y: m.y + u.y * l });
  linie(ctx, bei(r), bei(r + 36), gold, 5);
  linie(ctx, bei(-r), bei(-r - 36), gold, 5);
  for (const dreh of [0.5, -0.5]) {
    const w = Math.atan2(u.y, u.x) + Math.PI + dreh;
    linie(ctx, bei(r + 36), { x: bei(r + 36).x + 14 * Math.cos(w), y: bei(r + 36).y + 14 * Math.sin(w) }, gold, 5);
  }
  if (grad > 4) winkelbogen(ctx, m, { x: m.x, y: m.y - 10 }, bei(10), r + 16, gold, 4);
}

/** Neigung der Drehachse gegen die Bahnsenkrechte, in Grad (Drehsinn). */
export const NEIGUNG = { earth: 23, uranus: 98 } as const;

function zeichneAchse(ctx: CanvasRenderingContext2D): void {
  const p = anteil();
  if (p === undefined) return;
  const hoch = hochformat();
  nachthimmel(ctx);
  const e = hoch ? { x: 270, y: 300 } : { x: 210, y: 300 };
  const u = hoch ? { x: 250, y: 570 } : { x: 600, y: 295 };
  const de = hoch ? 80 : 120;
  const du = hoch ? 230 : 250;
  gekippt(ctx, e, de, NEIGUNG.earth, 'erdevoll');
  schrift(ctx, koerperName('earth'), e.x - de / 2 - 60, e.y - 30, { groesse: 28, lage: 'right' });
  schrift(ctx, `${NEIGUNG.earth}°`, e.x + de / 2 + 14, e.y - de / 2 - 34, { groesse: 30, farbe: gold });
  const grad = mische(NEIGUNG.earth, NEIGUNG.uranus, weich(p, 0.15, 0.6));
  gekippt(ctx, u, du, grad, 'uranus');
  schrift(ctx, koerperName('uranus'), u.x, u.y + du / 2 + (hoch ? 44 : 30), { groesse: 30, lage: 'center' });
  const mitte = grad / 2 * GRAD;
  schrift(ctx, `${Math.round(grad)}°`, u.x + Math.sin(mitte) * (du / 2 + 58), u.y - Math.cos(mitte) * (du / 2 + 58),
    { groesse: 40, farbe: gold, lage: 'center' });
  hinweis(ctx, 'gestrichelt: Bahn und Senkrechte dazu', 'dashed: orbit and its perpendicular', hoch ? 270 : 210, hoch ? 776 : 446);
  hinweis(ctx, 'Größen nicht maßstäblich', 'sizes not to scale', hoch ? 270 : 210, hoch ? 802 : 472);
}

/** Die vier Stellungen: Voyager, Sonne am Äquator, Mitte des Nordsommers, wieder am Äquator. */
export const STELLUNGEN = [1986.07, 2007.93, 2028.9, 2050.1] as const;

/** Richtung des Nordpols in der Draufsicht: Er zeigt immer nach links. */
function sichtUranus(sonne: Punkt, r: number): { bild: (jd: number) => Punkt } {
  const n = nordpol();
  const dreh = Math.PI - Math.atan2(n.y, n.x);
  return {
    bild: (jd) => {
      const v = positionAt('uranus', bodyIndex, jd);
      const w = Math.atan2(v.y, v.x) + dreh;
      return { x: sonne.x + r * Math.cos(w), y: sonne.y - r * Math.sin(w) };
    },
  };
}

/** Kugel mit heller Sonnenseite und dem Pfeil zum Nordpol. */
function uranusOben(ctx: CanvasRenderingContext2D, p: Punkt, sonne: Punkt, r: number, deckung = 1): void {
  const w = Math.atan2(sonne.y - p.y, sonne.x - p.x);
  ctx.save();
  ctx.globalAlpha = deckung;
  punktMitName(ctx, p, '#2b3f49', r);
  ctx.fillStyle = BLAU;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, w - Math.PI / 2, w + Math.PI / 2);
  ctx.fill();
  const spitze = { x: p.x - r - 22, y: p.y };
  linie(ctx, p, spitze, gold, 4);
  for (const dy of [-8, 8]) linie(ctx, spitze, { x: spitze.x + 11, y: spitze.y + dy }, gold, 4);
  schrift(ctx, 'N', spitze.x - 11, spitze.y, { groesse: 22, farbe: gold, lage: 'center' });
  ctx.restore();
}

function zeichnePol(ctx: CanvasRenderingContext2D): void {
  const p = anteil();
  if (p === undefined) return;
  const hoch = hochformat();
  const sonne = hoch ? { x: 270, y: 485 } : { x: 480, y: 285 };
  const r = hoch ? 165 : 150;
  const s = sichtUranus(sonne, r);
  nachthimmel(ctx);
  ring(ctx, sonne, r, 'rgba(255, 255, 255, 0.3)', 2);
  punktMitName(ctx, sonne, '#ffdf7a', 22);
  schrift(ctx, koerperName('sun'), sonne.x, sonne.y + 40, { groesse: 22, lage: 'center' });
  const jahr = mische(STELLUNGEN[0], STELLUNGEN[0] + 84, weich(p, 0.06, 0.94) * 0.4 + 0.6 * Math.min(1, Math.max(0, (p - 0.06) / 0.88)));
  for (const j of STELLUNGEN) {
    const q = s.bild(jahresbeginn(j));
    const jetztHier = s.bild(jahresbeginn(jahr));
    // Unter dem wandernden Planeten liegt keine zweite Kugel.
    if (Math.hypot(q.x - jetztHier.x, q.y - jetztHier.y) > 60) uranusOben(ctx, q, sonne, 17, 0.6);
    const unter = q.y < sonne.y - r / 2 ? -40 : 48;
    ctx.fillStyle = '#000000';
    ctx.fillRect(q.x - 34, q.y + unter - 15, 68, 30);
    schrift(ctx, String(Math.floor(j)), q.x, q.y + unter, { groesse: 24, lage: 'center' });
  }
  const jetzt = jahresbeginn(jahr);
  const hier = s.bild(jetzt);
  uranusOben(ctx, hier, sonne, 26);
  const licht = sonnenbreite(jetzt) > 0;
  const stand = licht ? jeSprache('Nordpol: Sonne', 'North pole: daylight') : jeSprache('Nordpol: Nacht', 'North pole: night');
  const farbe = licht ? gold : '#8fa4ff';
  if (hoch) {
    schrift(ctx, String(Math.floor(jahr)), 270, 230, { groesse: 46, lage: 'center' });
    schrift(ctx, stand, 270, 738, { groesse: 36, farbe, lage: 'center' });
  } else {
    schrift(ctx, String(Math.floor(jahr)), 150, 260, { groesse: 56, lage: 'center' });
    schrift(ctx, stand, 150, 320, { groesse: 28, farbe, lage: 'center' });
  }
  hinweis(ctx, 'Draufsicht, nicht maßstäblich', 'view from above, not to scale', hoch ? 270 : 800, hoch ? 776 : 462);
}

/** Heute von der Seite: Sonnenlicht von links, die Achse um 90° minus Sonnenbreite gegen das Licht geneigt. */
function zeichneJetzt(ctx: CanvasRenderingContext2D): void {
  const p = anteil();
  if (p === undefined) return;
  const hoch = hochformat();
  const m = hoch ? { x: 280, y: 420 } : { x: 500, y: 250 };
  const r = hoch ? 135 : 130;
  nachthimmel(ctx);
  for (const dy of [-80, 0, 80]) {
    const a = { x: 30, y: m.y + dy };
    const b = { x: m.x - r - 44, y: m.y + dy };
    linie(ctx, a, b, '#ffdc8a', 4);
    for (const s of [-1, 1]) linie(ctx, b, { x: b.x - 13, y: b.y + 8 * s }, '#ffdc8a', 4);
  }
  schrift(ctx, jeSprache('Sonnenlicht', 'Sunlight'), 30, m.y + 112, { groesse: 22, farbe: '#ffdc8a' });
  punktMitName(ctx, m, '#24363f', r);
  ctx.fillStyle = BLAU;
  ctx.beginPath();
  ctx.arc(m.x, m.y, r, Math.PI / 2, 3 * Math.PI / 2);
  ctx.fill();
  const w = (90 - sonnenbreite(JD_RIESEN)) * GRAD;
  const u = { x: -Math.cos(w), y: -Math.sin(w) };
  const bei = (l: number): Punkt => ({ x: m.x + u.x * l, y: m.y + u.y * l });
  for (const s of [1, -1]) linie(ctx, bei(s * r), bei(s * (r + 40)), gold, 5);
  punktMitName(ctx, bei(r - 4), gold, 9);
  punktMitName(ctx, bei(-r + 4), '#8fa4ff', 9);
  // Die Namen stehen über und unter der Kugel, je mit feiner Linie zum Ende der Achse.
  const n = bei(r + 40);
  const oben = { x: hoch ? 30 : 250, y: m.y - r - (hoch ? 40 : 20) };
  linie(ctx, { x: oben.x + 90, y: oben.y + 18 }, { x: n.x, y: n.y - 8 }, 'rgba(255, 204, 77, 0.7)', 2);
  schrift(ctx, jeSprache('Nordpol: Sonne', 'North pole: daylight'), oben.x, oben.y, { groesse: 30, farbe: gold });
  if (p > 0.4) {
    const s = bei(-r - 40);
    const unten = { x: hoch ? 500 : 800, y: hoch ? m.y + r + 34 : m.y + 90 };
    linie(ctx, { x: s.x, y: s.y + 8 }, { x: unten.x - 90, y: unten.y - 20 }, 'rgba(143, 164, 255, 0.7)', 2);
    schrift(ctx, jeSprache('Südpol: dunkel', 'South pole: dark'), unten.x, unten.y, { groesse: 30, farbe: '#8fa4ff', lage: 'right' });
    schrift(ctx, jeSprache('seit 2007', 'since 2007'), unten.x, unten.y + 34, { groesse: 26, farbe: '#8fa4ff', lage: 'right' });
  }
  // Zeitstrahl: 2007 bis 2050 Sonne am Nordpol.
  const z = hoch ? { x: 70, y: 700, l: 380 } : { x: 250, y: 430, l: 500 };
  const x = (jahr: number): number => z.x + (jahr - 2007) / 43 * z.l;
  linie(ctx, { x: z.x, y: z.y }, { x: z.x + z.l, y: z.y }, 'rgba(255, 204, 77, 0.5)', 8);
  linie(ctx, { x: z.x, y: z.y }, { x: x(2027), y: z.y }, gold, 8);
  ring(ctx, { x: x(2027), y: z.y }, 12, '#ffffff', 3);
  schrift(ctx, '2007', z.x, z.y + 30, { groesse: 24, lage: 'center' });
  schrift(ctx, '2050', z.x + z.l, z.y + 30, { groesse: 24, lage: 'center' });
  schrift(ctx, jeSprache('heute', 'today'), x(2027), z.y + 30, { groesse: 24, lage: 'center' });
  schrift(ctx, jeSprache('Sonne am Nordpol', 'Sun on the north pole'), z.x + z.l / 2, z.y - 32, { groesse: 26, farbe: gold, lage: 'center' });
  hinweis(ctx, 'schematisch', 'schematic', hoch ? 270 : 900, hoch ? 776 : 462, hoch ? 'center' : 'right');
}

export const NACHT_EINBLENDUNGEN: Record<string, (ctx: CanvasRenderingContext2D) => void> = {
  nachtfrage: zeichneFrage,
  nachtachse: zeichneAchse,
  nachtpol: zeichnePol,
  nachtjetzt: zeichneJetzt,
};
