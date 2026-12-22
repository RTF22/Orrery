import { beforeEach, describe, expect, it } from 'vitest';
import { useStore, DEFAULT_STATE } from '../../store';
import { gezeigtesBild } from './bild';
import { bildMerken, bodenFolgen, bodenGilt, bodenSchwenken, bodenZoomen } from './blick';
import { bodenPlan } from './regie';

const SOFI = 'sofi-2026-08-12';
const plan = bodenPlan(SOFI)!;
const blick = () => useStore.getState().ui.ereignis!.blick!;
const bild = () => gezeigtesBild(useStore.getState(), 1.6, false)!.bild;

beforeEach(() => {
  const s = structuredClone(DEFAULT_STATE);
  s.time.jd = plan.kontakte.max;
  s.ui.ereignis = { kennung: SOFI, stopJd: plan.stopJd, ansicht: 'boden', blick: null, tempoDavor: null };
  useStore.getState().replaceAll(s);
  bildMerken(bild(), s.time.jd);
});

describe('eigener Blick vom Boden', () => {
  it('beginnt beim gezeigten Bild und schwenkt nach Bildwinkel', () => {
    const vorher = bild();
    bodenSchwenken(0, 0.1);
    expect(bild().hoeheDeg).toBeCloseTo(vorher.hoeheDeg + 0.1 * vorher.fovDeg, 6);
    expect(bild().azimutDeg).toBeCloseTo(vorher.azimutDeg, 6);
    bodenSchwenken(0.1, 0);
    expect(bild().azimutDeg).toBeGreaterThan(vorher.azimutDeg);
  });
  it('lässt Ablauf und Zeit laufen', () => {
    bodenSchwenken(0.1, 0);
    expect(useStore.getState().ui.ereignis!.stopJd).toBe(plan.stopJd);
    expect(useStore.getState().time.paused).toBe(false);
  });
  it('bleibt zwischen Boden und Zenit und zwischen 1,5° und 100°', () => {
    for (let i = 0; i < 40; i++) bodenSchwenken(0, 1);
    expect(bild().hoeheDeg).toBeCloseTo(89.5, 6);
    for (let i = 0; i < 40; i++) bodenSchwenken(0, -1);
    expect(bild().hoeheDeg).toBeCloseTo(-25, 6);
    bodenZoomen(1e-6);
    expect(blick().fovDeg).toBe(1.5);
    bodenZoomen(1e6);
    expect(blick().fovDeg).toBe(100);
  });
  it('zoomt auf die Sonne zu, solange sie im Bild steht', () => {
    const vorher = blickNach(() => { bodenZoomen(1); });
    const nachher = blickNach(() => { bodenZoomen(0.05); });
    expect(Math.abs(nachher.hochDeg)).toBeLessThan(Math.abs(vorher.hochDeg) * 0.1 + 1e-9);
  });
  it('gibt mit „Kamera folgt“ den Blick zurück', () => {
    bodenZoomen(0.5);
    bodenFolgen();
    expect(useStore.getState().ui.ereignis!.blick).toBeNull();
  });
  it('gilt nicht aus dem All', () => {
    const { ui, setUi } = useStore.getState();
    setUi({ ereignis: { ...ui.ereignis!, ansicht: 'all' } });
    expect(bodenGilt()).toBe(false);
    bodenSchwenken(1, 1);
    expect(useStore.getState().ui.ereignis!.blick).toBeNull();
  });
});

function blickNach(tu: () => void): { seitDeg: number; hochDeg: number; fovDeg: number } {
  tu();
  return { ...blick() };
}
