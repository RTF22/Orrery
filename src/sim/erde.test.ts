import { describe, it, expect } from 'vitest';
import fixture from './__fixtures__/sonnenpunkt-horizons.json';
import {
  sternzeitGreenwichRad, praezessionsWinkel, aequatorJ2000NachDatum, aequatorDatumNachJ2000,
  greenwichWinkelRad, ekliptikNachAequator, geografischAusEkliptik,
  geodaetischeBreiteGrad, erdAchsenEkliptik, inErdfest,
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

describe('Subsolarpunkt gegen JPL Horizons (Pol des Datums)', () => {
  const punkte = fixture.punkte as Sonnenpunkt[];
  it('enthält zwölf Zeitpunkte', () => expect(punkte).toHaveLength(12));
  // Pol und Nullmeridian folgen jetzt der Präzession; übrig bleiben Nutation
  // (bis rund 0,005°), UT1 − UTC (bis rund 0,004°) und die jährliche
  // Aberration in Horizons' scheinbaren Werten (bis rund 0,006°).
  it.each(punkte.map((p) => [p.jdUt, p] as const))('trifft JD %d auf 0,015°', (_jd, p) => {
    const jd = p.jdUt - p.lichtlaufzeitMin / 1440;
    const erde = positionAt('earth', bodyIndex, jd);
    const g = geografischAusEkliptik({ x: -erde.x, y: -erde.y, z: -erde.z }, jd);
    expect(winkelDiffGrad(g.laengeDeg, p.laengeOstDeg)).toBeLessThan(0.015);
    expect(Math.abs(geodaetischeBreiteGrad(g.breiteDeg) - p.breiteDeg)).toBeLessThan(0.015);
  });
});

describe('erdAchsenEkliptik und inErdfest', () => {
  it('liefert drei senkrechte Einheitsvektoren, rechtshändig (osten = nordpol × nullmeridian)', () => {
    const a = erdAchsenEkliptik(2461619.95);
    const dot = (u: Vec3, v: Vec3) => u.x * v.x + u.y * v.y + u.z * v.z;
    expect(dot(a.nordpol, a.nullmeridian)).toBeCloseTo(0, 12);
    expect(dot(a.nordpol, a.osten)).toBeCloseTo(0, 12);
    expect(dot(a.nullmeridian, a.osten)).toBeCloseTo(0, 12);
    const kreuz = {
      x: a.nordpol.y * a.nullmeridian.z - a.nordpol.z * a.nullmeridian.y,
      y: a.nordpol.z * a.nullmeridian.x - a.nordpol.x * a.nullmeridian.z,
      z: a.nordpol.x * a.nullmeridian.y - a.nordpol.y * a.nullmeridian.x,
    };
    expect(kreuz.x).toBeCloseTo(a.osten.x, 12);
    expect(kreuz.y).toBeCloseTo(a.osten.y, 12);
    expect(kreuz.z).toBeCloseTo(a.osten.z, 12);
  });
  it('kippt den Pol 2026 um den Präzessionswinkel θ (rund 0,145°) gegen J2000', () => {
    const a = erdAchsenEkliptik(2461315.5);
    const polJ2000 = { x: 0, y: Math.sin(EKLIPTIK_SCHIEFE_GRAD * GRAD), z: Math.cos(EKLIPTIK_SCHIEFE_GRAD * GRAD) };
    const winkel = Math.acos(a.nordpol.x * polJ2000.x + a.nordpol.y * polJ2000.y + a.nordpol.z * polJ2000.z) / GRAD;
    expect(winkel).toBeGreaterThan(0.13);
    expect(winkel).toBeLessThan(0.16);
  });
  it('bildet den Nullmeridian auf (1, 0, 0) ab', () => {
    const jd = 2461619.95;
    const f = inErdfest(erdAchsenEkliptik(jd).nullmeridian, jd);
    expect(f.x).toBeCloseTo(1, 12);
    expect(f.y).toBeCloseTo(0, 12);
    expect(f.z).toBeCloseTo(0, 12);
  });
});

describe('geodaetischeBreiteGrad (WGS84)', () => {
  it('ist am Äquator und am Pol gleich der geozentrischen', () => {
    expect(geodaetischeBreiteGrad(0)).toBeCloseTo(0, 12);
    expect(geodaetischeBreiteGrad(90)).toBeCloseTo(90, 9);
  });
  it('liegt bei 45° rund 0,192° über der geozentrischen', () => {
    expect(geodaetischeBreiteGrad(45) - 45).toBeCloseTo(0.192, 3);
  });
});
