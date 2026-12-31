/**
 * Kapitel „Galilei und Neptun“ (Hoch- und Querformat): das Fernrohrfeld vom 27. und 28.01.1613 mit den Lagen
 * aus JPL Horizons (Sicht von Florenz; die Bahnen der App sind dafür zu grob), Norden oben, Osten links.
 * Zum Schluss die Stellung von Uranus und Neptun um 1821, schematisch.
 */
import { bodyIndex } from '../../src/data/index';
import { positionAt } from '../../src/sim/orbit';
import { dateToJd } from '../../src/sim/time';
import { nachthimmel, scheibe } from './einblendungen-groesse';
import { GOLD, GRAD, jeSprache, koerperName, linie, punktMitName, ring, schrift, type Punkt } from './einblendungen-helfer';
import { anteil, hinweis, hochformat, masslinie, mische, weich } from './einblendungen-mond-helfer';

const gold = `rgb(${GOLD})`;

/** Abstand zur Jupitermitte in Bogenminuten und Positionswinkel von Nord über Ost in Grad. */
export type Lage1613 = readonly [abstand: number, pa: number];
export interface Abend1613 {
  neptun: Lage1613;
  /** Der Fixstern SAO 119234, V 7,0. */
  stern: Lage1613;
  monde: readonly Lage1613[];
}

/** 27. und 28.01.1613, je 23 UT (JPL Horizons, Sicht von Florenz): Io, Europa, Ganymed, Kallisto. */
export const ABENDE: readonly [Abend1613, Abend1613] = [
  { neptun: [10.55, 144], stern: [7.57, 149], monde: [[0.76, 290], [1.30, 111], [2.18, 111], [8.95, 295]] },
  { neptun: [12.72, 140], stern: [10.58, 140], monde: [[0.10, 353], [3.22, 296], [2.29, 300], [7.72, 294]] },
];
/** Jupiterradius am Himmel, Bogenminuten (20,9″). */
export const JUPITER_RADIUS = 20.9 / 60;

/** Versatz in Bogenminuten, x nach rechts (Westen), y nach unten (Süden). */
export function versatz([abstand, pa]: Lage1613): Punkt {
  return { x: -abstand * Math.sin(pa * GRAD), y: -abstand * Math.cos(pa * GRAD) };
}

interface Feld { mitte: Punkt; r: number; ppm: number; jupiter: Punkt; bei: (l: Lage1613) => Punkt }

/** Rundes Gesichtsfeld, 22′ breit; Jupiter 3′ über der Mitte, damit die Sterne Platz haben. */
function feld(): Feld {
  const hoch = hochformat();
  const mitte = hoch ? { x: 270, y: 478 } : { x: 470, y: 278 };
  const r = hoch ? 232 : 190;
  const ppm = r / 11;
  const jupiter = { x: mitte.x, y: mitte.y - 3 * ppm };
  return { mitte, r, ppm, jupiter, bei: (l) => { const v = versatz(l); return { x: jupiter.x + v.x * ppm, y: jupiter.y + v.y * ppm }; } };
}

function lichtpunkt(ctx: CanvasRenderingContext2D, p: Punkt, r: number, farbe: string): void {
  const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 3 * r);
  g.addColorStop(0, farbe);
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  punktMitName(ctx, p, g as unknown as string, 3 * r);
  punktMitName(ctx, p, farbe, r);
}

/** Fernrohrbild eines Abends: Jupiter im wahren Maßstab, die vier Monde, der Stern und Neptun. */
function fernrohr(ctx: CanvasRenderingContext2D, a: Abend1613): Feld {
  const f = feld();
  nachthimmel(ctx);
  punktMitName(ctx, f.mitte, '#070b18', f.r);
  ring(ctx, f.mitte, f.r, 'rgba(150, 170, 220, 0.6)', 3);
  scheibe(ctx, 'jupiter', f.jupiter, 2 * JUPITER_RADIUS * f.ppm);
  for (const m of a.monde) if (m[0] > JUPITER_RADIUS) lichtpunkt(ctx, f.bei(m), 3, '#fff4d8');
  lichtpunkt(ctx, f.bei(a.stern), 4.5, '#dfe8ff');
  lichtpunkt(ctx, f.bei(a.neptun), 4, '#bcd2ff');
  return f;
}

const quelle = (ctx: CanvasRenderingContext2D): void => {
  const hoch = hochformat();
  hinweis(ctx, 'gerechnet (JPL Horizons) · Norden oben', 'computed (JPL Horizons) · north up', hoch ? 270 : 936, hoch ? 750 : 462, hoch ? 'center' : 'right');
};

function zeichneFrage(ctx: CanvasRenderingContext2D): void {
  const p = anteil();
  if (p === undefined) return;
  const f = fernrohr(ctx, ABENDE[0]);
  const hoch = hochformat();
  schrift(ctx, koerperName('jupiter'), f.jupiter.x, f.jupiter.y - 34, { groesse: 28, lage: 'center' });
  const n = f.bei(ABENDE[0].neptun);
  if (p > 0.3) {
    ring(ctx, n, 20 + 6 * Math.max(0, Math.sin(20 * p)), gold, 4);
    // Rechts neben dem Ring: darunter liegt der Rand des Gesichtsfelds.
    schrift(ctx, p > 0.55 ? koerperName('neptune') : '?', n.x + 36, n.y, { groesse: 36, farbe: gold });
  }
  if (p > 0.6) {
    if (hoch) {
      schrift(ctx, jeSprache('233 Jahre vor der Entdeckung', '233 years before its discovery'), 270, 214,
        { groesse: 30, farbe: gold, lage: 'center' });
    } else {
      schrift(ctx, jeSprache('233 Jahre', '233 years'), 808, 240, { groesse: 38, farbe: gold, lage: 'center' });
      schrift(ctx, jeSprache('vor der Entdeckung', 'before its discovery'), 808, 282, { groesse: 24, farbe: gold, lage: 'center' });
    }
  }
  quelle(ctx);
}

function zeichneNacht(ctx: CanvasRenderingContext2D): void {
  const p = anteil();
  if (p === undefined) return;
  const a = ABENDE[0];
  const f = fernrohr(ctx, a);
  schrift(ctx, koerperName('jupiter'), f.jupiter.x, f.jupiter.y - 34, { groesse: 28, lage: 'center' });
  const fern = f.bei(a.monde[3]!);
  if (p > 0.2) schrift(ctx, jeSprache('seine Monde', 'its moons'), f.jupiter.x + 2.4 * f.ppm, f.jupiter.y + 30, { groesse: 22, farbe: '#fff4d8', lage: 'center' });
  if (p > 0.2) ring(ctx, fern, 12, '#fff4d8', 2);
  if (p > 0.55) {
    const [s, n] = [f.bei(a.stern), f.bei(a.neptun)];
    ring(ctx, s, 15, gold, 3);
    ring(ctx, n, 15, gold, 3);
    schrift(ctx, jeSprache('zwei „Sterne“', 'two “stars”'), Math.max(s.x, n.x) + 30, Math.max(s.y, n.y) + 6, { groesse: 30, farbe: gold });
  }
  quelle(ctx);
}

/** Abstand Stern–Neptun in Bogenminuten und die Lage Neptuns gegen den Stern (rechts/unten). */
export function paar(a: Abend1613): { v: Punkt; abstand: number } {
  const [s, n] = [versatz(a.stern), versatz(a.neptun)];
  const v = { x: n.x - s.x, y: n.y - s.y };
  return { v, abstand: Math.hypot(v.x, v.y) };
}

/** Ausschnitt um den Fixstern, der an seiner Stelle bleibt: gestern blass, heute hell, je mit Maßlinie. */
function zeichneBewegt(ctx: CanvasRenderingContext2D): void {
  const p = anteil();
  if (p === undefined) return;
  const hoch = hochformat();
  const s = hoch ? { x: 395, y: 320 } : { x: 600, y: 140 };
  const ppm = hoch ? 118 : 112;
  nachthimmel(ctx);
  const bei = (a: Abend1613): Punkt => ({ x: s.x + paar(a).v.x * ppm, y: s.y + paar(a).v.y * ppm });
  const [gestern, heute] = [bei(ABENDE[0]), bei(ABENDE[1])];
  const u = weich(p, 0.3, 0.5);
  if (u > 0) {
    ctx.save();
    ctx.globalAlpha = u;
    ctx.setLineDash([10, 9]);
    linie(ctx, s, gestern, '#9aa3b5', 3);
    ctx.setLineDash([]);
    ring(ctx, gestern, 14, '#9aa3b5', 3);
    schrift(ctx, jeSprache('gestern', 'last night'), gestern.x, gestern.y + 42, { groesse: 30, farbe: '#b7c0d4', lage: 'center' });
    ctx.restore();
  }
  lichtpunkt(ctx, s, 9, '#dfe8ff');
  lichtpunkt(ctx, heute, 8, '#bcd2ff');
  masslinie(ctx, s, heute, gold, 4);
  schrift(ctx, jeSprache('heute', 'tonight'), heute.x + 26, heute.y + 22, { groesse: 30, farbe: gold });
  schrift(ctx, jeSprache('„Stern“ 1', '“star” 1'), s.x, s.y - 40, { groesse: 26, lage: 'center' });
  // Rechts vom Punkt: Links davon läuft die Linie von gestern.
  schrift(ctx, jeSprache('„Stern“ 2', '“star” 2'), heute.x + 26, heute.y + 58, { groesse: 26 });
  if (p > 0.6) {
    if (hoch) {
      schrift(ctx, jeSprache('gestern weiter auseinander', 'farther apart last night'), 270, 700, { groesse: 32, farbe: gold, lage: 'center' });
    } else {
      // Quer links neben dem Bild, darunter stünde schon „gestern“.
      schrift(ctx, jeSprache('gestern weiter', 'farther apart'), 160, 240, { groesse: 30, farbe: gold, lage: 'center' });
      schrift(ctx, jeSprache('auseinander', 'last night'), 160, 278, { groesse: 30, farbe: gold, lage: 'center' });
    }
  }
  hinweis(ctx, 'Ausschnitt, stark vergrößert', 'detail, strongly enlarged', hoch ? 270 : 936, hoch ? 750 : 466, hoch ? 'center' : 'right');
}

/** Stellung von Uranus und Neptun, als sie sich von der Sonne aus gesehen begegneten. */
export const JD_BEGEGNUNG = dateToJd(new Date('1821-08-01T00:00Z'));

/** Heliozentrische Länge in Grad (Ekliptik J2000). */
export function laengeGrad(id: 'uranus' | 'neptune', jd: number): number {
  const v = positionAt(id, bodyIndex, jd);
  return (Math.atan2(v.y, v.x) / GRAD + 360) % 360;
}

function rechnung(ctx: CanvasRenderingContext2D, u: number): void {
  const hoch = hochformat();
  const sonne = hoch ? { x: 270, y: 640 } : { x: 300, y: 430 };
  const rn = hoch ? 370 : 330;
  const ru = rn * 19.2 / 30.1;
  nachthimmel(ctx);
  // Gedreht: Die Begegnung liegt hochkant oben, quer schräg rechts oben.
  const mitte = hoch ? 90 : 42;
  const bezug = laengeGrad('neptune', JD_BEGEGNUNG);
  const punktBei = (r: number, grad: number): Punkt => ({ x: sonne.x + r * Math.cos(grad * GRAD), y: sonne.y - r * Math.sin(grad * GRAD) });
  for (const r of [ru, rn]) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sonne.x, sonne.y, r, -(mitte + 40) * GRAD, -(mitte - 40) * GRAD);
    ctx.stroke();
    ctx.restore();
  }
  punktMitName(ctx, sonne, '#ffdf7a', 20);
  schrift(ctx, koerperName('sun'), sonne.x, sonne.y + 40, { groesse: 24, lage: 'center' });
  // Uranus läuft an Neptun vorbei; dessen Zug ist als Pfeil gezeichnet.
  const uw = mitte + mische(-22, 4, u);
  const nw = mitte + laengeGrad('neptune', JD_BEGEGNUNG) - bezug;
  const ur = punktBei(ru, uw);
  const ne = punktBei(rn, nw);
  scheibe(ctx, 'uranus', ur, 46);
  scheibe(ctx, 'neptun', ne, 46);
  const l = Math.hypot(ne.x - ur.x, ne.y - ur.y);
  const e = { x: (ne.x - ur.x) / l, y: (ne.y - ur.y) / l };
  const von = { x: ur.x + e.x * 32, y: ur.y + e.y * 32 };
  const zu = { x: ur.x + e.x * 90, y: ur.y + e.y * 90 };
  linie(ctx, von, zu, gold, 6);
  for (const d of [-0.5, 0.5]) {
    const w = Math.atan2(e.y, e.x) + Math.PI + d;
    linie(ctx, zu, { x: zu.x + 18 * Math.cos(w), y: zu.y + 18 * Math.sin(w) }, gold, 6);
  }
  schrift(ctx, koerperName('uranus'), ur.x, ur.y + 44, { groesse: 28, lage: 'center' });
  schrift(ctx, koerperName('neptune'), ne.x, ne.y - 44, { groesse: 28, lage: 'center' });
  const t = hoch ? { x: 270, y: 722 } : { x: 720, y: 330 };
  schrift(ctx, jeSprache('Neptun zieht am Uranus', 'Neptune tugs at Uranus'), t.x, t.y, { groesse: hoch ? 30 : 28, farbe: gold, lage: 'center' });
  hinweis(ctx, 'schematisch, Stellung um 1821', 'schematic, positions around 1821', hoch ? 270 : 936, hoch ? 760 : 462, hoch ? 'center' : 'right');
}

/** Heran an den zweiten Punkt, dann die Kugel; zuletzt, wie er sich verraten hat. */
function zeichneEntdeckt(ctx: CanvasRenderingContext2D): void {
  const p = anteil();
  if (p === undefined) return;
  if (p >= 0.56) {
    rechnung(ctx, weich(p, 0.56, 0.98));
    return;
  }
  const hoch = hochformat();
  const a = ABENDE[1];
  if (p < 0.22) {
    const f = feld();
    const n = f.bei(a.neptun);
    const z = 1 + 2.2 * weich(p, 0.06, 0.22);
    const u = weich(p, 0.04, 0.2);
    ctx.save();
    // Der zweite Punkt wandert beim Heranfahren in die Mitte.
    ctx.translate(mische(n.x, f.mitte.x, u), mische(n.y, f.mitte.y, u));
    ctx.scale(z, z);
    ctx.translate(-n.x, -n.y);
    fernrohr(ctx, a);
    ring(ctx, n, 18 / z, gold, 3 / z);
    ctx.restore();
    // Erst rechts neben dem Ring, beim Heranfahren darunter.
    schrift(ctx, koerperName('neptune'), mische(n.x + 105, f.mitte.x, u), mische(n.y, f.mitte.y + 52, u), { groesse: 36, farbe: gold, lage: 'center' });
    return;
  }
  nachthimmel(ctx);
  const m = hoch ? { x: 270, y: 440 } : { x: 320, y: 280 };
  const d = mische(40, hoch ? 300 : 280, weich(p, 0.22, 0.34));
  scheibe(ctx, 'neptun', m, d);
  const t = hoch ? { x: 270, y: 660, lage: 'center' as const } : { x: 550, y: 240, lage: 'left' as const };
  schrift(ctx, jeSprache('1846 gefunden', 'found in 1846'), t.x, t.y, { groesse: 40, farbe: gold, lage: t.lage });
  schrift(ctx, jeSprache('erst gerechnet,', 'first calculated,'), t.x, t.y + 48, { groesse: 30, lage: t.lage });
  schrift(ctx, jeSprache('dann gesehen', 'then seen'), t.x, t.y + 84, { groesse: 30, lage: t.lage });
  hinweis(ctx, 'vergrößert', 'enlarged', hoch ? 270 : 320, hoch ? 780 : 462);
}

export const GALILEI_EINBLENDUNGEN: Record<string, (ctx: CanvasRenderingContext2D) => void> = {
  galfrage: zeichneFrage,
  galnacht: zeichneNacht,
  galbewegt: zeichneBewegt,
  galentdeckt: zeichneEntdeckt,
};
