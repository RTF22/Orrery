import type { AppState } from '../../store/types';
import type { Body, Vec3 } from '../../sim/types';
import type { ScaleSettings } from '../../sim/scale';
import type { DemoStation, Paar } from '../../data/demo';
import { scaledPositionAt, scaledRadius } from '../../sim/scale';
import { poleVector } from '../../sim/frames';
import { AU_KM } from '../../sim/orbit';
import { bodies, bodyIndex } from '../../data/index';
import { ELEVATION_GRENZE, begrenze, blickAus, laenge, minus } from './flug';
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

/** Bogen eines Halts `x` Sekunden nach dessen Zeitpunkt; vor Beginn und nach Ende läuft er gleichmäßig weiter. */
function berechneBogen(h: Halt, x: number, jd: number, m: ScaleSettings, bild: number, aus: Bogen): void {
  aus.p = scaledPositionAt(koerperVon(h), bodyIndex, jd, m);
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
 * bleibt über `mindest`. Alle Stationen liegen samt Auslauf weiter draußen.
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
function weicheKoerper(ort: Vec3, h: Hindernis, jd: number, m: ScaleSettings, staerke: number): number {
  const p = scaledPositionAt(h.body.id, bodyIndex, jd, m);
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

/** Hält `ort` von allen Körpern frei; Monde nur in Reichweite ihres Planeten. */
function weicheAus(ort: Vec3, jd: number, m: ScaleSettings, staerke: number): void {
  if (staerke <= 0) return;
  for (const s of SYSTEME) {
    const d = weicheKoerper(ort, s.kopf, jd, m, staerke);
    if (d > s.reichweiteKm * m.sizeScale) continue;
    for (const mond of s.monde) weicheKoerper(ort, mond, jd, m, staerke);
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
  weicheAus(ort, jd, m, einsatz(s, 0));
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
 * stationsLage(von, 0), x = 1 ist stationsLage(nach, 0).
 */
export function flugLage(von: Halt, nach: Halt, x: number, jd: number, m: ScaleSettings, bild: number): DemoLage {
  const dauer = von.abflug?.dauerSek ?? flugDauer(von, nach, jd, m, bild);
  const t = begrenze(x, 0, 1);
  const e = weich(t);
  const a = bogenA;
  const b = bogenB;
  berechneBogen(von, auslauf(t * dauer), jd, m, bild, a);
  berechneBogen(nach, -auslauf((1 - t) * dauer), jd, m, bild, b);
  const wx = b.p.x - a.p.x;
  const wy = b.p.y - a.p.y;
  const wz = b.p.z - a.p.z;
  berechneBahn(Math.hypot(wx, wy, wz), Math.exp(a.lnD), Math.exp(b.lnD), e);
  const u = bahn.anteil;
  ort.x = a.p.x + wx * u;
  ort.y = a.p.y + wy * u;
  ort.z = a.p.z + wz * u;
  const ref = u < 0.5 ? a.p : b.p;
  const refId = koerperVon(u < 0.5 ? von : nach);

  const vorgabe = von.abflug?.drehung ?? 0;
  const drehung = vorgabe + wickle(b.azimut - a.azimut - vorgabe);
  const hoehe = misch(a.hoehe, b.hoehe, e);
  // Nahe dem Pol entfällt der Anstieg, sonst kippte die Kamera darüber hinweg.
  const steigen = FLUGHOEHE_GRAD * Math.sin(Math.PI * e) * begrenze((85 - hoehe) / 30, 0, 1);
  a.azimut += drehung * e;
  a.hoehe = hoehe + steigen;
  a.seite = misch(a.seite, b.seite, e);
  a.neigung = misch(a.neigung, b.neigung, e);
  zurKamera(ort, bahn.weite, a);
  weicheAus(ort, jd, m, einsatz(von, e) * einsatz(nach, 1 - e));
  return lageAus(
    a, ref, refId, misch(bahnenVon(von), bahnenVon(nach), e),
    Math.exp(misch(Math.log(tempoVon(von)), Math.log(tempoVon(nach)), e)),
  );
}

/**
 * Fester Halt an der Umlaufansicht des Nutzers, dem Ziel des Rückflugs. Nur der
 * Modus `attached` hängt mit festem Abstand und Winkel an seinem Körper; alle
 * anderen Modi ergeben null, der Aufrufer stellt sie ohne Flug wieder her.
 */
export function haltAusKamera(k: AppState['camera']): Halt | null {
  if (k.mode !== 'attached') return null;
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
