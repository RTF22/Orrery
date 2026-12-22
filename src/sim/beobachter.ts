import type { BodyIndex, Vec3 } from './types';
import { positionAt } from './orbit';
import { lichtlaufzeitTage } from './time';
import { ERDE_ABPLATTUNG, ERDE_AEQUATORRADIUS_KM, erdAchsenEkliptik } from './erde';
import { groessteFinsternis, schattenachse, type Sonnenfinsternisart } from './sonnenfinsternis';

/**
 * Himmel eines Beobachters auf der Erdoberfläche: Richtungen, scheinbare Größen
 * und Kontakte einer Sonnenfinsternis. Rein und ohne `three`; der Aufrufer
 * übergibt den `BodyIndex`.
 *
 * Der Ort liegt auf dem WGS84-Ellipsoid in Höhe 0, die Erddrehung ist dieselbe
 * wie in `sonnenfinsternis.ts`. Die Sonne ruht im Ursprung, alle anderen Körper
 * stehen an ihrer Stelle zur Zeit jd minus Lichtlaufzeit zum Ort. Ohne
 * Refraktion und ohne Aberration (sie verschiebt Sonne und Mond gemeinsam).
 * Alle `jd` sind die Uhrzeit der Anwendung (UTC).
 */

/** Geodätische Breite und östliche Länge in Grad. */
export interface Ort {
  breiteDeg: number;
  laengeDeg: number;
}

export interface Himmelsrichtung {
  /** Von Nord (0°) über Ost (90°), in [0°, 360°). */
  azimutDeg: number;
  /** Über dem mathematischen Horizont, Zenit 90°. */
  hoeheDeg: number;
}

export interface Himmelsscheibe extends Himmelsrichtung {
  /** Scheinbarer Radius. */
  radiusDeg: number;
}

export interface Himmelslage {
  sonne: Himmelsscheibe;
  mond: Himmelsscheibe;
  /** Winkel zwischen den Mitten von Sonne und Mond. */
  abstandDeg: number;
  /**
   * Richtung von der Sonnen- zur Mondmitte, gezählt an der Sonne gegen den
   * Uhrzeigersinn, wie man sie am Himmel sieht: 0° zum Zenit, 90° nach links
   * (fallender Azimut), 180° zum Horizont. In [0°, 360°).
   */
  positionswinkelDeg: number;
  /** Bedeckter Anteil der Sonnenfläche, 0 bis 1. */
  bedeckung: number;
  /**
   * Bedeckter Anteil des Sonnendurchmessers, ab 0 und in der Totalität über 1.
   * Stetig über alle Phasen; der Kanon nennt bei zentralen Finsternissen
   * stattdessen das Verhältnis der Durchmesser.
   */
  groesse: number;
}

/** Zeiten der Berührungen am Ort; ohne `c2` und `c3` bleibt die Finsternis dort partiell. */
export interface Kontakte {
  c1: number;
  c2: number | null;
  max: number;
  c3: number | null;
  c4: number;
}

export interface BesterOrt {
  ort: Ort;
  /** Größte Finsternis für die ganze Erde. */
  jd: number;
  art: Sonnenfinsternisart;
}

/** So hoch steht die Sonne am besten Ort einer partiellen Finsternis. */
export const PARTIELL_SONNENHOEHE_DEG = 6;

/**
 * Radien von Mond und Sonne wie in Finsternisrechnungen der NASA statt aus dem `BodyIndex`: der Mond
 * mit k = 0,272281 Erdradien, weil in den Tälern seines Rands bis zuletzt
 * Sonnenlicht steht, die Sonne mit 959,63″ in 1 AE (so auch NASA SVS,
 * https://svs.gsfc.nasa.gov/4711: 959,634″). Mit den Körperradien
 * (1737,4 km und 695 700 km) dauerte die Totalität rund 4 s zu lang, die
 * Ringphase bis 7 s zu kurz.
 */
export const MOND_RADIUS_KM = 0.272281 * ERDE_AEQUATORRADIUS_KM;
export const SONNE_RADIUS_KM = 149_597_870.7 * Math.sin((959.63 / 3600) * (Math.PI / 180));

const GRAD = Math.PI / 180;

/** Suchbereich des örtlichen Maximums um das der ganzen Erde; der Halbschatten braucht höchstens rund 3 h dorthin. */
const MAXIMUM_FENSTER_TAGE = 0.15;
const MAXIMUM_SCHRITTE = 60;

/** Länger liegen C1 und C4 nie vom örtlichen Maximum entfernt (längste partielle Phase rund 2 h). */
const KONTAKT_FENSTER_TAGE = 0.125;

/** Zielgenauigkeit der Zeiten in Tagen (rund 0,01 s). */
const GENAUIGKEIT_TAGE = 1e-7;

const PHI = (Math.sqrt(5) - 1) / 2;

const sub = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const dot = (a: Vec3, b: Vec3): number => a.x * b.x + a.y * b.y + a.z * b.z;
const betrag = (a: Vec3): number => Math.hypot(a.x, a.y, a.z);
const kreuz = (a: Vec3, b: Vec3): Vec3 => ({
  x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x,
});
const mal = (a: Vec3, f: number): Vec3 => ({ x: a.x * f, y: a.y * f, z: a.z * f });
const normiert = (a: Vec3): Vec3 => mal(a, 1 / betrag(a));
const winkel360 = (grad: number): number => {
  const w = ((grad % 360) + 360) % 360;
  return w === 360 ? 0 : w;
};

/** Lage des Orts im Raum: Position (heliozentrisch, km) und Achsen des Horizontsystems, Ekliptik J2000. */
interface Standpunkt {
  position: Vec3;
  ost: Vec3;
  nord: Vec3;
  zenit: Vec3;
}

function standpunkt(index: BodyIndex, ort: Ort, jd: number): Standpunkt {
  const b = ort.breiteDeg * GRAD;
  const l = ort.laengeDeg * GRAD;
  const { nordpol, nullmeridian, osten } = erdAchsenEkliptik(jd);
  const insAll = (x: number, y: number, z: number): Vec3 => ({
    x: x * nullmeridian.x + y * osten.x + z * nordpol.x,
    y: x * nullmeridian.y + y * osten.y + z * nordpol.y,
    z: x * nullmeridian.z + y * osten.z + z * nordpol.z,
  });
  const e2 = ERDE_ABPLATTUNG * (2 - ERDE_ABPLATTUNG);
  const n = ERDE_AEQUATORRADIUS_KM / Math.sqrt(1 - e2 * Math.sin(b) ** 2);
  const ab = insAll(
    n * Math.cos(b) * Math.cos(l), n * Math.cos(b) * Math.sin(l), n * (1 - e2) * Math.sin(b),
  );
  const erde = positionAt('earth', index, jd);
  return {
    position: { x: erde.x + ab.x, y: erde.y + ab.y, z: erde.z + ab.z },
    ost: insAll(-Math.sin(l), Math.cos(l), 0),
    nord: insAll(-Math.sin(b) * Math.cos(l), -Math.sin(b) * Math.sin(l), Math.cos(b)),
    zenit: insAll(Math.cos(b) * Math.cos(l), Math.cos(b) * Math.sin(l), Math.sin(b)),
  };
}

/** Vom Standpunkt zum Körper, wie sein Licht zur Uhrzeit jd eintrifft, km. */
function sichtlinie(index: BodyIndex, von: Vec3, jd: number, id: string): Vec3 {
  if (id === 'sun') return mal(von, -1);
  const laufzeit = lichtlaufzeitTage(betrag(sub(positionAt(id, index, jd), von)));
  return sub(positionAt(id, index, jd - laufzeit), von);
}

function amHimmel(s: Standpunkt, v: Vec3): Himmelsrichtung {
  const ost = dot(v, s.ost);
  const nord = dot(v, s.nord);
  return {
    azimutDeg: winkel360(Math.atan2(ost, nord) / GRAD),
    hoeheDeg: Math.atan2(dot(v, s.zenit), Math.hypot(ost, nord)) / GRAD,
  };
}

/** Winkel zwischen zwei Vektoren in rad, genau auch nahe 0. */
const zwischen = (a: Vec3, b: Vec3): number => Math.atan2(betrag(kreuz(a, b)), dot(a, b));

/**
 * Anteil der Scheibe mit Radius rSonne, den eine Scheibe mit Radius rMond im
 * Mittenabstand d verdeckt (ebene Kreise; bei einem halben Grad genügt das).
 */
export function bedeckterAnteil(rSonne: number, rMond: number, d: number): number {
  if (d >= rSonne + rMond) return 0;
  if (d <= rMond - rSonne) return 1;
  if (d <= rSonne - rMond) return (rMond / rSonne) ** 2;
  const halb = (r: number, anderer: number): number =>
    Math.acos(Math.min(1, Math.max(-1, (d * d + r * r - anderer * anderer) / (2 * d * r))));
  const a = halb(rSonne, rMond);
  const b = halb(rMond, rSonne);
  // Kreisabschnitte beider Scheiben beiderseits der gemeinsamen Sehne.
  const flaeche = rSonne ** 2 * (a - Math.sin(2 * a) / 2) + rMond ** 2 * (b - Math.sin(2 * b) / 2);
  return Math.min(1, Math.max(0, flaeche / (Math.PI * rSonne ** 2)));
}

/** Scheinbare Radien und Mittenabstand in rad. */
function scheiben(sonne: Vec3, mond: Vec3): { rs: number; rm: number; d: number } {
  return {
    rs: Math.asin(SONNE_RADIUS_KM / betrag(sonne)),
    rm: Math.asin(MOND_RADIUS_KM / betrag(mond)),
    d: zwischen(sonne, mond),
  };
}

/** Achsen der Himmelsebene an der Sonne: „oben“ zum Zenit, steht sie im Zenit, nach Norden. */
function anDerSonne(s: Standpunkt, sonne: Vec3): { oben: Vec3; links: Vec3 } {
  const blick = normiert(sonne);
  const hinauf = sub(s.zenit, mal(blick, dot(s.zenit, blick)));
  const oben = betrag(hinauf) > 1e-9 ? normiert(hinauf) : s.nord;
  return { oben, links: kreuz(oben, blick) };
}

/** Sonne und Mond am Himmel des Orts zur Uhrzeit jd. */
export function beobachte(index: BodyIndex, ort: Ort, jd: number): Himmelslage {
  const s = standpunkt(index, ort, jd);
  const sonne = sichtlinie(index, s.position, jd, 'sun');
  const mond = sichtlinie(index, s.position, jd, 'moon');
  const { rs, rm, d } = scheiben(sonne, mond);

  const { oben, links } = anDerSonne(s, sonne);
  return {
    sonne: { ...amHimmel(s, sonne), radiusDeg: rs / GRAD },
    mond: { ...amHimmel(s, mond), radiusDeg: rm / GRAD },
    abstandDeg: d / GRAD,
    positionswinkelDeg: winkel360(Math.atan2(dot(mond, links), dot(mond, oben)) / GRAD),
    bedeckung: bedeckterAnteil(rs, rm, d),
    groesse: Math.max(0, (rs + rm - d) / (2 * rs)),
  };
}

/**
 * Richtung, in die ein Vektor (Ekliptik J2000) an der Sonne weist, gezählt wie
 * `positionswinkelDeg`: etwa ihr Nordpol, um Korona und Mondrand auszurichten.
 */
export function winkelAnDerSonne(index: BodyIndex, ort: Ort, jd: number, v: Vec3): number {
  const s = standpunkt(index, ort, jd);
  const { oben, links } = anDerSonne(s, sichtlinie(index, s.position, jd, 'sun'));
  return winkel360(Math.atan2(dot(v, links), dot(v, oben)) / GRAD);
}

/** Richtung eines Körpers am Himmel des Orts. */
export function richtungAmOrt(index: BodyIndex, ort: Ort, jd: number, id: string): Himmelsrichtung {
  const s = standpunkt(index, ort, jd);
  return amHimmel(s, sichtlinie(index, s.position, jd, id));
}

function scheibenAt(index: BodyIndex, ort: Ort, jd: number): { rs: number; rm: number; d: number } {
  const { position } = standpunkt(index, ort, jd);
  return scheiben(sichtlinie(index, position, jd, 'sun'), sichtlinie(index, position, jd, 'moon'));
}

/** Kleinster Abstand der Mitten am Ort: grob in Schritten, dann goldener Schnitt. */
function oertlichesMaximum(index: BodyIndex, ort: Ort, jd0: number): number {
  const f = (jd: number): number => scheibenAt(index, ort, jd).d;
  const schritt = (2 * MAXIMUM_FENSTER_TAGE) / MAXIMUM_SCHRITTE;
  let mitte = jd0;
  let kleinster = Infinity;
  for (let i = 0; i <= MAXIMUM_SCHRITTE; i++) {
    const jd = jd0 - MAXIMUM_FENSTER_TAGE + i * schritt;
    const d = f(jd);
    if (d < kleinster) { kleinster = d; mitte = jd; }
  }
  let a = mitte - schritt;
  let b = mitte + schritt;
  let c = b - PHI * (b - a);
  let d = a + PHI * (b - a);
  let fc = f(c);
  let fd = f(d);
  while (b - a > GENAUIGKEIT_TAGE) {
    if (fc < fd) {
      b = d; d = c; fd = fc;
      c = b - PHI * (b - a);
      fc = f(c);
    } else {
      a = c; c = d; fc = fd;
      d = a + PHI * (b - a);
      fd = f(d);
    }
  }
  return (a + b) / 2;
}

/**
 * Kontakte am Ort zur Finsternis, deren größte Phase für die ganze Erde bei
 * jdMaximum liegt; null, wenn der Halbschatten den Ort nicht erreicht. Der
 * Horizont bleibt außer Acht: Die Sonne kann bei einem Kontakt untergegangen sein.
 */
export function kontakte(index: BodyIndex, ort: Ort, jdMaximum: number): Kontakte | null {
  const max = oertlichesMaximum(index, ort, jdMaximum);
  type Mass = (s: { rs: number; rm: number; d: number }) => number;
  const aussen: Mass = ({ rs, rm, d }) => d - (rs + rm);
  const innen: Mass = ({ rs, rm, d }) => d - Math.abs(rm - rs);
  const amMaximum = scheibenAt(index, ort, max);
  if (aussen(amMaximum) >= 0) return null;
  const grenze = (mass: Mass, richtung: 1 | -1): number => {
    let drin = max;
    let draussen = max + richtung * KONTAKT_FENSTER_TAGE;
    while (Math.abs(draussen - drin) > GENAUIGKEIT_TAGE) {
      const mitte = (drin + draussen) / 2;
      if (mass(scheibenAt(index, ort, mitte)) < 0) drin = mitte;
      else draussen = mitte;
    }
    return (drin + draussen) / 2;
  };
  const zentral = innen(amMaximum) < 0;
  return {
    c1: grenze(aussen, -1),
    c2: zentral ? grenze(innen, -1) : null,
    max,
    c3: zentral ? grenze(innen, 1) : null,
    c4: grenze(aussen, 1),
  };
}

/** Ort auf dem Ellipsoid, dessen Zenit in Richtung v (Ekliptik J2000) weist. */
function ortMitZenit(v: Vec3, jd: number): Ort {
  const { nordpol, nullmeridian, osten } = erdAchsenEkliptik(jd);
  return {
    breiteDeg: Math.asin(Math.min(1, Math.max(-1, dot(v, nordpol) / betrag(v)))) / GRAD,
    laengeDeg: Math.atan2(dot(v, osten), dot(v, nullmeridian)) / GRAD,
  };
}

/**
 * Bester Ort einer Sonnenfinsternis nahe jdNaeherung (±0,25 d); null, wenn dort
 * keine stattfindet. Zentral: der Ort der größten Finsternis. Partiell: Am Punkt
 * mit der größten Bedeckung steht die Sonne im Horizont; von dort geht es auf
 * dem Großkreis zur Sonne, bis sie zum örtlichen Maximum
 * PARTIELL_SONNENHOEHE_DEG hoch steht.
 */
export function besterOrt(index: BodyIndex, jdNaeherung: number): BesterOrt | null {
  const g = groessteFinsternis(index, jdNaeherung);
  if (g.art === 'keine') return null;
  if (g.ort !== null) {
    return { ort: { breiteDeg: g.ort.breiteDeg, laengeDeg: g.ort.laengeDeg }, jd: g.jd, art: g.art };
  }
  const erde = positionAt('earth', index, g.jd);
  const achse = schattenachse(index, g.jd);
  const vomMond = sub(erde, achse.mond);
  // Lot von der Erdmitte auf die Schattenachse.
  const lot = normiert(sub(mal(achse.richtung, dot(vomMond, achse.richtung)), vomMond));
  const zurSonne = mal(achse.richtung, -1);
  const bei = (hoeheDeg: number): Ort => {
    const h = hoeheDeg * GRAD;
    return ortMitZenit({
      x: Math.cos(h) * lot.x + Math.sin(h) * zurSonne.x,
      y: Math.cos(h) * lot.y + Math.sin(h) * zurSonne.y,
      z: Math.cos(h) * lot.z + Math.sin(h) * zurSonne.z,
    }, g.jd);
  };
  // Das örtliche Maximum liegt einige Minuten neben dem der Erde; die Höhe wird dafür nachgestellt.
  let winkel = PARTIELL_SONNENHOEHE_DEG;
  for (let i = 0; i < 6; i++) {
    const jd = oertlichesMaximum(index, bei(winkel), g.jd);
    winkel += PARTIELL_SONNENHOEHE_DEG - richtungAmOrt(index, bei(winkel), jd, 'sun').hoeheDeg;
  }
  return { ort: bei(winkel), jd: g.jd, art: g.art };
}
