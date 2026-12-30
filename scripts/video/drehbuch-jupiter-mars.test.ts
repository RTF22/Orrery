import { describe, expect, it } from 'vitest';
import { bodyIndex } from '../../src/data/index';
import { ekliptikaleLaengeGrad, naechsteOpposition } from '../../src/sim/geozentrisch';
import { positionAt } from '../../src/sim/orbit';
import { dateToJd } from '../../src/sim/time';
import { JD_JUPITER_OPPOSITION, JD_MARS_OPPOSITION, ringZiel } from './einblendungen';
import { gesamtdauer } from './drehbuch';
import { zustandFuer } from './regie';
import { FOV_VERGLEICH, JD_JUPITER, JD_MARS, JD_MARS_2035, JUPITER_MARS } from './drehbuch-jupiter-mars';

const jd = (utc: string): number => dateToJd(new Date(`${utc}Z`));
const abstandKm = (id: string, t: number): number => {
  const p = positionAt(id, bodyIndex, t);
  const e = positionAt('earth', bodyIndex, t);
  return Math.hypot(p.x - e.x, p.y - e.y, p.z - e.z);
};
/** Scheibendurchmesser in Bogensekunden. */
const scheibe = (id: string, t: number): number =>
  2 * Math.asin(bodyIndex[id]!.physical.radiusKm / abstandKm(id, t)) * (180 / Math.PI) * 3600;

describe('Short Jupiter und Mars: Zahlen aus der Simulation', () => {
  it('Oppositionen am 11.02. und 19.02.2027', () => {
    expect(Math.abs(naechsteOpposition('jupiter', bodyIndex, jd('2027-01-01T00:00'))! - JD_JUPITER)).toBeLessThan(0.01);
    expect(Math.abs(naechsteOpposition('mars', bodyIndex, jd('2027-01-01T00:00'))! - JD_MARS)).toBeLessThan(0.01);
    expect([JD_JUPITER_OPPOSITION, JD_MARS_OPPOSITION]).toEqual([JD_JUPITER, JD_MARS]);
  });
  it('652 und 101 Mio. km, 3,2-mal so breit, 6,4-mal so weit', () => {
    expect(Math.round(abstandKm('jupiter', JD_JUPITER) / 1e6)).toBe(652);
    expect(Math.round(abstandKm('mars', JD_MARS) / 1e6)).toBe(101);
    expect(scheibe('jupiter', JD_JUPITER) / scheibe('mars', JD_MARS)).toBeCloseTo(3.2, 1);
    expect(abstandKm('jupiter', JD_JUPITER) / abstandKm('mars', JD_MARS)).toBeCloseTo(6.4, 1);
    expect(scheibe('jupiter', JD_JUPITER) / (FOV_VERGLEICH * 3600) * 960).toBeCloseTo(302, -1);
  });
  it('2035: 57 Mio. km und 24,6 Bogensekunden, der erdnächste Punkt', () => {
    expect(Math.abs(JD_MARS_2035 - jd('2035-09-11T14:55'))).toBeLessThan(0.001);
    expect(Math.round(abstandKm('mars', JD_MARS_2035) / 1e6)).toBe(57);
    expect(scheibe('mars', JD_MARS_2035)).toBeCloseTo(24.6, 1);
    for (const d of [-2, 2]) expect(abstandKm('mars', JD_MARS_2035 + d)).toBeGreaterThan(abstandKm('mars', JD_MARS_2035));
  });
});

describe('Short Jupiter und Mars: Bild', () => {
  const ueberholen = JUPITER_MARS.einstellungen.find((e) => e.id === 'ueberholen')!;
  const laenge = (id: string, t: number): number => ekliptikaleLaengeGrad(positionAt(id, bodyIndex, t));

  it('der Zeiger trifft beim Halt Jupiter, am Ende Mars, und der Ring folgt', () => {
    for (const [lokal, id] of [[4.6, 'jupiter'], [5.4, 'jupiter'], [6.9, 'mars'], [11.6, 'mars']] as const) {
      const t = zustandFuer(ueberholen, lokal).time.jd;
      expect(Math.abs(laenge('earth', t) - laenge(id, t)), `${lokal}`).toBeLessThan(0.3);
      expect(ringZiel(t)).toBe(id);
    }
    expect(ringZiel(zustandFuer(ueberholen, 0).time.jd)).toBeNull();
  });
  it('die Uhr steht während der Treffer und läuft sonst nie rückwärts', () => {
    expect(zustandFuer(ueberholen, 5).time.jd).toBe(JD_JUPITER);
    let davor = 0;
    for (let t = 0; t <= 11.6; t += 0.1) {
      const jetzt = zustandFuer(ueberholen, t).time.jd;
      expect(jetzt).toBeGreaterThanOrEqual(davor);
      davor = jetzt;
    }
  });
  it('dauert höchstens 45 s', () => expect(gesamtdauer(JUPITER_MARS)).toBeLessThanOrEqual(45));
  it('der Zoom endet im Bildwinkel des Vergleichs', () => {
    const fernrohr = JUPITER_MARS.einstellungen.find((e) => e.id === 'fernrohr')!;
    const geo = zustandFuer(fernrohr, fernrohr.dauer).camera['geo'] as { fovDeg: number };
    expect(geo.fovDeg).toBeCloseTo(FOV_VERGLEICH, 6);
  });
});
