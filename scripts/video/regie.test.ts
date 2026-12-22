import { describe, it, expect } from 'vitest';
import { interpoliere, zustandFuer, wendeAn, sonnenaufgangVersatzGrad, setzeGuertelFaktor, GUERTEL_FAKTOR } from './regie';
import type { Einstellung, Kamerapunkt } from './drehbuch';
import { SCENES } from '../../src/data/scenes';
import { bodyIndex } from '../../src/data/index';
import { plannedSceneAt } from '../../src/sim/director';
import { geozentrischeRichtung, naechsteOpposition } from '../../src/sim/geozentrisch';
import { blickVektor } from '../../src/render/camera/flug';
import { useStore, DEFAULT_STATE } from '../../src/store/index';

const JD = 2461619.92;

function basis(art: Einstellung['art'], extra: Partial<Einstellung> = {}): Einstellung {
  return {
    id: 'x', dauer: 10, art, jdStart: JD, tageJeSekunde: 3, preset: 'schaubild',
    anzeige: {}, sprechtext: { de: '', en: '' }, quellen: [], ...extra,
  };
}

const punkt = (t: number, az: number, radien: number, el = 0): Kamerapunkt =>
  ({ t, ziel: 'earth', radien, azGrad: az, elGrad: el, bezug: 'absolut' });

function mod360(x: number): number { return ((x % 360) + 360) % 360; }

describe('zustandFuer: Oberfläche', () => {
  it('{ bis: 4 }: sichtbar vor 4 s, danach versteckt', () => {
    const e = basis('kamera', { oberflaeche: { bis: 4 }, punkte: [punkt(0, 0, 3)] });
    expect(zustandFuer(e, 3.9).ui.hidden).toBe(false);
    expect(zustandFuer(e, 4).ui.hidden).toBe(true);
  });
});

describe('sonnenaufgangVersatzGrad', () => {
  it('liefert 157,3° für die Erde bei 2,6 Radien und 6°', () => {
    expect(sonnenaufgangVersatzGrad(JD, 2.6, 6)).toBeCloseTo(157.3, 0);
    expect(Math.abs(sonnenaufgangVersatzGrad(JD, 2.6, 6) - 157.3)).toBeLessThan(0.1);
  });
});

describe('interpoliere', () => {
  it('Mitte zwischen 350° und 10° ist 0° (modulo 360)', () => {
    const r = interpoliere([punkt(0, 350, 2), punkt(10, 10, 2)], 5);
    expect(Math.min(mod360(r.azGrad), 360 - mod360(r.azGrad))).toBeLessThan(1e-9);
  });
  it('Radien werden geometrisch gemischt', () => {
    expect(interpoliere([punkt(0, 0, 2), punkt(10, 0, 8)], 5).radien).toBeCloseTo(4, 12);
  });
  it('klemmt vor dem ersten und nach dem letzten Punkt', () => {
    const a = punkt(1, 10, 2);
    const b = punkt(5, 20, 3);
    expect(interpoliere([a, b], 0)).toBe(a);
    expect(interpoliere([a, b], 9)).toBe(b);
  });
  it('Smoothstep: bei einem Viertel der Zeit 0,15625 des Wegs', () => {
    const r = interpoliere([punkt(0, 0, 2, 0), punkt(8, 0, 2, 32)], 2);
    expect(r.elGrad).toBeCloseTo(32 * 0.15625, 12);
  });
});

describe('zustandFuer', () => {
  it('Szene: Kino-Kamera, geplante Szene, elapsedSec', () => {
    const e = basis('szene', { szene: { id: 'saturn-streiflicht', seed: 7, startSek: 3 } });
    const z = zustandFuer(e, 2.5);
    expect(z.camera.mode).toBe('cinema');
    const nr = z.cinema.nummer as number;
    expect(plannedSceneAt(nr, SCENES, z.cinema.seed as number, false).scene.id).toBe('saturn-streiflicht');
    expect(z.cinema.elapsedSec).toBe(5.5);
  });

  it('jede Art: Kino angehalten, Uhr angehalten, Zeit = jdStart + Rate * lokal', () => {
    const einstellungen: Einstellung[] = [
      basis('kamera', { punkte: [punkt(0, 0, 3)] }),
      basis('schluss', { punkte: [punkt(0, 0, 3)], schluss: { variante: 'A' } }),
      basis('szene', { szene: { id: 'saturn-streiflicht', seed: 1, startSek: 0 } }),
      basis('himmel', { himmel: { ziel: 'mars', fovGrad: 20 } }),
    ];
    for (const e of einstellungen) {
      const z = zustandFuer(e, 4);
      expect(z.cinema.running).toBe(false);
      expect(z.time.paused).toBe(true);
      expect(z.time.rateDaysPerSec).toBe(0);
      expect(z.time.jd).toBe(JD + 3 * 4);
    }
  });

  it('Kamera: attached, Sonnenbezug addiert den Azimut zur Sonne', () => {
    const e = basis('kamera', { punkte: [{ t: 0, ziel: 'earth', radien: 2.6, azGrad: 10, elGrad: 6, bezug: 'sonne' }] });
    const z = zustandFuer(e, 0);
    expect(z.camera.mode).toBe('attached');
    expect(z.camera.freezeJd).toBeNull();
    const p = zustandFuer(basis('kamera', { punkte: [{ t: 0, ziel: 'earth', radien: 2.6, azGrad: 0, elGrad: 6, bezug: 'sonne' }] }), 0);
    expect((z.camera.azimuth as number) - (p.camera.azimuth as number)).toBeCloseTo(10 * Math.PI / 180, 12);
    expect(z.camera.elevation).toBeCloseTo(6 * Math.PI / 180, 12);
    expect(z.ui.hidden).toBe(true);
  });

  it('Himmel: Mars in Opposition liegt in Blickmitte', () => {
    const opp = naechsteOpposition('mars', bodyIndex, JD)!;
    const e = basis('himmel', { jdStart: opp - 15, tageJeSekunde: 3, dauer: 10, himmel: { ziel: 'mars', fovGrad: 25 } });
    const z = zustandFuer(e, 5);
    const geo = z.camera.geo as { yaw: number; pitch: number; fovDeg: number };
    const blick = blickVektor(geo);
    const soll = geozentrischeRichtung('mars', bodyIndex, opp);
    const winkel = Math.acos(Math.min(1, blick.x * soll.x + blick.y * soll.y + blick.z * soll.z)) * 180 / Math.PI;
    expect(winkel).toBeLessThan(0.5);
    expect(geo.fovDeg).toBe(25);
    expect(z.display.spuren).toBe(true);
    expect(z.display.ekliptik).toBe(true);
    expect(z.camera.mode).toBe('geozentrisch');
  });
});

describe('wendeAn', () => {
  it('schreibt den Zustand in den Store', () => {
    const z = zustandFuer(basis('kamera', { punkte: [punkt(0, 0, 3)] }), 1);
    wendeAn(z);
    const s = useStore.getState();
    expect(s.camera.targetId).toBe('earth');
    expect(s.camera.mode).toBe('attached');
    expect(s.time.jd).toBe(JD + 3);
    expect(s.time.paused).toBe(true);
    expect(s.scale.preset).toBe('schaubild');
    expect(s.ui.hidden).toBe(true);
    expect(s.cinema.running).toBe(false);
  });
});

describe('Anzeige ohne Erbe', () => {
  it('display ist App-Standard plus Patch', () => {
    const z = zustandFuer(basis('kamera', { punkte: [punkt(0, 0, 3)], anzeige: { labels: false } }), 0);
    for (const k of Object.keys(DEFAULT_STATE.display)) expect(z.display).toHaveProperty(k);
    expect(z.display.nightFill).toBe(DEFAULT_STATE.display.nightFill);
    expect(z.display.labels).toBe(false);
  });

  it('keine Anzeige erbt', () => {
    const a = basis('kamera', { punkte: [punkt(0, 0, 3)], anzeige: { nightFill: 0.02, belts: false } });
    const b = basis('kamera', { punkte: [punkt(0, 0, 3)], anzeige: {} });
    wendeAn(zustandFuer(a, 0));
    expect(useStore.getState().display.nightFill).toBe(0.02);
    wendeAn(zustandFuer(b, 0));
    expect(useStore.getState().display.nightFill).toBe(DEFAULT_STATE.display.nightFill);
    expect(useStore.getState().display.belts).toBe(true);
  });

  it('Gürtelfaktor steht in jedem Zustand', () => {
    for (const art of ['kamera', 'schluss'] as const) {
      expect(zustandFuer(basis(art, { punkte: [punkt(0, 0, 3)] }), 0).guertelFaktor).toBe(GUERTEL_FAKTOR);
    }
    expect(zustandFuer(basis('szene', { szene: { id: 'saturn-streiflicht', seed: 1, startSek: 0 } }), 0).guertelFaktor).toBe(GUERTEL_FAKTOR);
    expect(zustandFuer(basis('himmel', { himmel: { ziel: 'mars', fovGrad: 20 } }), 0).guertelFaktor).toBe(GUERTEL_FAKTOR);
  });
});

describe('setzeGuertelFaktor', () => {
  const material = (alb?: number): { material: { uniforms: Record<string, { value: number }>; userData: Record<string, unknown> } } => ({
    material: { uniforms: alb === undefined ? { uPunkt: { value: 1 } } : { uAlbedo: { value: alb }, uPunkt: { value: 1 } }, userData: {} },
  });
  const szene = (objekte: unknown[]): { traverse(cb: (o: unknown) => void): void } => ({ traverse: (cb) => objekte.forEach(cb) });

  it('wirkt nicht doppelt', () => {
    const a = material(0.1);
    const b = material(0.12);
    const c = material();
    const s = szene([a, b, c, {}]);
    expect(setzeGuertelFaktor(s, 0.5)).toBe(2);
    expect(a.material.uniforms.uAlbedo!.value).toBeCloseTo(0.05, 12);
    expect(b.material.uniforms.uAlbedo!.value).toBeCloseTo(0.06, 12);
    expect(setzeGuertelFaktor(s, 0.5)).toBe(2);
    expect(a.material.uniforms.uAlbedo!.value).toBeCloseTo(0.05, 12);
    setzeGuertelFaktor(s, 1);
    expect(a.material.uniforms.uAlbedo!.value).toBeCloseTo(0.1, 12);
    expect(b.material.uniforms.uAlbedo!.value).toBeCloseTo(0.12, 12);
  });
});

describe('Lupe', () => {
  it('übernimmt lupe aus der Himmelseinstellung, sonst 1', () => {
    const mit = zustandFuer(basis('himmel', { himmel: { ziel: 'mars', fovGrad: 20, lupe: 50 } }), 0);
    expect((mit.camera.geo as { lupe: number }).lupe).toBe(50);
    const ohne = zustandFuer(basis('himmel', { himmel: { ziel: 'mars', fovGrad: 20 } }), 0);
    expect((ohne.camera.geo as { lupe: number }).lupe).toBe(1);
  });
});
