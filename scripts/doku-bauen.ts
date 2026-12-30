/**
 * Wandelt die vier Making-of-Texte aus docs/ (entstehung.{de,en}.md,
 * chronik.{de,en}.md) in statische HTML-Seiten unter dist/doku/making-of/ um:
 *
 *   making-of/de/index.html     making-of/en/index.html
 *   making-of/de/chronik.html   making-of/en/chronik.html
 *   making-of/bilder/…          (nur die tatsächlich verwendeten Bilder)
 *   making-of/doku.css          (gemeinsames Stylesheet, siehe doku-vorlage.ts)
 *   making-of/index.html        (Sprachwahl, leitet auf de/ oder en/ weiter)
 *   ../index.html               (dist/doku/index.html, leitet auf making-of/ weiter)
 *   ../../sitemap.xml           (dist/sitemap.xml, sieben Adressen, siehe sitemap())
 *
 * Die reinen Funktionen sind exportiert und in doku-bauen.test.ts geprüft;
 * der Hauptlauf startet nur beim direkten Aufruf der Datei, baut mit der
 * Seitenvorlage `seite` aus doku-vorlage.ts und prüft anschließend alle
 * Verweise (Verweise aus `dist/doku/` hinaus gegen den vollen `dist`-Baum).
 *
 * Aufruf aus dem Projektstamm, nach `tsc -b && vite build`:
 *   node scripts/doku-bauen.ts
 */
import { Marked } from 'marked';
import type { Token, Tokens } from 'marked';
// (zwei Importe aus demselben Modul: `Token` ist ein reiner Typ und muss laut
// Node-Type-Stripping als `import type` stehen, sonst schlägt der Lauf ohne
// Compiler-Schritt fehl.)
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DATEI_JE_DOKUMENT,
  DOKU_CSS,
  GITHUB_STAMM,
  SEITEN_STAMM,
  dokuWurzelSeite,
  ereignisAdresse,
  maskieren,
  seite,
  seitenAdresse,
  sprachwahlSeite,
} from './doku-vorlage.ts';
import { WISSEN_SEITEN, wissenAdresse } from './wissen-daten.ts';

export type Sprache = 'de' | 'en';
export type Dokument = 'entstehung' | 'chronik';

// Sprachen und Dokumente der Etappe: einzige Quelle für die pro Seite erzeugten Dateien
// (baue()) und für die Adressenliste der Sitemap (sitemap()) — keine zweite, von Hand
// gepflegte Liste.
export const SPRACHEN: Sprache[] = ['de', 'en'];
export const DOKUMENTE: Dokument[] = ['entstehung', 'chronik'];

export interface Eintrag {
  ebene: 2 | 3;
  text: string;
  id: string;
}

export interface Umgewandelt {
  html: string;
  titel: string;
  toc: Eintrag[];
  bilder: string[];
}

export interface SeitenDaten {
  sprache: Sprache;
  dokument: Dokument;
  titel: string;
  beschreibung: string;
  html: string;
  toc: Eintrag[];
}

/** Wandelt eine Überschrift in eine URL-taugliche Kennung um. */
export function slug(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/\p{Mn}/gu, '') // Kombinationszeichen der zerlegten Umlaute
    .replace(/ß/g, 'ss')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Entfernt Inline-Markdown (Fett, Code, Links) und liefert den reinen Text. */
function reinerText(text: string): string {
  return text
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\*\*([^*]*)\*\*/g, '$1')
    .replace(/\*([^*]*)\*/g, '$1')
    .replace(/`([^`]*)`/g, '$1')
    .trim();
}

/**
 * Vereinheitlicht Zeilenenden auf `\n`. `marked` normalisiert `\r\n`/`\r` intern
 * selbst vor dem Lexen, unsere eigene Zeilen- und Offset-Rechnung in
 * `inhaltsverzeichnis` aber nicht — ohne diese Vereinheitlichung liefe sie am
 * tatsächlich gelexten Text vorbei (jede vorhandene CR verschiebt die
 * berechnete Zeilennummer um eine Position). `inhaltsverzeichnis` und
 * `umwandeln` rufen das je an ihrem Eingang auf, damit beide dieselbe Fassung
 * sehen, auch wenn nur eine der beiden Funktionen direkt aufgerufen wird.
 */
function zeilenendenVereinheitlichen(md: string): string {
  return md.replace(/\r\n?/g, '\n');
}

/** Zeilenindex (0-basiert), in der `offset` (Zeichenposition) in `text` liegt. */
function zeileBeiOffset(text: string, offset: number): number {
  let zeile = 0;
  for (let i = 0; i < offset; i += 1) {
    if (text[i] === '\n') zeile += 1;
  }
  return zeile;
}

/**
 * Überschriften (Ebene 2/3), die in einem Zitat oder einer Liste stecken —
 * ohne Marken-Zuordnung, die gibt es in den vier echten Texten nur auf
 * oberster Ebene. Deckt den Fall ab, dass `marked` dort tatsächlich eine
 * Überschrift rendert (in den vier Texten kommt das nicht vor).
 */
function verschachtelteUeberschriften(token: Token): Array<{ ebene: number; text: string }> {
  const kinder: Token[] =
    token.type === 'blockquote' ? token.tokens : token.type === 'list' ? token.items.flatMap((e: Tokens.ListItem) => e.tokens) : [];
  const ergebnis: Array<{ ebene: number; text: string }> = [];
  for (const kind of kinder) {
    if (kind.type === 'heading') ergebnis.push({ ebene: kind.depth, text: reinerText(kind.text) });
    else ergebnis.push(...verschachtelteUeberschriften(kind));
  }
  return ergebnis;
}

/**
 * Inhaltsverzeichnis aus den Überschriften der Ebenen 2 und 3. Die
 * Überschriften selbst kommen aus `marked.lexer` (mit denselben Optionen wie
 * `umwandeln`) statt aus einer eigenen, handgeschriebenen Erkennung — so
 * zählen beide Funktionen aus derselben Quelle und können nicht aus dem Takt
 * geraten. `marked` weiß zuverlässig, wann eine Liste, eine Tabellenzeile oder
 * ein Zitat vor einer Zeile aus `-` oder `=` eben keine Setext-Überschrift
 * ergibt, sondern (Liste/Zitat) einen Trennstrich oder (Tabelle) gar nichts
 * Eigenes. Eine feste Marke (`<a id="x"></a>` in der vorigen nicht leeren
 * Zeile, nur auf oberster Ebene ausgewertet) liefert die Kennung, sonst der
 * Slug des Texts; doppelte Kennungen bekommen `-2`, `-3` und so weiter.
 */
export function inhaltsverzeichnis(mdRoh: string): Eintrag[] {
  const md = zeilenendenVereinheitlichen(mdRoh);
  const zeilenOriginal = md.split('\n');
  const markeJeZeile = new Map<number, string>();
  zeilenOriginal.forEach((zeile, i) => {
    const treffer = /^<a id="([^"]+)">\s*<\/a>$/.exec(zeile.trim());
    if (treffer) markeJeZeile.set(i, treffer[1]!);
  });
  const vorigeNichtLeereIndex = (ab: number): number => {
    for (let j = ab; j >= 0; j -= 1) {
      if (zeilenOriginal[j]!.trim() !== '') return j;
    }
    return -1;
  };

  // Marken vorab entfernen: eine HTML-Zeile unmittelbar vor einer Überschrift
  // könnte sonst als Teil eines HTML-Blocks die Überschrift verschlucken.
  const ohneMarken = markenEntfernen(md);
  const marked = new Marked({ gfm: true });
  const tokens = marked.lexer(ohneMarken);

  const rohe: Array<{ ebene: number; text: string; anker?: string }> = [];
  let offset = 0;
  for (const token of tokens) {
    if (token.type === 'heading') {
      const zeile = zeileBeiOffset(ohneMarken, offset);
      const vorZeile = vorigeNichtLeereIndex(zeile - 1);
      const anker = vorZeile >= 0 ? markeJeZeile.get(vorZeile) : undefined;
      rohe.push({ ebene: token.depth, text: reinerText(token.text), anker });
    } else {
      rohe.push(...verschachtelteUeberschriften(token));
    }
    offset += token.raw.length;
  }

  const vergeben = new Map<string, number>();
  const eintraege: Eintrag[] = [];
  for (const roh of rohe) {
    if (roh.ebene !== 2 && roh.ebene !== 3) continue;
    let id = roh.anker ?? slug(roh.text);
    const anzahl = vergeben.get(id) ?? 0;
    vergeben.set(id, anzahl + 1);
    if (anzahl > 0) id = `${id}-${anzahl + 1}`;
    eintraege.push({ ebene: roh.ebene as 2 | 3, text: roh.text, id });
  }
  return eintraege;
}

/** Löst einen Pfad unterhalb von docs/ auf (auch über `../` hinaus zum Repository-Stamm). */
function repoVerweis(pfadTeil: string): { pfad: string; ordner: boolean } {
  const ordner = pfadTeil.endsWith('/');
  const gestapelt: string[] = [];
  for (const teil of ['docs', ...pfadTeil.split('/').filter((t) => t !== '')]) {
    if (teil === '..') gestapelt.pop();
    else if (teil !== '.') gestapelt.push(teil);
  }
  return { pfad: gestapelt.join('/'), ordner };
}

/**
 * Schreibt einen Verweis aus einem der vier Texte (Pfade relativ zu docs/) so
 * um, wie er von einer Seite unter making-of/<sprache>/ aus gültig ist. Bilder
 * werden zusätzlich als Kopierauftrag gemeldet (Pfad relativ zu docs/).
 */
export function verweisUmschreiben(href: string, sprache: Sprache): { href: string; bild?: string } {
  // Absolute Adressen und reine Sprungmarken bleiben unverändert.
  if (/^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith('#')) {
    return { href };
  }

  // Bilder liegen gebündelt unter making-of/bilder/…, unabhängig vom Unterordner.
  if (href.startsWith('bilder/')) {
    return { href: `../${href}`, bild: href };
  }

  // Verweise auf einen der vier Texte der Etappe (gleiche oder andere Sprache).
  const eigen = /^(entstehung|chronik)\.(de|en)\.md(#.*)?$/.exec(href);
  if (eigen) {
    const dokument = eigen[1] as Dokument;
    const zielSprache = eigen[2] as Sprache;
    const anker = eigen[3] ?? '';
    const datei = dokument === 'entstehung' ? 'index.html' : 'chronik.html';
    if (zielSprache === sprache) return { href: `${datei}${anker}` };
    return { href: `../${zielSprache}/${datei}${anker}` };
  }

  // Alles andere liegt außerhalb der Etappe: Verweis auf GitHub. Ordnerpfade
  // (Schrägstrich am Ende) laufen über /tree/, Dateien über /blob/; ein
  // führendes „../“ zeigt auf den Repository-Stamm oberhalb von docs/.
  const trennstelle = href.indexOf('#');
  const pfadTeil = trennstelle === -1 ? href : href.slice(0, trennstelle);
  const anker = trennstelle === -1 ? '' : href.slice(trennstelle);
  const { pfad, ordner } = repoVerweis(pfadTeil);
  const art = ordner ? 'tree' : 'blob';
  return { href: `${GITHUB_STAMM}/${art}/master/${pfad}${ordner ? '/' : ''}${anker}` };
}

/** Entfernt die erste `#`-Überschrift (den Titel) und liefert Restdatei plus Titeltext. */
function ersteH1ZeileEntfernen(md: string): { md: string; titel: string } {
  const zeilen = md.split('\n');
  let inCode = false;
  for (let i = 0; i < zeilen.length; i += 1) {
    const zeile = zeilen[i]!;
    if (/^```/.test(zeile.trim())) {
      inCode = !inCode;
      continue;
    }
    if (inCode) continue;
    const treffer = /^#\s+(.*)$/.exec(zeile);
    if (treffer) {
      const titel = reinerText(treffer[1]!);
      zeilen.splice(i, 1);
      return { md: zeilen.join('\n'), titel };
    }
  }
  return { md, titel: '' };
}

/** Entfernt die Sprachzeile (Sprachumschalter), die die Seitenvorlage selbst stellt. */
function sprachzeileEntfernen(md: string): string {
  const zeilen = md.split('\n');
  const i = zeilen.findIndex((z) => /^(\[English\]|\*\*English\*\*)/.test(z));
  if (i === -1) return md;
  zeilen.splice(i, 1);
  return zeilen.join('\n');
}

/** Entfernt die `<a id="…"></a>`-Marken; ihre Kennung steckt bereits im Inhaltsverzeichnis. */
function markenEntfernen(md: string): string {
  return md.replace(/^<a id="[^"]+">\s*<\/a>\s*$/gm, '');
}

/**
 * Wandelt einen der vier Texte in HTML um: Überschriften der Ebenen 2 und 3
 * erhalten ihre Kennung aus dem Inhaltsverzeichnis, Marken-Zeilen, Titel und
 * Sprachzeile entfallen, Verweise und Bildpfade laufen durch verweisUmschreiben.
 */
/** Ein javascript:-Ziel führt nirgendwohin statt Code auszuführen. */
function ziel(href: string): string {
  return /^\s*javascript:/i.test(href) ? '#' : href;
}

/**
 * Maskiert einen Attributwert. marked liefert Werte mit schon maskierten
 * Entitäten (etwa den Alternativtext); die werden erst zurückgewandelt, damit
 * nichts doppelt maskiert wird.
 */
function attribut(wert: string): string {
  return maskieren(wert.replace(/&(amp|lt|gt|quot|#39);/g, (_, e: string) =>
    ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" })[e] ?? ''));
}

function titelAttribut(title: string | null | undefined): string {
  return title ? ` title="${attribut(title)}"` : '';
}

export function umwandeln(mdRoh: string, sprache: Sprache): Umgewandelt {
  const md = zeilenendenVereinheitlichen(mdRoh);
  const toc = inhaltsverzeichnis(md);

  const { md: ohneTitel, titel } = ersteH1ZeileEntfernen(md);
  const arbeitstext = markenEntfernen(sprachzeileEntfernen(ohneTitel));

  const bilder = new Set<string>();
  let naechsteUeberschrift = 0;

  const marked = new Marked({ gfm: true });
  marked.use({
    renderer: {
      heading({ tokens, depth }) {
        const inhalt = this.parser.parseInline(tokens);
        if (depth !== 2 && depth !== 3) return `<h${depth}>${inhalt}</h${depth}>\n`;
        const eintrag = toc[naechsteUeberschrift];
        naechsteUeberschrift += 1;
        const id = eintrag ? ` id="${eintrag.id}"` : '';
        return `<h${depth}${id}>${inhalt}</h${depth}>\n`;
      },
      link({ href, title, text, tokens, autolink }) {
        const inhalt = autolink ? text : this.parser.parseInline(tokens);
        const { href: neu } = verweisUmschreiben(href, sprache);
        return `<a href="${attribut(ziel(neu))}"${titelAttribut(title)}>${inhalt}</a>`;
      },
      image({ href, title, text, tokens }) {
        const alt = tokens ? this.parser.parseInline(tokens, this.parser.textRenderer) : text;
        const { href: neu, bild } = verweisUmschreiben(href, sprache);
        if (bild) bilder.add(bild);
        return `<img src="${attribut(ziel(neu))}" alt="${attribut(alt)}"${titelAttribut(title)}>`;
      },
    },
  });

  const html = marked.parse(arbeitstext) as string;
  return { html, titel, toc, bilder: [...bilder] };
}

/**
 * Kürzt einen Text auf höchstens `max` Zeichen samt angehängtem „…“. Geschnitten wird an
 * der letzten Wortgrenze, Satzzeichen davor entfallen; nur ein einzelnes überlanges Wort
 * wird hart geschnitten.
 */
export function kuerzen(text: string, max: number): string {
  if (text.length <= max) return text;
  const roh = text.slice(0, max - 1);
  const grenze = roh.lastIndexOf(' ');
  const schnitt = grenze > 0 ? roh.slice(0, grenze) : roh;
  return `${schnitt.replace(/[\s,;:.–—-]+$/, '')}…`;
}

/** Erster reiner Textabsatz nach Titel und Sprachzeile, ohne Markdown, höchstens 160 Zeichen. */
function ersterAbsatz(md: string): string {
  const { md: ohneTitel } = ersteH1ZeileEntfernen(md);
  const ohneSprachzeile = sprachzeileEntfernen(ohneTitel);
  for (const abschnitt of ohneSprachzeile.split(/\n\s*\n/)) {
    const zeile = abschnitt.trim();
    if (zeile === '') continue;
    if (/^!\[.*\]\(.*\)$/.test(zeile)) continue; // reiner Bild-Absatz
    if (/^<a id="[^"]+">\s*<\/a>$/.test(zeile)) continue; // Marken-Zeile
    if (/^#{1,6}\s/.test(zeile)) continue; // eine Überschrift ist kein Absatz
    const text = reinerText(zeile.replace(/\s+/g, ' '));
    return kuerzen(text, 160);
  }
  return '';
}

/** Alle Dateien unter `ordner`, rekursiv, mit absoluten Pfaden. */
function alleDateien(ordner: string): string[] {
  const ergebnis: string[] = [];
  for (const eintrag of readdirSync(ordner, { withFileTypes: true })) {
    const voll = join(ordner, eintrag.name);
    if (eintrag.isDirectory()) ergebnis.push(...alleDateien(voll));
    else ergebnis.push(voll);
  }
  return ergebnis;
}

/**
 * Liest die vier Texte aus `quelle`, schreibt je Sprache `index.html` und
 * `chronik.html` nach `ziel/making-of/<sprache>/` über `seite(…)` und kopiert
 * die dabei verwendeten Bilder nach `ziel/making-of/bilder/…`. Fehlt einer der
 * vier Texte, bricht der Bau mit einer Meldung ab.
 */
export function baue(quelle: string, ziel: string, seite: (d: SeitenDaten) => string): void {
  const sprachen = SPRACHEN;
  const dokumente = DOKUMENTE;

  const inhalte = new Map<string, string>();
  for (const dokument of dokumente) {
    for (const sprache of sprachen) {
      const pfad = join(quelle, `${dokument}.${sprache}.md`);
      if (!existsSync(pfad)) {
        throw new Error(`Quelltext fehlt: ${pfad}`);
      }
      inhalte.set(`${dokument}.${sprache}`, readFileSync(pfad, 'utf8'));
    }
  }

  const makingOf = join(ziel, 'making-of');
  const kopierteBilder = new Set<string>();

  for (const sprache of sprachen) {
    const ordner = join(makingOf, sprache);
    mkdirSync(ordner, { recursive: true });
    for (const dokument of dokumente) {
      const md = inhalte.get(`${dokument}.${sprache}`)!;
      const umgewandelt = umwandeln(md, sprache);
      const daten: SeitenDaten = {
        sprache,
        dokument,
        titel: umgewandelt.titel,
        beschreibung: ersterAbsatz(md),
        html: umgewandelt.html,
        toc: umgewandelt.toc,
      };
      writeFileSync(join(ordner, DATEI_JE_DOKUMENT[dokument]), seite(daten), 'utf8');
      for (const bild of umgewandelt.bilder) kopierteBilder.add(bild);
    }
  }

  for (const bild of kopierteBilder) {
    const teile = bild.split('/');
    const zielDatei = join(makingOf, ...teile);
    mkdirSync(dirname(zielDatei), { recursive: true });
    copyFileSync(join(quelle, ...teile), zielDatei);
  }
}

/**
 * Prüft jede `.html`-Datei unter `wurzel`: Jeder relative `href`/`src` muss auf
 * eine vorhandene Datei zeigen (ein Ordner auf seine `index.html`), jede `#marke`
 * als `id="marke"` in der Zieldatei vorkommen. Liefert eine leere Liste, wenn alles gut ist.
 *
 * Die Seitenvorlage verlinkt bewusst aus `dist/doku/` hinaus (die Simulation
 * unter `../../../index.html`, das Symbol unter `../../../symbole/…`) — solche
 * Verweise prüft diese Funktion nicht gegen `wurzel`, sondern gegen `stamm`
 * (Vorgabe: der volle `dist`-Baum). Ein Verweis, der auch außerhalb von
 * `stamm` landet, ist ein Befund, selbst wenn dort zufällig eine Datei mit
 * passendem Namen liegt — sonst könnte ein zu weit hinausführender Verweis
 * unbemerkt bleiben, nur weil er auf ein unbeteiligtes Verzeichnis trifft.
 */
export function pruefeVerweise(wurzel: string, stamm: string = wurzel): string[] {
  // Absolut auflösen: alleDateien() bleibt sonst relativ, resolve() bei den
  // Verweisen liefert aber immer absolute Pfade — beides muss zusammenpassen.
  const wurzelAbs = resolve(wurzel);
  const stammAbs = resolve(stamm);
  const dateien = alleDateien(wurzelAbs).filter((p) => p.endsWith('.html'));

  const idsJeDatei = new Map<string, Set<string>>();
  const idsLesen = (datei: string): Set<string> => {
    let ids = idsJeDatei.get(datei);
    if (!ids) {
      ids = new Set<string>();
      if (datei.endsWith('.html') && existsSync(datei)) {
        for (const treffer of readFileSync(datei, 'utf8').matchAll(/\sid="([^"]+)"/g)) ids.add(treffer[1]!);
      }
      idsJeDatei.set(datei, ids);
    }
    return ids;
  };
  for (const datei of dateien) idsLesen(datei);

  const innerhalb = (pfad: string, basis: string): boolean => pfad === basis || pfad.startsWith(basis + sep);

  const befunde: string[] = [];
  for (const datei of dateien) {
    const html = readFileSync(datei, 'utf8');
    const ordner = dirname(datei);
    for (const treffer of html.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
      const verweis = treffer[1]!;
      if (/^[a-z][a-z0-9+.-]*:/i.test(verweis) || verweis.startsWith('//')) continue;

      const trennstelle = verweis.indexOf('#');
      // Abfrageteil (`doku.css?v=…`, Kennung gegen veraltete Browser-Caches) gehört nicht zum Dateipfad.
      const pfadTeil = (trennstelle === -1 ? verweis : verweis.slice(0, trennstelle)).split('?')[0]!;
      const anker = trennstelle === -1 ? undefined : verweis.slice(trennstelle + 1);

      let zielDatei = datei;
      if (pfadTeil !== '') {
        zielDatei = resolve(ordner, pfadTeil);
        const zulaessig = innerhalb(zielDatei, wurzelAbs) || innerhalb(zielDatei, stammAbs);
        // Ein Ordner wird als seine index.html ausgeliefert; ohne sie antwortet der Server mit einem Fehler.
        if (zulaessig && existsSync(zielDatei) && statSync(zielDatei).isDirectory()) zielDatei = join(zielDatei, 'index.html');
        if (!zulaessig || !existsSync(zielDatei)) {
          befunde.push(`${relative(wurzelAbs, datei).split(sep).join('/')} → ${verweis}`);
          continue;
        }
      }
      // Ein Fragment mit `=` ist ein Parameter der App (Deep Link), kein Anker der Zielseite.
      if (anker !== undefined && !anker.includes('=') && !idsLesen(zielDatei).has(anker)) {
        befunde.push(`${relative(wurzelAbs, datei).split(sep).join('/')} → ${verweis}`);
      }
    }
  }
  return befunde;
}

/**
 * Sitemap für die App-Wurzel, die vier Doku-Seiten, die zwei Ereignisseiten und alle Wissensseiten samt
 * Übersichten. Die Sprachwahlseiten (`noindex`)
 * und die Weiterleitung `doku/index.html` fehlen bewusst. Die Adressenliste entsteht aus
 * SPRACHEN × DOKUMENTE, denselben Feldern wie in `baue()`, dazu SPRACHEN für die Ereignisseiten
 * und SPRACHEN × WISSEN_SEITEN — keine zweite, handgeschriebene Liste. `lastmod` entfällt, Namensraum ist sitemaps.org 0.9.
 */
export function sitemap(): string {
  const adressen = [
    `${SEITEN_STAMM}/`,
    ...SPRACHEN.flatMap((sprache) => DOKUMENTE.map((dokument) => seitenAdresse(sprache, dokument))),
    ...SPRACHEN.map((sprache) => ereignisAdresse(sprache)),
    ...SPRACHEN.flatMap((sprache) => [undefined, ...WISSEN_SEITEN].map((s) => wissenAdresse(sprache, s))),
  ];
  const orte = adressen.map((adresse) => `  <url><loc>${adresse}</loc></url>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${orte}\n</urlset>\n`;
}

/**
 * Platzhaltervorlage: ein gültiges Dokument mit Sprache, Titel, Beschreibung
 * und dem Inhaltsverzeichnis als Liste. Die eigentliche Seitenvorlage mit
 * Gestaltung folgt in einem eigenen Schritt und ersetzt diese Funktion.
 */
export function seiteEinfach(d: SeitenDaten): string {
  const eintraege = d.toc
    .map((e) => `<li class="ebene-${e.ebene}"><a href="#${e.id}">${e.text}</a></li>`)
    .join('\n');
  return `<!doctype html>
<html lang="${d.sprache}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${d.titel}</title>
<meta name="description" content="${d.beschreibung}">
</head>
<body>
<main>
<nav>
<ul>
${eintraege}
</ul>
</nav>
${d.html}
</main>
</body>
</html>
`;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    baue('docs', 'dist/doku', seite);
    writeFileSync(join('dist/doku', 'index.html'), dokuWurzelSeite(), 'utf8');
    writeFileSync(join('dist/doku/making-of', 'index.html'), sprachwahlSeite(), 'utf8');
    writeFileSync(join('dist/doku/making-of', 'doku.css'), DOKU_CSS, 'utf8');
    writeFileSync(join('dist', 'sitemap.xml'), sitemap(), 'utf8');
    const befunde = pruefeVerweise('dist/doku', 'dist');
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
