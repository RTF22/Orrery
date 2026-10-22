import { describe, expect, it } from 'vitest';
import type { Drehbuch } from './drehbuch.ts';
import { assAus, zeitstempelAss } from './untertitel.ts';

const D: Drehbuch = {
  id: 't', breite: 960, hoehe: 540, fps: 30,
  einstellungen: [
    {
      id: 'a', dauer: 4, art: 'kamera', jdStart: 0, tageJeSekunde: 0, preset: 'schaubild', anzeige: {},
      sprechtext: { de: 'Hallo {Welt}\nzweite Zeile', en: 'Hello' }, quellen: [],
      bildtexte: [{ von: 1, bis: 2, ort: 'oben', text: { de: 'Titel', en: 'Title' } }, { von: 2, bis: 3, ort: 'unten', text: { de: 'Unten', en: 'Down' } }],
    },
    {
      id: 'b', dauer: 4, art: 'kamera', jdStart: 0, tageJeSekunde: 0, preset: 'schaubild', anzeige: {},
      sprechtext: { de: '', en: '' }, quellen: [], uebergang: 'blende',
    },
    {
      id: 'c', dauer: 2, art: 'kamera', jdStart: 0, tageJeSekunde: 0, preset: 'schaubild', anzeige: {},
      sprechtext: { de: 'Dritte', en: 'Third' }, quellen: [],
    },
  ],
};

describe('zeitstempelAss', () => {
  it('formatiert Sekunden als H:MM:SS.cc', () => {
    expect(zeitstempelAss(61.5)).toBe('0:01:01.50');
    expect(zeitstempelAss(0)).toBe('0:00:00.00');
    expect(zeitstempelAss(3725.25)).toBe('1:02:05.25');
  });
});

describe('assAus', () => {
  const ass = assAus(D, 'de');
  const zeilen = ass.split('\n');
  it('hat Kopf mit Maßen und Stilen', () => {
    expect(ass).toContain('PlayResX: 960');
    expect(ass).toContain('PlayResY: 540');
    expect(zeilen.find((z) => z.startsWith('Style: Sprechtext'))).toMatch(/Segoe UI,24,/);
    expect(zeilen.find((z) => z.startsWith('Style: Bildtext'))).toMatch(/Segoe UI,32,/);
  });
  it('schreibt je Einstellung mit Sprechtext genau eine Zeile', () => {
    const sprech = zeilen.filter((z) => z.startsWith('Dialogue:') && z.includes(',Sprechtext,'));
    expect(sprech).toHaveLength(2);
    expect(sprech[0]).toContain('0:00:00.00,0:00:04.00');
    // c beginnt nach b mit Blende: 4 + 4 - 1 = 7
    expect(sprech[1]).toContain('0:00:07.00,0:00:09.00');
  });
  it('maskiert Klammern und setzt Zeilenumbruch als N-Befehl', () => {
    expect(ass).toContain('Hallo \\{Welt\\}\\Nzweite Zeile');
  });
  it('schreibt Bildtexte mit Einstellungsversatz', () => {
    const b = zeilen.filter((z) => z.includes(',Bildtext,'));
    expect(b).toHaveLength(2);
    expect(b[0]).toContain('0:00:01.00,0:00:02.00');
    expect(b[0]).toContain('Titel');
    expect(b[1]).toContain('{\\an2}Unten');
  });
});
