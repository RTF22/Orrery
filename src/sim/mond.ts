import type { Vec3 } from './types';
import { centuriesSinceJ2000 } from './time';
import { TAFEL_47A, TAFEL_47B } from './mond-tafeln';
import { ekliptikDatumNachJ2000 } from './praezession';

/**
 * Geozentrische Mondposition nach Meeus, Astronomical Algorithms, Kap. 47
 * (Entwurf docs/superpowers/specs/2026-10-02-finsternisse-design.md, §5.1).
 * Genauigkeit laut Meeus rund 10″ in der Länge und 4″ in der Breite; ersetzt
 * das mittlere Kepler-Modell, dem Evektion (±1,27°) und Variation (±0,66°)
 * fehlten. Ohne Nutation; die Präzession dreht vom mittleren Äquinoktium des
 * Datums in die feste Ekliptik J2000. Alle Zeiten in TT.
 */

const GRAD = Math.PI / 180;
const normiere360 = (w: number): number => ((w % 360) + 360) % 360;

export interface MondDatum {
  laengeGrad: number;
  breiteGrad: number;
  abstandKm: number;
  /** Summen Σl, Σb (10⁻⁶ Grad) und Σr (10⁻³ km), für den Abgleich mit Meeus Beispiel 47.a. */
  summeL: number;
  summeB: number;
  summeR: number;
}

/**
 * Geozentrische ekliptikale Länge, Breite und Entfernung des Mondes zum
 * mittleren Äquinoktium des Datums, ohne Nutation; jdTt in TT.
 */
export function mondEkliptikDatum(jdTt: number): MondDatum {
  const T = centuriesSinceJ2000(jdTt);
  const T2 = T * T, T3 = T2 * T, T4 = T3 * T;
  const Lp = 218.3164477 + 481267.88123421 * T - 0.0015786 * T2 + T3 / 538841 - T4 / 65194000;
  const D = 297.8501921 + 445267.1114034 * T - 0.0018819 * T2 + T3 / 545868 - T4 / 113065000;
  const M = 357.5291092 + 35999.0502909 * T - 0.0001536 * T2 + T3 / 24490000;
  const Mp = 134.9633964 + 477198.8675055 * T + 0.0087414 * T2 + T3 / 69699 - T4 / 14712000;
  const F = 93.272095 + 483202.0175233 * T - 0.0036539 * T2 - T3 / 3526000 + T4 / 863310000;
  const A1 = 119.75 + 131.849 * T;
  const A2 = 53.09 + 479264.29 * T;
  const A3 = 313.45 + 481266.484 * T;
  const E = 1 - 0.002516 * T - 0.0000074 * T2;
  // Glieder mit M tragen die Exzentrizität der Erdbahn: E für |M| = 1, E² für |M| = 2.
  const faktor = (m: number): number => (m === 0 ? 1 : Math.abs(m) === 1 ? E : E * E);

  let summeL = 0, summeR = 0, summeB = 0;
  for (const [d, m, mp, f, l, r] of TAFEL_47A) {
    const arg = (d * D + m * M + mp * Mp + f * F) * GRAD;
    const e = faktor(m);
    summeL += l * e * Math.sin(arg);
    summeR += r * e * Math.cos(arg);
  }
  for (const [d, m, mp, f, b] of TAFEL_47B) {
    const arg = (d * D + m * M + mp * Mp + f * F) * GRAD;
    summeB += b * faktor(m) * Math.sin(arg);
  }
  // Zusätzliche Glieder (Venus, Jupiter, Abplattung der Erde), Meeus S. 338.
  summeL += 3958 * Math.sin(A1 * GRAD) + 1962 * Math.sin((Lp - F) * GRAD) + 318 * Math.sin(A2 * GRAD);
  summeB += -2235 * Math.sin(Lp * GRAD) + 382 * Math.sin(A3 * GRAD)
    + 175 * Math.sin((A1 - F) * GRAD) + 175 * Math.sin((A1 + F) * GRAD)
    + 127 * Math.sin((Lp - Mp) * GRAD) - 115 * Math.sin((Lp + Mp) * GRAD);

  return {
    laengeGrad: normiere360(Lp + summeL / 1e6),
    breiteGrad: summeB / 1e6,
    abstandKm: 385000.56 + summeR / 1000,
    summeL, summeB, summeR,
  };
}

/** Geozentrischer Mondvektor in km, Ekliptik J2000, zur Zeit jdTt (TT). */
export function mondGeozentrischKm(jdTt: number): Vec3 {
  const m = mondEkliptikDatum(jdTt);
  const j = ekliptikDatumNachJ2000(m.laengeGrad, m.breiteGrad, jdTt);
  const l = j.laengeGrad * GRAD, b = j.breiteGrad * GRAD;
  return {
    x: m.abstandKm * Math.cos(b) * Math.cos(l),
    y: m.abstandKm * Math.cos(b) * Math.sin(l),
    z: m.abstandKm * Math.sin(b),
  };
}
