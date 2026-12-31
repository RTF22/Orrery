/**
 * Gemeinsames der Zeichnungen zur Mond-Woche: Anteil der verstrichenen Zeit, Lage des Monds zur Erde aus der
 * Simulation und kleine Bausteine.
 */
import { bodyIndex } from '../../src/data/index';
import { positionAt } from '../../src/sim/orbit';
import type { Vec3 } from '../../src/sim/types';
import { minus, laenge } from '../../src/sim/vektor';
import { JD_BILD } from './drehbuch-mond';
import { bildJd, jeSprache, schrift } from './einblendungen-helfer';

/** Anteil der Einstellung, 0 bis 1 (die Uhr läuft in ihr um genau einen Tag, siehe `JD_BILD`). */
export function anteil(): number | undefined {
  const jd = bildJd();
  return jd === undefined ? undefined : Math.min(1, Math.max(0, jd - JD_BILD));
}

export const weich = (t: number, von: number, bis: number): number => {
  const u = Math.min(1, Math.max(0, (t - von) / (bis - von)));
  return u * u * (3 - 2 * u);
};

export const mische = (a: number, b: number, u: number): number => a + (b - a) * u;

export const hochformat = (): boolean => window.innerHeight > window.innerWidth;

export const radiusKm = (id: string): number => bodyIndex[id]!.physical.radiusKm;

/** Mond von der Erde aus, km. */
export const mondVonErde = (jd: number): Vec3 => minus(positionAt('moon', bodyIndex, jd), positionAt('earth', bodyIndex, jd));

export const mondAbstandKm = (jd: number): number => laenge(mondVonErde(jd));

/** Kilometer, auf Hunderter gerundet, mit Tausendertrennung der Sprache. */
export function kmText(km: number): string {
  const n = String(Math.round(km / 100) * 100);
  return `${n.replace(/\B(?=(\d{3})+$)/g, jeSprache(' ', ','))} km`;
}

/** Kleiner grauer Hinweis, etwa „nicht maßstäblich“. */
export function hinweis(ctx: CanvasRenderingContext2D, de: string, en: string, x: number, y: number, lage: CanvasTextAlign = 'center'): void {
  schrift(ctx, jeSprache(de, en), x, y, { groesse: 18, farbe: '#9aa3b5', lage });
}
