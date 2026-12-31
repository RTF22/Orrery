/**
 * Zeichnungen des Shorts über den Doppelschatten auf Jupiter: Schatten auf der Scheibe, aus der Nähe und die
 * Draufsicht. Alle Lagen kommen aus der Simulation; Schatten starten wie in der App um die
 * Lichtlaufzeit früher beim Mond.
 */
import * as THREE from 'three';
import { bodyIndex } from '../../src/data/index';
import { letztePose } from '../../src/render/camera/controller';
import { worldToRender } from '../../src/render/units';
import { positionAt } from '../../src/sim/orbit';
import { lichtlaufzeitTage } from '../../src/sim/time';
import type { Vec3 } from '../../src/sim/types';
import { EUROPA_UMLAUF_TAGE, JD_DOPPEL } from './drehbuch-themen';
import {
  GOLD, GRAD, bildJd, jeSprache, koerperName, linie, punktMitName, ring, schrift, type Punkt,
} from './einblendungen-helfer';

const radiusKm = (id: string): number => bodyIndex[id]!.physical.radiusKm;
const minus = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const plus = (a: Vec3, b: Vec3, k = 1): Vec3 => ({ x: a.x + b.x * k, y: a.y + b.y * k, z: a.z + b.z * k });
const skalar = (a: Vec3, b: Vec3): number => a.x * b.x + a.y * b.y + a.z * b.z;
const betrag = (a: Vec3): number => Math.hypot(a.x, a.y, a.z);

/** Wo der Mond war, als das Licht an ihm vorbeiging, das zur Zeit `jd` bei `empfaenger` ankommt. */
function werfer(mond: string, empfaenger: Vec3, jd: number): Vec3 {
  return positionAt(mond, bodyIndex, jd - lichtlaufzeitTage(betrag(minus(positionAt(mond, bodyIndex, jd), empfaenger))));
}

/** Mitte des Mondschattens auf der Jupiterkugel (heliozentrisch, km); null, wenn er vorbeigeht. */
export function schattenAufJupiter(mond: string, jd: number): Vec3 | null {
  const j = positionAt('jupiter', bodyIndex, jd);
  const m = werfer(mond, j, jd);
  const n = betrag(m);
  const strahl = { x: m.x / n, y: m.y / n, z: m.z / n };
  const zu = minus(j, m);
  const entlang = skalar(zu, strahl);
  const quer2 = skalar(zu, zu) - entlang * entlang;
  const r = radiusKm('jupiter');
  if (entlang <= 0 || quer2 >= r * r) return null;
  return plus(m, strahl, entlang - Math.sqrt(r * r - quer2));
}

/* ---------- Projektion ---------- */

/** Ein Ort (heliozentrisch, km) auf dem Bildschirm; null hinter der Kamera. */
function imBild(km: Vec3): Punkt | null {
  const kamera = (window as unknown as { kamera?: THREE.PerspectiveCamera }).kamera;
  const pose = letztePose();
  if (!kamera || !pose) return null;
  const r = worldToRender(km, pose.positionKm);
  const v = new THREE.Vector3(r.x, r.y, r.z).applyMatrix4(kamera.matrixWorldInverse);
  if (v.z >= 0) return null;
  v.applyMatrix4(kamera.projectionMatrix);
  return { x: (v.x * 0.5 + 0.5) * window.innerWidth, y: (-v.y * 0.5 + 0.5) * window.innerHeight };
}

/** Halbmesser einer Kugel um `mitte` im Bild, in CSS-Pixeln. */
function radiusImBild(mitte: Vec3, km: number): number {
  const kamera = (window as unknown as { kamera?: THREE.PerspectiveCamera }).kamera;
  const pose = letztePose();
  if (!kamera || !pose) return 0;
  const winkel = Math.asin(Math.min(1, km / betrag(minus(mitte, pose.positionKm))));
  return Math.tan(winkel) / Math.tan((kamera.fov * GRAD) / 2) * (window.innerHeight / 2) * kamera.zoom;
}

/** Liegt `ort` für die Kamera hinter der Kugel `id`? */
function verdeckt(ort: Vec3, id: string, jd: number): boolean {
  const pose = letztePose();
  if (!pose) return false;
  const blick = minus(ort, pose.positionKm);
  const zu = minus(positionAt(id, bodyIndex, jd), pose.positionKm);
  const l = betrag(blick);
  const entlang = skalar(zu, blick) / l;
  return entlang > 0 && entlang < l && skalar(zu, zu) - entlang * entlang < radiusKm(id) ** 2;
}

/* ---------- Schatten auf dem Jupiter ---------- */

const MONDE_DOPPEL = ['io', 'europa'] as const;

/**
 * Goldene Ringe um beide Schatten mit Namen; solange Jupiter klein ist, stehen stattdessen die Namen der
 * Monde neben ihren Lichtpunkten.
 */
export function zeichneJupiterSchatten(ctx: CanvasRenderingContext2D): void {
  const jd = bildJd();
  if (jd === undefined) return;
  const j = positionAt('jupiter', bodyIndex, jd);
  const mitte = imBild(j);
  if (!mitte) return;
  const scheibe = radiusImBild(j, radiusKm('jupiter'));
  const nah = Math.min(1, Math.max(0, (scheibe - 55) / 50));
  if (nah < 1) {
    ctx.save();
    ctx.globalAlpha = 1 - nah;
    for (const id of MONDE_DOPPEL) {
      const p = imBild(positionAt(id, bodyIndex, jd));
      if (!p) continue;
      punktMitName(ctx, p, '#ffffff', 5);
      // Io steht vor der Scheibe: Ihr Name gehört darüber, der von Europa unter ihren Punkt.
      schrift(ctx, koerperName(id), p.x, id === 'io' ? mitte.y - scheibe - 30 : p.y + 36, { lage: 'center' });
    }
    schrift(ctx, koerperName('jupiter'), mitte.x, mitte.y + scheibe + 60, { lage: 'center', groesse: 32 });
    ctx.restore();
  }
  if (nah <= 0) return;
  ctx.save();
  ctx.globalAlpha = nah;
  const flecken = MONDE_DOPPEL.flatMap((id) => {
    const ort = schattenAufJupiter(id, jd);
    const p = ort && !verdeckt(ort, 'jupiter', jd) ? imBild(ort) : null;
    return p ? [{ id, p }] : [];
  });
  const r = Math.max(15, radiusImBild(j, radiusKm('europa')) + 9);
  // Der obere Fleck bekommt den Namen darüber, der untere darunter.
  const hoeher = [...flecken].sort((a, b) => a.p.y - b.p.y)[0];
  for (const { id, p } of flecken) {
    ring(ctx, p, r, `rgb(${GOLD})`, 3);
    const hoch = id === hoeher?.id ? -1 : 1;
    schrift(ctx, jeSprache(`${koerperName(id)}s Schatten`, `${koerperName(id)}’s shadow`),
      Math.min(400, Math.max(125, p.x)), p.y + hoch * (r + 24), { lage: 'center', groesse: 28, farbe: `rgb(${GOLD})` });
  }
  ctx.restore();
}

/** Aus der Nähe: Io vorn, sein Schatten auf den Wolken, dazwischen die gestrichelte Linie vom Sonnenlicht. */
export function zeichneFinsternisOrt(ctx: CanvasRenderingContext2D): void {
  const jd = bildJd();
  if (jd === undefined) return;
  const io = imBild(positionAt('io', bodyIndex, jd));
  const ort = schattenAufJupiter('io', jd);
  const fleck = ort ? imBild(ort) : null;
  if (!io || !fleck) return;
  const r = Math.max(22, radiusImBild(ort!, radiusKm('io')) + 10);
  const moondRand = radiusImBild(positionAt('io', bodyIndex, jd), radiusKm('io'));
  const d = Math.hypot(fleck.x - io.x, fleck.y - io.y);
  if (d > moondRand + r) {
    ctx.save();
    ctx.setLineDash([10, 9]);
    const u = (moondRand + 6) / d;
    const v = 1 - (r + 4) / d;
    linie(ctx, { x: io.x + (fleck.x - io.x) * u, y: io.y + (fleck.y - io.y) * u },
      { x: io.x + (fleck.x - io.x) * v, y: io.y + (fleck.y - io.y) * v }, `rgba(${GOLD}, 0.95)`, 3);
    ctx.restore();
  }
  ring(ctx, fleck, r, `rgb(${GOLD})`, 4);
  schrift(ctx, koerperName('io'), io.x, io.y + moondRand + 30, { lage: 'center', groesse: 36 });
  schrift(ctx, jeSprache('sein Schatten', 'its shadow'), Math.min(380, Math.max(120, fleck.x)), fleck.y - r - 26,
    { lage: 'center', groesse: 32, farbe: `rgb(${GOLD})` });
}

/* ---------- Draufsichten ---------- */

export interface JupiterDraufsicht {
  mitte: Punkt;
  /** Punkt im Bild zu einer Lage relativ zum Jupiter (km). */
  bild: (rel: Vec3) => Punkt;
  pxJeKm: number;
}

/** Draufsicht von Norden, mitgedreht: Die Sonne steht senkrecht über dem Jupiter. */
export function jupiterDraufsicht(jd: number, mitte: Punkt, pxJeKm: number): JupiterDraufsicht {
  const j = positionAt('jupiter', bodyIndex, jd);
  const r = Math.hypot(j.x, j.y);
  const hoch = { x: -j.x / r, y: -j.y / r };
  return {
    mitte, pxJeKm,
    bild: (rel) => ({
      x: mitte.x + (rel.x * hoch.y - rel.y * hoch.x) * pxJeKm,
      y: mitte.y - (rel.x * hoch.x + rel.y * hoch.y) * pxJeKm,
    }),
  };
}

/** Lage des Mondes relativ zum Jupiter. */
const relativ = (mond: string, jd: number): Vec3 => minus(positionAt(mond, bodyIndex, jd), positionAt('jupiter', bodyIndex, jd));

const FARBE: Record<string, string> = { io: '#f0d75c', europa: '#d5e4ff' };
const UMLAUF: Record<string, number> = { io: 1.769138, europa: EUROPA_UMLAUF_TAGE };

function bahnKreis(ctx: CanvasRenderingContext2D, d: JupiterDraufsicht, mond: string, jd: number): void {
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i <= 120; i++) {
    const p = d.bild(relativ(mond, jd + (i / 120) * UMLAUF[mond]!));
    if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();
  ctx.restore();
}

/** Jupiter maßstäblich samt Nachtseite (unten). */
function jupiterScheibe(ctx: CanvasRenderingContext2D, d: JupiterDraufsicht): number {
  const r = radiusKm('jupiter') * d.pxJeKm;
  punktMitName(ctx, d.mitte, '#d8b488', r);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.beginPath();
  ctx.arc(d.mitte.x, d.mitte.y, r, 0, Math.PI);
  ctx.fill();
  return r;
}

/** Sonne oben mit Strahlen nach unten. */
function sonnenlicht(ctx: CanvasRenderingContext2D, y: number, bis: number): void {
  const x = 270;
  for (const dx of [-150, -90, 90, 150]) {
    linie(ctx, { x: x + dx, y: y - 4 }, { x: x + dx, y: bis }, `rgba(${GOLD}, 0.45)`, 2);
    linie(ctx, { x: x + dx - 7, y: bis - 11 }, { x: x + dx, y: bis }, `rgba(${GOLD}, 0.7)`, 2);
    linie(ctx, { x: x + dx + 7, y: bis - 11 }, { x: x + dx, y: bis }, `rgba(${GOLD}, 0.7)`, 2);
  }
  const schein = ctx.createRadialGradient(x, y, 0, x, y, 40);
  schein.addColorStop(0, 'rgba(255, 244, 200, 1)');
  schein.addColorStop(0.45, 'rgba(255, 190, 60, 0.95)');
  schein.addColorStop(1, 'rgba(255, 160, 30, 0)');
  punktMitName(ctx, { x, y }, schein as unknown as string, 40);
  schrift(ctx, koerperName('sun'), x + 42, y, { groesse: 28 });
}

/** Schattenstreifen vom Mond weg von der Sonne (im Bild nach unten), bis er auf etwas trifft. */
function streifen(ctx: CanvasRenderingContext2D, p: Punkt, bisY: number): void {
  linie(ctx, p, { x: p.x, y: bisY }, 'rgba(190, 55, 55, 0.85)', 7);
}

/** Vollendete Runden seit dem ersten Bild der Einstellung `takt`. */
export const runden = (mond: string, jd: number): number =>
  Math.max(0, Math.floor((jd - (JD_DOPPEL - EUROPA_UMLAUF_TAGE)) / UMLAUF[mond]! + 0.02));

const TAKT_MITTE: Punkt = { x: 265, y: 492 };
const TAKT_PX = 182 / 671_100;

/** Io und Europa um den Jupiter; zielen beide Schatten auf ihn, leuchtet ein goldener Ring. */
export function zeichneMondTakt(ctx: CanvasRenderingContext2D): void {
  const jd = bildJd();
  if (jd === undefined) return;
  const d = jupiterDraufsicht(jd, TAKT_MITTE, TAKT_PX);
  sonnenlicht(ctx, 210, 280);
  for (const id of MONDE_DOPPEL) bahnKreis(ctx, d, id, jd);
  const rj = jupiterScheibe(ctx, d);
  const flecken = MONDE_DOPPEL.map((id) => schattenAufJupiter(id, jd));
  schrift(ctx, koerperName('jupiter'), d.mitte.x + rj + 20, d.mitte.y, { groesse: 26 });
  for (const [i, id] of MONDE_DOPPEL.entries()) {
    const p = d.bild(relativ(id, jd));
    const fleck = flecken[i];
    // Der Streifen endet auf dem Jupiter, wenn er ihn trifft, sonst hinter der äußeren Bahn.
    const oben = p.y < d.mitte.y && Math.abs(p.x - d.mitte.x) < rj;
    streifen(ctx, p, oben ? d.mitte.y - rj : Math.min(p.y + 120, 684));
    if (fleck) punktMitName(ctx, d.bild(minus(fleck, positionAt('jupiter', bodyIndex, jd))), '#000000', 4);
  }
  if (flecken.every((f) => f !== null)) ring(ctx, d.mitte, rj + 12, `rgb(${GOLD})`, 4);
  for (const id of MONDE_DOPPEL) {
    const p = d.bild(relativ(id, jd));
    const links = p.x < d.mitte.x - 1;
    punktMitName(ctx, p, FARBE[id]!, 13, { text: koerperName(id), dx: links ? -22 : 22, dy: 0, lage: links ? 'right' : 'left' });
  }
  for (const [i, id] of MONDE_DOPPEL.entries()) {
    const x = i === 0 ? 150 : 370;
    schrift(ctx, koerperName(id), x, 706, { lage: 'center', groesse: 30, farbe: FARBE[id]! });
    schrift(ctx, `${runden(id, jd)} ×`, x, 750, { lage: 'center', groesse: 52, farbe: FARBE[id]! });
  }
}
