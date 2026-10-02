import type { BodyIndex, Vec3 } from './types';
import { positionAt } from './orbit';
import { lichtlaufzeitTage } from './time';
import { ERDE_ABPLATTUNG, ERDE_AEQUATORRADIUS_KM, erdAchsenEkliptik } from './erde';

/**
 * Halbschattengebiet einer Sonnenfinsternis als Raster über der Erde: Zelle
 * markiert, wenn ihr Punkt auf dem Ellipsoid zu einer der übergebenen Uhrzeiten
 * im Halbschattenkegel des Mondes lag und die Sonne dort über dem Horizont
 * stand. Rein geometrisch aus `positionAt`, ohne Renderer, ohne `three` und
 * ohne Import aus `src/data/**`; der Aufrufer übergibt den `BodyIndex`.
 *
 * Kegel: derselbe wie in `halbschattenUeberschuss` (`sim/sonnenfinsternis.ts`).
 * Die Achse läuft vom Ursprung (Sonnenmitte) durch die Mondmitte, der Mond
 * steht zur verzögerten Zeit jd − |Mond − Erde|/c (Lichtlaufzeit zum
 * Empfänger). Ein Punkt liegt im Halbschatten, wenn sein Abstand von der Achse
 * kleiner ist als rMond + (rSonne + rMond)·s/|Mond|, s gemessen von der
 * Mondmitte entlang der Achse. Keine Brechung, kein Mondprofil.
 *
 * Zeitskala: jd ist die Uhrzeit der Anwendung (UTC) wie bei `positionAt`; die
 * Erdrotation rechnet in UT (`erdAchsenEkliptik`).
 *
 * Raster und Abbildung: 512 × 256 Zellen, Zeile j ↔ geodätische Breite
 * −90° + (j + 0,5)·180°/256 (Zeile 0 = Süden, wie eine `DataTexture` ohne
 * `flipY`), Spalte i ↔ östliche Länge −180° + (i + 0,5)·360°/512, Index
 * j·512 + i. Die Zellmitten liegen auf dem WGS84-Ellipsoid (Höhe 0).
 */

export const GEBIET_BREITE = 512;
export const GEBIET_HOEHE = 256;

const GRAD = Math.PI / 180;

const sub = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const betrag = (a: Vec3): number => Math.hypot(a.x, a.y, a.z);

/** Geodätische Breite der Zellmitte in Grad für Zeile j (0 = Süden). */
export function zelleBreiteDeg(j: number): number {
  return -90 + ((j + 0.5) * 180) / GEBIET_HOEHE;
}

/** Östliche Länge der Zellmitte in Grad für Spalte i, −180 … 180. */
export function zelleLaengeDeg(i: number): number {
  return -180 + ((i + 0.5) * 360) / GEBIET_BREITE;
}

/** Zellenindex j·512 + i zu geodätischer Breite und östlicher Länge; ±180° ist dieselbe Zelle. */
export function zellenIndex(breiteDeg: number, laengeDeg: number): number {
  const j = Math.min(GEBIET_HOEHE - 1, Math.max(0, Math.floor(((breiteDeg + 90) / 180) * GEBIET_HOEHE)));
  const lam = ((((laengeDeg + 180) % 360) + 360) % 360) / 360;
  const i = Math.min(GEBIET_BREITE - 1, Math.floor(lam * GEBIET_BREITE));
  return j * GEBIET_BREITE + i;
}

/** Erdfeste Zellmitten auf dem Ellipsoid (km) und Ellipsoidnormalen, je 3 Werte; einmal gerechnet. */
let tafel: { pos: Float64Array; normale: Float64Array } | null = null;

function zellenTafel(): { pos: Float64Array; normale: Float64Array } {
  if (tafel) return tafel;
  const n = GEBIET_BREITE * GEBIET_HOEHE;
  const pos = new Float64Array(3 * n);
  const normale = new Float64Array(3 * n);
  const a = ERDE_AEQUATORRADIUS_KM;
  const e2 = ERDE_ABPLATTUNG * (2 - ERDE_ABPLATTUNG);
  for (let j = 0; j < GEBIET_HOEHE; j++) {
    const phi = zelleBreiteDeg(j) * GRAD;
    const sp = Math.sin(phi);
    const cp = Math.cos(phi);
    const N = a / Math.sqrt(1 - e2 * sp * sp);
    for (let i = 0; i < GEBIET_BREITE; i++) {
      const lam = zelleLaengeDeg(i) * GRAD;
      const k = 3 * (j * GEBIET_BREITE + i);
      // Erdfest: x zum Nullmeridian, y nach 90° Ost, z zum Nordpol.
      pos[k] = N * cp * Math.cos(lam);
      pos[k + 1] = N * cp * Math.sin(lam);
      pos[k + 2] = N * (1 - e2) * sp;
      normale[k] = cp * Math.cos(lam);
      normale[k + 1] = cp * Math.sin(lam);
      normale[k + 2] = sp;
    }
  }
  tafel = { pos, normale };
  return tafel;
}

/**
 * Markiert in maske (Länge 512·256) alle Zellen im Halbschatten bei Tag zur
 * Uhrzeit jd (UTC). Bereits gesetzte Zellen bleiben unberührt. Rückgabe: Zahl
 * der dabei neu gesetzten Zellen.
 */
export function markiereHalbschatten(index: BodyIndex, jd: number, maske: Uint8Array): number {
  if (maske.length !== GEBIET_BREITE * GEBIET_HOEHE) {
    throw new Error(
      `Maske muss ${GEBIET_BREITE * GEBIET_HOEHE} Zellen haben (${GEBIET_BREITE} × ${GEBIET_HOEHE}), übergeben wurden ${maske.length}`,
    );
  }
  const sonneKoerper = index['sun'];
  const mondKoerper = index['moon'];
  if (!sonneKoerper) throw new Error("Sonnenradius nicht verfügbar: 'sun' fehlt im BodyIndex");
  if (!mondKoerper) throw new Error("Mondradius nicht verfügbar: 'moon' fehlt im BodyIndex");
  const rSonne = sonneKoerper.physical.radiusKm;
  const rMond = mondKoerper.physical.radiusKm;

  const erde = positionAt('earth', index, jd);
  const mondJetzt = positionAt('moon', index, jd);
  const mond = positionAt('moon', index, jd - lichtlaufzeitTage(betrag(sub(mondJetzt, erde))));
  const dm = betrag(mond);
  const r = { x: mond.x / dm, y: mond.y / dm, z: mond.z / dm }; // Achse, von der Sonne weg
  const de = betrag(erde);
  const zurSonne = { x: -erde.x / de, y: -erde.y / de, z: -erde.z / de };

  // Schnellabweisung: Erde ganz außerhalb des Halbschattenkegels (Kugel mit Äquatorradius plus 50 km Reserve).
  const qe = sub(erde, mond);
  const se = qe.x * r.x + qe.y * r.y + qe.z * r.z;
  const de2 = qe.x * qe.x + qe.y * qe.y + qe.z * qe.z - se * se;
  const rhE = rMond + ((rSonne + rMond) * se) / dm + ERDE_AEQUATORRADIUS_KM + 50;
  if (se <= 0 || de2 > rhE * rhE) return 0;

  const { nullmeridian: ex, osten: ey, nordpol: ez } = erdAchsenEkliptik(jd);
  const { pos, normale } = zellenTafel();
  const ox = erde.x - mond.x;
  const oy = erde.y - mond.y;
  const oz = erde.z - mond.z;
  let neu = 0;
  for (let z = 0; z < maske.length; z++) {
    if (maske[z]) continue;
    const k = 3 * z;
    const nx = normale[k]! * ex.x + normale[k + 1]! * ey.x + normale[k + 2]! * ez.x;
    const ny = normale[k]! * ex.y + normale[k + 1]! * ey.y + normale[k + 2]! * ez.y;
    const nz = normale[k]! * ex.z + normale[k + 1]! * ey.z + normale[k + 2]! * ez.z;
    if (nx * zurSonne.x + ny * zurSonne.y + nz * zurSonne.z <= 0) continue; // Nacht
    const px = ox + pos[k]! * ex.x + pos[k + 1]! * ey.x + pos[k + 2]! * ez.x;
    const py = oy + pos[k]! * ex.y + pos[k + 1]! * ey.y + pos[k + 2]! * ez.y;
    const pz = oz + pos[k]! * ex.z + pos[k + 1]! * ey.z + pos[k + 2]! * ez.z;
    const s = px * r.x + py * r.y + pz * r.z;
    if (s <= 0) continue;
    const d2 = px * px + py * py + pz * pz - s * s;
    const rh = rMond + ((rSonne + rMond) * s) / dm;
    if (d2 < rh * rh) {
      maske[z] = 1;
      neu++;
    }
  }
  return neu;
}
