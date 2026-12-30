import type { BodyIndex, Vec3 } from './types';
import { positionAt } from './orbit';
import { lichtlaufzeitTage } from './time';
import { ERDE_ABPLATTUNG, ERDE_AEQUATORRADIUS_KM, erdAchsenEkliptik, inErdfestMit, type ErdAchsen } from './erde';
import { bisektion, goldenerSchnitt } from './suche';
import { laenge, mal, minus, normiertGeteilt, plus, punkt } from './vektor';

/**
 * Geometrie der Sonnenfinsternis: Schattenachse, Zentralpunkt auf der Erde,
 * Zeitpunkt der größten Finsternis und Fenster des Halbschattens. Rein
 * geozentrisch/heliozentrisch aus `positionAt`, ohne Renderer, ohne `three`
 * und ohne Import aus `src/data/**`; der Aufrufer übergibt den `BodyIndex`
 * (wie bei `positionAt` und in `sim/finsternis.ts`).
 *
 * Schattenachse: Die Sonne ruht im Ursprung des heliozentrischen Rahmens, ihr
 * Licht läuft geradlinig von dort. Der Schatten, der zur Uhrzeit jd die Erde
 * trifft, stammt vom Mond zur Zeit jd − |Mond − Erde|/c (Lichtlaufzeit des
 * Schattenwerfers zum Empfänger). Die Achse läuft vom Ursprung durch diese
 * verzögerte Mondmitte; sie zeigt von der Sonne weg.
 *
 * gamma ist der kleinste Abstand der Achse vom Erdmittelpunkt in
 * Äquatorradien, positiv, wenn die Achse nördlich des Erdmittelpunkts
 * (Richtung des Nordpols des Datums) verläuft. Für gamma und den Halbschatten
 * gilt die Erde als Kugel mit dem Äquatorradius, für den Zentralpunkt als
 * WGS84-Ellipsoid (Konvention des NASA-Katalogs von Espenak und Meeus).
 *
 * Zeitskalen: Alle `jd` der Schnittstelle sind die Uhrzeit der Anwendung
 * (UTC) wie bei `positionAt`; die Bahnen rechnen darin in TT, die
 * Erdrotation in UT. Die Kanonzeiten des NASA-Katalogs sind TD (= TT) und
 * werden von Aufrufern mit `utcAusTt` umgerechnet.
 *
 * Genauigkeit gegen den Kanon (acht Finsternisse 1999–2030): Zeitpunkt der
 * größten Finsternis ±2 min, gamma ±0,005, Ort ±50 km. Ohne Mondprofil und
 * ohne Grenzlinien: Der Kernschatten ist ein Kegel um die Mondmitte.
 */

/** Schattenachse zu einer Uhrzeit. */
export interface Schattenachse {
  /** Mondmitte zur verzögerten Zeit, heliozentrisch, km (Ekliptik J2000). */
  mond: Vec3;
  /** Einheitsvektor der Achse, von der Sonne weg. */
  richtung: Vec3;
  /** Kleinster Abstand der Achse von der Erdmitte in Äquatorradien, positiv nördlich. */
  gamma: number;
}

export type Sonnenfinsternisart = 'total' | 'ringfoermig' | 'partiell' | 'keine';

/** Punkt, an dem die Schattenachse die Erde trifft (geodätische Breite, Länge östlich). */
export interface Zentralpunkt {
  breiteDeg: number;
  laengeDeg: number;
  art: 'total' | 'ringfoermig';
}

export interface GroessteFinsternis {
  /** Zeitpunkt der größten Finsternis, Uhrzeit (UTC). */
  jd: number;
  gamma: number;
  art: Sonnenfinsternisart;
  /** Zentralpunkt zum Zeitpunkt der größten Finsternis, bei partiellen oder fehlenden Finsternissen null. */
  ort: Zentralpunkt | null;
}

const GRAD = Math.PI / 180;

/** Halbe Breite des Suchfensters der größten Finsternis, in Tagen. */
const SUCHFENSTER_TAGE = 0.25;

/** Halbe Breite des Fensters für die Grenzen des Halbschattens, in Tagen. */
const HALBSCHATTEN_FENSTER_TAGE = 0.3;

/** Zielgenauigkeit von goldenem Schnitt und Bisektion, in Tagen (≈ 1 s). */
const GENAUIGKEIT_TAGE = 1e-5;

/** Radien von Sonne und Mond aus dem `BodyIndex`, km. */
export function radien(index: BodyIndex): { sonne: number; mond: number } {
  const sonne = index['sun'];
  const mond = index['moon'];
  if (!sonne) throw new Error("Sonnenradius nicht verfügbar: 'sun' fehlt im BodyIndex");
  if (!mond) throw new Error("Mondradius nicht verfügbar: 'moon' fehlt im BodyIndex");
  return { sonne: sonne.physical.radiusKm, mond: mond.physical.radiusKm };
}

/** Mondmitte zur um die Lichtlaufzeit Mond–Erde verzögerten Zeit; `erde` ist die Erdmitte zur Uhrzeit jd. */
export function verzoegerterMond(index: BodyIndex, jd: number, erde: Vec3): Vec3 {
  const mondJetzt = positionAt('moon', index, jd);
  return positionAt('moon', index, jd - lichtlaufzeitTage(laenge(minus(mondJetzt, erde))));
}

/** Rohgeometrie eines Zeitpunkts: Achse samt Erdposition und Lotfußpunkt. */
interface Lage {
  achse: Schattenachse;
  erde: Vec3;
  /** Vektor von der Erdmitte zum nächsten Achsenpunkt, km. */
  lot: Vec3;
  /** Abstand des Lotfußpunkts hinter der Mondmitte (Achsenrichtung), km. */
  hinterMond: number;
  /** Erdfester Rahmen zur Uhrzeit, einmal je Lage gerechnet. */
  achsen: ErdAchsen;
}

function lageAt(index: BodyIndex, jd: number): Lage {
  const erde = positionAt('earth', index, jd);
  const mond = verzoegerterMond(index, jd, erde);
  const richtung = normiertGeteilt(mond);
  const p = minus(erde, mond);
  const s = punkt(p, richtung);
  const lotfuss = plus(mond, mal(richtung, s));
  const lot = minus(lotfuss, erde);
  const achsen = erdAchsenEkliptik(jd);
  const nordpol = achsen.nordpol;
  const vorzeichen = punkt(lot, nordpol) < 0 ? -1 : 1;
  return {
    achse: { mond, richtung, gamma: (vorzeichen * laenge(lot)) / ERDE_AEQUATORRADIUS_KM },
    erde,
    lot,
    hinterMond: s,
    achsen,
  };
}

/** Schattenachse zur Uhrzeit jd (UTC), mit Lichtlaufzeit zwischen Mond und Erde. */
export function schattenachse(index: BodyIndex, jd: number): Schattenachse {
  return lageAt(index, jd).achse;
}

/** Zentralpunkt aus einer bereits berechneten Lage, oder null. */
function zentralpunktAus(index: BodyIndex, lage: Lage): Zentralpunkt | null {
  const { mond, richtung } = lage.achse;
  const o = inErdfestMit(minus(mond, lage.erde), lage.achsen);
  const d = inErdfestMit(richtung, lage.achsen);
  const a = ERDE_AEQUATORRADIUS_KM;
  const k = 1 - ERDE_ABPLATTUNG;
  // Ellipsoid auf eine Kugel strecken: z-Achse durch (1 − f) teilen.
  const o2 = { x: o.x, y: o.y, z: o.z / k };
  const d2 = { x: d.x, y: d.y, z: d.z / k };
  const qa = punkt(d2, d2);
  const qb = punkt(o2, d2);
  const qc = punkt(o2, o2) - a * a;
  const diskriminante = qb * qb - qa * qc;
  if (diskriminante < 0) return null;
  const t = (-qb - Math.sqrt(diskriminante)) / qa;
  if (t <= 0) return null;
  const pos = plus(o, mal(d, t));
  const breite = Math.atan2(pos.z, k * k * Math.hypot(pos.x, pos.y)) / GRAD;
  let laengeDeg = Math.atan2(pos.y, pos.x) / GRAD;
  if (laengeDeg <= -180) laengeDeg += 360;
  // Länge des Kernschattenkegels von der Mondmitte bis zur Spitze.
  const r = radien(index);
  const kegelLaenge = (r.mond * laenge(mond)) / (r.sonne - r.mond);
  return { breiteDeg: breite, laengeDeg, art: t < kegelLaenge ? 'total' : 'ringfoermig' };
}

/** Punkt, an dem die Schattenachse die Erde (Ellipsoid) trifft, oder null. */
export function zentralpunkt(index: BodyIndex, jd: number): Zentralpunkt | null {
  return zentralpunktAus(index, lageAt(index, jd));
}

/** Überschuss des Achsenabstands über die Berührung des Halbschattens, km; negativ heißt „berührt“. */
function halbschattenUeberschuss(index: BodyIndex, jd: number): number {
  const lage = lageAt(index, jd);
  const r = radien(index);
  const halbschattenRadius = r.mond + ((r.sonne + r.mond) * lage.hinterMond) / laenge(lage.achse.mond);
  return laenge(lage.lot) - (ERDE_AEQUATORRADIUS_KM + halbschattenRadius);
}

/** Minimum von |gamma| im Fenster jd0 ± SUCHFENSTER_TAGE per goldenem Schnitt. */
function minimumGamma(index: BodyIndex, jd0: number): number {
  const f = (jd: number) => Math.abs(lageAt(index, jd).achse.gamma);
  return goldenerSchnitt(f, jd0 - SUCHFENSTER_TAGE, jd0 + SUCHFENSTER_TAGE, GENAUIGKEIT_TAGE);
}

/**
 * Größte Finsternis nahe jdNaeherung: Minimum von |gamma| im Fenster
 * ± 0,25 d; die Näherung muss also innerhalb von ± 0,25 d des Maximums
 * liegen, sonst liefert die Suche ein Randminimum. Die Art folgt dem Zentralpunkt; trifft die Achse die Erde nicht,
 * ist sie partiell, wenn der Halbschatten die Erde berührt, sonst „keine“.
 */
export function groessteFinsternis(index: BodyIndex, jdNaeherung: number): GroessteFinsternis {
  const jd = minimumGamma(index, jdNaeherung);
  const lage = lageAt(index, jd);
  const ort = zentralpunktAus(index, lage);
  let art: Sonnenfinsternisart;
  if (ort) art = ort.art;
  else art = halbschattenUeberschuss(index, jd) < 0 ? 'partiell' : 'keine';
  return { jd, gamma: lage.achse.gamma, art, ort };
}

/**
 * Zeitfenster, in dem der Halbschatten die Erde (Kugel mit Äquatorradius)
 * berührt: Beginn und Ende der partiellen Phase irgendwo auf der Erde.
 * Berührt er sie zum Zeitpunkt jdMaximum nicht, null. Das Suchfenster
 * ± 0,3 d um das Maximum liegt für Erde und Mond stets außerhalb der
 * Berührung (die partielle Phase dauert höchstens rund 6 h).
 */
export function halbschattenFenster(index: BodyIndex, jdMaximum: number): { beginn: number; ende: number } | null {
  if (halbschattenUeberschuss(index, jdMaximum) >= 0) return null;
  const grenze = (aussen: number): number => bisektion(
    (jd) => halbschattenUeberschuss(index, jd) < 0, jdMaximum, aussen, GENAUIGKEIT_TAGE,
  );
  return {
    beginn: grenze(jdMaximum - HALBSCHATTEN_FENSTER_TAGE),
    ende: grenze(jdMaximum + HALBSCHATTEN_FENSTER_TAGE),
  };
}

/** Größter Winkel zwischen Mond und Sonne (geozentrisch), bei dem eine Sonnenfinsternis möglich bleibt, Grad. */
const NEUMOND_WINKEL_MAX_DEG = 2;

/**
 * Schnellabweisung für die Suche in `render/finsternisgebiet.ts` und die Linie
 * in `render/zentrallinie.ts`: false, wenn der Mond am Anfang und am
 * Ende des Fensters geozentrisch mehr als 2° von der Sonne entfernt steht.
 * Eine Sonnenfinsternis braucht Neumond; Halbschatten und Erdparallaxe
 * bleiben unter rund 1,6°. Der Mond bewegt sich relativ zur Sonne rund
 * 0,55° je Stunde, in vier Stunden also höchstens rund 2,2°; ein Fenster mit
 * beiden Rändern über 2° kann daher keinen Neumond enthalten.
 */
export function sonnenfinsternisMoeglich(index: BodyIndex, jdVon: number, jdBis: number): boolean {
  const winkelDeg = (jd: number): number => {
    const erde = positionAt('earth', index, jd);
    const mond = minus(positionAt('moon', index, jd), erde);
    const sonne = mal(erde, -1);
    const c = punkt(mond, sonne) / (laenge(mond) * laenge(sonne));
    return Math.acos(Math.max(-1, Math.min(1, c))) / GRAD;
  };
  return winkelDeg(jdVon) <= NEUMOND_WINKEL_MAX_DEG || winkelDeg(jdBis) <= NEUMOND_WINKEL_MAX_DEG;
}
