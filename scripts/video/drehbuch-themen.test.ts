import { describe, expect, it } from 'vitest';
import { bodyIndex } from '../../src/data/index';
import { positionAt } from '../../src/sim/orbit';
import { dateToJd, lichtlaufzeitTage } from '../../src/sim/time';
import {
  CERES_BLICK, EUROPA_UMLAUF_TAGE, JD_DOPPEL, JD_IO_MITTE, KANTE_HOEHE_GRAD, themenShorts, JD_ABBRUCH, JD_BEI_DER_SONNE, JD_ENTDECKT, JD_GEFUNDEN, JD_MORGEN_BIS, JD_MORGEN_VON, JD_OPPOSITION, JD_VENUS,
} from './drehbuch-themen';
import { ceres1801 } from './einblendungen-ceres';
import { ABFALL_TEXT, ioHelligkeit, ioLicht, runden, schattenAufJupiter } from './einblendungen-jupiter';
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

const abstandKm = (a: string, b: string, t: number): number => {
  const p = positionAt(a, bodyIndex, t);
  const q = positionAt(b, bodyIndex, t);
  return Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z);
};

describe('Short Doppelschatten: 9. Januar 2027', () => {
  /** An der Erde kommt das Bild um die Lichtlaufzeit nach der Uhr der Simulation an. */
  const anDerErde = (t: number): number => t + lichtlaufzeitTage(abstandKm('jupiter', 'earth', t));
  const beide = (t: number): boolean => schattenAufJupiter('io', t) !== null && schattenAufJupiter('europa', t) !== null;

  it('beide Schatten liegen an der Erde von etwa 05:57 bis 07:14 UTC auf der Scheibe (IMCCE), höchstens 20 Minuten daneben', () => {
    let von = 0;
    let bis = 0;
    for (let t = JD_DOPPEL - 0.1; t < JD_DOPPEL + 0.1; t += 1 / 1440) {
      if (!beide(t)) continue;
      von ||= t;
      bis = t;
    }
    expect(Math.abs(anDerErde(von) - jd('2027-01-09T05:57')) * 1440).toBeLessThan(20);
    expect(Math.abs(anDerErde(bis) - jd('2027-01-09T07:14')) * 1440).toBeLessThan(3);
  });
  it.each(['de', 'en'] as const)('alle Bilder auf Jupiter zeigen beide Schatten (%s)', (sprache) => {
    for (const e of themenShorts(sprache)['thema-doppelschatten']!.einstellungen) {
      if (e.id === 'selbst' || e.einblendung === 'mondtakt') continue;
      for (const p of e.zeit!) expect(beide(p.jd), `${e.id} bei ${p.t}`).toBe(true);
    }
  });
  it('Europa braucht fast genau doppelt so lange wie Io, die Wiederkehr rund dreieinhalb Tage', () => {
    expect(EUROPA_UMLAUF_TAGE / 1.769138).toBeCloseTo(2, 1);
    expect(EUROPA_UMLAUF_TAGE).toBeCloseTo(3.5, 0);
    expect([runden('io', JD_DOPPEL - EUROPA_UMLAUF_TAGE), runden('europa', JD_DOPPEL - EUROPA_UMLAUF_TAGE)]).toEqual([0, 0]);
    expect([runden('io', JD_DOPPEL), runden('europa', JD_DOPPEL)]).toEqual([2, 1]);
    expect(beide(JD_DOPPEL - EUROPA_UMLAUF_TAGE)).toBe(true);
  });
});

describe('Short Mondschatten: Ganymeds Schatten auf Io am 15. Januar 2027', () => {
  it('am tiefsten an der Erde nahe 04:03 UTC; die App kommt auf rund 54 Prozent, gezeigt werden die 70 des Textes', () => {
    let tiefste = 1;
    let wann = 0;
    for (let t = JD_IO_MITTE - 0.02; t < JD_IO_MITTE + 0.02; t += 0.25 / 1440) {
      const f = ioLicht(t);
      if (f < tiefste) [tiefste, wann] = [f, t];
    }
    expect(1 - tiefste).toBeCloseTo(0.54, 1);
    expect(1 - ioHelligkeit(wann)).toBeCloseTo(ABFALL_TEXT, 2);
    const anDerErde = wann + lichtlaufzeitTage(abstandKm('io', 'earth', wann));
    expect(Math.abs(anDerErde - jd('2027-01-15T04:03')) * 1440).toBeLessThan(6);
  });
  it('vor und nach dem Durchgang volles Licht', () => {
    expect(ioHelligkeit(JD_IO_MITTE - 6 / 1440)).toBeGreaterThan(0.98);
    expect(ioHelligkeit(JD_IO_MITTE + 6 / 1440)).toBeGreaterThan(0.98);
  });
  it('am Ende der Kamerafahrt steht der Blick nahe der Bahnebene (unter einem halben Grad)', () => {
    const t = JD_IO_MITTE;
    const j = positionAt('jupiter', bodyIndex, t);
    const rel = (dt: number) => {
      const m = positionAt('io', bodyIndex, t + dt);
      const k = positionAt('jupiter', bodyIndex, t + dt);
      return { x: m.x - k.x, y: m.y - k.y, z: m.z - k.z };
    };
    const [a, b] = [rel(0), rel(0.4)];
    const n = { x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x };
    // Kamera in Sonnenrichtung, um KANTE_HOEHE_GRAD über der Ekliptik.
    const az = Math.atan2(-j.y, -j.x);
    const el = (KANTE_HOEHE_GRAD * Math.PI) / 180;
    const k = { x: Math.cos(el) * Math.cos(az), y: Math.cos(el) * Math.sin(az), z: Math.sin(el) };
    const gegen = Math.asin(Math.abs(n.x * k.x + n.y * k.y + n.z * k.z) / Math.hypot(n.x, n.y, n.z)) * 180 / Math.PI;
    expect(gegen).toBeLessThan(0.5);
  });
});
