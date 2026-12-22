import { beforeEach, describe, expect, it } from 'vitest';
import { useStore, DEFAULT_STATE } from '../../store';
import { gezeigtesBild } from './bild';
import { bildMerken, bodenFolgen, bodenGilt, regieGeloest, bodenSchwenken, bildVergessen, bodenZoomen } from './blick';
import { richtungAmOrt } from '../../sim/beobachter';
import { bodyIndex } from '../../data/index';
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
  it('hält die hochstehende Sonne beim Zoomen an ihrer Stelle im Bild', () => {
    const hoch = bodenPlan('sofi-2027-08-02')!;
    const { ui, setUi, setTime } = useStore.getState();
    setTime({ jd: hoch.kontakte.max });
    setUi({ ereignis: { ...ui.ereignis!, kennung: hoch.kennung, blick: { seitDeg: 40, hochDeg: -3, fovDeg: 20 } } });
    const vorher = sonneImBild();
    expect(Math.abs(vorher.x)).toBeLessThan(1);
    for (let i = 0; i < 4; i++) bodenZoomen(0.8);
    expect(sonneImBild().x).toBeCloseTo(vorher.x, 6);
    expect(sonneImBild().y).toBeCloseTo(vorher.y, 6);
  });
  it('übernimmt nie das Bild von vor dem Start', () => {
    bildVergessen();
    bodenSchwenken(0.1, 0);
    expect(useStore.getState().ui.ereignis!.blick).toBeNull();
  });
  it('gibt mit „Kamera folgt“ den Blick zurück', () => {
    bodenZoomen(0.5);
    bodenFolgen();
    expect(useStore.getState().ui.ereignis!.blick).toBeNull();
  });
  it('nimmt mit „Kamera folgt“ auch die gelöste Zeitachse wieder auf', () => {
    useStore.getState().setTime({ rateDaysPerSec: -1 });
    expect(regieGeloest(useStore.getState())).toBe(true);
    bodenFolgen();
    expect(regieGeloest(useStore.getState())).toBe(false);
    expect(useStore.getState().ui.ereignis!.stopJd).toBe(plan.stopJd);
    expect(useStore.getState().time).toMatchObject({ jd: plan.kontakte.max, paused: false });
    expect(useStore.getState().time.rateDaysPerSec).toBeGreaterThan(0);
    // Nach dem Ende gibt es nichts mehr aufzunehmen.
    useStore.getState().setTime({ jd: plan.stopJd + 0.1 });
    bodenFolgen();
    expect(useStore.getState().ui.ereignis!.stopJd).toBeNull();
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

/** Lage der Sonne im Bild in halben Bildhöhen. */
function sonneImBild(): { x: number; y: number } {
  const s = useStore.getState();
  const { plan: p, bild: b } = gezeigtesBild(s, 1.6, false)!;
  const G = Math.PI / 180;
  const h = richtungAmOrt(bodyIndex, p.ort, s.time.jd, 'sun');
  const a = (h.azimutDeg - b.azimutDeg) * G;
  const [sh, ch, sp, cp] = [Math.sin(h.hoeheDeg * G), Math.cos(h.hoeheDeg * G), Math.sin(b.hoeheDeg * G), Math.cos(b.hoeheDeg * G)];
  const z = sh * sp + ch * Math.cos(a) * cp;
  const t = Math.tan((b.fovDeg / 2) * G);
  return { x: (ch * Math.sin(a)) / z / t, y: (sh * cp - ch * Math.cos(a) * sp) / z / t };
}
