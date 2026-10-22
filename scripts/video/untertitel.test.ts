import { describe, expect, it } from 'vitest';
import type { Drehbuch } from './drehbuch.ts';
import { assAus, haeppchen, maxZeichenFuer, teileInSaetze, teileLangenSatz, zeitstempelAss } from './untertitel.ts';
import { DREHBUECHER } from './drehbuecher.ts';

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
  it('maskiert Klammern und wandelt den Zeilenumbruch im Sprechtext in ein Leerzeichen', () => {
    expect(ass).toContain('Hallo \\{Welt\\} zweite Zeile');
  });
  it('schreibt Bildtexte mit Einstellungsversatz', () => {
    const b = zeilen.filter((z) => z.includes(',Bildtext,'));
    expect(b).toHaveLength(2);
    expect(b[0]).toContain('0:00:01.00,0:00:02.00');
    expect(b[0]).toContain('Titel');
    expect(b[1]).toContain('{\\an2}Unten');
  });
});

describe('Häppchen', () => {
  const drei = 'Eins zwei drei. Vier fünf sechs sieben acht! Neun zehn?';
  it('drei Sätze ergeben drei Dialogue-Zeilen mit lückenlosen, wortanteiligen Zeiten', () => {
    const h = haeppchen(drei, 10, 12);
    expect(h).toHaveLength(3);
    expect(h[0]!.von).toBe(10);
    expect(h[2]!.bis).toBe(22);
    expect(h[0]!.bis).toBeCloseTo(h[1]!.von, 12);
    expect(h[1]!.bis).toBeCloseTo(h[2]!.von, 12);
    // 3, 5 und 2 Wörter von 10 in 12 s
    expect(h[0]!.bis - h[0]!.von).toBeCloseTo(3.6, 9);
    expect(h[1]!.bis - h[1]!.von).toBeCloseTo(6, 9);
    const d: Drehbuch = { ...D, einstellungen: [{ ...D.einstellungen[0]!, sprechtext: { de: drei, en: '' }, bildtexte: [] }] };
    expect(assAus(d, 'de').split('\n').filter((z) => z.includes(',Sprechtext,,'))).toHaveLength(3);
  });
  it('teilt Dezimalzahlen und Abkürzungen nicht', () => {
    expect(teileInSaetze('Der Winkel beträgt 19,5° und der Abstand 30.1 AU.')).toHaveLength(1);
    expect(teileInSaetze('Das gilt z. B. für Mars. Dann Erde.')).toHaveLength(2);
  });
  it('teilt einen langen Satz am mittleren Komma', () => {
    const satz = 'Eins zwei drei vier, fünf sechs sieben acht, neun zehn elf zwölf dreizehn vierzehn fünfzehn sechzehn.';
    const t = teileLangenSatz(satz);
    expect(t).toEqual(['Eins zwei drei vier, fünf sechs sieben acht,', 'neun zehn elf zwölf dreizehn vierzehn fünfzehn sechzehn.']);
  });
  it('setzt im Hochformat 540×960 den Sprechtext auf 24 und den Bildtext auf 32', () => {
    const z = assAus({ ...D, breite: 540, hoehe: 960 }, 'de').split('\n');
    expect(z.find((l) => l.startsWith('Style: Sprechtext'))).toMatch(/Segoe UI,24,/);
    expect(z.find((l) => l.startsWith('Style: Bildtext'))).toMatch(/Segoe UI,32,/);
  });
});

describe('Ordinalzahl und Zeichengrenze', () => {
  it('teilt nach einer Ordinalzahl nicht', () => {
    const t = teileInSaetze('Am 19. Februar 2027 steht er der Sonne genau gegenüber. Ptolemäus sah das anders.');
    expect(t).toHaveLength(2);
    expect(t[0]).toBe('Am 19. Februar 2027 steht er der Sonne genau gegenüber.');
  });
  it('maxZeichen: 80 bei 540 px, 144 bei 960 px', () => {
    expect(maxZeichenFuer(540, 24)).toBe(80);
    expect(maxZeichenFuer(960, 24)).toBe(144);
  });
  it('teilt einen langen Satz ohne Komma am mittleren Wort', () => {
    const satz = 'aaaaaaaaaa bbbbbbbbbb cccccccccc dddddddddd eeeeeeeeee ffffffffff gggggggggg hhhhhhhhhh iiiiiiiiii';
    const t = teileLangenSatz(satz, 80);
    expect(t.length).toBeGreaterThan(1);
    expect(t.every((x) => x.length <= 80)).toBe(true);
    expect(t.join(' ')).toBe(satz);
    expect(t[0]).toBe('aaaaaaaaaa bbbbbbbbbb cccccccccc dddddddddd eeeeeeeeee');
  });
  it('kein Dialogue-Text der Drehbücher ist länger als maxZeichen', () => {
    for (const [name, d] of Object.entries(DREHBUECHER)) {
      const max = maxZeichenFuer(d.breite, Math.round(Math.min(d.breite, d.hoehe) * 0.045));
      for (const sprache of ['de', 'en'] as const) {
        const zeilen = assAus(d, sprache).split('\n').filter((z) => z.includes(',Sprechtext,,'));
        for (const z of zeilen) {
          const text = z.split(',').slice(9).join(',');
          expect(text.length, `${name}/${sprache}: ${text}`).toBeLessThanOrEqual(max);
        }
      }
    }
  });
});
