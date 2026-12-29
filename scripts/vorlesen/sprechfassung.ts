/**
 * Macht aus dem sichtbaren Text einer Wissensseite den gesprochenen (bisher nur deutsch): Zahlen,
 * Einheiten, Zeichen und Abkürzungen ausgeschrieben, dazu Schreibweisen gegen
 * Aussprachefehler. Der Sinn ändert sich nie; der Text der Seite bleibt, wie er ist.
 */
import type { Sprache } from '../doku-bauen.ts';
import { dezimal, jahreszahl, ordnungszahlEn, zahlwort } from './zahlwort.ts';

/** Schreibweisen, die die Stimme richtig spricht. Reihenfolge zählt. */
export const AUSSPRACHE: readonly (readonly [RegExp, string])[] = [
  // Ohne Bindestrich spricht die Stimme das o in „Pol“ kurz.
  [/\bPoldurchmesser/g, 'Pol-Durchmesser'],
  [/\bPolkrater/g, 'Pol-Krater'],
  [/\bPolkappe/g, 'Pol-Kappe'],
  [/\bPolbewegung/g, 'Pol-Bewegung'],
  [/\bpolnah/g, 'pol-nah'],
  [/\bRømer\b/g, 'Römer'],
  [/Hiʻiaka/g, 'Hiiaka'],
  [/\bMESSENGER\b/g, 'Messenger'],
];

const ABKUERZUNGEN: readonly (readonly [RegExp, string])[] = [
  [/\bz\. ?B\./g, 'zum Beispiel'],
  [/\bd\. ?h\./g, 'das heißt'],
  [/\bbzw\./g, 'beziehungsweise'],
  [/\bca\./g, 'circa'],
  // Buchstabennamen einzeln; NASA und ESA sind Wörter und bleiben.
  [/\b(IAU|JPL|NSSDC|PDS|UTC|TT)\b/g, '$&'],
];

const buchstabieren = (wort: string): string => [...wort].join(' ');

/** Formelzeichen aus den Bahnelementen und der Sonnenseite. */
const FORMELN: readonly (readonly [RegExp, string])[] = [
  [/\bVSOP(?=\d)/g, 'V S O P '],
  [/\bmc²/g, 'm c Quadrat'],
  [/²/g, ' Quadrat'],
  [/\ba³/g, 'a hoch drei'],
  [/∝/g, 'ist proportional zu'],
  [/≈/g, 'ungefähr'],
  [/=/g, 'gleich'],
  [/·/g, 'mal'],
  [/×/g, 'mal'],
  [/\bsin\b/g, 'Sinus'],
  [/ϖ/g, 'Varpi'],
  [/Ω/g, 'Omega'],
  [/ − /g, ' minus '],
  [/−(?=\d)/g, 'minus '],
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
    .replace(/\b([JGL])(\d+)\b/g, (_a, b: string, n: string) => `${b} ${zahlwort(Number(n))}`)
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
      if (s !== undefined) return dezimal(ganzzahl(g), s);
      const n = ganzzahl(z);
      const mass = /^ (?:(?:bis|und) \d[\d ]* )?(?:Kilometern?|Zentimetern?|Metern?|Jahren?|Tagen?)(?!\p{L})/u
        .test(ganz.slice(stelle + z.length));
      return /^\d{4}$/.test(z) && !mass ? jahreszahl(n) : zahlwort(n);
    },
  );
}

/** Bisher gibt es nur die deutschen Regeln. */
export function sprechfassung(text: string, sprache: Sprache = 'de'): string {
  if (sprache !== 'de') throw new Error('Die englische Sprechfassung gibt es noch nicht.');
  let t = text.replace(/\s+/g, ' ').trim();
  for (const [muster, ersatz] of [...AUSSPRACHE, ...ABKUERZUNGEN]) {
    t = ersatz === '$&' ? t.replace(muster, buchstabieren) : t.replace(muster, ersatz);
  }
  for (const [muster, ersatz] of FORMELN) t = t.replace(muster, ersatz);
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
