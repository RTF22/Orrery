/**
 * Kleine Raumzeichnung für die Riesen-Woche: rechtwinklige Projektion auf eine frei gewählte Ansicht, Kreise
 * und Bahnen mit verdeckter Rückseite, Pfeilspitzen. Richtungen kommen aus der Simulation (Ekliptik J2000).
 */
import { bodyIndex } from '../../src/data/index';
import { poleVector } from '../../src/sim/frames';
import { positionAt } from '../../src/sim/orbit';
import type { Vec3 } from '../../src/sim/types';
import { kreuz, mal, minus, normiert, plus, punkt } from '../../src/sim/vektor';
import { linie, type Punkt } from './einblendungen-helfer';

/** Drehachse im Drehsinn: der Pol, bei rückläufiger Drehung (negative Periode) der Gegenpol. */
export function drehachse(id: string): Vec3 {
  const b = bodyIndex[id]!;
  const p = poleVector(b.physical.pole.raDeg, b.physical.pole.decDeg);
  return mal(p, Math.sign(b.physical.rotationPeriodH!));
}

/** Ort eines Monds gegen seinen Planeten, km. */
export const mondOrt = (id: string, jd: number): Vec3 =>
  minus(positionAt(id, bodyIndex, jd), positionAt(bodyIndex[id]!.parent!, bodyIndex, jd));

/** +1, wenn der Mond so umläuft, wie sich sein Planet dreht, sonst −1. */
export function umlaufsinn(id: string, jd: number): 1 | -1 {
  const h = kreuz(mondOrt(id, jd), minus(mondOrt(id, jd + 0.01), mondOrt(id, jd)));
  return punkt(h, drehachse(bodyIndex[id]!.parent!)) > 0 ? 1 : -1;
}

/** Ansicht: rechts, oben und zum Betrachter, rechtshändig. */
export interface Basis { rechts: Vec3; oben: Vec3; vor: Vec3 }

/** Blick aus der Richtung `vor`; `obenHin` gibt an, was im Bild nach oben weist. */
export function basis(vor: Vec3, obenHin: Vec3): Basis {
  const v = normiert(vor);
  const oben = normiert(minus(obenHin, mal(v, punkt(obenHin, v))));
  return { rechts: kreuz(oben, v), oben, vor: v };
}

export interface Bildpunkt extends Punkt { tiefe: number }

/** `masse` in Pixeln je Längeneinheit; `tiefe` positiv heißt vor der Bildmitte. */
export function projiziere(b: Basis, mitte: Punkt, masse: number, v: Vec3): Bildpunkt {
  return { x: mitte.x + masse * punkt(v, b.rechts), y: mitte.y - masse * punkt(v, b.oben), tiefe: punkt(v, b.vor) };
}

/** Kreis mit Radius `r` in der Ebene der Einheitsvektoren `e1`, `e2`. */
export const kreis = (e1: Vec3, e2: Vec3, r: number, n = 120): Vec3[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const w = 2 * Math.PI * i / n;
    return plus(mal(e1, r * Math.cos(w)), mal(e2, r * Math.sin(w)));
  });

/** Zwei Einheitsvektoren senkrecht zu `n`, mit `e1 × e2 = n`. */
export function ebene(n: Vec3): [Vec3, Vec3] {
  const k = normiert(n);
  const e1 = normiert(kreuz(Math.abs(k.z) < 0.9 ? { x: 0, y: 0, z: 1 } : { x: 1, y: 0, z: 0 }, k));
  return [e1, kreuz(k, e1)];
}

/** Linienzug; mit `seite` nur die Stücke vor (`vorn`) oder hinter der Bildmitte. */
export function zug(
  ctx: CanvasRenderingContext2D, punkte: readonly Bildpunkt[], farbe: string, breite: number, seite?: 'vorn' | 'hinten',
): void {
  ctx.save();
  ctx.strokeStyle = farbe;
  ctx.lineWidth = breite;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 1; i < punkte.length; i++) {
    const a = punkte[i - 1]!;
    const z = punkte[i]!;
    const vorn = a.tiefe + z.tiefe >= 0;
    if (seite !== undefined && vorn !== (seite === 'vorn')) continue;
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(z.x, z.y);
  }
  ctx.stroke();
  ctx.restore();
}

/** Pfeilspitze in `p`, die von `von` weg weist. */
export function spitze(ctx: CanvasRenderingContext2D, von: Punkt, p: Punkt, farbe: string, laenge = 14, breite = 4): void {
  const w = Math.atan2(p.y - von.y, p.x - von.x) + Math.PI;
  for (const d of [-0.5, 0.5]) linie(ctx, p, { x: p.x + laenge * Math.cos(w + d), y: p.y + laenge * Math.sin(w + d) }, farbe, breite);
}

/** Matte Kugel in einer Farbe, von schräg vorn beleuchtet. */
export function kugel(ctx: CanvasRenderingContext2D, m: Punkt, r: number, hell: string, dunkel: string): void {
  const g = ctx.createRadialGradient(m.x - r / 3, m.y - r / 3, r / 10, m.x, m.y, r);
  g.addColorStop(0, hell);
  g.addColorStop(1, dunkel);
  ctx.save();
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(m.x, m.y, r, 0, 2 * Math.PI);
  ctx.fill();
  ctx.restore();
}
