import { describe, expect, it } from 'vitest';
import { bodyIndex } from '../../src/data/index';
import { positionAt } from '../../src/sim/orbit';
import { dateToJd } from '../../src/sim/time';
import { JD_MORGEN_BIS, JD_MORGEN_VON, JD_VENUS } from './drehbuch-themen';
import { VENUS_HOECHSTENS_GRAD, venusAmMorgen, venusDraufsicht } from './einblendungen-themen';

const jd = (utc: string): number => dateToJd(new Date(`${utc}Z`));

/** Beleuchteter Anteil der Venusscheibe, von der Erde aus. */
function beleuchtet(t: number): number {
  const v = positionAt('venus', bodyIndex, t);
  const e = positionAt('earth', bodyIndex, t);
  const zurErde = { x: e.x - v.x, y: e.y - v.y, z: e.z - v.z };
  const cos = -(v.x * zurErde.x + v.y * zurErde.y + v.z * zurErde.z)
    / (Math.hypot(v.x, v.y, v.z) * Math.hypot(zurErde.x, zurErde.y, zurErde.z));
  return (1 + cos) / 2;
}

describe('Short Venus: Zahlen aus der Simulation', () => {
  it('Elongation am 03.01.2027 rund 47°, die Venus steht westlich (im Bild rechts) der Sonne', () => {
    const d = venusDraufsicht(jd('2027-01-03T12:00'));
    expect(d.elongationGrad).toBeCloseTo(47, 0);
    expect(d.venus.x).toBeGreaterThan(d.sonne.x);
  });
  it('nie weiter als 48 Grad, über fünf synodische Umläufe auch beinahe so weit', () => {
    let weiteste = 0;
    for (let t = JD_VENUS - 1460; t <= JD_VENUS + 1460; t += 1) weiteste = Math.max(weiteste, venusDraufsicht(t).elongationGrad);
    expect(weiteste).toBeLessThanOrEqual(VENUS_HOECHSTENS_GRAD);
    expect(weiteste).toBeGreaterThan(46.5);
  });
  it('am 05.01.2027 halb beleuchtet', () => {
    expect(JD_VENUS).toBeCloseTo(jd('2027-01-05T06:00'), 6);
    expect(beleuchtet(JD_VENUS)).toBeCloseTo(0.5, 1);
  });
  it('im Morgenbild im Südosten über dem Horizont, die Sonne noch darunter', () => {
    for (const t of [JD_MORGEN_VON, JD_MORGEN_BIS]) {
      const v = venusAmMorgen(t);
      expect(v.azimutDeg).toBeGreaterThan(112.5);
      expect(v.azimutDeg).toBeLessThan(157.5);
      expect(v.hoeheDeg).toBeGreaterThan(8);
      expect(v.sonneHoeheDeg).toBeLessThan(-6);
    }
  });
});
