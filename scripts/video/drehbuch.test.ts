import { describe, it, expect } from 'vitest';
import { startzeiten, gesamtdauer, sprechdauer, bilderZahl } from './drehbuch';
import type { Drehbuch, Einstellung } from './drehbuch';

function einstellung(id: string, dauer: number, uebergang?: 'schnitt' | 'blende'): Einstellung {
  return {
    id, dauer, art: 'kamera', jdStart: 2461619.92, tageJeSekunde: 0, preset: 'schaubild',
    anzeige: {}, sprechtext: { de: '', en: '' }, quellen: [], ...(uebergang ? { uebergang } : {}),
  };
}

const buch: Drehbuch = {
  id: 'test', breite: 960, hoehe: 540, fps: 30,
  einstellungen: [einstellung('a', 4), einstellung('b', 4, 'blende'), einstellung('c', 4)],
};

describe('Drehbuch', () => {
  it('startzeiten: eine Blende überlappt um eine Sekunde', () => {
    expect(startzeiten(buch)).toEqual([0, 3, 7]);
  });
  it('gesamtdauer', () => {
    expect(gesamtdauer(buch)).toBe(11);
  });
  it('sprechdauer zählt Wörter', () => {
    expect(sprechdauer('eins zwei drei', 130)).toBeCloseTo(3 / 130 * 60, 12);
  });
  it('bilderZahl rundet', () => {
    expect(bilderZahl(einstellung('x', 2.51), 30)).toBe(75);
  });
});
