/**
 * Zeichnungen des Kapitels „Erdblick“ der Mars-Woche: der Marsabend mit der Erde als Abendstern, der Blick
 * durchs Fernrohr auf Erde und Mond und die Erdsichel. Richtungen, Winkelabstände, Phase und Entfernung
 * kommen aus `positionAt`, der Horizont aus dem Marspol, die Sterne aus dem Katalog der App. Die Erdscheibe ist eine Aufnahme aus der App
 * (`scheiben.ts`, Blick aus der Richtung des Mars, Norden der Ekliptik oben). Die Zeit seit Beginn der
 * Einstellung steckt in der Uhr: `JD_ERDBLICK + lokal * KAPITEL_RATE`.
 */
import { bodyIndex } from '../../src/data/index';
import sterne from '../../src/data/stars/hyg.json';
import { equatorialToEcliptic, type StarRecord } from '../../src/render/starfield';
import { positionAt } from '../../src/sim/orbit';
import type { Vec3 } from '../../src/sim/types';
import { JD_ERDBLICK, KAPITEL_RATE } from './drehbuch-mars';
import { nachthimmel, scheibe } from './einblendungen-groesse';
import { GOLD, GRAD, bildJd, jeSprache, koerperName, linie, punktMitName, ring, schrift, type Punkt } from './einblendungen-helfer';

/* ---------- Geometrie ---------- */

const minus = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const mal = (a: Vec3, b: Vec3): number => a.x * b.x + a.y * b.y + a.z * b.z;
const kreuz = (a: Vec3, b: Vec3): Vec3 => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const einheit = (a: Vec3): Vec3 => {
  const r = Math.hypot(a.x, a.y, a.z);
  return { x: a.x / r, y: a.y / r, z: a.z / r };
};
const winkelDeg = (a: Vec3, b: Vec3): number => Math.acos(Math.min(1, Math.max(-1, mal(einheit(a), einheit(b))))) / GRAD;

/** Vom Mittelpunkt des Mars aus (km, ekliptikal). */
function vomMars(id: 'sun' | 'earth' | 'moon', jd: number): Vec3 {
  return minus(positionAt(id, bodyIndex, jd), positionAt('mars', bodyIndex, jd));
}

export interface Erdblick {
  abstandKm: number;
  /** Winkelabstand der Erde von der Sonne. */
  sonnenabstandDeg: number;
  /** Winkelabstand zwischen Erde und Mond in Bogenminuten. */
  mondMinuten: number;
  /** Beleuchteter Anteil der Erdscheibe. */
  anteil: number;
  erdDurchmesserSek: number;
}

export function erdblickWerte(jd = JD_ERDBLICK): Erdblick {
  const erde = vomMars('earth', jd);
  const abstandKm = Math.hypot(erde.x, erde.y, erde.z);
  const e = positionAt('earth', bodyIndex, jd);
  const zurSonne = { x: -e.x, y: -e.y, z: -e.z };
  const zumMars = { x: -erde.x, y: -erde.y, z: -erde.z };
  return {
    abstandKm,
    sonnenabstandDeg: winkelDeg(erde, vomMars('sun', jd)),
    mondMinuten: winkelDeg(erde, vomMars('moon', jd)) * 60,
    anteil: (1 + Math.cos(winkelDeg(zurSonne, zumMars) * GRAD)) / 2,
    erdDurchmesserSek: 2 * Math.asin(bodyIndex['earth']!.physical.radiusKm / abstandKm) / GRAD * 3600,
  };
}

/** Standort auf dem Mars: geografische Breite und Tiefe der Sonne unter dem Horizont (Grad). */
export const BREITE_DEG = 18;
export const SONNE_HOEHE_DEG = -8;

interface Horizont { oben: Vec3; nord: Vec3; ost: Vec3 }

/** Horizontsystem eines Orts auf `BREITE_DEG`, an dem die Sonne abends `SONNE_HOEHE_DEG` hoch steht. */
function horizont(jd: number): Horizont {
  const { raDeg, decDeg } = bodyIndex['mars']!.physical.pole!;
  const k = einheit(equatorialToEcliptic(raDeg, decDeg));
  const s = einheit(vomMars('sun', jd));
  const dek = Math.asin(mal(s, k));
  const e1 = einheit(minus(s, { x: k.x * mal(s, k), y: k.y * mal(s, k), z: k.z * mal(s, k) }));
  const e2 = kreuz(k, e1);
  const b = BREITE_DEG * GRAD;
  const stunde = Math.acos((Math.sin(SONNE_HOEHE_DEG * GRAD) - Math.sin(b) * Math.sin(dek)) / (Math.cos(b) * Math.cos(dek)));
  const teil = (i: 'x' | 'y' | 'z'): number => Math.cos(b) * (Math.cos(stunde) * e1[i] + Math.sin(stunde) * e2[i]) + Math.sin(b) * k[i];
  const oben = { x: teil('x'), y: teil('y'), z: teil('z') };
  const nord = einheit(minus(k, { x: oben.x * mal(k, oben), y: oben.y * mal(k, oben), z: oben.z * mal(k, oben) }));
  return { oben, nord, ost: kreuz(nord, oben) };
}

export interface AmHimmel { azimutDeg: number; hoeheDeg: number }

export function vomOrt(id: 'sun' | 'earth', jd = JD_ERDBLICK): AmHimmel {
  const h = horizont(jd);
  const d = einheit(vomMars(id, jd));
  return { azimutDeg: (Math.atan2(mal(d, h.ost), mal(d, h.nord)) / GRAD + 360) % 360, hoeheDeg: Math.asin(mal(d, h.oben)) / GRAD };
}

let sternenhimmel: (AmHimmel & { mag: number })[] | undefined;
/** Die Sterne des Katalogs über dem Horizont desselben Orts zur selben Zeit. */
export function sterneVomOrt(): readonly (AmHimmel & { mag: number })[] {
  if (sternenhimmel) return sternenhimmel;
  const h = horizont(JD_ERDBLICK);
  return (sternenhimmel = (sterne as StarRecord[]).flatMap((stern) => {
    const d = einheit(equatorialToEcliptic(stern.ra, stern.dec));
    const hoeheDeg = Math.asin(mal(d, h.oben)) / GRAD;
    if (hoeheDeg <= 0) return [];
    return [{ azimutDeg: (Math.atan2(mal(d, h.ost), mal(d, h.nord)) / GRAD + 360) % 360, hoeheDeg, mag: stern.mag }];
  }));
}

/** Rechts und oben im Bild, wenn man auf die Erde blickt und der Horizont waagerecht liegt. */
function blickachsen(jd: number): { blick: Vec3; rechts: Vec3; oben: Vec3 } {
  const blick = einheit(vomMars('earth', jd));
  const z = horizont(jd).oben;
  const oben = einheit(minus(z, { x: blick.x * mal(z, blick), y: blick.y * mal(z, blick), z: blick.z * mal(z, blick) }));
  return { blick, rechts: kreuz(blick, oben), oben };
}

/** Richtung von der Erde zum Mond im Bild (Einheitsvektor, `y` nach unten). */
export function mondRichtung(jd = JD_ERDBLICK): Punkt {
  const { rechts, oben } = blickachsen(jd);
  const d = minus(einheit(vomMars('moon', jd)), einheit(vomMars('earth', jd)));
  const [x, y] = [mal(d, rechts), -mal(d, oben)];
  const r = Math.hypot(x, y);
  return { x: x / r, y: y / r };
}

/** Richtung zur Sonne im Fernrohrbild (Einheitsvektor, `y` nach unten). */
export function sonnenRichtung(jd = JD_ERDBLICK): Punkt {
  const { rechts, oben } = blickachsen(jd);
  const s = einheit(vomMars('sun', jd));
  const [x, y] = [mal(s, rechts), -mal(s, oben)];
  const r = Math.hypot(x, y);
  return { x: x / r, y: y / r };
}

/** Richtung von der Erde zum Mars (ekliptikal, Grad): von dort nimmt `scheiben.ts` die Erde auf. */
export function richtungZumMars(jd = JD_ERDBLICK): { azGrad: number; elGrad: number } {
  const d = einheit(vomMars('earth', jd));
  return { azGrad: Math.atan2(-d.y, -d.x) / GRAD, elGrad: Math.asin(-d.z) / GRAD };
}

/** Winkel im Uhrzeigersinn, um den die Aufnahme gedreht werden muss (Bogenmaß). */
function drehung(jd: number): number {
  const { rechts, oben } = blickachsen(jd);
  const nord = { x: 0, y: 0, z: 1 };
  return Math.atan2(mal(nord, rechts), mal(nord, oben));
}

/* ---------- Der Marsabend ---------- */

const hochformat = (): boolean => window.innerHeight > window.innerWidth;
const gold = `rgb(${GOLD})`;
const grau = '#c4b4ae';

const lokal = (): number | undefined => {
  const jd = bildJd();
  return jd === undefined ? undefined : (jd - JD_ERDBLICK) / KAPITEL_RATE;
};
const stufe = (t: number, von: number, bis: number): number => {
  const u = Math.min(1, Math.max(0, (t - von) / (bis - von)));
  return u * u * (3 - 2 * u);
};

const zufall = (n: number): number => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

interface Abend {
  erde: Punkt; sonne: Punkt; horizont: number; mio: string;
  /** Pixel je Grad und Azimut in der Bildmitte. */
  jeGrad: number; mitte: number;
  /** 0: der nahe Blick, 1: der weite Himmel. */
  weit: number;
}

const zwischen = (a: number, b: number, u: number): number => a + (b - a) * u;

/** `weit` weicht vom Abendbild zurück: ein größerer Ausschnitt desselben Himmels. */
function lage(weit = 0): Abend {
  const hoch = hochformat();
  const erde = vomOrt('earth');
  const sonne = vomOrt('sun');
  const jeGrad = hoch ? zwischen(15, 6.5, weit) : zwischen(12.5, 6, weit);
  const horizontY = hoch ? zwischen(668, 700, weit) : zwischen(408, 430, weit);
  const mitte = (erde.azimutDeg + sonne.azimutDeg) / 2;
  const punkt = (a: AmHimmel): Punkt =>
    ({ x: window.innerWidth / 2 + (a.azimutDeg - mitte) * jeGrad, y: horizontY - a.hoeheDeg * jeGrad });
  const mio = Math.round(erdblickWerte().abstandKm / 1e6);
  return {
    erde: punkt(erde), sonne: punkt(sonne), horizont: horizontY, mio: jeSprache(`${mio} Mio. km`, `${mio} million km`),
    jeGrad, mitte, weit,
  };
}

/** Die Sterne an ihren Plätzen; im weiten Bild kommen die schwächeren dazu. Am Horizont schluckt sie der Staub. */
function abendsterne(ctx: CanvasRenderingContext2D, a: Abend): void {
  const grenze = zwischen(4.3, 6, a.weit);
  for (const stern of sterneVomOrt()) {
    if (stern.mag > grenze) continue;
    const x = window.innerWidth / 2 + ((stern.azimutDeg - a.mitte + 540) % 360 - 180) * a.jeGrad;
    const y = a.horizont - stern.hoeheDeg * a.jeGrad;
    if (x < 0 || x > window.innerWidth || y < 0) continue;
    const deckung = Math.min(1, stern.hoeheDeg / 14) * Math.min(0.9, 0.3 + 0.2 * (grenze - stern.mag));
    punktMitName(ctx, { x, y }, `rgba(255, 252, 245, ${deckung})`, Math.max(0.8, 3.2 - 0.48 * stern.mag));
  }
}

/** Staubhimmel mit blauem Schein über der untergegangenen Sonne, flache Ebene mit Felsen, die Erde als Stern. */
function abendbild(ctx: CanvasRenderingContext2D, a: Abend): void {
  const { innerWidth: b, innerHeight: h } = window;
  const himmel = ctx.createLinearGradient(0, 0, 0, a.horizont);
  himmel.addColorStop(0, '#0c0807');
  himmel.addColorStop(0.55, '#2a1c19');
  himmel.addColorStop(0.85, '#5a3d33');
  himmel.addColorStop(1, '#7d5b4a');
  ctx.fillStyle = himmel;
  ctx.fillRect(0, 0, b, h);
  const blau = ctx.createRadialGradient(a.sonne.x, a.horizont + 20, 0, a.sonne.x, a.horizont + 20, hochformat() ? 330 : 300);
  blau.addColorStop(0, 'rgba(185, 215, 245, 0.95)');
  blau.addColorStop(0.35, 'rgba(105, 150, 205, 0.55)');
  blau.addColorStop(1, 'rgba(90, 130, 190, 0)');
  ctx.fillStyle = blau;
  ctx.fillRect(0, 0, b, a.horizont);
  abendsterne(ctx, a);

  const p = a.erde;
  const hof = zwischen(34, 9, a.weit);
  const schein = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, hof);
  schein.addColorStop(0, 'rgba(235, 245, 255, 1)');
  schein.addColorStop(0.18, 'rgba(160, 200, 255, 0.75)');
  schein.addColorStop(1, 'rgba(140, 185, 255, 0)');
  punktMitName(ctx, p, schein as unknown as string, hof);
  punktMitName(ctx, p, '#eaf3ff', zwischen(5.5, 3.6, a.weit));

  // Ferne Hügel, Ebene und flache Felsen.
  const kamm = (x: number): number => a.horizont - 6 - 7 * Math.sin(x / 93 + 2) - 4 * Math.sin(x / 37);
  ctx.fillStyle = '#48291c';
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= b + 6; x += 6) ctx.lineTo(x, kamm(x));
  ctx.lineTo(b, h);
  ctx.closePath();
  ctx.fill();
  const boden = ctx.createLinearGradient(0, a.horizont + 6, 0, h);
  boden.addColorStop(0, '#41261a');
  boden.addColorStop(1, '#22130d');
  ctx.fillStyle = boden;
  ctx.fillRect(0, a.horizont + 6, b, h - a.horizont);
  for (let i = 0; i < 46; i++) {
    const tief = zufall(i + 20) ** 1.3;
    const x = zufall(i + 70) * b;
    const y = a.horizont + 14 + tief * (h - a.horizont);
    const gross = 6 + 38 * tief * (0.4 + zufall(i + 120));
    ctx.fillStyle = '#6b4330';
    ctx.beginPath();
    ctx.ellipse(x, y, gross, gross * 0.36, 0, Math.PI, 2 * Math.PI);
    ctx.fill();
    ctx.fillStyle = '#291710';
    ctx.beginPath();
    ctx.ellipse(x, y, gross, gross * 0.14, 0, 0, Math.PI);
    ctx.fill();
  }
}

/** Unter dem Horizont steht, wo die Sonne ist. */
function sonnenmarke(ctx: CanvasRenderingContext2D, a: Abend): void {
  const x = a.sonne.x;
  const y = a.horizont + (hochformat() ? 34 : 30);
  linie(ctx, { x, y: y - 24 }, { x: x - 9, y: y - 12 }, '#cfe2ff', 3);
  linie(ctx, { x, y: y - 24 }, { x: x + 9, y: y - 12 }, '#cfe2ff', 3);
  schrift(ctx, jeSprache('Sonne, gerade untergegangen', 'the Sun has just set'), x, y + 4,
    { groesse: 26, farbe: '#cfe2ff', lage: 'center' });
}

const nameAmStern = (ctx: CanvasRenderingContext2D, p: Punkt, deckung: number): void => {
  ctx.save();
  ctx.globalAlpha = deckung;
  schrift(ctx, koerperName('earth'), p.x + 30, p.y, { groesse: 38 });
  ctx.restore();
};

function zeichneErdblickFrage(ctx: CanvasRenderingContext2D): void {
  const t = lokal();
  if (t === undefined) return;
  const a = lage();
  abendbild(ctx, a);
  ring(ctx, a.erde, 26 + 40 * (1 - stufe(t, 0.2, 1)), `rgba(${GOLD}, ${stufe(t, 0.2, 0.6)})`, 3);
  nameAmStern(ctx, a.erde, stufe(t, 0.5, 1));
  schrift(ctx, jeSprache('Marsabend im Januar 2027', 'A Martian evening, January 2027'), window.innerWidth / 2,
    a.horizont + (hochformat() ? 82 : 66), { groesse: hochformat() ? 24 : 22, farbe: grau, lage: 'center' });
}

function zeichneErdblickAbend(ctx: CanvasRenderingContext2D): void {
  const t = lokal();
  if (t === undefined) return;
  const a = lage();
  abendbild(ctx, a);
  nameAmStern(ctx, a.erde, 1);
  schrift(ctx, a.mio, a.erde.x + 30, a.erde.y + 36, { groesse: 25, farbe: gold });
  sonnenmarke(ctx, a);
}

/** Zurückweichen: Die Erde wird ein Punkt unter vielen; erst am Ende steht wieder ihr Name daran. */
function zeichneErdblickAlle(ctx: CanvasRenderingContext2D): void {
  const t = lokal();
  if (t === undefined) return;
  const a = lage(stufe(t, 0.2, 3));
  abendbild(ctx, a);
  const u = stufe(t, 3, 3.4);
  if (u === 0) return;
  ctx.save();
  ctx.globalAlpha = u;
  ring(ctx, a.erde, 17, `rgb(${GOLD})`, 3);
  schrift(ctx, koerperName('earth'), a.erde.x + 28, a.erde.y, { groesse: 34, farbe: gold });
  ctx.restore();
}

/* ---------- Fernrohr ---------- */

function okularFeld(): { mitte: Punkt; r: number } {
  return hochformat() ? { mitte: { x: 270, y: 470 }, r: 212 } : { mitte: { x: 480, y: 292 }, r: 178 };
}

function okular(ctx: CanvasRenderingContext2D, mitte: Punkt, r: number, innen: () => void): void {
  ctx.save();
  ctx.beginPath();
  ctx.arc(mitte.x, mitte.y, r, 0, 2 * Math.PI);
  ctx.clip();
  ctx.fillStyle = '#04060b';
  ctx.fillRect(mitte.x - r, mitte.y - r, 2 * r, 2 * r);
  innen();
  ctx.restore();
  ring(ctx, mitte, r, '#a3aec4', 6);
}

function gluehen(ctx: CanvasRenderingContext2D, p: Punkt, radius: number, rgb: string, kern: number): void {
  const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, radius);
  g.addColorStop(0, `rgba(${rgb}, 1)`);
  g.addColorStop(0.3, `rgba(${rgb}, 0.45)`);
  g.addColorStop(1, `rgba(${rgb}, 0)`);
  punktMitName(ctx, p, g as unknown as string, radius);
  punktMitName(ctx, p, `rgb(${rgb})`, kern);
}

/** Abstand Erde–Mond im Fernrohrbild als Anteil des Okularradius. */
const MOND_IM_OKULAR = 1.1;

function zeichneErdblickMond(ctx: CanvasRenderingContext2D): void {
  const t = lokal();
  if (t === undefined) return;
  const a = lage();
  const hoch = hochformat();
  abendbild(ctx, a);
  const u = stufe(t, 0.3, 1.8);
  if (u === 0) {
    nameAmStern(ctx, a.erde, 1);
    return;
  }
  // Der Ausschnitt wächst vom Stern zum Okular, die beiden Punkte rücken auseinander.
  const ziel = okularFeld();
  const mitte = { x: a.erde.x + (ziel.mitte.x - a.erde.x) * u, y: a.erde.y + (ziel.mitte.y - a.erde.y) * u };
  const r = 26 + (ziel.r - 26) * u;
  const richtung = mondRichtung();
  const halb = ziel.r * MOND_IM_OKULAR / 2 * u;
  const erde = { x: mitte.x - richtung.x * halb, y: mitte.y - richtung.y * halb };
  const mond = { x: mitte.x + richtung.x * halb, y: mitte.y + richtung.y * halb };
  okular(ctx, mitte, r, () => {
    gluehen(ctx, erde, 46, '190, 220, 255', 11);
    gluehen(ctx, mond, 30, '176, 172, 166', 8);
  });
  if (u < 1) return;
  schrift(ctx, koerperName('earth'), erde.x, erde.y + 56, { groesse: 36, lage: 'center' });
  schrift(ctx, jeSprache('Mond', 'Moon'), mond.x, mond.y - 44, { groesse: 30, lage: 'center' });
  const grad = (erdblickWerte().mondMinuten / 60).toFixed(1);
  const x = hoch ? 270 : 814;
  const zeilen = hoch
    ? [jeSprache(`Fernrohr: nur ${grad.replace('.', ',')}° auseinander`, `Telescope: only ${grad}° apart`)]
    : [jeSprache('Fernrohr:', 'Telescope:'), jeSprache(`nur ${grad.replace('.', ',')}° auseinander`, `only ${grad}° apart`)];
  zeilen.forEach((text, i) => schrift(ctx, text, x, (hoch ? 720 : 270) + 32 * i, { groesse: hoch ? 26 : 23, farbe: gold, lage: 'center' }));
}

function zeichneErdblickSichel(ctx: CanvasRenderingContext2D): void {
  const t = lokal();
  if (t === undefined) return;
  const hoch = hochformat();
  const mitte = hoch ? { x: 270, y: 428 } : { x: 480, y: 268 };
  const r = hoch ? 214 : 162;
  const d = r * 1.82 * (0.6 + 0.4 * stufe(t, 0, 2));
  nachthimmel(ctx);
  okular(ctx, mitte, r, () => {
    ctx.save();
    ctx.translate(mitte.x, mitte.y);
    ctx.rotate(drehung(JD_ERDBLICK));
    // Heller als aufgenommen, sonst geht die schmale Sichel auf dem Handy unter.
    ctx.filter = 'brightness(1.7)';
    scheibe(ctx, 'erde', { x: 0, y: 0 }, d);
    ctx.restore();
    // Feiner Rand: So groß ist die ganze Kugel.
    ring(ctx, mitte, d / 2, 'rgba(160, 180, 215, 0.35)', 1.5);
  });
  const w = erdblickWerte();
  // Pfeil außen am Okular: Von dort kommt das Licht.
  const s = sonnenRichtung();
  if (t > 2) {
    const auf = (l: number): Punkt => ({ x: mitte.x + s.x * l, y: mitte.y + s.y * l });
    const spitze = auf(r + 46);
    const gelb = '#ffd66b';
    linie(ctx, auf(r + 10), spitze, gelb, 5);
    for (const k of [-1, 1]) {
      const q = auf(r + 32);
      linie(ctx, spitze, { x: q.x - k * s.y * 11, y: q.y + k * s.x * 11 }, gelb, 5);
    }
    const text = auf(r + 28);
    schrift(ctx, jeSprache('zur Sonne', 'to the Sun'), text.x + 22, text.y, { groesse: 24, farbe: gelb });
  }
  const prozent = Math.round(w.anteil * 100);
  const mio = Math.round(w.abstandKm / 1e6);
  const x = hoch ? 270 : 820;
  schrift(ctx, jeSprache(`${prozent} % beleuchtet`, `${prozent}% lit`), x, hoch ? 718 : 250,
    { groesse: hoch ? 38 : 30, farbe: gold, lage: 'center' });
  schrift(ctx, jeSprache(`aus ${mio} Mio. km`, `from ${mio} million km`), x, hoch ? 756 : 290,
    { groesse: hoch ? 24 : 22, farbe: '#8e99b0', lage: 'center' });
}

export const ERDBLICK_EINBLENDUNGEN = {
  erdblickfrage: zeichneErdblickFrage,
  erdblickabend: zeichneErdblickAbend,
  erdblickmond: zeichneErdblickMond,
  erdblicksichel: zeichneErdblickSichel,
  erdblickalle: zeichneErdblickAlle,
} satisfies Record<string, (ctx: CanvasRenderingContext2D) => void>;
