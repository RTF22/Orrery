import type { TextKennung } from '../../data/texte';

/** Umkehrung von textSchluessel: aus „objekt:earth“ wird wieder die Kennung. */
export function kennungAus(schluessel: string): TextKennung {
  const [art, rest] = schluessel.split(/:(.*)/s);
  return { art: art as TextKennung['art'], kennung: rest ?? '' };
}
