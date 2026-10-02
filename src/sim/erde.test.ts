import { describe, it, expect } from 'vitest';
import fixture from './__fixtures__/sonnenpunkt-horizons.json';
import {
  sternzeitGreenwichRad, praezessionsWinkel, aequatorJ2000NachDatum, aequatorDatumNachJ2000,
  greenwichWinkelRad, ekliptikNachAequator, geografischAusEkliptik,
} from './erde';
import { positionAt } from './orbit';
import { bodyIndex } from '../data/index';
import { J2000, ttAusUtc } from './time';
import { EKLIPTIK_SCHIEFE_GRAD } from './frames';
import type { Vec3 } from './types';

const GRAD = Math.PI / 180;
const winkelDiffGrad = (a: number, b: number): number => {
  const d = (((a - b) % 360) + 540) % 360 - 180;
  return Math.abs(d);
};
const ausRaDec = (raDeg: number, decDeg: number): Vec3 => ({
  x: Math.cos(decDeg * GRAD) * Math.cos(raDeg * GRAD),
  y: Math.cos(decDeg * GRAD) * Math.sin(raDeg * GRAD),
  z: Math.sin(decDeg * GRAD),
});
const raDec = (v: Vec3): { ra: number; dec: number } => ({
  ra: ((Math.atan2(v.y, v.x) / GRAD) + 360) % 360,
  dec: Math.asin(v.z / Math.hypot(v.x, v.y, v.z)) / GRAD,
});

describe('sternzeitGreenwichRad (Meeus Kap. 12)', () => {
  it('Beispiel 12.a: 1987-04-10 0h UT ergibt 13h10m46,3668s', () => {
    expect(sternzeitGreenwichRad(2446895.5) / GRAD).toBeCloseTo(197.693195, 5);
  });
  it('Beispiel 12.b: 1987-04-10 19:21:00 UT ergibt 8h34m57,0896s', () => {
    expect(sternzeitGreenwichRad(2446896.30625) / GRAD).toBeCloseTo(128.7378734, 5);
  });
});

describe('Präzession (Meeus Kap. 21)', () => {
  it('Beispiel 21.b: θ Persei von J2000 auf 2028-11-13,19 (JDE 2462088,69)', () => {
    const v = aequatorJ2000NachDatum(ausRaDec(41.054063, 49.22775), 2462088.69);
    const { ra, dec } = raDec(v);
    expect(ra).toBeCloseTo(41.547214, 5);
    expect(dec).toBeCloseTo(49.348483, 5);
  });
  it('ist umkehrbar', () => {
    const v0 = ausRaDec(123.4, -12.3);
    const v = aequatorDatumNachJ2000(aequatorJ2000NachDatum(v0, 2470000), 2470000);
    expect(v.x).toBeCloseTo(v0.x, 12);
    expect(v.y).toBeCloseTo(v0.y, 12);
    expect(v.z).toBeCloseTo(v0.z, 12);
  });
  it('verschwindet zur Epoche J2000', () => {
    const w = praezessionsWinkel(J2000);
    expect(Math.abs(w.zeta) + Math.abs(w.z) + Math.abs(w.theta)).toBeLessThan(1e-15);
  });
});

describe('greenwichWinkelRad', () => {
  it('ist zur Epoche J2000 die Sternzeit 280,46062°', () => {
    expect(greenwichWinkelRad(J2000) / GRAD).toBeCloseTo(280.46062, 3);
  });
  it('liegt 2026 um ζ + z unter der Sternzeit des Datums (Äquinoktium J2000 statt des Datums)', () => {
    const jd = 2461315.5; // 2026-10-02 0h UT
    const w = praezessionsWinkel(ttAusUtc(jd));
    const differenz = winkelDiffGrad(sternzeitGreenwichRad(jd) / GRAD, greenwichWinkelRad(jd) / GRAD);
    expect(Math.abs(differenz - (w.zeta + w.z) / GRAD)).toBeLessThan(0.002);
  });
});

describe('ekliptikNachAequator', () => {
  it('bildet den Ekliptikpol auf Deklination 90° − ε ab', () => {
    const { dec } = raDec(ekliptikNachAequator({ x: 0, y: 0, z: 1 }));
    expect(dec).toBeCloseTo(90 - EKLIPTIK_SCHIEFE_GRAD, 9);
  });
});

interface Sonnenpunkt { jdUt: number; laengeOstDeg: number; breiteDeg: number; lichtlaufzeitMin: number }

describe('Subsolarpunkt gegen JPL Horizons', () => {
  const punkte = fixture.punkte as Sonnenpunkt[];
  it('enthält zwölf Zeitpunkte', () => expect(punkte).toHaveLength(12));

  // Herleitung der Toleranz: Der Pol bleibt fest bei J2000 (Entwurf §5.4); gegen den
  // Pol des Datums ist er um den Präzessionswinkel θ verkippt. Für einen Punkt bei
  // Deklination δ und Rektaszension α ergibt das einen Längenfehler von rund
  // θ·tan δ·sin α, höchstens rund 0,43·θ zu den Sonnenwenden (θ rund 0,145° im Jahr
  // 2026 und rund 0,195° im Jahr 2035; das sind rund 0,063° im Juni
  // 2026, 0,085° 2035). Die zwölf Stichproben liegen nicht an Sonnenwenden nach
  // 2020, der größte gemessene Wert ist 0,0475° (JD 2459000.55).
  it.each(punkte.map((p) => [p.jdUt, p] as const))('trifft JD %d auf 0,05° in der Länge', (_jd, p) => {
    const jd = p.jdUt - p.lichtlaufzeitMin / 1440;
    const erde = positionAt('earth', bodyIndex, jd);
    const zurSonne = { x: -erde.x, y: -erde.y, z: -erde.z };
    const g = geografischAusEkliptik(zurSonne, jd);
    expect(winkelDiffGrad(g.laengeDeg, p.laengeOstDeg)).toBeLessThan(0.05);
    // Breite: Pol fest bei J2000 (Entwurf §5.4); bis 2035 höchstens rund 0,2°.
    expect(Math.abs(g.breiteDeg - p.breiteDeg)).toBeLessThan(0.25);
  });
});
