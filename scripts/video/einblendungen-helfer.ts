/**
 * Zeichenhelfer der Themen-Einblendungen (Punkt mit Name, Linie, Ring, Winkelbogen, Schrift).
 */
import { bodyIndex } from '../../src/data/index';
import { letztePose } from '../../src/render/camera/controller';
import { t } from '../../src/ui/i18n';
import { useStore } from '../../src/store/index';

export interface Punkt { x: number; y: number }

export const GRAD = Math.PI / 180;
export const GOLD = '255, 204, 77';
const SCHRIFT = '"Segoe UI", sans-serif';

/* ---------- Helfer für alle Themen ---------- */

/** Text mit dunklem Rand, damit er auch über Linien lesbar bleibt. */
export function schrift(
  ctx: CanvasRenderingContext2D, text: string, x: number, y: number,
  { groesse = 30, farbe = '#ffffff', lage = 'left' as CanvasTextAlign } = {},
): void {
  ctx.save();
  ctx.font = `600 ${groesse}px ${SCHRIFT}`;
  ctx.textAlign = lage;
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.8)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = farbe;
  ctx.fillText(text, x, y);
  ctx.restore();
}

export const koerperName = (id: string): string => t(bodyIndex[id]!.info.nameKey);

/** Gefüllter Punkt, auf Wunsch mit Name daneben (`dx`/`dy` ab der Punktmitte). */
export function punktMitName(
  ctx: CanvasRenderingContext2D, p: Punkt, farbe: string, radius: number,
  name?: { text: string; dx: number; dy: number; lage?: CanvasTextAlign; groesse?: number },
): void {
  ctx.save();
  ctx.fillStyle = farbe;
  ctx.beginPath();
  ctx.arc(p.x, p.y, radius, 0, 2 * Math.PI);
  ctx.fill();
  ctx.restore();
  if (name) schrift(ctx, name.text, p.x + name.dx, p.y + name.dy, { groesse: name.groesse, lage: name.lage });
}

export function linie(ctx: CanvasRenderingContext2D, a: Punkt, b: Punkt, farbe: string, breite = 2): void {
  ctx.save();
  ctx.strokeStyle = farbe;
  ctx.lineWidth = breite;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.restore();
}

export function ring(ctx: CanvasRenderingContext2D, mitte: Punkt, radius: number, farbe = `rgb(${GOLD})`, breite = 3): void {
  ctx.save();
  ctx.strokeStyle = farbe;
  ctx.lineWidth = breite;
  ctx.beginPath();
  ctx.arc(mitte.x, mitte.y, radius, 0, 2 * Math.PI);
  ctx.stroke();
  ctx.restore();
}

/** Bogen an `scheitel` auf kurzem Weg von der Richtung zu `a` zur Richtung zu `b`. */
export function winkelbogen(
  ctx: CanvasRenderingContext2D, scheitel: Punkt, a: Punkt, b: Punkt, radius: number, farbe = `rgb(${GOLD})`, breite = 4,
): void {
  const von = Math.atan2(a.y - scheitel.y, a.x - scheitel.x);
  const bis = Math.atan2(b.y - scheitel.y, b.x - scheitel.x);
  const weg = Math.atan2(Math.sin(bis - von), Math.cos(bis - von));
  ctx.save();
  ctx.strokeStyle = farbe;
  ctx.lineWidth = breite;
  ctx.beginPath();
  ctx.arc(scheitel.x, scheitel.y, radius, von, von + weg, weg < 0);
  ctx.stroke();
  ctx.restore();
}

export const bildJd = (): number | undefined => letztePose()?.jd;

/** Deutsch oder Englisch, wie die App gerade eingestellt ist. */
export const jeSprache = (de: string, en: string): string => (useStore.getState().ui.language === 'de' ? de : en);
