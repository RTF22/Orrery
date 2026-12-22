import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { erzeugeZentrallinie, lokalePunktposition } from './zentrallinie';
import { bodyIndex } from '../data/index';
import { dateToJd, utcAusTt } from '../sim/time';
import { positionAt } from '../sim/orbit';
import { schattenachse, zentralpunkt } from '../sim/sonnenfinsternis';
import { erdQuaternion } from './bodies';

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
    expect(z.linie.geometry.drawRange.count).toBeGreaterThan(30);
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

/** Linie aus der vollständigen Rechnung: jeder Minutenpunkt im Fenster [jd − 4 h, jd] einzeln. */
function vollstaendig(jd: number): number[] {
  const werte: number[] = [];
  const ersteMin = Math.ceil((jd - 4 / 24) * 1440 - 1e-9);
  const letzteMin = Math.floor(jd * 1440 + 1e-9);
  for (let m = ersteMin; m <= letzteMin; m++) {
    const z = zentralpunkt(bodyIndex, m / 1440);
    if (!z) continue;
    const p = lokalePunktposition(z.breiteDeg, z.laengeDeg, 1.003);
    werte.push(p.x, p.y, p.z);
  }
  return werte;
}

describe('Minutenspeicher der Zentrallinie', () => {
  it('liefert dieselbe Linie wie die vollständige Rechnung (vorwärts, Sprung zurück, Sprung über 4 h)', () => {
    const z = erzeugeZentrallinie(bodyIndex);
    const erde = new THREE.Object3D();
    const pruefe = (jd: number) => {
      z.update(jd, true, erde);
      const soll = vollstaendig(jd);
      const attr = z.linie.geometry.getAttribute('position') as THREE.BufferAttribute;
      const n = z.linie.geometry.drawRange.count;
      expect(n, `Punktzahl bei ${jd}`).toBe(soll.length / 3);
      for (let i = 0; i < soll.length; i++) {
        expect(attr.array[i]!, `Wert ${i} bei ${jd}`).toBeCloseTo(soll[i]!, 5);
      }
    };
    // Vorwärts in Schritten von 24 Minuten durch den Eintritt der Achse in die Erde.
    const start = jdMax - 5 / 24;
    for (let k = 0; k <= 25; k++) pruefe(start + (k * 24) / 1440);
    // Sprung rückwärts um eine Stunde, dann vorwärts.
    pruefe(jdMax - 1 / 24);
    pruefe(jdMax - 1 / 24 + 24 / 1440);
    // Sprung über vier Stunden vorwärts (nichts aus dem Speicher darf übrig bleiben) und fern jeder Finsternis.
    pruefe(jdMax + 4.5 / 24);
    pruefe(jdMax + 30);
    pruefe(jdMax + 0.1 / 24);
  });
});

describe('Darstellung gegen Rechnung', () => {
  it('die Linie sitzt am Schnitt der Schattenachse mit der Erdkugel (unter 30 km, geodätisch gegen geozentrisch)', () => {
    const achse = schattenachse(bodyIndex, jdMax);
    const erde = positionAt('earth', bodyIndex, jdMax);
    const o = { x: achse.mond.x - erde.x, y: achse.mond.y - erde.y, z: achse.mond.z - erde.z };
    const d = achse.richtung;
    const R = 6371;
    // Schnitt von o + t d mit der Kugel |p| = R, näherer Punkt.
    const b = o.x * d.x + o.y * d.y + o.z * d.z;
    const c = o.x * o.x + o.y * o.y + o.z * o.z - R * R;
    const t = -b - Math.sqrt(b * b - c);
    const soll = new THREE.Vector3(o.x + t * d.x, o.y + t * d.y, o.z + t * d.z).divideScalar(R);

    const z = zentralpunkt(bodyIndex, jdMax)!;
    const lokal = lokalePunktposition(z.breiteDeg, z.laengeDeg, 1);
    const ist = new THREE.Vector3(lokal.x, lokal.y, lokal.z).applyQuaternion(erdQuaternion(jdMax));
    expect(ist.distanceTo(soll) * R).toBeLessThan(30);
  });
});
