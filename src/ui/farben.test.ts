import { describe, it, expect } from 'vitest';
import css from '../index.css?raw';

const quellen = import.meta.glob('./**/*.{ts,tsx}', {
  query: '?raw', import: 'default', eager: true,
}) as Record<string, string>;

type Rgba = [number, number, number, number];

/** Liest `--name: #rrggbb` oder `--name: rgb(r g b / a)` aus index.css. */
function farbe(name: string): Rgba {
  const wert = new RegExp(`--${name}:\\s*([^;]+);`).exec(css)?.[1]?.trim();
  if (wert === undefined) throw new Error(`Variable --${name} fehlt`);
  if (wert.startsWith('#')) {
    return [1, 3, 5].map((i) => parseInt(wert.slice(i, i + 2), 16)).concat(1) as Rgba;
  }
  const [r, g, b, a = 1] = wert.match(/[\d.]+/g)!.map(Number);
  return [r!, g!, b!, a];
}

const mische = (oben: Rgba, unten: Rgba): Rgba =>
  [0, 1, 2].map((i) => oben[i]! * oben[3] + unten[i]! * (1 - oben[3])).concat(1) as Rgba;

/** Relative Leuchtdichte nach WCAG 2. */
function leuchtdichte([r, g, b]: Rgba): number {
  const [lr, lg, lb] = [r, g, b].map((w) => {
    const c = w / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * lr! + 0.7152 * lg! + 0.0722 * lb!;
}

function kontrast(a: Rgba, b: Rgba): number {
  const [hell, dunkel] = [leuchtdichte(a), leuchtdichte(b)].sort((x, y) => y - x);
  return (hell! + 0.05) / (dunkel! + 0.05);
}

describe('Farben der Oberfläche', () => {
  const grund = (): Rgba => mische(farbe('color-flaeche'), farbe('color-nacht'));

  it.each(['color-schrift', 'color-leise', 'color-sonne'])('%s steht mit mindestens 4,5 : 1 auf der Fläche', (name) => {
    expect(kontrast(farbe(name), grund())).toBeGreaterThanOrEqual(4.5);
  });

  it('die ungefüllte Spur der Regler hebt sich mit mindestens 3 : 1 ab', () => {
    expect(kontrast(mische(farbe('spur'), grund()), grund())).toBeGreaterThanOrEqual(3);
  });

  it('kennt kein Himmelblau mehr', () => {
    const treffer = Object.entries(quellen)
      .filter(([, text]) => /(?<![a-z])sky-\d/.test(text))
      .map(([pfad]) => pfad);
    expect(Object.keys(quellen).length).toBeGreaterThan(50);
    expect(treffer).toEqual([]);
    expect(css).not.toMatch(/#38bdf8|(?<![a-z])sky-\d/i);
  });
});
