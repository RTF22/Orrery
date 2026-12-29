/**
 * Lage der Bahnen in den Kugelbildern, aus den Positionen der App. Ohne eigene Importe, weil zwei
 * Seiten die Rechnung brauchen: `wissen-bilder.ts` in der laufenden App (`--lage`) und der Test,
 * der BAHNLAGEN in wissen-bilder-daten.ts dagegen hält.
 */
import type { Bahnlage, Kugel } from './wissen-bilder-daten.ts';

type V = [number, number, number];
interface Koerper { id: string; parent: string | null; physical: { rotationPeriodH: number }; orbit?: unknown }

export interface Quellen {
  /** Dargestellte Position eines Körpers im realistischen Maßstab. */
  ort: (id: string, jd: number) => { x: number; y: number; z: number };
  koerper: readonly Koerper[];
  kugeln: Record<string, Kugel>;
  jdKugeln: number;
}

export function bahnlagen({ ort, koerper, kugeln, jdKugeln }: Quellen): Record<string, Bahnlage> {
  const GRAD = Math.PI / 180;
  const punkt = (id: string, jd: number): V => { const q = ort(id, jd); return [q.x, q.y, q.z]; };
  const minus = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const mal = (a: V, b: V): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const kreuz = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = (a: V): V => { const l = Math.hypot(...a); return [a[0] / l, a[1] / l, a[2] / l]; };
  return Object.fromEntries(koerper.filter((b) => b.parent !== null).map((b) => {
    const mutter = b.parent!;
    // Blick wie in kugel() (wissen-bilder.ts) auf den Mutterkörper.
    const k = kugeln[mutter]!;
    const rotation = koerper.find((x) => x.id === mutter)!.physical.rotationPeriodH;
    const jd = jdKugeln + k.lage * Math.abs(rotation) / 24 / 8;
    const m = punkt(mutter, jd);
    const az = Math.atan2(-m[1], -m[0]) + 58 * GRAD;
    const el = (k.hoehe ?? 10) * GRAD;
    const v: V = [Math.cos(el) * Math.cos(az), Math.cos(el) * Math.sin(az), Math.sin(el)];
    const rechts = norm(kreuz([0, 0, 1], v));
    const hoch = kreuz(v, rechts);
    const tage = Math.abs((36525 * 360) / (b.orbit as { LDot: number }).LDot);
    const spaeter = jd + tage / 5;
    const pol = norm(kreuz(minus(punkt(b.id, jd), m), minus(punkt(b.id, spaeter), punkt(mutter, spaeter))));
    const grad = Math.atan2(mal(pol, rechts), mal(pol, hoch)) / GRAD;
    return [b.id, { um: mutter, verhaeltnis: Math.abs(mal(pol, v)), polGrad: grad, vonOben: mal(pol, v) > 0, tage }];
  }));
}
