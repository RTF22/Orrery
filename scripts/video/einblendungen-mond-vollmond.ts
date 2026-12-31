/**
 * Kapitel „Vollmond ohne Finsternis“: Seitenansicht mit gekippter Mondbahn (nicht maßstäblich, Neigung
 * überhöht) und der Blick auf den Erdschatten in Mondentfernung (maßstäblich, Lagen aus `positionAt`).
 */
import { bodyIndex } from '../../src/data/index';
import { KERNSCHATTEN_VERGROESSERUNG, kernschattenLage } from '../../src/sim/finsternis';
import { positionAt } from '../../src/sim/orbit';
import { laenge } from '../../src/sim/vektor';
import { JD_HALBSCHATTEN, JD_VOLLMOND_JANUAR } from './drehbuch-mond';
import { nachthimmel, scheibe } from './einblendungen-groesse';
import { GOLD, GRAD, jeSprache, koerperName, linie, punktMitName, ring, schrift, winkelbogen, type Punkt } from './einblendungen-helfer';
import { anteil, hinweis, hochformat, mische, mondVonErde, radiusKm, weich } from './einblendungen-mond-helfer';

/* ---------- Blick auf den Erdschatten ---------- */

export interface Schattenblick {
  /** Mondmitte neben der Schattenachse in Grad: `ost` wächst mit der ekliptikalen Länge, `nord` mit der Breite. */
  ost: number; nord: number;
  kernDeg: number; halbDeg: number; mondDeg: number;
}

/** Was man von der Erde aus gegenüber der Sonne sieht: Mond, Kern- und Halbschatten in Mondentfernung. */
export function schattenblick(jd: number): Schattenblick {
  const erde = positionAt('earth', bodyIndex, jd);
  const mond = mondVonErde(jd);
  const d = laenge(mond);
  const laengeVon = (v: { x: number; y: number }): number => Math.atan2(v.y, v.x) / GRAD;
  const breiteVon = (v: { x: number; y: number; z: number }): number => Math.atan2(v.z, Math.hypot(v.x, v.y)) / GRAD;
  const dl = ((laengeVon(mond) - laengeVon(erde) + 540) % 360) - 180;
  const kernDeg = Math.atan(kernschattenLage(bodyIndex, jd).kernschattenKm / d) / GRAD;
  const sonneDeg = Math.asin(radiusKm('sun') / laenge(erde)) / GRAD;
  return {
    ost: dl * Math.cos(breiteVon(mond) * GRAD),
    nord: breiteVon(mond) - breiteVon(erde),
    kernDeg,
    halbDeg: kernDeg + 2 * KERNSCHATTEN_VERGROESSERUNG * sonneDeg,
    mondDeg: Math.asin(radiusKm('moon') / d) / GRAD,
  };
}

/** Schatten in Mondentfernung, davor der Mond bei `jd`; `spanne` = Tage um `jd`, die die gestrichelte Bahn zeigt. */
function schattenbild(ctx: CanvasRenderingContext2D, jd: number, um: number, spanne: number): { mitte: Punkt; ppd: number; mond: Punkt } {
  const hoch = hochformat();
  const mitte = hoch ? { x: 270, y: 530 } : { x: 480, y: 322 };
  const ppd = hoch ? 100 : 104;
  const w = schattenblick(um);
  const bei = (t: number): Punkt => {
    const s = schattenblick(t);
    // Blick von der Erde: Norden oben, Osten links.
    return { x: mitte.x - s.ost * ppd, y: mitte.y - s.nord * ppd };
  };
  const scheibeFarbe = (r: number, farbe: string): void => punktMitName(ctx, mitte, farbe, r * ppd);
  scheibeFarbe(w.halbDeg, '#2b3552');
  scheibeFarbe(w.kernDeg, '#3a1712');
  ring(ctx, mitte, w.halbDeg * ppd, '#7c8bb5', 2);
  ring(ctx, mitte, w.kernDeg * ppd, '#c4634a', 2.5);

  ctx.save();
  ctx.setLineDash([6, 8]);
  linie(ctx, bei(um - spanne), bei(um + spanne), 'rgba(255, 255, 255, 0.55)', 2);
  ctx.restore();

  const mond = bei(jd);
  const r = w.mondDeg * ppd;
  scheibe(ctx, 'mond', mond, 2 * r);
  // Der Schatten liegt auch auf dem Mond: im Halbschatten dunkler, nach innen zunehmend.
  ctx.save();
  ctx.beginPath();
  ctx.arc(mond.x, mond.y, r, 0, 2 * Math.PI);
  ctx.clip();
  const g = ctx.createRadialGradient(mitte.x, mitte.y, w.kernDeg * ppd, mitte.x, mitte.y, w.halbDeg * ppd);
  g.addColorStop(0, 'rgba(10, 8, 20, 0.82)');
  g.addColorStop(0.55, 'rgba(10, 12, 30, 0.5)');
  g.addColorStop(1, 'rgba(10, 12, 30, 0.08)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(mitte.x, mitte.y, w.halbDeg * ppd, 0, 2 * Math.PI);
  ctx.fill();
  ctx.restore();

  schrift(ctx, jeSprache('Kernschatten', 'Umbra'), mitte.x, mitte.y, { groesse: 24, farbe: '#f0a890', lage: 'center' });
  // Auf der Seite, die der Mond nicht kreuzt.
  const seite = w.nord > 0 ? 1 : -1;
  schrift(ctx, jeSprache('Halbschatten', 'Penumbra'), mitte.x, mitte.y + seite * (w.kernDeg + w.halbDeg) / 2 * ppd, { groesse: 23, farbe: '#b9c6ee', lage: 'center' });
  hinweis(ctx, 'Blick von der Erde, maßstäblich', 'Seen from Earth, to scale', hoch ? mitte.x : 930, hoch ? 752 : w.nord > 0 ? 466 : 92, hoch ? 'center' : 'right');
  return { mitte, ppd, mond };
}

function zeichneJanuar(ctx: CanvasRenderingContext2D): void {
  const p = anteil();
  if (p === undefined) return;
  nachthimmel(ctx);
  const jd = JD_VOLLMOND_JANUAR + mische(-0.15, 0.14, p);
  const { mond, ppd } = schattenbild(ctx, jd, JD_VOLLMOND_JANUAR, 0.22);
  schrift(ctx, koerperName('moon'), mond.x, mond.y - schattenblick(jd).mondDeg * ppd - 22, { groesse: 27, lage: 'center' });
}

function zeichneKnoten(ctx: CanvasRenderingContext2D): void {
  const p = anteil();
  if (p === undefined) return;
  nachthimmel(ctx);
  const jd = JD_HALBSCHATTEN + mische(-0.15, 0, weich(p, 0, 0.75));
  const { mond, ppd, mitte } = schattenbild(ctx, jd, JD_HALBSCHATTEN, 0.22);
  const r = schattenblick(jd).mondDeg * ppd;
  ring(ctx, mond, r + 3, `rgb(${GOLD})`, 2.5);
  schrift(ctx, koerperName('moon'), mond.x, mond.y + (mond.y < mitte.y ? -r - 22 : r + 24), { groesse: 27, farbe: `rgb(${GOLD})`, lage: 'center' });
}

/* ---------- Seitenansicht ---------- */

/** So schräg ist die Mondbahn gezeichnet (wirklich 5°). */
const NEIGUNG_GEZEICHNET = 17;

interface Seite { erde: Punkt; r: number; bahn: number }

const seite = (): Seite => (hochformat()
  ? { erde: { x: 160, y: 470 }, r: 50, bahn: 258 }
  : { erde: { x: 360, y: 285 }, r: 40, bahn: 390 });

/** Sonne links außerhalb, Erde mit Tag- und Nachtseite, ihr Kernschatten nach rechts, Ebene der Erdbahn. */
function seitenansicht(ctx: CanvasRenderingContext2D, nameOben = false): Seite {
  const s = seite();
  const { x, y } = s.erde;
  const { innerWidth: b, innerHeight: h } = window;
  const sonne = ctx.createRadialGradient(-60, y, 20, -60, y, hochformat() ? 170 : 240);
  sonne.addColorStop(0, 'rgba(255, 236, 170, 1)');
  sonne.addColorStop(0.45, 'rgba(255, 190, 70, 0.55)');
  sonne.addColorStop(1, 'rgba(255, 170, 40, 0)');
  ctx.fillStyle = sonne;
  ctx.fillRect(0, y - h / 2, b, h);
  schrift(ctx, koerperName('sun'), 12, y - (hochformat() ? 92 : 130), { groesse: 25, farbe: '#ffdc8a' });

  const ende = x + s.bahn + 75;
  const schatten = ctx.createLinearGradient(x, 0, ende, 0);
  schatten.addColorStop(0, 'rgba(90, 104, 150, 0.75)');
  schatten.addColorStop(1, 'rgba(90, 104, 150, 0.3)');
  ctx.fillStyle = schatten;
  ctx.beginPath();
  ctx.moveTo(x, y - s.r);
  ctx.lineTo(ende, y - s.r * 0.55);
  ctx.lineTo(ende, y + s.r * 0.55);
  ctx.lineTo(x, y + s.r);
  ctx.closePath();
  ctx.fill();
  schrift(ctx, jeSprache('Schatten', 'Shadow'), x + s.bahn * 0.45, nameOben ? y - s.r - 4 : y + s.r + 4, { groesse: 24, farbe: '#c9d3f2', lage: 'center' });

  ctx.save();
  ctx.setLineDash([3, 7]);
  linie(ctx, { x: 70, y }, { x: ende, y }, 'rgba(255, 255, 255, 0.3)', 1.5);
  ctx.restore();

  punktMitName(ctx, s.erde, '#1c2b4a', s.r);
  ctx.fillStyle = '#5b9dff';
  ctx.beginPath();
  ctx.arc(x, y, s.r, Math.PI / 2, 1.5 * Math.PI);
  ctx.fill();
  schrift(ctx, koerperName('earth'), x, y + s.r + 24, { groesse: 25, lage: 'center' });
  hinweis(ctx, 'nicht maßstäblich', 'not to scale', hochformat() ? 270 : 30, hochformat() ? 752 : 466, hochformat() ? 'center' : 'left');
  return s;
}

/** Mondbahn von der Seite als Strich um die Erde, um `grad` gekippt (rechts aufwärts). */
function bahnstrich(ctx: CanvasRenderingContext2D, s: Seite, grad: number): (u: number) => Punkt {
  const w = grad * GRAD;
  const bei = (u: number): Punkt => ({ x: s.erde.x + Math.cos(w) * s.bahn * u, y: s.erde.y - Math.sin(w) * s.bahn * u });
  ctx.save();
  ctx.setLineDash([9, 7]);
  linie(ctx, bei(grad === 0 ? -0.4 : -0.55), bei(1), `rgba(${GOLD}, 0.9)`, 2.5);
  ctx.restore();
  return bei;
}

function mondMit(ctx: CanvasRenderingContext2D, p: Punkt, dunkel = 0, name = true): void {
  const d = hochformat() ? 56 : 52;
  scheibe(ctx, 'mond', p, d);
  punktMitName(ctx, p, `rgba(20, 8, 8, ${0.75 * dunkel})`, d / 2);
  if (name) schrift(ctx, koerperName('moon'), p.x, p.y - d / 2 - 18, { groesse: 25, lage: 'center' });
}

function zeichneSchatten(ctx: CanvasRenderingContext2D): void {
  const p = anteil();
  if (p === undefined) return;
  nachthimmel(ctx);
  const s = seitenansicht(ctx);
  const bei = bahnstrich(ctx, s, 0);
  // Von der Erde weg nach hinten, hinein in den Schatten.
  const u = mische(0.3, 1, weich(p, 0.05, 0.6));
  const drin = weich(p, 0.55, 0.72);
  mondMit(ctx, bei(u), drin);
  if (p > 0.62) {
    const q = bei(1);
    schrift(ctx, jeSprache('Finsternis?', 'Eclipse?'), q.x - 10, q.y - 108, { groesse: 32, farbe: `rgb(${GOLD})`, lage: 'center' });
  }
}

/** Gezeichnete Neigung im Verlauf: kippen, oben vorbei; später im Jahr unten vorbei. */
export const neigungBei = (p: number): number => NEIGUNG_GEZEICHNET * (weich(p, 0.05, 0.25) - 2 * weich(p, 0.62, 0.8));

function zeichneNeigung(ctx: CanvasRenderingContext2D): void {
  const p = anteil();
  if (p === undefined) return;
  nachthimmel(ctx);
  // Im Hochformat ist Platz für eine etwas steilere Bahn.
  const grad = neigungBei(p) * (hochformat() ? 1.3 : 1);
  // Läuft die Bahn unten vorbei, steht der Name des Schattens oben.
  const s = seitenansicht(ctx, grad < 0);
  const bei = bahnstrich(ctx, s, grad);
  const mond = bei(1);
  mondMit(ctx, mond);
  if (Math.abs(grad) > 8) {
    const radius = s.bahn * 0.62;
    winkelbogen(ctx, s.erde, { x: s.erde.x + 100, y: s.erde.y }, bei(1), radius, '#ffffff', 2.5);
    const w = grad / 2 * GRAD;
    schrift(ctx, '5°', s.erde.x + Math.cos(w) * (radius + 24), s.erde.y - Math.sin(w) * (radius + 24), { groesse: 30, lage: 'center' });
    const text = grad > 0 ? jeSprache('oben vorbei', 'passes above') : jeSprache('Monate später: unten vorbei', 'months later: below');
    schrift(ctx, text, hochformat() ? 270 : mond.x, grad > 0 ? mond.y - 82 : mond.y + 58, { groesse: 30, farbe: `rgb(${GOLD})`, lage: 'center' });
  }
  hinweis(ctx, 'Neigung überhöht gezeichnet', 'tilt exaggerated', hochformat() ? 270 : 30, hochformat() ? 726 : 440, hochformat() ? 'center' : 'left');
}

/* ---------- Die Frage ---------- */

function zeichneFrage(ctx: CanvasRenderingContext2D): void {
  const p = anteil();
  if (p === undefined) return;
  nachthimmel(ctx);
  const hoch = hochformat();
  const a = hoch ? { x: 270, y: 345 } : { x: 260, y: 280 };
  const b = hoch ? { x: 270, y: 612 } : { x: 700, y: 280 };
  const d = hoch ? 205 : 270;
  scheibe(ctx, 'mond', a, d);
  schrift(ctx, jeSprache('Vollmond', 'Full Moon'), a.x, a.y + d / 2 + 26, { groesse: 30, lage: 'center' });
  if (p > 0.3) {
    ctx.save();
    ctx.globalAlpha = weich(p, 0.3, 0.5);
    scheibe(ctx, 'mond', b, d);
    ctx.globalCompositeOperation = 'multiply';
    punktMitName(ctx, b, '#8a3320', d / 2);
    ctx.restore();
    schrift(ctx, '?', b.x, b.y, { groesse: 130, lage: 'center' });
    schrift(ctx, jeSprache('Finsternis', 'Eclipse'), b.x, b.y + d / 2 + 26, { groesse: 30, farbe: '#f0a890', lage: 'center' });
  }
}

export const VOLLMOND_EINBLENDUNGEN = {
  vollmondfrage: zeichneFrage,
  vollmondschatten: zeichneSchatten,
  vollmondneigung: zeichneNeigung,
  vollmondjanuar: zeichneJanuar,
  vollmondknoten: zeichneKnoten,
} satisfies Record<string, (ctx: CanvasRenderingContext2D) => void>;
