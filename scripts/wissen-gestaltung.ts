/**
 * Erscheinungsbild der Wissensseiten (Nachtrag „Gestaltung“ im Entwurf 2026-12-29): Sternenhimmel,
 * Bühne mit Körper und laufenden Monden, Planetarium und Stylesheet. Alles ist SVG und CSS, ohne
 * JavaScript und ohne fremde Dateien; Bewegung ruht bei `prefers-reduced-motion`.
 *
 * Maße der Bühne: Der Planetenradius ist 100 Einheiten, der Ursprung seine Mitte. Die SVG-Ebenen
 * reichen von -400 bis 400, das Bild des Körpers liegt zwischen der hinteren und der vorderen.
 */
import { readFileSync } from 'node:fs';
import { DOKU_CSS, OHNE_NAV_CSS } from './doku-vorlage.ts';
import { BAHNLAGEN, ERDACHSE, KUGELN, KUGEL_ANTEIL } from './wissen-bilder-daten.ts';
import type { Bahnlage } from './wissen-bilder-daten.ts';

const GRAD = Math.PI / 180;
const zahl = (x: number): string => String(Math.round(x * 10) / 10);

// ---------------------------------------------------------------- Sternenhimmel

const HIMMEL_BREITE = 3600;
const HIMMEL_HOEHE = 1300;

/** Sternfarben nach Farbindex: am Nachthimmel als Licht, auf Papier als Tinte. */
const STERNFARBEN: Record<'dunkel' | 'hell', [grenze: number, farbe: string][]> = {
  dunkel: [[0.1, '#c4d4ff'], [0.6, '#f2f4ff'], [1.1, '#ffe9cc'], [9, '#ffcf9e']],
  hell: [[0.1, '#2b4274'], [0.6, '#3b3a45'], [1.1, '#6e4a12'], [9, '#8c3f16']],
};

/**
 * Sterne bis 5,2 mag aus dem Katalog der App als Kachel: Rektaszension waagerecht (nach links
 * steigend wie am Himmel), Deklination ±65° senkrecht. Sie schließt sich nach 24 h nahtlos.
 * Die helle Fassung zeichnet dieselben Sterne zurückhaltender, wie im gedruckten Atlas.
 */
export function himmelSvg(schema: 'dunkel' | 'hell' = 'dunkel'): string {
  const sterne = JSON.parse(readFileSync('src/data/stars/hyg.json', 'utf8')) as { ra: number; dec: number; mag: number; ci: number }[];
  const farben = STERNFARBEN[schema];
  const staerke = schema === 'hell' ? 0.6 : 1;
  const stufen: [grenze: number, breite: number, deckung: number][] = [[1, 4.2, 1], [2.2, 3.2, 1], [3.4, 2.4, 0.9], [4.4, 1.8, 0.75], [5.2, 1.3, 0.6]];
  const gruppen = new Map<string, string>();
  for (const s of sterne) {
    const stufe = stufen.find(([g]) => s.mag <= g);
    if (stufe === undefined || Math.abs(s.dec) > 65) continue;
    const farbe = (farben.find(([g]) => s.ci <= g) ?? farben.at(-1)!)[1];
    const schluessel = `stroke="${farbe}" stroke-width="${stufe[1]}" opacity="${Math.round(stufe[2] * staerke * 100) / 100}"`;
    const punkt = `M${Math.round((1 - s.ra / 360) * HIMMEL_BREITE)} ${Math.round(HIMMEL_HOEHE / 2 - s.dec * 10)}h0`;
    gruppen.set(schluessel, (gruppen.get(schluessel) ?? '') + punkt);
  }
  const pfade = [...gruppen].map(([stil, d]) => `<path ${stil} d="${d}"/>`).join('\n');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${HIMMEL_BREITE}" height="${HIMMEL_HOEHE}" viewBox="0 0 ${HIMMEL_BREITE} ${HIMMEL_HOEHE}" fill="none" stroke-linecap="round">\n${pfade}\n</svg>\n`;
}

// ---------------------------------------------------------------- Bahnen

/** Abstand der Kamera bei den Kugelbildern in Körperradien (wissen-bilder.ts). */
const KAMERA = 5;

type Punkt = readonly [number, number];

/** Geschlossener Pfad durch Punkte einer Kurve `p(t)`, t von 0 bis 2π, als kubische Bögen. */
function pfad(p: (t: number) => Punkt, bogen = 12): string {
  const dt = (2 * Math.PI) / bogen;
  const steigung = (t: number): Punkt => {
    const [a, b] = [p(t - 1e-3), p(t + 1e-3)];
    return [(b[0] - a[0]) / 2e-3, (b[1] - a[1]) / 2e-3];
  };
  let d = `M${p(0).map(zahl).join(' ')}`;
  for (let i = 0; i < bogen; i++) {
    const [t0, t1] = [i * dt, (i + 1) * dt];
    const [p0, p1, s0, s1] = [p(t0), p(t1), steigung(t0), steigung(t1)];
    const f = dt / 3;
    d += `C${[p0[0] + s0[0] * f, p0[1] + s0[1] * f, p1[0] - s1[0] * f, p1[1] - s1[1] * f, p1[0], p1[1]].map(zahl).join(' ')}`;
  }
  return `${d}Z`;
}

/**
 * Bahn eines Mondes im Bild seines Planeten, perspektivisch wie das Bild selbst, im gedrehten
 * System mit der nahen Hälfte unten. `radius` in Einheiten, `planet` = Radius des Planeten.
 */
function mondbahn(b: Bahnlage, radius: number, planet: number): string {
  const tiefe = Math.sqrt(1 - b.verhaeltnis ** 2);
  const naehe = Math.sqrt(1 - 1 / KAMERA ** 2);
  const sinn = b.vonOben ? -1 : 1;
  return pfad((t) => {
    // Von links aus: gegen den Uhrzeigersinn zuerst durch die nahe (untere) Hälfte.
    const [x, y] = [-Math.cos(t), -Math.sin(t) * sinn];
    const k = (radius * naehe * KAMERA) / (KAMERA - (radius / planet) * y * tiefe);
    return [x * k, y * k * b.verhaeltnis];
  });
}

/** Sekunden je Umlauf: Der schnellste Umlauf dauert `kuerzeste`, alle anderen im richtigen Verhältnis. */
const sekunden = (tage: number, schnellste: number, kuerzeste: number): string => `${zahl((tage / schnellste) * kuerzeste)}s`;

/** Startstelle eines Umlaufs, gleichmäßig verstreut (goldener Schnitt). */
const start = (i: number): number => (0.18 + i * 0.618) % 1;

/** Bahnlage eines Körpers aus `BAHNLAGEN`; fehlt sie, bricht der Bau mit einem Hinweis ab. */
export function bahnlage(id: string): Bahnlage {
  const b = BAHNLAGEN[id];
  if (b === undefined) {
    throw new Error(`Bahnlage für „${id}“ fehlt: BAHNLAGEN in scripts/wissen-bilder-daten.ts ergänzen (node scripts/wissen-bilder.ts --lage druckt sie).`);
  }
  return b;
}

function laeufer(d: string, dauer: string, stelle: number, inhalt: string): string {
  return `<g class="laeufer" style="offset-path:path('${d}');animation-duration:${dauer};animation-delay:calc(${dauer} * ${zahl(-stelle * 100)} / 100)">${inhalt}</g>`;
}

// ---------------------------------------------------------------- Bühne

export interface Mond { id: string; radiusKm: number }

/** Radius der Scheibe in Einheiten; Ringe brauchen Platz. */
export const SCHEIBE: Record<string, number> = { saturn: 68, uranus: 80, sun: 84 };

const EBENE = 'viewBox="-400 -400 800 800" aria-hidden="true" focusable="false"';

/** Anteil der Scheibe an der Bildbreite eines Körpers. */
export const bildAnteil = (koerper: string): number => KUGELN[koerper]?.anteil ?? KUGEL_ANTEIL;

/** Bahnlinien einer Ebene und, getrennt davon, die Körper darauf. */
interface Ebene { bahnen: string; monde: string }

/**
 * Laufende Körper liegen in einem eigenen Feld über die ganze Bühne: So blendet das Stylesheet
 * sie vor der Textspalte aus, während die Bahnlinien stehen bleiben.
 */
const laeuferfeld = (inhalt: string): string => `<div class="laeuferfeld">\n<svg class="ebene" ${EBENE}>\n${inhalt}\n</svg>\n</div>\n`;

/** Hintere und vordere Ebene mit den Mondbahnen eines Körpers. */
function mondEbenen(koerper: string, monde: readonly Mond[]): [hinten: Ebene, vorn: Ebene] {
  const planet = SCHEIBE[koerper] ?? 100;
  const innen = koerper === 'saturn' ? 2.55 : koerper === 'uranus' ? 2.15 : 1.42;
  const schritt = koerper === 'sun' ? 0.38 : 0.27;
  const lagen = monde.map((m) => bahnlage(m.id));
  const schnellste = Math.min(...lagen.map((l) => l.tage));
  const kuerzeste = monde.length === 1 ? 40 : 11;
  const groesste = Math.max(...monde.map((m) => m.radiusKm));
  const bau = (schnitt: 'fern' | 'nah', ausschnitt: string): Ebene => {
    const teile = monde.map((m, i) => {
      const b = lagen[i]!;
      const d = mondbahn(b, planet * (innen + i * schritt), planet);
      const r = zahl(Math.max(1.3, 3.2 * Math.sqrt(m.radiusKm / groesste)));
      const gedreht = (inhalt: string): string =>
        `<g transform="rotate(${zahl(b.polGrad + (b.vonOben ? 0 : 180))})"><g clip-path="url(#${schnitt})">\n${inhalt}\n</g></g>`;
      return {
        bahn: gedreht(`<path class="bahn" d="${d}"/>`),
        mond: gedreht(laeufer(d, sekunden(b.tage, schnellste, kuerzeste), start(i), `<circle class="mond" r="${r}"/>`)),
      };
    });
    return {
      bahnen: `<defs><clipPath id="${schnitt}"><path d="${ausschnitt}"/></clipPath></defs>\n${teile.map((t) => t.bahn).join('\n')}`,
      monde: teile.map((t) => t.mond).join('\n'),
    };
  };
  return [bau('fern', 'M-900-900H900V0H-900Z'), bau('nah', 'M-900 0H900V900H-900Z')];
}

const BEGLEITER_ORT: Punkt = [-138, -88];

/** Bahn um den Begleiter links oben, die durch den Körper im Ursprung läuft. */
function begleiterBahn(): string {
  const [cx, cy] = BEGLEITER_ORT;
  const drehung = 27;
  const q = 0.3;
  const [c, s] = [Math.cos(drehung * GRAD), Math.sin(drehung * GRAD)];
  const [x, y] = [-cx * c - cy * s, cx * s - cy * c];
  const a = Math.hypot(x, y / q);
  const ellipse = (f: number): string => `<ellipse class="bahn" rx="${zahl(a * f)}" ry="${zahl(a * q * f)}"/>`;
  return `<g transform="translate(${cx} ${cy}) rotate(${drehung})">${ellipse(1)}${ellipse(0.62)}${ellipse(1.42)}</g>`;
}

function kugelBild(koerper: string, x: number, y: number, r: number, bilder: string, breite: 160 | 480): string {
  const b = (2 * r) / bildAnteil(koerper);
  return `<image href="${bilder}kugel-${koerper}-${breite}.webp" x="${zahl(x - b / 2)}" y="${zahl(y - b / 2)}" width="${zahl(b)}" height="${zahl(b)}"/>`;
}

export interface BuehnenBild {
  koerper: string;
  alt: string;
  /** Pfad zum Bilderordner, relativ zur Seite. */
  bilder: string;
  monde: readonly Mond[];
  begleiter?: { koerper: string; radius: number };
  achse?: boolean;
}

/** Großer Körper mit Bahnen dahinter und davor. */
export function koerperBuehne(d: BuehnenBild): string {
  const ebenen = d.monde.length === 0 ? undefined : mondEbenen(d.koerper, d.monde);
  const [hinten, vorn] = [ebenen?.[0].bahnen ?? '', ebenen?.[1].bahnen ?? ''];
  const feld = (i: 0 | 1): string => (ebenen === undefined ? '' : laeuferfeld(ebenen[i].monde));
  const scheibe = SCHEIBE[d.koerper] ?? 100;
  const breite = (2 * scheibe) / bildAnteil(d.koerper);
  const begleiter = d.begleiter === undefined ? '' : `${begleiterBahn()}\n${kugelBild(d.begleiter.koerper, ...BEGLEITER_ORT, d.begleiter.radius, d.bilder, 480)}\n`;
  const achse = d.achse !== true ? '' : `<g class="achse" transform="rotate(${ERDACHSE.polGrad})"><path d="M0-142V-101M0 101V142"/></g>\n`;
  const aequator = d.achse !== true ? '' : `<g class="achse" transform="rotate(${ERDACHSE.polGrad})"><path class="aequator" d="M-100 0A100 ${zahl(100 * ERDACHSE.verhaeltnis)} 0 0 0 100 0"/></g>\n`;
  const quelle = (b: number): string => `${d.bilder}kugel-${d.koerper}-${b}.webp`;
  return `<div class="system${d.begleiter === undefined ? '' : ' mit-begleiter'}" style="--b:${zahl(breite)}">
<svg class="ebene" ${EBENE}>
${begleiter}${hinten}${achse}</svg>
${feld(0)}<img class="kugel" src="${quelle(1080)}" srcset="${quelle(480)} 480w, ${quelle(1080)} 1080w" sizes="(min-width: 900px) ${Math.round(breite * 0.22)}vw, ${Math.round(breite * 0.37)}vw" width="1080" height="1080" alt="${d.alt}" fetchpriority="high">
<svg class="ebene" ${EBENE}>
${vorn}${aequator}</svg>
${feld(1)}</div>`;
}

/** Mehrere Körper nebeneinander, Größen im richtigen Verhältnis. */
export function gruppenBuehne(koerper: readonly { id: string; radiusKm: number; name: string }[], alt: string, bilder: string): string {
  const orte: Punkt[] = [[14, -52], [-96, 62], [96, 88], [-112, -88], [-4, 142]];
  const groesster = Math.max(...koerper.map((k) => k.radiusKm));
  const kugeln = koerper.map((k, i) => {
    const [x, y] = orte[i]!;
    const r = 74 * (k.radiusKm / groesster);
    return `${kugelBild(k.id, x, y, r, bilder, 480)}\n<text x="${x}" y="${zahl(y + r + 13)}">${k.name}</text>`;
  });
  return `<div class="system gruppe">
<svg class="ebene" viewBox="-400 -400 800 800" role="img" aria-label="${alt}">
<g transform="rotate(-24)"><ellipse class="bahn" rx="330" ry="120"/><ellipse class="bahn" rx="230" ry="84"/><ellipse class="bahn" rx="450" ry="164"/></g>
${kugeln.join('\n')}
</svg>
</div>`;
}

/** Ansicht aus der Simulation, die links und unten in den Himmel ausläuft. */
export function ansichtBuehne(ansicht: string, alt: string, bilder: string): string {
  const quelle = (b: number): string => `${bilder}ansicht-${ansicht}-${b}.webp`;
  return `<div class="ansicht ansicht-${ansicht}"><img src="${quelle(1280)}" srcset="${quelle(640)} 640w, ${quelle(1280)} 1280w" sizes="(min-width: 900px) 72vw, 130vw" width="1280" height="720" alt="${alt}" fetchpriority="high"></div>`;
}

/** Sekunden, die ein Erdjahr im Planetarium dauert; steht auch im Hinweis darunter. */
export const ERDJAHR_SEKUNDEN = 24;

/** Beginn der acht Umläufe (0 = links, 0,25 = vorn, 0,5 = rechts); die trägen äußeren Planeten starten neben dem Text. */
const STARTSTELLEN = [0.8, 0.42, 0.12, 0.7, 0.34, 0.6, 0.47, 0.4];

/** Laufendes Schaubild der acht Planeten; Bahnen in gleichen Schritten, Umlaufzeiten im richtigen Verhältnis. */
export function planetarium(planeten: readonly { id: string; radiusKm: number }[], alt: string, bilder: string): string {
  const bahnen = planeten.map((p, i) => {
    // Zwischen Mars und Jupiter bleibt Platz für den Asteroidengürtel.
    const a = 58 + i * 34 + (i > 3 ? 30 : 0);
    const d = pfad((t) => [-Math.cos(t) * a, Math.sin(t) * a * 0.4]);
    const r = 3.5 + 2.6 * Math.log2(p.radiusKm / 2400);
    const dauer = `${zahl((bahnlage(p.id).tage / 365.25) * ERDJAHR_SEKUNDEN)}s`;
    const stil = p.id === 'earth' ? 'bahn erdbahn' : 'bahn';
    return {
      bahn: `<path class="${stil}" d="${d}" pathLength="1" style="--i:${i}"/>`,
      planet: laeufer(d, dauer, STARTSTELLEN[i]!, `<g transform="rotate(16)">${kugelBild(p.id, 0, 0, r, bilder, 160)}</g>`),
    };
  });
  return `<div class="system planetarium">
<svg class="ebene" viewBox="-400 -400 800 800" role="img" aria-label="${alt}">
<g transform="rotate(-16)">
<ellipse class="guertel" rx="184" ry="73.6"/><ellipse class="guertel" rx="191" ry="76.4"/><ellipse class="guertel" rx="198" ry="79.2"/>
${kugelBild('sun', 0, 0, 19, bilder, 160)}
${bahnen.map((b) => b.bahn).join('\n')}
</g>
</svg>
${laeuferfeld(`<g transform="rotate(-16)">\n${bahnen.map((b) => b.planet).join('\n')}\n</g>`)}</div>`;
}

// ---------------------------------------------------------------- Farben und Stylesheet

/** Helle Fassung (gedruckter Sternatlas): `bg` ist das Papier; Kontraste in wissen-gestaltung.test.ts. */
export const BLATT_HELL = { bg: '#f3efe6', text: '#1c2230', textGedaempft: '#565f70', akzent: '#7a4a00', akzentStark: '#a86400', rand: 'rgb(60 50 30 / .2)' };
/** Das etwas hellere Leseblatt auf dem Papier. */
export const BLATT_FLAECHE = '#fffdf8';
export const NACHT = { bg: '#05070d', text: '#e9edf6', textGedaempft: '#a3aec4', akzent: '#ffc36b', akzentStark: '#ffd591', rand: 'rgb(150 175 225 / .18)' };

const variablen = (p: typeof NACHT, schema: 'dark' | 'light'): string =>
  `--bg: ${p.bg}; --text: ${p.text}; --text-gedaempft: ${p.textGedaempft}; --akzent: ${p.akzent}; --akzent-stark: ${p.akzentStark}; --rand: ${p.rand}; --blatt: ${schema === 'dark' ? 'rgb(9 13 23 / .92)' : BLATT_FLAECHE}; color-scheme: ${schema};`;

/**
 * Farben der Flächen und Zeichnungen. Die `-rgb`-Werte sind Farbanteile für `rgb(var(--…) / a)`:
 * Grund (Kopfzeile, Schleier, Fußzeile), Fläche (Leiste, Karten) und Gold.
 */
const FLAECHEN_NACHT = `--grund: ${NACHT.bg}; --grund-rgb: 5 7 13; --flaeche-rgb: 11 16 28; --gold-rgb: 255 195 107; --karte-hover: rgb(18 25 42 / .9); --knopf-schrift: ${NACHT.bg}; --hauch: 24%; --schatten-blatt: 0 30px 80px rgb(0 0 0 / .5); --bahn: rgb(200 214 245 / .34); --mond: #f4f1ea; --guertel: rgb(200 190 170 / .5); --rollbalken: rgb(150 175 225 / .3);`;
const FLAECHEN_PAPIER = `--grund: ${BLATT_HELL.bg}; --grund-rgb: 243 239 230; --flaeche-rgb: 255 253 248; --gold-rgb: 122 74 0; --karte-hover: #fff; --knopf-schrift: ${BLATT_FLAECHE}; --hauch: 13%; --schatten-blatt: 0 18px 50px rgb(80 60 25 / .14), 0 2px 8px rgb(80 60 25 / .08); --bahn: rgb(62 52 34 / .42); --mond: #4a3f30; --guertel: rgb(92 72 40 / .6); --rollbalken: rgb(92 72 40 / .35);`;

/** Ringe sind halbdurchsichtig: Ein Schatten ohne Versatz unterlegt sie auf Papier braun, die Kugel bleibt. */
const RING = 'drop-shadow(0 0 0 #6b4c1e) drop-shadow(0 0 0 #6b4c1e)';
const RINGBILDER = ['saturn', 'uranus'].flatMap((k) => [`[src*="kugel-${k}-"]`, `[href*="kugel-${k}-"]`]);
const SCHWEBEN = 'drop-shadow(0 calc(var(--r) * .07) calc(var(--r) * .14) color-mix(in srgb, var(--ton) 30%, rgb(70 52 20 / .34)))';

/** Regeln der hellen Fassung; die leere Auswahl meint das Wurzelelement. */
type Regel = readonly [auswahl: string, angaben: string];

/**
 * Setzt die hellen Regeln in beide Zweige der Umschaltung ein: Systemvorgabe ohne eigene Wahl und
 * eigene Wahl „hell“. Sie gelten nur am Bildschirm, der Druck bleibt unberührt.
 */
function nurHell(regeln: readonly Regel[], breite?: string): string {
  const schirm = breite === undefined ? 'screen' : `screen and ${breite}`;
  const zweig = (wurzel: string): string =>
    regeln.map(([auswahl, angaben]) => `${auswahl === '' ? wurzel : auswahl.split(', ').map((a) => `${wurzel} ${a}`).join(', ')} { ${angaben} }`).join('\n');
  return `@media ${schirm} and (prefers-color-scheme: light) {\n${zweig(':root:not([data-theme="dark"])')}\n}\n@media ${schirm} {\n${zweig(':root[data-theme="light"]')}\n}`;
}

const HELL: readonly Regel[] = [
  ['', FLAECHEN_PAPIER],
  ['body.wissen', variablen(BLATT_HELL, 'light')],
  ['.himmel::before', 'background-image: url("himmel-hell.svg");'],
  ['.system .kugel', `filter: ${SCHWEBEN};`],
  [['saturn', 'uranus'].map((k) => `.system .kugel[src*="kugel-${k}-"]`).join(', '), `filter: ${RING} ${SCHWEBEN};`],
  [RINGBILDER.filter((r) => r.startsWith('[href')).map((r) => `.system image${r}`).join(', '), `filter: ${RING};`],
  [RINGBILDER.filter((r) => r.startsWith('[src')).map((r) => `:is(.leiste, .karte) img${r}`).join(', '), `filter: ${RING};`],
  ['.karte, .szene a', 'box-shadow: 0 8px 24px rgb(80 60 25 / .14);'],
  // Bilder mit schwarzem Grund stehen als gerahmte Tafel im Papier.
  ['.buehne:has(.ansicht) .buehne-bild::after', 'display: none;'],
  ['.ansicht img', 'box-sizing: border-box; -webkit-mask: none; mask: none; border: 1px solid var(--rand); border-radius: 14px; background: #000; box-shadow: 0 18px 44px rgb(80 60 25 / .24);'],
];
/** Bühne mit einem großen Körper (nicht Gruppe oder Planetarium). */
const EINZELKOERPER = '.system:not(.gruppe, .planetarium)';
/** Tafel rechts der Textspalte. */
const HELL_BREIT: readonly Regel[] = [
  ['.ansicht', 'inset: 50% auto auto calc(var(--textkante) + 1.5rem); translate: 0 -50%; width: min(52rem, 100% - var(--textkante) - 3rem);'],
];
/** Tafel zwischen Brotkrumen und Titel. */
const HELL_SCHMAL: readonly Regel[] = [
  ['.ansicht', 'inset: 3.9rem 1rem auto; width: auto; height: calc(var(--r) * 1.74 - 1.6rem);'],
  ['.buehne:has(.ansicht) .buehne-text h1', 'margin-top: calc(var(--r) * 1.74 + 1rem);'],
  // Dunkle Schrift braucht ruhigen Grund: Der Titel beginnt unter dem Körper, der Schleier erst dort.
  [`.buehne:has(${EINZELKOERPER}) .buehne-text h1`, 'margin-top: calc(var(--r) * 2 + .5rem + var(--ab));'],
  [`.buehne:has(${EINZELKOERPER}) .buehne-bild::after`, 'background: linear-gradient(transparent calc(var(--r) * 2 + 2.6rem + var(--ab)), rgb(var(--grund-rgb) / .78) calc(var(--r) * 2 + 4.5rem + var(--ab)));'],
  // Der Ring des Uranus steht fast senkrecht und reicht weiter hinab.
  ['.buehne:has(.kugel[src*="kugel-uranus-"]) .buehne-text h1', 'margin-top: calc(var(--r) * 2.8);'],
  ['.brotkrumen', 'background: var(--grund);'],
];

export const WISSEN_CSS = `${DOKU_CSS}
${OHNE_NAV_CSS}
/* Farben, Glas und Marke wie in der App (src/index.css). Die ganze Seite folgt dem Farbschema:
   dunkel als Sternenhimmel, hell als gedruckter Sternatlas (Regeln am Ende). Nur die Fotos aus
   der Simulation bleiben in beiden Fassungen dunkel. */
:root { ${FLAECHEN_NACHT} }
html:has(body.wissen) { background: var(--grund); }
body.wissen {
  ${variablen(NACHT, 'dark')}
  --zier: "Palatino Linotype", Palatino, "Book Antiqua", "Iowan Old Style", "URW Palladio L", "Noto Serif", Georgia, serif;
  --r: min(21vw, 37vh);
  /* Rechte Kante der Textspalte am großen Bildschirm (.buehne-text). */
  --textkante: calc(max(0px, 50% - 39rem) + clamp(1rem, 4vw, 3rem) + 35rem);
  background: none;
  overflow-x: clip;
  line-height: 1.7;
}
/* Himmel: Kachel mit den Sternen der App, zieht in einer halben Stunde einmal durch. */
.himmel { position: fixed; z-index: -1; inset: 0; overflow: hidden; background: var(--grund); }
.himmel::before {
  content: "";
  position: absolute;
  inset: 0 -${HIMMEL_BREITE}px 0 0;
  background: url("himmel.svg") 0 50% / ${HIMMEL_BREITE}px ${HIMMEL_HOEHE}px repeat-x;
  animation: himmelsdrehung 1800s linear infinite;
}
.himmel::after {
  content: "";
  position: absolute;
  inset: 0;
  background:
    radial-gradient(60vmax 44vmax at 82% 24%, color-mix(in srgb, var(--ton, #44618f) var(--hauch), transparent), transparent 70%),
    radial-gradient(46vmax 36vmax at 4% 100%, rgb(var(--gold-rgb) / .07), transparent 70%);
}
@keyframes himmelsdrehung { to { transform: translateX(-${HIMMEL_BREITE}px); } }

body.wissen .kopf {
  align-items: center;
  background: rgb(var(--grund-rgb) / .72);
  backdrop-filter: blur(16px) saturate(1.25);
}
body.wissen .kopf-links { align-items: center; gap: 1rem; }
body.wissen .orrery-link { padding: .25rem .35rem; font-weight: 300; font-size: 1.15rem; letter-spacing: 0.2em; text-transform: uppercase; }
/* Die Kopfzeile beschneidet ihre linke Hälfte: Der Fokusrahmen liegt innen. */
body.wissen .orrery-link:focus-visible { outline-offset: -2px; }
body.wissen .kopf-titel { font-size: 0.9rem; }
body.wissen .kopf-titel a { color: inherit; text-decoration: none; }
body.wissen .kopf-titel a:hover { color: var(--akzent); }
body.wissen main.inhalt { max-width: none; padding: 0; }
body.wissen :is(h1, h2) { font-family: var(--zier); font-weight: 400; text-wrap: balance; }

/* Bühne */
.buehne { position: relative; overflow: clip; }
.buehne-bild { position: absolute; inset: 0; }
.buehne-bild::after {
  content: "";
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, rgb(var(--grund-rgb) / .8) 0, rgb(var(--grund-rgb) / .62) 34%, transparent 58%);
}
/* Die Bühne ist ein Größencontainer: cqw und cqh in --r, --x, --y meinen sie, nicht das Fenster. */
.system {
  --x: calc(100% - var(--r) * .98);
  --y: min(50%, 26rem);
  container-type: size;
  position: sticky;
  top: calc(60px + var(--vl-oben, 0px));
  height: calc(100vh - 60px - var(--vl-oben, 0px));
  max-height: 100%;
  animation: auftritt 1.6s cubic-bezier(.16, .8, .3, 1) both;
}
.system .ebene, .system .kugel { position: absolute; left: var(--x); top: var(--y); translate: -50% -50%; }
.system .ebene { width: calc(var(--r) * 8); height: calc(var(--r) * 8); overflow: visible; max-width: none; }
.laeuferfeld { position: absolute; inset: 0; }
.system .kugel {
  width: calc(var(--r) * var(--b) / 100);
  max-width: none;
  filter: drop-shadow(0 0 calc(var(--r) * .28) color-mix(in srgb, var(--ton) 34%, transparent));
}
.bahn { fill: none; stroke: var(--bahn); stroke-width: 1; vector-effect: non-scaling-stroke; }
.mond { fill: var(--mond); }
.achse path { fill: none; stroke: var(--akzent); stroke-width: 1.5; stroke-linecap: round; vector-effect: non-scaling-stroke; }
.achse .aequator { opacity: .7; stroke-dasharray: 3 5; }
.laeufer { offset-rotate: 0deg; offset-anchor: 0 0; animation: umlauf linear infinite; }
.gruppe text { fill: var(--text-gedaempft); font: 9px system-ui, sans-serif; letter-spacing: .06em; text-anchor: middle; }
.guertel { fill: none; stroke: var(--guertel); stroke-width: 1.2; stroke-linecap: round; stroke-dasharray: .1 5; }
.guertel:nth-of-type(2) { stroke-dasharray: .1 7; stroke-width: 1.8; }
.erdbahn { stroke: rgb(var(--gold-rgb) / .75); }
.planetarium .bahn { vector-effect: none; stroke-width: .5; stroke-dasharray: 1; animation: zeichnen 1.8s ease-out calc(var(--i) * .11s) backwards; }
@keyframes umlauf { from { offset-distance: 0%; } to { offset-distance: 100%; } }
@keyframes zeichnen { from { stroke-dashoffset: 1; } }
@keyframes auftritt { from { opacity: 0; transform: translateX(7%) scale(.95); } }
@keyframes aufsteigen { from { opacity: 0; transform: translateY(1.2rem); } }

.ansicht { position: absolute; inset: 0 0 0 auto; width: 74%; max-height: 60rem; animation: auftritt 1.6s cubic-bezier(.16, .8, .3, 1) both; }
.ansicht img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  -webkit-mask: linear-gradient(90deg, transparent, #000 42%), linear-gradient(0deg, transparent, #000 34%);
  -webkit-mask-composite: source-in;
  mask: linear-gradient(90deg, transparent, #000 42%), linear-gradient(0deg, transparent, #000 34%);
  mask-composite: intersect;
}

.buehne-text {
  position: relative;
  z-index: 1;
  box-sizing: border-box;
  width: min(100%, 78rem);
  min-height: min(calc(100vh - 60px - var(--leiste, 7.5rem) - var(--vl-oben, 0px)), 50rem);
  margin: 0 auto;
  padding: clamp(1.5rem, 6vh, 4rem) clamp(1rem, 4vw, 3rem) 3.5rem;
}
.buehne-text > * { max-width: 35rem; }
.buehne-text > :is(.brotkrumen, h1, .ansehen, .teil-kopf, p) { animation: aufsteigen .9s cubic-bezier(.16, .8, .3, 1) both; }
.buehne-text > h1 { animation-delay: .1s; }
.buehne-text > .ansehen { animation-delay: .22s; }
.buehne-text > .ansehen ~ * { animation-delay: .34s; }
.buehne-text h1 { max-width: 33rem; margin: 1.2rem 0 1.6rem; font-size: clamp(2.1rem, 1.3rem + 2.6vw, 3.5rem); line-height: 1.1; letter-spacing: -0.01em; }
.buehne-text p, .buehne-text li { font-size: 1.125rem; }
.buehne-text p { text-shadow: 0 0 12px var(--grund), 0 0 3px var(--grund); }
.brotkrumen { width: fit-content; margin-left: -.7rem; padding: .2rem .7rem; border-radius: 99px; background: rgb(var(--grund-rgb) / .8); color: var(--text-gedaempft); font-size: 0.8rem; letter-spacing: 0.08em; }
.brotkrumen a { color: inherit; text-decoration: none; }
.brotkrumen a:hover { color: var(--akzent); text-decoration: underline; }
.brotkrumen [aria-current] { color: var(--akzent); }

.teil-kopf > h2 { display: flex; flex: 1 1 auto; align-items: center; gap: 1rem; margin: 0; font-size: 1.5rem; line-height: 1.25; }
.teil-kopf { display: flex; flex-wrap: wrap; align-items: center; gap: .4rem 1rem; margin: 1.25rem 0 1rem; }
.buehne-text .teil-kopf { margin: 2.6rem 0 1rem; }
.teil-kopf > h2::after { content: ""; flex: 1; height: 1px; background: linear-gradient(90deg, var(--akzent), transparent); opacity: .6; }

.ansehen { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem 1.1rem; }
.ansehen-knopf {
  display: inline-flex;
  align-items: center;
  gap: .7rem;
  min-height: 48px;
  padding: 0.4rem 1.4rem 0.4rem 1.1rem;
  background: var(--akzent);
  color: var(--knopf-schrift);
  border-radius: 999px;
  font-weight: 650;
  text-decoration: none;
  box-shadow: 0 0 0 0 rgb(var(--gold-rgb) / .5), 0 6px 30px rgb(var(--gold-rgb) / .22);
  transition: box-shadow .35s, background .2s;
}
/* Kleiner Planet auf seiner Bahn als Zeichen der Simulation. */
.ansehen-knopf::before {
  content: "";
  width: 20px;
  height: 20px;
  border: 1.5px solid currentColor;
  border-radius: 50%;
  background: radial-gradient(circle at 50% 50%, currentColor 3.4px, transparent 4px), radial-gradient(circle at 85% 15%, currentColor 2.6px, transparent 3.2px);
  transition: rotate .9s cubic-bezier(.3, .7, .2, 1);
}
.ansehen-knopf:hover { background: var(--akzent-stark); box-shadow: 0 0 0 6px rgb(var(--gold-rgb) / .16), 0 6px 40px rgb(var(--gold-rgb) / .4); }
.ansehen-knopf:hover::before { rotate: 360deg; }
.ansehen-text { color: var(--text-gedaempft); font-size: 0.9rem; }
.bildnotiz { position: absolute; z-index: 1; right: 1rem; bottom: .6rem; max-width: 30rem; padding: .2rem .6rem; border-radius: 8px; background: rgb(var(--grund-rgb) / .8); color: var(--text-gedaempft); font-size: 0.75rem; line-height: 1.45; text-align: right; }

/* Vorlesen ab der Überschrift (scripts/doku-vorlesen.ts setzt den Knopf ein); zurückhaltender als „In Orrery ansehen“. */
.anhoeren {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: .5rem;
  min-height: 44px;
  padding: 0 1rem;
  background: var(--grund);
  color: var(--text-gedaempft);
  border: 1px solid var(--rand);
  border-radius: 999px;
  font: inherit;
  font-size: .875rem;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
}
.anhoeren svg { width: 1.05em; height: 1.05em; }
.anhoeren:hover { color: var(--akzent); border-color: var(--akzent); }
/* Knopf und „wird vorgelesen“ liegen übereinander: Der Platz bleibt beim Wechsel gleich groß. */
.anhoeren-platz { display: inline-grid; flex: none; justify-items: stretch; }
.anhoeren-platz[hidden] { display: none; }
.anhoeren-platz > * { grid-area: 1 / 1; }
.anhoeren-platz > .anhoeren { justify-content: center; }
.liest { display: inline-flex; align-items: center; justify-content: center; gap: .5rem; min-height: 44px; padding: 0 1rem; background: var(--grund); border-radius: 999px; color: var(--akzent); font-size: .875rem; }
.anhoeren-platz.laeuft > .anhoeren, .anhoeren-platz:not(.laeuft) > .liest { visibility: hidden; }

/* Leiste der Nachbarn, wie die Zeitleiste der App fest am unteren Rand; in sehr flachen Fenstern unter der Bühne */
.leiste {
  position: relative;
  z-index: 2;
  overflow-x: auto;
  background: rgb(var(--flaeche-rgb) / .8);
  border-block: 1px solid var(--rand);
  scrollbar-width: thin;
  scrollbar-color: var(--rollbalken) transparent;
}
.leiste ul { display: flex; gap: .2rem; width: max-content; min-width: min(100%, 78rem); margin: 0 auto; padding: .55rem clamp(.5rem, 3vw, 2.5rem); list-style: none; justify-content: center; }
.leiste li { position: relative; flex: 1 1 5rem; max-width: 11rem; margin: 0; scroll-initial-target: nearest; }
.leiste li:not(:has([aria-current])) { scroll-initial-target: none; }
/* Die Bahn, auf der die Nachbarn sitzen */
.leiste li::before { content: ""; position: absolute; left: -.2rem; right: 0; top: 2.35rem; height: 1px; background: var(--rand); }
.leiste a {
  position: relative;
  display: grid;
  justify-items: center;
  gap: .3rem;
  min-width: 5rem;
  padding: .35rem .5rem;
  color: var(--text-gedaempft);
  font-size: .8rem;
  line-height: 1.3;
  text-decoration: none;
  border-radius: 10px;
}
.leiste img { width: 52px; height: 52px; margin-bottom: 6px; object-fit: contain; transition: scale .35s cubic-bezier(.2, .9, .3, 1.4); }
.leiste a:hover { color: var(--text); }
.leiste a:hover img { scale: 1.16; }
.leiste a[aria-current] { color: var(--akzent); }
.leiste a[aria-current] img { border-radius: 50%; box-shadow: 0 0 0 3px var(--grund), 0 0 0 4.5px var(--akzent), 0 0 22px rgb(var(--gold-rgb) / .4); }
.leiste.worte li { flex: none; max-width: none; }
.leiste.worte ul { justify-content: space-between; }
.leiste.worte li::before { display: none; }
.leiste.worte a { min-width: 0; min-height: 44px; align-content: center; padding: 0 .8rem; }
.leiste.worte a[aria-current] { box-shadow: inset 0 -2px var(--akzent); border-radius: 0; }
@media (min-height: 501px) {
  html:has(.leiste) { --leiste: 5.4rem; scroll-padding-bottom: calc(var(--leiste) + var(--vl-unten, 0px)); }
  html:has(.leiste.worte) { --leiste: 3.6rem; }
  body.wissen:has(.leiste) { padding-bottom: calc(var(--leiste) + var(--vl-unten, 0px) + env(safe-area-inset-bottom, 0px)); }
  .leiste {
    position: fixed;
    z-index: 18;
    inset: auto 0 0;
    box-sizing: border-box;
    height: calc(var(--leiste) + env(safe-area-inset-bottom, 0px));
    background: rgb(var(--flaeche-rgb) / .97);
    border-bottom: 0;
    overflow-y: hidden;
    backdrop-filter: blur(16px) saturate(1.25);
  }
  .leiste ul { padding-block: .3rem; }
  /* Der Abstand gewöhnlicher Listenpunkte gölte sonst auch hier. */
  body.wissen .leiste li { margin-block: 0; }
  .leiste li::before { top: calc(.2rem + 22px); }
  .leiste a { gap: .15rem; padding-block: .2rem; }
  .leiste img { width: 44px; height: 44px; margin-bottom: 5px; }
  .leiste a:hover img { scale: 1.1; }
}

/* Leseblatt */
.blatt {
  position: relative;
  z-index: 1;
  box-sizing: border-box;
  width: min(100% - 1.5rem, 62rem);
  margin: clamp(2rem, 7vh, 5rem) auto 0;
  padding: clamp(1.4rem, 5vw, 4rem) clamp(1.1rem, 7vw, 7rem) clamp(1.8rem, 5vw, 3.5rem);
  background: var(--blatt);
  color: var(--text);
  border: 1px solid var(--rand);
  border-radius: 14px;
  box-shadow: var(--schatten-blatt);
}
.blatt > :is(p, ul, ol) { font-size: 1.0625rem; }
.blatt > .teil-kopf:first-child { margin-top: 0; }
.blatt > .teil-kopf:first-child > h2 { font-size: clamp(1.6rem, 1.2rem + 1.4vw, 2.2rem); }
.blatt > .teil-kopf:first-child + p::first-letter {
  float: left;
  padding: .09em .1em 0 0;
  color: var(--akzent);
  font: 400 3.5em/.78 var(--zier);
}
main.inhalt li { margin: 0.35rem 0; }
.szene { margin: 2rem calc(clamp(1.1rem, 7vw, 7rem) * -.55); }
.szene a { display: block; position: relative; overflow: hidden; border-radius: 10px; background: #000; color: #e9edf6; text-decoration: none; outline-offset: 3px; }
.szene img { display: block; width: 100%; transition: scale 1.4s cubic-bezier(.2, .7, .2, 1); }
.szene a:hover img { scale: 1.045; }
.szene .unterschrift { display: block; position: absolute; inset: auto 0 0; padding: 3rem 1.1rem .8rem; background: linear-gradient(transparent, rgb(0 0 0 / .82)); font-size: .9rem; line-height: 1.4; }
.szene .unterschrift b { color: ${NACHT.akzent}; font-weight: 600; }
.hinweis, .quellen { color: var(--text-gedaempft); }
.blatt > p.hinweis, .quellen { font-size: 0.875rem; }
.quellen { margin-top: 2.5rem; padding-top: .4rem; border-top: 1px solid var(--rand); }
.quellen h2 { font-size: 1.1rem; }
.quellen ul { padding-left: 1.2rem; }

/* Bildkarten */
.karten { box-sizing: border-box; width: min(100%, 78rem); margin: 0 auto; padding: 2.5rem clamp(1rem, 4vw, 3rem) 0; }
.karten:last-child { padding-bottom: 5rem; }
.karten h2 { margin: 0 0 1.2rem; font-size: clamp(1.5rem, 1.2rem + 1.2vw, 2.1rem); }
.karten ul { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 16.5rem), 1fr)); gap: 1rem; margin: 0; padding: 0; list-style: none; }
.karten li { margin: 0; }
.karte {
  position: relative;
  display: flex;
  align-items: center;
  gap: 1rem;
  box-sizing: border-box;
  height: 100%;
  min-height: 7.5rem;
  padding: 1rem 1.1rem;
  overflow: hidden;
  background: rgb(var(--flaeche-rgb) / .78);
  border: 1px solid var(--rand);
  border-radius: 14px;
  color: var(--text);
  line-height: 1.4;
  text-decoration: none;
  transition: border-color .3s, background .3s, transform .3s;
}
.karte:hover { border-color: rgb(var(--gold-rgb) / .6); background: var(--karte-hover); transform: translateY(-3px); }
.karte b { display: block; color: var(--akzent); font: 400 1.25rem/1.25 var(--zier); }
.karte .frage { display: block; margin-top: .2rem; color: var(--text-gedaempft); font-size: .9rem; }
.karte .rund { flex: none; width: 92px; height: 92px; object-fit: contain; transition: scale .6s cubic-bezier(.2, .8, .2, 1), rotate 1.2s; }
.karte:hover .rund { scale: 1.12; rotate: 8deg; }
/* Karten mit Foto bleiben Nacht: helle Schrift auf dunklem Verlauf. */
.karte.weit { align-items: flex-end; min-height: 13rem; --text: ${NACHT.text}; --akzent: ${NACHT.akzent}; color: var(--text); }
.karte.weit .breit { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; transition: scale 1.2s cubic-bezier(.2, .7, .2, 1); }
.karte.weit::after { content: ""; position: absolute; inset: 0; background: linear-gradient(rgb(5 7 13 / .05) 20%, rgb(5 7 13 / .92) 84%); }
.karte.weit > span { position: relative; z-index: 1; }
.karte.weit .frage { color: #d5dbe8; }
.karte.weit:hover .breit { scale: 1.06; }
@media (min-width: 900px) {
  .karten ul[style] { grid-template-columns: repeat(var(--n), 1fr); }
  .hoch .karte { flex-direction: column; justify-content: flex-start; padding: 1.6rem 1rem 1.3rem; text-align: center; text-wrap: balance; }
  .hoch .rund { width: 118px; height: 118px; }
  .themen li:first-child { grid-column: span 2; grid-row: span 2; }
  .themen li:first-child b { font-size: 2rem; }
  .themen li:first-child .frage { font-size: 1.05rem; }
}

body.wissen .fuss { position: relative; margin-top: 4rem; padding: 1.5rem max(1rem, (100% - 72rem) / 2) 3rem; background: rgb(var(--grund-rgb) / .8); }

@media (max-width: 899px) {
  body.wissen { --r: min(37vw, 26vh); }
  .buehne-bild::after { background: linear-gradient(transparent calc(var(--r) * 1.2 + var(--ab)), rgb(var(--grund-rgb) / .72) calc(var(--r) * 2.6 + var(--ab))); }
  /* Ein Begleiter links oben läge unter dem Seitenpfad: Bild und Titel rücken tiefer. */
  .buehne { --ab: 0rem; }
  .buehne:has(.mit-begleiter) { --ab: 1.6rem; }
  .system { --x: 66%; --y: calc(var(--r) + 3.2rem + var(--ab)); position: absolute; inset: 0; height: auto; }
  .buehne-text { min-height: 0; padding-top: 1rem; padding-bottom: 2.5rem; }
  .buehne-text h1 { margin-top: calc(var(--r) * 1.74 + var(--ab)); text-shadow: 0 0 18px var(--grund), 0 0 4px var(--grund); }
  .ansicht { inset: 0 0 auto; width: 100%; height: calc(var(--r) * 2.7); }
  .ansicht img { -webkit-mask: linear-gradient(0deg, transparent, #000 45%); mask: linear-gradient(0deg, transparent, #000 45%); }
  /* Die Gruppe ist höher als ein einzelner Körper: Titel und Verlauf beginnen tiefer. */
  body.wissen { --zone: calc(min(37vw, 26vh) * 2.2); }
  .gruppe {
    --r: min(31cqw, var(--zone) / 3.5);
    --x: calc(50% + var(--r) * .05);
    --y: calc(3.2rem + var(--zone) / 2 - var(--r) * .28);
  }
  .gruppe text { font-size: 15px; }
  .buehne:has(.gruppe) .buehne-text h1 { margin-top: var(--zone); }
  .buehne:has(.gruppe) .buehne-bild::after { background: linear-gradient(transparent calc(var(--zone) + 3rem), rgb(var(--grund-rgb) / .72) calc(var(--zone) * 1.5)); }
  .planetarium { --r: min(46vw, 34vh); --x: 50%; --y: calc(var(--r) * .86); }
  .bildnotiz { position: relative; right: auto; bottom: auto; padding: 0 1rem 1rem; text-align: left; }
  .szene .unterschrift { position: static; padding: .7rem .9rem .8rem; background: #0b101c; }
  .leiste ul { justify-content: flex-start; }
}
/* Hier passen die Themen nicht nebeneinander: Platz für den Rollbalken. */
@media (min-width: 900px) and (max-width: 1250px) and (min-height: 501px) {
  html:has(.leiste.worte) { --leiste: 4.2rem; }
}
@media (max-width: 899px) and (min-height: 501px) {
  html:has(.leiste) { --leiste: 4.5rem; }
  html:has(.leiste.worte) { --leiste: 3.5rem; }
  .leiste li { flex-basis: 4.2rem; }
  .leiste li::before { top: calc(.2rem + 16px); }
  .leiste a { min-width: 4.2rem; font-size: .75rem; }
  .leiste img { width: 32px; height: 32px; }
  /* Am Handy liegt auch die Vorlese-Leiste unten: Sie schwebt darüber. */
  body.wissen:has(.leiste) .vorlesen-leiste { bottom: calc(var(--leiste) + env(safe-area-inset-bottom, 0px)); padding-bottom: .4rem; }
}
@media (min-width: 900px) {
  .system { --r: min(21cqw, 37vh, 42cqh); }
  /* Der Begleiter links oben darf nicht in die Textspalte reichen. */
  .system.mit-begleiter { --r: min(21cqw, 37vh, 42cqh, (100cqw - var(--textkante)) / 2.66); }
  .planetarium { --r: min(16.5cqw, 34vh, 40cqh); --x: 71%; }
  /* Die Gruppe füllt den Raum rechts der Textspalte, unten bleibt Platz für den Bildhinweis. */
  .gruppe {
    --frei: calc(100cqw - var(--textkante) - 2rem);
    --r: min(var(--frei) / 3.1, (100cqh - 6.5rem) / 3.25);
    --x: calc(var(--textkante) + 1rem + var(--frei) / 2 + var(--r) * .05);
    --y: calc((100cqh - 4.5rem) / 2 - var(--r) * .28);
  }
  /* Laufende Körper blenden vor der Textspalte weich aus, die Bahnlinien bleiben. */
  .laeuferfeld {
    -webkit-mask-image: linear-gradient(90deg, transparent var(--textkante), #000 calc(var(--textkante) + 6rem));
    mask-image: linear-gradient(90deg, transparent var(--textkante), #000 calc(var(--textkante) + 6rem));
    -webkit-mask-clip: no-clip;
    mask-clip: no-clip;
  }
}

/* Hell: gedruckter Sternatlas. */
${nurHell(HELL)}
${nurHell(HELL_BREIT, '(min-width: 900px)')}
${nurHell(HELL_SCHMAL, '(max-width: 899px)')}

/* Beim Rollen steigen Karten und Bilder auf, wo der Browser das ohne Skript kann. */
@media (prefers-reduced-motion: no-preference) {
  @supports (animation-timeline: view()) {
    .karten li, .szene { animation: aufsteigen linear both; animation-timeline: view(block 0px); animation-range: entry 0% entry 55%; }
  }
}
@media (prefers-reduced-motion: reduce) {
  body.wissen *, body.wissen *::before { transition: none !important; }
  .himmel::before, .laeufer { animation-play-state: paused; }
  .system, .ansicht, .buehne-text > *, .planetarium .bahn { animation: none !important; }
}
/* Druck: dunkle Schrift auf Weiß, auch im dunklen Farbschema und mit gedruckten Hintergründen. */
@media print {
  .himmel, .buehne-bild, .bildnotiz, .leiste, .karten, .ansehen, .szene, .anhoeren, body.wissen .kopf-rechts { display: none; }
  html:has(body.wissen), body.wissen, body.wissen :is(.kopf, .fuss, .blatt, .brotkrumen) { background: #fff; }
  body.wissen, body.wissen .blatt { ${variablen(BLATT_HELL, 'light')} --bg: #fff; --blatt: #fff; box-shadow: none; }
  body.wissen { color: var(--text); }
  body.wissen:has(.leiste) { padding-bottom: 0; }
  body.wissen .kopf { position: static; backdrop-filter: none; }
  body.wissen * { text-shadow: none; animation: none !important; }
  body.wissen .buehne-text { min-height: 0; padding-block: 1rem 0; }
  body.wissen .buehne .buehne-text h1 { margin: .6rem 0 1rem; }
  body.wissen .blatt { width: auto; margin-top: 1rem; padding: 0 clamp(1rem, 4vw, 3rem); border: 0; }
  body.wissen .fuss { margin-top: 1.5rem; }
}
`;
