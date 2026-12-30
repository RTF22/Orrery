import { describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import {
  baue,
  inhaltsverzeichnis,
  kuerzen,
  pruefeVerweise,
  sitemap,
  slug,
  umwandeln,
  verweisUmschreiben,
} from './doku-bauen.ts';
import { seite } from './doku-vorlage.ts';

/** Eigene Beispieltexte: zwei Sprachen, je Dokument ein Bild und ein Querverweis mit Marke. */
function quelle(): string {
  const q = mkdtempSync(join(tmpdir(), 'doku-'));
  mkdirSync(join(q, 'bilder', 'entstehung'), { recursive: true });
  writeFileSync(join(q, 'bilder', 'entstehung', 'a.jpg'), 'x');
  for (const s of ['de', 'en']) {
    writeFileSync(join(q, `entstehung.${s}.md`),
      `# Ü ${s}\n\nErster Absatz.\n\n![Bild](bilder/entstehung/a.jpg)\n\n[Chronik](chronik.${s}.md#p1)\n`);
    writeFileSync(join(q, `chronik.${s}.md`), `# C ${s}\n\n<a id="p1"></a>\n## Eins\n`);
  }
  return q;
}

/**
 * Baut nach `stamm/doku` und legt an, was die Seitenvorlage außerhalb von
 * `baue` verlinkt: Stylesheet, Simulation und Symbol.
 */
function gebaut(stamm = mkdtempSync(join(tmpdir(), 'dist-'))): { stamm: string; ziel: string } {
  const ziel = join(stamm, 'doku');
  baue(quelle(), ziel, seite);
  writeFileSync(join(ziel, 'making-of', 'doku.css'), '');
  writeFileSync(join(stamm, 'index.html'), '');
  mkdirSync(join(stamm, 'symbole'));
  writeFileSync(join(stamm, 'symbole', 'orrery-192.png'), '');
  return { stamm, ziel };
}

describe('slug', () => {
  it('bildet Kennungen aus Überschriften', () => {
    expect(slug('Phase 4d – Hochschule')).toBe('phase-4d-hochschule');
    expect(slug('Größe und Maß')).toBe('grosse-und-mass');
  });
});

describe('inhaltsverzeichnis', () => {
  it('nimmt feste Marken, sonst den Slug, zählt Doppelte hoch und überspringt Code', () => {
    const md = ['# Titel', '', '<a id="phase-1"></a>', '## Phase **1**', '### Ziel', '### Ziel',
      '```', '## Kein Kopf', '```'].join('\n');
    expect(inhaltsverzeichnis(md)).toEqual([
      { ebene: 2, text: 'Phase 1', id: 'phase-1' },
      { ebene: 3, text: 'Ziel', id: 'ziel' },
      { ebene: 3, text: 'Ziel', id: 'ziel-2' },
    ]);
  });
});

describe('Setext-Überschriften', () => {
  // marked erkennt neben `##`/`###` auch Setext-Überschriften (Textzeile + Unterstreichung
  // aus `-` oder `=`, ohne Leerzeile dazwischen). inhaltsverzeichnis muss dieselben
  // Überschriften in derselben Reihenfolge zählen wie marked selbst, sonst verschiebt
  // sich still die Zuordnung der Kennungen an alle nachfolgenden Überschriften.
  const md = ['# Titel', '', 'Erste Überschrift', '---', '', '<a id="zweite"></a>', '## Zweite Überschrift', ''].join(
    '\n',
  );

  it('zählt eine Setext-Überschrift (Tiefe 2) wie eine ATX-Überschrift derselben Tiefe', () => {
    expect(inhaltsverzeichnis(md)).toEqual([
      { ebene: 2, text: 'Erste Überschrift', id: 'erste-uberschrift' },
      { ebene: 2, text: 'Zweite Überschrift', id: 'zweite' },
    ]);
  });

  it('setzt in umwandeln die richtigen Kennungen in der richtigen Reihenfolge, auch über eine Setext-Überschrift hinweg', () => {
    const u = umwandeln(md, 'de');
    expect(u.html).toContain('<h2 id="erste-uberschrift">Erste Überschrift</h2>');
    expect(u.html).toContain('<h2 id="zweite">Zweite Überschrift</h2>');
  });
});

describe('Trennstrich nach Liste, Tabelle oder Zitat ist keine Setext-Überschrift', () => {
  // marked selbst entscheidet, ob eine Zeile aus nur `-` eine Setext-Überschrift
  // ist oder ein Trennstrich: Nach einer Liste, einer Tabellenzeile oder einem
  // Zitat schließt der vorige Block bereits ab, `---` wird zu <hr>. Eine eigene,
  // handgeschriebene Erkennung (wie vor diesem Umbau) kann das nicht zuverlässig
  // unterscheiden und hält die letzte Listen-/Tabellen-/Zitatzeile fälschlich für
  // eine Überschrift — die wirkliche Überschrift danach bekäme dann die falsche
  // Kennung zugewiesen (verschoben um einen Eintrag).
  it('Liste, dann --- (kein Trennstrich als Überschrift): die echte Überschrift danach bekommt die richtige Kennung', () => {
    const md = ['# Titel', '', '- Punkt A', '- Punkt B', '---', '', '<a id="echte"></a>', '## Echte Überschrift'].join(
      '\n',
    );
    expect(inhaltsverzeichnis(md)).toEqual([{ ebene: 2, text: 'Echte Überschrift', id: 'echte' }]);
  });

  it('Tabellenzeile, dann ---: die echte Überschrift danach bekommt die richtige Kennung', () => {
    const md = [
      '# Titel',
      '',
      '| a | b |',
      '|---|---|',
      '| 1 | 2 |',
      '---',
      '',
      '<a id="echte"></a>',
      '## Echte Überschrift',
    ].join('\n');
    expect(inhaltsverzeichnis(md)).toEqual([{ ebene: 2, text: 'Echte Überschrift', id: 'echte' }]);
  });

  it('Blockquote, dann ---: die echte Überschrift danach bekommt die richtige Kennung', () => {
    const md = ['# Titel', '', '> Ein Zitat', '---', '', '<a id="echte"></a>', '## Echte Überschrift'].join('\n');
    expect(inhaltsverzeichnis(md)).toEqual([{ ebene: 2, text: 'Echte Überschrift', id: 'echte' }]);
  });

  it('ATX-Überschrift mit Marke bleibt richtig zugeordnet, auch neben den Trennstrich-Fällen oben', () => {
    const md = ['# Titel', '', 'Text.', '', '<a id="marke"></a>', '## Mit Marke'].join('\n');
    expect(inhaltsverzeichnis(md)).toEqual([{ ebene: 2, text: 'Mit Marke', id: 'marke' }]);
  });
});

describe('Zeilenenden CRLF', () => {
  // `marked` normalisiert `\r\n`/`\r` intern selbst vor dem Lexen; die Zeilen- und
  // Offset-Rechnung in inhaltsverzeichnis lief vor diesem Fix am unnormalisierten
  // Text vorbei und verlor dadurch die Zuordnung der Marke — still, ohne
  // Fehlermeldung, mit CRLF-Eingabe (Windows-Checkouts liefern oft CRLF).
  const lf = ['# Titel', '', 'Text.', '', '<a id="marke"></a>', '## Mit Marke', ''].join('\n');
  const crlf = lf.replace(/\n/g, '\r\n');

  it('inhaltsverzeichnis findet die Marke auch bei CRLF-Zeilenenden', () => {
    expect(inhaltsverzeichnis(crlf)).toEqual([{ ebene: 2, text: 'Mit Marke', id: 'marke' }]);
  });

  it('umwandeln setzt dieselbe Kennung im HTML auch bei CRLF-Zeilenenden', () => {
    const u = umwandeln(crlf, 'de');
    expect(u.html).toContain('<h2 id="marke">Mit Marke</h2>');
  });
});

describe('verweisUmschreiben', () => {
  it.each([
    ['https://example.org/a', 'https://example.org/a'],
    ['#x', '#x'],
    ['chronik.de.md#phase-1', 'chronik.html#phase-1'],
    ['entstehung.de.md', 'index.html'],
    ['entstehung.en.md', '../en/index.html'],
    ['chronik.en.md#x', '../en/chronik.html#x'],
    ['bilder/entstehung/a.jpg', '../bilder/entstehung/a.jpg'],
    ['../README.md', 'https://github.com/RTF22/Orrery/blob/master/README.md'],
    ['belege/hochschule/', 'https://github.com/RTF22/Orrery/tree/master/docs/belege/hochschule/'],
  ])('%s → %s', (ein, aus) => {
    expect(verweisUmschreiben(ein, 'de').href).toBe(aus);
  });
  it('meldet Bilder zum Kopieren', () => {
    expect(verweisUmschreiben('bilder/entstehung/a.jpg', 'de').bild).toBe('bilder/entstehung/a.jpg');
  });
  it('schreibt weitere Repository-Pfade auf GitHub um', () => {
    expect(verweisUmschreiben('ursprungsprompt.md', 'de').href).toBe(
      'https://github.com/RTF22/Orrery/blob/master/docs/ursprungsprompt.md',
    );
    expect(verweisUmschreiben('phase4d-abnahme.md#x', 'de').href).toBe(
      'https://github.com/RTF22/Orrery/blob/master/docs/phase4d-abnahme.md#x',
    );
  });
});

describe('umwandeln', () => {
  it('setzt Kennungen an Überschriften, entfernt Marken, Titel und Sprachzeile', () => {
    const md = '# Titel\n\n[English](x.en.md) | **Deutsch**\n\nText.\n\n<a id="p1"></a>\n## Eins\n\n| a | b |\n|---|---|\n| 1 | 2 |\n';
    const u = umwandeln(md, 'de');
    expect(u.titel).toBe('Titel');
    expect(u.html).toContain('<h2 id="p1">Eins</h2>');
    expect(u.html).not.toContain('<a id="p1">');
    expect(u.html).not.toContain('<h1');
    expect(u.html).not.toContain('English');
    expect(u.html).toContain('<table>');
  });

  it('maskiert Ziel, Titel und Alternativtext von Verweisen und Bildern genau einmal', () => {
    const md = '# T\n\n[Tom & Jerry](https://example.org/?a=1&b="2" "Er sagt \\"hallo\\"")\n\n'
      + '![Saturn "groß" & hell](bild.png "Ringe & Monde")\n';
    const { html } = umwandeln(md, 'de');
    expect(html).toContain('href="https://example.org/?a=1&amp;b=&quot;2&quot;"');
    expect(html).toContain('title="Er sagt &quot;hallo&quot;"');
    expect(html).toContain('alt="Saturn &quot;groß&quot; &amp; hell"');
    expect(html).toContain('title="Ringe &amp; Monde"');
    expect(html).not.toContain('&amp;amp;');
  });

  it('entschärft javascript:-Ziele', () => {
    const { html } = umwandeln('# T\n\n[klick](javascript:alert(1))\n', 'de');
    expect(html).not.toMatch(/href="\s*javascript:/i);
  });
});

describe('baue und pruefeVerweise', () => {
  it('schreibt vier Seiten, kopiert Bilder und findet keine toten Verweise', () => {
    const { stamm, ziel } = gebaut();
    for (const p of ['de/index.html', 'de/chronik.html', 'en/index.html', 'en/chronik.html', 'bilder/entstehung/a.jpg'])
      expect(existsSync(join(ziel, 'making-of', p))).toBe(true);
    expect(pruefeVerweise(ziel, stamm)).toEqual([]);
  });
  it('meldet tote Verweise und fehlende Marken', () => {
    const { stamm, ziel } = gebaut();
    const p = join(ziel, 'making-of', 'de', 'index.html');
    writeFileSync(p, readFileSync(p, 'utf8') + '<a href="fehlt.html">x</a><a href="chronik.html#nichts">y</a>');
    expect(pruefeVerweise(ziel, stamm)).toHaveLength(2);
  });
  it('findet auch bei relativer Wurzel keine toten Verweise (Regressionstest: alleDateien() lieferte relative, resolve() aber absolute Pfade)', () => {
    // Muss unterhalb des Arbeitsverzeichnisses liegen, damit relative() unten
    // tatsächlich einen relativen (nicht laufwerksübergreifenden) Pfad liefert.
    const stamm = mkdtempSync(join(process.cwd(), 'doku-rel-'));
    try {
      const { ziel } = gebaut(stamm);
      expect(pruefeVerweise(relative(process.cwd(), ziel), relative(process.cwd(), stamm))).toEqual([]);
    } finally {
      rmSync(stamm, { recursive: true, force: true });
    }
  });
});

describe('sitemap', () => {
  it('beginnt mit App-Wurzel, Doku- und Ereignisseiten, Verzeichnisform für index.html', () => {
    expect(sitemap()).toContain(
      [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        '  <url><loc>https://orrery3d.de/</loc></url>',
        '  <url><loc>https://orrery3d.de/doku/making-of/de/</loc></url>',
        '  <url><loc>https://orrery3d.de/doku/making-of/de/chronik.html</loc></url>',
        '  <url><loc>https://orrery3d.de/doku/making-of/en/</loc></url>',
        '  <url><loc>https://orrery3d.de/doku/making-of/en/chronik.html</loc></url>',
        '  <url><loc>https://orrery3d.de/ereignisse/de/</loc></url>',
        '  <url><loc>https://orrery3d.de/ereignisse/en/</loc></url>',
        '  <url><loc>https://orrery3d.de/wissen/de/</loc></url>',
      ].join('\n'),
    );
  });
  it('führt jede Wissensseite in beiden Sprachen und keine Adresse doppelt', () => {
    const adressen = [...sitemap().matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]!);
    expect(new Set(adressen).size).toBe(adressen.length);
    // 7 bisherige, 44 Seiten × 2 Sprachen, 2 Übersichten; die Sprachwahl /wissen/ ist noindex und fehlt.
    expect(adressen).toHaveLength(97);
    expect(adressen).toContain('https://orrery3d.de/wissen/de/erde/');
    expect(adressen).toContain('https://orrery3d.de/wissen/en/earth/');
    expect(adressen).not.toContain('https://orrery3d.de/wissen/');
    expect(sitemap().endsWith('</urlset>\n')).toBe(true);
  });
});

describe('pruefeVerweise mit stamm (die Seitenvorlage verlinkt bewusst aus dist/doku/ hinaus)', () => {
  it('prüft Verweise, die aus wurzel hinausführen, gegen stamm statt gegen wurzel, und meldet auch, was zufällig außerhalb von stamm existiert', () => {
    const basis = mkdtempSync(join(tmpdir(), 'stamm-'));
    // Datei außerhalb des Stamms, die es zufällig gibt — ein Verweis dorthin
    // bleibt trotzdem ein Befund, weil er über den Stamm hinausführt.
    writeFileSync(join(basis, 'index.html'), '<html></html>');

    const stamm = join(basis, 'dist');
    mkdirSync(stamm, { recursive: true });
    // Die echte Zieldatei im Stamm, außerhalb von wurzel, aber innerhalb von stamm.
    writeFileSync(join(stamm, 'index.html'), '<html></html>');

    const wurzel = join(stamm, 'doku');
    mkdirSync(wurzel, { recursive: true });
    writeFileSync(
      join(wurzel, 'seite.html'),
      '<a href="../index.html">im Stamm, vorhanden</a>' +
        '<a href="../fehlt.html">im Stamm, fehlt</a>' +
        '<a href="../../index.html">außerhalb des Stamms, obwohl dort eine Datei liegt</a>',
    );

    expect(pruefeVerweise(wurzel, stamm)).toEqual([
      'seite.html → ../fehlt.html',
      'seite.html → ../../index.html',
    ]);
  });
});

describe('pruefeVerweise und Ordnerziele', () => {
  it('verlangt im Zielordner eine index.html und sucht Marken dort', () => {
    const stamm = mkdtempSync(join(tmpdir(), 'ordner-'));
    for (const ordner of ['voll', 'leer', 'seite']) mkdirSync(join(stamm, ordner));
    writeFileSync(join(stamm, 'voll', 'index.html'), '<h2 id="da">x</h2>');
    writeFileSync(
      join(stamm, 'seite', 'index.html'),
      '<a href="../voll/">a</a><a href="../voll/#da">b</a><a href="../voll/#fehlt">c</a><a href="../leer/">d</a>',
    );
    expect(pruefeVerweise(join(stamm, 'seite'), stamm)).toEqual(['index.html → ../voll/#fehlt', 'index.html → ../leer/']);
  });
});

describe('pruefeVerweise und App-Fragmente', () => {
  it('behandelt ein Fragment mit Parametern (Deep Link) nicht als Seitenanker', () => {
    const basis = mkdtempSync(join(tmpdir(), 'frag-'));
    try {
      const stamm = join(basis, 'dist');
      const wurzel = join(stamm, 'ereignisse');
      mkdirSync(wurzel, { recursive: true });
      writeFileSync(join(stamm, 'index.html'), '<html></html>');
      writeFileSync(
        join(wurzel, 'seite.html'),
        '<a href="../#event=sofi-2027-08-02&lang=de">App</a><a href="../index.html#fehlt">Anker fehlt</a>',
      );
      expect(pruefeVerweise(wurzel, stamm)).toEqual(['seite.html → ../index.html#fehlt']);
    } finally {
      rmSync(basis, { recursive: true, force: true });
    }
  });
});

describe('pruefeVerweise mit Abfrageteil', () => {
  it('prüft bei `datei?v=…` die Datei und ignoriert den Abfrageteil, auch vor einem Anker', () => {
    const wurzel = mkdtempSync(join(tmpdir(), 'abfrage-'));
    writeFileSync(join(wurzel, 'stil.css'), '');
    writeFileSync(join(wurzel, 'ziel.html'), '<h2 id="a">A</h2>');
    writeFileSync(
      join(wurzel, 'seite.html'),
      '<link rel="stylesheet" href="stil.css?v=1a2b3c4d">' +
        '<a href="ziel.html?x=1#a">vorhanden</a>' +
        '<a href="fehlt.css?v=1">fehlt</a>',
    );
    expect(pruefeVerweise(wurzel)).toEqual(['seite.html → fehlt.css?v=1']);
  });
});

describe('kuerzen', () => {
  it('lässt kurze Texte unverändert', () => {
    expect(kuerzen('Ein kurzer Satz.', 160)).toBe('Ein kurzer Satz.');
  });
  it('schneidet an der Wortgrenze und hängt eine Ellipse an', () => {
    const k = kuerzen('Alpha Beta Gamma, Delta Epsilon', 20);
    expect(k).toBe('Alpha Beta Gamma…');
    expect(k.length).toBeLessThanOrEqual(20);
  });
  it('schneidet ein überlanges Einzelwort hart', () => {
    expect(kuerzen('Donaudampfschifffahrt', 10)).toBe('Donaudamp…');
  });
});

describe('Gliederung der Making-of-Texte', () => {
  for (const dokument of ['entstehung', 'chronik'] as const) {
    for (const sprache of ['de', 'en'] as const) {
      it(`${dokument}.${sprache}: kein h1 im Inhalt, Überschriften ohne Sprung`, () => {
        const { html } = umwandeln(readFileSync(`docs/${dokument}.${sprache}.md`, 'utf8'), sprache);
        const ebenen = [...html.matchAll(/<h([1-6])\b/g)].map((m) => Number(m[1]));
        expect(ebenen.length).toBeGreaterThan(0);
        expect(ebenen).not.toContain(1);
        let vorher = 1;
        for (const ebene of ebenen) {
          expect(ebene).toBeLessThanOrEqual(vorher + 1);
          vorher = ebene;
        }
      });
    }
  }
});
