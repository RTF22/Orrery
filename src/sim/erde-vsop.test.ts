import { describe, it, expect } from 'vitest';
import fixture from './__fixtures__/erde-horizons.json';
import { TAFEL_L, TAFEL_B, TAFEL_R } from './erde-vsop-tafeln';
import { erdeVsopDatum, erdeHeliozentrischKm, AE_KM } from './erde-vsop';
import { positionAtTt, AU_KM } from './orbit';
import { bodyIndex } from '../data/index';

const GRAD = Math.PI / 180;

describe('Astronomische Einheit', () => {
  it('ist dieselbe wie AU_KM (erde-vsop importiert orbit nicht)', () => {
    expect(AE_KM).toBe(AU_KM);
  });
});

describe('Tafeln (Meeus Anhang III, Erde)', () => {
  it('haben die Gliederzahlen der gekürzten Reihe', () => {
    expect(TAFEL_L.map((t) => t.length)).toEqual([64, 34, 20, 7, 3, 1]);
    expect(TAFEL_B.map((t) => t.length)).toEqual([5, 2]);
    expect(TAFEL_R.map((t) => t.length)).toEqual([40, 10, 6, 2, 1]);
  });
});

describe('erdeVsopDatum (Meeus Beispiel 25.b, 1992-10-13 0h TD)', () => {
  const e = erdeVsopDatum(2448908.5);
  it('trifft L = 19,907372°, B = −0,000179°, R = 0,99760775 AE', () => {
    const l = ((e.laengeRad / GRAD) % 360 + 360) % 360;
    expect(l).toBeCloseTo(19.907372, 5);
    expect(e.breiteRad / GRAD).toBeCloseTo(-0.000179, 5);
    expect(e.abstandAe).toBeCloseTo(0.99760775, 7);
  });
});

describe('Erdmittelpunkt gegen JPL Horizons (1900–2050)', () => {
  const punkte = fixture.punkte as { jdTdb: number; x: number; y: number; z: number }[];
  it('enthält 25 Zeitpunkte', () => expect(punkte).toHaveLength(25));

  it('bleibt unter 500 km (Sonnenrichtung unter rund 0,7″)', () => {
    let max = 0;
    for (const p of punkte) {
      const e = erdeHeliozentrischKm(p.jdTdb);
      max = Math.max(max, Math.hypot(e.x - p.x, e.y - p.y, e.z - p.z));
    }
    console.log(`größte Abweichung Erde gegen Horizons: ${Math.round(max)} km`);
    expect(max).toBeLessThan(500);
  });

  it('liefert die Erde über positionAtTt', () => {
    const jd = punkte[10]!.jdTdb;
    const a = positionAtTt('earth', bodyIndex, jd);
    const b = erdeHeliozentrischKm(jd);
    expect(a.x).toBeCloseTo(b.x, 3);
    expect(a.y).toBeCloseTo(b.y, 3);
    expect(a.z).toBeCloseTo(b.z, 3);
  });
});
