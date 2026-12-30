/** Vektorrechnung in km und dimensionslosen Richtungen, ohne `three`. */
import type { Vec3 } from './types';

export const plus = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
export const minus = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
export const mal = (a: Vec3, k: number): Vec3 => ({ x: a.x * k, y: a.y * k, z: a.z * k });
export const laenge = (a: Vec3): number => Math.hypot(a.x, a.y, a.z);
export const punkt = (a: Vec3, b: Vec3): number => a.x * b.x + a.y * b.y + a.z * b.z;
export const kreuz = (a: Vec3, b: Vec3): Vec3 => ({
  x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x,
});

/**
 * Einheitsvektor durch Multiplikation mit dem Kehrwert der Länge; der
 * Nullvektor bleibt. Weicht in der letzten Stelle von `normiertGeteilt` ab,
 * deshalb gibt es beide.
 */
export const normiert = (a: Vec3): Vec3 => {
  const l = laenge(a);
  return l === 0 ? { x: 0, y: 0, z: 0 } : mal(a, 1 / l);
};

/** Einheitsvektor durch Division durch die Länge; der Nullvektor bleibt. Siehe `normiert`. */
export const normiertGeteilt = (a: Vec3): Vec3 => {
  const l = laenge(a) || 1;
  return { x: a.x / l, y: a.y / l, z: a.z / l };
};
