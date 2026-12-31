/**
 * Zeichnungen zum Short über Ceres: die Spur vor den Sternen im Januar 1801, die Draufsicht vom Verschwinden
 * bis zum Wiederfinden und die Opposition 2027. Ceres von 1801 kommt aus der Tabelle von JPL Horizons
 * (`ceres-1801.ts`), nie aus der App: Deren Bahnelemente liegen für damals rund 20° daneben.
 */
import * as THREE from 'three';
import { bodyIndex } from '../../src/data/index';
import sterne from '../../src/data/stars/hyg.json';
import { letztePose } from '../../src/render/camera/controller';
import { equatorialToEcliptic, type StarRecord } from '../../src/render/starfield';
import { worldToRender } from '../../src/render/units';
import { AU_KM, positionAt } from '../../src/sim/orbit';
import { jdToDate } from '../../src/sim/time';
import type { Vec3 } from '../../src/sim/types';
import { CERES_1801, CERES_UMLAUF, type Zeile } from './ceres-1801';
import {
  JD_ABBRUCH, JD_BAHN_FERTIG, JD_BEI_DER_SONNE, JD_ENTDECKT, JD_GEFUNDEN, JD_OPPOSITION,
} from './drehbuch-themen';
import {
  GOLD, GRAD, bildJd, jeSprache, koerperName, linie, punktMitName, ring, schrift, type Punkt,
} from './einblendungen-helfer';

/** Umlaufzeit der Ceres in Tagen. */
export const CERES_UMLAUF_TAGE = 1681;

/** Lage in der Tabelle (km, heliozentrisch, Ekliptik J2000): Catmull-Rom durch die gleichabständigen Zeilen. */
function ausTafel(tafel: readonly Zeile[], jd: number): Vec3 {
  const schritt = tafel[1]![0] - tafel[0]![0];
  const n = Math.min(tafel.length - 2, Math.max(0, Math.floor((jd - tafel[0]![0]) / schritt)));
  const u = (jd - tafel[n]![0]) / schritt;
  const wert = (achse: 1 | 2 | 3): number => {
    const p1 = tafel[n]![achse];
    const p2 = tafel[n + 1]![achse];
    // Am Rand wird linear fortgesetzt.
    const p0 = tafel[n - 1]?.[achse] ?? 2 * p1 - p2;
    const p3 = tafel[n + 2]?.[achse] ?? 2 * p2 - p1;
    return AU_KM * 0.5 * (2 * p1 + (p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u ** 2 + (3 * p1 - p0 - 3 * p2 + p3) * u ** 3);
  };
  return { x: wert(1), y: wert(2), z: wert(3) };
}

/** Ceres zur Zeit `jd`: 1801 aus der feinen Tabelle, sonst aus der über den Umlauf. */
export const ceres1801 = (jd: number): Vec3 =>
  ausTafel(jd <= CERES_1801[CERES_1801.length - 1]![0] ? CERES_1801 : CERES_UMLAUF, jd);

/* ---------- Spur am Himmel ---------- */

/** Eine Richtung (ekliptikal) auf dem Bildschirm; null hinter der Kamera. */
export function richtungImBild(d: Vec3): Punkt | null {
  const kamera = (window as unknown as { kamera?: THREE.PerspectiveCamera }).kamera;
  const pose = letztePose();
  if (!kamera || !pose) return null;
  // Nur die Richtung zählt: ein Punkt in dieser Richtung nahe der Kamera.
  const k = 1e8 / Math.hypot(d.x, d.y, d.z);
  const r = worldToRender(
    { x: pose.positionKm.x + d.x * k, y: pose.positionKm.y + d.y * k, z: pose.positionKm.z + d.z * k }, pose.positionKm,
  );
  const v = new THREE.Vector3(r.x, r.y, r.z).applyMatrix4(kamera.matrixWorldInverse);
  if (v.z >= 0) return null;
  v.applyMatrix4(kamera.projectionMatrix);
  return { x: (v.x * 0.5 + 0.5) * window.innerWidth, y: (-v.y * 0.5 + 0.5) * window.innerHeight };
}

/** Richtung Erde → Ceres auf dem Bildschirm. */
function amHimmel(jd: number): Punkt | null {
  const c = ceres1801(jd);
  const e = positionAt('earth', bodyIndex, jd);
  return richtungImBild({ x: c.x - e.x, y: c.y - e.y, z: c.z - e.z });
}

/** Die Sterne des Katalogs der App, für das enge Bild größer gezeichnet. */
export function zeichneSterne(ctx: CanvasRenderingContext2D): void {
  for (const stern of sterne as StarRecord[]) {
    const p = richtungImBild(equatorialToEcliptic(stern.ra, stern.dec));
    if (!p || p.x < 0 || p.y < 0 || p.x > window.innerWidth || p.y > window.innerHeight) continue;
    punktMitName(ctx, p, 'rgba(215, 228, 255, 0.85)', Math.max(1, 4.6 - 0.65 * stern.mag));
  }
}

const tagesText = (jd: number): string =>
  new Intl.DateTimeFormat(jeSprache('de-DE', 'en-GB'), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
    .format(jdToDate(jd));

/** Lichtpunkt mit Schein vor den Sternen, dahinter ein Punkt je zwei Nächte und die Linie seines Wegs. */
export function zeichneCeresSpur(ctx: CanvasRenderingContext2D): void {
  const jd = bildJd();
  const jetzt = jd === undefined ? null : amHimmel(jd);
  if (jd === undefined || !jetzt) return;
  zeichneSterne(ctx);
  ctx.save();
  ctx.strokeStyle = `rgba(${GOLD}, 0.6)`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let tag = JD_ENTDECKT; ; tag = Math.min(jd, tag + 0.5)) {
    const p = amHimmel(tag);
    if (p) { if (tag === JD_ENTDECKT) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); }
    if (tag >= jd) break;
  }
  ctx.stroke();
  ctx.restore();
  for (let tag = JD_ENTDECKT; tag <= jd; tag += 2) {
    const p = amHimmel(tag);
    if (p) punktMitName(ctx, p, `rgb(${GOLD})`, 4.5);
  }
  const erster = amHimmel(JD_ENTDECKT);
  if (erster) ring(ctx, erster, 10, 'rgba(255, 255, 255, 0.8)', 2);

  const schein = ctx.createRadialGradient(jetzt.x, jetzt.y, 0, jetzt.x, jetzt.y, 36);
  schein.addColorStop(0, 'rgba(255, 255, 255, 1)');
  schein.addColorStop(0.25, 'rgba(255, 240, 210, 0.8)');
  schein.addColorStop(1, 'rgba(255, 240, 210, 0)');
  punktMitName(ctx, jetzt, schein as unknown as string, 36);
  punktMitName(ctx, jetzt, '#ffffff', 7, { text: koerperName('ceres'), dx: 0, dy: -46, lage: 'center', groesse: 36 });
  schrift(ctx, tagesText(jd), window.innerWidth / 2, window.innerHeight * 0.74, { groesse: 32, lage: 'center' });
}

/* ---------- Draufsicht ---------- */

const SONNE: Punkt = { x: 270, y: 530 };
/** Pixel je Astronomischer Einheit. */
const AE = 80;

/**
 * Draufsicht von Norden um die Sonne, Umläufe gegen den Uhrzeigersinn. `obenGrad` ist die ekliptikale Länge,
 * die im Bild senkrecht über der Sonne liegt.
 */
export const draufsichtPunkt = (km: { x: number; y: number }, obenGrad: number): Punkt => {
  const w = (90 - obenGrad) * GRAD;
  return {
    x: SONNE.x + (km.x * Math.cos(w) - km.y * Math.sin(w)) * AE / AU_KM,
    y: SONNE.y - (km.x * Math.sin(w) + km.y * Math.cos(w)) * AE / AU_KM,
  };
};

/** 1801: Die Länge, unter der Ceres bei der Sonne stand, liegt oben. */
export const OBEN_1801 = 116;
/** 2027: Die Richtung der Opposition liegt oben. */
const OBEN_2027 = 106.65;

/** Linienzug durch die Lagen von `ort` zwischen zwei Zeiten. */
function weg(
  ctx: CanvasRenderingContext2D, ort: (jd: number) => Vec3, oben: number, von: number, bis: number, farbe: string, breite: number,
): void {
  ctx.save();
  ctx.strokeStyle = farbe;
  ctx.lineWidth = breite;
  ctx.lineCap = 'round';
  ctx.beginPath();
  const n = Math.max(2, Math.ceil((bis - von) / 8));
  for (let i = 0; i <= n; i++) {
    const p = draufsichtPunkt(ort(von + (bis - von) * i / n), oben);
    if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();
  ctx.restore();
}

/** Sonne, Erdbahn und Erde; liefert den Punkt der Erde. */
function sonneUndErde(ctx: CanvasRenderingContext2D, jd: number, oben: number, glanz = 34): Punkt {
  const erde = (t: number): Vec3 => positionAt('earth', bodyIndex, t);
  weg(ctx, erde, oben, jd - 365.25, jd, 'rgba(91, 157, 255, 0.45)', 2);
  const schein = ctx.createRadialGradient(SONNE.x, SONNE.y, 0, SONNE.x, SONNE.y, glanz);
  schein.addColorStop(0, 'rgba(255, 244, 200, 1)');
  schein.addColorStop(0.42, 'rgba(255, 190, 60, 0.95)');
  schein.addColorStop(1, 'rgba(255, 160, 30, 0)');
  punktMitName(ctx, SONNE, schein as unknown as string, glanz);
  return draufsichtPunkt(erde(jd), oben);
}

/** Die Erde mit Namen; er steht außen, weg von der Sonne, oder mit `rechts` neben dem Punkt. */
function erdeMitName(ctx: CanvasRenderingContext2D, erde: Punkt, rechts = false): void {
  punktMitName(ctx, erde, '#5b9dff', 11);
  if (rechts) {
    schrift(ctx, koerperName('earth'), erde.x + 20, erde.y);
    return;
  }
  const d = Math.hypot(erde.x - SONNE.x, erde.y - SONNE.y) || 1;
  schrift(ctx, koerperName('earth'), erde.x + (erde.x - SONNE.x) / d * 40, erde.y + (erde.y - SONNE.y) / d * 34, { lage: 'center' });
}

const anteil = (x: number, von: number, bis: number): number => Math.min(1, Math.max(0, (x - von) / (bis - von)));

/** Der Ring, in dem man Ceres ohne Bahn suchen müsste, samt Fragezeichen über dem oberen Teil. */
function zeichneSuchring(ctx: CanvasRenderingContext2D, deckung: number): void {
  if (deckung <= 0) return;
  ctx.save();
  ctx.globalAlpha = deckung;
  ctx.strokeStyle = `rgba(${GOLD}, 0.16)`;
  ctx.lineWidth = 0.8 * AE;
  ctx.beginPath();
  ctx.arc(SONNE.x, SONNE.y, 2.75 * AE, 0, 2 * Math.PI);
  ctx.stroke();
  // Rechts oben liegt der beobachtete Bogen; dort steht kein Fragezeichen.
  for (const winkel of [-132, -90, -20]) {
    schrift(ctx, '?', SONNE.x + Math.cos(winkel * GRAD) * 2.75 * AE, SONNE.y + Math.sin(winkel * GRAD) * 2.75 * AE,
      { groesse: 62, farbe: `rgb(${GOLD})`, lage: 'center' });
  }
  ctx.restore();
}

/**
 * Vom 1. Januar bis 31. Dezember 1801, allein vom Datum gesteuert: der beobachtete Bogen; dann das
 * Verschwinden (die Sonne schiebt sich vor den gesuchten Ort); die berechnete Bahn wächst aus dem Bogen;
 * Ceres läuft zum erwarteten Ort und wird gefunden.
 */
export function zeichneCeresBahn(ctx: CanvasRenderingContext2D): void {
  const jd = bildJd();
  if (jd === undefined) return;
  const oben = OBEN_1801;

  // Fragezeichen: ab dem Abbruch, weg, sobald gerechnet ist.
  zeichneSuchring(ctx, anteil(jd, JD_ABBRUCH + 25, JD_ABBRUCH + 75) * (1 - anteil(jd, JD_BEI_DER_SONNE + 10, JD_BEI_DER_SONNE + 40)));

  const rechnen = anteil(jd, JD_BEI_DER_SONNE, JD_BAHN_FERTIG);
  if (rechnen > 0) {
    weg(ctx, ceres1801, oben, JD_ABBRUCH, JD_ABBRUCH + rechnen * (CERES_UMLAUF_TAGE - (JD_ABBRUCH - JD_ENTDECKT)),
      `rgba(${GOLD}, 0.85)`, 3);
  }

  // Das Licht der Sonne wächst, während Ceres hinter ihr verschwindet, und geht beim Rechnen zurück.
  const glanz = 34 + 34 * anteil(jd, JD_ABBRUCH + 60, JD_BEI_DER_SONNE) * (1 - anteil(jd, JD_BEI_DER_SONNE + 5, JD_BEI_DER_SONNE + 40));
  const erde = sonneUndErde(ctx, jd, oben, glanz);
  const ceres = draufsichtPunkt(ceres1801(jd), oben);
  if (jd > JD_ABBRUCH + 90 && jd <= JD_BEI_DER_SONNE) schrift(ctx, koerperName('sun'), SONNE.x + 58, SONNE.y, { groesse: 28 });

  // Sichtlinie: solange Ceres gesucht wird, von der Erde auf die Sonne zu.
  const sicht = anteil(jd, JD_ABBRUCH + 110, JD_BEI_DER_SONNE) * (1 - anteil(jd, JD_BEI_DER_SONNE + 10, JD_BEI_DER_SONNE + 40));
  if (sicht > 0) {
    ctx.save();
    ctx.globalAlpha = sicht;
    ctx.setLineDash([9, 9]);
    const k = (SONNE.y - 2.75 * AE - erde.y) / (SONNE.y - erde.y);
    linie(ctx, erde, { x: erde.x + (SONNE.x - erde.x) * k, y: SONNE.y - 2.75 * AE + 34 }, 'rgba(255, 255, 255, 0.8)', 2.5);
    ctx.restore();
  }

  // Der beobachtete Bogen bleibt dick.
  weg(ctx, ceres1801, oben, JD_ENTDECKT, Math.min(jd, JD_ABBRUCH) + 0.01, `rgb(${GOLD})`, 10);
  if (jd < JD_BEI_DER_SONNE) {
    const deckung = 1 - anteil(jd, JD_ABBRUCH, JD_ABBRUCH + 45);
    ctx.save();
    ctx.globalAlpha = deckung;
    if (deckung > 0) punktMitName(ctx, ceres, '#e8e4da', 10, { text: koerperName('ceres'), dx: 0, dy: -34, lage: 'center' });
    ctx.restore();
  }
  if (rechnen > 0) {
    const mitte = draufsichtPunkt(ceres1801((JD_ENTDECKT + JD_ABBRUCH) / 2), oben);
    // Erst wenn die Fragezeichen dort verblasst sind.
    if (jd > JD_BEI_DER_SONNE + 40 && jd <= JD_BAHN_FERTIG + 0.2) {
      schrift(ctx, jeSprache('41 Tage gesehen', 'seen for 41 days'), mitte.x - 62, mitte.y - 58,
        { groesse: 28, farbe: `rgb(${GOLD})`, lage: 'center' });
    }
  }
  // Auf der Bahn: erst der erwartete Ort als leerer Ring, am Jahresende der Fund.
  if (jd > JD_BAHN_FERTIG + 0.5) {
    if (jd < JD_GEFUNDEN - 0.5) {
      ring(ctx, ceres, 12, `rgb(${GOLD})`, 3);
      schrift(ctx, jeSprache('erwartet', 'expected'), ceres.x, ceres.y - 36, { groesse: 28, lage: 'center' });
    } else {
      linie(ctx, erde, ceres, 'rgba(255, 255, 255, 0.8)', 2.5);
      punktMitName(ctx, ceres, '#ffffff', 11, { text: koerperName('ceres'), dx: 0, dy: -44, lage: 'center', groesse: 36 });
      ring(ctx, ceres, 21, `rgb(${GOLD})`, 4);
    }
  }
  erdeMitName(ctx, erde);
  if (jd < JD_BEI_DER_SONNE + 1) {
    schrift(ctx, tagesText(jd), window.innerWidth / 2, window.innerHeight * 0.185, { groesse: 30, lage: 'center' });
  }
}

/** Januar 2027: Die Erde zieht zwischen Sonne und Ceres; beide stehen dann auf derselben Seite. */
export function zeichneCeresHeute(ctx: CanvasRenderingContext2D): void {
  const jd = bildJd();
  if (jd === undefined) return;
  const oben = OBEN_2027;
  const app = (t: number): Vec3 => positionAt('ceres', bodyIndex, t);
  weg(ctx, app, oben, JD_OPPOSITION - CERES_UMLAUF_TAGE, JD_OPPOSITION, 'rgba(255, 255, 255, 0.45)', 2);
  const erde = sonneUndErde(ctx, jd, oben);
  const ceres = draufsichtPunkt(app(jd), oben);
  linie(ctx, SONNE, erde, `rgba(${GOLD}, 0.9)`, 3);
  linie(ctx, erde, ceres, `rgba(${GOLD}, 0.9)`, 3);
  punktMitName(ctx, ceres, '#e8e4da', 11, { text: koerperName('ceres'), dx: 0, dy: -44, lage: 'center', groesse: 36 });
  if (jd > JD_OPPOSITION - 0.5) ring(ctx, ceres, 22, `rgb(${GOLD})`, 4);
  erdeMitName(ctx, erde, true);
  schrift(ctx, koerperName('sun'), SONNE.x, SONNE.y + 112, { lage: 'center' });
}
