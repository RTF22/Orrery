/** Deutsche Zahlwörter für die Sprechfassung. Reine Funktionen ohne Abhängigkeiten. */

const EINER = ['null', 'eins', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf', 'zwölf',
  'dreizehn', 'vierzehn', 'fünfzehn', 'sechzehn', 'siebzehn', 'achtzehn', 'neunzehn'];
const ZEHNER = ['', '', 'zwanzig', 'dreißig', 'vierzig', 'fünfzig', 'sechzig', 'siebzig', 'achtzig', 'neunzig'];

/** Vorderglied: „ein“ statt „eins“. */
const vorne = (n: number): string => (n === 1 ? 'ein' : unterTausend(n));

function unterTausend(n: number): string {
  if (n < 20) return EINER[n]!;
  if (n < 100) {
    const e = n % 10;
    const z = ZEHNER[Math.floor(n / 10)]!;
    return e === 0 ? z : `${vorne(e)}und${z}`;
  }
  const h = Math.floor(n / 100);
  const rest = n % 100;
  return `${h === 1 ? '' : vorne(h)}hundert${rest === 0 ? '' : unterTausend(rest)}`;
}

/** Ganze Zahl von 0 bis 999 999. */
export function zahlwort(n: number): string {
  if (!Number.isInteger(n) || n < 0 || n > 999_999) throw new Error(`Kein Zahlwort für ${n}`);
  if (n < 1000) return unterTausend(n);
  const t = Math.floor(n / 1000);
  const rest = n % 1000;
  const vor = t === 1 ? '' : unterTausend(t).replace(/eins$/, 'ein');
  // Nach dem Tausender mit „ein“: „zweitausendeinhundert“.
  const hinten = rest === 0 ? '' : unterTausend(rest).replace(/^hundert/, 'einhundert');
  return `${vor}tausend${hinten}`;
}

/** Jahreszahl: von 1100 bis 1999 in Hundertern („sechzehnhundert…“), sonst wie eine Zahl. */
export function jahreszahl(n: number): string {
  if (n < 1100 || n > 1999) return zahlwort(n);
  const rest = n % 100;
  return `${unterTausend(Math.floor(n / 100))}hundert${rest === 0 ? '' : unterTausend(rest)}`;
}

/** Dezimalzahl mit Nachkommastellen einzeln: „null Komma sechs neun“. */
export function dezimal(ganz: number, stellen: string): string {
  return `${zahlwort(ganz)} Komma ${[...stellen].map((z) => EINER[Number(z)]!).join(' ')}`;
}

/** Ordnungszahl im Dativ oder Akkusativ („am vierzehnten“), für Tage eines Datums. */
export function ordnungszahlEn(n: number): string {
  const sonder: Record<number, string> = { 1: 'ersten', 3: 'dritten', 7: 'siebten', 8: 'achten' };
  return sonder[n] ?? `${zahlwort(n)}${n < 20 ? 'ten' : 'sten'}`;
}
