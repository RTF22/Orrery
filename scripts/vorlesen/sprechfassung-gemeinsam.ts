/** Was die Regeln beider Sprachen brauchen. */

export type Regeln = readonly (readonly [RegExp, string])[];

export const buchstabieren = (wort: string): string => [...wort].join(' ');

/** Wendet die Regeln der Reihe nach an; der Ersatz `$&` buchstabiert den Treffer. */
export const ersetze = (text: string, regeln: Regeln): string =>
  regeln.reduce((t, [muster, ersatz]) => (ersatz === '$&' ? t.replace(muster, buchstabieren) : t.replace(muster, ersatz)), text);

export const gross = (wort: string): string => wort.charAt(0).toUpperCase() + wort.slice(1);

/** Ob hinter `davor` ein Satz beginnt; dort wird ein Zahlwort groß, und nur dort trennt satzTeile. */
export const amSatzanfang = (davor: string): boolean => /(?:^|[.!?][“”")]? )[„“(]?$/.test(davor);
