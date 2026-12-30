import type { Vec3 } from './types';
import { centuriesSinceJ2000 } from './time';
import { ekliptikDatumNachJ2000 } from './praezession';
import { TAFEL_L, TAFEL_B, TAFEL_R } from './erde-vsop-tafeln';
import type { Glied } from './erde-vsop-tafeln';

/**
 * Heliozentrische Erde nach der gekürzten VSOP87D aus Meeus, Anhang III:
 * Erdmittelpunkt, mittlere Ekliptik des Datums; die ekliptikale Präzession
 * dreht nach J2000. Genauigkeit laut Meeus rund 1″. Alle Zeiten TT.
 */

const GRAD = Math.PI / 180;
/** Astronomische Einheit in km; steht hier und nicht in sim/orbit.ts, sonst entstünde ein Kreis orbit → erde-vsop → orbit. */
export const AU_KM = 149_597_870.7;

function reihe(tafeln: readonly (readonly Glied[])[], tau: number): number {
  let summe = 0;
  let potenz = 1;
  for (const tafel of tafeln) {
    let s = 0;
    for (const [a, b, c] of tafel) s += a * Math.cos(b + c * tau);
    summe += s * potenz;
    potenz *= tau;
  }
  return summe * 1e-8;
}

/** Heliozentrische Länge, Breite (rad) und Abstand (AE), mittlere Ekliptik des Datums. */
export function erdeVsopDatum(jdTt: number): { laengeRad: number; breiteRad: number; abstandAe: number } {
  const tau = centuriesSinceJ2000(jdTt) / 10;
  return { laengeRad: reihe(TAFEL_L, tau), breiteRad: reihe(TAFEL_B, tau), abstandAe: reihe(TAFEL_R, tau) };
}

/** Heliozentrischer Erdvektor in km, Ekliptik J2000, zur Zeit jdTt (TT). */
export function erdeHeliozentrischKm(jdTt: number): Vec3 {
  const e = erdeVsopDatum(jdTt);
  const j = ekliptikDatumNachJ2000(e.laengeRad / GRAD, e.breiteRad / GRAD, jdTt);
  const l = j.laengeGrad * GRAD, b = j.breiteGrad * GRAD, r = e.abstandAe * AU_KM;
  return { x: r * Math.cos(b) * Math.cos(l), y: r * Math.cos(b) * Math.sin(l), z: r * Math.sin(b) };
}
