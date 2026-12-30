import { describe, expect, it } from 'vitest';
import { logSkala } from './logSkala';

describe('logSkala', () => {
  const skala = logSkala(1, 1000);

  it('führt von der Reglerstellung zum Wert', () => {
    expect(skala.zuWert(0)).toBe(1);
    expect(skala.zuWert(1)).toBeCloseTo(1000, 9);
  });

  it('führt vom Wert zur Reglerstellung und klemmt an den Grenzen', () => {
    expect(skala.zuRegler(10)).toBeCloseTo(1 / 3, 12);
    expect(skala.zuRegler(0)).toBe(0);
    expect(skala.zuRegler(1e9)).toBe(1);
  });
});
