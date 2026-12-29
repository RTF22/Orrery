/**
 * Englische Regeln der Sprechfassung, amerikanisch gesprochen (Rahmen und gemeinsame Teile:
 * sprechfassung.ts).
 */
import { amSatzanfang, ersetze, gross } from './sprechfassung-gemeinsam.ts';
import type { Regeln } from './sprechfassung-gemeinsam.ts';
import { cardinal, decade, decimal, ordinal, year } from './zahlwort-en.ts';

/** Verweise in Klammern sind auf der Seite Links; beim Hören nützen sie nichts. */
const VERWEISE = / ?\((?:[Ll]imits of the model|collection object|Wikipedia)\)/g;

/**
 * Schreibweisen, die die Stimme richtig spricht, und buchstabierte Abkürzungen; die Prüfung
 * wendet sie auch auf die Rückschrift an.
 */
export const LAUTSCHRIFT_EN: Regeln = [
  [/\bRømer\b/g, 'Roemer'],
  [/Hiʻiaka/g, 'Hee-ee-aka'],
  [/\bMakemake/g, 'Mahkay-Mahkay'],
  // Ein niederländischer Name, auch im Englischen so gesprochen.
  [/\bKuiper\b/g, 'Koyper'],
  [/\bMESSENGER\b/g, 'Messenger'],
  // NASA und ESA sind Wörter und bleiben.
  [/\bVSOP(?=\d)/g, 'V S O P '],
  [/\b(?:IAU|JPL|NSSDC|PDS|UTC|TT)\b/g, '$&'],
];

/** Formelzeichen aus den Bahnelementen und der Sonnenseite. */
const FORMELN: Regeln = [
  [/\bmc²/g, 'm c squared'],
  [/²/g, ' squared'],
  // Klein „a“ liest die Stimme als Artikel.
  [/\ba³/g, 'A cubed'],
  [/(?<=axis )a(?=:)/g, 'A'],
  [/(?<=Eccentricity )e(?=:)/g, 'E'],
  [/(?<=Inclination )i(?=:)/g, 'I'],
  [/∝/g, 'is proportional to'],
  // Ein zweites „e“ neben „E“ wäre nicht zu hören; die Gleichung nennt deshalb, was gemeint ist.
  [/= E − e · sin E\b/g, '= E − the eccentricity · the sine of E'],
  [/\be ≈/g, 'eccentricity approximately'],
  [/\bi ≈/g, 'inclination approximately'],
  [/=/g, 'equals'],
  [/·/g, 'times'],
  [/×/g, 'by'],
  [/\b([Ll]ongitude of perihelion) ϖ/g, '$1, curly pi'],
  [/ϖ/g, 'the longitude of perihelion'],
  [/Ω/g, 'Omega'],
  [/ − /g, ' minus '],
  [/−(?=\d)/g, 'minus '],
];

/** Eine Zahl, wie sie im Text steht: Tausender mit Komma, Nachkommastellen mit Punkt. */
const ZAHL = String.raw`\d{1,3}(?:,\d{3})+(?!\d)|\d+(?:\.\d+)?`;

interface Einheit {
  zeichen: string;
  einzahl: string;
  mehrzahl: string;
}

const einheit = (zeichen: string, einzahl: string, mehrzahl = `${einzahl}s`): Einheit => ({ zeichen, einzahl, mehrzahl });

/** Längere Zeichen zuerst. */
const EINHEITEN: readonly Einheit[] = [
  einheit('g/cm³', 'gram per cubic centimeter', 'grams per cubic centimeter'),
  einheit('km/h', 'kilometer per hour', 'kilometers per hour'),
  einheit('°C', 'degree Celsius', 'degrees Celsius'),
  einheit('°', 'degree'),
  einheit('%', 'percent', 'percent'),
  einheit('km', 'kilometer'),
  einheit('cm', 'centimeter'),
  einheit('m', 'meter'),
  einheit('AU', 'astronomical unit'),
  einheit('K', 'kelvin', 'kelvin'),
  einheit('h', 'hour'),
  einheit('min', 'minute'),
  einheit('s', 'second'),
];

function einheiten(text: string): string {
  return EINHEITEN.reduce((t, e) => {
    // Buchstaben brauchen den Abstand, sonst wäre „2030s“ eine Sekundenangabe.
    const abstand = e.zeichen.startsWith('°') ? ' ?' : ' ';
    const muster = new RegExp(`(?<![\\p{L}\\d.,])(${ZAHL})( million| billion)?${abstand}${e.zeichen}(?![\\p{L}\\d³²/])`, 'gu');
    return t.replace(muster, (_a, zahl: string, stufe: string | undefined) =>
      `${zahl}${stufe ?? ''} ${zahl === '1' && stufe === undefined ? e.einzahl : e.mehrzahl}`);
  }, text);
}

const MONATE = 'January|February|March|April|May|June|July|August|September|October|November|December';
const ganzzahl = (z: string): number => Number(z.replace(/,/g, ''));

/** Daten, Verhältnisse, Brüche und Zahlen in Zusammensetzungen. */
function verbindungen(text: string): string {
  return text
    // „14 January 2005“ → „January fourteenth, two thousand five“; das Komma nur vor weiterem Satz.
    .replace(new RegExp(`\\b(\\d{1,2}) (${MONATE}) (\\d{4})\\b( (?=\\p{L}))?`, 'gu'),
      (_a, tag: string, monat: string, jahr: string, weiter: string | undefined) =>
        `${monat} ${ordinal(Number(tag))}, ${year(Number(jahr))}${weiter === undefined ? '' : ', '}`)
    // „2:1 resonance“ → „two-to-one resonance“
    .replace(/\b\d+(?::\d+)+/g, (v) => v.split(':').map((z) => cardinal(Number(z))).join('-to-'))
    .replace(/\b1\/(\d+)\b/g, (_a, n: string) => `one ${ordinal(Number(n))}`)
    .replace(/\b(\d{4})s\b/g, (_a, n: string) => decade(Number(n)))
    .replace(/\b([JGL])(\d+)\b/g, (_a, b: string, n: string) => `${b} ${cardinal(Number(n))}`)
    .replace(/(\d) ?– ?(?=\d)/g, '$1 to ');
}

/** Alle übrigen Zahlen. Vierstellige ohne Komma sind in den Texten immer Jahre. */
function zahlen(text: string): string {
  return text.replace(new RegExp(ZAHL, 'g'), (z: string, stelle: number, ganz: string) => {
    const [g, s] = z.split('.') as [string, string?];
    const wort = s !== undefined ? decimal(ganzzahl(g), s) : /^\d{4}$/.test(z) ? year(Number(z)) : cardinal(ganzzahl(g));
    return amSatzanfang(ganz.slice(0, stelle)) ? gross(wort) : wort;
  });
}

/** `text` ist schon auf einfachen Leerraum gebracht. */
export function sprichEnglisch(text: string): string {
  const t = ersetze(text.replace(VERWEISE, ''), [...LAUTSCHRIFT_EN, ...FORMELN])
    // Gerade Anführungszeichen paarweise, sonst stünde vorn ein schließendes.
    .replace(/"([^"]*)"/g, '“$1”');
  return zahlen(verbindungen(einheiten(t)));
}
