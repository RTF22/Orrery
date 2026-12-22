import { describe, it, expect } from 'vitest';
import { DEMO_STATIONEN } from './demo';
import { bodyIndex } from './index';

describe('DEMO_STATIONEN', () => {
  it('beginnt an der Erde und endet mit dem ganzen System', () => {
    expect(DEMO_STATIONEN.map((s) => s.id)).toEqual(['earth', 'mars', 'jupiter', 'saturn', 'neptune', 'sun']);
    expect(DEMO_STATIONEN.at(-1)!.system).toBe(true);
  });

  it('nennt nur bekannte Körper mit sinnvollen Werten', () => {
    for (const s of DEMO_STATIONEN) {
      expect(bodyIndex[s.id], s.id).toBeDefined();
      expect(s.dauerSek, s.id).toBeGreaterThan(0);
      expect(s.tageProSek, s.id).toBeGreaterThan(0);
      // Außerhalb des Körpers; in der Systemschau zählt der Neptunabstand.
      if (!s.system) for (const d of s.abstand) expect(d, s.id).toBeGreaterThan(1.7);
      if (s.ring) expect(bodyIndex[s.id]!.appearance.rings, s.id).toBeDefined();
    }
  });

  it('zeigt Bahnlinien nur in der Systemschau', () => {
    for (const s of DEMO_STATIONEN) expect(s.bahnen, s.id).toBe(s.system ? 1 : 0);
  });
});
