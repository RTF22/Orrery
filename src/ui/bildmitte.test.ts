import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  BILDMITTE_MS, bildmitteBei, bildmitteGeladen, bildmitteMelden, bildmitteSperren, bildmitteZiel, bildmitteZuruecksetzen, versatzFuer,
} from './bildmitte';

const FENSTER = { breite: 1600, hoehe: 900 };
const RECHTS = { x: -200, y: 0 };

beforeEach(() => {
  bildmitteZuruecksetzen();
  bildmitteGeladen();
});
afterEach(() => { vi.unstubAllGlobals(); });

describe('versatzFuer: Mitte der freien Fläche', () => {
  it('rechts, unten und links', () => {
    // Frei bleiben 0…1200, 0…400 und 384…1600.
    expect(versatzFuer('rechts', { links: 1200, oben: 70, breite: 382 }, FENSTER)).toEqual({ x: -200, y: 0 });
    expect(versatzFuer('unten', { links: 0, oben: 400, breite: 1600 }, FENSTER)).toEqual({ x: 0, y: -250 });
    expect(versatzFuer('links', { links: 0, oben: 0, breite: 384 }, FENSTER)).toEqual({ x: 192, y: 0 });
  });
});

describe('Verlauf', () => {
  it('gleitet beim Öffnen und Schließen in BILDMITTE_MS stetig', () => {
    bildmitteMelden('rechts', RECHTS, 1000);
    expect(bildmitteBei(1000).x).toBeCloseTo(0, 9);
    expect(bildmitteBei(1000 + BILDMITTE_MS / 2).x).toBeCloseTo(-100, 9);
    // Mitten im Weg geschlossen: Es geht von der gezeigten Stelle zurück.
    bildmitteMelden(null, { x: 0, y: 0 }, 1000 + BILDMITTE_MS / 2);
    expect(bildmitteBei(1000 + BILDMITTE_MS / 2).x).toBeCloseTo(-100, 9);
    expect(bildmitteBei(1000 + 2 * BILDMITTE_MS)).toEqual({ x: 0, y: 0 });
  });

  it('beim Laden schon offen: ohne Übergang, danach gleitet es', () => {
    bildmitteZuruecksetzen();
    bildmitteMelden('rechts', RECHTS, 1000);
    expect(bildmitteBei(1000)).toEqual(RECHTS);
    bildmitteGeladen();
    bildmitteMelden(null, { x: 0, y: 0 }, 2000);
    expect(bildmitteBei(2000 + BILDMITTE_MS / 2).x).toBeCloseTo(-100, 9);
  });

  it('beim Laden zu: Das erste Öffnen gleitet', () => {
    bildmitteZuruecksetzen();
    bildmitteGeladen();
    bildmitteMelden('rechts', RECHTS, 9000);
    expect(bildmitteBei(9000).x).toBeCloseTo(0, 9);
  });

  it('folgt einer Größenänderung des offenen Infotexts sofort', () => {
    bildmitteMelden('rechts', RECHTS, 0);
    bildmitteMelden('rechts', { x: -260, y: 0 }, 5000);
    expect(bildmitteBei(5000)).toEqual({ x: -260, y: 0 });
  });

  it('springt bei prefers-reduced-motion', () => {
    vi.stubGlobal('matchMedia', (a: string) => ({ matches: a.includes('reduced-motion') }));
    bildmitteMelden('rechts', RECHTS, 1000);
    expect(bildmitteBei(1000)).toEqual(RECHTS);
  });

  it('eine Sperre von außen führt auf null und gibt danach den gemeldeten Versatz frei', () => {
    bildmitteMelden('rechts', RECHTS, 0);
    bildmitteSperren(true, 1000);
    expect(bildmitteZiel()).toEqual({ x: 0, y: 0 });
    expect(bildmitteBei(1000 + BILDMITTE_MS)).toEqual({ x: 0, y: 0 });
    bildmitteSperren(false, 3000);
    expect(bildmitteBei(3000 + BILDMITTE_MS)).toEqual(RECHTS);
  });
});
