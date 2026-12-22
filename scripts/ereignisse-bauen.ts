/**
 * Baut die öffentliche Finsternisliste als statische Seite unter dist/ereignisse/:
 *
 *   ereignisse/de/index.html    ereignisse/en/index.html
 *   ereignisse/index.html       (Sprachwahl, leitet nach der Browsersprache weiter)
 *   ereignisse/ereignisse.css   (Stylesheet der Making-of-Seiten plus Listengestaltung)
 *
 * Daten aus src/data/ereignisse.ts (importfrei), Rahmen aus doku-vorlage.ts, die Artbezeichnungen
 * aus den App-Texten (src/ui/i18n/{de,en}.ts, Schlüssel `ereignis.art.<art>`; beide Dateien
 * haben keine Laufzeitimporte, Node lädt sie direkt) — Webseite und App nennen die Art also
 * wortgleich. Die Seite enthält keine Skripte und stellt keine fremden Anfragen; die Links zu den
 * NASA-Katalogen sind gewöhnliche Verweise. Die Uhrzeit wird ohne Locale-Abhängigkeit aus
 * `maximumUtcMs` formatiert (UTC, auf die Minute abgeschnitten).
 *
 * Aufruf aus dem Projektstamm, nach `node scripts/doku-bauen.ts`:
 *   node scripts/ereignisse-bauen.ts
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { EREIGNISSE, ereignisFragment, maximumUtcMs } from '../src/data/ereignisse.ts';
import type { Ereignis } from '../src/data/ereignisse.ts';
import { de } from '../src/ui/i18n/de.ts';
import { en } from '../src/ui/i18n/en.ts';
import { DOKU_CSS, ereignisAdresse, fussZeile, maskieren, seitenKopf, sprachLabel, sprachwahlLinks, stylesheetKennung } from './doku-vorlage.ts';
import { FARBSCHEMA_SKRIPT, farbschemaKnopf } from './doku-farbschema.ts';
import { VORLESEN_SKRIPT, vorlesenKnopf, vorlesenLeiste } from './doku-vorlesen.ts';
import { pruefeVerweise } from './doku-bauen.ts';
import type { Sprache } from './doku-bauen.ts';

const TEXTE = { de, en } as const;

interface Woerter {
  titel: string;
  beschreibung: string;
  einleitung: string;
  ansehen: string;
  quelle: (sonne: string, mond: string) => string;
}

const NAMENSNENNUNG = "Eclipse Predictions by Fred Espenak, NASA's GSFC";
const KATALOG_SONNE = 'https://eclipse.gsfc.nasa.gov/SEdecade/SEdecade2021.html';
const KATALOG_SONNE_2 = 'https://eclipse.gsfc.nasa.gov/SEdecade/SEdecade2031.html';
const KATALOG_MOND = 'https://eclipse.gsfc.nasa.gov/LEdecade/LEdecade2021.html';
const KATALOG_MOND_2 = 'https://eclipse.gsfc.nasa.gov/LEdecade/LEdecade2031.html';

const WOERTER: Record<Sprache, Woerter> = {
  de: {
    titel: 'Sonnen- und Mondfinsternisse 2026–2035',
    beschreibung:
      'Alle Sonnenfinsternisse und alle totalen und partiellen Mondfinsternisse 2026 bis 2035 mit Zeitpunkt, Art und Sichtbarkeit, je mit Link in die Orrery-Simulation.',
    einleitung:
      'Diese Liste nennt alle Sonnenfinsternisse und alle totalen und partiellen Mondfinsternisse der Jahre 2026 bis 2035. ' +
      '„In Orrery ansehen“ öffnet die Simulation beim Ereignis, und die Zeit läuft im Zeitraffer. Eine Sonnenfinsternis ' +
      'erlebt man vom Boden aus am besten Ort; auf Wunsch zeigt der Blick aus dem All den Schatten auf der Erde. Bei einer ' +
      'Mondfinsternis zieht der Erdschatten über den Mond. Angegeben ist der Zeitpunkt der größten Finsternis in Weltzeit (UTC).',
    ansehen: 'In Orrery ansehen',
    quelle: (sonne, mond) =>
      `Quelle: „${NAMENSNENNUNG}“ — Dekadentabellen der ${sonne} und der ${mond}. ` +
      'Die Sichtbarkeitssätze sind eine eigene Zusammenfassung der dortigen Regionenangaben.',
  },
  en: {
    titel: 'Solar and lunar eclipses 2026–2035',
    beschreibung:
      'All solar eclipses and all total and partial lunar eclipses from 2026 to 2035 with time, type and visibility, each with a link into the Orrery simulation.',
    einleitung:
      'This list gives all solar eclipses and all total and partial lunar eclipses from 2026 to 2035. ' +
      '“View in Orrery” opens the simulation at the event, and time runs in fast motion. You watch a solar eclipse ' +
      'from the ground at the best location; a view from space shows the shadow on the Earth. In a lunar eclipse ' +
      'the Earth’s shadow crosses the Moon. The time given is that of greatest eclipse in Universal Time (UTC).',
    ansehen: 'View in Orrery',
    quelle: (sonne, mond) =>
      `Source: “${NAMENSNENNUNG}” — decade tables for ${sonne} and ${mond}. ` +
      'The visibility sentences are our own summary of the regions given there.',
  },
};

const MONATE_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const zweistellig = (n: number): string => String(n).padStart(2, '0');

/** Größte Finsternis in UTC, auf die Minute abgeschnitten: `02.08.2027, 10:06 UTC` / `2 Aug 2027, 10:06 UTC`. */
export function zeitText(e: Ereignis, sprache: Sprache): string {
  const t = new Date(maximumUtcMs(e));
  const uhr = `${zweistellig(t.getUTCHours())}:${zweistellig(t.getUTCMinutes())} UTC`;
  const jahr = t.getUTCFullYear();
  if (sprache === 'de') {
    return `${zweistellig(t.getUTCDate())}.${zweistellig(t.getUTCMonth() + 1)}.${jahr}, ${uhr}`;
  }
  return `${t.getUTCDate()} ${MONATE_EN[t.getUTCMonth()]} ${jahr}, ${uhr}`;
}

function jahrVon(e: Ereignis): number {
  return new Date(maximumUtcMs(e)).getUTCFullYear();
}

function eintrag(e: Ereignis, sprache: Sprache): string {
  const w = WOERTER[sprache];
  const art = TEXTE[sprache][`ereignis.art.${e.art}`];
  const iso = new Date(maximumUtcMs(e)).toISOString().slice(0, 16) + 'Z';
  return `<li class="ereignis" id="${e.kennung}">
<p class="ereignis-kopf"><time datetime="${iso}">${zeitText(e, sprache)}</time> · <strong>${maskieren(art)}</strong></p>
<p>${maskieren(e.sichtbar[sprache])}</p>
<p><a href="../../${ereignisFragment(e.kennung, sprache)}">${w.ansehen}</a></p>
</li>`;
}

/** Die Ereignisseite einer Sprache als vollständiges HTML-Dokument. */
export function ereignisSeite(sprache: Sprache): string {
  const w = WOERTER[sprache];
  const titel = maskieren(w.titel);
  const titelSeite = `${titel} · Orrery`;
  const jahre = [...new Set(EREIGNISSE.map(jahrVon))].sort((a, b) => a - b);
  const abschnitte = jahre
    .map((jahr) => {
      const liste = EREIGNISSE.filter((e) => jahrVon(e) === jahr)
        .slice()
        .sort((a, b) => maximumUtcMs(a) - maximumUtcMs(b))
        .map((e) => eintrag(e, sprache))
        .join('\n');
      return `<section>\n<h2 id="j${jahr}">${jahr}</h2>\n<ul class="ereignisse">\n${liste}\n</ul>\n</section>`;
    })
    .join('\n');
  const sonne =
    sprache === 'de'
      ? `Sonnenfinsternisse (<a href="${KATALOG_SONNE}">2021–2030</a>, <a href="${KATALOG_SONNE_2}">2031–2040</a>)`
      : `solar eclipses (<a href="${KATALOG_SONNE}">2021–2030</a>, <a href="${KATALOG_SONNE_2}">2031–2040</a>)`;
  const mond =
    sprache === 'de'
      ? `Mondfinsternisse (<a href="${KATALOG_MOND}">2021–2030</a>, <a href="${KATALOG_MOND_2}">2031–2040</a>)`
      : `lunar eclipses (<a href="${KATALOG_MOND}">2021–2030</a>, <a href="${KATALOG_MOND_2}">2031–2040</a>)`;
  const quelle = w.quelle(sonne, mond);

  return `<!doctype html>
<html lang="${sprache}">
${seitenKopf({
  titelSeite,
  beschreibung: maskieren(w.beschreibung),
  adresseEigen: ereignisAdresse(sprache),
  adresseDe: ereignisAdresse('de'),
  adresseEn: ereignisAdresse('en'),
  wurzel: '../../',
  stylesheet: `../ereignisse.css?v=${stylesheetKennung(EREIGNISSE_CSS)}`,
})}
<body class="ohne-nav">
<header class="kopf">
<div class="kopf-links">
<a class="orrery-link" href="../../index.html">Orrery</a>
<span class="kopf-titel">${titel}</span>
</div>
<div class="kopf-rechts">
${farbschemaKnopf(sprache)}
${vorlesenKnopf(sprache)}
<nav class="sprachwahl" aria-label="${sprachLabel(sprache)}">${sprachwahlLinks(sprache, 'index.html')}</nav>
</div>
</header>
<main class="inhalt">
<h1>${titel}</h1>
<p>${maskieren(w.einleitung)}</p>
${abschnitte}
<p class="quelle">${quelle}</p>
</main>
${fussZeile(sprache)}
${FARBSCHEMA_SKRIPT}
${vorlesenLeiste(sprache)}
${VORLESEN_SKRIPT}
</body>
</html>
`;
}

/** Sprachwahlseite `ereignisse/index.html`: leitet per Skript nach der Browsersprache auf `de/` oder `en/` weiter. */
export function ereignisSprachwahl(): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Orrery · Eclipses</title>
<script>
location.replace((navigator.languages?.[0] ?? navigator.language ?? 'en').toLowerCase().startsWith('de') ? 'de/' : 'en/');
</script>
</head>
<body>
<p><a href="de/">Deutsch</a></p>
<p><a href="en/">English</a></p>
</body>
</html>
`;
}

/** Stylesheet: das der Making-of-Seiten, dazu die Liste; ohne Navigationsspalte ist der Inhalt zentriert. */
export const EREIGNISSE_CSS = `${DOKU_CSS}
@media (min-width: 900px) { body.ohne-nav { display: block; } }
body.ohne-nav main.inhalt { margin: 0 auto; }
ul.ereignisse { list-style: none; margin: 0; padding: 0; }
li.ereignis { margin: 0 0 1rem; padding: 0.6rem 0.8rem; border: 1px solid var(--rand); border-radius: 0.4rem; scroll-margin-top: 4.5rem; }
li.ereignis p { margin: 0.2rem 0; }
li.ereignis .ereignis-kopf { color: var(--text-gedaempft); }
li.ereignis .ereignis-kopf strong { color: var(--text); }
p.quelle { margin-top: 2rem; color: var(--text-gedaempft); font-size: 0.875rem; }
`;

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const wurzel = 'dist/ereignisse';
    for (const sprache of ['de', 'en'] as Sprache[]) {
      mkdirSync(join(wurzel, sprache), { recursive: true });
      writeFileSync(join(wurzel, sprache, 'index.html'), ereignisSeite(sprache), 'utf8');
    }
    writeFileSync(join(wurzel, 'index.html'), ereignisSprachwahl(), 'utf8');
    writeFileSync(join(wurzel, 'ereignisse.css'), EREIGNISSE_CSS, 'utf8');
    const befunde = pruefeVerweise(wurzel, 'dist');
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
