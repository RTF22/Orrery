import { describe, expect, it } from 'vitest';
import { JSDOM } from 'jsdom';
import { bodyIndex } from '../src/data/index.ts';
import { BAHNLAGEN } from './wissen-bilder-daten.ts';
import { BLATT_HELL, NACHT, WISSEN_CSS, himmelSvg, koerperBuehne, planetarium } from './wissen-gestaltung.ts';

/** Kontrastverhältnis zweier Farben nach WCAG. */
function kontrast(a: string, b: string): number {
  const leuchtdichte = (hex: string): number => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * bl!;
  };
  const [h, d] = [leuchtdichte(a), leuchtdichte(b)].sort((x, y) => y - x);
  return (h! + 0.05) / (d! + 0.05);
}

describe('Farben', () => {
  it.each([['Nacht', NACHT], ['helles Leseblatt', BLATT_HELL]] as const)('%s: Text ≥ 7:1, Nebentext und Links ≥ 4,5:1', (_, p) => {
    expect(kontrast(p.text, p.bg)).toBeGreaterThanOrEqual(7);
    expect(kontrast(p.textGedaempft, p.bg)).toBeGreaterThanOrEqual(4.5);
    expect(kontrast(p.akzent, p.bg)).toBeGreaterThanOrEqual(4.5);
  });
});

describe('Himmel', () => {
  it('zeichnet Sterne des Katalogs innerhalb der Kachel', () => {
    const svg = himmelSvg();
    const orte = [...svg.matchAll(/M(\d+) (\d+)h0/g)].map((m) => [Number(m[1]), Number(m[2])]);
    expect(orte.length).toBeGreaterThan(1200);
    for (const [x, y] of orte) {
      expect(x).toBeLessThanOrEqual(3600);
      expect(y).toBeLessThanOrEqual(1300);
    }
    // Sirius: Rektaszension 101,3°, Deklination −16,7°, der hellste Stern.
    expect(svg).toMatch(/stroke-width="4\.2"[^>]*M?[^>]*2587 817h0/);
  });
});

describe('Bahnen', () => {
  const dauern = (html: string): number[] => {
    const doc = new JSDOM(html).window.document;
    return [...doc.querySelectorAll('.laeufer')].map((g) => Number(/animation-duration:([\d.]+)s/.exec(g.getAttribute('style')!)![1]));
  };

  it('lassen die Galileischen Monde im Verhältnis ihrer Umlaufzeiten laufen, hinter und vor Jupiter gleich', () => {
    const monde = ['io', 'europa', 'ganymede', 'callisto'];
    const html = koerperBuehne({ koerper: 'jupiter', alt: '', bilder: '', monde: monde.map((id) => ({ id, radiusKm: bodyIndex[id]!.physical.radiusKm })) });
    const d = dauern(html);
    expect(d).toHaveLength(8);
    expect(d.slice(0, 4)).toEqual(d.slice(4));
    monde.forEach((id, i) => expect(d[i]! / d[0]!).toBeCloseTo(BAHNLAGEN[id]!.tage / BAHNLAGEN['io']!.tage, 1));
  });

  it('nennen Umlaufzeiten wie die Daten der App', () => {
    for (const [id, b] of Object.entries(BAHNLAGEN)) {
      const { orbit, parent } = bodyIndex[id]!;
      expect(b.um).toBe(parent);
      expect(b.tage).toBeCloseTo(Math.abs((36525 * 360) / (orbit as { LDot: number }).LDot), 3);
    }
  });

  it('geben dem Erdjahr im Schaubild 24 Sekunden', () => {
    const planeten = Object.values(bodyIndex).filter((b) => b.kind === 'planet').map((b) => ({ id: b.id, radiusKm: b.physical.radiusKm }));
    expect(planeten).toHaveLength(8);
    expect(dauern(planetarium(planeten, '', ''))[2]).toBeCloseTo(24, 1);
  });
});

describe('Stylesheet', () => {
  it('lädt nichts Fremdes und hält Bewegung bei reduzierter Bewegung an', () => {
    expect([...WISSEN_CSS.matchAll(/url\("?([^")]+)"?\)/g)].map((m) => m[1])).toEqual(['himmel.svg']);
    expect(WISSEN_CSS).not.toMatch(/@import|https?:/);
    const ruhe = WISSEN_CSS.slice(WISSEN_CSS.indexOf('prefers-reduced-motion: reduce'));
    expect(ruhe).toContain('.himmel::before, .laeufer { animation-play-state: paused; }');
  });
});
