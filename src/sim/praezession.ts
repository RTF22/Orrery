import { centuriesSinceJ2000 } from './time';

/**
 * Ekliptikale Präzession nach Meeus, Astronomical Algorithms, Gl. 21.5–21.7,
 * gemeinsam genutzt von Mond (sim/mond.ts) und Erde (sim/erde-vsop.ts): Die
 * Reihen liefern Längen und Breiten zur mittleren Ekliptik des Datums, die
 * Simulation rechnet in der festen Ekliptik J2000.
 */

const GRAD = Math.PI / 180;
const BOGENSEKUNDE = GRAD / 3600;
export const normiere360 = (w: number): number => ((w % 360) + 360) % 360;

/**
 * Ekliptikale Präzession nach Meeus Gl. 21.5–21.7: Länge und Breite zum
 * mittleren Äquinoktium der Epoche T (julianische Jahrhunderte ab J2000)
 * auf die Epoche T + t.
 */
export function ekliptikPraezession(
  laengeGrad: number, breiteGrad: number, T: number, t: number,
): { laengeGrad: number; breiteGrad: number } {
  const eta = ((47.0029 - 0.06603 * T + 0.000598 * T * T) * t
    + (-0.03302 + 0.000598 * T) * t * t + 0.00006 * t * t * t) * BOGENSEKUNDE;
  const Pi = 174.876384 * GRAD + (3289.4789 * T + 0.60622 * T * T
    - (869.8089 + 0.50491 * T) * t + 0.03536 * t * t) * BOGENSEKUNDE;
  const p = ((5029.0966 + 2.22226 * T - 0.000042 * T * T) * t
    + (1.11113 - 0.000042 * T) * t * t - 0.000006 * t * t * t) * BOGENSEKUNDE;
  const l0 = laengeGrad * GRAD, b0 = breiteGrad * GRAD;
  const A = Math.cos(eta) * Math.cos(b0) * Math.sin(Pi - l0) - Math.sin(eta) * Math.sin(b0);
  const B = Math.cos(b0) * Math.cos(Pi - l0);
  const C = Math.cos(eta) * Math.sin(b0) + Math.sin(eta) * Math.cos(b0) * Math.sin(Pi - l0);
  return {
    laengeGrad: normiere360((p + Pi - Math.atan2(A, B)) / GRAD),
    breiteGrad: Math.asin(C) / GRAD,
  };
}

/** Vom mittleren Äquinoktium des Datums in die feste Ekliptik J2000. */
export function ekliptikDatumNachJ2000(
  laengeGrad: number, breiteGrad: number, jdTt: number,
): { laengeGrad: number; breiteGrad: number } {
  const T = centuriesSinceJ2000(jdTt);
  return ekliptikPraezession(laengeGrad, breiteGrad, T, -T);
}
