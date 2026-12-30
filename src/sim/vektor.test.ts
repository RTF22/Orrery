import { describe, it, expect } from 'vitest';
import { kreuz, laenge, mal, minus, normiert, normiertGeteilt, plus, punkt } from './vektor';

const a = { x: 1, y: 2, z: 3 };
const b = { x: -4, y: 5, z: 0.5 };

describe('Vektorrechnung', () => {
  it('rechnet Summe, Differenz und Vielfaches', () => {
    expect(plus(a, b)).toEqual({ x: -3, y: 7, z: 3.5 });
    expect(minus(a, b)).toEqual({ x: 5, y: -3, z: 2.5 });
    expect(mal(a, -2)).toEqual({ x: -2, y: -4, z: -6 });
  });

  it('rechnet Skalarprodukt, Kreuzprodukt und Länge', () => {
    expect(punkt(a, b)).toBe(7.5);
    expect(kreuz({ x: 1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 })).toEqual({ x: 0, y: 0, z: 1 });
    expect(punkt(kreuz(a, b), a)).toBeCloseTo(0, 12);
    expect(laenge({ x: 2, y: 3, z: 6 })).toBe(7);
  });

  it('normiert auf Länge 1, mit Kehrwert oder Division', () => {
    const l = laenge(a);
    expect(normiert(a)).toEqual({ x: a.x * (1 / l), y: a.y * (1 / l), z: a.z * (1 / l) });
    expect(normiertGeteilt(a)).toEqual({ x: a.x / l, y: a.y / l, z: a.z / l });
  });

  it('lässt den Nullvektor stehen', () => {
    const null0 = { x: 0, y: 0, z: 0 };
    expect(normiert(null0)).toEqual(null0);
    expect(normiertGeteilt(null0)).toEqual(null0);
  });
});
