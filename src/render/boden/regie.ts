import { bodyIndex } from '../../data/index';
import { ereignisZuKennung, istSonnenfinsternis, maximumUtcMs } from '../../data/ereignisse';
import { besterOrt, kontakte, richtungAmOrt } from '../../sim/beobachter';
import { zentralpunkt } from '../../sim/sonnenfinsternis';
import type { BodenBlick } from '../../store/types';
import type { Kontakte, Ort } from '../../sim/beobachter';
import { dateToJd } from '../../sim/time';

/**
 * Regie der Sonnenfinsternis vom Boden (Entwurf
 * docs/superpowers/specs/2026-12-22-sonnenfinsternis-boden-design.md, §4): reine
 * Funktionen von der Sekunde s des Ablaufs auf Uhrzeit, Blick, Bildwinkel und
 * Sonnenfilter.
 *
 * Die Zeitachse s → jd geht durch wenige Knoten und dazwischen über monotone
 * kubische Stücke (Fritsch und Carlson): streng steigend, die Ableitung stetig.
 * Lange Teilphasen laufen so rasch, Diamantring und Totalität langsam.
 */

/** Dauer des Ablaufs in Sekunden Wanduhr. */
export const REGIE_SEKUNDEN = 65;

/** Bildwinkel der Nahaufnahme über die kürzere Bildseite, in Grad: mit Filter und in der Totalität (Korona). */
export const NAH_FOV_DEG = 3;
export const NAH_KORONA_FOV_DEG = 4;
/** So viel davon zeigt ein schmales Hochformat in der Breite. */
export const NAH_HOCH = 0.65;

/** Bei ringförmigen enger, damit der Ring erkennbar bleibt, soweit der Horizont ins Bild passt. */
export const WEIT_RING_FOV_DEG = { quer: 38, hoch: 50 } as const;

/** Vertikaler Bildwinkel der weiten Einstellung, in Grad; hochkant größer, weil das Bild sonst zu schmal wäre. */
export const WEIT_FOV_DEG = { quer: [60, 92], hoch: [75, 95] } as const;

export type BodenArt = 'total' | 'ringfoermig' | 'partiell';

/** Eine gehaltene Einstellung von Sekunde `von` bis `bis`; dazwischen fährt die Kamera. */
interface Einstellung {
  von: number;
  bis: number;
  weit: boolean;
  /** Bildwinkel der Nahaufnahme, über die kürzere Bildseite. */
  nahFovDeg: number;
  filter: 0 | 1;
}

export interface BodenPlan {
  kennung: string;
  art: BodenArt;
  ort: Ort;
  kontakte: Kontakte;
  /** Fenster des Ablaufs am Ort: C1 bis C4 mit Rand, soweit die Sonne über dem Horizont steht. */
  startJd: number;
  stopJd: number;
  dauerSek: number;
  /** Azimut, in den der Kernschatten zur Zeit des Maximums zieht; bei partiellen null. */
  schattenzugDeg: number | null;
  /** Tiefster Stand der Sonne im Fenster. */
  sonneMinDeg: number;
  /** Knoten der Zeitachse: Sekunde, Tage seit startJd und Steigung dort in Tagen je Sekunde. */
  knoten: readonly { s: number; tage: number; steigung: number }[];
  einstellungen: readonly Einstellung[];
}

export interface BodenBild {
  /** Vertikaler Bildwinkel. */
  fovDeg: number;
  /** Blickrichtung der Bildmitte, gezählt wie in sim/beobachter.ts. */
  azimutDeg: number;
  hoeheDeg: number;
  /** Sonnenfilter: 0 aus, 1 voll. */
  filter: number;
}

export interface BildOptionen {
  /** Schnitt statt Zoomfahrt, für `prefers-reduced-motion`. */
  ohneFahrt?: boolean;
}

/** Grenzen des eigenen Blicks: Höhe der Bildmitte und vertikaler Bildwinkel. */
export const BLICK_HOEHE_DEG = [-25, 89.5] as const;
export const BLICK_FOV_DEG = [1.5, 100] as const;

const GRAD = Math.PI / 180;
const SEKUNDE = 1 / 86400;

/** Vorlauf vor C1 und Nachlauf nach C4. */
const RAND_TAGE = 60 * SEKUNDE;

/** Tiefer darf die Sonne im Ablauf nicht stehen; Hügel und Dunst verdeckten sie sonst. */
const SONNE_MIN_DEG = 1.5;

/** Abstand der Knoten vor C2 und nach C3: so viel Echtzeit zeigt der Diamantring außerhalb der Totalität. */
const DIAMANT_TAGE = 20 * SEKUNDE;
/** So lange vor C2 und nach C3 ist der Sonnenrest auf einen Punkt geschrumpft. */
const STEIN_TAGE = 5 * SEKUNDE;
const RING_TAGE = 30 * SEKUNDE;

const nah = (von: number, bis: number, nahFovDeg: number, filter: 0 | 1): Einstellung =>
  ({ von, bis, weit: false, nahFovDeg, filter });
const weit = (von: number, bis: number, nahFovDeg: number, filter: 0 | 1): Einstellung =>
  ({ von, bis, weit: true, nahFovDeg, filter });

const EINSTELLUNGEN: Readonly<Record<BodenArt, readonly Einstellung[]>> = {
  total: [
    nah(0, 8, NAH_FOV_DEG, 1),
    weit(11, 16.5, NAH_FOV_DEG, 0),
    nah(19.5, 29, NAH_KORONA_FOV_DEG, 0),
    weit(32, 38, NAH_KORONA_FOV_DEG, 0),
    nah(41, 50, NAH_KORONA_FOV_DEG, 0),
    weit(53, 58, NAH_FOV_DEG, 0),
    nah(61, REGIE_SEKUNDEN, NAH_FOV_DEG, 1),
  ],
  ringfoermig: [
    nah(0, 29.5, NAH_FOV_DEG, 1),
    weit(32, 36, NAH_FOV_DEG, 0),
    nah(38.5, REGIE_SEKUNDEN, NAH_FOV_DEG, 1),
  ],
  partiell: [
    nah(0, 23, NAH_FOV_DEG, 1),
    weit(26, 38, NAH_FOV_DEG, 0),
    nah(41, REGIE_SEKUNDEN, NAH_FOV_DEG, 1),
  ],
};

/** Letzter Zeitpunkt von `ab` in Richtung `bis`, zu dem die Sonne noch hoch genug steht. */
function solangeSonneSteht(ort: Ort, ab: number, bis: number): number {
  const steht = (jd: number): boolean => richtungAmOrt(bodyIndex, ort, jd, 'sun').hoeheDeg >= SONNE_MIN_DEG;
  const schritt = (bis - ab) / 40;
  for (let i = 1; i <= 40; i++) {
    if (steht(ab + i * schritt)) continue;
    let oben = ab + (i - 1) * schritt;
    let unten = ab + i * schritt;
    while (Math.abs(unten - oben) > SEKUNDE / 100) {
      const mitte = (oben + unten) / 2;
      if (steht(mitte)) oben = mitte; else unten = mitte;
    }
    return oben;
  }
  return bis;
}

/** Zeitpunkte der Zeitachse je Art als Paare [s, jd]. */
function zeitpunkte(art: BodenArt, { c2, max, c3 }: Kontakte, start: number, stop: number): [number, number][] {
  if (art === 'partiell' || c2 === null || c3 === null) {
    // Um das Maximum ruhiger als davor und danach.
    const d = 0.15 * Math.min(max - start, stop - max);
    return [[0, start], [25, max - d], [40, max + d], [REGIE_SEKUNDEN, stop]];
  }
  if (art === 'ringfoermig') {
    const innen = Math.min(20 * SEKUNDE, 0.2 * (c3 - c2));
    return [[0, start], [20, c2 - RING_TAGE], [25, c2 + innen], [43, c3 - innen], [48, c3 + RING_TAGE],
      [REGIE_SEKUNDEN, stop]];
  }
  const innen = Math.min(3 * SEKUNDE, 0.15 * (c3 - c2));
  // Die letzten und die ersten Sekunden Sonnenlicht laufen langsam: Der Diamantring steht rund 3 s.
  return [[0, start], [19.8, c2 - DIAMANT_TAGE], [22.3, c2 - STEIN_TAGE], [25.3, c2], [26.5, c2 + innen],
    [43.5, c3 - innen], [44.7, c3], [47.7, c3 + STEIN_TAGE], [50.2, c3 + DIAMANT_TAGE], [REGIE_SEKUNDEN, stop]];
}

/** Steigungen eines monotonen kubischen Verlaufs: innen das gewichtete harmonische Mittel der Nachbarstücke. */
function mitSteigungen(punkte: readonly { s: number; tage: number }[]): BodenPlan['knoten'] {
  const h: number[] = [];
  const m: number[] = [];
  for (let i = 1; i < punkte.length; i++) {
    const a = punkte[i - 1]!;
    const b = punkte[i]!;
    h.push(b.s - a.s);
    m.push((b.tage - a.tage) / (b.s - a.s));
  }
  // Am Rand die Steigung der Parabel durch die drei äußeren Punkte, im Bereich, der streng monoton bleibt.
  const rand = (h0: number, h1: number, m0: number, m1: number): number =>
    Math.min(2 * m0, Math.max(0.5 * m0, ((2 * h0 + h1) * m0 - h0 * m1) / (h0 + h1)));
  const n = m.length;
  return punkte.map((p, i) => {
    let steigung: number;
    if (i === 0) steigung = rand(h[0]!, h[1]!, m[0]!, m[1]!);
    // Zum Ende läuft die Zeit aus, statt aus voller Fahrt anzuhalten.
    else if (i === n) steigung = 0.03 * m[n - 1]!;
    else {
      const w1 = 2 * h[i]! + h[i - 1]!;
      const w2 = h[i]! + 2 * h[i - 1]!;
      steigung = (w1 + w2) / (w1 / m[i - 1]! + w2 / m[i]!);
    }
    return { ...p, steigung };
  });
}

/** Azimut der Zugrichtung des Schattens am Ort, aus dem Zentralpunkt eine Minute vor und nach jd. */
function schattenzug(ort: Ort, jd: number): number | null {
  const a = zentralpunkt(bodyIndex, jd - 60 * SEKUNDE);
  const b = zentralpunkt(bodyIndex, jd + 60 * SEKUNDE);
  if (a === null || b === null) return null;
  const dLaenge = ((b.laengeDeg - a.laengeDeg + 540) % 360) - 180;
  const w = Math.atan2(dLaenge * Math.cos(ort.breiteDeg * GRAD), b.breiteDeg - a.breiteDeg) / GRAD;
  return (w + 360) % 360;
}

function plane(kennung: string): BodenPlan | null {
  const e = ereignisZuKennung(kennung);
  if (e === undefined || !istSonnenfinsternis(e)) return null;
  const b = besterOrt(bodyIndex, dateToJd(new Date(maximumUtcMs(e))));
  const k = b === null ? null : kontakte(bodyIndex, b.ort, b.jd);
  if (b === null || k === null) return null;
  const art: BodenArt = k.c2 === null ? 'partiell' : b.art === 'ringfoermig' ? 'ringfoermig' : 'total';
  const startJd = solangeSonneSteht(b.ort, k.max, k.c1 - RAND_TAGE);
  const stopJd = solangeSonneSteht(b.ort, k.max, k.c4 + RAND_TAGE);
  const punkte = zeitpunkte(art, k, startJd, stopJd);
  const hoehe = (jd: number): number => richtungAmOrt(bodyIndex, b.ort, jd, 'sun').hoeheDeg;
  return {
    kennung, art, ort: b.ort, kontakte: k, startJd, stopJd, dauerSek: REGIE_SEKUNDEN,
    schattenzugDeg: schattenzug(b.ort, k.max), sonneMinDeg: Math.min(hoehe(startJd), hoehe(stopJd)),
    knoten: mitSteigungen(punkte.map(([s, jd]) => ({ s, tage: jd - startJd }))),
    einstellungen: EINSTELLUNGEN[art],
  };
}

const gemerkt = new Map<string, BodenPlan | null>();

/** Ablauf einer Sonnenfinsternis der Ereignisliste, je Kennung einmal gerechnet; sonst null. */
export function bodenPlan(kennung: string): BodenPlan | null {
  let plan = gemerkt.get(kennung);
  if (plan === undefined) {
    plan = plane(kennung);
    gemerkt.set(kennung, plan);
  }
  return plan;
}

/** Stück der Zeitachse, in dem `wert` liegt. */
function stueck(plan: BodenPlan, feld: 's' | 'tage', wert: number): [BodenPlan['knoten'][number], BodenPlan['knoten'][number]] {
  let i = 1;
  while (i < plan.knoten.length - 1 && wert > plan.knoten[i]![feld]) i++;
  return [plan.knoten[i - 1]!, plan.knoten[i]!];
}

/** Hermite-Stück bei u in [0, 1]: Tage seit startJd. */
function tageBei([a, b]: ReturnType<typeof stueck>, u: number): number {
  const h = b.s - a.s;
  const u2 = u * u;
  const u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * a.tage + (u3 - 2 * u2 + u) * h * a.steigung
    + (3 * u2 - 2 * u3) * b.tage + (u3 - u2) * h * b.steigung;
}

/** Uhrzeit zur Sekunde s; außerhalb des Ablaufs gilt sein Rand. */
export function jdZu(plan: BodenPlan, s: number): number {
  if (s <= 0) return plan.startJd;
  if (s >= plan.dauerSek) return plan.stopJd;
  const st = stueck(plan, 's', s);
  return plan.startJd + tageBei(st, (s - st[0].s) / (st[1].s - st[0].s));
}

/** Tempo der Zeitachse bei Sekunde s, in Tagen je Sekunde. */
export function tempoZu(plan: BodenPlan, s: number): number {
  const s1 = Math.min(plan.dauerSek, Math.max(0, s));
  const [a, b] = stueck(plan, 's', s1);
  const h = b.s - a.s;
  const u = (s1 - a.s) / h;
  return (6 * u * (1 - u) * (b.tage - a.tage)) / h
    + (1 - u) * (1 - 3 * u) * a.steigung + u * (3 * u - 2) * b.steigung;
}

/** Sekunde zur Uhrzeit jd, Umkehrung von `jdZu`; außerhalb des Fensters 0 oder dauerSek. */
export function sekundeZu(plan: BodenPlan, jd: number): number {
  if (!(jd > plan.startJd)) return 0;
  if (jd >= plan.stopJd) return plan.dauerSek;
  const tage = jd - plan.startJd;
  const st = stueck(plan, 'tage', tage);
  let u0 = 0;
  let u1 = 1;
  for (let i = 0; i < 40; i++) {
    const u = (u0 + u1) / 2;
    if (tageBei(st, u) < tage) u0 = u; else u1 = u;
  }
  return st[0].s + ((u0 + u1) / 2) * (st[1].s - st[0].s);
}

const mische = (a: number, b: number, t: number): number => a + (b - a) * t;
const begrenzt = (x: number): number => Math.min(1, Math.max(0, x));
/** Weicher Übergang mit stetiger zweiter Ableitung. */
const sanft = (t: number): number => t * t * t * (t * (6 * t - 15) + 10);

/** Lage der Sonne im weiten Bild als Anteil der halben Bildhöhe über der Mitte: tiefe und hohe Sonne, Grenze. */
const SONNE_TIEF = 0.2;
const SONNE_HOCH = 0.6;
const SONNE_GRENZE = 0.74;
/** So weit unter der Mitte darf der Horizont liegen, quer und hochkant; darunter verdeckte ihn die Zeitleiste. */
const HORIZONT = { quer: -0.72, hoch: -0.55 } as const;

/** Weites Bild: Die Sonne steht oben, der Horizont unten, soweit der größte Bildwinkel reicht. */
function weitesBild(sonneDeg: number, seitenverhaeltnis: number, ring: boolean): { fovDeg: number; sonneY: number } {
  const hoch = begrenzt((1 - seitenverhaeltnis) / 0.5);
  const kleinster = ring
    ? mische(WEIT_RING_FOV_DEG.quer, WEIT_RING_FOV_DEG.hoch, hoch)
    : mische(WEIT_FOV_DEG.quer[0], WEIT_FOV_DEG.hoch[0], hoch);
  const groesster = mische(WEIT_FOV_DEG.quer[1], WEIT_FOV_DEG.hoch[1], hoch);
  const horizont = mische(HORIZONT.quer, HORIZONT.hoch, hoch);
  const sonneY = mische(SONNE_TIEF, SONNE_HOCH, begrenzt((sonneDeg - 6) / 34));
  /** Sonnenhöhe, bei der Sonne und Horizont gerade an ihren Plätzen stehen. */
  const passt = (fovDeg: number, y: number): number => {
    const t = Math.tan((fovDeg / 2) * GRAD);
    return (Math.atan(y * t) - Math.atan(horizont * t)) / GRAD;
  };
  if (passt(kleinster, sonneY) >= sonneDeg) return { fovDeg: kleinster, sonneY };
  if (passt(groesster, sonneY) >= sonneDeg) {
    let a = kleinster;
    let b = groesster;
    for (let i = 0; i < 40; i++) {
      const m = (a + b) / 2;
      if (passt(m, sonneY) < sonneDeg) a = m; else b = m;
    }
    return { fovDeg: b, sonneY };
  }
  // Der Bildwinkel reicht nicht: Erst rückt die Sonne zum oberen Rand, dann der Horizont aus dem Bild.
  const t = Math.tan((groesster / 2) * GRAD);
  const y = Math.tan(sonneDeg * GRAD + Math.atan(horizont * t)) / t;
  return { fovDeg: groesster, sonneY: y > 0 && y < SONNE_GRENZE ? y : SONNE_GRENZE };
}

/** Weite 0 (nah) bis 1 (weit), Bildwinkel der Nahaufnahme und Filter bei Sekunde s. */
function einstellungBei(plan: BodenPlan, s: number, ohneFahrt: boolean): { weite: number; nahFovDeg: number; filter: number } {
  const liste = plan.einstellungen;
  let i = 0;
  while (i < liste.length - 1 && s > liste[i]!.bis) i++;
  const b = liste[i]!;
  const a = liste[i - 1] ?? b;
  let t = s >= b.von ? 1 : sanft((s - a.bis) / (b.von - a.bis));
  if (ohneFahrt) t = t < 0.5 ? 0 : 1;
  return {
    weite: mische(a.weit ? 1 : 0, b.weit ? 1 : 0, t),
    nahFovDeg: mische(a.nahFovDeg, b.nahFovDeg, t),
    filter: mische(a.filter, b.filter, t),
  };
}

/**
 * Bild zur Uhrzeit jd: Der Blick folgt der Sonne dieser Uhrzeit, Bildwinkel und
 * Filter der Stelle auf der Zeitachse. Außerhalb des Fensters gelten sie vom
 * Rand; unter den Horizont blickt die Kamera der Sonne nicht nach.
 */
export function bildBei(
  plan: BodenPlan, jd: number, seitenverhaeltnis: number, { ohneFahrt = false }: BildOptionen = {},
): BodenBild {
  const { weite, nahFovDeg, filter } = einstellungBei(plan, sekundeZu(plan, jd), ohneFahrt);
  const sonne = richtungAmOrt(bodyIndex, plan.ort, jd, 'sun');
  const hoehe = Math.max(0, sonne.hoeheDeg);
  const w = weitesBild(hoehe, seitenverhaeltnis, plan.art === 'ringfoermig');
  // Hochkant gilt der Bildwinkel der Nahaufnahme für die Breite und ist enger, sonst bliebe die Sonne klein.
  const breiteDeg = nahFovDeg * (1 - (1 - NAH_HOCH) * begrenzt((1 - seitenverhaeltnis) / 0.5));
  const nahFov = (2 * Math.atan(Math.tan((breiteDeg / 2) * GRAD) / Math.min(1, seitenverhaeltnis))) / GRAD;
  // Im Logarithmus gemischt, damit der Zoom gleichmäßig wirkt; die Sonne wandert dabei stetig im Bild.
  const fovDeg = Math.exp(mische(Math.log(nahFov), Math.log(w.fovDeg), weite));
  const ablage = Math.atan(weite * w.sonneY * Math.tan((fovDeg / 2) * GRAD)) / GRAD;
  return { fovDeg, azimutDeg: sonne.azimutDeg, hoeheDeg: hoehe - ablage, filter };
}

/** Unter diesem Bildwinkel gilt der Filter auch bei eigenem Blick ganz, ab dem zweiten gar nicht. */
const FILTER_FOV_DEG = [7, 20] as const;

/** Sonnenfilter bei eigenem Blick: nah ja, um und in der Totalität nein. */
function filterBei({ art, kontakte: { c2, c3 } }: BodenPlan, jd: number, fovDeg: number): number {
  const nahe = 1 - begrenzt(Math.log(fovDeg / FILTER_FOV_DEG[0]) / Math.log(FILTER_FOV_DEG[1] / FILTER_FOV_DEG[0]));
  if (art !== 'total' || c2 === null || c3 === null) return nahe;
  // 40 bis 20 s vor dem zweiten Kontakt fällt der Filter, nach dem dritten umgekehrt.
  const ausserhalb = Math.max(c2 - jd, jd - c3) / DIAMANT_TAGE;
  return nahe * begrenzt(ausserhalb - 1);
}

/** Bild mit eigenem Blick: Er zählt von der Sonne aus und zieht mit ihr. */
export function bildMitBlick(plan: BodenPlan, jd: number, blick: BodenBlick): BodenBild {
  const sonne = richtungAmOrt(bodyIndex, plan.ort, jd, 'sun');
  return {
    fovDeg: blick.fovDeg,
    azimutDeg: (sonne.azimutDeg + blick.seitDeg + 360) % 360,
    hoeheDeg: Math.min(BLICK_HOEHE_DEG[1], Math.max(BLICK_HOEHE_DEG[0], Math.max(0, sonne.hoeheDeg) + blick.hochDeg)),
    filter: blick.filter ?? filterBei(plan, jd, blick.fovDeg),
  };
}

/** Bild zur Sekunde s des Ablaufs. */
export function bildZu(
  plan: BodenPlan, s: number, seitenverhaeltnis: number, optionen?: BildOptionen,
): BodenBild {
  return bildBei(plan, jdZu(plan, s), seitenverhaeltnis, optionen);
}
