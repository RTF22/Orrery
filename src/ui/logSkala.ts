/**
 * Logarithmischer Regler zwischen 0 und 1 für Größen, die über mehrere Dekaden
 * reichen. `zuRegler` klemmt Werte außerhalb von [min, max] an den Anschlag.
 */
export function logSkala(min: number, max: number): {
  zuWert(v: number): number;
  zuRegler(wert: number): number;
} {
  return {
    zuWert: (v) => min * (max / min) ** v,
    zuRegler: (wert) => Math.log(Math.min(Math.max(wert, min), max) / min) / Math.log(max / min),
  };
}
