import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { erzeugeZentrallinie, lokalePunktposition } from './zentrallinie';
import { bodyIndex } from '../data/index';
import { dateToJd, utcAusTt } from '../sim/time';

// Größte Finsternis 2027-08-02 laut Kanon 10:07:50 TD.
const jdMax = utcAusTt(dateToJd(new Date('2027-08-02T10:07:50Z')));

describe('lokalePunktposition', () => {
  it('legt Breite 0°, Länge 0° auf die Texturmitte (lokal +x) und 90° Ost auf lokal −z', () => {
    const a = lokalePunktposition(0, 0, 1);
    expect(a.x).toBeCloseTo(1, 12); expect(a.y).toBeCloseTo(0, 12); expect(a.z).toBeCloseTo(0, 12);
    const b = lokalePunktposition(0, 90, 1);
    expect(b.x).toBeCloseTo(0, 12); expect(b.z).toBeCloseTo(-1, 12);
    const c = lokalePunktposition(90, 0, 1);
    expect(c.y).toBeCloseTo(1, 12);
  });
});

describe('erzeugeZentrallinie', () => {
  it('hängt die Linie an die Erde und zeigt sie nur eingeschaltet', () => {
    const z = erzeugeZentrallinie(bodyIndex);
    const erde = new THREE.Object3D();
    z.update(jdMax, false, erde);
    expect(z.linie.visible).toBe(false);
    z.update(jdMax, true, erde);
    expect(z.linie.parent).toBe(erde);
    expect(z.linie.visible).toBe(true);
    expect(z.linie.geometry.getAttribute('position').count).toBeGreaterThan(30);
  });

  it('ist außerhalb einer Finsternis leer und ohne Erde unsichtbar', () => {
    const z = erzeugeZentrallinie(bodyIndex);
    z.update(jdMax + 30, true, new THREE.Object3D());
    expect(z.linie.geometry.drawRange.count).toBe(0);
    z.update(jdMax, true, undefined);
    expect(z.linie.visible).toBe(false);
  });

  it('folgt Sprüngen zurück (die Linie entsteht aus der Rechnung)', () => {
    const z = erzeugeZentrallinie(bodyIndex);
    const erde = new THREE.Object3D();
    z.update(jdMax + 1 / 24, true, erde);
    const lang = z.linie.geometry.drawRange.count;
    z.update(jdMax - 0.5 / 24, true, erde);
    expect(z.linie.geometry.drawRange.count).toBeLessThan(lang);
  });
});
