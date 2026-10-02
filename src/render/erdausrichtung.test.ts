import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { erdQuaternion } from './bodies';
import { geografischAusEkliptik } from '../sim/erde';

describe('Ausrichtung der Erdtextur (Pol des Datums)', () => {
  const jd = 2461619.95; // 2027-08-02 10:48 UT
  // THREE.SphereGeometry: Punkt bei u, v ist (−cos 2πu · sin πv, cos πv, sin 2πu · sin πv).
  const lokalerPunkt = (u: number, v: number) => new THREE.Vector3(
    -Math.cos(2 * Math.PI * u) * Math.sin(Math.PI * v),
    Math.cos(Math.PI * v),
    Math.sin(2 * Math.PI * u) * Math.sin(Math.PI * v),
  );
  it.each([
    [0.5, 0.5, 0, 0],
    [0.75, 0.5, 0, 90],
    [0.25, 0.25, 45, -90],
  ])('legt den Texturpunkt u = %d, v = %d auf Breite %d°, Länge %d°', (u, v, breite, laenge) => {
    const welt = lokalerPunkt(u, v).applyQuaternion(erdQuaternion(jd));
    const g = geografischAusEkliptik({ x: welt.x, y: welt.y, z: welt.z }, jd);
    expect(g.breiteDeg).toBeCloseTo(breite, 9);
    expect(g.laengeDeg).toBeCloseTo(laenge, 9);
  });
});
