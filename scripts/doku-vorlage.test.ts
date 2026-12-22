import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { DOKU_CSS, SEITEN_STAMM, dokuWurzelSeite, seite, sprachwahlLinks, sprachwahlSeite } from './doku-vorlage.ts';
import { FARBSCHEMA_CSS } from './doku-farbschema.ts';
import { RECHTSSEITEN } from '../src/data/rechtsseiten.ts';

const d = {
  sprache: 'de' as const, dokument: 'chronik' as const, titel: 'Chronik <Test>', beschreibung: 'Kurz & gut',
  html: '<h2 id="p1">Eins</h2><h3 id="z">Ziel</h3>',
  toc: [{ ebene: 2 as const, text: 'Eins', id: 'p1' }, { ebene: 3 as const, text: 'Ziel', id: 'z' }],
};

describe('seite', () => {
  const h = seite(d);
  it('Kopfzeile bleibt mit 40-px-Knöpfen bei 60 px (Polster + Knopf + Rand ≤ 60)', () => {
    const m = /\.kopf \{[^}]*padding: ([\d.]+)rem 1rem/.exec(DOKU_CSS);
    expect(m).not.toBeNull();
    expect(2 * Number(m![1]) * 16 + 40 + 1).toBeLessThanOrEqual(60);
  });
  it('Ausgeklappte Leiste beginnt unterhalb des Knopfs „Inhalt“', () => {
    const knopf = /\.navknopf \{[^}]*top: ([\d.]+)rem;[^}]*min-height: (\d+)px/.exec(DOKU_CSS);
    const leiste = /@media \(max-width: 899px\) \{[^@]*?\.nav \{[^}]*padding: ([\d.]+)rem 1rem 1rem/.exec(DOKU_CSS);
    expect(knopf).not.toBeNull();
    expect(leiste).not.toBeNull();
    const knopfUnten = Number(knopf![1]) * 16 + Number(knopf![2]);
    expect(Number(leiste![1]) * 16).toBeGreaterThanOrEqual(knopfUnten + 8);
  });
  it('Kopfzeile bleibt auch am Touchgerät mit 44-px-Knöpfen bei 60 px', () => {
    const m = /@media \(pointer: coarse\) \{[^}]*\.kopf \{[^}]*padding: ([\d.]+)rem 1rem/.exec(DOKU_CSS);
    expect(m).not.toBeNull();
    expect(2 * Number(m![1]) * 16 + 44 + 1).toBeLessThanOrEqual(60);
  });
  it('Fußzeile nennt die Leseansicht des Browsers in der Seitensprache', () => {
    expect(h.slice(h.indexOf('<footer'))).toContain('<p class="fuss-hinweis">Tipp: Die Leseansicht des Browsers kann diese Seite ebenfalls vorlesen.</p>');
    const en = seite({ ...d, sprache: 'en' });
    expect(en.slice(en.indexOf('<footer'))).toContain("<p class=\"fuss-hinweis\">Tip: Your browser's reader view can also read this page aloud.</p>");
  });
  it('Farbschalter steht in der Kopfzeile vor der Sprachwahl', () => {
    const kopf = h.slice(h.indexOf('<header'), h.indexOf('</header>'));
    expect(kopf.indexOf('id="farbschema-knopf"')).toBeGreaterThan(0);
    expect(kopf.indexOf('id="farbschema-knopf"')).toBeLessThan(kopf.indexOf('class="sprachwahl"'));
  });
  it('bindet das Farbschema ein: theme-color je Schema, Farbvariablen am Anfang des Stylesheets', () => {
    expect(h).toContain('media="(prefers-color-scheme: light)"');
    expect(h).not.toContain('<meta name="theme-color" content="#0f172a">');
    expect(DOKU_CSS.startsWith(FARBSCHEMA_CSS)).toBe(true);
  });
  it('setzt Sprache, maskierten Titel und Beschreibung', () => {
    expect(h).toContain('<html lang="de">');
    expect(h).toContain('<title>Chronik &lt;Test&gt; · Orrery</title>');
    expect(h).toContain('content="Kurz &amp; gut"');
  });
  it('verlinkt die andere Sprache auf dieselbe Seite und setzt hreflang absolut', () => {
    expect(h).toContain('href="../en/chronik.html"');
    expect(h).toMatch(/hreflang="en" href="https:\/\/orrery3d\.de\/doku\/making-of\/en\/chronik\.html"/);
  });
  it('führt das Inhaltsverzeichnis mit beiden Ebenen', () => {
    expect(h).toContain('href="#p1"');
    expect(h).toContain('href="#z"');
  });
  it('markiert die aktuelle Seite und verlinkt die Simulation relativ', () => {
    expect(h).toMatch(/href="chronik\.html"[^>]*aria-current="page"/);
    expect(h).toContain('href="../../../index.html"');
  });
  it('setzt Canonical, og:url und og:image absolut', () => {
    expect(h).toContain('<link rel="canonical" href="https://orrery3d.de/doku/making-of/de/chronik.html">');
    expect(h).toContain('<meta property="og:url" content="https://orrery3d.de/doku/making-of/de/chronik.html">');
    expect(h).toContain('<meta property="og:image" content="https://orrery3d.de/doku/making-of/bilder/orrery-saturn.jpg">');
  });
  it('verlinkt in der Fußzeile Impressum und Datenschutz in der Seitensprache', () => {
    const fuss = h.slice(h.indexOf('<footer'));
    expect(fuss).toContain(`<a href="${RECHTSSEITEN.de.impressum}">Impressum</a>`);
    expect(fuss).toContain(`<a href="${RECHTSSEITEN.de.datenschutz}">Datenschutz</a>`);
    const en = seite({ ...d, sprache: 'en' });
    const fussEn = en.slice(en.indexOf('<footer'));
    expect(fussEn).toContain(`<a href="${RECHTSSEITEN.en.impressum}">Legal notice</a>`);
    expect(fussEn).toContain(`<a href="${RECHTSSEITEN.en.datenschutz}">Privacy</a>`);
  });
  it('verlinkt in der Fußzeile die Ereignisseite der Seitensprache', () => {
    expect(h.slice(h.indexOf('<footer'))).toContain(`<a href="${SEITEN_STAMM}/ereignisse/de/">Finsternisse 2026–2035</a>`);
    const en = seite({ ...d, sprache: 'en' });
    expect(en.slice(en.indexOf('<footer'))).toContain(`<a href="${SEITEN_STAMM}/ereignisse/en/">Eclipses 2026–2035</a>`);
  });
  it('x-default zeigt auf die englische Fassung', () => {
    expect(h).toMatch(/hreflang="x-default" href="https:\/\/orrery3d\.de\/doku\/making-of\/en\/chronik\.html"/);
  });
  it('der sichtbare Sprachumschalter im Kopf bleibt relativ', () => {
    expect(h).toContain('<nav class="sprachwahl"');
    expect(h).toContain('href="../en/chronik.html">EN</a>');
  });
  it('bindet das Stylesheet mit einer Kennung aus seinem Inhalt ein (neuer Inhalt, neue Adresse)', () => {
    const kennung = createHash('sha256').update(DOKU_CSS).digest('hex').slice(0, 8);
    expect(h).toContain(`<link rel="stylesheet" href="../doku.css?v=${kennung}">`);
  });
  it('lädt nichts von außen außer Canonical und Alternate', () => {
    expect(h).not.toMatch(/<script[^>]+src="https?:/);
    const linkKennzeichen = [...h.matchAll(/<link\b[^>]*>/g)].map((treffer) => treffer[0]);
    const ladend = linkKennzeichen.filter(
      (tag) => /(?:src|href)="https?:/.test(tag) && !/rel="(canonical|alternate)"/.test(tag),
    );
    expect(ladend).toEqual([]);
  });
  it('ohne Skript bleibt die Navigation am Desktop stehen, nur schmal wird sie statisch', () => {
    const noscript = h.slice(h.indexOf('<noscript>'), h.indexOf('</noscript>'));
    const schmal = noscript.match(/@media \(max-width: 899px\)\{([\s\S]*?)\}\s*\}/);
    expect(schmal?.[1]).toContain('position:static');
    expect(noscript.replace(schmal?.[0] ?? '', '')).not.toMatch(/\.nav\{/);
  });
});

describe('SEITEN_STAMM stimmt mit den statischen Dateien überein', () => {
  it('robots.txt verweist auf die Sitemap unter der Konstante', () => {
    expect(readFileSync('public/robots.txt', 'utf8')).toContain(`Sitemap: ${SEITEN_STAMM}/sitemap.xml`);
  });
  it('index.html trägt die Canonical-Adresse der Konstante', () => {
    const kopf = readFileSync('index.html', 'utf8');
    expect(kopf).toContain('rel="canonical"');
    expect(kopf).toContain(`href="${SEITEN_STAMM}/"`);
  });
});

describe('Weiterleitungen', () => {
  it('Sprachwahl fällt auf Englisch zurück und bietet Links ohne Skript', () => {
    const h = sprachwahlSeite();
    expect(h).toContain("startsWith('de')");
    expect(h).toContain('href="en/"');
    expect(h).toContain('href="de/"');
  });
  it('Doku-Wurzel leitet auf making-of/', () => {
    expect(dokuWurzelSeite()).toContain('url=making-of/');
  });
});

describe('sprachwahlLinks', () => {
  it('verlinkt die Startseite auf das Verzeichnis, ohne index.html', () => {
    const de = sprachwahlLinks('de', 'index.html');
    expect(de).toContain('href="../en/"');
    expect(de).not.toContain('index.html');
    const en = sprachwahlLinks('en', 'index.html');
    expect(en).toContain('href="../de/"');
    expect(en).not.toContain('index.html');
  });
  it('behält bei Unterseiten den Dateinamen', () => {
    expect(sprachwahlLinks('en', 'chronik.html')).toContain('href="../de/chronik.html"');
    expect(sprachwahlLinks('de', 'chronik.html')).toContain('href="../en/chronik.html"');
  });
});
