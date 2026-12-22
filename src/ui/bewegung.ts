/** Zwilling der Medienabfrage in `src/index.css`. */
export const WENIGER_BEWEGUNG = '(prefers-reduced-motion: reduce)';

/** Wünscht das System weniger Bewegung? */
export const wenigerBewegung = (): boolean =>
  typeof matchMedia === 'function' && matchMedia(WENIGER_BEWEGUNG).matches;
