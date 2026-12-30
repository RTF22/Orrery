/**
 * Albedo-Normierung als reine Rechnung — ohne three, ohne DOM, damit sie in
 * der node-Testumgebung läuft. Die Mittel der Texturen misst vorab
 * scripts/textur-mittel.py.
 *
 * Warum überhaupt: Die Albedo-Texturen sind kontrastnormierte Mosaike, keine
 * Reflexionskarten. Die Enceladus-Karte hat ein Mittel von 0,18 linear, der
 * Körper eine Albedo von 1,0 — ohne Normierung wäre der hellste Körper des
 * Sonnensystems so grau wie der Erdmond.
 */

/**
 * Klemme des Albedofaktors — Zahlenwächter gegen eine nach dem
 * Lückenausschluss fast leere Textur, keine Gestaltung. albedo.test.ts hält
 * fest, dass kein Körper des Katalogs sie erreicht.
 */
export const ALBEDO_FAKTOR_MIN = 0.1;
export const ALBEDO_FAKTOR_MAX = 30;

/** sRGB-Kanalwert 0–255 → lineare Reflexion 0–1 (IEC 61966-2-1). */
export function srgbZuLinear(wert: number): number {
  const v = wert / 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

/**
 * Faktor auf Materialfarbe und Nachtseiten-Emissiv, damit die mittlere
 * Reflexion der Textur (oder der Ausweichfarbe) der Katalog-Albedo
 * entspricht. 1 ohne Albedo (die Sonne) und ohne Messwert (Textur noch
 * nicht geladen, Canvas nicht verfügbar).
 */
export function albedoFaktor(albedo: number | undefined, mittel: number | null): number {
  if (albedo === undefined || mittel === null || !(mittel > 0)) return 1;
  return Math.min(Math.max(albedo / mittel, ALBEDO_FAKTOR_MIN), ALBEDO_FAKTOR_MAX);
}

/** Mittlere lineare Reflexion einer Ausweichfarbe `#rrggbb`. */
export function farbMittelLinear(hex: string): number {
  const n = parseInt(hex.replace('#', ''), 16);
  return (
    srgbZuLinear((n >> 16) & 255) + srgbZuLinear((n >> 8) & 255) + srgbZuLinear(n & 255)
  ) / 3;
}
