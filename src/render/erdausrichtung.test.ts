import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { poleAusrichtung } from './bodies';
import { rotationAt } from '../sim/orbit';
import { greenwichWinkelRad, ekliptikNachAequator } from '../sim/erde';
import { poleVector } from '../sim/frames';
import { getBody } from '../data/index';

describe('Ausrichtung der Erdtextur', () => {
  it.each([
    ['legt die Bildmitte (u = 0,5, Breite 0) auf den Nullmeridian', 0.5, 0],
    ['legt u = 0,75 (Breite 0) auf Länge 90° Ost', 0.75, Math.PI / 2],
  ])('%s', (_name, u, versatz) => {
    const erde = getBody('earth');
    const jd = 2461619.95; // 2027-08-02 10:48 UT
    const pol = poleVector(erde.physical.pole.raDeg, erde.physical.pole.decDeg);
    const objekt = new THREE.Object3D();
    objekt.quaternion.copy(poleAusrichtung(pol));
    objekt.rotateY(rotationAt(erde, jd));
    objekt.updateMatrixWorld(true);

    // THREE.SphereGeometry: Punkt bei u, v ist (−cos 2πu · sin πv, cos πv, sin 2πu · sin πv).
    const v = 0.5;
    const lokal = new THREE.Vector3(
      -Math.cos(2 * Math.PI * u) * Math.sin(Math.PI * v),
      Math.cos(Math.PI * v),
      Math.sin(2 * Math.PI * u) * Math.sin(Math.PI * v),
    );
    const welt = lokal.applyQuaternion(objekt.quaternion);
    const aequator = ekliptikNachAequator({ x: welt.x, y: welt.y, z: welt.z });
    const ra = Math.atan2(aequator.y, aequator.x);
    const soll = greenwichWinkelRad(jd) + versatz;
    const d = Math.atan2(Math.sin(ra - soll), Math.cos(ra - soll));
    expect(Math.abs(d)).toBeLessThan(1e-9);
    expect(Math.abs(aequator.z)).toBeLessThan(1e-9);
  });
});
