import { describe, expect, it } from 'vitest';
import { JSDOM } from 'jsdom';
import { createHash } from 'node:crypto';
import { EREIGNISSE, ereignisFragment, ereignisZuKennung } from '../src/data/ereignisse.ts';
import { de } from '../src/ui/i18n/de.ts';
import { en } from '../src/ui/i18n/en.ts';
import { EREIGNISSE_CSS, ereignisSeite, zeitText } from './ereignisse-bauen.ts';
import { sprachwahlSeite } from './doku-vorlage.ts';

describe('ereignisSeite', () => {
  const seiteDe = ereignisSeite('de');
  const seiteEn = ereignisSeite('en');

  it('verlinkt jedes Ereignis auf die App mit Kennung und Seitensprache', () => {
    for (const e of EREIGNISSE) {
      expect(seiteDe).toContain(`href="../../#event=${e.kennung}&lang=de"`);
      expect(seiteEn).toContain(`href="../../#event=${e.kennung}&lang=en"`);
      expect(seiteDe).toContain(ereignisFragment(e.kennung, 'de'));
    }
  });

  it('bindet das Stylesheet mit einer Kennung aus seinem Inhalt ein', () => {
    const kennung = createHash('sha256').update(EREIGNISSE_CSS).digest('hex').slice(0, 8);
    expect(seiteDe).toContain(`<link rel="stylesheet" href="../ereignisse.css?v=${kennung}">`);
  });

  it('trägt Überschrift, Canonical, hreflang und Sprache (deutsch)', () => {
    expect(seiteDe).toContain('<html lang="de">');
    expect(seiteDe).toContain('<h1>Sonnen- und Mondfinsternisse 2026–2035</h1>');
    expect(seiteDe).toContain('<link rel="canonical" href="https://orrery3d.de/ereignisse/de/">');
    expect(seiteDe).toContain('hreflang="de" href="https://orrery3d.de/ereignisse/de/"');
    expect(seiteDe).toContain('hreflang="en" href="https://orrery3d.de/ereignisse/en/"');
    expect(seiteDe).toContain('hreflang="x-default" href="https://orrery3d.de/ereignisse/en/"');
    expect(seiteDe).toContain('„In Orrery ansehen“ öffnet die Simulation beim Ereignis');
    expect(seiteDe).toContain('>In Orrery ansehen</a>');
  });

  it('trägt Überschrift, Canonical, hreflang und Sprache (englisch)', () => {
    expect(seiteEn).toContain('<html lang="en">');
    expect(seiteEn).toContain('<h1>Solar and lunar eclipses 2026–2035</h1>');
    expect(seiteEn).toContain('<link rel="canonical" href="https://orrery3d.de/ereignisse/en/">');
    expect(seiteEn).toContain('hreflang="de" href="https://orrery3d.de/ereignisse/de/"');
    expect(seiteEn).toContain('hreflang="en" href="https://orrery3d.de/ereignisse/en/"');
    expect(seiteEn).toContain('>View in Orrery</a>');
  });

  it('nennt die Quelle mit Namensnennung und Links auf die NASA-Kataloge', () => {
    for (const s of [seiteDe, seiteEn]) {
      expect(s).toContain("Eclipse Predictions by Fred Espenak, NASA's GSFC");
      expect(s).toContain('href="https://eclipse.gsfc.nasa.gov/SEdecade/SEdecade2021.html"');
      expect(s).toContain('href="https://eclipse.gsfc.nasa.gov/LEdecade/LEdecade2031.html"');
    }
  });

  it('führt je Jahr eine Überschrift und die Art wie die App', () => {
    for (let jahr = 2026; jahr <= 2035; jahr++) expect(seiteDe).toContain(`<h2 id="j${jahr}">${jahr}</h2>`);
    expect(seiteDe).toContain(`<strong>${de['ereignis.art.sonne-total']}</strong>`);
    expect(seiteDe).toContain(`<strong>${de['ereignis.art.mond-partiell']}</strong>`);
    expect(seiteEn).toContain(`<strong>${en['ereignis.art.sonne-ringfoermig']}</strong>`);
    expect(seiteEn).toContain(`<strong>${en['ereignis.art.mond-total']}</strong>`);
  });

  it('formatiert die Zeit in UTC ohne Locale-Abhängigkeit', () => {
    const e = ereignisZuKennung('sofi-2027-08-02')!;
    expect(zeitText(e, 'de')).toBe('02.08.2027, 10:06 UTC');
    expect(zeitText(e, 'en')).toBe('2 Aug 2027, 10:06 UTC');
    expect(seiteDe).toContain('<time datetime="2027-08-02T10:06Z">02.08.2027, 10:06 UTC</time>');
  });

  it('enthält nur eingebettete Skripte und keine fremden Anfragen', () => {
    for (const s of [seiteDe, seiteEn]) {
      expect(s).not.toMatch(/<script[^>]*\ssrc=/);
      expect(s).not.toMatch(/<(?:img|iframe|source)\b|<link rel="(?:stylesheet|icon)"[^>]*href="(?:https?:)?\/\//);
    }
  });

  it('verlinkt in der Fußzeile die Ereignisseite der Sprache', () => {
    expect(seiteDe).toContain('<a href="https://orrery3d.de/ereignisse/de/">Finsternisse 2026–2035</a>');
    expect(seiteEn).toContain('<a href="https://orrery3d.de/ereignisse/en/">Eclipses 2026–2035</a>');
  });
});

describe('Sprachwahlseite der Ereignisse', () => {
  it('leitet nach der Browsersprache auf de/ oder en/ weiter und bleibt ohne Skript bedienbar', () => {
    const h = sprachwahlSeite('Orrery · Eclipses');
    expect(h).toContain("startsWith('de') ? 'de/' : 'en/'");
    expect(h).toContain('<a href="de/">');
    expect(h).toContain('<a href="en/">');
    expect(h).toContain('noindex');
  });
});

describe('Farbschema und Vorlesen auf der Ereignisseite', () => {
  it('Kopfzeile mit beiden Knöpfen, Leiste und Kopfskript in beiden Sprachen', () => {
    for (const sprache of ['de', 'en'] as const) {
      const h = ereignisSeite(sprache);
      const kopf = h.slice(h.indexOf('<header'), h.indexOf('</header>'));
      expect(kopf).toContain('id="farbschema-knopf"');
      expect(kopf).toContain('id="vorlesen-knopf"');
      expect(h).toContain('id="vorlesen-leiste"');
      expect(h.indexOf('orrery.doku.farbschema.v1')).toBeLessThan(h.indexOf('rel="stylesheet"'));
      expect(h).toContain('<p class="fuss-hinweis">');
    }
  });
  it('Vorlesen beginnt beim Titel der Seite', async () => {
    const gesprochen: string[] = [];
    const stimme = { name: 'Test', lang: 'de-DE', localService: true, default: true };
    const w = new JSDOM(ereignisSeite('de'), {
      runScripts: 'dangerously',
      url: 'https://orrery3d.de/ereignisse/de/',
      beforeParse(f) {
        Object.assign(f, {
          speechSynthesis: {
            getVoices: () => [stimme],
            speak: (u: { text: string }) => gesprochen.push(u.text),
            cancel: () => {},
            addEventListener: () => {},
          },
          SpeechSynthesisUtterance: function (this: { text: string }, text: string) {
            this.text = text;
          },
        });
      },
    }).window;
    (w.document.getElementById('vorlesen-knopf') as HTMLElement).click();
    await new Promise((fertig) => setTimeout(fertig, 5));
    expect(gesprochen[0]).toBe(w.document.querySelector('h1')!.textContent);
  });
});
