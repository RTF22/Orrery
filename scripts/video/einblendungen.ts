/**
 * Einblendungen über dem Bild der App, etwa die Sichtlinie Erde → Mars. Die App
 * zeichnet so etwas nicht; die Ebene ist ein eigenes <canvas>, das nur die
 * Videoaufnahme in die Seite einfügt. Läuft in der Seite (per Vite) und in
 * Vitest; importiert aus src/, deshalb nie von Node-Skripten laden.
 */
import * as THREE from 'three';
import { bodyIndex } from '../../src/data/index';
import { scaledPositionAt, scaledRadius } from '../../src/sim/scale';
import { erdAchsenEkliptik } from '../../src/sim/erde';
import { positionAt, rotationAt } from '../../src/sim/orbit';
import type { Vec3 } from '../../src/sim/types';
import { t } from '../../src/ui/i18n';
import { worldToRender } from '../../src/render/units';
import { dargestellterMassstab } from '../../src/store/himmelsansicht';
import { useStore } from '../../src/store/index';
import { letztePose } from '../../src/render/camera/controller';
import type { Einblendung } from './drehbuch';
import { zeichneThema } from './einblendungen-themen';
import { zeichneMond } from './einblendungen-mond';
import { zeichneRiesen } from './einblendungen-riesen';

export interface Punkt { x: number; y: number }

const EBENE_ID = 'video-einblendung';

/**
 * Verlängert den Strahl von `a` durch `b` bis zum Bildrand [0, breite] × [0, hoehe].
 * Fallen `a` und `b` zusammen (keine Richtung), kommt `b` zurück.
 */
export function verlaengereBisRand(a: Punkt, b: Punkt, breite: number, hoehe: number): Punkt {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (dx === 0 && dy === 0) return { x: b.x, y: b.y };
  // Nur Strahlparameter t > 0: ein Punkt a außerhalb des Bildes darf keine Linie rückwärts ergeben.
  const kandidaten: number[] = [];
  if (dx > 0) kandidaten.push((breite - a.x) / dx);
  else if (dx < 0) kandidaten.push((0 - a.x) / dx);
  if (dy > 0) kandidaten.push((hoehe - a.y) / dy);
  else if (dy < 0) kandidaten.push((0 - a.y) / dy);
  const positiv = kandidaten.filter((k) => k > 0);
  if (positiv.length === 0) return { x: b.x, y: b.y };
  const t = Math.min(...positiv);
  return { x: a.x + dx * t, y: a.y + dy * t };
}

/** Bildschirmpunkt (Pixel) des Körpers im gezeigten Bild, um `versatz` dargestellte Radien verschoben; null hinter der Kamera. */
export function bildschirmPunkt(id: string, versatz?: Vec3): Punkt | null {
  const w = window as unknown as { kamera?: THREE.PerspectiveCamera };
  const pose = letztePose();
  if (!w.kamera || !pose) return null;
  const massstab = dargestellterMassstab(useStore.getState());
  const mitte = scaledPositionAt(id, bodyIndex, pose.jd, massstab);
  const radius = versatz === undefined ? 0 : scaledRadius(bodyIndex[id]!, massstab);
  const v0 = versatz ?? { x: 0, y: 0, z: 0 };
  const weltKm = { x: mitte.x + radius * v0.x, y: mitte.y + radius * v0.y, z: mitte.z + radius * v0.z };
  const r = worldToRender(weltKm, pose.positionKm);
  const v = new THREE.Vector3(r.x, r.y, r.z).project(w.kamera);
  if (v.z > 1) return null;
  return { x: (v.x * 0.5 + 0.5) * window.innerWidth, y: (-v.y * 0.5 + 0.5) * window.innerHeight };
}

/** Weiße Linie, 70 % Deckkraft, 2 px: von der Erde durch den Mars bis zum Bildrand. */
export function zeichneSichtlinie(
  ctx: CanvasRenderingContext2D, erde: Punkt, mars: Punkt, breite: number, hoehe: number,
): void {
  const ende = verlaengereBisRand(erde, mars, breite, hoehe);
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(erde.x, erde.y);
  ctx.lineTo(ende.x, ende.y);
  ctx.stroke();
  ctx.restore();
}

/** Die Erdachse ragt an beiden Polen aus der Kugel, der Nordpol trägt ein N. */
function zeichneErdachse(ctx: CanvasRenderingContext2D): void {
  const jd = letztePose()?.jd;
  if (jd === undefined) return;
  const { nordpol } = erdAchsenEkliptik(jd);
  const bei = (r: number): Punkt | null => bildschirmPunkt('earth', { x: nordpol.x * r, y: nordpol.y * r, z: nordpol.z * r });
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 214, 102, 0.95)';
  ctx.fillStyle = 'rgba(255, 214, 102, 1)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (const s of [1, -1]) {
    const [a, b] = [bei(s), bei(1.3 * s)];
    if (!a || !b) continue;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  const n = bei(1.42);
  if (n) {
    ctx.font = '700 22px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', n.x, n.y);
  }
  ctx.restore();
}

/** Namen unter den Monden, rechts neben einer feinen Linie zum Punkt; in einer Gruppe steht der rechte Name am höchsten, so kreuzt keine Linie einen Namen. */
function zeichneMonde(ctx: CanvasRenderingContext2D, ids: readonly string[], breite: number): void {
  const monde = ids.flatMap((id) => {
    const p = bildschirmPunkt(id);
    return p === null ? [] : [{ p, name: t(bodyIndex[id]!.info.nameKey) }];
  }).sort((a, b) => b.p.x - a.p.x);
  ctx.save();
  ctx.font = '600 20px "Segoe UI", sans-serif';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.lineWidth = 1;
  let stufe = 0;
  monde.forEach(({ p, name }, i) => {
    const rechts = monde[i - 1];
    stufe = rechts !== undefined && rechts.p.x - p.x < 70 ? stufe + 1 : 0;
    const y = p.y + 58 + 30 * stufe;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y + 9);
    ctx.lineTo(p.x, y);
    ctx.stroke();
    ctx.fillText(name, Math.min(breite - 12 - ctx.measureText(name).width, p.x + 6), y - 20);
  });
  ctx.restore();
}

/** 22.01.2027, 12:14 UTC: Vollmond nahe dem erdnächsten Punkt, die Mitte der Vorderseite zeigt fast genau zur Erde. */
const JD_MONDSEITE = 2461428.01;

/** Richtung (ekliptikal, Bogenmaß) der Mitte der Mondvorderseite: ab `JD_MONDSEITE` dreht sie sich mit dem Mond der Simulation. */
export function mondseiteRichtung(jd: number): number {
  const massstab = dargestellterMassstab(useStore.getState());
  const mond = scaledPositionAt('moon', bodyIndex, JD_MONDSEITE, massstab);
  const erde = scaledPositionAt('earth', bodyIndex, JD_MONDSEITE, massstab);
  const drehung = rotationAt(bodyIndex['moon']!, jd) - rotationAt(bodyIndex['moon']!, JD_MONDSEITE);
  return Math.atan2(erde.y - mond.y, erde.x - mond.x) + drehung;
}

/** Mond als Scheibe, halb hell: die goldene Hälfte ist die Seite, die der Simulation nach zur Erde zeigt. */
function zeichneMondseite(ctx: CanvasRenderingContext2D): void {
  const jd = letztePose()?.jd;
  const erde = bildschirmPunkt('earth');
  const mond = bildschirmPunkt('moon');
  if (jd === undefined || !erde || !mond) return;
  const w = mondseiteRichtung(jd);
  // Weit vor dem Mond gemessen: Nahe Punkte fielen bei diesem Abstand auf dasselbe Pixel.
  const vorn = bildschirmPunkt('moon', { x: Math.cos(w) * 40, y: Math.sin(w) * 40, z: 0 });
  if (!vorn) return;
  const winkel = Math.atan2(vorn.y - mond.y, vorn.x - mond.x);
  const r = 17;
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 214, 102, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 6]);
  ctx.beginPath();
  ctx.moveTo(mond.x + Math.cos(winkel) * r, mond.y + Math.sin(winkel) * r);
  ctx.lineTo(erde.x, erde.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(mond.x, mond.y, r, 0, 2 * Math.PI);
  ctx.fillStyle = '#4a4f5c';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(mond.x, mond.y, r, winkel - Math.PI / 2, winkel + Math.PI / 2);
  ctx.closePath();
  ctx.fillStyle = 'rgb(255, 214, 102)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(mond.x, mond.y, r, 0, 2 * Math.PI);
  ctx.stroke();
  ctx.font = '600 20px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(t(bodyIndex['earth']!.info.nameKey), erde.x, erde.y + 14);
  ctx.restore();
}

/** Name eines Körpers in weißer Schrift mit dunklem Rand, damit er auch über Linien lesbar bleibt. */
function zeichneName(ctx: CanvasRenderingContext2D, id: string, x: number, y: number, groesse = 22): void {
  const name = t(bodyIndex[id]!.info.nameKey);
  ctx.font = `600 ${groesse}px "Segoe UI", sans-serif`;
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.75)';
  ctx.strokeText(name, x, y);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(name, x, y);
}

/** Farbe (RGB) und Radius des Scheins um die beiden Lichtpunkte. */
const SCHEIN: Record<string, readonly [string, number]> = { jupiter: ['255, 236, 200', 18], mars: ['255, 140, 90', 15] };

/** Deckkraft von Schein und Name: voll bis 9 px Scheibenradius, bei 19 px ist die echte Scheibe so groß wie der Schein. */
export function scheinDeckung(scheibenRadiusPx: number): number {
  return Math.min(1, Math.max(0, (19 - scheibenRadiusPx) / 10));
}

/** Radius der Planetenscheibe im Bild, in CSS-Pixeln. */
function scheibenRadiusPx(id: string, jd: number, fovGrad: number): number {
  const p = positionAt(id, bodyIndex, jd);
  const e = positionAt('earth', bodyIndex, jd);
  const winkel = Math.asin(bodyIndex[id]!.physical.radiusKm / Math.hypot(p.x - e.x, p.y - e.y, p.z - e.z));
  return (Math.tan(winkel) / Math.tan((fovGrad * Math.PI) / 360)) * (window.innerHeight / 2);
}

/**
 * Jupiter und Mars am Himmel: Name und ein heller Schein, denn die Lichtpunkte der App gehen auf dem Handy
 * unter. Beim Zoom bleiben beide, bis die echte Scheibe so groß wie der Schein ist, und gehen in sie über.
 */
function zeichnePlanetennamen(ctx: CanvasRenderingContext2D): void {
  const jd = letztePose()?.jd;
  if (jd === undefined) return;
  const { fovDeg } = useStore.getState().camera.geo;
  ctx.save();
  ctx.textAlign = 'center';
  for (const [id, [farbe, radius]] of Object.entries(SCHEIN)) {
    const p = bildschirmPunkt(id);
    const deckung = scheinDeckung(scheibenRadiusPx(id, jd, fovDeg));
    if (!p || deckung <= 0) continue;
    ctx.globalAlpha = deckung;
    const schein = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, radius);
    schein.addColorStop(0, 'rgba(255, 255, 255, 1)');
    schein.addColorStop(0.3, `rgba(${farbe}, 0.95)`);
    schein.addColorStop(1, `rgba(${farbe}, 0)`);
    ctx.fillStyle = schein;
    ctx.beginPath();
    ctx.arc(p.x, p.y, radius, 0, 2 * Math.PI);
    ctx.fill();
    zeichneName(ctx, id, p.x, p.y + 32);
  }
  ctx.restore();
}

/** 11.02.2027 und 19.02.2027: Oppositionen, um die der getroffene Planet einen Ring bekommt. */
export const JD_JUPITER_OPPOSITION = 2461447.543;
export const JD_MARS_OPPOSITION = 2461456.154;

/** Farbe und Punktradius der Draufsicht. */
const PUNKTE: Record<string, readonly [string, number]> = {
  earth: ['#5b9dff', 8], mars: ['#e8693c', 8], jupiter: ['#e3c59a', 13],
};

export function ringZiel(jd: number): 'jupiter' | 'mars' | null {
  if (Math.abs(jd - JD_JUPITER_OPPOSITION) < 1.5) return 'jupiter';
  return jd > JD_MARS_OPPOSITION - 0.3 ? 'mars' : null;
}

/** Schriftgröße der Namen in der Draufsicht. */
const NAME_DRAUFSICHT = 31;

/** Draufsicht: goldener Zeiger von der Sonne durch die Erde bis zum Bildrand, Planetenpunkte, Namen und Trefferring. */
function zeichneZeiger(ctx: CanvasRenderingContext2D): void {
  const jd = letztePose()?.jd;
  const sonne = bildschirmPunkt('sun');
  const erde = bildschirmPunkt('earth');
  if (jd === undefined || !sonne || !erde) return;
  const ende = verlaengereBisRand(sonne, erde, window.innerWidth, window.innerHeight);
  ctx.save();
  // Nach oben läuft der Zeiger aus, damit er nicht durch die Titel schneidet.
  const verlauf = ctx.createLinearGradient(0, window.innerHeight * 0.19, 0, window.innerHeight * 0.3);
  verlauf.addColorStop(0, 'rgba(255, 204, 77, 0)');
  verlauf.addColorStop(1, 'rgba(255, 204, 77, 0.95)');
  const punkte = Object.entries(PUNKTE).flatMap(([id, [farbe, radius]]) => {
    const p = bildschirmPunkt(id);
    return p ? [{ id, farbe, radius, p, x: p.x + radius + 16, y: p.y }] : [];
  });
  const namen = [...punkte, { id: 'sun', x: sonne.x + 28, y: sonne.y }];
  // Der Zeiger setzt an den Namen aus, statt durch die Schrift zu laufen.
  ctx.save();
  ctx.font = `600 ${NAME_DRAUFSICHT}px "Segoe UI", sans-serif`;
  const frei = new Path2D();
  frei.rect(0, 0, window.innerWidth, window.innerHeight);
  for (const n of namen) {
    const breite = ctx.measureText(t(bodyIndex[n.id]!.info.nameKey)).width;
    frei.rect(n.x - 5, n.y - NAME_DRAUFSICHT * 0.6, breite + 10, NAME_DRAUFSICHT * 1.2);
  }
  ctx.clip(frei, 'evenodd');
  ctx.strokeStyle = verlauf;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(sonne.x, sonne.y);
  ctx.lineTo(ende.x, ende.y);
  ctx.stroke();
  ctx.restore();
  const treffer = ringZiel(jd);
  ctx.textAlign = 'left';
  for (const { id, farbe, radius, p } of punkte) {
    ctx.fillStyle = farbe;
    ctx.beginPath();
    ctx.arc(p.x, p.y, radius, 0, 2 * Math.PI);
    ctx.fill();
    if (id === treffer) {
      ctx.strokeStyle = 'rgb(255, 204, 77)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius + 10, 0, 2 * Math.PI);
      ctx.stroke();
    }
  }
  for (const n of namen) zeichneName(ctx, n.id, n.x, n.y, NAME_DRAUFSICHT);
  ctx.restore();
}

const GALILEISCHE_MONDE = ['io', 'europa', 'ganymede', 'callisto'] as const;

function ebene(): HTMLCanvasElement {
  let c = document.getElementById(EBENE_ID) as HTMLCanvasElement | null;
  if (!c) {
    c = document.createElement('canvas');
    c.id = EBENE_ID;
    c.style.cssText = 'position:fixed;left:0;top:0;width:100vw;height:100vh;pointer-events:none;z-index:2147483647;';
    document.body.appendChild(c);
  }
  // In Gerätepixeln, damit Linien und Schrift auch in der Endfassung scharf sind.
  const breite = Math.round(window.innerWidth * window.devicePixelRatio);
  const hoehe = Math.round(window.innerHeight * window.devicePixelRatio);
  if (c.width !== breite || c.height !== hoehe) {
    c.width = breite;
    c.height = hoehe;
  }
  return c;
}

export { ladeScheiben as ladeBilder } from './einblendungen-groesse';

/** Leert die Ebene und zeichnet, was `art` verlangt (null: nichts). */
export function aktualisiereEinblendung(art: Einblendung | null): void {
  const c = ebene();
  const ctx = c.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
  zeichneThema(art, ctx);
  zeichneMond(art, ctx);
  zeichneRiesen(art, ctx);
  if (art === 'erdachse') zeichneErdachse(ctx);
  if (art === 'zeiger') zeichneZeiger(ctx);
  if (art === 'planetennamen') zeichnePlanetennamen(ctx);
  if (art === 'mondseite') zeichneMondseite(ctx);
  if (art === 'monde') zeichneMonde(ctx, GALILEISCHE_MONDE, window.innerWidth);
  if (art === 'kallisto') zeichneMonde(ctx, ['callisto'], window.innerWidth);
  if (art !== 'sichtlinie') return;
  const erde = bildschirmPunkt('earth');
  const mars = bildschirmPunkt('mars');
  if (!erde || !mars) return;
  zeichneSichtlinie(ctx, erde, mars, window.innerWidth, window.innerHeight);
}
