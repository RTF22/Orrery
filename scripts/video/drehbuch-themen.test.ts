import { describe, expect, it } from 'vitest';
import { bodyIndex } from '../../src/data/index';
import { positionAt } from '../../src/sim/orbit';
import { dateToJd } from '../../src/sim/time';
import {
  CERES_BLICK, JD_ABBRUCH, JD_BEI_DER_SONNE, JD_ENTDECKT, JD_GEFUNDEN, JD_MORGEN_BIS, JD_MORGEN_VON, JD_OPPOSITION, JD_VENUS,
} from './drehbuch-themen';
import { ceres1801 } from './einblendungen-ceres';
import { VENUS_HOECHSTENS_GRAD, venusAmMorgen, venusDraufsicht, venusPhase } from './einblendungen-themen';

const jd = (utc: string): number => dateToJd(new Date(`${utc}Z`));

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
    expect(venusPhase(JD_VENUS)).toBeCloseTo(0.51, 2);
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

const grad = (y: number, x: number): number => ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
/** Winkel zwischen Sonne und Ceres, von der Erde aus. */
function vonDerSonne(t: number): number {
  const c = ceres1801(t);
  const e = positionAt('earth', bodyIndex, t);
  const g = { x: c.x - e.x, y: c.y - e.y, z: c.z - e.z };
  const cos = -(g.x * e.x + g.y * e.y + g.z * e.z) / (Math.hypot(g.x, g.y, g.z) * Math.hypot(e.x, e.y, e.z));
  return (Math.acos(cos) * 180) / Math.PI;
}

describe('Short Ceres: Daten und Lagen', () => {
  it('heliozentrische Länge wie bei JPL Horizons am 1.1., 11.2. und 31.12.1801', () => {
    for (const [datum, t, laenge] of [
      ['1801-01-01', JD_ENTDECKT, 71.59], ['1801-02-11', JD_ABBRUCH, 80.73], ['1801-12-31', JD_GEFUNDEN, 159.65],
    ] as const) {
      expect(t, datum).toBeCloseTo(jd(`${datum}T00:00`), 6);
      const c = ceres1801(t);
      expect(Math.abs(grad(c.y, c.x) - laenge), datum).toBeLessThan(0.1);
    }
  });
  it('41 Tage beobachtet; im Juli 1801 steht Ceres am Himmel bei der Sonne', () => {
    expect(JD_ABBRUCH - JD_ENTDECKT).toBe(41);
    expect(vonDerSonne(JD_BEI_DER_SONNE)).toBeLessThan(6);
  });
  it('die Spur vom Januar 1801 liegt im Himmelsbild (16° hoch, 9° breit)', () => {
    for (let t = JD_ENTDECKT; t <= JD_ABBRUCH; t += 1) {
      const c = ceres1801(t);
      const e = positionAt('earth', bodyIndex, t);
      const l = grad(c.y - e.y, c.x - e.x);
      const b = (Math.atan2(c.z - e.z, Math.hypot(c.x - e.x, c.y - e.y)) * 180) / Math.PI;
      expect(Math.abs(l - CERES_BLICK.laengeDeg)).toBeLessThan(3);
      expect(Math.abs(b - CERES_BLICK.breiteDeg)).toBeLessThan(3);
    }
  });
  it('am 7.1.2027 steht Ceres der Sonne gegenüber (rund 172°)', () => {
    const c = positionAt('ceres', bodyIndex, JD_OPPOSITION);
    const e = positionAt('earth', bodyIndex, JD_OPPOSITION);
    expect(Math.abs(grad(c.y, c.x) - grad(e.y, e.x))).toBeLessThan(1);
    expect(Math.round(JD_OPPOSITION - jd('2027-01-07T12:00'))).toBe(0);
  });
});
