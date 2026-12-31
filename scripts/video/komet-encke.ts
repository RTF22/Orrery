/**
 * Komet 2P/Encke, den die App nicht führt: Kepler-Ellipse aus den Bahnelementen von JPL Horizons
 * (heliozentrisch, Ekliptik J2000, Stand 05.02.2027 TDB, https://ssd.jpl.nasa.gov/api/horizons.api,
 * `DES=2P;CAP;NOFRAG`). Die Werte passen zur Faktensammlung: Umlauf 3,30 Jahre, Perihel 0,339 AE,
 * Aphel 4,10 AE, Sonnennähe am 10.02.2027. Gegen die Ephemeride prüft drehbuch-riesen.test.ts.
 */
import { solveKepler } from '../../src/sim/kepler';
import { ttAusUtc } from '../../src/sim/time';
import type { Vec3 } from '../../src/sim/types';

const GRAD = Math.PI / 180;

export const ENCKE = {
  e: 0.8473363233,
  qAe: 0.3385806498,
  aAe: 2.2178206181,
  iGrad: 11.34782461,
  knotenGrad: 334.0193867,
  perihelArgGrad: 187.2889448,
  /** Sonnennähe, JD (TDB). */
  jdPerihel: 2461446.726921917,
  /** Mittlere Bewegung, Grad je Tag. */
  gradJeTag: 0.2984107395,
} as const;

export const ENCKE_UMLAUF_TAGE = 360 / ENCKE.gradJeTag;

/** Punkt der Bahn zur exzentrischen Anomalie `ea`, AE, Ekliptik J2000, Sonne im Ursprung. */
export function enckeBahnpunkt(ea: number): Vec3 {
  const { e, aAe } = ENCKE;
  const x = aAe * (Math.cos(ea) - e);
  const y = aAe * Math.sqrt(1 - e * e) * Math.sin(ea);
  const [w, i, k] = [ENCKE.perihelArgGrad * GRAD, ENCKE.iGrad * GRAD, ENCKE.knotenGrad * GRAD];
  const u = x * Math.cos(w) - y * Math.sin(w);
  const v = x * Math.sin(w) + y * Math.cos(w);
  return {
    x: u * Math.cos(k) - v * Math.cos(i) * Math.sin(k),
    y: u * Math.sin(k) + v * Math.cos(i) * Math.cos(k),
    z: v * Math.sin(i),
  };
}

/** Ort des Kometen zur Uhrzeit `jd` (UTC), AE, heliozentrisch. */
export function enckeOrt(jd: number): Vec3 {
  const m = ENCKE.gradJeTag * (ttAusUtc(jd) - ENCKE.jdPerihel) * GRAD;
  return enckeBahnpunkt(solveKepler(m, ENCKE.e));
}
