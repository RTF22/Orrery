import { describe, expect, it } from 'vitest';
import { LANG } from './drehbuch-lang.ts';
import { SHORT_A, SHORT_B_OBEN } from './drehbuch-short.ts';
import { formatFuer } from './format.ts';

describe('formatFuer', () => {
  it('Endfassung der Langfassung: 2560×1440 aus 960×540 CSS-Pixeln', () => {
    const f = formatFuer(LANG, 'ende');
    expect(f.ausgabe).toEqual({ breite: 2560, hoehe: 1440 });
    expect(f.fenster).toEqual({ breite: 960, hoehe: 540 });
    expect(Math.abs(f.geraetefaktor - 16 / 3)).toBeLessThan(1e-9);
    expect(f.fps).toBe(60);
    expect(f.aufnahme).toBe('jpeg');
    expect(f.fassung).toBe('ende');
  });
  it('Short B oben: 1080×960, Faktor 4', () => {
    const f = formatFuer(SHORT_B_OBEN, 'ende');
    expect(f.ausgabe).toEqual({ breite: 1080, hoehe: 960 });
    expect(f.geraetefaktor).toBeCloseTo(4, 9);
  });
  it('Short A: 1080×1920', () => {
    expect(formatFuer(SHORT_A, 'ende').ausgabe).toEqual({ breite: 1080, hoehe: 1920 });
  });
  it('Entwurf bleibt wie bisher', () => {
    const f = formatFuer(LANG, 'entwurf');
    expect(f.ausgabe).toEqual({ breite: 960, hoehe: 540 });
    expect(f.fenster).toEqual({ breite: 960, hoehe: 540 });
    expect(f.geraetefaktor).toBe(1);
    expect(f.fps).toBe(30);
    expect(f.aufnahme).toBe('png');
  });
  it('unbekannte Breite wirft', () => {
    expect(() => formatFuer({ breite: 800, hoehe: 450, fps: 30 }, 'ende')).toThrow('keine Endbreite für 800');
  });
});
