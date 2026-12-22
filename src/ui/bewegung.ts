/** Wünscht das System weniger Bewegung? Zwilling der Medienabfrage in `src/index.css`. */
export const wenigerBewegung = (): boolean =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
