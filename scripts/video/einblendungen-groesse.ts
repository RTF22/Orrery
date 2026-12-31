/**
 * Zeichnungen des Kapitels „Größe“ der Mars-Woche: das Märchen vom Mars so groß wie der Vollmond, seine
 * wahre Größe, die Kette aus Marsscheiben, der Blick durchs Fernrohr und der helle Mars am Himmel. Mond und
 * Mars sind Aufnahmen aus der App (`scheiben.ts`), das Größenverhältnis kommt aus `positionAt`.
 * Die Zeit seit Beginn der Einstellung steckt in der Uhr: `JD_KAPITEL + lokal * KAPITEL_RATE`.
 */
import { bodyIndex } from '../../src/data/index';
import { equatorialToEcliptic } from '../../src/render/starfield';
import { positionAt } from '../../src/sim/orbit';
import { JD_KAPITEL, KAPITEL_RATE } from './drehbuch-mars';
import { richtungImBild, zeichneSterne } from './einblendungen-ceres';
import { GOLD, bildJd, jeSprache, koerperName, linie, punktMitName, ring, schrift, type Punkt } from './einblendungen-helfer';

/* ---------- Aufnahmen und Maße ---------- */

const NAMEN = ['mond', 'mars', 'erde', 'merkur', 'venus', 'erdevoll', 'jupiter', 'saturn', 'uranus', 'neptun', 'triton'] as const;
export type Scheibe = (typeof NAMEN)[number];
const scheiben: Partial<Record<Scheibe, HTMLImageElement>> = {};

/** Lädt die Scheiben, soweit sie vorliegen; `rendern.ts` wartet darauf vor dem ersten Bild. */
export async function ladeScheiben(): Promise<void> {
  for (const name of NAMEN) {
    const bild = new Image();
    bild.src = `${import.meta.env.BASE_URL}.video/standbilder/scheibe-${name}.png`;
    try {
      await bild.decode();
      scheiben[name] = bild;
    } catch {
      // Fehlt nur, wenn noch nicht aufgenommen; `scheibe` meldet es, sobald eine Zeichnung sie braucht.
    }
  }
}

export function scheibe(ctx: CanvasRenderingContext2D, name: Scheibe, mitte: Punkt, durchmesser: number): void {
  const bild = scheiben[name];
  if (!bild) throw new Error(`Scheibe „${name}“ fehlt: erst node scripts/video/scheiben.ts`);
  ctx.drawImage(bild, mitte.x - durchmesser / 2, mitte.y - durchmesser / 2, durchmesser, durchmesser);
}

/** Wie viele Mal der Mond am Himmel breiter ist als der Mars, am Tag der Aufnahme (20.02.2027). */
export function mondJeMars(jd = JD_KAPITEL): number {
  const e = positionAt('earth', bodyIndex, jd);
  const winkel = (id: 'moon' | 'mars'): number => {
    const p = positionAt(id, bodyIndex, jd);
    return bodyIndex[id]!.physical.radiusKm / Math.hypot(p.x - e.x, p.y - e.y, p.z - e.z);
  };
  return winkel('moon') / winkel('mars');
}

/** Sekunden seit Beginn der Einstellung. */
const lokal = (): number | undefined => {
  const jd = bildJd();
  return jd === undefined ? undefined : (jd - JD_KAPITEL) / KAPITEL_RATE;
};

const weich = (t: number, von: number, bis: number): number => {
  const u = Math.min(1, Math.max(0, (t - von) / (bis - von)));
  return u * u * (3 - 2 * u);
};

const hochformat = (): boolean => window.innerHeight > window.innerWidth;

/** Deckt das Bild der App ab, mit ein paar festen Sternen. */
export function nachthimmel(ctx: CanvasRenderingContext2D): void {
  const { innerWidth: b, innerHeight: h } = window;
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, b, h);
  const zufall = (n: number): number => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  for (let i = 0; i < 110; i++) {
    punktMitName(ctx, { x: zufall(i) * b, y: zufall(i + 200) * h }, 'rgba(255, 255, 255, 0.45)', 0.5 + 0.8 * zufall(i + 400) ** 3);
  }
}

/* ---------- Das Märchen und die Wahrheit ---------- */

function paar(): { mond: Punkt; mars: Punkt; d: number; namen: number; fuss: number } {
  return hochformat()
    ? { mond: { x: 135, y: 450 }, mars: { x: 358, y: 450 }, d: 218, namen: 590, fuss: 665 }
    : { mond: { x: 275, y: 270 }, mars: { x: 685, y: 270 }, d: 310, namen: 450, fuss: 450 };
}

function namen(ctx: CanvasRenderingContext2D): void {
  const p = paar();
  schrift(ctx, jeSprache('Vollmond', 'Full Moon'), p.mond.x, p.namen, { groesse: 30, lage: 'center' });
  schrift(ctx, koerperName('mars'), p.mars.x, p.namen, { groesse: 30, lage: 'center' });
}

function zeichneGroesseFrage(ctx: CanvasRenderingContext2D): void {
  const t = lokal();
  if (t === undefined) return;
  const p = paar();
  nachthimmel(ctx);
  scheibe(ctx, 'mond', p.mond, p.d);
  // Der Mars bläht sich auf die Größe des Monds auf.
  scheibe(ctx, 'mars', p.mars, p.d * (0.12 + 0.88 * weich(t, 0.2, 1.8)));
  namen(ctx);
  schrift(ctx, jeSprache('Montage: das Gerücht', 'Mock-up: the rumour'), window.innerWidth / 2,
    hochformat() ? p.fuss : window.innerHeight * 0.19, { groesse: hochformat() ? 40 : 34, farbe: `rgb(${GOLD})`, lage: 'center' });
}

/** Rotes Kreuz über dem Märchenbild, dann schrumpft der Mars auf seine wahre Größe. */
function zeichneGroesseNein(ctx: CanvasRenderingContext2D): void {
  const t = lokal();
  if (t === undefined) return;
  const p = paar();
  nachthimmel(ctx);
  scheibe(ctx, 'mond', p.mond, p.d);
  const u = weich(t, 2, 4);
  const d = p.d * mondJeMars() ** -u;
  scheibe(ctx, 'mars', p.mars, d);
  namen(ctx);

  ctx.save();
  ctx.globalAlpha = 1 - weich(t, 1.9, 2.5);
  const links = p.mond.x - p.d / 2 + 10;
  const rechts = p.mars.x + p.d / 2 - 10;
  const oben = p.mond.y - p.d / 2;
  const unten = p.mond.y + p.d / 2;
  for (const [von, bis, a, b] of [
    [0.15, 0.55, { x: links, y: oben }, { x: rechts, y: unten }], [0.55, 0.95, { x: rechts, y: oben }, { x: links, y: unten }],
  ] as const) {
    const s = weich(t, von, bis);
    if (s > 0) linie(ctx, a, { x: a.x + (b.x - a.x) * s, y: a.y + (b.y - a.y) * s }, '#ff3b30', 18);
  }
  ctx.restore();

  if (u >= 1) {
    punktMitName(ctx, p.mars, '#ff8a50', 1.2);
    ring(ctx, p.mars, 22, `rgb(${GOLD})`, 3);
    schrift(ctx, jeSprache('So klein ist er', 'This is its'), p.mars.x, p.mars.y + 56, { groesse: 25, farbe: `rgb(${GOLD})`, lage: 'center' });
    schrift(ctx, jeSprache('wirklich', 'true size'), p.mars.x, p.mars.y + 88, { groesse: 25, farbe: `rgb(${GOLD})`, lage: 'center' });
  }
}

/* ---------- 140 Scheiben ---------- */

export const KETTE = 140;

function zeichneGroesseVergleich(ctx: CanvasRenderingContext2D): void {
  const t = lokal();
  if (t === undefined) return;
  const hoch = hochformat();
  const mitte = hoch ? { x: 270, y: 440 } : { x: 480, y: 280 };
  const gross = hoch ? 400 : 380;
  const d = gross / mondJeMars();
  nachthimmel(ctx);
  scheibe(ctx, 'mond', mitte, gross);

  const n = Math.round(KETTE * weich(t, 0.8, 4.6));
  const anfang = mitte.x - KETTE * d / 2;
  /** Die Kette, um den Punkt `um` um `mal` vergrößert nach `nach`. */
  const kette = (mal: number, um: Punkt, nach: Punkt): void => {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
    ctx.fillRect(nach.x + (anfang - um.x) * mal, nach.y - (d / 2 + 1) * mal, n * d * mal, (d + 2) * mal);
    for (let i = 0; i < n; i++) {
      const p = { x: nach.x + (anfang + (i + 0.5) * d - um.x) * mal, y: nach.y };
      scheibe(ctx, 'mars', p, d * mal);
    }
  };
  kette(1, mitte, mitte);

  // Lupe: die Mitte der Kette, stark vergrößert.
  const lupe = hoch ? { x: 140, y: 698, r: 56 } : { x: 140, y: 280, r: 105 };
  const mal = hoch ? 11 : 16;
  ring(ctx, mitte, lupe.r / mal, '#ffffff', 2);
  linie(ctx, hoch ? { x: mitte.x - lupe.r / mal, y: mitte.y + 3 } : { x: mitte.x - lupe.r / mal, y: mitte.y },
    hoch ? { x: lupe.x, y: lupe.y - lupe.r } : { x: lupe.x + lupe.r, y: lupe.y }, 'rgba(255, 255, 255, 0.6)', 2);
  ctx.save();
  ctx.beginPath();
  ctx.arc(lupe.x, lupe.y, lupe.r, 0, 2 * Math.PI);
  ctx.clip();
  ctx.fillStyle = '#000000';
  ctx.fillRect(lupe.x - lupe.r, lupe.y - lupe.r, 2 * lupe.r, 2 * lupe.r);
  ctx.drawImage(ausschnitt(gross / lupe.r, mal), lupe.x - lupe.r, lupe.y - lupe.r, 2 * lupe.r, 2 * lupe.r);
  kette(mal, mitte, lupe);
  ctx.restore();
  ring(ctx, lupe, lupe.r, '#ffffff', 3);
  schrift(ctx, jeSprache('Lupe', 'Magnified'), lupe.x, lupe.y + lupe.r + (hoch ? 17 : 26), { groesse: 20, lage: 'center' });

  const z = hoch ? { x: 372, y: 700 } : { x: 822, y: 250 };
  schrift(ctx, String(n), z.x, z.y, { groesse: hoch ? 76 : 92, farbe: `rgb(${GOLD})`, lage: 'center' });
  schrift(ctx, jeSprache('Marsscheiben', 'Mars discs'), z.x, z.y + (hoch ? 52 : 68), { groesse: 26, farbe: `rgb(${GOLD})`, lage: 'center' });
}

/** Die Mondmitte hinter der Lupe: derselbe Ausschnitt der Aufnahme, `mal`-fach. */
function ausschnitt(durchmesserJeRadius: number, mal: number): HTMLCanvasElement {
  const bild = scheiben.mond!;
  const c = document.createElement('canvas');
  c.width = c.height = 240;
  const kante = bild.width * 2 / (durchmesserJeRadius * mal);
  c.getContext('2d')!.drawImage(bild, (bild.width - kante) / 2, (bild.height - kante) / 2, kante, kante, 0, 0, 240, 240);
  return c;
}

/* ---------- Fernrohr ---------- */

export const VERGROESSERUNG = 140;

/** Oben (quer: links) der Mond mit bloßem Auge, unten der Mars, der im Okular auf seine Größe wächst. */
function zeichneGroesseFernrohr(ctx: CanvasRenderingContext2D): void {
  const t = lokal();
  if (t === undefined) return;
  const hoch = hochformat();
  const mond = hoch ? { x: 270, y: 296 } : { x: 265, y: 275 };
  const okular = hoch ? { x: 270, y: 590 } : { x: 690, y: 275 };
  const d = hoch ? 226 : 300;
  const r = hoch ? 130 : 168;
  nachthimmel(ctx);
  scheibe(ctx, 'mond', mond, d);
  schrift(ctx, jeSprache('Mond mit bloßem Auge', 'Moon, naked eye'), mond.x, hoch ? 434 : 455, { groesse: 27, lage: 'center' });

  const mal = VERGROESSERUNG ** weich(t, 0.8, 5);
  ctx.save();
  ctx.beginPath();
  ctx.arc(okular.x, okular.y, r, 0, 2 * Math.PI);
  ctx.clip();
  ctx.fillStyle = '#05070d';
  ctx.fillRect(okular.x - r, okular.y - r, 2 * r, 2 * r);
  scheibe(ctx, 'mars', okular, d / mondJeMars() * mal);
  ctx.restore();
  ring(ctx, okular, r, '#8a94a8', 7);
  schrift(ctx, jeSprache(`Mars im Fernrohr: ${Math.round(mal)}-fach`, `Mars in a telescope: ${Math.round(mal)}×`),
    okular.x, hoch ? 746 : 462, { groesse: 29, farbe: `rgb(${GOLD})`, lage: 'center' });
}

/* ---------- Hell am Himmel ---------- */

/** Sirius: Rektaszension und Deklination (Grad). */
export const SIRIUS = [101.29, -16.72] as const;

function zeichneGroesseHell(ctx: CanvasRenderingContext2D): void {
  const jd = bildJd();
  if (jd === undefined) return;
  zeichneSterne(ctx);
  const m = positionAt('mars', bodyIndex, jd);
  const e = positionAt('earth', bodyIndex, jd);
  const leuchte = (p: Punkt, radius: number, rgb: string): void => {
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, radius);
    g.addColorStop(0, 'rgba(255, 255, 255, 1)');
    g.addColorStop(0.22, `rgba(${rgb}, 0.9)`);
    g.addColorStop(1, `rgba(${rgb}, 0)`);
    punktMitName(ctx, p, g as unknown as string, radius);
  };
  const sirius = richtungImBild(equatorialToEcliptic(...SIRIUS));
  if (sirius) {
    leuchte(sirius, 36, '190, 215, 255');
    schrift(ctx, 'Sirius', sirius.x, sirius.y + 50, { groesse: 30, lage: 'center' });
  }
  const mars = richtungImBild({ x: m.x - e.x, y: m.y - e.y, z: m.z - e.z });
  if (mars) {
    leuchte(mars, 32, '255, 120, 60');
    punktMitName(ctx, mars, '#ff9a6b', 8);
    schrift(ctx, koerperName('mars'), mars.x, mars.y - 48, { groesse: 38, farbe: '#ffb08a', lage: 'center' });
  }
  schrift(ctx, jeSprache('Februar 2027', 'February 2027'), window.innerWidth / 2, window.innerHeight * (hochformat() ? 0.72 : 0.82),
    { groesse: 30, lage: 'center' });
}

export const GROESSE_EINBLENDUNGEN = {
  groessefrage: zeichneGroesseFrage,
  groessenein: zeichneGroesseNein,
  groessevergleich: zeichneGroesseVergleich,
  groessefernrohr: zeichneGroesseFernrohr,
  groessehell: zeichneGroesseHell,
} satisfies Record<string, (ctx: CanvasRenderingContext2D) => void>;
