import { beforeAll, describe, expect, it } from 'vitest';
import { JSDOM } from 'jsdom';
import { existsSync, readdirSync } from 'node:fs';
import { bodies, bodyIndex } from '../src/data/index.ts';
import { ereignisZuKennung } from '../src/data/ereignisse.ts';
import { QUELLEN, quelleFinden, quellenFuer } from '../src/data/quellen.ts';
import { SCENES } from '../src/data/scenes.ts';
import { THEMEN } from '../src/data/themen.ts';
import { verweisAufloesen } from '../src/data/verweise.ts';
import { fragmentAuswerten } from '../src/store/deeplink.ts';
import { parseMarkdown } from '../src/ui/info/markdownParser.ts';
import { sprachwahlSeite } from './doku-vorlage.ts';
import { ereignisSeite } from './ereignisse-bauen.ts';
import {
  KOERPER, appLink, kurzname, quelltext, seiteZu, textHtml, uebersichtHtml, verweisZiel, wissenSeiteHtml,
} from './wissen-bauen.ts';
import { ANSICHTEN, ANSICHT_BREITEN, KUGELN, KUGEL_BREITEN } from './wissen-bilder-daten.ts';
import { WISSEN_CSS } from './wissen-gestaltung.ts';
import { WISSEN_GRUPPEN, WISSEN_SEITEN, WISSEN_UEBERSICHT, wissenAdresse, wissenSeite } from './wissen-daten.ts';

const SPRACHEN = ['de', 'en'] as const;
const FAELLE = WISSEN_SEITEN.flatMap((seite) => SPRACHEN.map((sprache) => ({ seite, sprache, name: `${sprache}/${seite.slug[sprache]}` })));

/** Leserlicher Text einer Quelldatei ohne deren Überschrift, unabhängig vom Parser der App gewonnen. */
function klartext(markdown: string): string {
  return markdown
    .replace(/^# .*$/m, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\*\*/g, '')
    .replace(/^- /gm, '')
    .replace(/\s+/g, ' ')
    .trim();
}

describe('Verzeichnis der Wissensseiten', () => {
  it('führt Titel, Beschreibung und Slug je Sprache nur einmal und in brauchbarer Länge', () => {
    for (const sprache of SPRACHEN) {
      for (const feld of ['titel', 'beschreibung', 'slug'] as const) {
        const werte = WISSEN_SEITEN.map((s) => s[feld][sprache]);
        expect(new Set(werte).size).toBe(werte.length);
      }
      for (const s of WISSEN_SEITEN) {
        expect(s.slug[sprache]).toMatch(/^[a-z]+(-[a-z]+)*$/);
        expect(s.titel[sprache].length).toBeLessThanOrEqual(70);
        expect(s.beschreibung[sprache].length).toBeGreaterThanOrEqual(70);
        expect(s.beschreibung[sprache].length).toBeLessThanOrEqual(160);
      }
    }
    expect(new Set(WISSEN_SEITEN.map((s) => s.kennung)).size).toBe(WISSEN_SEITEN.length);
  });

  it('führt jeden Körper der App und jedes Thema außer den reinen Hochschulthemen genau einmal', () => {
    const erwartet = [
      ...bodies.map((b) => `objekt:${b.id}`),
      ...THEMEN.filter((t) => existsSync(`src/data/texte/de/gymnasium/thema-${t.id}.md`)).map((t) => `thema:${t.id}`),
    ];
    expect(WISSEN_SEITEN.map((s) => s.kennung).sort()).toEqual(erwartet.sort());
    expect(WISSEN_SEITEN).toHaveLength(44);
  });

  it('ordnet jeden Körper in die Gruppe seiner Art, Monde zu ihrem Mutterkörper', () => {
    const gruppe = (b: { id: string; kind: string; parent: string | null }): string => {
      if (b.kind === 'dwarf') return 'Dwarf planets';
      if (b.kind !== 'moon') return 'The Sun and the planets';
      return WISSEN_GRUPPEN.find((g) => g.titel.en.startsWith('Moons of') && g.titel.en.toLowerCase().includes(b.parent!))!.titel.en;
    };
    for (const g of WISSEN_GRUPPEN.slice(1)) {
      for (const s of g.seiten) expect(gruppe(bodyIndex[s.kennung.slice('objekt:'.length)]!)).toBe(g.titel.en);
    }
    expect(WISSEN_GRUPPEN[0]!.seiten.every((s) => s.kennung.startsWith('thema:'))).toBe(true);
  });

  it('nennt nur Texte, die es in beiden Sprachen und beiden Stufen gibt', () => {
    for (const { seite, sprache } of FAELLE) {
      for (const stufe of ['grundschule', 'gymnasium'] as const) expect(quelltext(seite, sprache, stufe)).toMatch(/^# /);
    }
  });

  it('führt nur zu Ansichten, die die App kennt', () => {
    for (const { seite, sprache } of FAELLE) {
      for (const ansicht of [seite.ansicht, seite.nebenansicht?.ansicht]) {
        if (ansicht === undefined) continue;
        const ergebnis = fragmentAuswerten(appLink(ansicht, sprache).replace(/^[^#]*/, ''));
        expect((ergebnis?.patch?.ui as { language?: string } | undefined)?.language).toBe(sprache);
        if (ansicht.parameter === 'event') expect(ergebnis?.ereignisId).toBe(ansicht.wert);
        if (ansicht.parameter === 'scene') expect(ergebnis?.szeneId).toBe(ansicht.wert);
        if (ansicht.parameter === 'body') expect((ergebnis?.patch?.camera as { targetId?: string } | undefined)?.targetId).toBe(ansicht.wert);
      }
    }
  });
});

describe.each(FAELLE)('Wissensseite $name', ({ seite, sprache }) => {
  let html = '';
  let doc: Document;
  beforeAll(() => {
    html = wissenSeiteHtml(seite, sprache);
    doc = new JSDOM(html).window.document;
  });

  it('trägt Sprache, genau ein h1, Titel und Beschreibung', () => {
    expect(doc.documentElement.lang).toBe(sprache);
    expect([...doc.querySelectorAll('h1')].map((h) => h.textContent)).toEqual([seite.titel[sprache]]);
    expect(doc.title).toBe(`${seite.titel[sprache]} · Orrery`);
    expect(doc.querySelector('meta[name="description"]')?.getAttribute('content')).toBe(seite.beschreibung[sprache]);
    expect(doc.querySelector('meta[name="robots"]')).toBeNull();
  });

  it('nennt Canonical, og:url und wechselseitiges hreflang absolut', () => {
    const eigen = wissenAdresse(sprache, seite);
    const andere = sprache === 'de' ? 'en' : 'de';
    const hreflang = (d: Document, wert: string): string | null | undefined =>
      d.querySelector(`link[rel="alternate"][hreflang="${wert}"]`)?.getAttribute('href');
    expect(eigen).toBe(`https://orrery3d.de/wissen/${sprache}/${seite.slug[sprache]}/`);
    expect(doc.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(eigen);
    expect(doc.querySelector('meta[property="og:url"]')?.getAttribute('content')).toBe(eigen);
    const gegenueber = new JSDOM(wissenSeiteHtml(seite, andere)).window.document;
    for (const d of [doc, gegenueber]) {
      expect(hreflang(d, 'de')).toBe(wissenAdresse('de', seite));
      expect(hreflang(d, 'en')).toBe(wissenAdresse('en', seite));
    }
    expect(doc.querySelector('nav.sprachwahl a')?.getAttribute('href')).toBe(`../../${andere}/${seite.slug[andere]}/`);
  });

  it('führt mit „In Orrery ansehen“ in die App, in der Sprache der Seite', () => {
    const knopf = doc.querySelector('.ansehen-knopf');
    expect(knopf?.textContent).toBe(sprache === 'de' ? 'In Orrery ansehen' : 'View in Orrery');
    expect(knopf?.getAttribute('href')).toBe(`../../../#${seite.ansicht.parameter}=${seite.ansicht.wert}&lang=${sprache}`);
  });

  it('übernimmt beide Texte wortgleich', () => {
    const abschnitt = (id: string): string => {
      let text = '';
      // Szenenbilder stehen zwischen den Absätzen, gehören aber nicht zum Text.
      for (let el = doc.getElementById(id)?.parentElement?.nextElementSibling; el && /^(P|UL|OL|FIGURE)$/.test(el.tagName); el = el.nextElementSibling) {
        if (el.tagName !== 'FIGURE') text += ` ${el.textContent}`;
      }
      return text.replace(/\s+/g, ' ').trim();
    };
    expect(abschnitt('kurz')).toBe(klartext(quelltext(seite, sprache, 'grundschule')));
    // Hinter dem zweiten Text können die Zusätze der Seite stehen (Ereignisliste, Hinweis).
    expect(abschnitt('genauer').startsWith(klartext(quelltext(seite, sprache, 'gymnasium')))).toBe(true);
  });

  it('lässt keinen internen Verweis unaufgelöst', () => {
    const quellen = [quelltext(seite, sprache, 'grundschule'), quelltext(seite, sprache, 'gymnasium')].join('\n');
    const erwartet = [...quellen.matchAll(/\]\(([^)]+)\)/g)].map((m) => verweisZiel(m[1]!, sprache));
    const vorhanden = [...doc.querySelectorAll('main a')].map((a) => a.getAttribute('href'));
    for (const ziel of erwartet) expect(vorhanden).toContain(ziel);
    expect(html).not.toMatch(/(?:objekt|thema|szene|quelle|literatur):[a-z]/);
    expect(doc.querySelector('main')?.textContent).not.toMatch(/\]\(|\*\*/);
  });

  it('trägt lesbare strukturierte Daten mit Autor, Sprache, Lizenz und Brotkrumen', () => {
    const daten = JSON.parse(doc.querySelector('script[type="application/ld+json"]')!.textContent) as {
      '@graph': Record<string, unknown>[];
    };
    const [artikel, pfad] = daten['@graph'];
    expect(artikel).toEqual({
      '@type': 'Article',
      headline: seite.titel[sprache],
      description: seite.beschreibung[sprache],
      inLanguage: sprache,
      url: wissenAdresse(sprache, seite),
      mainEntityOfPage: wissenAdresse(sprache, seite),
      image: expect.stringMatching(/^https:\/\/orrery3d\.de\/wissen\/bilder\/(?:kugel|ansicht)-[a-z-]+-\d+\.webp$/),
      author: { '@type': 'Person', name: 'Jens Fricke' },
      license: 'https://creativecommons.org/licenses/by-sa/4.0/',
    });
    expect(pfad?.['@type']).toBe('BreadcrumbList');
    const sichtbar = [...doc.querySelectorAll('.brotkrumen > *')].map((el) => el.textContent);
    expect(sichtbar).toHaveLength(3);
    expect((pfad?.['itemListElement'] as { name: string }[]).map((e) => e.name)).toEqual(sichtbar);
    expect(sichtbar.at(-1)).toBe(kurzname(seite, sprache));
  });

  it('bleibt ohne Skript lesbar und lädt nichts von fremden Servern', () => {
    expect(html).not.toMatch(/<script[^>]*\ssrc=/);
    expect(html).not.toMatch(/<(?:iframe|source|video|object|embed)\b/);
    for (const el of doc.querySelectorAll('link[rel="stylesheet"], link[rel="icon"]')) {
      expect(el.getAttribute('href')).toMatch(/^\.\.\//);
    }
    expect(doc.querySelector('footer')?.textContent).toContain('CC BY-SA 4.0');
  });

  it('bindet nur eigene, vorhandene Bilder mit Maßen und Alternativtext ein', () => {
    const bilder = [...doc.querySelectorAll('img')];
    const adressen = [
      ...bilder.flatMap((b) => [b.getAttribute('src')!, ...(b.getAttribute('srcset') ?? '').split(', ').filter(Boolean).map((x) => x.split(' ')[0]!)]),
      ...[...doc.querySelectorAll('image')].map((b) => b.getAttribute('href')!),
      (JSON.parse(doc.querySelector('script[type="application/ld+json"]')!.textContent) as { '@graph': { image: string }[] })['@graph'][0]!
        .image.replace('https://orrery3d.de/wissen/', '../../'),
    ];
    expect(adressen.length).toBeGreaterThan(2);
    for (const a of adressen) {
      expect(a).toMatch(/^\.\.\/\.\.\/bilder\/[a-z-]+-\d+\.webp$/);
      expect(existsSync(a.replace('../../', 'public/wissen/')), a).toBe(true);
    }
    for (const b of bilder) {
      expect(b.hasAttribute('alt')).toBe(true);
      expect(b.getAttribute('width')).toMatch(/^\d+$/);
      expect(b.getAttribute('height')).toMatch(/^\d+$/);
    }
    // Das Bild der Bühne ist für Vorleseprogramme beschrieben, ob als Bild oder als Schaubild.
    const buehne = doc.querySelector('.buehne-bild img, .buehne-bild [role="img"]');
    expect(buehne?.getAttribute('alt') ?? buehne?.getAttribute('aria-label')).toMatch(/Orrery|Planeten|planets/);
  });

  it('zeigt zu jeder Szene im zweiten Text einmal das Bild und verlinkt es in die App', () => {
    const szenen = [...quelltext(seite, sprache, 'gymnasium').matchAll(/\]\(szene:([^)]+)\)/g)].map((m) => m[1]!);
    const links = [...doc.querySelectorAll('.szene a')].map((a) => a.getAttribute('href'));
    expect(links).toEqual([...new Set(szenen)].map((id) => `../../../#scene=${id}&lang=${sprache}`));
  });

  it('setzt figcaption nur als direktes Kind einer figure', () => {
    for (const f of doc.querySelectorAll('figcaption')) expect(f.parentElement!.tagName).toBe('FIGURE');
  });

  it('markiert sich in der Leiste der Nachbarn', () => {
    expect([...doc.querySelectorAll('.leiste [aria-current="page"]')].map((a) => a.getAttribute('href'))).toEqual([`../${seite.slug[sprache]}/`]);
  });
});

describe('Bilder', () => {
  it('kennt dieselben Körper wie die App und zu jedem ein Bild', () => {
    expect(KOERPER.map((k) => k.id).sort()).toEqual(Object.keys(bodyIndex).sort());
    expect(Object.keys(KUGELN).sort()).toEqual(Object.keys(bodyIndex).sort());
    for (const k of KOERPER) expect(k).toBe(bodyIndex[k.id]);
  });

  it('liegt vollständig und ohne Reste im Bilderordner', () => {
    const erwartet = [
      ...Object.keys(KUGELN).flatMap((k) => KUGEL_BREITEN.map((b) => `kugel-${k}-${b}.webp`)),
      ...Object.keys(ANSICHTEN).flatMap((a) => ANSICHT_BREITEN.map((b) => `ansicht-${a}-${b}.webp`)),
    ];
    expect(readdirSync('public/wissen/bilder').sort()).toEqual(erwartet.sort());
  });
});

describe('verweisZiel', () => {
  it('kennt dieselben Körper, Themen, Szenen und Quellen wie die App', () => {
    const ziele = [
      ...Object.keys(bodyIndex).map((id) => `objekt:${id}`),
      ...THEMEN.map((t) => `thema:${t.id}`),
      ...SCENES.map((s) => `szene:${s.id}`),
      ...QUELLEN.map((q) => `quelle:${q.id}`),
    ];
    for (const ziel of ziele) {
      expect(verweisAufloesen(ziel)).not.toBeNull();
      expect(() => verweisZiel(ziel, 'de')).not.toThrow();
    }
    for (const ziel of ['objekt:vulcan', 'thema:vulcan', 'szene:vulcan', 'quelle:vulcan', 'literatur:vulcan', 'vulcan', '']) {
      expect(verweisAufloesen(ziel)).toBeNull();
      expect(() => verweisZiel(ziel, 'de')).toThrow('Unbekannt');
    }
  });

  it('führt zur Wissensseite, sonst in die App, und bei Quellen nach außen', () => {
    expect(verweisZiel('thema:finsternis', 'de')).toBe('../finsternisse/');
    expect(verweisZiel('thema:finsternis', 'en')).toBe('../eclipses/');
    // Reines Hochschulthema ohne eigene Seite; die App hat dafür keinen Linkparameter.
    expect(wissenSeite('thema:gezeiten')).toBeUndefined();
    expect(verweisZiel('thema:gezeiten', 'en')).toBe('../../../#lang=en');
    expect(verweisZiel('szene:mondfinsternis', 'de')).toBe('../../../#scene=mondfinsternis&lang=de');
    expect(verweisZiel('quelle:nasa-eclipse', 'de')).toBe(quelleFinden('nasa-eclipse')!.url);
    expect(appLink({ parameter: 'body', wert: 'moon' }, 'en')).toBe('../../../#body=moon&lang=en');
  });
});

describe('textHtml', () => {
  it('maskiert Text und setzt Listen und Auszeichnungen um', () => {
    expect(textHtml(parseMarkdown('# T\n\na < b & **c**\n\n- eins\n- *zwei*\n'), 'de')).toBe(
      '<p>a &lt; b &amp; <strong>c</strong></p>\n<ul>\n<li>eins</li>\n<li><em>zwei</em></li>\n</ul>',
    );
  });

  it('bricht bei Formeln und Tabellen ab, statt sie wegzulassen', () => {
    expect(() => textHtml(parseMarkdown('# T\n\nMit $a^2$.\n'), 'de')).toThrow('nicht vorgesehen');
    expect(() => textHtml(parseMarkdown('# T\n\n| a | b |\n|---|---|\n| 1 | 2 |\n'), 'de')).toThrow('nicht vorgesehen');
  });
});

describe.each(SPRACHEN)('Übersicht %s', (sprache) => {
  const html = uebersichtHtml(sprache);
  const doc = new JSDOM(html).window.document;
  const u = WISSEN_UEBERSICHT[sprache];

  it('trägt eigenen Titel, Beschreibung, Canonical und hreflang', () => {
    expect([...doc.querySelectorAll('h1')].map((h) => h.textContent)).toEqual([u.titel]);
    expect(WISSEN_SEITEN.map((s) => s.titel[sprache])).not.toContain(u.titel);
    expect(WISSEN_SEITEN.map((s) => s.beschreibung[sprache])).not.toContain(u.beschreibung);
    expect(u.beschreibung.length).toBeLessThanOrEqual(160);
    expect(doc.querySelector('meta[name="description"]')?.getAttribute('content')).toBe(u.beschreibung);
    expect(doc.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(`https://orrery3d.de/wissen/${sprache}/`);
    for (const s of SPRACHEN) {
      expect(doc.querySelector(`link[hreflang="${s}"]`)?.getAttribute('href')).toBe(`https://orrery3d.de/wissen/${s}/`);
    }
  });

  it('verlinkt jede Seite einmal, dazu die Ereignisliste und die App', () => {
    const links = [...doc.querySelectorAll('main .karten ul a')].map((a) => a.getAttribute('href'));
    expect(links).toEqual([...WISSEN_SEITEN.map((s) => `${s.slug[sprache]}/`), `../../ereignisse/${sprache}/`]);
    expect(doc.querySelector('.ansehen-knopf')?.getAttribute('href')).toBe(`../../#scene=systemblick&lang=${sprache}`);
  });

  it('hat wie die Themenseiten eine Leiste mit allen Themen, ohne eines hervorzuheben', () => {
    const leiste = doc.querySelector('nav.leiste.worte')!;
    const themen = WISSEN_SEITEN.filter((s) => s.kennung.startsWith('thema:'));
    expect(themen.length).toBe(9);
    expect([...leiste.querySelectorAll('a')].map((a) => a.getAttribute('href'))).toEqual(themen.map((s) => `${s.slug[sprache]}/`));
    expect(leiste.querySelector('[aria-current]')).toBeNull();
  });
});

describe('Sprachwahl /wissen/', () => {
  it('bleibt aus dem Index und bietet beide Sprachen ohne Skript an', () => {
    const doc = new JSDOM(sprachwahlSeite('Orrery · Wissen')).window.document;
    expect(doc.title).toBe('Orrery · Wissen');
    expect(doc.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex');
    expect([...doc.querySelectorAll('a')].map((a) => a.getAttribute('href'))).toEqual(['de/', 'en/']);
  });
});

describe('Quellenliste', () => {
  it('führt dieselben Quellen wie die App, mit Hinweis auf die andere Sprache', () => {
    for (const { seite, sprache } of FAELLE) {
      const doc = new JSDOM(wissenSeiteHtml(seite, sprache)).window.document;
      const links = [...doc.querySelectorAll('.quellen a')].map((a) => a.getAttribute('href'));
      expect(links).toEqual(quellenFuer(seite.kennung, sprache).map((q) => q.url));
      for (const li of doc.querySelectorAll('.quellen li')) {
        const fremd = li.querySelector('a')?.getAttribute('hreflang') !== sprache;
        expect(/ · (?:englisch|in German)$/.test(li.textContent)).toBe(fremd);
      }
    }
  });
});

describe('Finsternisseite und Ereignisliste', () => {
  const seite = wissenSeite('thema:finsternis')!;

  it('verlinken einander in beiden Sprachen', () => {
    for (const sprache of SPRACHEN) {
      expect(wissenSeiteHtml(seite, sprache)).toContain(`href="../../../ereignisse/${sprache}/"`);
      expect(ereignisSeite(sprache)).toContain(`href="../../wissen/${sprache}/${seite.slug[sprache]}/"`);
    }
  });

  it('nennt neben dem Link das Ereignis mit Datum', () => {
    expect(ereignisZuKennung('sofi-2027-08-02')?.art).toBe('sonne-total');
    expect(wissenSeiteHtml(seite, 'de')).toContain('>Totale Sonnenfinsternis, 02.08.2027</span>');
    expect(wissenSeiteHtml(seite, 'en')).toContain('>Total solar eclipse, 2 Aug 2027</span>');
  });

  it('erklärt „Taste K“ als Bedienung der Simulation', () => {
    expect(wissenSeiteHtml(seite, 'de')).toContain('Angaben wie „Taste K“ beziehen sich auf deren Bedienung.');
    expect(wissenSeiteHtml(seite, 'en')).toContain('Mentions such as “key K” refer to its controls.');
  });
});

describe('fehlende Einträge', () => {
  it('nennt den Körper ohne Wissensseite und wo er einzutragen ist', () => {
    expect(() => seiteZu('vulcan')).toThrow(/„objekt:vulcan“.*scripts\/wissen-daten\.ts/);
    expect(seiteZu('moon').kennung).toBe('objekt:moon');
  });
});

describe('Bau', () => {
  it('liegt in der Baukette hinter den Bereichen, deren Verweise er mitprüft', async () => {
    const { default: paket } = await import('../package.json');
    const schritte = paket.scripts.build.split(' && ');
    for (const vorher of ['node scripts/doku-bauen.ts', 'node scripts/ereignisse-bauen.ts']) {
      expect(schritte.indexOf(vorher)).toBeGreaterThanOrEqual(0);
      expect(schritte.indexOf(vorher)).toBeLessThan(schritte.indexOf('node scripts/wissen-bauen.ts'));
    }
    expect(existsSync('scripts/wissen-bauen.ts')).toBe(true);
    expect(WISSEN_CSS).toContain('.ansehen-knopf');
  });
});
