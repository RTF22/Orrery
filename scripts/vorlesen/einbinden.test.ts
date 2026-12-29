import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { abschnitte } from './abschnitte.ts';
import { einbinden, tonAufraeumen } from './einbinden.ts';

const HTML = `<main><h1>Titel $& </h1><div class="teil-kopf"><h2 id="kurz">Kurz erklärt</h2></div><p>Eins.</p>
<p data-stumm>stumm</p><div class="teil-kopf"><h2 id="genauer">Genauer erklärt</h2></div><p>Zwei.</p></main>`;
const BLOECKE = abschnitte(HTML).map((a, i) => ({ teil: a.teil, text: a.text, von: i * 2, bis: i * 2 + 1.5 }));

let ordner = '';
beforeEach(() => {
  ordner = mkdtempSync(join(tmpdir(), 'ton-'));
  mkdirSync(join(ordner, 'de'));
});
afterEach(() => rmSync(ordner, { recursive: true, force: true }));

const ablegen = (bloecke: unknown, datei = 'seite-12345678.mp3', mp3 = true): void => {
  writeFileSync(join(ordner, 'de', 'seite.json'), JSON.stringify({ datei, dauer: 9, bloecke }));
  if (mp3) writeFileSync(join(ordner, 'de', datei), 'ton');
};
const binden = () => einbinden(HTML, 'seite', 'de', ordner, '../../ton');

describe('einbinden', () => {
  it('passende Aufnahme: Pfad und Zeiten stehen hinter <main>', () => {
    ablegen(BLOECKE);
    const e = binden();
    expect([e.stand, e.ton]).toEqual(['mit', 'de/seite-12345678.mp3']);
    const daten = /<\/main>\n<script type="application\/json" id="vorlesen-aufnahme">(.*)<\/script>$/.exec(e.html)![1]!;
    expect(JSON.parse(daten)).toEqual({ datei: '../../ton/de/seite-12345678.mp3', zeiten: BLOECKE.map((b) => [b.von, b.bis]) });
    expect(e.html.startsWith(HTML.slice(0, HTML.indexOf('</main>')))).toBe(true);
  });
  it('geänderter Text, anderer Teil oder fehlender Abschnitt: veraltet, Seite unverändert', () => {
    for (const bloecke of [
      BLOECKE.map((b, i) => (i === 2 ? { ...b, text: 'Anders.' } : b)),
      BLOECKE.map((b, i) => (i === 2 ? { ...b, teil: 'genauer' } : b)),
      BLOECKE.slice(1),
    ]) {
      ablegen(bloecke);
      expect(binden()).toEqual({ html: HTML, stand: 'veraltet' });
    }
  });
  it('ohne MP3, mit unbrauchbarer JSON-Datei oder fremdem Dateinamen: veraltet', () => {
    ablegen(BLOECKE, 'fehlt-12345678.mp3', false);
    expect(binden().stand).toBe('veraltet');
    writeFileSync(join(ordner, 'de', 'seite.json'), '{"datei": ');
    expect(binden().stand).toBe('veraltet');
    ablegen(BLOECKE, '../x.mp3', false);
    expect(binden().stand).toBe('veraltet');
  });
  it('ohne Aufnahme oder ohne Ordner: ohne', () => {
    expect(binden()).toEqual({ html: HTML, stand: 'ohne' });
    expect(einbinden(HTML, 'seite', 'de', join(ordner, 'gibt-es-nicht'), '../ton').stand).toBe('ohne');
  });
});

describe('tonAufraeumen', () => {
  it('in dist bleiben nur die benutzten MP3, die Quelle bleibt unangetastet', () => {
    const ziel = join(ordner, 'dist');
    mkdirSync(join(ziel, 'de'), { recursive: true });
    mkdirSync(join(ziel, 'en'), { recursive: true });
    for (const d of ['de/alt-00000000.mp3', 'de/seite.json', 'en/verwaist-00000000.mp3']) writeFileSync(join(ziel, d), 'x');
    ablegen(BLOECKE);
    tonAufraeumen(ordner, ziel, new Set(['de/seite-12345678.mp3']));
    expect(readFileSync(join(ziel, 'de/seite-12345678.mp3'), 'utf8')).toBe('ton');
    expect(['de/alt-00000000.mp3', 'de/seite.json', 'en'].filter((d) => existsSync(join(ziel, d)))).toEqual([]);
    expect(existsSync(join(ordner, 'de', 'seite.json'))).toBe(true);
    tonAufraeumen(ordner, ziel, new Set());
    expect(existsSync(ziel)).toBe(false);
  });
  it('ohne Ordner in dist passiert nichts', () => {
    expect(() => tonAufraeumen(ordner, join(ordner, 'nichts'), new Set())).not.toThrow();
  });
});
