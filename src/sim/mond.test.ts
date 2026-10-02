import { describe, it, expect } from 'vitest';
import fixture from './__fixtures__/mond-horizons.json';
import { TAFEL_47A, TAFEL_47B } from './mond-tafeln';
import { mondEkliptikDatum, ekliptikPraezession, ekliptikDatumNachJ2000, mondGeozentrischKm } from './mond';
import { positionAtTt, bahnellipseRelativKm, ellipsenStuetzen, positionAt } from './orbit';
import { bodyIndex } from '../data/index';
import { utcAusTt } from './time';
import type { Vec3 } from './types';

const GRAD = Math.PI / 180;
const winkel = (v: Vec3) => ({
  l: Math.atan2(v.y, v.x),
  b: Math.asin(v.z / Math.hypot(v.x, v.y, v.z)),
  r: Math.hypot(v.x, v.y, v.z),
});

describe('Tafeln 47.A und 47.B', () => {
  it('haben je 60 Zeilen', () => {
    expect(TAFEL_47A).toHaveLength(60);
    expect(TAFEL_47B).toHaveLength(60);
  });
  it('beginnen mit den größten Gliedern', () => {
    expect(TAFEL_47A[0]).toEqual([0, 0, 1, 0, 6288774, -20905355]);
    expect(TAFEL_47A[1]).toEqual([2, 0, -1, 0, 1274027, -3699111]);
    expect(TAFEL_47B[0]).toEqual([0, 0, 0, 1, 5128122]);
  });
});

describe('mondEkliptikDatum (Meeus Beispiel 47.a, 1992-04-12 0h TD)', () => {
  const m = mondEkliptikDatum(2448724.5);
  it('trifft die Summen Σl, Σb, Σr auf eine Einheit', () => {
    expect(Math.abs(m.summeL - -1127527)).toBeLessThanOrEqual(1);
    expect(Math.abs(m.summeB - -3229126)).toBeLessThanOrEqual(1);
    expect(Math.abs(m.summeR - -16590875)).toBeLessThanOrEqual(1);
  });
  it('trifft λ = 133,162655°, β = −3,229126°, Δ = 368 409,7 km', () => {
    expect(m.laengeGrad).toBeCloseTo(133.162655, 6);
    expect(m.breiteGrad).toBeCloseTo(-3.229126, 6);
    expect(m.abstandKm).toBeCloseTo(368409.7, 1);
  });
});

describe('ekliptikPraezession (Meeus Kap. 21)', () => {
  it('ist umkehrbar (J2000 → 2040 → J2000)', () => {
    const hin = ekliptikPraezession(200.5, 4.2, 0, 0.4);
    const zurueck = ekliptikPraezession(hin.laengeGrad, hin.breiteGrad, 0.4, -0.4);
    expect(zurueck.laengeGrad).toBeCloseTo(200.5, 8);
    expect(zurueck.breiteGrad).toBeCloseTo(4.2, 8);
  });
  it('verschiebt einen Punkt der Ekliptik um die allgemeine Präzession p (5029,0966″ je Jahrhundert)', () => {
    const T = 0.2675; // Herbst 2026
    const r = ekliptikDatumNachJ2000(100, 0, 2451545 + T * 36525);
    expect(Math.abs((100 - r.laengeGrad) * 3600 - 5029.0966 * T)).toBeLessThan(1);
  });
});

describe('Mond gegen JPL Horizons (geozentrisch, Ekliptik J2000)', () => {
  const punkte = fixture.mond as { jdTdb: number; x: number; y: number; z: number }[];
  it('enthält 26 Zeitpunkte', () => expect(punkte).toHaveLength(26));

  it('bleibt unter 15″ in Länge, 5″ in Breite und 30 km in der Entfernung', () => {
    let maxL = 0, maxB = 0, maxR = 0;
    for (const p of punkte) {
      const soll = winkel(p);
      const ist = winkel(mondGeozentrischKm(p.jdTdb));
      const dl = Math.atan2(Math.sin(ist.l - soll.l), Math.cos(ist.l - soll.l)) * Math.cos(soll.b);
      maxL = Math.max(maxL, Math.abs(dl) / GRAD * 3600);
      maxB = Math.max(maxB, Math.abs(ist.b - soll.b) / GRAD * 3600);
      maxR = Math.max(maxR, Math.abs(ist.r - soll.r));
    }
    console.table([{ 'Länge [″]': maxL.toFixed(2), 'Breite [″]': maxB.toFixed(2), 'Entfernung [km]': maxR.toFixed(1) }]);
    expect(maxL).toBeLessThan(15);
    expect(maxB).toBeLessThan(5);
    expect(maxR).toBeLessThan(30);
  });

  it('liefert den Mond über positionAtTt relativ zur Erde', () => {
    const jd = punkte[3]!.jdTdb;
    const mond = positionAtTt('moon', bodyIndex, jd);
    const erde = positionAtTt('earth', bodyIndex, jd);
    const soll = mondGeozentrischKm(jd);
    expect(mond.x - erde.x).toBeCloseTo(soll.x, 3);
    expect(mond.y - erde.y).toBeCloseTo(soll.y, 3);
    expect(mond.z - erde.z).toBeCloseTo(soll.z, 3);
  });
});

describe('Mond und gezeichnete Bahnlinie (Prüfschwerpunkt 3)', () => {
  it('bleibt über einen Monat näher als 10 000 km an der mittleren Ellipse', () => {
    const stuetzen = ellipsenStuetzen(720);
    const ziel = new Float64Array(721 * 3);
    let max = 0;
    for (let h = 0; h <= 30 * 24; h += 6) {
      const jd = utcAusTt(2461315.5) + h / 24;
      bahnellipseRelativKm('moon', bodyIndex, jd, stuetzen, ziel);
      const m = positionAt('moon', bodyIndex, jd);
      const e = positionAt('earth', bodyIndex, jd);
      const rel = { x: m.x - e.x, y: m.y - e.y, z: m.z - e.z };
      let min = Infinity;
      for (let i = 0; i < 721; i++) {
        min = Math.min(min, Math.hypot(rel.x - ziel[i * 3]!, rel.y - ziel[i * 3 + 1]!, rel.z - ziel[i * 3 + 2]!));
      }
      max = Math.max(max, min);
    }
    console.log(`größter Abstand Mond–Bahnlinie über 30 Tage: ${Math.round(max)} km`);
    expect(max).toBeLessThan(10000);
  });
});
