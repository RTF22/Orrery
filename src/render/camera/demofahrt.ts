import type { AppState } from '../../store/types';
import type { Body, Vec3 } from '../../sim/types';
import type { ScaleSettings } from '../../sim/scale';
import type { DemoStation, Paar } from '../../data/demo';
import { scaledPositionAt, scaledRadius } from '../../sim/scale';
import { poleVector } from '../../sim/frames';
import { AU_KM } from '../../sim/orbit';
import { bodies, bodyIndex } from '../../data/index';
import { ELEVATION_GRENZE, begrenze, blickAus, laenge, minus, plus } from './flug';
import type { GezeigtePose } from './flug';

/**
 * Bahnrechnung der Demo: eine endlose Kamerafahrt ohne Schnitt. Je Station ein
 * langsamer Bogen um einen Körper, dazwischen eine Zoom-Schwenk-Bahn
 * (van Wijk und Nuij 2003): herausziehen, hinüberschweben, eintauchen.
 * Alles sind reine Funktionen; Uhr, Reihenfolge und Zustand gehören dem Aufrufer.
 *
 * Winkel zählen hier in Grad wie in data/demo.ts, erst die fertige Lage trägt
 * Bogenmaß.
 */

const GRAD = Math.PI / 180;

/** Beim Abflug einmal festgelegt, damit der Flug bei laufender Zeit in sich stimmig bleibt (abflug). */
export interface Abflug {
  dauerSek: number;
  /** Drehung des Azimuts von hier zum Ziel in Grad, mit Vorzeichen des Drehsinns. */
  drehung: number;
  /** So viele Grad steigt der Flug in seiner Mitte über die Ekliptik; ohne Angabe FLUGHOEHE_GRAD. */
  steigenGrad?: number;
}

/**
 * Anfang oder Ende eines Flugs: entweder eine Station der Demo zum Zeitpunkt
 * `sek` ihres Bogens oder eine feste Lage zu einem Körper, etwa die Ansicht,
 * aus der die Demo beginnt oder zu der sie zurückkehrt.
 */
export type Halt = StationsHalt | FesterHalt;
export interface StationsHalt { art: 'station'; station: DemoStation; sek: number; abflug?: Abflug }
export interface FesterHalt {
  art: 'fest'; refId: string; abstandKm: number;
  hoehe: number; azimut: number; seite: number; neigung: number;
  abflug?: Abflug;
}

/** Kameralage eines Bildes; `fly` und `zielId` gehen in den Store, `bahnen` an SceneHandle.setBahnstaerke. */
export interface DemoLage { fly: AppState['camera']['fly']; zielId: string; bahnen: number; tageProSek: number }

/** Kürzeste und längste Flugdauer in Sekunden, dazwischen SEK_JE_WEG je Einheit der Bahnlänge. */
export const FLUG_MIN_SEK = 7;
export const FLUG_MAX_SEK = 15;
const SEK_JE_WEG = 1.35;
/** Dauer des Rückflugs; nur wenn ein Körper im Weg liegt, darf er länger dauern. */
export const RUECKFLUG_SEK = 3.5;
export const RUECKFLUG_MAX_SEK = 6;
/**
 * Größter Ruck eines Rückflugs: Änderung des Schritts zweier Bilder bei 60
 * Bildern/s in Anteilen des Bezugsabstands. So viel erreichen im Schaubild
 * auch Rückflüge auf freiem Weg (zu den Zwergplaneten).
 */
export const RUECKFLUG_RUCK = 0.06;
/** Bis zu diesem Teil des Rückflugs gleitet das Datum zurück; die Ankunft gilt dann einem ruhenden Ziel. */
const DATUM_ANTEIL = 0.6;
/** Verhältnis von Schwenken zu Zoomen auf der Bahn (ρ bei van Wijk und Nuij). */
const RHO = 1.35;
/** So viele Grad steigt ein Flug in seiner Mitte über die Ekliptik: freie Sicht, kein Weg durch die Sonne. */
const FLUGHOEHE_GRAD = 16;
/** Nach so vielen Sekunden ist der Bogen der verlassenen Station im Flug ausgelaufen. */
const AUSLAUF_SEK = 8;
/** Unter diesem Seitenverhältnis bleibt die Kamera weiter weg, damit der Körper ins Bild passt. */
const SCHMAL_AB = 1.3;
/** Zeitraffer und Bahnlinien einer festen Lage. */
const FEST_TAGE_PRO_SEK = 0.01;
const FEST_BAHNEN = 1;

const misch = (a: number, b: number, t: number): number => a + (b - a) * t;
const imPaar = (p: Paar, t: number): number => misch(p[0], p[1], t);
/** Winkel in −180 … 180. */
const wickle = (grad: number): number => grad - 360 * Math.round(grad / 360);
/** Weicher Anlauf und Auslauf: Geschwindigkeit und Beschleunigung sind an beiden Enden null. */
const weich = (t: number): number => t * t * t * (t * (t * 6 - 15) + 10);
const schmalFaktor = (bild: number): number => (bild < SCHMAL_AB ? (SCHMAL_AB / bild) ** 0.8 : 1);

/** Sekunden, die ein Bogen im Flug noch weiterläuft: erst mit vollem Tempo, dann gleichmäßig langsamer. */
const auslauf = (sek: number): number => {
  const t = Math.min(sek, AUSLAUF_SEK);
  return t - (t * t) / (2 * AUSLAUF_SEK);
};

const saturnPol = bodyIndex.saturn!.physical.pole;
const RINGNORMALE = poleVector(saturnPol.raDeg, saturnPol.decDeg);
/** Höhe der Ringebene des Saturn über der Ekliptik in Richtung `az`. */
const ringHoehe = (az: number): number => Math.atan2(
  -(RINGNORMALE.x * Math.cos(az * GRAD) + RINGNORMALE.y * Math.sin(az * GRAD)), RINGNORMALE.z,
) / GRAD;

/** Lage der Kamera zu einem Blickpunkt, der Abstand logarithmisch. */
interface Bogen { p: Vec3; lnD: number; hoehe: number; azimut: number; seite: number; neigung: number }
const leererBogen = (): Bogen => ({ p: { x: 0, y: 0, z: 0 }, lnD: 0, hoehe: 0, azimut: 0, seite: 0, neigung: 0 });
// Zwischenspeicher, damit je Bild nur die fertige Lage neu entsteht.
const bogenA = leererBogen();
const bogenB = leererBogen();
const ort: Vec3 = { x: 0, y: 0, z: 0 };
const bahn = { laenge: 0, anteil: 0, weite: 0 };

const koerperVon = (h: Halt): string => (h.art === 'fest' ? h.refId : h.station.id);
const tempoVon = (h: Halt): number => (h.art === 'fest' ? FEST_TAGE_PRO_SEK : h.station.tageProSek);
const bahnenVon = (h: Halt): number => (h.art === 'fest' ? FEST_BAHNEN : h.station.bahnen);

/** Der Planet eines Mondes; Planeten und Sonne bleiben sie selbst. */
const planetVon = (id: string): string => {
  const parent = bodyIndex[id]?.parent ?? null;
  return parent === null || parent === 'sun' ? id : parent;
};

/**
 * Ort eines Körpers zum Zeitpunkt jd, ein Mond aber mit seiner Lage zum
 * Planeten von `jdLage`: Gleitet das Datum um Wochen, liefe er sonst in
 * Sekunden viele Male um und risse die Kamera mit.
 */
function ortMitLage(id: string, jd: number, jdLage: number, m: ScaleSettings): Vec3 {
  const planet = planetVon(id);
  if (jd === jdLage || planet === id) return scaledPositionAt(id, bodyIndex, jd, m);
  const mond = minus(scaledPositionAt(id, bodyIndex, jdLage, m), scaledPositionAt(planet, bodyIndex, jdLage, m));
  return plus(scaledPositionAt(planet, bodyIndex, jd, m), mond);
}

/** Bogen eines Halts `x` Sekunden nach dessen Zeitpunkt; vor Beginn und nach Ende läuft er gleichmäßig weiter. */
function berechneBogen(
  h: Halt, x: number, jd: number, m: ScaleSettings, bild: number, aus: Bogen, jdLage: number = jd,
): void {
  aus.p = ortMitLage(koerperVon(h), jd, jdLage, m);
  if (h.art === 'fest') {
    aus.lnD = Math.log(h.abstandKm);
    aus.hoehe = h.hoehe; aus.azimut = h.azimut; aus.seite = h.seite; aus.neigung = h.neigung;
    return;
  }
  const s = h.station;
  const k = (h.sek + x) / s.dauerSek;
  const schmal = schmalFaktor(bild);
  const einheit = s.system
    ? laenge(scaledPositionAt('neptune', bodyIndex, jd, m))
    : scaledRadius(bodyIndex[s.id]!, m);
  const sonne = s.id === 'sun' ? 0 : Math.atan2(-aus.p.y, -aus.p.x) / GRAD;
  // Begrenzt, damit ein überlanger Halt weder in den Körper noch ins Leere läuft.
  aus.lnD = Math.log(einheit * schmal)
    + misch(Math.log(s.abstand[0]), Math.log(s.abstand[1]), begrenze(k, -1, 2));
  aus.azimut = sonne + imPaar(s.azimut, k);
  aus.hoehe = imPaar(s.hoehe, k) + (s.ring ? ringHoehe(aus.azimut) : 0);
  aus.seite = imPaar(s.seite, k) / schmal;
  aus.neigung = imPaar(s.neigung, k);
}

/**
 * Zoom-Schwenk-Bahn von Weite w0 zu w1 über die Strecke `weg`: Länge der Bahn,
 * dazu Anteil des Wegs und Weite an der Stelle k. Ergebnis in `bahn`.
 */
function berechneBahn(weg: number, w0: number, w1: number, k: number): void {
  if (weg < 1e-6 * w0) {
    bahn.laenge = Math.abs(Math.log(w1 / w0)) / RHO;
    bahn.anteil = k;
    bahn.weite = w0 * (w1 / w0) ** k;
    return;
  }
  const r2 = RHO * RHO;
  const b0 = (w1 * w1 - w0 * w0 + r2 * r2 * weg * weg) / (2 * w0 * r2 * weg);
  const b1 = (w1 * w1 - w0 * w0 - r2 * r2 * weg * weg) / (2 * w1 * r2 * weg);
  // asinh statt ln(√(b²+1) − b): Bei großem b löschten sich die Terme aus.
  const r0 = -Math.asinh(b0);
  const r1 = -Math.asinh(b1);
  const r = misch(r0, r1, k);
  bahn.laenge = (r1 - r0) / RHO;
  bahn.anteil = begrenze(w0 / r2 * (Math.cosh(r0) * Math.tanh(r) - Math.sinh(r0)) / weg, 0, 1);
  bahn.weite = w0 * Math.cosh(r0) / Math.cosh(r);
}

/**
 * Abstand zu Körpern im Flug, in Radien: Unter `ab` lenkt die Bahn aus und
 * bleibt über `mindest`. Die Stationen liegen weiter draußen, nur drei Bögen
 * reichen knapp hinein: Der am Saturn endet deshalb bei 2,7524 statt 2,75
 * Radien, die an Mars und Jupiter lenken erst im Auslauf nach dem Abflug aus.
 */
const FREIRAUM = { mindest: 1.3, ab: 1.7 };
/** Bei Ringträgern zählt der Außenrand der Ringe, so führt kein Weg durch sie hindurch. */
const FREIRAUM_RING = { mindest: 1.035, ab: 1.19 };
/** Bis zu diesem Teil der Bahn setzt das Ausweichen an einer festen Lage erst ein: Sie darf näher liegen. */
const EINSATZ = 0.1;

interface Hindernis { body: Body; mindest: number; ab: number }
const hindernis = (body: Body): Hindernis => {
  const ring = (body.appearance.rings?.outerKm ?? 0) / body.physical.radiusKm;
  return {
    body,
    mindest: Math.max(FREIRAUM.mindest, ring * FREIRAUM_RING.mindest),
    ab: Math.max(FREIRAUM.ab, ring * FREIRAUM_RING.ab),
  };
};
/** Sonne und Sonnenumläufer, je mit ihren Monden und der Reichweite der äußersten Mondbahn in echten km. */
const SYSTEME = bodies.filter((b) => b.parent === null || b.parent === 'sun').map((b) => {
  const monde = bodies.filter((k) => k.parent === b.id && b.parent !== null);
  return {
    kopf: hindernis(b), monde: monde.map(hindernis),
    reichweiteKm: Math.max(0, ...monde.map((k) => 1.1 * k.orbit!.a * (1 + k.orbit!.e) * AU_KM)),
  };
});

/**
 * Schiebt `ort` von einem nahen Körper weg und liefert den Abstand davor. Die
 * Kennlinie geht bei `ab` ohne Knick in den ungestörten Weg über.
 */
function weicheKoerper(
  ort: Vec3, h: Hindernis, jd: number, jdLage: number, m: ScaleSettings, staerke: number,
): number {
  const p = ortMitLage(h.body.id, jd, jdLage, m);
  const x = ort.x - p.x;
  const y = ort.y - p.y;
  const z = ort.z - p.z;
  const d = Math.hypot(x, y, z);
  const r = scaledRadius(h.body, m);
  if (d >= h.ab * r || d === 0) return d;
  const soll = r * (h.mindest + (h.ab - h.mindest) * (d / (h.ab * r)) ** (h.ab / (h.ab - h.mindest)));
  const k = 1 + staerke * (soll / d - 1);
  ort.x = p.x + x * k;
  ort.y = p.y + y * k;
  ort.z = p.z + z * k;
  return d;
}

/** Stärke des Ausweichens an der Stelle e, gezählt ab diesem Ende des Flugs. */
const einsatz = (h: Halt, e: number): number => (h.art === 'fest' ? weich(Math.min(1, e / EINSATZ)) : 1);

/** Hält `ort` von allen Körpern frei; Monde nur in Reichweite ihres Planeten, an ihrer Lage von `jdLage`. */
function weicheAus(ort: Vec3, jd: number, jdLage: number, m: ScaleSettings, staerke: number): void {
  if (staerke <= 0) return;
  for (const s of SYSTEME) {
    const d = weicheKoerper(ort, s.kopf, jd, jdLage, m, staerke);
    if (d > s.reichweiteKm * m.sizeScale) continue;
    for (const mond of s.monde) weicheKoerper(ort, mond, jd, jdLage, m, staerke);
  }
}

/** Verschiebt `ort` vom Blickpunkt zur Kamera im Abstand `dist`. */
function zurKamera(ort: Vec3, dist: number, b: Bogen): void {
  const c = Math.cos(b.hoehe * GRAD);
  ort.x += dist * c * Math.cos(b.azimut * GRAD);
  ort.y += dist * c * Math.sin(b.azimut * GRAD);
  ort.z += dist * Math.sin(b.hoehe * GRAD);
}

/** Fertige Lage an der Stelle `ort`, relativ zum Körper `refId` bei `ref`; ohne Rollen. */
function lageAus(b: Bogen, ref: Vec3, refId: string, bahnen: number, tageProSek: number): DemoLage {
  return {
    fly: {
      refId, x: ort.x - ref.x, y: ort.y - ref.y, z: ort.z - ref.z,
      yaw: (b.azimut + b.seite) * GRAD + Math.PI,
      pitch: begrenze((b.neigung - b.hoehe) * GRAD, -ELEVATION_GRENZE, ELEVATION_GRENZE),
    },
    zielId: refId, bahnen, tageProSek,
  };
}

/** Lage `x` Sekunden nach dem Zeitpunkt des Halts. `bild` ist überall das Seitenverhältnis Breite zu Höhe. */
export function stationsLage(s: Halt, x: number, jd: number, m: ScaleSettings, bild: number): DemoLage {
  const a = bogenA;
  berechneBogen(s, x, jd, m, bild, a);
  ort.x = a.p.x; ort.y = a.p.y; ort.z = a.p.z;
  zurKamera(ort, Math.exp(a.lnD), a);
  // Im Maßstab „kompakt“ reichen Mondbahnen bis zu den Nachbarplaneten.
  weicheAus(ort, jd, jd, m, einsatz(s, 0));
  return lageAus(a, a.p, koerperVon(s), bahnenVon(s), tempoVon(s));
}

/** Dauer eines Flugs in Sekunden nach der Länge seiner Bahn. */
export function flugDauer(von: Halt, nach: Halt, jd: number, m: ScaleSettings, bild: number): number {
  berechneBogen(von, 0, jd, m, bild, bogenA);
  berechneBogen(nach, -auslauf(AUSLAUF_SEK), jd, m, bild, bogenB);
  berechneBahn(laenge(minus(bogenB.p, bogenA.p)), Math.exp(bogenA.lnD), Math.exp(bogenB.lnD), 1);
  return begrenze(bahn.laenge * SEK_JE_WEG, FLUG_MIN_SEK, FLUG_MAX_SEK);
}

/**
 * Halt mit festgelegtem Flug nach `nach`, einmal beim Abflug aufzurufen.
 * Ohne diese Festlegung nähme flugLage in jedem Bild den gerade kürzeren
 * Drehsinn; liegen Start und Ziel fast gegenüber, spränge die Kamera beim
 * Wechsel. `dauerSek` ersetzt die Dauer nach Bahnlänge (Rückflug).
 */
export function abflug(
  von: Halt, nach: Halt, jd: number, m: ScaleSettings, bild: number,
  dauerSek: number = flugDauer(von, nach, jd, m, bild),
): Halt {
  berechneBogen(von, 0, jd, m, bild, bogenA);
  berechneBogen(nach, -auslauf(dauerSek), jd, m, bild, bogenB);
  return { ...von, abflug: { dauerSek, drehung: wickle(bogenB.azimut - bogenA.azimut) } };
}

/**
 * Lage im Flug an der Stelle x in 0 … 1 seiner Dauer. Die Bögen beider Halte
 * laufen weiter, deshalb gibt es an den Nahtstellen keinen Ruck: x = 0 ist
 * stationsLage(von, 0), x = 1 ist stationsLage(nach, 0). Gleitet das Datum im
 * Rückflug, nennt `jdZiel` sein Ende: Ein Mond als Ziel wird dann schon an
 * seiner Lage von diesem Tag angeflogen.
 */
export function flugLage(
  von: Halt, nach: Halt, x: number, jd: number, m: ScaleSettings, bild: number, jdZiel: number = jd,
): DemoLage {
  return fliege(von, nach, x, jd, m, bild, jdZiel, true);
}

function fliege(
  von: Halt, nach: Halt, x: number, jd: number, m: ScaleSettings, bild: number, jdZiel: number, ausweichen: boolean,
): DemoLage {
  const dauer = von.abflug?.dauerSek ?? flugDauer(von, nach, jd, m, bild);
  const t = begrenze(x, 0, 1);
  const e = weich(t);
  const a = bogenA;
  const b = bogenB;
  berechneBogen(von, auslauf(t * dauer), jd, m, bild, a);
  berechneBogen(nach, -auslauf((1 - t) * dauer), jd, m, bild, b, jdZiel);
  const wx = b.p.x - a.p.x;
  const wy = b.p.y - a.p.y;
  const wz = b.p.z - a.p.z;
  berechneBahn(Math.hypot(wx, wy, wz), Math.exp(a.lnD), Math.exp(b.lnD), e);
  const u = bahn.anteil;
  ort.x = a.p.x + wx * u;
  ort.y = a.p.y + wy * u;
  ort.z = a.p.z + wz * u;
  // Solange der Mond noch nicht an seiner Ziellage steht, zählt die Kamera ab dem Planeten.
  const zielId = jd === jdZiel ? koerperVon(nach) : planetVon(koerperVon(nach));
  const refId = u < 0.5 ? koerperVon(von) : zielId;
  const ref = u < 0.5 ? a.p : zielId === koerperVon(nach) ? b.p : scaledPositionAt(zielId, bodyIndex, jd, m);

  const vorgabe = von.abflug?.drehung ?? 0;
  const drehung = vorgabe + wickle(b.azimut - a.azimut - vorgabe);
  const hoehe = misch(a.hoehe, b.hoehe, e);
  // Nahe dem Pol entfällt der Anstieg, sonst kippte die Kamera darüber hinweg.
  const steigen = (von.abflug?.steigenGrad ?? FLUGHOEHE_GRAD) * Math.sin(Math.PI * e) * begrenze((85 - hoehe) / 30, 0, 1);
  a.azimut += drehung * e;
  a.hoehe = hoehe + steigen;
  a.seite = misch(a.seite, b.seite, e);
  a.neigung = misch(a.neigung, b.neigung, e);
  zurKamera(ort, bahn.weite, a);
  if (ausweichen) weicheAus(ort, jd, jdZiel, m, einsatz(von, e) * einsatz(nach, 1 - e));
  return lageAus(
    a, ref, refId, misch(bahnenVon(von), bahnenVon(nach), e),
    Math.exp(misch(Math.log(tempoVon(von)), Math.log(tempoVon(nach)), e)),
  );
}

/** Größter Ruck eines Rückflugs in RUECKFLUG_SEK, wie bei RUECKFLUG_RUCK gezählt. */
function groessterRuck(
  von: Halt, nach: Halt, jd: number, m: ScaleSettings, bild: number, ausweichen: boolean,
): number {
  const n = Math.round(RUECKFLUG_SEK * 60);
  let ruck = 0;
  let vor1: DemoLage['fly'] | null = null;
  let vor2: DemoLage['fly'] | null = null;
  for (let k = 0; k <= n; k++) {
    const { fly } = fliege(von, nach, k / n, jd, m, bild, jd, ausweichen);
    // Über den Wechsel des Bezugskörpers hinweg sind die Lagen nicht vergleichbar.
    if (vor1 !== null && vor2 !== null && vor2.refId === fly.refId) {
      ruck = Math.max(ruck, Math.hypot(
        fly.x - 2 * vor1.x + vor2.x, fly.y - 2 * vor1.y + vor2.y, fly.z - 2 * vor1.z + vor2.z,
      ) / laenge(fly));
    }
    vor2 = vor1;
    vor1 = fly;
  }
  return ruck;
}

/** Flughöhen, die ein Rückflug der Reihe nach versucht, wenn ein Körper im Weg liegt. */
const AUSWEICHHOEHEN = [32, 48, -20];

/**
 * Abflug für den Rückflug: RUECKFLUG_SEK auf freiem Weg. Liegt ein Körper im
 * Weg, etwa der Planet vor seinem Mond, lenkte die Kamera in dieser Zeit
 * ruckartig aus. Dann führt der Flug höher oder tiefer vorbei und dauert so
 * lange, wie der verbleibende Ruck verlangt, höchstens RUECKFLUG_MAX_SEK.
 */
export function rueckflug(von: Halt, nach: Halt, jd: number, m: ScaleSettings, bild: number): Halt {
  const start = abflug(von, nach, jd, m, bild, RUECKFLUG_SEK);
  let ruck = groessterRuck(start, nach, jd, m, bild, true);
  if (ruck <= RUECKFLUG_RUCK) return start;
  // In echten Größen ist schon der freie Weg bewegter; nur das Ausweichen zählt.
  const grenze = Math.max(RUECKFLUG_RUCK, 1.05 * groessterRuck(start, nach, jd, m, bild, false));
  let steigenGrad = FLUGHOEHE_GRAD;
  for (const hoehe of AUSWEICHHOEHEN) {
    if (ruck <= grenze) break;
    const neu = groessterRuck({ ...start, abflug: { ...start.abflug!, steigenGrad: hoehe } }, nach, jd, m, bild, true);
    if (neu < ruck) { ruck = neu; steigenGrad = hoehe; }
  }
  // Bei gleicher Bahn fällt der Ruck mit dem Quadrat der Dauer.
  const dauerSek = begrenze(RUECKFLUG_SEK * Math.sqrt(ruck / grenze), RUECKFLUG_SEK, RUECKFLUG_MAX_SEK);
  return { ...start, abflug: { ...abflug(von, nach, jd, m, bild, dauerSek).abflug!, steigenGrad } };
}

/** Datum an der Stelle x des Rückflugs: gleitet weich und steht vor der Ankunft genau auf `jdNach`. */
export function rueckflugDatum(jdVon: number, jdNach: number, x: number): number {
  return x >= DATUM_ANTEIL ? jdNach : misch(jdVon, jdNach, weich(Math.max(0, x) / DATUM_ANTEIL));
}

/**
 * Fester Halt an der Umlaufansicht des Nutzers, dem Ziel des Rückflugs: der
 * Modus `attached` und die Übersicht im Modus `free` um die Sonne, die im
 * Ursprung ruht. Alle anderen Ansichten hängen nicht mit festem Abstand und
 * Winkel an einem Körper und ergeben null; der Aufrufer stellt sie ohne Flug
 * wieder her.
 */
export function haltAusKamera(k: AppState['camera']): Halt | null {
  if (k.mode !== 'attached' && !(k.mode === 'free' && k.targetId === 'sun')) return null;
  return {
    art: 'fest', refId: k.targetId, abstandKm: k.distance,
    // Dieselbe Grenze wie in targetFor (controller.ts).
    hoehe: begrenze(k.elevation, -ELEVATION_GRENZE, ELEVATION_GRENZE) / GRAD,
    azimut: k.azimuth / GRAD, seite: 0, neigung: 0,
  };
}

/**
 * Fester Halt genau an der gezeigten Kameralage (letztePose in controller.ts),
 * gleich in welchem Modus: Hier beginnt die Demo aus der Ruhe und der Rückflug
 * mitten aus einem Flug. Blickt die Kamera nicht auf `refId`, steckt der Rest
 * in `seite` und `neigung`.
 */
export function haltAusPose(pose: GezeigtePose, refId: string, m: ScaleSettings): Halt {
  const v = minus(pose.positionKm, scaledPositionAt(refId, bodyIndex, pose.jd, m));
  const abstandKm = Math.max(laenge(v), 1);
  const hoehe = Math.asin(begrenze(v.z / abstandKm, -1, 1)) / GRAD;
  const azimut = Math.atan2(v.y, v.x) / GRAD;
  const blick = blickAus(pose.blick);
  return {
    art: 'fest', refId, abstandKm, hoehe, azimut,
    seite: wickle(blick.yaw / GRAD - azimut - 180), neigung: blick.pitch / GRAD + hoehe,
  };
}
