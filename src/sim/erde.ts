import type { Vec3 } from './types';
import { J2000, centuriesSinceJ2000, ttAusUtc } from './time';
import { EKLIPTIK_SCHIEFE_GRAD } from './frames';

/**
 * Erde als Drehkörper (Entwurf docs/superpowers/specs/2026-10-02-finsternisse-design.md,
 * §5.4): Sternzeit, Präzession des Äquators und geografische Koordinaten. Der
 * Pol bleibt fest bei J2000 (physical.pole der Erde); die Präzession dient nur
 * dazu, den Nullmeridian im festen Rahmen richtig zu legen. Ohne Nutation.
 */

const GRAD = Math.PI / 180;
const BOGENSEKUNDE = GRAD / 3600;
const VOLL = 2 * Math.PI;
const normiere = (w: number): number => ((w % VOLL) + VOLL) % VOLL;

/**
 * Mittlere Sternzeit Greenwich in rad aus UT (Meeus, Astronomical Algorithms,
 * Gl. 12.4; IAU 1982, 1900–2100 unter 0,01 s vom Polynom IAU 2006 entfernt).
 */
export function sternzeitGreenwichRad(jdUt: number): number {
  const T = centuriesSinceJ2000(jdUt);
  const grad = 280.46061837 + 360.98564736629 * (jdUt - J2000)
    + 0.000387933 * T * T - (T * T * T) / 38710000;
  return normiere(grad * GRAD);
}

/** Präzessionswinkel ζ, z, θ in rad von J2000 zum Datum (Meeus Gl. 21.3, Ausgangsepoche J2000). */
export function praezessionsWinkel(jdTt: number): { zeta: number; z: number; theta: number } {
  const t = centuriesSinceJ2000(jdTt);
  return {
    zeta: (2306.2181 * t + 0.30188 * t * t + 0.017998 * t * t * t) * BOGENSEKUNDE,
    z: (2306.2181 * t + 1.09468 * t * t + 0.018203 * t * t * t) * BOGENSEKUNDE,
    theta: (2004.3109 * t - 0.42665 * t * t - 0.041833 * t * t * t) * BOGENSEKUNDE,
  };
}

const dreheZ = (v: Vec3, w: number): Vec3 => ({
  x: Math.cos(w) * v.x - Math.sin(w) * v.y,
  y: Math.sin(w) * v.x + Math.cos(w) * v.y,
  z: v.z,
});

/** Äquator J2000 → mittlerer Äquator des Datums (Meeus Gl. 21.4 als Drehfolge ζ, θ, z). */
export function aequatorJ2000NachDatum(v: Vec3, jdTt: number): Vec3 {
  const { zeta, z, theta } = praezessionsWinkel(jdTt);
  const a = dreheZ(v, zeta);
  const b = {
    x: Math.cos(theta) * a.x - Math.sin(theta) * a.z,
    y: a.y,
    z: Math.sin(theta) * a.x + Math.cos(theta) * a.z,
  };
  return dreheZ(b, z);
}

/** Umkehrung von aequatorJ2000NachDatum. */
export function aequatorDatumNachJ2000(v: Vec3, jdTt: number): Vec3 {
  const { zeta, z, theta } = praezessionsWinkel(jdTt);
  const a = dreheZ(v, -z);
  const b = {
    x: Math.cos(theta) * a.x + Math.sin(theta) * a.z,
    y: a.y,
    z: -Math.sin(theta) * a.x + Math.cos(theta) * a.z,
  };
  return dreheZ(b, -zeta);
}

/**
 * Rektaszension des Nullmeridians (Greenwich) im Äquator J2000, rad, aus der
 * Uhrzeit der Anwendung (UTC ≈ UT1). Die Sternzeit zählt vom Äquinoktium des
 * Datums; die Präzession dreht diese Richtung in den festen Rahmen zurück.
 * render/bodies.ts dreht die Erde um genau diesen Winkel (Bildmitte der
 * Textur = Greenwich, Test render/erdausrichtung.test.ts).
 */
export function greenwichWinkelRad(jdUtc: number): number {
  const s = sternzeitGreenwichRad(jdUtc);
  const g = aequatorDatumNachJ2000({ x: Math.cos(s), y: Math.sin(s), z: 0 }, ttAusUtc(jdUtc));
  return normiere(Math.atan2(g.y, g.x));
}

const EPS = EKLIPTIK_SCHIEFE_GRAD * GRAD;

/** Ekliptik J2000 → Äquator J2000 (Drehung um die x-Achse um −ε). */
export function ekliptikNachAequator(v: Vec3): Vec3 {
  return {
    x: v.x,
    y: Math.cos(EPS) * v.y - Math.sin(EPS) * v.z,
    z: Math.sin(EPS) * v.y + Math.cos(EPS) * v.z,
  };
}

/**
 * Geozentrische Breite und östliche Länge in (−180°, 180°] der Richtung v
 * (Ekliptik J2000, vom Erdmittelpunkt aus) zur Uhrzeit jdUtc. Kugelkoordinaten,
 * nicht geodätisch; der Schnitt mit dem Ellipsoid ist eine eigene Rechnung.
 */
export function geografischAusEkliptik(v: Vec3, jdUtc: number): { breiteDeg: number; laengeDeg: number } {
  const a = ekliptikNachAequator(v);
  const r = Math.hypot(a.x, a.y, a.z);
  const ra = Math.atan2(a.y, a.x);
  let laenge = (ra - greenwichWinkelRad(jdUtc)) / GRAD;
  laenge = ((laenge % 360) + 360) % 360;
  if (laenge > 180) laenge -= 360;
  return { breiteDeg: Math.asin(a.z / r) / GRAD, laengeDeg: laenge };
}
