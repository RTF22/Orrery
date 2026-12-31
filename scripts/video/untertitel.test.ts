import { describe, expect, it } from 'vitest';
import type { Drehbuch } from './drehbuch.ts';
import { SRT_MAX_ZEICHEN, assAus, haeppchen, srtAus, teileInSaetze, teileLangenSatz, zeitstempelAss, zeitstempelSrt } from './untertitel.ts';
import { drehbuecherFuer } from './drehbuecher.ts';
import { sprechzeit, startzeiten } from './drehbuch.ts';
import type { Einstellung } from './drehbuch.ts';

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

describe('zeitstempelSrt', () => {
  it('formatiert Sekunden als HH:MM:SS,mmm', () => {
    expect(zeitstempelSrt(61.5)).toBe('00:01:01,500');
    expect(zeitstempelSrt(0)).toBe('00:00:00,000');
    expect(zeitstempelSrt(3725.2504)).toBe('01:02:05,250');
    expect(zeitstempelSrt(-1)).toBe('00:00:00,000');
  });
});

describe('assAus: nur Bildtexte', () => {
  const ass = assAus(D, 'de');
  const zeilen = ass.split('\n');
  it('hat Kopf mit Maßen und nur den Bildtext-Stil', () => {
    expect(ass).toContain('PlayResX: 960');
    expect(ass).toContain('PlayResY: 540');
    expect(zeilen.find((z) => z.startsWith('Style: Bildtext'))).toMatch(/Segoe UI,32,/);
    expect(zeilen.filter((z) => z.startsWith('Style:'))).toHaveLength(1);
  });
  it('enthält keinen Sprechtext', () => {
    expect(ass).not.toContain('Hallo');
    expect(ass).not.toContain('Dritte');
    expect(zeilen.filter((z) => z.startsWith('Dialogue:'))).toHaveLength(2);
  });
  it('schreibt Bildtexte mit Einstellungsversatz', () => {
    const b = zeilen.filter((z) => z.includes(',Bildtext,'));
    expect(b).toHaveLength(2);
    expect(b[0]).toContain('0:00:01.00,0:00:02.00');
    expect(b[0]).toContain('Titel');
    expect(b[1]).toContain('{\\an2}Unten');
  });
  it('setzt im Hochformat 540×960 den Bildtext auf 32', () => {
    const z = assAus({ ...D, breite: 540, hoehe: 960 }, 'de').split('\n');
    expect(z.find((l) => l.startsWith('Style: Bildtext'))).toMatch(/Segoe UI,32,/);
  });
});

interface Eintrag { nr: number; von: number; bis: number; text: string }

/** Liest SRT zurück; prüft dabei Nummerierung und Zeitformat. */
function liesSrt(srt: string): Eintrag[] {
  const sek = (t: string): number => {
    const m = /^(\d\d):(\d\d):(\d\d),(\d\d\d)$/.exec(t);
    if (!m) throw new Error(`Zeitstempel ${t}`);
    return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4]) / 1000;
  };
  if (srt.trim() === '') return [];
  return srt.trim().split(/\n\n/).map((block) => {
    const [nr, zeit, ...text] = block.split('\n');
    const [von, bis] = zeit!.split(' --> ');
    return { nr: Number(nr), von: sek(von!), bis: sek(bis!), text: text.join('\n') };
  });
}

describe('srtAus', () => {
  const srt = srtAus(D, 'de');
  const e = liesSrt(srt);
  it('schreibt je Einstellung mit Sprechtext einen Eintrag, fortlaufend nummeriert', () => {
    expect(e.map((x) => x.nr)).toEqual([1, 2]);
    expect(srt).toContain('1\n00:00:00,000 --> 00:00:03,000\n');
    // a endet vor der Blende von b (Sprechzeit 3 s); c beginnt bei 4 + 4 - 1 = 7
    expect(srt).toContain('2\n00:00:07,000 --> 00:00:09,000\n');
  });
  it('übernimmt den Text ohne ASS-Maskierung, Zeilenumbruch als Leerzeichen', () => {
    expect(e[0]!.text).toBe('Hallo {Welt} zweite Zeile');
  });
  it('enthält keine Bildtexte', () => {
    expect(srt).not.toContain('Titel');
    expect(srt).not.toContain('Unten');
  });
  it('endet mit genau einem Zeilenumbruch', () => {
    expect(srt.endsWith('Dritte\n')).toBe(true);
  });
  it('ohne Sprechtext leer', () => {
    expect(srtAus({ ...D, einstellungen: [D.einstellungen[1]!] }, 'de')).toBe('');
  });
});

describe('Häppchen', () => {
  const drei = 'Eins zwei drei. Vier fünf sechs sieben acht! Neun zehn?';
  it('drei Sätze ergeben drei Einträge mit lückenlosen, wortanteiligen Zeiten', () => {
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
    expect(liesSrt(srtAus(d, 'de'))).toHaveLength(3);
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
});

describe('Ordinalzahl und Zeichengrenze', () => {
  it('teilt nach einer Ordinalzahl nicht', () => {
    const t = teileInSaetze('Am 19. Februar 2027 steht er der Sonne genau gegenüber. Ptolemäus sah das anders.');
    expect(t).toHaveLength(2);
    expect(t[0]).toBe('Am 19. Februar 2027 steht er der Sonne genau gegenüber.');
  });
  it('teilt einen langen Satz ohne Komma am mittleren Wort', () => {
    const satz = 'aaaaaaaaaa bbbbbbbbbb cccccccccc dddddddddd eeeeeeeeee ffffffffff gggggggggg hhhhhhhhhh iiiiiiiiii';
    const t = teileLangenSatz(satz, 80);
    expect(t.length).toBeGreaterThan(1);
    expect(t.every((x) => x.length <= 80)).toBe(true);
    expect(t.join(' ')).toBe(satz);
    expect(t[0]).toBe('aaaaaaaaaa bbbbbbbbbb cccccccccc dddddddddd eeeeeeeeee');
  });
  it('trennt nicht hinter einer Zahl', () => {
    const satz = 'Cassini tauchte 2017 zweiundzwanzigmal durch den 2 000 km breiten Spalt zwischen Ring und Planet.';
    expect(teileLangenSatz(satz, 80)).toEqual([
      'Cassini tauchte 2017 zweiundzwanzigmal durch den', '2 000 km breiten Spalt zwischen Ring und Planet.',
    ]);
  });
  it('kein Eintrag der Drehbücher ist länger als zwei Untertitelzeilen (SRT_MAX_ZEICHEN = 84)', () => {
    expect(SRT_MAX_ZEICHEN).toBe(84);
    for (const sprache of ['de', 'en'] as const) {
      for (const [name, d] of Object.entries(drehbuecherFuer(sprache))) {
        for (const x of liesSrt(srtAus(d, sprache))) {
          expect(x.text.length, `${name}/${sprache}: ${x.text}`).toBeLessThanOrEqual(SRT_MAX_ZEICHEN);
        }
      }
    }
  });
});

function ueberlappungen(eintraege: Eintrag[]): number {
  const s = [...eintraege].sort((a, b) => a.von - b.von);
  let n = 0;
  for (let i = 1; i < s.length; i++) if (s[i]!.von < s[i - 1]!.bis - 1e-6) n++;
  return n;
}

const eins = (id: string, uebergang?: 'blende', extra: Partial<Einstellung> = {}): Einstellung => ({
  id, dauer: 15, art: 'kamera', jdStart: 0, tageJeSekunde: 0, preset: 'schaubild', anzeige: {},
  sprechtext: { de: 'Erster Satz hier. Zweiter Satz folgt dort. Dritter Satz endet bald.', en: 'One. Two. Three.' },
  quellen: [], ...(uebergang ? { uebergang } : {}), ...extra,
});

describe('srtAus: Sprechzeit vor Blenden', () => {
  const drei: Drehbuch = {
    id: 't3', breite: 960, hoehe: 540, fps: 30,
    einstellungen: [eins('a'), eins('b', 'blende'), eins('c', 'blende')],
  };
  it('keine zwei Einträge überlappen, das letzte Häppchen endet bei start + sprechzeit', () => {
    const z = liesSrt(srtAus(drei, 'de'));
    expect(ueberlappungen(z)).toBe(0);
    const starts = startzeiten(drei);
    drei.einstellungen.forEach((_, i) => {
      const start = starts[i]!;
      const ende = start + sprechzeit(drei, i);
      const inDieser = z.filter((x) => x.von >= start - 1e-6 && x.von < ende - 1e-6);
      expect(Math.max(...inDieser.map((x) => x.bis))).toBeCloseTo(ende, 2);
    });
  });
  it.each(['de', 'en'] as const)('Langfassung ohne Überlappung (%s)', (sprache) => {
    const lang = drehbuecherFuer(sprache)['lang']!;
    expect(ueberlappungen(liesSrt(srtAus(lang, sprache)))).toBe(0);
  });
});
