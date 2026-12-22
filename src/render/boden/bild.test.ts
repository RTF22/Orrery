import { describe, it, expect } from 'vitest';
import { bodyIndex } from '../../data/index';
import { DEFAULT_STATE } from '../../store';
import { gezeigtesBild, himmelslicht, mondlage } from './bild';
import { bodenPlan } from './regie';

const SOFI = 'sofi-2026-08-12';

describe('himmelslicht', () => {
  it('ist am Tag hell, bei 80 % Bedeckung kaum schwächer, in der Totalität Nacht mit Korona', () => {
    expect(himmelslicht(1)).toMatchObject({ tag: 1 });
    expect(himmelslicht(0.2).tag).toBeGreaterThan(0.8);
    expect(himmelslicht(0)).toMatchObject({ tag: 0, nacht: 1, korona: 1, blendung: 0 });
  });
  it('kennt die Nacht: unter dem Horizont kein Taghimmel, darüber unverändert', () => {
    expect(himmelslicht(1, 0.5)).toEqual(himmelslicht(1));
    expect(himmelslicht(1, -4).tag).toBeLessThan(0.8);
    expect(himmelslicht(1, -9.3).tag).toBeLessThan(0.15);
    expect(himmelslicht(1, -30).tag).toBe(0);
    let vorher = himmelslicht(1, 2).tag;
    for (let h = 2; h > -15; h -= 0.05) {
      const { tag } = himmelslicht(1, h);
      expect(Math.abs(tag - vorher)).toBeLessThan(0.02);
      vorher = tag;
    }
  });
  it('ändert sich ohne Sprung und in einer Richtung', () => {
    let vorher = himmelslicht(0);
    for (let e = -10; e <= 0; e += 0.02) {
      const l = himmelslicht(10 ** e);
      expect(l.tag).toBeGreaterThanOrEqual(vorher.tag);
      expect(l.nacht).toBeLessThanOrEqual(vorher.nacht);
      expect(Math.abs(l.tag - vorher.tag)).toBeLessThan(0.02);
      expect(Math.abs(l.korona - vorher.korona)).toBeLessThan(0.02);
      vorher = l;
    }
  });
});

describe('mondlage', () => {
  it('bringt den Mond von rechts und deckt die Sonne in der Totalität ganz', () => {
    const p = bodenPlan(SOFI)!;
    expect(mondlage(bodyIndex, p.ort, p.kontakte.c1!).x).toBeGreaterThan(1);
    expect(mondlage(bodyIndex, p.ort, p.kontakte.c4!).x).toBeLessThan(-1);
    const m = mondlage(bodyIndex, p.ort, p.kontakte.max);
    expect(Math.hypot(m.x, m.y) + 1).toBeLessThan(m.radius);
  });
});

describe('gezeigtesBild', () => {
  const zustand = (ansicht: 'boden' | 'all', blick: { seitDeg: number; hochDeg: number; fovDeg: number } | null) => {
    const s = structuredClone(DEFAULT_STATE);
    const p = bodenPlan(SOFI)!;
    s.time.jd = p.kontakte.max;
    s.ui.ereignis = { kennung: SOFI, stopJd: null, ansicht, blick, tempoDavor: null };
    return s;
  };
  it('gibt es nur vom Boden aus', () => {
    expect(gezeigtesBild(zustand('all', null), 1.6, false)).toBeNull();
    expect(gezeigtesBild(structuredClone(DEFAULT_STATE), 1.6, false)).toBeNull();
    expect(gezeigtesBild(zustand('boden', null), 1.6, false)!.bild.fovDeg).toBeGreaterThan(3);
  });
  it('folgt mit eigenem Blick der Sonne und bleibt in der Totalität ohne Filter', () => {
    const { bild, plan } = gezeigtesBild(zustand('boden', { seitDeg: 0, hochDeg: 0, fovDeg: 3 }), 1.6, false)!;
    expect(bild.filter).toBe(0);
    const s = zustand('boden', { seitDeg: 0, hochDeg: 0, fovDeg: 3 });
    s.time.jd = plan.kontakte.c1!;
    const frueh = gezeigtesBild(s, 1.6, false)!.bild;
    expect(frueh.filter).toBe(1);
    expect(frueh.azimutDeg).not.toBeCloseTo(bild.azimutDeg, 1);
  });
});
