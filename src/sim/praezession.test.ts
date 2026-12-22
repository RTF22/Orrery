import { describe, it, expect } from 'vitest';
import { ekliptikPraezession, ekliptikDatumNachJ2000 } from './praezession';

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
