/**
 * Zeichnungen des Kapitels „Phobos“ der Mars-Woche: die Draufsicht von Norden, in der Phobos ein Fähnchen auf
 * dem Marsboden überholt, und die Seitenansicht mit der Flughöhe. Die Lage von Phobos kommt aus `positionAt`,
 * Radien und die Umdrehung des Mars aus den Körperdaten. Die Uhr des Kapitels steht in `phobosuhr` in der
 * Simulationszeit, in `phobosnah` zählt sie die Sekunden der Einstellung (`KAPITEL_RATE`).
 */
import { bodyIndex } from '../../src/data/index';
import { positionAt } from '../../src/sim/orbit';
import type { Vec3 } from '../../src/sim/types';
import { JD_KAPITEL, JD_PHOBOS, KAPITEL_RATE } from './drehbuch-mars';
import { nachthimmel, scheibe } from './einblendungen-groesse';
import { GOLD, GRAD, bildJd, jeSprache, koerperName, linie, punktMitName, ring, schrift, type Punkt } from './einblendungen-helfer';

/** Phobos vom Mittelpunkt des Mars aus (km, ekliptikal). */
function phobosVomMars(jd: number): Vec3 {
  const p = positionAt('phobos', bodyIndex, jd);
  const m = positionAt('mars', bodyIndex, jd);
  return { x: p.x - m.x, y: p.y - m.y, z: p.z - m.z };
}

const kreuz = (a: Vec3, b: Vec3): Vec3 => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const mal = (a: Vec3, b: Vec3): number => a.x * b.x + a.y * b.y + a.z * b.z;
const einheit = (a: Vec3): Vec3 => {
  const r = Math.hypot(a.x, a.y, a.z);
  return { x: a.x / r, y: a.y / r, z: a.z / r };
};

/** Winkel des Phobos in seiner Bahnebene seit `JD_PHOBOS` in Grad, im Drehsinn der Bahn, −180 bis 180. */
export function phobosWinkel(jd: number): number {
  const e1 = einheit(phobosVomMars(JD_PHOBOS));
  const e2 = einheit(kreuz(kreuz(e1, phobosVomMars(JD_PHOBOS + 0.05)), e1));
  const r = phobosVomMars(jd);
  return Math.atan2(mal(r, e2), mal(r, e1)) / GRAD;
}

/** Umlaufzeit des Phobos und Drehung des Mars in Stunden. */
export const phobosUmlaufH = (): number => bodyIndex['phobos']!.physical.rotationPeriodH;
export const marsDrehungH = (): number => bodyIndex['mars']!.physical.rotationPeriodH;

/** Zu Beginn steht Phobos so weit westlich (hinter) dem Fähnchen, in Grad. */
const RUECKSTAND = 100;

export interface Phobosuhr {
  stunden: number;
  /** Winkel des Fähnchens und des Phobos seit Beginn, ungekürzt, gegen den Uhrzeigersinn von Norden. */
  faehnchen: number;
  phobos: number;
  /** Winkel zwischen beiden am Marsmittelpunkt, −180 bis 180; negativ: Phobos ist noch im Westen. */
  abstand: number;
  /** Höher als der Horizont des Fähnchens. */
  sichtbar: boolean;
}

export function phobosuhr(jd: number): Phobosuhr {
  const stunden = (jd - JD_PHOBOS) * 24;
  // Der gebundene Winkel aus der Simulation, um die vollen Umläufe ergänzt.
  const grob = stunden / phobosUmlaufH() * 360;
  const phobos = grob + ((phobosWinkel(jd) - grob) % 360 + 540) % 360 - 180;
  const faehnchen = RUECKSTAND + stunden / marsDrehungH() * 360;
  const abstand = ((phobos - faehnchen) % 360 + 540) % 360 - 180;
  const grenze = Math.acos(bodyIndex['mars']!.physical.radiusKm / Math.hypot(...Object.values(phobosVomMars(jd)))) / GRAD;
  return { stunden, faehnchen, phobos, abstand, sichtbar: Math.abs(abstand) < grenze };
}

const hochformat = (): boolean => window.innerHeight > window.innerWidth;

const dauerText = (h: number): string => {
  const min = Math.round(h * 60);
  return `${Math.floor(min / 60)} h ${min % 60} min`;
};

/** Stein in Grau mit zwei Kratern; vergrößert gezeichnet. */
function mondchen(ctx: CanvasRenderingContext2D, p: Punkt, r: number): void {
  ctx.save();
  ctx.fillStyle = '#a7a39d';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, r * 1.2, r, -0.4, 0, 2 * Math.PI);
  ctx.fill();
  ctx.restore();
  punktMitName(ctx, { x: p.x - r * 0.35, y: p.y - r * 0.15 }, '#6f6b66', r * 0.34);
  punktMitName(ctx, { x: p.x + r * 0.45, y: p.y + r * 0.35 }, '#77736d', r * 0.2);
}

function pfeil(ctx: CanvasRenderingContext2D, von: Punkt, nach: Punkt, farbe: string, breite: number): void {
  linie(ctx, von, nach, farbe, breite);
  const w = Math.atan2(nach.y - von.y, nach.x - von.x);
  for (const s of [-1, 1]) {
    linie(ctx, nach, { x: nach.x - 17 * Math.cos(w + s * 0.5), y: nach.y - 17 * Math.sin(w + s * 0.5) }, farbe, breite);
  }
}

/* ---------- Draufsicht: Phobos überholt den Boden ---------- */

function zeichnePhobosUhr(ctx: CanvasRenderingContext2D): void {
  const jd = bildJd();
  if (jd === undefined) return;
  const u = phobosuhr(jd);
  const hoch = hochformat();
  const mitte = hoch ? { x: 270, y: 448 } : { x: 462, y: 290 };
  const a = hoch ? 182 : 166;
  const r = a * bodyIndex['mars']!.physical.radiusKm / Math.hypot(...Object.values(phobosVomMars(jd)));
  // Das Fähnchen beginnt oben.
  const ort = (grad: number, radius: number): Punkt => {
    const w = (grad - RUECKSTAND + 90) * GRAD;
    return { x: mitte.x + Math.cos(w) * radius, y: mitte.y - Math.sin(w) * radius };
  };
  nachthimmel(ctx);

  // Bahn und Spur der letzten Stunde.
  ring(ctx, mitte, a, 'rgba(255, 255, 255, 0.3)', 2);
  ctx.save();
  ctx.strokeStyle = 'rgba(214, 210, 204, 0.8)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  const bogen = Math.min(70, Math.max(0, u.phobos));
  ctx.arc(mitte.x, mitte.y, a, -(u.phobos - RUECKSTAND + 90) * GRAD, -(u.phobos - bogen - RUECKSTAND + 90) * GRAD);
  ctx.stroke();
  ctx.restore();

  // Mars mit Flecken, die sich mitdrehen.
  const g = ctx.createRadialGradient(mitte.x - r * 0.3, mitte.y - r * 0.3, 0, mitte.x, mitte.y, r);
  g.addColorStop(0, '#f08a55');
  g.addColorStop(1, '#a8431f');
  punktMitName(ctx, mitte, g as unknown as string, r);
  for (const [grad, weit, gross] of [[140, 0.55, 0.2], [215, 0.7, 0.14], [300, 0.45, 0.24], [30, 0.65, 0.12]] as const) {
    punktMitName(ctx, ort(u.faehnchen + grad, r * weit), 'rgba(95, 35, 20, 0.55)', r * gross);
  }
  // Drehsinn.
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(mitte.x, mitte.y, r * 0.4, 0.6, -3.6, true);
  ctx.stroke();
  ctx.restore();
  const am = (w: number): Punkt => ({ x: mitte.x + Math.cos(w) * r * 0.4, y: mitte.y + Math.sin(w) * r * 0.4 });
  pfeil(ctx, am(-3.4), am(-3.75), '#ffffff', 3);

  // Fähnchen mit Horizont: Osten liegt in Drehrichtung.
  const fuss = ort(u.faehnchen, r);
  const west = ort(u.faehnchen - 90, 1);
  const tang = { x: west.x - mitte.x, y: west.y - mitte.y };
  const lang = hoch ? 118 : 108;
  const ende = (s: number): Punkt => ({ x: fuss.x + tang.x * s * lang, y: fuss.y + tang.y * s * lang });
  linie(ctx, ende(1), ende(-1), 'rgba(150, 190, 255, 0.95)', 3);
  for (const [s, text] of [[1, 'W'], [-1, jeSprache('O', 'E')]] as const) {
    const p = ende(s * 1.14);
    schrift(ctx, text, p.x, p.y, { groesse: 30, farbe: '#a9c8ff', lage: 'center' });
  }
  const mast = ort(u.faehnchen, r + 30);
  linie(ctx, fuss, mast, '#ffffff', 3);
  const wimpel = ort(u.faehnchen + 9, r + 25);
  ctx.save();
  ctx.fillStyle = `rgb(${GOLD})`;
  ctx.beginPath();
  ctx.moveTo(mast.x, mast.y);
  ctx.lineTo(wimpel.x, wimpel.y);
  ctx.lineTo(ort(u.faehnchen, r + 17).x, ort(u.faehnchen, r + 17).y);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  const phobos = ort(u.phobos, a);
  if (u.sichtbar) linie(ctx, mast, phobos, `rgba(${GOLD}, 0.9)`, 3);
  mondchen(ctx, phobos, 11);
  // Oben und unten steht der Name neben dem Mond, sonst läge er auf der Uhr oder auf der Zeile darunter.
  const rechts = phobos.x >= mitte.x && phobos.x < window.innerWidth * 0.88 - 110;
  schrift(ctx, koerperName('phobos'), phobos.x + (rechts ? 20 : -20), phobos.y - 2, { groesse: 26, lage: rechts ? 'left' : 'right' });

  const stunde = `${jeSprache('Stunde', 'Hour')} ${Math.floor(u.stunden + 1e-6)}`;
  const zustand = !u.sichtbar ? jeSprache('unter dem Horizont', 'below the horizon')
    : u.abstand < 0 ? jeSprache('geht im Westen auf', 'rises in the west') : jeSprache('geht nach Osten unter', 'sets in the east');
  const farbe = u.sichtbar ? `rgb(${GOLD})` : '#8e99b0';
  const umlaeufe = Math.floor(Math.max(0, u.phobos) / 360);
  const drehungen = Math.floor((u.faehnchen - RUECKSTAND) / 360 + 0.002);
  const zeilen = [
    [koerperName('phobos'), jeSprache(`${umlaeufe} ${umlaeufe === 1 ? 'Umlauf' : 'Umläufe'}`, `${umlaeufe} ${umlaeufe === 1 ? 'orbit' : 'orbits'}`),
      jeSprache(`je ${dauerText(phobosUmlaufH())}`, `${dauerText(phobosUmlaufH())} each`)],
    [koerperName('mars'), jeSprache(`${drehungen} ${drehungen === 1 ? 'Drehung' : 'Drehungen'}`, `${drehungen} ${drehungen === 1 ? 'turn' : 'turns'}`),
      jeSprache(`je ${dauerText(marsDrehungH())}`, `${dauerText(marsDrehungH())} each`)],
  ] as const;
  zeilen.forEach(([name, zahl, je], i) => {
    const x = hoch ? (i === 0 ? 140 : 370) : (i === 0 ? 130 : 838);
    const y = hoch ? 712 : 190;
    schrift(ctx, name, x, y, { groesse: 26, lage: 'center' });
    schrift(ctx, zahl, x, y + 38, { groesse: 36, farbe: i === 0 ? `rgb(${GOLD})` : '#ff9a6b', lage: 'center' });
    schrift(ctx, je, x, y + 74, { groesse: 23, lage: 'center' });
  });
  schrift(ctx, stunde, hoch ? 270 : 130, hoch ? 226 : 140, { groesse: 34, lage: 'center' });
  schrift(ctx, zustand, hoch ? 270 : 165, hoch ? 672 : 430, { groesse: 30, farbe, lage: 'center' });
  schrift(ctx, jeSprache('Blick von Norden · Phobos vergrößert', 'Seen from the north · Phobos enlarged'),
    hoch ? 270 : 800, hoch ? 814 : 440, { groesse: hoch ? 21 : 18, farbe: '#8e99b0', lage: 'center' });
}

/* ---------- Seitenansicht: die Flughöhe ---------- */

/** Flughöhe des Phobos über dem Boden in km (große Halbachse minus Marsradius). */
export function flughoeheKm(): number {
  const jd = [...Array(32).keys()].map((i) => JD_PHOBOS + i * phobosUmlaufH() / 24 / 32);
  const mittel = jd.reduce((s, t) => s + Math.hypot(...Object.values(phobosVomMars(t))), 0) / jd.length;
  return mittel - bodyIndex['mars']!.physical.radiusKm;
}

function zeichnePhobosNah(ctx: CanvasRenderingContext2D): void {
  const jd = bildJd();
  if (jd === undefined) return;
  const t = (jd - JD_KAPITEL) / KAPITEL_RATE;
  const hoch = hochformat();
  const radius = hoch ? 150 : 165;
  const jeKm = radius / bodyIndex['mars']!.physical.radiusKm;
  const abstand = flughoeheKm() * jeKm;
  const mars = hoch ? { x: 270, y: 612 } : { x: 215, y: 280 };
  // Hoch: Phobos senkrecht über dem Mars; quer: daneben.
  const richtung = hoch ? { x: 0, y: -1 } : { x: 1, y: 0 };
  const auf = (d: number): Punkt => ({ x: mars.x + richtung.x * d, y: mars.y + richtung.y * d });
  const boden = auf(radius);
  const phobos = auf(radius + abstand);
  nachthimmel(ctx);
  scheibe(ctx, 'mars', mars, 2 * radius);
  schrift(ctx, koerperName('mars'), mars.x, mars.y + 40, { groesse: 30, lage: 'center' });
  mondchen(ctx, phobos, 11);
  schrift(ctx, koerperName('phobos'), phobos.x + 30, phobos.y, { groesse: 30 });

  // Maßpfeil zwischen Boden und Mond.
  const gold = `rgb(${GOLD})`;
  const a = auf(radius + 5);
  const b = auf(radius + abstand - 20);
  pfeil(ctx, a, b, gold, 4);
  pfeil(ctx, b, a, gold, 4);
  const km = jeSprache('6000 km', '6,000 km');
  const halb = auf(radius + abstand / 2);
  if (hoch) schrift(ctx, km, boden.x + 24, halb.y - 34, { groesse: 46, farbe: gold });
  else schrift(ctx, km, halb.x, halb.y - 40, { groesse: 46, farbe: gold, lage: 'center' });

  // Er kommt näher: ein gestrichelter Weg bis an den Boden.
  const u = Math.min(1, Math.max(0, (t - 3) / 1.2));
  if (u > 0) {
    ctx.save();
    ctx.setLineDash([8, 8]);
    const start = hoch ? { x: phobos.x - 34, y: phobos.y } : { x: phobos.x, y: phobos.y + 34 };
    const ziel = hoch ? { x: phobos.x - 34, y: phobos.y + 120 * u } : { x: phobos.x - 130 * u, y: phobos.y + 34 };
    linie(ctx, start, ziel, '#ff9a6b', 4);
    ctx.restore();
    pfeil(ctx, { x: (start.x + ziel.x * 4) / 5, y: (start.y + ziel.y * 4) / 5 }, ziel, '#ff9a6b', 4);
    const x = hoch ? phobos.x - 54 : phobos.x - 40;
    const y = hoch ? phobos.y + 60 : phobos.y + 66;
    const lage: CanvasTextAlign = hoch ? 'right' : 'center';
    schrift(ctx, jeSprache('kommt näher:', 'creeping closer:'), x, y, { groesse: 24, farbe: '#ff9a6b', lage });
    schrift(ctx, jeSprache('1,8 m je', '1.8 m per'), x, y + 30, { groesse: 24, farbe: '#ff9a6b', lage });
    schrift(ctx, jeSprache('Jahrhundert', 'century'), x, y + 60, { groesse: 24, farbe: '#ff9a6b', lage });
  }
  if (t > 5.4) {
    const zeilen: [string, string, number][] = [
      [jeSprache('in rund 50 Mio.', 'in about 50'), '#ffffff', 25], [jeSprache('Jahren:', 'million years:'), '#ffffff', 25],
      [jeSprache('Absturz', 'crash or'), '#ff9a6b', 31], [jeSprache('oder Zerfall', 'break-up'), '#ff9a6b', 31],
    ];
    zeilen.forEach(([text, farbe, groesse], i) => {
      const hier = hoch ? { x: 294, y: 338 + 34 * i } : { x: 828, y: 325 + 36 * i };
      schrift(ctx, text, hier.x, hier.y, { groesse, farbe, lage: hoch ? 'left' : 'center' });
    });
  }
  schrift(ctx, jeSprache('Mars und Abstand maßstäblich, Phobos vergrößert', 'Mars and distance to scale, Phobos enlarged'),
    hoch ? 270 : 690, hoch ? 150 : 140, { groesse: hoch ? 20 : 18, farbe: '#8e99b0', lage: 'center' });
}

export const PHOBOS_EINBLENDUNGEN = {
  phobosuhr: zeichnePhobosUhr,
  phobosnah: zeichnePhobosNah,
} satisfies Record<string, (ctx: CanvasRenderingContext2D) => void>;
