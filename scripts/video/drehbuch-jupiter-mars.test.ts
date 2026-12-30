import { describe, expect, it } from 'vitest';
import { bodyIndex } from '../../src/data/index';
import { ekliptikaleLaengeGrad, naechsteOpposition } from '../../src/sim/geozentrisch';
import { positionAt } from '../../src/sim/orbit';
import { dateToJd } from '../../src/sim/time';
import { JD_JUPITER_OPPOSITION, JD_MARS_OPPOSITION, ringZiel } from './einblendungen';
import { zustandFuer } from './regie';
import { FOV_VERGLEICH, JD_JUPITER, JD_MARS, JD_MARS_2018, JUPITER_MARS } from './drehbuch-jupiter-mars';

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
  it('2018: 58 Mio. km; erst 2035 wieder so nah', () => {
    expect(Math.abs(JD_MARS_2018 - jd('2018-07-31T08:10'))).toBeLessThan(0.001);
    const damals = abstandKm('mars', JD_MARS_2018);
    expect(Math.round(damals / 1e6)).toBe(58);
    let naechste = Infinity;
    for (let t = jd('2019-01-01T00:00'); t < jd('2035-01-01T00:00'); t += 1) naechste = Math.min(naechste, abstandKm('mars', t));
    expect(naechste).toBeGreaterThan(damals * 1.05);
    let im2035 = Infinity;
    for (let t = jd('2035-08-01T00:00'); t < jd('2035-11-01T00:00'); t += 0.25) im2035 = Math.min(im2035, abstandKm('mars', t));
    expect(im2035).toBeLessThan(damals);
  });
});

describe('Short Jupiter und Mars: Bild', () => {
  const ueberholen = JUPITER_MARS.einstellungen.find((e) => e.id === 'ueberholen')!;
  const laenge = (id: string, t: number): number => ekliptikaleLaengeGrad(positionAt(id, bodyIndex, t));

  it('der Zeiger trifft beim Halt Jupiter, am Ende Mars, und der Ring folgt', () => {
    for (const [lokal, id] of [[4.8, 'jupiter'], [6, 'jupiter'], [8.2, 'mars'], [12, 'mars']] as const) {
      const t = zustandFuer(ueberholen, lokal).time.jd;
      expect(Math.abs(laenge('earth', t) - laenge(id, t)), `${lokal}`).toBeLessThan(0.3);
      expect(ringZiel(t)).toBe(id);
    }
    expect(ringZiel(zustandFuer(ueberholen, 0).time.jd)).toBeNull();
  });
  it('die Uhr steht während der Treffer und läuft sonst nie rückwärts', () => {
    expect(zustandFuer(ueberholen, 5.4).time.jd).toBe(JD_JUPITER);
    let davor = 0;
    for (let t = 0; t <= 12; t += 0.1) {
      const jetzt = zustandFuer(ueberholen, t).time.jd;
      expect(jetzt).toBeGreaterThanOrEqual(davor);
      davor = jetzt;
    }
  });
  it('der Zoom endet im Bildwinkel des Vergleichs', () => {
    const fernrohr = JUPITER_MARS.einstellungen.find((e) => e.id === 'fernrohr')!;
    const geo = zustandFuer(fernrohr, fernrohr.dauer).camera['geo'] as { fovDeg: number };
    expect(geo.fovDeg).toBeCloseTo(FOV_VERGLEICH, 6);
  });
});
