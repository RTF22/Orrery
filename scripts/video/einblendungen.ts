/**
 * Einblendungen über dem Bild der App, etwa die Sichtlinie Erde → Mars. Die App
 * zeichnet so etwas nicht; die Ebene ist ein eigenes <canvas>, das nur die
 * Videoaufnahme in die Seite einfügt. Läuft in der Seite (per Vite) und in
 * Vitest; importiert aus src/, deshalb nie von Node-Skripten laden.
 */
import * as THREE from 'three';
import { bodyIndex } from '../../src/data/index';
import { scaledPositionAt } from '../../src/sim/scale';
import { worldToRender } from '../../src/render/units';
import { dargestellterMassstab } from '../../src/store/himmelsansicht';
import { useStore } from '../../src/store/index';
import { letztePose } from '../../src/render/camera/controller';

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

/** Bildschirmpunkt (Pixel) des Körpers im gezeigten Bild; null hinter der Kamera. */
export function bildschirmPunkt(id: string): Punkt | null {
  const w = window as unknown as { kamera?: THREE.PerspectiveCamera };
  const pose = letztePose();
  if (!w.kamera || !pose) return null;
  const massstab = dargestellterMassstab(useStore.getState());
  const weltKm = scaledPositionAt(id, bodyIndex, pose.jd, massstab);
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

function ebene(): HTMLCanvasElement {
  let c = document.getElementById(EBENE_ID) as HTMLCanvasElement | null;
  if (!c) {
    c = document.createElement('canvas');
    c.id = EBENE_ID;
    c.style.cssText = 'position:fixed;left:0;top:0;width:100vw;height:100vh;pointer-events:none;z-index:2147483647;';
    document.body.appendChild(c);
  }
  if (c.width !== window.innerWidth || c.height !== window.innerHeight) {
    c.width = window.innerWidth;
    c.height = window.innerHeight;
  }
  return c;
}

/** Leert die Ebene und zeichnet, was `art` verlangt (null: nichts). */
export function aktualisiereEinblendung(art: 'sichtlinie' | null): void {
  const c = ebene();
  const ctx = c.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, c.width, c.height);
  if (art !== 'sichtlinie') return;
  const erde = bildschirmPunkt('earth');
  const mars = bildschirmPunkt('mars');
  if (!erde || !mars) return;
  zeichneSichtlinie(ctx, erde, mars, c.width, c.height);
}
