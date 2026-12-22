import { describe, it, expect } from 'vitest';
import { bodyIndex } from '../../data/index';
import { EREIGNISSE, istSonnenfinsternis } from '../../data/ereignisse';
import { mondlage } from './bild';
import { bodenPlan } from './regie';
import { LICHTQUELLEN, perlen, randprofil, RAND_HOEHE, restlicht } from './mondrand';

const S = 1 / 86400;

describe('Mondrand', () => {
  it('bleibt zwischen Tal und Berg, rund 2″ hoch und nutzt die Spanne', () => {
    const werte = Array.from({ length: 3600 }, (_, i) => randprofil((i / 3600) * 2 * Math.PI));
    expect(Math.min(...werte)).toBeLessThan(0.08);
    expect(Math.max(...werte)).toBeGreaterThan(0.92);
    expect(RAND_HOEHE * 932).toBeGreaterThan(1);
    expect(RAND_HOEHE * 932).toBeLessThan(2.05);
  });

  const totale = EREIGNISSE.filter(istSonnenfinsternis).map((e) => bodenPlan(e.kennung)!).filter((p) => p.art === 'total');
  it.each(totale.map((p) => [p.kennung, p] as const))('%s: 1 bis 5 Perlen, zuletzt ein Diamant, dann dunkel', (_k, p) => {
    for (const [kontakt, richtung] of [[p.kontakte.c2!, -1], [p.kontakte.c3!, 1]] as const) {
      let letzte = 0;
      let mehrere = 0;
      let dunkelAb = Infinity;
      for (let t = 6; t >= -1; t -= 0.1) {
        const n = perlen(mondlage(bodyIndex, p.ort, kontakt + richtung * t * S));
        expect(n).toBeLessThanOrEqual(5);
        if (n > 0) { letzte = n; dunkelAb = t; }
        if (n >= 2 && n <= 5) mehrere++;
      }
      expect(letzte).toBe(1);
      expect(mehrere).toBeGreaterThan(3);
      expect(Math.abs(dunkelAb)).toBeLessThan(3);
    }
  });
});

describe('restlicht', () => {
  const ziel = new Float32Array(3 * LICHTQUELLEN);
  it('ist ohne Bedeckung 1, bei halber Überdeckung wie die Kreisflächen, in der Totalität 0', () => {
    expect(restlicht({ x: 3, y: 0, radius: 1, drehung: 0 }, ziel)).toBeCloseTo(1, 1);
    // Gleiche Scheiben im Abstand des Radius: bedeckt 2/3 − √3/(2π) = 0,391.
    expect(restlicht({ x: 0, y: 1, radius: 1, drehung: 0 }, ziel)).toBeCloseTo(0.609, 1);
    expect(restlicht({ x: 0.01, y: 0, radius: 1.04, drehung: 0 }, ziel)).toBe(0);
  });
  it('sieht den Ring einer ringförmigen Finsternis', () => {
    expect(restlicht({ x: 0, y: 0, radius: 0.95, drehung: 0 }, ziel)).toBeCloseTo(1 - 0.95 ** 2, 2);
  });
});
