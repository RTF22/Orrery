import { describe, it, expect } from 'vitest';
import { bisektion, goldenerSchnitt } from './suche';

/** Zählt die Aufrufe und hält die ausgewerteten Stellen fest. */
function gezaehlt<T>(f: (x: number) => T): { f: (x: number) => T; stellen: number[] } {
  const stellen: number[] = [];
  return { f: (x) => { stellen.push(x); return f(x); }, stellen };
}

describe('goldenerSchnitt', () => {
  it('findet das Minimum einer Parabel', () => {
    expect(goldenerSchnitt((x) => (x - 2) ** 2, 0, 5, 1e-7)).toBeCloseTo(2, 6);
  });

  it('wertet je Schritt genau eine neue Stelle aus', () => {
    const zaehler = gezaehlt((x) => (x - 2) ** 2);
    goldenerSchnitt(zaehler.f, 0, 5, 1e-7);
    // Jeder Schritt verkürzt das Intervall auf das 0,618-Fache; davor stehen die beiden Startpunkte.
    const schritte = Math.ceil(Math.log(1e-7 / 5) / Math.log((Math.sqrt(5) - 1) / 2));
    expect(zaehler.stellen).toHaveLength(schritte + 2);
  });
});

describe('bisektion', () => {
  it('findet die Grenze, wenn innen links liegt', () => {
    expect(bisektion((x) => x < 3, 0, 10, 1e-9)).toBeCloseTo(3, 8);
  });

  it('findet die Grenze, wenn innen rechts liegt', () => {
    expect(bisektion((x) => x > 3, 10, 0, 1e-9)).toBeCloseTo(3, 8);
  });

  it('wertet je Halbierung eine Stelle aus, die Endpunkte nicht', () => {
    const zaehler = gezaehlt((x) => x < 3);
    bisektion(zaehler.f, 0, 10, 1e-9);
    expect(zaehler.stellen).toHaveLength(Math.ceil(Math.log2(10 / 1e-9)));
    expect(zaehler.stellen).not.toContain(0);
    expect(zaehler.stellen).not.toContain(10);
  });
});
