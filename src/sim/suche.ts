/** Eindimensionale Suchverfahren des Rechenkerns. */

/** Goldener Schnitt, (√5 − 1) / 2. */
const PHI = (Math.sqrt(5) - 1) / 2;

/**
 * Minimum von f auf [a, b] per goldenem Schnitt; Mitte des ersten Intervalls,
 * das nicht breiter als die Toleranz ist. Je Schritt wird nur eine neue Stelle
 * ausgewertet (die andere ist vom vorigen Schritt bekannt).
 */
export function goldenerSchnitt(f: (x: number) => number, a: number, b: number, toleranz: number): number {
  let c = b - PHI * (b - a);
  let d = a + PHI * (b - a);
  let fc = f(c);
  let fd = f(d);
  while (b - a > toleranz) {
    if (fc < fd) {
      b = d;
      d = c;
      fd = fc;
      c = b - PHI * (b - a);
      fc = f(c);
    } else {
      a = c;
      c = d;
      fc = fd;
      d = a + PHI * (b - a);
      fd = f(d);
    }
  }
  return (a + b) / 2;
}

/**
 * Grenze eines Bereichs per Bisektion zwischen einer Stelle innen (drinnen wahr)
 * und einer Stelle außen (drinnen falsch), bis auf die Toleranz genau; `aussen`
 * darf über oder unter `innen` liegen. Die beiden Stellen selbst werden nicht
 * ausgewertet.
 */
export function bisektion(
  drinnen: (x: number) => boolean, innen: number, aussen: number, toleranz: number,
): number {
  let a = innen;
  let b = aussen;
  while (Math.abs(b - a) > toleranz) {
    const mitte = (a + b) / 2;
    if (drinnen(mitte)) a = mitte;
    else b = mitte;
  }
  return (a + b) / 2;
}
