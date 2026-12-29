/**
 * Macht aus dem sichtbaren Text einer Wissensseite den gesprochenen (bisher nur deutsch): Zahlen,
 * Einheiten, Zeichen und Abkürzungen ausgeschrieben, dazu Schreibweisen gegen
 * Aussprachefehler. Der Sinn ändert sich nie; der Text der Seite bleibt, wie er ist.
 */
import type { Sprache } from '../doku-bauen.ts';
import { dezimal, jahreszahl, ordnungszahlEn, zahlwort } from './zahlwort.ts';

/** Deutsche Lautnamen, damit die Stimme einzelne Buchstaben nicht englisch spricht. */
const LAUTNAMEN: Readonly<Record<string, string>> = {
  A: 'Ah', B: 'Be', C: 'Zeh', D: 'De', E: 'Eh', F: 'Eff', G: 'Geh', H: 'Ha', I: 'Ih', J: 'Jott', K: 'Ka', L: 'El',
  M: 'Em', N: 'En', O: 'Oh', P: 'Pe', Q: 'Ku', R: 'Err', S: 'Ess', T: 'Te', U: 'Uh', V: 'Vau', W: 'We', X: 'Ix',
  Y: 'Ypsilon', Z: 'Zett',
};
const lautname = (buchstabe: string): string => LAUTNAMEN[buchstabe.toUpperCase()]!;

/** Verweise in Klammern sind auf der Seite Links; beim Hören nützen sie nichts. */
const VERWEISE = / ?\((?:Grenzen des Modells|Sammlungsobjekt|Wikipedia)\)/g;

/** Schreibweisen, die die Stimme richtig spricht. Reihenfolge zählt. */
export const AUSSPRACHE: readonly (readonly [RegExp, string])[] = [
  // Ohne Bindestrich spricht die Stimme das o in „Pol“ kurz.
  [/\bPoldurchmesser/g, 'Pol-Durchmesser'],
  [/\bPolkrater/g, 'Pol-Krater'],
  [/\bPolkappe/g, 'Pol-Kappe'],
  [/\bPolbewegung/g, 'Pol-Bewegung'],
  [/\bpolnah/g, 'pol-nah'],
  [/\bPolrichtung/g, 'Pol-Richtung'],
  // Im Titel des Earls bleibt der Name englisch.
  [/(?<!Earl of )\bOrrery\b/g, 'Orrerie'],
  [/\bUrbain Le Verrier\b/g, 'Ürbän Lö Werrjeh'],
  [/\bLe Verrier\b/g, 'Lö Werrjeh'],
  // Sonst verschmelzen Jahreszahl und Sekundenwert.
  [/\bUnterschied (?=\d{4} rund)/g, 'Unterschied im Jahr '],
  [/\bRømer\b/g, 'Römer'],
  [/Hiʻiaka/g, 'Hiiaka'],
  [/\bMESSENGER\b/g, 'Messenger'],
];

const ABKUERZUNGEN: readonly (readonly [RegExp, string])[] = [
  [/\bz\. ?B\./g, 'zum Beispiel'],
  [/\bd\. ?h\./g, 'das heißt'],
  [/\bbzw\./g, 'beziehungsweise'],
  [/\bca\./g, 'circa'],
  // Englische Eigennamen klingen englisch; NASA und ESA sind Wörter und bleiben.
  [/\b(JPL|NSSDC|PDS)\b/g, '$&'],
  [/\bIAU\b/g, 'Ih Ah Uh'],
  [/\bUTC\b/g, 'Uh Te Zeh'],
  [/\bTT\b/g, 'Te Te'],
];

const buchstabieren = (wort: string): string => [...wort].join(' ');

/** Formelzeichen aus den Bahnelementen und der Sonnenseite. */
const FORMELN: readonly (readonly [RegExp, string])[] = [
  [/\bVSOP(?=\d)/g, 'V S O P '],
  [/\bmc²/g, 'em zeh Quadrat'],
  [/²/g, ' Quadrat'],
  [/\ba³/g, 'a hoch drei'],
  [/∝/g, 'ist proportional zu'],
  // Groß und klein E klingen gleich; die Keplergleichung nennt deshalb, was gemeint ist.
  [/= E − e · sin E\b/g, '= groß E − die Exzentrizität · sin von groß E'],
  [/\bAnomalie E\b/g, 'Anomalie groß E'],
  [/\be ≈/g, 'Exzentrizität ungefähr'],
  [/\bi ≈/g, 'Neigung ungefähr'],
  [/≈/g, 'ungefähr'],
  [/=/g, 'gleich'],
  [/·/g, 'mal'],
  [/×/g, 'mal'],
  [/\bsin\b/g, 'Sinus'],
  [/\bLänge des Perihels ϖ/g, 'Länge des Perihels, geschwungenes Pi'],
  [/ϖ/g, 'die Länge des Perihels'],
  [/Ω/g, 'Omega'],
  [/ − /g, ' minus '],
  [/−(?=\d)/g, 'minus '],
];

/** Einzelne Buchstaben: Tasten, Saturnringe und Formelzeichen („m“ und „s“ sind Einheiten). */
const BUCHSTABEN: readonly (readonly [RegExp, (treffer: string, buchstabe: string) => string])[] = [
  [/\bTaste ([A-Z])(?![\p{L}\d])/gu, (_a, b) => `Taste ${lautname(b)}`],
  [/\b([A-Z])(?=-Ring)/g, (_a, b) => lautname(b)],
  // Nicht in buchstabierten Abkürzungen („J P L“).
  [/(?<![\p{L}\d]|\b\p{Lu} )([EMLTaei])(?![\p{L}\d])/gu, (_a, b) => lautname(b)],
];

/** Eine Zahl, wie sie im Text steht: Tausender mit Leerzeichen, Nachkommastellen mit Komma. */
const ZAHL = String.raw`\d{1,3}(?: \d{3})+(?!\d)|\d+(?:,\d+)?`;
/** Auch Reihen wie „46 und 70 Millionen“, „7 000 bis 80 000“ oder „27 mal 22 mal 18“. */
const REIHE = `(?:(?:${ZAHL})(?: (?:und|bis|mal) | ?– ?))*(?:${ZAHL})(?: (?:Millionen|Milliarden))?`;

/** Wörter, die den Fall einer folgenden Maßangabe bestimmen. */
const DATIV = ['mit', 'von', 'in', 'bei', 'zwischen'];
const NICHT_DATIV = ['als', 'um', 'misst', 'beträgt', 'liegt', 'kreist', 'ist', 'sind'];

/** Ob die Maßangabe hinter `davor` im Dativ steht: das nächste bestimmende Wort im Teilsatz entscheidet. */
function dativ(davor: string): boolean {
  const teilsatz = davor.split(/[.;:()!?]|,(?!\d)/).pop()!;
  const woerter = teilsatz.toLowerCase().match(/\p{L}+/gu) ?? [];
  for (let i = woerter.length - 1; i >= 0; i -= 1) {
    if (DATIV.includes(woerter[i]!)) return true;
    if (NICHT_DATIV.includes(woerter[i]!)) return false;
  }
  return false;
}

interface Einheit {
  zeichen: string;
  wort: string;
  /** Form im Dativ, wenn sie abweicht. */
  dativ?: string;
  /** Vor „1“: „ein Gramm“. */
  eins?: string;
}

/** Längere Zeichen zuerst. */
const EINHEITEN: readonly Einheit[] = [
  { zeichen: 'g/cm³', wort: 'Gramm pro Kubikzentimeter', eins: 'ein' },
  { zeichen: 'km/h', wort: 'Kilometer pro Stunde' },
  { zeichen: 'km/s', wort: 'Kilometer pro Sekunde' },
  { zeichen: '°C', wort: 'Grad Celsius', eins: 'ein' },
  { zeichen: '°', wort: 'Grad', eins: 'ein' },
  { zeichen: '%', wort: 'Prozent', eins: 'ein' },
  { zeichen: 'km', wort: 'Kilometer', dativ: 'Kilometern', eins: 'ein' },
  { zeichen: 'cm', wort: 'Zentimeter', dativ: 'Zentimetern', eins: 'ein' },
  { zeichen: 'm', wort: 'Meter', dativ: 'Metern', eins: 'ein' },
  { zeichen: 'AE', wort: 'Astronomische Einheiten', dativ: 'Astronomischen Einheiten' },
  { zeichen: 'K', wort: 'Kelvin' },
  { zeichen: 'h', wort: 'Stunden' },
  { zeichen: 'min', wort: 'Minuten' },
  { zeichen: 's', wort: 'Sekunden' },
];

/** Vor diesen Wörtern bleibt die Maßangabe ungebeugt („2 000 Kilometer lang“). */
const UNGEBEUGT = /^ (?:lang|hoch|hoher|hohen|groß|breit|dick(?:en|er)?|tief|über (?:den|der|die|das|dem|seiner|Plutos))(?![\p{L}])/u;

function einheiten(text: string): string {
  let t = text;
  for (const e of EINHEITEN) {
    const zeichen = e.zeichen.replace(/[/]/g, '\\/');
    const muster = new RegExp(`(?<![\\p{L}\\d,])(${REIHE}) ?${zeichen}(?![\\p{L}³²/])`, 'gu');
    t = t.replace(muster, (_alles, reihe: string, stelle: number, ganz: string) => {
      const nach = ganz.slice(stelle + _alles.length);
      const gebeugt = dativ(ganz.slice(0, stelle)) && !UNGEBEUGT.test(nach);
      if (reihe === '1' && e.eins !== undefined) return `${gebeugt ? 'einem' : e.eins} ${e.wort}`;
      return `${reihe} ${gebeugt ? (e.dativ ?? e.wort) : e.wort}`;
    });
  }
  return t;
}

const MONATE = 'Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember';
const gross = (w: string): string => w.charAt(0).toUpperCase() + w.slice(1);
const ganzzahl = (z: string): number => Number(z.replace(/ /g, ''));

/** Zahlen in Zusammensetzungen und Verhältnisse. */
function verbindungen(text: string): string {
  return text
    // „2:1-Resonanz“ → „Zwei-zu-eins-Resonanz“
    .replace(/\b\d+(?::\d+)+(?=-\p{L})/gu, (v) => gross(v.split(':').map((z) => zahlwort(Number(z))).join('-zu-')))
    .replace(/\b\d+(?::\d+)+/g, (v) => v.split(':').map((z) => zahlwort(Number(z))).join(' zu '))
    .replace(/\b(\d+)-mal\b/g, (_a, n: string) => `${zahlwort(Number(n))}mal`)
    .replace(/\b(\d+)-jährig/g, (_a, n: string) => `${zahlwort(Number(n))}jährig`)
    .replace(/\b(\d+)(?:,(\d+))?-Fache\b/g, (_a, g: string, s: string | undefined) =>
      (s === undefined ? `${gross(zahlwort(Number(g)))}fache` : `${dezimal(Number(g), s)}fache`))
    .replace(/\bVoyager-(\d)-/g, (_a, n: string) => `Voyager-${gross(zahlwort(Number(n)))}-`)
    .replace(/\b(\d{4})er\b/g, (_a, n: string) => `${jahreszahl(Number(n))}er`)
    .replace(/\b([JGL])(\d+)\b/g, (_a, b: string, n: string) => `${lautname(b)} ${zahlwort(Number(n))}`)
    .replace(/\b1\/(\d+)\b/g, (_a, n: string) => `ein ${gross(zahlwort(Number(n)))}${Number(n) < 20 ? 'tel' : 'stel'}`)
    .replace(new RegExp(`\\b(\\d{1,2})\\. (?=(?:${MONATE})\\b)`, 'g'), (_a, n: string) => `${ordnungszahlEn(Number(n))} `)
    .replace(/(\d) ?– ?(?=\d)/g, '$1 bis ');
}

/** Alle übrigen Zahlen. Vierstellige ohne Leerzeichen gelten als Jahr, außer vor einem Längen- oder Zeitmaß. */
function zahlen(text: string): string {
  return text.replace(
    new RegExp(ZAHL, 'g'),
    (z: string, stelle: number, ganz: string) => {
      const [g, s] = z.split(',') as [string, string?];
      const n = ganzzahl(g);
      const mass = /^ (?:(?:bis|und) \d[\d ]* )?(?:Kilometern?|Zentimetern?|Metern?|Jahren?|Tagen?)(?!\p{L})/u
        .test(ganz.slice(stelle + z.length));
      const wort = s !== undefined ? dezimal(n, s) : /^\d{4}$/.test(z) && !mass ? jahreszahl(n) : zahlwort(n);
      // Am Satzanfang groß; nur dort trennt auch satzTeile.
      return /(?:^|[.!?][“”")]? )[„(]?$/.test(ganz.slice(0, stelle)) ? gross(wort) : wort;
    },
  );
}

/** Bisher gibt es nur die deutschen Regeln. */
export function sprechfassung(text: string, sprache: Sprache = 'de'): string {
  if (sprache !== 'de') throw new Error('Die englische Sprechfassung gibt es noch nicht.');
  let t = text.replace(/\s+/g, ' ').trim().replace(VERWEISE, '');
  for (const [muster, ersatz] of [...AUSSPRACHE, ...ABKUERZUNGEN]) {
    t = ersatz === '$&' ? t.replace(muster, buchstabieren) : t.replace(muster, ersatz);
  }
  for (const [muster, ersatz] of FORMELN) t = t.replace(muster, ersatz);
  for (const [muster, ersatz] of BUCHSTABEN) t = t.replace(muster, ersatz);
  t = zahlen(verbindungen(einheiten(t)));
  // Ein gerades Zeichen als Schlusszeichen kommt in den Texten vor.
  t = t.replace(/"/g, '“').replace(/ {2,}/g, ' ');
  // Ohne Satzzeichen am Ende bleibt die Stimme bei Titeln in der Schwebe.
  return /[.!?:;,]["“”)]*$/.test(t) ? t : `${t}.`;
}

/** Zerlegt einen langen Sprechtext an Satzgrenzen; ein einzelner Satz bleibt ganz. */
export function satzTeile(text: string, hoechstens = 450): string[] {
  const saetze = text.split(/(?<=[.!?][“”)]?) (?=[„“(]?[A-ZÄÖÜ])/);
  const teile: string[] = [];
  for (const satz of saetze) {
    const letzter = teile.at(-1);
    if (letzter !== undefined && letzter.length + satz.length < hoechstens) teile[teile.length - 1] = `${letzter} ${satz}`;
    else teile.push(satz);
  }
  return teile;
}
