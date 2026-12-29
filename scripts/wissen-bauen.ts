/**
 * Baut die Erklärtexte der App als statische Seiten unter dist/wissen/ (Entwurf 2026-12-29):
 *
 *   wissen/index.html                    (Sprachwahl nach Browsersprache, noindex)
 *   wissen/<sprache>/index.html          Übersicht mit allen Seiten
 *   wissen/<sprache>/<slug>/index.html   eine Seite je Eintrag in wissen-daten.ts
 *   wissen/wissen.css, himmel.svg,       Stylesheet und Sternenhimmel dunkel und hell
 *   wissen/himmel-hell.svg               (wissen-gestaltung.ts)
 *   wissen/bilder/                       aus public/, aufgenommen von wissen-bilder.ts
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
import { earth } from '../src/data/bodies/earth.ts';
import { jupiter } from '../src/data/bodies/jupiter.ts';
import { jupiterMonde } from '../src/data/bodies/jupiter-monde.ts';
import { mars } from '../src/data/bodies/mars.ts';
import { marsMonde } from '../src/data/bodies/mars-monde.ts';
import { mercury } from '../src/data/bodies/mercury.ts';
import { moon } from '../src/data/bodies/moon.ts';
import { neptune } from '../src/data/bodies/neptune.ts';
import { neptunMonde } from '../src/data/bodies/neptun-monde.ts';
import { plutoSystem } from '../src/data/bodies/pluto-system.ts';
import { saturn } from '../src/data/bodies/saturn.ts';
import { saturnMonde } from '../src/data/bodies/saturn-monde.ts';
import { sun } from '../src/data/bodies/sun.ts';
import { uranus } from '../src/data/bodies/uranus.ts';
import { uranusMonde } from '../src/data/bodies/uranus-monde.ts';
import { venus } from '../src/data/bodies/venus.ts';
import { zwergplaneten } from '../src/data/bodies/zwergplaneten.ts';
import { SCENES } from '../src/data/scenes.ts';
import { istThema } from '../src/data/themen.ts';
import { de } from '../src/ui/i18n/de.ts';
import { en } from '../src/ui/i18n/en.ts';
import { parseMarkdown } from '../src/ui/info/markdownParser.ts';
import type { Block, Inline } from '../src/ui/info/markdownParser.ts';
import {
  SEITEN_STAMM, einspaltigeSeite, maskieren, sprachUmschalter, sprachwahlLinks,
  sprachwahlSeite, stylesheetKennung,
} from './doku-vorlage.ts';
import { pruefeVerweise } from './doku-bauen.ts';
import { nebelFarbe } from './doku-vorlesen.ts';
import type { Sprache } from './doku-bauen.ts';
import { zeitText } from './ereignisse-bauen.ts';
import { einbinden, tonAufraeumen } from './vorlesen/einbinden.ts';
import type { Stand } from './vorlesen/einbinden.ts';
import { ANSICHTEN, BILDHINWEISE, MOTIVE, THEMENBUEHNEN, THEMENKARTEN } from './wissen-bilder-daten.ts';
import {
  BLATT_HELL, ERDJAHR_SEKUNDEN, NACHT, WISSEN_CSS, ansichtBuehne, gruppenBuehne, himmelSvg, koerperBuehne, planetarium,
} from './wissen-gestaltung.ts';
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
/** Dieselben Körper wie src/data/index.ts, das Node wegen endungsloser Importe nicht lädt (Test vergleicht). */
export const KOERPER = [
  sun, mercury, venus, earth, mars, jupiter, saturn, uranus, neptune, moon,
  ...marsMonde, ...jupiterMonde, ...saturnMonde, ...uranusMonde, ...neptunMonde, ...plutoSystem, ...zwergplaneten,
];
const koerper = (id: string): (typeof KOERPER)[number] => {
  const k = KOERPER.find((b) => b.id === id);
  if (k === undefined) throw new Error(`Unbekannter Körper „${id}“`);
  return k;
};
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
  bild: (name: string) => string;
  szene: (name: string) => string;
  szeneAnsehen: string;
  nachbarn: string;
  weiter: string;
  /** Hinweise zur Bühne: was am Bild Schema ist. */
  monde: (anzahl: number) => string;
  begleiter: string;
  gruppe: string;
  planetarium: string;
  planetariumBild: string;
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
    bild: (name) => `${name}, dargestellt in der Simulation Orrery`,
    szene: (name) => `Ansicht zur Szene „${name}“, aufgenommen in der Simulation Orrery`,
    szeneAnsehen: 'in Orrery ansehen',
    nachbarn: 'Nachbarn',
    weiter: 'Weiterlesen',
    monde: (anzahl) => (anzahl === 1
      ? 'Bahn des Mondes: Lage wie in der Simulation, Abstand und Größe nicht maßstäblich.'
      : 'Umlaufzeiten zueinander im richtigen Verhältnis, Abstände und Größen nicht maßstäblich.'),
    begleiter: 'Abstände und Größen im Bild sind nicht maßstäblich.',
    gruppe: 'Größen zueinander im richtigen Verhältnis, Abstände nicht maßstäblich.',
    planetarium: `Ein Erdjahr dauert in diesem Schaubild ${ERDJAHR_SEKUNDEN} Sekunden, die anderen Umläufe entsprechend. Abstände und Größen sind nicht maßstäblich.`,
    planetariumBild: 'Schaubild der acht Planeten auf ihren Bahnen um die Sonne',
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
    bild: (name) => `${name}, rendered in the Orrery simulation`,
    szene: (name) => `View for the scene “${name}”, captured in the Orrery simulation`,
    szeneAnsehen: 'view in Orrery',
    nachbarn: 'Neighbours',
    weiter: 'Read on',
    monde: (anzahl) => (anzahl === 1
      ? 'Orbit of the moon: orientation as in the simulation, distance and size not to scale.'
      : 'Orbital periods in the correct ratio to each other, distances and sizes not to scale.'),
    begleiter: 'Distances and sizes in the image are not to scale.',
    gruppe: 'Sizes in the correct ratio to each other, distances not to scale.',
    planetarium: `One Earth year lasts ${ERDJAHR_SEKUNDEN} seconds in this diagram, the other orbits accordingly. Distances and sizes are not to scale.`,
    planetariumBild: 'Diagram of the eight planets on their orbits around the Sun',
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

/** Alle Verweisziele in Leserichtung. */
function ziele(kinder: readonly Inline[]): string[] {
  return kinder.flatMap((k) => (k.typ === 'link' ? [k.ziel] : k.typ === 'fett' || k.typ === 'kursiv' ? ziele(k.kinder) : []));
}
const blockZiele = (b: Block): string[] => (b.typ === 'absatz' ? ziele(b.kinder) : b.typ === 'liste' ? b.punkte.flatMap(ziele) : []);

/** HTML eines Textes ohne dessen eigene Überschrift; `danach` liefert Markup hinter einem Block. */
export function textHtml(bloecke: readonly Block[], sprache: Sprache, danach: (verweise: string[]) => string = () => ''): string {
  const ohneTitel = bloecke[0]?.typ === 'ueberschrift' && bloecke[0].ebene === 1 ? bloecke.slice(1) : bloecke;
  return ohneTitel
    .map((b) => {
      switch (b.typ) {
        case 'absatz': return `<p>${inlineHtml(b.kinder, sprache)}</p>${danach(blockZiele(b))}`;
        case 'liste': {
          const punkte = b.punkte.map((p) => `<li>${inlineHtml(p, sprache)}</li>`).join('\n');
          const marke = b.geordnet ? 'ol' : 'ul';
          return `<${marke}>\n${punkte}\n</${marke}>${danach(blockZiele(b))}`;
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

/**
 * `data-stumm` an diesem und weiteren Elementen: gehört nicht zum Vorlesetext
 * (scripts/vorlesen/texte.ts). Kein `<p>`, damit auch die Browserstimme es auslässt.
 */
function ansehenHtml(seite: Pick<WissenSeite, 'ansicht' | 'nebenansicht'>, sprache: Sprache, wurzel = WURZEL): string {
  const text = ansichtText(seite.ansicht, sprache);
  const neben = seite.nebenansicht;
  return `<div class="ansehen" data-stumm>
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
  return `\n<section class="quellen" data-stumm>\n<h2 id="quellen">${w.quellen}</h2>\n<ul>\n${eintraege.join('\n')}\n</ul>\n</section>`;
}

/** Ein Schritt im Pfad: `href` relativ für den sichtbaren Link, `adresse` absolut für die strukturierten Daten. */
interface Schritt { name: string; href: string; adresse: string }

/** Sichtbarer Pfad; das letzte Glied ist die Seite selbst und kein Link. */
function brotkrumenHtml(schritte: readonly Schritt[], sprache: Sprache): string {
  const glieder = schritte.map((s, i) => (i === schritte.length - 1
    ? `<span aria-current="page">${maskieren(s.name)}</span>`
    : `<a href="${s.href}">${maskieren(s.name)}</a>`));
  return `<nav class="brotkrumen" data-stumm aria-label="${WOERTER[sprache].brotkrumen}">${glieder.join(' › ')}</nav>`;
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
    image: `${SEITEN_STAMM}/wissen/bilder/${bilddatei(seite)}`,
    author: { '@type': 'Person', name: 'Jens Fricke' },
    license: LIZENZ,
  };
}

// ---------------------------------------------------------------- Bilder und Nachbarn

const idVon = (seite: WissenSeite): string => seite.kennung.slice(seite.kennung.indexOf(':') + 1);
const istKoerper = (seite: WissenSeite): boolean => seite.kennung.startsWith('objekt:');
const mondeVon = (id: string): { id: string; radiusKm: number }[] =>
  KOERPER.filter((k) => k.parent === id && k.kind === (id === 'sun' ? 'planet' : 'moon')).map((k) => ({ id: k.id, radiusKm: k.physical.radiusKm }));

/** Ansicht auf der Karte eines Themas. */
function kartenAnsicht(id: string): string {
  const b = THEMENBUEHNEN[id];
  const name = b?.art === 'ansicht' ? b.ansicht : THEMENKARTEN[id];
  if (name === undefined || ANSICHTEN[name] === undefined) throw new Error(`Kein Bild zum Thema „${id}“`);
  return name;
}

/** Größte Bilddatei einer Seite, für die strukturierten Daten. */
const bilddatei = (seite: WissenSeite): string =>
  (istKoerper(seite) ? `kugel-${idVon(seite)}-1080.webp` : `ansicht-${kartenAnsicht(idVon(seite))}-1280.webp`);

/** Radius des Begleiters im Bild: die Sonne schrumpft mit der Entfernung, Mutterplaneten bleiben gleich groß. */
function begleiterFuer(id: string): { koerper: string; radius: number } | undefined {
  const { parent } = koerper(id);
  if (parent === null || mondeVon(id).length > 0) return undefined;
  if (parent !== 'sun') return { koerper: parent, radius: parent === 'saturn' ? 21 : 26 };
  return { koerper: 'sun', radius: { mercury: 17, venus: 11, ceres: 6 }[id] ?? 3.5 };
}

/** Was eine Ansicht auf der Bühne zeigt, für ihren Alternativtext. */
function motiv(ansicht: string, sprache: Sprache): string {
  const text = MOTIVE[ansicht];
  if (text === undefined) throw new Error(`Kein Motiv zur Ansicht „${ansicht}“ (MOTIVE in scripts/wissen-bilder-daten.ts)`);
  return text[sprache];
}

/** Wissensseite zu einem Körper, den eine Leiste nennt. */
export function seiteZu(id: string): WissenSeite {
  const seite = wissenSeite(`objekt:${id}`);
  if (seite === undefined) throw new Error(`Keine Wissensseite zu „objekt:${id}“: Eintrag in scripts/wissen-daten.ts ergänzen.`);
  return seite;
}

/** Bild und Hinweis der Bühne einer Seite. */
function buehneHtml(seite: WissenSeite, sprache: Sprache, bilder: string): { bild: string; notiz: string } {
  const w = WOERTER[sprache];
  const id = idVon(seite);
  const alt = (k: string): string => maskieren(w.bild(uebersetzt(`body.${k}.name`, sprache)));
  const b = istKoerper(seite) ? { art: 'koerper' as const, koerper: id } : THEMENBUEHNEN[id];
  switch (b?.art) {
    case 'koerper': {
      const thema = !istKoerper(seite);
      const begleiter = thema ? undefined : begleiterFuer(id);
      const vorgabe = 'begleiter' in b && b.begleiter !== undefined ? { koerper: b.begleiter, radius: 30 } : begleiter;
      const achse = 'achse' in b && b.achse === true;
      const monde = achse || vorgabe !== undefined ? [] : mondeVon(b.koerper);
      const notiz = [
        BILDHINWEISE[b.koerper]?.[sprache] ?? '',
        monde.length > 0 ? w.monde(monde.length) : vorgabe !== undefined ? w.begleiter : '',
      ].filter((x) => x !== '').join(' ');
      return {
        bild: koerperBuehne({ koerper: b.koerper, alt: alt(b.koerper), bilder, monde, achse, ...(vorgabe === undefined ? {} : { begleiter: vorgabe }) }),
        notiz,
      };
    }
    case 'gruppe': {
      const gruppe = b.koerper.map((k) => ({ id: k, radiusKm: koerper(k).physical.radiusKm, name: maskieren(uebersetzt(`body.${k}.name`, sprache)) }));
      return { bild: gruppenBuehne(gruppe, maskieren(w.bild(gruppe.map((g) => g.name).join(', '))), bilder), notiz: w.gruppe };
    }
    case 'planetarium':
      return { bild: planetarium(mondeVon('sun'), maskieren(w.planetariumBild), bilder), notiz: w.planetarium };
    case 'ansicht':
      return { bild: ansichtBuehne(b.ansicht, maskieren(w.bild(motiv(b.ansicht, sprache))), bilder), notiz: '' };
    default:
      throw new Error(`Keine Bühne zu „${seite.kennung}“`);
  }
}

function buehne(bild: string, notiz: string, text: string): string {
  // `<div>` statt `<p>`: Der Bildhinweis gehört nicht zum Vorlesetext.
  return `<div class="buehne">
<div class="buehne-bild">
${bild}
</div>
<div class="buehne-text">
${text}
</div>${notiz === '' ? '' : `\n<div class="bildnotiz" data-stumm>${maskieren(notiz)}</div>`}
</div>`;
}

/** Rollt die Leiste am Handy zum eigenen Eintrag; ohne Skript beginnt sie links. */
const LEISTE_SKRIPT = `<script>
(function () {
  var leiste = document.querySelector('.leiste');
  var eintrag = leiste && leiste.querySelector('[aria-current]');
  if (!eintrag) return;
  var a = eintrag.getBoundingClientRect(), b = leiste.getBoundingClientRect();
  leiste.scrollLeft += a.left + a.width / 2 - b.left - b.width / 2;
})();
</script>`;

/** Leiste am unteren Rand: Körper derselben Familie, bei Themen die übrigen Themen. Ohne `seite` (Übersicht) alle Themen. */
function leisteHtml(sprache: Sprache, seite?: WissenSeite): string {
  const gruppe = WISSEN_GRUPPEN.find((g) => seite === undefined || g.seiten.includes(seite))!;
  let seiten: readonly WissenSeite[] = gruppe.seiten;
  if (seite && istKoerper(seite) && koerper(idVon(seite)).kind === 'moon') {
    const { parent } = koerper(idVon(seite));
    const familie = [parent!, ...mondeVon(parent!).map((m) => m.id)];
    seiten = familie.map(seiteZu);
  }
  const punkte = seiten.map((s) => {
    const bild = istKoerper(s) ? `<img src="../../bilder/kugel-${idVon(s)}-160.webp" width="160" height="160" alt="" loading="lazy">` : '';
    const aktuell = s === seite ? ' aria-current="page"' : '';
    return `<li><a href="${seite ? '../' : ''}${s.slug[sprache]}/"${aktuell}>${bild}${maskieren(kurzname(s, sprache))}</a></li>`;
  });
  return `<nav data-stumm class="leiste${seite && istKoerper(seite) ? '' : ' worte'}" aria-label="${seite ? WOERTER[sprache].nachbarn : WOERTER[sprache].wissen}">\n<ul>\n${punkte.join('\n')}\n</ul>\n</nav>${seite ? `\n${LEISTE_SKRIPT}` : ''}`;
}

/** Bildkarte zu einer Wissensseite. `pfad` führt von der Seite zu `wissen/<sprache>/`. */
function karteHtml(seite: WissenSeite, sprache: Sprache, pfad: string): string {
  const id = idVon(seite);
  const bilder = `${pfad}../bilder/`;
  const bild = istKoerper(seite)
    ? `<img class="rund" src="${bilder}kugel-${id}-160.webp" width="160" height="160" alt="" loading="lazy">`
    : `<img class="breit" src="${bilder}ansicht-${kartenAnsicht(id)}-640.webp" width="640" height="360" alt="" loading="lazy">`;
  return `<li><a class="karte${istKoerper(seite) ? '' : ' weit'}" href="${pfad}${seite.slug[sprache]}/">${bild}<span><b>${
    maskieren(kurzname(seite, sprache))}</b> <span class="frage">${maskieren(seite.titel[sprache])}</span></span></a></li>`;
}

/** Bild einer im Text genannten Kinoszene, verlinkt in die App. */
function szenenBild(id: string, sprache: Sprache): string {
  if (ANSICHTEN[id] === undefined) throw new Error(`Kein Bild zur Szene „${id}“`);
  const w = WOERTER[sprache];
  const name = uebersetzt(SCENES.find((s) => s.id === id)!.titleKey, sprache);
  const quelle = (b: number): string => `../../bilder/ansicht-${id}-${b}.webp`;
  return `\n<figure class="szene" data-stumm><a href="${maskieren(appLink({ parameter: 'scene', wert: id }, sprache))}"><img src="${quelle(1280)}" srcset="${quelle(640)} 640w, ${quelle(1280)} 1280w" sizes="(min-width: 900px) 58rem, 100vw" width="1280" height="720" alt="${maskieren(w.szene(name))}" loading="lazy"><span class="unterschrift"><b>${maskieren(name)}</b> · ${w.szeneAnsehen}</span></a></figure>`;
}

/** Karten der Seiten, auf die der Text verweist, dazu eigene Monde und der Mutterkörper. */
function weiterHtml(seite: WissenSeite, sprache: Sprache, verweise: readonly string[]): string {
  const id = idVon(seite);
  const familie = istKoerper(seite) ? [...mondeVon(id).map((m) => m.id), koerper(id).parent ?? ''] : [];
  const kennungen = new Set([...verweise, ...familie.map((k) => `objekt:${k}`)]);
  kennungen.delete(seite.kennung);
  const seiten = [...kennungen].map((k) => wissenSeite(k)).filter((s) => s !== undefined);
  // Erst die Themen, dann die Körper: Die Bildformate mischen sich nicht.
  const karten = [...seiten.filter((s) => !istKoerper(s)), ...seiten.filter(istKoerper)].map((s) => karteHtml(s, sprache, '../'));
  if (karten.length === 0) return '';
  return `\n<nav class="karten" data-stumm aria-labelledby="weiter">\n<h2 id="weiter">${WOERTER[sprache].weiter}</h2>\n<ul>\n${karten.join('\n')}\n</ul>\n</nav>`;
}

/** Klasse, Hauch der Körperfarbe im Himmel und Sternenhintergrund. */
const gestaltung = (farbe: string): { klasse: string; stil: string; hintergrund: string } =>
  ({ klasse: 'wissen', stil: `--ton:${farbe};--ton-nebel:${nebelFarbe(farbe)}`, hintergrund: '<div class="himmel" aria-hidden="true"></div>' });
/** Farbton der Themenseiten und der Übersicht. */
const TON = '#5b78b8';
const THEMENFARBEN = { dunkel: NACHT.bg, hell: BLATT_HELL.bg };

// ---------------------------------------------------------------- Seiten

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
  const bloecke = { kurz: parseMarkdown(kurz), genauer: parseMarkdown(genauer) };
  const appWoerter = [...new Set(`${kurz}\n${genauer}`.match(APP_BEZUG) ?? [])];
  const hinweis = appWoerter.length === 0 ? '' : `\n<p class="hinweis" data-stumm>${maskieren(w.hinweis(appWoerter))}</p>`;
  const liste = seite.kennung === 'thema:finsternis'
    ? `\n<p data-stumm><a href="${WURZEL}ereignisse/${sprache}/">${w.finsternisListe}</a></p>`
    : '';
  const { bild, notiz } = buehneHtml(seite, sprache, '../../bilder/');
  const gezeigt = new Set<string>();
  const szenen = (verweise: string[]): string => verweise
    .filter((z) => z.startsWith('szene:') && !gezeigt.has(z))
    .map((z) => { gezeigt.add(z); return szenenBild(z.slice('szene:'.length), sprache); })
    .join('');
  const verweise = [...bloecke.kurz, ...bloecke.genauer].flatMap(blockZiele);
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
      themenfarben: THEMENFARBEN,
    },
    kopfTitel: `<a href="../">${w.wissen}</a>`,
    sprachwahl: sprachUmschalter(sprache, `../../${andere}/${seite.slug[andere]}/`),
    gestaltung: gestaltung(istKoerper(seite) ? koerper(idVon(seite)).appearance.color : TON),
    vorlesenBild: istKoerper(seite) ? `../../bilder/kugel-${idVon(seite)}-160.webp` : undefined,
    inhalt: `${buehne(bild, notiz, `${brotkrumenHtml(pfad, sprache)}
<h1>${titel}</h1>
${ansehenHtml(seite, sprache)}
<div class="teil-kopf"><h2 id="kurz">${w.kurz}</h2></div>
${textHtml(bloecke.kurz, sprache)}`)}
${leisteHtml(sprache, seite)}
<div class="blatt">
<div class="teil-kopf"><h2 id="genauer">${w.genauer}</h2></div>
${textHtml(bloecke.genauer, sprache, szenen)}${liste}${hinweis}${quellenHtml(seite, sprache)}
</div>${weiterHtml(seite, sprache, verweise)}`,
  });
}

/** Spalten einer Gruppe am großen Bildschirm, damit keine Karte allein in der letzten Reihe steht. */
const SPALTEN: Record<number, number> = { 7: 4, 9: 3 };

/** Übersicht aller Wissensseiten einer Sprache. */
export function uebersichtHtml(sprache: Sprache): string {
  const w = WOERTER[sprache];
  const u = WISSEN_UEBERSICHT[sprache];
  const pfad: Schritt[] = [
    { name: 'Orrery', href: WURZEL_UEBERSICHT, adresse: `${SEITEN_STAMM}/` },
    { name: w.wissen, href: '', adresse: wissenAdresse(sprache) },
  ];
  const gruppen = WISSEN_GRUPPEN.map((g, i) => `<nav class="karten${i === 0 ? ' themen' : g.seiten.length === 9 ? '' : ' hoch'}" data-stumm aria-labelledby="gruppe-${i + 1}">
<h2 id="gruppe-${i + 1}">${maskieren(g.titel[sprache])}</h2>
<ul${i === 0 ? '' : ` style="--n:${SPALTEN[g.seiten.length] ?? g.seiten.length}"`}>
${g.seiten.map((s) => karteHtml(s, sprache, '')).join('\n')}
</ul>
</nav>`);
  const bild = planetarium(mondeVon('sun'), maskieren(w.planetariumBild), '../bilder/');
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
      themenfarben: THEMENFARBEN,
    },
    kopfTitel: w.wissen,
    sprachwahl: sprachwahlLinks(sprache, 'index.html'),
    gestaltung: gestaltung(TON),
    inhalt: `${buehne(bild, w.planetarium, `${brotkrumenHtml(pfad, sprache)}
<h1>${maskieren(u.titel)}</h1>
<p>${maskieren(u.text)}</p>
${ansehenHtml({ ansicht: ANSICHT_UEBERSICHT }, sprache, WURZEL_UEBERSICHT)}`)}
${leisteHtml(sprache)}
${gruppen.join('\n')}
<nav class="karten" data-stumm aria-labelledby="termine">
<h2 id="termine">${w.termine}</h2>
<ul>
<li><a class="karte weit" href="${WURZEL_UEBERSICHT}ereignisse/${sprache}/"><img class="breit" src="../bilder/ansicht-mondfinsternis-640.webp" width="640" height="360" alt="" loading="lazy"><span><b>${w.finsternisListe}</b></span></a></li>
</ul>
</nav>`,
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const wurzel = 'dist/wissen';
    const tonQuelle = 'public/wissen/ton';
    const benutzt = new Set<string>();
    for (const sprache of ['de', 'en'] as Sprache[]) {
      const staende: Record<Stand, string[]> = { mit: [], ohne: [], veraltet: [] };
      const schreiben = (ordner: string, name: string, html: string, tonAdresse: string): void => {
        const e = einbinden(html, name, sprache, tonQuelle, tonAdresse);
        staende[e.stand].push(name);
        if (e.ton !== undefined) benutzt.add(e.ton);
        mkdirSync(ordner, { recursive: true });
        writeFileSync(join(ordner, 'index.html'), e.html, 'utf8');
      };
      for (const seite of WISSEN_SEITEN) {
        const name = seite.slug[sprache];
        schreiben(join(wurzel, sprache, name), name, wissenSeiteHtml(seite, sprache), '../../ton');
      }
      schreiben(join(wurzel, sprache), 'uebersicht', uebersichtHtml(sprache), '../ton');
      console.log(`Vorlesen (${sprache}): ${staende.mit.length} Seiten mit Aufnahme, ${staende.ohne.length} ohne, ${
        staende.veraltet.length} mit veralteter${staende.veraltet.length > 0 ? ` (${staende.veraltet.join(', ')})` : ''}`);
    }
    tonAufraeumen(tonQuelle, join(wurzel, 'ton'), benutzt);
    writeFileSync(join(wurzel, 'index.html'), sprachwahlSeite('Orrery · Wissen · Knowledge'), 'utf8');
    writeFileSync(join(wurzel, 'wissen.css'), WISSEN_CSS, 'utf8');
    writeFileSync(join(wurzel, 'himmel.svg'), himmelSvg(), 'utf8');
    writeFileSync(join(wurzel, 'himmel-hell.svg'), himmelSvg('hell'), 'utf8');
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
