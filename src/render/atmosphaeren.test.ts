import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import {
  createAtmosphaeren, gegenlicht, kameraBlende, saum, schimmer, HUELLE_AB_PX, SCHIMMER_GLSL,
} from './atmosphaeren';
import { bodies, bodyIndex } from '../data/index';
import { SCALE_PRESETS } from '../sim/scale';
import { sonnenGeometrie } from './shadows';
import { createBodyViews } from './bodies';
import type { LightingSettings } from './lighting';

const JD = 2461345.5;
const LICHT: LightingSettings = { brightness: 1, lightFalloff: 2, nightFill: 0.25, lightCompensation: 0.7 };
const MIT = ['earth', 'mars', 'titan', 'venus'];

describe('schimmer', () => {
  it('ist an der Außenkante null und steigt zum Planetenrand', () => {
    expect(schimmer(0, 1)).toBe(0);
    let vorher = 0;
    for (let i = 1; i <= 20; i++) {
      const wert = schimmer(i / 20, 1);
      expect(wert).toBeGreaterThan(vorher);
      vorher = wert;
    }
    expect(schimmer(1, 1)).toBeCloseTo(1, 12);
  });

  it('verschwindet auf der Nachtseite und liegt am Terminator dazwischen', () => {
    expect(schimmer(1, -0.4)).toBe(0);
    expect(schimmer(1, 0)).toBeGreaterThan(0);
    expect(schimmer(1, 0)).toBeLessThan(schimmer(1, 1));
  });
});

describe('saum', () => {
  it('schließt am Rand an den Schimmer an und lässt die Scheibenmitte frei', () => {
    expect(saum(0)).toBe(1);
    expect(saum(1)).toBe(0);
    expect(saum(0.5)).toBeLessThan(0.1);
  });
});

describe('gegenlicht', () => {
  it('verstärkt nur mit der Sonne vor der Kamera', () => {
    expect(gegenlicht(-1)).toBe(1);
    expect(gegenlicht(0)).toBe(1);
    expect(gegenlicht(1)).toBeGreaterThan(gegenlicht(0.8));
    expect(gegenlicht(1)).toBeLessThanOrEqual(3);
  });
});

describe('kameraBlende', () => {
  it('blendet weich aus, bevor die Kamera in die Hülle eintritt', () => {
    expect(kameraBlende(1.05, 0.07)).toBe(0);
    expect(kameraBlende(1.07, 0.07)).toBe(0);
    const halb = kameraBlende(1.1, 0.07);
    expect(halb).toBeGreaterThan(0);
    expect(halb).toBeLessThan(1);
    expect(kameraBlende(1.3, 0.07)).toBe(1);
  });
});

describe('SCHIMMER_GLSL — TS- und GLSL-Fassung rechnen gleich', () => {
  const smoothstep = (a: number, b: number, x: number): number => {
    const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
    return t * t * (3 - 2 * t);
  };
  const clamp = (v: number, lo: number, hi: number): number => Math.min(Math.max(v, lo), hi);
  const uebersetzt = (name: string, parameter: string[]): ((...a: number[]) => number) => {
    const treffer = new RegExp(`float ${name}\\([^)]*\\) \\{([\\s\\S]*?)\\n\\}`).exec(SCHIMMER_GLSL);
    expect(treffer, name).not.toBeNull();
    const rumpf = treffer![1]!.replace(/\bfloat\s+/g, 'let ').replace(/\b(pow|exp|max|min)\(/g, 'Math.$1(');
    const roh = new Function(...parameter, 'smoothstep', 'clamp', rumpf) as (...a: unknown[]) => number;
    return (...a) => roh(...a, smoothstep, clamp);
  };

  it('schimmer, saum und gegenlicht stimmen auf einem Raster überein', () => {
    const glSchimmer = uebersetzt('schimmer', ['rand', 'sonne']);
    const glSaum = uebersetzt('saum', ['steilheit']);
    const glGegenlicht = uebersetzt('gegenlicht', ['richtung']);
    for (let i = 0; i <= 20; i++) {
      expect(glGegenlicht(i / 10 - 1)).toBeCloseTo(gegenlicht(i / 10 - 1), 9);
      expect(glSaum(i / 20)).toBeCloseTo(saum(i / 20), 9);
      for (let k = -20; k <= 20; k++) {
        expect(glSchimmer(i / 20, k / 20)).toBeCloseTo(schimmer(i / 20, k / 20), 9);
      }
    }
  });
});

describe('createAtmosphaeren', () => {
  /** Körper-Netze mit Radius 1 in 10 Einheiten Abstand: bei 45° und 1000 px rund 121 px. */
  const aufbau = (abstand = 10) => {
    const szene = new THREE.Scene();
    const koerper = createBodyViews(new THREE.Scene());
    const atmosphaeren = createAtmosphaeren(szene, (id) => koerper.schattenUniforms(id));
    const netze = new Map(bodies.map((b) => {
      const m = new THREE.Mesh();
      m.position.set(0, 0, -abstand);
      return [b.id, m] as const;
    }));
    const update = (licht = LICHT) =>
      atmosphaeren.update(JD, SCALE_PRESETS.schaubild, netze, licht, 45, 1000);
    return { szene, koerper, atmosphaeren, netze, update };
  };
  const uniforms = (m: THREE.Mesh) => (m.material as THREE.ShaderMaterial).uniforms;

  it('legt genau vier Hüllen an, durchsichtig, additiv, ohne Tiefenschreiben', () => {
    const { szene, atmosphaeren } = aufbau();
    expect([...atmosphaeren.huellen.keys()].sort()).toEqual(MIT);
    for (const [id, h] of atmosphaeren.huellen) {
      const m = h.material as THREE.ShaderMaterial;
      // Durchsichtig: So blendet der Leuchten-Durchgang (postfx.ts) sie aus.
      expect(m.transparent, id).toBe(true);
      expect(m.blending).toBe(THREE.AdditiveBlending);
      expect(m.depthTest).toBe(true);
      expect(m.depthWrite).toBe(false);
      // Nach den Sternen, die sonst dunkle Punkte in den Schimmer stanzen.
      expect(h.renderOrder).toBe(1);
      expect(h.parent).toBe(szene);
      // Der Name gehört dem Körpernetz; getObjectByName soll es weiter finden.
      expect(h.name).not.toBe(id);
    }
  });

  it('sitzt auf dem Körper und ist um die Höhe größer', () => {
    const { atmosphaeren, netze, update } = aufbau();
    netze.get('earth')!.scale.setScalar(2);
    update();
    const h = atmosphaeren.huellen.get('earth')!;
    expect(h.visible).toBe(true);
    expect(h.position.z).toBe(-10);
    expect(h.scale.x).toBeCloseTo(2 * (1 + bodyIndex['earth']!.appearance.atmosphaere!.hoehe), 9);
  });

  it('ist unsichtbar mit dem Körper und unter der Mindestgröße', () => {
    const { atmosphaeren, netze, update } = aufbau();
    update();
    const h = atmosphaeren.huellen.get('mars')!;
    expect(h.visible).toBe(true);
    // Ausgeblendete Körper und die Erde in der Himmelsansicht: bodies.ts setzt visible.
    netze.get('mars')!.visible = false;
    update();
    expect(h.visible).toBe(false);
    netze.get('mars')!.visible = true;
    const pxJeEinheit = 1000 / (2 * Math.tan(Math.PI / 8));
    netze.get('mars')!.position.set(0, 0, -(pxJeEinheit / (HUELLE_AB_PX - 0.1)));
    update();
    expect(h.visible).toBe(false);
    netze.get('mars')!.position.set(0, 0, -(pxJeEinheit / (HUELLE_AB_PX + 0.5)));
    update();
    expect(h.visible).toBe(true);
  });

  it('nimmt die echte Sonnenrichtung und folgt der Belichtung', () => {
    const { koerper, atmosphaeren, update } = aufbau();
    // Wie in scene.ts: erst die Körper, dann die Hüllen; hier ohne Schatten.
    koerper.update(JD, SCALE_PRESETS.schaubild, new THREE.Vector3(), {}, LICHT, false);
    update();
    const u = uniforms(atmosphaeren.huellen.get('titan')!);
    const s = sonnenGeometrie('titan', bodyIndex, JD).richtung;
    expect(u['uSonnenRichtung']).toBe(koerper.schattenUniforms('titan')!.uSonnenRichtung);
    expect((u['uSonnenRichtung']!.value as THREE.Vector3).toArray()).toEqual([s.x, s.y, s.z]);
    const einfach = (u['uLicht']!.value as THREE.Color).r;
    expect(einfach).toBeGreaterThan(0);
    update({ ...LICHT, brightness: 2 });
    expect((u['uLicht']!.value as THREE.Color).r).toBeCloseTo(2 * einfach, 9);
  });

  it('legt ohne Schatten-Uniforms eine eigene Sonnenrichtung an', () => {
    const a = createAtmosphaeren(new THREE.Scene(), () => undefined);
    expect(uniforms(a.huellen.get('earth')!)['uSonnenRichtung']!.value).toBeInstanceOf(THREE.Vector3);
  });

  it('teilt die Schatten-Uniforms des Körpers', () => {
    const uOkkluderAnzahl = { value: 3 };
    const a = createAtmosphaeren(new THREE.Scene(), (id) => (id === 'earth' ? { uOkkluderAnzahl } : undefined));
    expect(uniforms(a.huellen.get('earth')!)['uOkkluderAnzahl']).toBe(uOkkluderAnzahl);
  });
});
