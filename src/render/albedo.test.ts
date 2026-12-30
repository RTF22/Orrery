import { describe, it, expect } from 'vitest';
import {
  srgbZuLinear, albedoFaktor, farbMittelLinear,
  ALBEDO_FAKTOR_MIN, ALBEDO_FAKTOR_MAX,
} from './albedo';
import { bodies } from '../data/index';
import { TEXTUREN } from '../data/texturen';
import fixture from './__fixtures__/textur-mittel.json';

/** Prüfspalte der Fixture — Schlüssel `textures/<koerper>/albedo.jpg` wie im bisherigen Katalog. */
const soll = fixture.mittel as Record<string, number>;

describe('srgbZuLinear', () => {
  it('bildet die Enden und das Mittelgrau der sRGB-Kurve ab', () => {
    expect(srgbZuLinear(0)).toBe(0);
    expect(srgbZuLinear(255)).toBeCloseTo(1, 12);
    // 128/255 = 0,502 → ((0,502 + 0,055) / 1,055)^2,4 = 0,2158
    expect(srgbZuLinear(128)).toBeCloseTo(0.2158, 3);
  });
});

describe('albedoFaktor', () => {
  it('normiert das Texturmittel auf die Albedo', () => {
    // Enceladus: Karte 0,178 linear, Albedo 1,0 → Faktor 5,6.
    expect(albedoFaktor(1.0, 0.178)).toBeCloseTo(5.618, 2);
  });

  it('ist 1 ohne Albedo (Sonne) und ohne Messwert (Textur noch nicht geladen)', () => {
    expect(albedoFaktor(undefined, 0.5)).toBe(1);
    expect(albedoFaktor(0.5, null)).toBe(1);
    expect(albedoFaktor(0.5, 0)).toBe(1);
  });

  it('klemmt nach oben und unten — Zahlenwächter, keine Gestaltung', () => {
    expect(albedoFaktor(1.0, 0.01)).toBe(ALBEDO_FAKTOR_MAX);
    expect(albedoFaktor(0.05, 0.9)).toBe(ALBEDO_FAKTOR_MIN);
  });
});

describe('farbMittelLinear', () => {
  it('rechnet die Ausweichfarbe in mittlere lineare Reflexion um', () => {
    expect(farbMittelLinear('#ffffff')).toBeCloseTo(1, 12);
    expect(farbMittelLinear('#000000')).toBe(0);
    expect(farbMittelLinear('#808080')).toBeCloseTo(srgbZuLinear(128), 12);
    // Kanalweise, dann Mittel: (lin(255) + lin(0) + lin(0)) / 3
    expect(farbMittelLinear('#ff0000')).toBeCloseTo(1 / 3, 12);
  });
});

describe('Katalog — kein Körper erreicht die Klemme', () => {
  it('hat für jeden Körper mit Texturstufen einen Messwert in der Fixture', () => {
    for (const id of Object.keys(TEXTUREN)) {
      expect(soll[`textures/${id}/albedo.jpg`], id).toBeGreaterThan(0);
    }
  });

  it('liegt mit albedo / Texturmittel für jeden Körper strikt innerhalb der Klemme', () => {
    for (const body of bodies) {
      const stufen = TEXTUREN[body.id];
      if (stufen === undefined || body.kind === 'star') continue;
      const roh = body.physical.albedo! / stufen[0]!.mittel;
      expect(roh, body.id).toBeGreaterThan(ALBEDO_FAKTOR_MIN);
      expect(roh, body.id).toBeLessThan(ALBEDO_FAKTOR_MAX);
    }
  });

  it('liegt mit albedo / Ausweichfarbe für Körper ohne Textur ebenfalls innerhalb der Klemme', () => {
    for (const body of bodies) {
      if (TEXTUREN[body.id] !== undefined || body.kind === 'star') continue;
      const roh = body.physical.albedo! / farbMittelLinear(body.appearance.color);
      expect(roh, body.id).toBeGreaterThan(ALBEDO_FAKTOR_MIN);
      expect(roh, body.id).toBeLessThan(ALBEDO_FAKTOR_MAX);
    }
  });
});
