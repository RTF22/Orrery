/**
 * Baut die Erklärtexte der App als statische Seiten unter dist/wissen/ (Entwurf 2026-12-29):
 *
 *   wissen/index.html                    (Sprachwahl nach Browsersprache, noindex)
 *   wissen/<sprache>/index.html          Übersicht mit allen Seiten
 *   wissen/<sprache>/<slug>/index.html   eine Seite je Eintrag in wissen-daten.ts
 *   wissen/wissen.css                    (Stylesheet der Making-of-Seiten plus Ergänzungen)
 *
 * Jede Seite vereint die Texte der Stufen Grundschule („Kurz erklärt“) und Gymnasium („Genauer
 * erklärt“) wortgleich aus src/data/texte/. Zerlegt werden sie vom Parser der App
 * (src/ui/info/markdownParser.ts, importfrei), hier entsteht nur das HTML. Die Überschrift der
 * Textdatei entfällt wie in der App, weil die Seite genau ein h1 trägt.
 *
 * Verweise (`objekt:`, `thema:`, `szene:`, `quelle:`) löst `verweisZiel()` auf. Die App-Fassung
 * src/data/verweise.ts lädt Node wegen ihrer endungslosen Importe nicht; dass beide dasselbe
 * kennen, prüft wissen-bauen.test.ts. Ein unbekanntes Ziel bricht den Bau ab.
 *
 * Aufruf aus dem Projektstamm als letzter Schritt der statischen Seiten, weil er zum Schluss die
 * Verweise aller drei Bereiche prüft (Ereignisse und Wissen verlinken einander):
 *   node scripts/wissen-bauen.ts
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ereignisFragment, ereignisZuKennung } from '../src/data/ereignisse.ts';
import { quelleFinden, quellenFuer } from '../src/data/quellen.ts';
import { SCENES } from '../src/data/scenes.ts';
import { istThema } from '../src/data/themen.ts';
import { de } from '../src/ui/i18n/de.ts';
import { en } from '../src/ui/i18n/en.ts';
import { parseMarkdown } from '../src/ui/info/markdownParser.ts';
import type { Block, Inline } from '../src/ui/info/markdownParser.ts';
import {
  DOKU_CSS, OHNE_NAV_CSS, SEITEN_STAMM, einspaltigeSeite, maskieren, sprachUmschalter, sprachwahlLinks,
  sprachwahlSeite, stylesheetKennung,
} from './doku-vorlage.ts';
import { pruefeVerweise } from './doku-bauen.ts';
import type { Sprache } from './doku-bauen.ts';
import { zeitText } from './ereignisse-bauen.ts';
import { WISSEN_GRUPPEN, WISSEN_SEITEN, WISSEN_UEBERSICHT, wissenAdresse, wissenSeite } from './wissen-daten.ts';
import type { Ansicht, WissenSeite } from './wissen-daten.ts';

const TEXTE: Record<Sprache, Record<string, string>> = { de, en };
const TEXTORDNER = 'src/data/texte';
/** Weg von einer Seite `wissen/<sprache>/<slug>/` zur Wurzel des Webauftritts. */
const WURZEL = '../../../';
/** Weg von einer Übersicht `wissen/<sprache>/` dorthin. */
const WURZEL_UEBERSICHT = '../../';
/** Die Übersicht führt zum Blick auf das ganze System. */
const ANSICHT_UEBERSICHT: Ansicht = { parameter: 'scene', wert: 'systemblick' };
const LIZENZ = 'https://creativecommons.org/licenses/by-sa/4.0/';

type Stufe = 'grundschule' | 'gymnasium';

interface Woerter {
  wissen: string;
  ansehen: string;
  brotkrumen: string;
  kurz: string;
  genauer: string;
  /** Hinweis auf Wörter im Text, die nur in der laufenden App einen Sinn ergeben. */
  hinweis: (woerter: string[]) => string;
  quellen: string;
  /** Zusatz hinter einer Quelle in der anderen Sprache. */
  andereSprache: string;
  finsternisListe: string;
  termine: string;
}

const WOERTER: Record<Sprache, Woerter> = {
  de: {
    wissen: 'Wissen',
    ansehen: 'In Orrery ansehen',
    brotkrumen: 'Pfad',
    kurz: 'Kurz erklärt',
    genauer: 'Genauer erklärt',
    hinweis: (woerter) =>
      `Dieser Text gehört zur Simulation Orrery. Angaben wie ${woerter.map((x) => `„${x}“`).join(' oder ')} beziehen sich auf deren Bedienung.`,
    quellen: 'Quellen',
    andereSprache: 'englisch',
    finsternisListe: 'Alle Finsternisse 2026–2035 mit Zeitpunkt und Sichtbarkeit',
    termine: 'Termine',
  },
  en: {
    wissen: 'Knowledge',
    ansehen: 'View in Orrery',
    brotkrumen: 'Breadcrumb',
    kurz: 'In brief',
    genauer: 'In more detail',
    hinweis: (woerter) =>
      `This text belongs to the Orrery simulation. Mentions such as ${woerter.map((x) => `“${x}”`).join(' or ')} refer to its controls.`,
    quellen: 'Sources',
    andereSprache: 'in German',
    finsternisListe: 'All eclipses 2026–2035 with time and visibility',
    termine: 'Dates',
  },
};

/** Stellen, die nur in der laufenden App einen Sinn ergeben; sie nennt der Hinweissatz. */
const APP_BEZUG = /Datenblock|data block|Taste [A-Z]\b|\bkey [A-Z]\b|\bim Kino\b|\bin the cinema\b|\bRegler|\bsliders\b/g;

function uebersetzt(schluessel: string, sprache: Sprache): string {
  const text = TEXTE[sprache][schluessel];
  if (text === undefined) throw new Error(`Text „${schluessel}“ fehlt (${sprache})`);
  return text;
}

/** Kurzer Name einer Seite: Thementitel oder Name des Körpers wie in der App. */
export function kurzname(seite: WissenSeite, sprache: Sprache): string {
  const [art, id] = seite.kennung.split(':') as [string, string];
  return uebersetzt(art === 'thema' ? `thema.${id}.title` : `body.${id}.name`, sprache);
}

/** Quelltext einer Stufe, wie ihn auch die App lädt. */
export function quelltext(seite: WissenSeite, sprache: Sprache, stufe: Stufe): string {
  return readFileSync(join(TEXTORDNER, sprache, stufe, `${seite.kennung.replace(':', '-')}.md`), 'utf8');
}

/** Relativer Link in die App, mit Seitensprache. Unbekannte Szenen, Ereignisse und Körper sind ein Fehler. */
export function appLink(ansicht: Ansicht, sprache: Sprache, wurzel = WURZEL): string {
  const { parameter, wert } = ansicht;
  if (parameter === 'event') {
    if (ereignisZuKennung(wert) === undefined) throw new Error(`Unbekanntes Ereignis „${wert}“`);
    return `${wurzel}${ereignisFragment(wert, sprache)}`;
  }
  const bekannt = parameter === 'scene'
    ? SCENES.some((s) => s.id === wert)
    : TEXTE.de[`body.${wert}.name`] !== undefined;
  if (!bekannt) throw new Error(`Unbekanntes Ziel „${parameter}=${wert}“`);
  return `${wurzel}#${parameter}=${wert}&lang=${sprache}`;
}

/**
 * Adresse eines Verweises aus einem Text: Körper und Themen führen zu ihrer Wissensseite, ohne
 * Seite in die App; Szenen in die App; Quellen zur externen Adresse.
 */
export function verweisZiel(ziel: string, sprache: Sprache): string {
  const trenner = ziel.indexOf(':');
  const art = ziel.slice(0, trenner);
  const id = ziel.slice(trenner + 1);
  switch (art) {
    case 'quelle': {
      const quelle = quelleFinden(id);
      if (quelle !== undefined) return quelle.url;
      break;
    }
    case 'szene':
      return appLink({ parameter: 'scene', wert: id }, sprache);
    case 'objekt':
    case 'thema': {
      const seite = wissenSeite(ziel);
      if (seite !== undefined) return `../${seite.slug[sprache]}/`;
      if (art === 'objekt') return appLink({ parameter: 'body', wert: id }, sprache);
      // Ein Thema lässt sich in der App nicht per Link öffnen.
      if (istThema(id)) return `${WURZEL}#lang=${sprache}`;
      break;
    }
    default:
  }
  throw new Error(`Unbekannter Verweis „${ziel}“`);
}

function inlineHtml(kinder: readonly Inline[], sprache: Sprache): string {
  return kinder
    .map((k) => {
      switch (k.typ) {
        case 'text': return maskieren(k.text);
        case 'fett': return `<strong>${inlineHtml(k.kinder, sprache)}</strong>`;
        case 'kursiv': return `<em>${inlineHtml(k.kinder, sprache)}</em>`;
        case 'link': return `<a href="${maskieren(verweisZiel(k.ziel, sprache))}">${inlineHtml(k.kinder, sprache)}</a>`;
        // Formeln und Tabellen gibt es nur in den Hochschultexten, die hier keine Seite haben.
        case 'formel': throw new Error(`Formel „${k.tex}“ ist auf Wissensseiten nicht vorgesehen`);
      }
    })
    .join('');
}

/** HTML eines Textes ohne dessen eigene Überschrift. */
export function textHtml(bloecke: readonly Block[], sprache: Sprache): string {
  const ohneTitel = bloecke[0]?.typ === 'ueberschrift' && bloecke[0].ebene === 1 ? bloecke.slice(1) : bloecke;
  return ohneTitel
    .map((b) => {
      switch (b.typ) {
        case 'absatz': return `<p>${inlineHtml(b.kinder, sprache)}</p>`;
        case 'liste': {
          const punkte = b.punkte.map((p) => `<li>${inlineHtml(p, sprache)}</li>`).join('\n');
          const marke = b.geordnet ? 'ol' : 'ul';
          return `<${marke}>\n${punkte}\n</${marke}>`;
        }
        default: throw new Error(`Block „${b.typ}“ ist auf Wissensseiten nicht vorgesehen`);
      }
    })
    .join('\n');
}

/** Was die Ansicht zeigt, neben „In Orrery ansehen“: Ereignis mit Datum, Szenentitel oder nichts. */
function ansichtText({ parameter, wert }: Ansicht, sprache: Sprache): string {
  if (parameter === 'body') return '';
  if (parameter === 'scene') return uebersetzt(SCENES.find((s) => s.id === wert)!.titleKey, sprache);
  const e = ereignisZuKennung(wert);
  if (e === undefined) throw new Error(`Unbekanntes Ereignis „${wert}“`);
  return `${uebersetzt(`ereignis.art.${e.art}`, sprache)}, ${zeitText(e, sprache).split(',')[0]!}`;
}

/** Kein `<p>`: Das Vorlesen soll beim Text bleiben (BLOECKE in doku-vorlesen.ts). */
function ansehenHtml(seite: Pick<WissenSeite, 'ansicht' | 'nebenansicht'>, sprache: Sprache, wurzel = WURZEL): string {
  const text = ansichtText(seite.ansicht, sprache);
  const neben = seite.nebenansicht;
  return `<div class="ansehen">
<a class="ansehen-knopf" href="${maskieren(appLink(seite.ansicht, sprache, wurzel))}">${WOERTER[sprache].ansehen}</a>
${text === '' ? '' : `<span class="ansehen-text">${maskieren(text)}</span>\n`}${
  neben === undefined ? '' : `<a href="${maskieren(appLink(neben.ansicht, sprache, wurzel))}">${maskieren(neben.text[sprache])}</a>\n`
}</div>`;
}

function quellenHtml(seite: WissenSeite, sprache: Sprache): string {
  const w = WOERTER[sprache];
  const eintraege = quellenFuer(seite.kennung, sprache).map((q) => {
    // Viele Titel nennen den Herausgeber schon selbst.
    const herausgeber = q.herausgeber === 'sonstige' || q.titel[sprache].includes(q.herausgeber) ? '' : ` · ${q.herausgeber}`;
    const andere = q.sprache === sprache ? '' : ` · ${w.andereSprache}`;
    return `<li><a href="${maskieren(q.url)}" hreflang="${q.sprache}">${maskieren(q.titel[sprache])}</a>${herausgeber}${andere}</li>`;
  });
  if (eintraege.length === 0) return '';
  return `\n<section class="quellen">\n<h2 id="quellen">${w.quellen}</h2>\n<ul>\n${eintraege.join('\n')}\n</ul>\n</section>`;
}

/** Ein Schritt im Pfad: `href` relativ für den sichtbaren Link, `adresse` absolut für die strukturierten Daten. */
interface Schritt { name: string; href: string; adresse: string }

/** Sichtbarer Pfad; das letzte Glied ist die Seite selbst und kein Link. */
function brotkrumenHtml(schritte: readonly Schritt[], sprache: Sprache): string {
  const glieder = schritte.map((s, i) => (i === schritte.length - 1
    ? `<span aria-current="page">${maskieren(s.name)}</span>`
    : `<a href="${s.href}">${maskieren(s.name)}</a>`));
  return `<nav class="brotkrumen" aria-label="${WOERTER[sprache].brotkrumen}">${glieder.join(' › ')}</nav>`;
}

function brotkrumenLd(schritte: readonly Schritt[]): object {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: schritte.map((s, i) => ({ '@type': 'ListItem', position: i + 1, name: s.name, item: s.adresse })),
  };
}

function jsonLd(graph: readonly object[]): string {
  // `<` maskiert, damit kein Text den Skriptblock beenden kann.
  const daten = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }, null, 1).replace(/</g, '\\u003c');
  return `<script type="application/ld+json">\n${daten}\n</script>\n`;
}

/** Strukturierte Angaben zum Text, nur was belegt ist: kein Datum, keine Bewertung. */
function artikelLd(seite: WissenSeite, sprache: Sprache): object {
  const adresse = wissenAdresse(sprache, seite);
  return {
    '@type': 'Article',
    headline: seite.titel[sprache],
    description: seite.beschreibung[sprache],
    inLanguage: sprache,
    url: adresse,
    mainEntityOfPage: adresse,
    author: { '@type': 'Person', name: 'Jens Fricke' },
    license: LIZENZ,
  };
}

/** Eine Wissensseite als vollständiges HTML-Dokument. */
export function wissenSeiteHtml(seite: WissenSeite, sprache: Sprache): string {
  const w = WOERTER[sprache];
  const andere: Sprache = sprache === 'de' ? 'en' : 'de';
  const titel = maskieren(seite.titel[sprache]);
  const pfad: Schritt[] = [
    { name: 'Orrery', href: WURZEL, adresse: `${SEITEN_STAMM}/` },
    { name: w.wissen, href: '../', adresse: wissenAdresse(sprache) },
    { name: kurzname(seite, sprache), href: '', adresse: wissenAdresse(sprache, seite) },
  ];
  const kurz = quelltext(seite, sprache, 'grundschule');
  const genauer = quelltext(seite, sprache, 'gymnasium');
  const appWoerter = [...new Set(`${kurz}\n${genauer}`.match(APP_BEZUG) ?? [])];
  const hinweis = appWoerter.length === 0 ? '' : `\n<p class="hinweis">${maskieren(w.hinweis(appWoerter))}</p>`;
  const liste = seite.kennung === 'thema:finsternis'
    ? `\n<p><a href="${WURZEL}ereignisse/${sprache}/">${w.finsternisListe}</a></p>`
    : '';
  return einspaltigeSeite({
    sprache,
    kopf: {
      titelSeite: `${titel} · Orrery`,
      beschreibung: maskieren(seite.beschreibung[sprache]),
      adresseEigen: wissenAdresse(sprache, seite),
      adresseDe: wissenAdresse('de', seite),
      adresseEn: wissenAdresse('en', seite),
      wurzel: WURZEL,
      stylesheet: `../../wissen.css?v=${stylesheetKennung(WISSEN_CSS)}`,
      extra: jsonLd([artikelLd(seite, sprache), brotkrumenLd(pfad)]),
    },
    kopfTitel: w.wissen,
    sprachwahl: sprachUmschalter(sprache, `../../${andere}/${seite.slug[andere]}/`),
    inhalt: `${brotkrumenHtml(pfad, sprache)}
<h1>${titel}</h1>
${ansehenHtml(seite, sprache)}
<h2 id="kurz">${w.kurz}</h2>
${textHtml(parseMarkdown(kurz), sprache)}
<h2 id="genauer">${w.genauer}</h2>
${textHtml(parseMarkdown(genauer), sprache)}${liste}${hinweis}${quellenHtml(seite, sprache)}`,
  });
}

/** Übersicht aller Wissensseiten einer Sprache. */
export function uebersichtHtml(sprache: Sprache): string {
  const w = WOERTER[sprache];
  const u = WISSEN_UEBERSICHT[sprache];
  const pfad: Schritt[] = [
    { name: 'Orrery', href: WURZEL_UEBERSICHT, adresse: `${SEITEN_STAMM}/` },
    { name: w.wissen, href: '', adresse: wissenAdresse(sprache) },
  ];
  const gruppen = WISSEN_GRUPPEN.map((g) => {
    const eintraege = g.seiten.map((s) => `<li><a href="${s.slug[sprache]}/">${maskieren(s.titel[sprache])}</a></li>`);
    return `<h2>${maskieren(g.titel[sprache])}</h2>\n<ul class="seitenliste">\n${eintraege.join('\n')}\n</ul>`;
  });
  return einspaltigeSeite({
    sprache,
    kopf: {
      titelSeite: `${maskieren(u.titel)} · Orrery`,
      beschreibung: maskieren(u.beschreibung),
      adresseEigen: wissenAdresse(sprache),
      adresseDe: wissenAdresse('de'),
      adresseEn: wissenAdresse('en'),
      wurzel: WURZEL_UEBERSICHT,
      stylesheet: `../wissen.css?v=${stylesheetKennung(WISSEN_CSS)}`,
      extra: jsonLd([brotkrumenLd(pfad)]),
    },
    kopfTitel: w.wissen,
    sprachwahl: sprachwahlLinks(sprache, 'index.html'),
    inhalt: `${brotkrumenHtml(pfad, sprache)}
<h1>${maskieren(u.titel)}</h1>
<p>${maskieren(u.text)}</p>
${ansehenHtml({ ansicht: ANSICHT_UEBERSICHT }, sprache, WURZEL_UEBERSICHT)}
${gruppen.join('\n')}
<h2>${w.termine}</h2>
<ul class="seitenliste">
<li><a href="${WURZEL_UEBERSICHT}ereignisse/${sprache}/">${w.finsternisListe}</a></li>
</ul>`,
  });
}

export const WISSEN_CSS = `${DOKU_CSS}
${OHNE_NAV_CSS}.brotkrumen { color: var(--text-gedaempft); font-size: 0.875rem; }
.brotkrumen + h1 { margin-top: 0.75rem; }
.ansehen { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 1rem; margin: 1.25rem 0; }
.ansehen-knopf {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  padding: 0.4rem 1.1rem;
  background: var(--akzent);
  color: var(--bg);
  border-radius: 0.5rem;
  font-weight: 700;
  text-decoration: none;
}
.ansehen-knopf:hover { text-decoration: underline; }
.ansehen-text, .hinweis, .quellen { color: var(--text-gedaempft); font-size: 0.875rem; }
.quellen { margin-top: 2rem; border-top: 1px solid var(--rand); }
.quellen h2 { font-size: 1rem; }
.quellen ul { padding-left: 1.2rem; }
main.inhalt li { margin: 0.35rem 0; }
ul.seitenliste { list-style: none; padding: 0; }
ul.seitenliste a { display: inline-block; padding: 0.25rem 0; }
`;

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const wurzel = 'dist/wissen';
    for (const sprache of ['de', 'en'] as Sprache[]) {
      for (const seite of WISSEN_SEITEN) {
        const ordner = join(wurzel, sprache, seite.slug[sprache]);
        mkdirSync(ordner, { recursive: true });
        writeFileSync(join(ordner, 'index.html'), wissenSeiteHtml(seite, sprache), 'utf8');
      }
      writeFileSync(join(wurzel, sprache, 'index.html'), uebersichtHtml(sprache), 'utf8');
    }
    writeFileSync(join(wurzel, 'index.html'), sprachwahlSeite('Orrery · Wissen · Knowledge'), 'utf8');
    writeFileSync(join(wurzel, 'wissen.css'), WISSEN_CSS, 'utf8');
    const befunde = ['dist/doku', 'dist/ereignisse', wurzel]
      .flatMap((bereich) => pruefeVerweise(bereich, 'dist').map((zeile) => `${bereich}: ${zeile}`));
    if (befunde.length > 0) {
      console.error('Kaputte Verweise:');
      for (const zeile of befunde) console.error(`  ${zeile}`);
      process.exitCode = 1;
    }
  } catch (fehler) {
    console.error(fehler instanceof Error ? fehler.message : fehler);
    process.exitCode = 1;
  }
}
