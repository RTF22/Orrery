import { describe, expect, it } from 'vitest';
import { JSDOM } from 'jsdom';
import { parseMarkdown } from '../../src/ui/info/markdownParser.ts';
import type { Block, Inline } from '../../src/ui/info/markdownParser.ts';
import { quelltext } from '../wissen-bauen.ts';
import { WISSEN_SEITEN, WISSEN_UEBERSICHT } from '../wissen-daten.ts';
import { UEBERSICHT, abschnitte, seitenHtml, seitenNamen } from './texte.ts';

const klartext = (kinder: readonly Inline[]): string =>
  kinder.map((k) => (k.typ === 'text' ? k.text : k.typ === 'formel' ? k.tex : klartext(k.kinder))).join('');
const zeilen = (b: Block): string[] =>
  (b.typ === 'absatz' ? [klartext(b.kinder)] : b.typ === 'liste' ? b.punkte.map(klartext) : [])
    .map((t) => t.replace(/\s+/g, ' ').trim());

describe('Abschnitte zum Vorlesen', () => {
  it('sind Titel, beide Überschriften und beide Texte, lückenlos und in Reihenfolge', () => {
    for (const seite of WISSEN_SEITEN) {
      const text = (stufe: 'grundschule' | 'gymnasium'): string[] =>
        parseMarkdown(quelltext(seite, 'de', stufe)).flatMap(zeilen);
      expect(abschnitte(seitenHtml(seite.slug.de, 'de')).map((a) => a.text), seite.slug.de)
        .toEqual([seite.titel.de, 'Kurz erklärt', ...text('grundschule'), 'Genauer erklärt', ...text('gymnasium')]);
    }
  }, 60_000);

  it('gehören zum Titel, zu „Kurz erklärt“ oder zu „Genauer erklärt“, samt deren Überschrift', () => {
    const bloecke = abschnitte(seitenHtml('saturn', 'de'));
    const grenze = bloecke.findIndex((a) => a.text === 'Genauer erklärt');
    expect(bloecke.map((a) => a.teil))
      .toEqual(['titel', ...Array<string>(grenze - 1).fill('kurz'), ...Array<string>(bloecke.length - grenze).fill('genauer')]);
    expect(bloecke[1]).toMatchObject({ text: 'Kurz erklärt', teil: 'kurz' });
  });

  it('sind auf der Übersicht Titel und Einleitung', () => {
    expect(abschnitte(seitenHtml(UEBERSICHT, 'de'))).toEqual([
      { art: 'titel', teil: 'titel', text: WISSEN_UEBERSICHT.de.titel },
      { art: 'absatz', teil: 'kurz', text: WISSEN_UEBERSICHT.de.text },
    ]);
  });

  it('decken alle Seiten ab und übergehen, was data-stumm trägt', () => {
    expect(seitenNamen('de')).toHaveLength(WISSEN_SEITEN.length + 1);
    const html = '<main><h1>A</h1><div data-stumm><p>nein</p></div><p data-stumm>nein</p><ul><li>B</li></ul></main>';
    expect(abschnitte(html)).toEqual([{ art: 'titel', teil: 'titel', text: 'A' }, { art: 'punkt', teil: 'kurz', text: 'B' }]);
    const seite = new JSDOM(seitenHtml('finsternisse', 'de')).window.document;
    expect(seite.querySelectorAll('main [data-stumm]').length).toBeGreaterThan(3);
  });
});
