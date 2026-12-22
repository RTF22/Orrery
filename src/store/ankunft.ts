import { bodyIndex } from '../data';
import { scaledPositionAt } from '../sim/scale';
import type { ScaleSettings } from '../sim/scale';

/**
 * Seitlicher Versatz zur Sonnenrichtung bei der Ankunft: Rund 85 % der Scheibe
 * sind beleuchtet, der Rest gibt ihr Tiefe.
 */
export const ANKUNFT_VERSATZ_RAD = 0.7;
export const ANKUNFT_ELEVATION_MIN = 0.12;
export const ANKUNFT_ELEVATION_MAX = 0.4;

/**
 * Kamerawinkel auf der beleuchteten Seite eines Körpers, für die Fahrt nach
 * einem Klick (ui/kamerafahrt.ts) und für Links mit `body` (deeplink.ts). Die
 * Sonne steht im Ursprung, ihre Richtung ist also die Gegenrichtung der
 * dargestellten Lage. Bei der Sonne selbst gibt es keine solche Seite;
 * Aufrufer lassen sie aus.
 */
export function ankunftsWinkel(
  id: string, jd: number, scale: ScaleSettings, elevation: number,
): { azimuth: number; elevation: number } {
  const p = scaledPositionAt(id, bodyIndex, jd, scale);
  return {
    azimuth: Math.atan2(-p.y, -p.x) + ANKUNFT_VERSATZ_RAD,
    elevation: Math.min(Math.max(elevation, ANKUNFT_ELEVATION_MIN), ANKUNFT_ELEVATION_MAX),
  };
}
