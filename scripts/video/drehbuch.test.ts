import { describe, it, expect } from 'vitest';
import { startzeiten, gesamtdauer, sprechdauer, bilderZahl, oberflaecheSichtbar, oberflaecheImLetztenBild, sprechzeit, sprechfassung } from './drehbuch';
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
  it('oberflaecheSichtbar: { bis } endet exklusiv, true gilt ganz, ohne Feld nie', () => {
    const mit = { ...einstellung('o', 15), oberflaeche: { bis: 4 } } as Einstellung;
    expect(oberflaecheSichtbar(mit, 3.99)).toBe(true);
    expect(oberflaecheSichtbar(mit, 4)).toBe(false);
    const ganz = { ...einstellung('g', 15), oberflaeche: true as const };
    expect(oberflaecheSichtbar(ganz, 0)).toBe(true);
    expect(oberflaecheSichtbar(ganz, 9.9)).toBe(true);
    expect(oberflaecheSichtbar(einstellung('n', 15), 0)).toBe(false);
  });
  it('oberflaecheImLetztenBild: gilt für das zuletzt gerenderte Bild', () => {
    const mit = { ...einstellung('o', 15), oberflaeche: { bis: 4 } } as Einstellung;
    expect(oberflaecheImLetztenBild(mit, 120, 30)).toBe(true);
    expect(oberflaecheImLetztenBild(mit, 121, 30)).toBe(false);
    expect(oberflaecheImLetztenBild(mit, 0, 30)).toBe(true);
    const ganz = { ...einstellung('g', 15), oberflaeche: true as const };
    expect(oberflaecheImLetztenBild(ganz, 450, 30)).toBe(true);
    expect(oberflaecheImLetztenBild(einstellung('n', 15), 450, 30)).toBe(false);
  });
  it('sprechzeit: dauer minus Blende, wenn die nächste Einstellung mit Blende beginnt', () => {
    const d: Drehbuch = {
      ...buch,
      einstellungen: [einstellung('a', 15), einstellung('b', 15, 'blende'), einstellung('c', 15, 'blende')],
    };
    expect(d.einstellungen.map((_, i) => sprechzeit(d, i))).toEqual([14, 14, 15]);
  });
  it('sprechfassung: aussprache der Sprache, sonst der Sprechtext', () => {
    const e: Einstellung = {
      ...einstellung('s', 5), sprechtext: { de: 'In 27 Tagen.', en: 'In 27 days.' },
      aussprache: { de: 'In siebenundzwanzig Tagen.' },
    };
    expect(sprechfassung(e, 'de')).toBe('In siebenundzwanzig Tagen.');
    expect(sprechfassung(e, 'en')).toBe('In 27 days.');
    expect(sprechfassung(einstellung('t', 5), 'de')).toBe('');
  });
});
