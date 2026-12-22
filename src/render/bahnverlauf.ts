import type { Vec3 } from '../sim/types';
import { isSatellite } from '../sim/scale';
import { bodyIndex } from '../data/index';

/** Deckkraft der Bahnlinie am Körper und einen Umlauf dahinter. */
export const DECKKRAFT_KOPF = 0.7;
export const DECKKRAFT_SCHWANZ = 0.18;

/** Scheinbarer Radius des Ziels in Pixeln, ab dem fremde Bahnen zurücktreten … */
export const FREMD_AB_PX = 24;
/** … und ab dem sie nur noch mit FREMD_REST gezeichnet werden. */
export const FREMD_VOLL_PX = 120;
export const FREMD_REST = 0.15;

/** Anteil 0 bis 1 auf dem Segment i, an dem p am nächsten liegt. */
function anteilImSegment(zug: Float64Array, i: number, p: Vec3): number {
  const o = i * 3;
  const ax = zug[o]!, ay = zug[o + 1]!, az = zug[o + 2]!;
  const dx = zug[o + 3]! - ax, dy = zug[o + 4]! - ay, dz = zug[o + 5]! - az;
  const laenge2 = dx * dx + dy * dy + dz * dz;
  if (laenge2 === 0) return 0;
  const t = ((p.x - ax) * dx + (p.y - ay) * dy + (p.z - az) * dz) / laenge2;
  return Math.min(Math.max(t, 0), 1);
}

/** Quadrat des Abstands von p zur Stelle t auf dem Segment i. */
function abstand2(zug: Float64Array, i: number, t: number, p: Vec3): number {
  const o = i * 3;
  const x = zug[o]! + t * (zug[o + 3]! - zug[o]!) - p.x;
  const y = zug[o + 1]! + t * (zug[o + 4]! - zug[o + 1]!) - p.y;
  const z = zug[o + 2]! + t * (zug[o + 5]! - zug[o + 2]!) - p.z;
  return x * x + y * y + z * z;
}

/**
 * Stelle 0 bis 1 auf dem geschlossenen Linienzug, die p am nächsten liegt.
 * `punkte` zählt die Stützpunkte samt dem letzten, der den ersten wiederholt.
 * Gesucht wird erst der nächste Stützpunkt, dann auf den beiden Segmenten an
 * ihm — ohne Objekte, die Funktion läuft je Bild für jede Bahn.
 */
export function bahnPhase(relativKm: Float64Array, punkte: number, p: Vec3): number {
  const segmente = punkte - 1;
  let naechster = 0;
  let min = Infinity;
  for (let i = 0; i < segmente; i++) {
    const d = abstand2(relativKm, i, 0, p);
    if (d < min) { min = d; naechster = i; }
  }
  const davor = (naechster + segmente - 1) % segmente;
  const tDavor = anteilImSegment(relativKm, davor, p);
  const tDanach = anteilImSegment(relativKm, naechster, p);
  const stelle = abstand2(relativKm, davor, tDavor, p) < abstand2(relativKm, naechster, tDanach, p)
    ? davor + tDavor
    : naechster + tDanach;
  return (stelle / segmente) % 1;
}

/** 1, wenn der Körper an der Phase in Richtung wachsender Phase läuft, sonst -1. */
export function umlaufsinn(
  relativKm: Float64Array, punkte: number, phase: number, v: Vec3,
): 1 | -1 {
  const segmente = punkte - 1;
  const o = Math.min(Math.floor(phase * segmente), segmente - 1) * 3;
  const skalar = (relativKm[o + 3]! - relativKm[o]!) * v.x
    + (relativKm[o + 4]! - relativKm[o + 1]!) * v.y
    + (relativKm[o + 5]! - relativKm[o + 2]!) * v.z;
  return skalar < 0 ? -1 : 1;
}

/**
 * Deckkraft nach Rückstand hinter dem Körper: 0 am Körper, 1 einen Umlauf
 * dahinter. Zwilling im Fragment-Shader der Bahnlinien (VERLAUF_GLSL_ANWENDUNG
 * in orbits.ts).
 */
export function verlaufDeckkraft(rueckstand: number): number {
  return DECKKRAFT_KOPF + (DECKKRAFT_SCHWANZ - DECKKRAFT_KOPF) * rueckstand;
}

/**
 * Faktor auf die Deckkraft einer Bahn, je nachdem, wie groß das Ziel im Bild
 * steht: Bahnen außerhalb seines Systems treten weich zurück.
 */
export function fremdFaktor(gehoertZumZiel: boolean, zielRadiusPx: number): number {
  if (gehoertZumZiel) return 1;
  const t = Math.min(Math.max((zielRadiusPx - FREMD_AB_PX) / (FREMD_VOLL_PX - FREMD_AB_PX), 0), 1);
  return 1 - (1 - FREMD_REST) * t * t * (3 - 2 * t);
}

/** Der Planet, zu dem ein Mond gehört; alle anderen Körper stehen für sich. */
function systemKopf(id: string): string {
  let kopf = id;
  for (let body = bodyIndex[kopf]; body && isSatellite(body); body = bodyIndex[kopf]) {
    kopf = body.parent!;
  }
  return kopf;
}

/** Gehören beide Körper zum selben Planeten (oder sind derselbe)? */
export function gleichesSystem(a: string, b: string): boolean {
  return systemKopf(a) === systemKopf(b);
}
