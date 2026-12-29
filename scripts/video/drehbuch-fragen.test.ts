import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { WISSEN_SEITEN } from '../wissen-daten';
import { abschnitte, seitenHtml } from '../vorlesen/texte';
import { sprechfassung as vorlesefassung } from '../vorlesen/sprechfassung';
import { FRAGE_SHORTS } from './drehbuch-fragen';
import { WISSEN } from './drehbuch-wissen';
import { SPRECHDAUER } from './fragen-dauern';
import { gesamtdauer, sprechfassung, sprechzeit, startzeiten } from './drehbuch';
import type { Sprache } from './drehbuch';
import { anzeigeZeiten } from './seitenton';
import { TON_NACHLAUF, TON_VORLAUF } from './ton';
import { teileInSaetze } from './untertitel';

const SPRACHEN: Sprache[] = ['de', 'en'];
const BUECHER = [...Object.values(FRAGE_SHORTS), WISSEN];
const LAENGEN = JSON.parse(readFileSync('scripts/video/tonlaengen.json', 'utf8')) as Record<string, Partial<Record<Sprache, number>>>;

describe('Videos zu den Wissensseiten', () => {
  for (const sprache of SPRACHEN) {
    it(`Text mit Seitenaufnahme steht wortgleich und in dieser Reihenfolge auf der Wissensseite (${sprache})`, () => {
      for (const d of BUECHER) {
        const stand = new Map<string, number>();
        for (const e of d.einstellungen.filter((x) => x.seite)) {
          const { name, abschnitt } = e.seite!;
          expect(WISSEN_SEITEN.some((s) => s.slug[sprache] === name[sprache]), name[sprache]).toBe(true);
          const text = abschnitte(seitenHtml(name[sprache], sprache))[abschnitt]!.text;
          const ort = `${name[sprache]}/${abschnitt}`;
          const stelle = text.indexOf(e.sprechtext[sprache], stand.get(ort) ?? 0);
          expect(stelle, `${d.id}/${e.id}: ${e.sprechtext[sprache].slice(0, 40)}`).toBeGreaterThanOrEqual(0);
          stand.set(ort, stelle + e.sprechtext[sprache].length);
          // Der Ausschnitt wird im gesprochenen Text gesucht.
          expect(vorlesefassung(text, sprache), e.id).toContain(vorlesefassung(e.sprechtext[sprache], sprache));
        }
      }
      // Baut ganze Seiten; unter Last dauert das länger als die üblichen fünf Sekunden.
    }, 30_000);

    it(`Untertitel: gleich viele Sätze in Anzeige und Sprechfassung (${sprache})`, () => {
      for (const d of BUECHER) for (const e of d.einstellungen) {
        expect(teileInSaetze(vorlesefassung(sprechfassung(e, sprache), sprache)).length, e.id).toBe(teileInSaetze(e.sprechtext[sprache]).length);
      }
    });
  }

  it('jede Einstellung hat eine Aufnahme in beiden Sprachen, und die Zeit reicht dafür', () => {
    for (const d of BUECHER) d.einstellungen.forEach((e, i) => {
      for (const s of SPRACHEN) {
        const laenge = LAENGEN[`${d.id}/${e.id}`]?.[s];
        expect(laenge, `${d.id}/${e.id} ${s}`).toBeGreaterThan(0);
        expect(laenge! + TON_VORLAUF + TON_NACHLAUF, `${d.id}/${e.id} ${s}`).toBeLessThanOrEqual(sprechzeit(d, i) + 1e-9);
      }
      expect(SPRECHDAUER[e.id], e.id).toBeGreaterThan(0);
    });
  });

  it('Shorts bleiben unter 45 s, das Hauptvideo unter zwei Minuten', () => {
    for (const d of Object.values(FRAGE_SHORTS)) expect(gesamtdauer(d), d.id).toBeLessThanOrEqual(45);
    expect(gesamtdauer(WISSEN)).toBeLessThanOrEqual(120);
  });

  it('verteilt die Satzzeiten der Aufnahme auf die angezeigten Wörter', () => {
    const z = anzeigeZeiten('Eins zwei. Drei 3D.', 'Eins zwei. Drei drei De.', [[0, 1], [1, 2], [3, 4], [4, 5], [5, 6]]);
    expect(z.map((w) => w.text)).toEqual(['Eins', 'zwei.', 'Drei', '3D.']);
    expect([z[0]!.start, z[1]!.end, z[2]!.start, z[3]!.end].map((x) => Math.round(x * 100) / 100)).toEqual([0, 2, 3, 6]);
  });

  it('Kapitel des Hauptvideos: mindestens drei, das erste bei 0:00, jedes mindestens 10 s lang (Vorgabe von YouTube)', () => {
    const starts = startzeiten(WISSEN).filter((_, i) => WISSEN.einstellungen[i]!.kapitel);
    expect(starts.length).toBeGreaterThanOrEqual(3);
    expect(starts[0]).toBe(0);
    [...starts, gesamtdauer(WISSEN)].forEach((s, i, alle) => { if (i > 0) expect(s - alle[i - 1]!).toBeGreaterThanOrEqual(10); });
  });
});
