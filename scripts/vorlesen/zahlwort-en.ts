/** Englische Zahlwörter für die Sprechfassung, amerikanisch: ohne „and“. */

const EINER = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve',
  'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const ZEHNER = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

function unterTausend(n: number): string {
  if (n < 20) return EINER[n]!;
  if (n < 100) return n % 10 === 0 ? ZEHNER[n / 10]! : `${ZEHNER[Math.floor(n / 10)]!}-${EINER[n % 10]!}`;
  const rest = n % 100;
  return `${EINER[Math.floor(n / 100)]!} hundred${rest === 0 ? '' : ` ${unterTausend(rest)}`}`;
}

/** Ganze Zahl von 0 bis 999 999. */
export function cardinal(n: number): string {
  if (!Number.isInteger(n) || n < 0 || n > 999_999) throw new Error(`Kein Zahlwort für ${n}`);
  if (n < 1000) return unterTausend(n);
  const rest = n % 1000;
  return `${unterTausend(Math.floor(n / 1000))} thousand${rest === 0 ? '' : ` ${unterTausend(rest)}`}`;
}

/** Jahreszahl in zwei Hälften („nineteen seventy-nine“); 2000 bis 2009 wie eine Zahl. */
export function year(n: number): string {
  if (n < 1100 || (n >= 2000 && n <= 2009)) return cardinal(n);
  const rest = n % 100;
  const vorne = unterTausend(Math.floor(n / 100));
  if (rest === 0) return `${vorne} hundred`;
  return `${vorne} ${rest < 10 ? 'oh ' : ''}${unterTausend(rest)}`;
}

/** Jahrzehnt: „twenty thirties“. */
export const decade = (n: number): string => `${year(n).replace(/y$/, 'ie')}s`;

/** Nachkommastellen einzeln: „zero point six nine“. */
export function decimal(ganz: number, stellen: string): string {
  return `${cardinal(ganz)} point ${[...stellen].map((z) => EINER[Number(z)]!).join(' ')}`;
}

const ORDNUNG: Readonly<Record<string, string>> = {
  one: 'first', two: 'second', three: 'third', five: 'fifth', eight: 'eighth', nine: 'ninth', twelve: 'twelfth',
};

/** Ordnungszahl, für Tage und Brüche: das letzte Wort wird gebeugt. */
export function ordinal(n: number): string {
  return cardinal(n).replace(/[a-z]+$/, (w) => ORDNUNG[w] ?? (w.endsWith('y') ? `${w.slice(0, -1)}ieth` : `${w}th`));
}
