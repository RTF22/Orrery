import { afterEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import {
  ERD_GLSL, erdFaktor, erdMaterialfaktor, erzeugeErdoberflaeche, stadtlichtAnteil, type ErdBild,
} from './erdoberflaeche';
import { ERD_MITTEL, ERDKARTEN } from '../data/erdkarten';
import { TEXTUREN } from '../data/texturen';
import { getBody } from '../data/index';
import type { TexturLader } from './texturen';

const TAG = TEXTUREN['earth']![0]!.mittel;
const ALBEDO = getBody('earth').physical.albedo!;
const ruhe = () => new Promise<void>((r) => { setTimeout(r, 0); });

afterEach(() => { vi.unstubAllGlobals(); });

describe('stadtlichtAnteil', () => {
  it('ist auf der Tagseite 0 und in der tiefen Nacht 1', () => {
    for (const s of [1, 0.5, 0.02]) expect(stadtlichtAnteil(s)).toBe(0);
    for (const s of [-0.15, -0.5, -1]) expect(stadtlichtAnteil(s)).toBe(1);
  });

  it('läuft dazwischen stetig und monoton', () => {
    let vorher = 1;
    for (let s = -0.15; s <= 0.02; s += 0.005) {
      const w = stadtlichtAnteil(s);
      expect(w).toBeLessThanOrEqual(vorher);
      expect(vorher - w).toBeLessThan(0.06);
      vorher = w;
    }
    expect(stadtlichtAnteil(-0.065)).toBeCloseTo(0.5, 6);
  });

  it('stimmt mit dem GLSL-Zwilling überein', () => {
    const rumpf = /float stadtlichtAnteil\(float sonne\) \{([\s\S]*?)\n\}/.exec(ERD_GLSL)![1]!;
    const smoothstep = (a: number, b: number, x: number): number => {
      const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
      return t * t * (3 - 2 * t);
    };
    const gl = new Function('sonne', 'smoothstep', rumpf) as (s: number, f: typeof smoothstep) => number;
    for (let i = -100; i <= 100; i++) expect(gl(i / 100, smoothstep)).toBeCloseTo(stadtlichtAnteil(i / 100), 9);
  });
});

describe('erdFaktor', () => {
  it('bringt das Mittel in beiden Fällen und dazwischen auf die Katalog-Albedo', () => {
    expect(erdFaktor(0) * TAG).toBeCloseTo(ALBEDO, 10);
    expect(erdFaktor(1) * ERD_MITTEL.mitWolken).toBeCloseTo(ALBEDO, 10);
    // Die Wolkenmischung ist linear in der Blende, das Mittel also auch.
    expect(erdFaktor(0.5) * (TAG + ERD_MITTEL.mitWolken) / 2).toBeCloseTo(ALBEDO, 10);
  });
});

describe('erdMaterialfaktor', () => {
  it('ist ohne Wolken der Albedofaktor und nimmt mit Wolken höchstens 30 % zurück', () => {
    expect(erdMaterialfaktor(0)).toBe(erdFaktor(0));
    const verhaeltnis = erdMaterialfaktor(1) / erdFaktor(1);
    expect(verhaeltnis).toBeLessThan(1);
    expect(verhaeltnis).toBeGreaterThan(0.7);
  });
});

describe('erzeugeErdoberflaeche', () => {
  const aufbau = () => {
    const aufrufe: string[] = [];
    const linear: unknown[] = [];
    const offen: { erfuelle(t: THREE.Texture): void; scheitere(): void }[] = [];
    const lader: TexturLader = {
      lade: (pfad, l) => {
        aufrufe.push(pfad); linear.push(l);
        return new Promise((ok, nein) => {
          offen.push({ erfuelle: ok, scheitere: () => { nein(new Error('404')); } });
        });
      },
      freigeben: () => {},
    };
    return { erde: erzeugeErdoberflaeche(lader), aufrufe, linear, offen };
  };
  const nah: ErdBild = { durchmesserPx: 300, obergrenze: 8192, startFertig: true, wolken: true, dt: 0.1 };

  it('fordert unter 40 px, vor dem Ende des Starts und bei ausgeblendeter Erde nichts an', () => {
    const { erde, aufrufe } = aufbau();
    erde.update({ ...nah, durchmesserPx: 39 });
    erde.update({ ...nah, durchmesserPx: 0 });
    erde.update({ ...nah, startFertig: false });
    expect(aufrufe).toEqual([]);
    expect(erde.stand()).toBe(0);
  });

  it('lädt zuerst die kleinste Stufe linear, danach die nötige, nie herunter', async () => {
    const { erde, aufrufe, linear, offen } = aufbau();
    erde.update({ ...nah, durchmesserPx: 3000 });
    erde.update({ ...nah, durchmesserPx: 3000 });
    expect(aufrufe).toEqual([ERDKARTEN[0]!.pfad]);
    expect(linear).toEqual([true]);
    const klein = new THREE.Texture(), gross = new THREE.Texture();
    const frei = vi.spyOn(klein, 'dispose');
    offen[0]!.erfuelle(klein);
    await ruhe();
    expect(erde.uniforms.tErdZusatz.value).toBe(klein);
    expect(erde.stand()).toBe(1024);
    erde.update({ ...nah, durchmesserPx: 3000 });
    expect(aufrufe[1]).toBe(ERDKARTEN[2]!.pfad);
    offen[1]!.erfuelle(gross);
    await ruhe();
    expect(erde.uniforms.tErdZusatz.value).toBe(gross);
    expect(frei).toHaveBeenCalledOnce();
    erde.update(nah);
    expect(aufrufe).toHaveLength(2);
  });

  it('achtet die Obergrenze der Qualitätsstufe', async () => {
    const { erde, aufrufe, offen } = aufbau();
    const fern: ErdBild = { ...nah, durchmesserPx: 3000, obergrenze: 2048 };
    erde.update(fern);
    offen[0]!.erfuelle(new THREE.Texture());
    await ruhe();
    erde.update(fern);
    expect(aufrufe).toEqual([ERDKARTEN[0]!.pfad, ERDKARTEN[1]!.pfad]);
  });

  it('behält die sitzende Stufe, wenn die breitere scheitert', async () => {
    const { erde, aufrufe, offen } = aufbau();
    const gross: ErdBild = { ...nah, durchmesserPx: 3000, dt: 2 };
    erde.update(gross);
    const klein = new THREE.Texture();
    const frei = vi.spyOn(klein, 'dispose');
    offen[0]!.erfuelle(klein);
    await ruhe();
    erde.update(gross);
    offen[1]!.scheitere();
    await ruhe();
    for (let i = 0; i < 5; i++) erde.update(gross);
    expect(aufrufe).toHaveLength(2);
    expect(erde.uniforms.tErdZusatz.value).toBe(klein);
    expect(frei).not.toHaveBeenCalled();
    expect(erde.stand()).toBe(1024);
    expect(erde.uniforms.uWolken.value).toBe(1);
  });

  it('lässt nach einem Fehlschlag alles beim Alten und versucht es nicht erneut', async () => {
    const { erde, aufrufe, offen } = aufbau();
    const leer = erde.uniforms.tErdZusatz.value;
    erde.update(nah);
    offen[0]!.scheitere();
    await ruhe();
    for (let i = 0; i < 20; i++) erde.update(nah);
    expect(aufrufe).toHaveLength(1);
    expect(erde.uniforms.tErdZusatz.value).toBe(leer);
    expect(erde.uniforms.uWolken.value).toBe(0);
    expect(erde.uniforms.uErdZusatz.value).toBe(0);
  });

  const geladen = async () => {
    const a = aufbau();
    a.erde.update(nah);
    const textur = new THREE.Texture();
    a.offen[0]!.erfuelle(textur);
    await ruhe();
    return { ...a, textur };
  };

  it('blendet nach dem Laden in rund einer Sekunde ein', async () => {
    const { erde } = await geladen();
    erde.update({ ...nah, dt: 0.5 });
    expect(erde.uniforms.uWolken.value).toBeCloseTo(0.5, 6);
    expect(erde.uniforms.uErdZusatz.value).toBeCloseTo(0.5, 6);
    erde.update({ ...nah, dt: 0.6 });
    expect(erde.uniforms.uWolken.value).toBe(1);
  });

  it('blendet beim Ausschalten nur die Wolken aus; Lichter und Glanz bleiben', async () => {
    const { erde } = await geladen();
    erde.update({ ...nah, dt: 2 });
    erde.update({ ...nah, wolken: false, dt: 0.25 });
    expect(erde.uniforms.uWolken.value).toBeCloseTo(0.75, 6);
    erde.update({ ...nah, wolken: false, dt: 2 });
    expect(erde.uniforms.uWolken.value).toBe(0);
    expect(erde.uniforms.uErdZusatz.value).toBe(1);
  });

  it('schaltet bei verringerter Bewegung sofort', async () => {
    vi.stubGlobal('matchMedia', (a: string) => ({ matches: a.includes('reduced-motion') }));
    const { erde } = await geladen();
    erde.update({ ...nah, dt: 0.01 });
    expect(erde.uniforms.uWolken.value).toBe(1);
    expect(erde.uniforms.uErdZusatz.value).toBe(1);
  });

  it('gibt beim Abbau die Textur frei, auch eine danach eintreffende', async () => {
    const { erde, textur } = await geladen();
    const frei = vi.spyOn(textur, 'dispose');
    erde.dispose();
    expect(frei).toHaveBeenCalledOnce();

    const b = aufbau();
    b.erde.update(nah);
    b.erde.dispose();
    const spaet = new THREE.Texture();
    const freiSpaet = vi.spyOn(spaet, 'dispose');
    b.offen[0]!.erfuelle(spaet);
    await ruhe();
    expect(freiSpaet).toHaveBeenCalledOnce();
  });
});
