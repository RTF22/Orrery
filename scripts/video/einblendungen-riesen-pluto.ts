/**
 * Kapitel „Neptun und Pluto“ (Hoch- und Querformat): beide Bahnen aus der Simulation von Norden, die Jahre
 * 1979 bis 1999 mit den Abständen zur Sonne, das Kippen in die Seitenansicht und der Takt drei zu zwei.
 * Die Zeichenebene dreht um die Verbindung der beiden scheinbaren Kreuzungen (1971 und 2003); sie liegt
 * waagrecht, Plutos Sonnennähe unten. Alles maßstäblich, nur die Körper vergrößert.
 */
import { bodyIndex } from '../../src/data/index';
import { AU_KM, positionAt } from '../../src/sim/orbit';
import { dateToJd } from '../../src/sim/time';
import type { Vec3 } from '../../src/sim/types';
import { laenge, mal } from '../../src/sim/vektor';
import { JD_RIESEN } from './drehbuch-riesen';
import { nachthimmel } from './einblendungen-groesse';
import { GOLD, GRAD, jeSprache, koerperName, linie, punktMitName, ring, schrift, type Punkt } from './einblendungen-helfer';
import { anteil, hinweis, hochformat, masslinie, mische, weich } from './einblendungen-mond-helfer';
import { zahl } from './einblendungen-riesen-encke';

const gold = `rgb(${GOLD})`;
const BLAU = '#6fb1ff';
const PLUTO = '#ffb27a';
const jd = (utc: string): number => dateToJd(new Date(`${utc}Z`));

/** Ort in AE, heliozentrisch, Ekliptik J2000. */
export const ortAe = (id: 'neptune' | 'pluto', t: number): Vec3 => mal(positionAt(id, bodyIndex, t), 1 / AU_KM);

/** Scheinbare Kreuzungen in der Draufsicht (dort liegt Pluto weit über der Neptunbahn). */
export const JD_KREUZUNG = [jd('1971-02-28T00:00'), jd('2003-08-26T00:00')] as const;

/** Umlaufzeiten nach den Bahnraten der App, Tage. */
export const umlaufTage = (id: 'neptune' | 'pluto'): number => 36525 * 360 / bodyIndex[id]!.orbit!.LDot;

/** Winkel, um den die Ebene gedreht wird, damit die Kreuzungen waagrecht unten liegen. */
function dreh(): number {
  const [a, b] = [ortAe('pluto', JD_KREUZUNG[0]), ortAe('pluto', JD_KREUZUNG[1])];
  return -Math.atan2(b.y - a.y, b.x - a.x);
}

/** Ort in den gedrehten Achsen: x entlang der Kreuzungen, y zur Sonnenferne hin, z über der Ekliptik. */
export function gedreht(v: Vec3): Vec3 {
  const w = dreh();
  return { x: v.x * Math.cos(w) - v.y * Math.sin(w), y: v.x * Math.sin(w) + v.y * Math.cos(w), z: v.z };
}

export interface Ansicht { mitte: Punkt; s: number; y: number; z: number; kipp: number }

/** Bildpunkt: `kipp` 0 ist die Draufsicht, 90 die Seitenansicht. */
export function bei(a: Ansicht, v: Vec3): Punkt {
  const g = gedreht(v);
  const [c, sn] = [Math.cos(a.kipp * GRAD), Math.sin(a.kipp * GRAD)];
  return { x: a.mitte.x + a.s * g.x, y: a.mitte.y - a.s * ((g.y - a.y) * c + (g.z - a.z) * sn) };
}

/** Ganze Bahnen von oben. */
export const ganz = (): Ansicht => (hochformat()
  ? { mitte: { x: 258, y: 480 }, s: 5.1, y: 9.5, z: 0, kipp: 0 }
  : { mitte: { x: 480, y: 290 }, s: 4.4, y: 9.5, z: 0, kipp: 0 });

/** Nah an den Kreuzungen. */
export const nahe = (kipp = 0): Ansicht => (hochformat()
  ? { mitte: { x: 262, y: 520 }, s: 8.1, y: -22, z: 4, kipp }
  : { mitte: { x: 480, y: 300 }, s: 8.5, y: -21, z: 4, kipp });

const zwischen = (a: Ansicht, b: Ansicht, u: number): Ansicht => ({
  mitte: { x: mische(a.mitte.x, b.mitte.x, u), y: mische(a.mitte.y, b.mitte.y, u) },
  s: mische(a.s, b.s, u), y: mische(a.y, b.y, u), z: mische(a.z, b.z, u), kipp: mische(a.kipp, b.kipp, u),
});

const bahnen = new Map<string, Vec3[]>();
function bahn(id: 'neptune' | 'pluto'): Vec3[] {
  let p = bahnen.get(id);
  if (!p) {
    p = Array.from({ length: 721 }, (_, i) => ortAe(id, JD_RIESEN - umlaufTage(id) / 2 + umlaufTage(id) * i / 720));
    bahnen.set(id, p);
  }
  return p;
}

/** Oben endet die Zeichnung unter dem Titel. */
const oberkante = (): number => (hochformat() ? 200 : 82);

/** Reicht die Linie in den Titelstreifen, wird sie darunter weich ausgeblendet. */
function zug(ctx: CanvasRenderingContext2D, punkte: readonly Punkt[], farbe: string, breite: number): void {
  ctx.save();
  ctx.strokeStyle = farbe;
  if (punkte.some((p) => p.y < oberkante())) {
    const g = ctx.createLinearGradient(0, oberkante(), 0, oberkante() + 70);
    g.addColorStop(0, `${farbe}00`);
    g.addColorStop(1, farbe);
    ctx.strokeStyle = g;
  }
  ctx.lineWidth = breite;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  punkte.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.stroke();
  ctx.restore();
}

/** Sonne und beide Bahnen; im Hochformat bleibt der Titelstreifen frei. */
function grundriss(ctx: CanvasRenderingContext2D, a: Ansicht): void {
  nachthimmel(ctx);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, oberkante(), window.innerWidth, window.innerHeight);
  ctx.clip();
  zug(ctx, bahn('neptune').map((v) => bei(a, v)), BLAU, 3);
  zug(ctx, bahn('pluto').map((v) => bei(a, v)), PLUTO, 3);
  const s = bei(a, { x: 0, y: 0, z: 0 });
  punktMitName(ctx, s, '#ffdf7a', 11);
  ctx.restore();
}

function sonnenname(ctx: CanvasRenderingContext2D, a: Ansicht): void {
  const s = bei(a, { x: 0, y: 0, z: 0 });
  schrift(ctx, koerperName('sun'), s.x, s.y + 28, { groesse: 22, lage: 'center' });
}

function koerper(ctx: CanvasRenderingContext2D, a: Ansicht, id: 'neptune' | 'pluto', t: number): Punkt {
  const p = bei(a, ortAe(id, t));
  punktMitName(ctx, p, id === 'neptune' ? BLAU : PLUTO, id === 'neptune' ? 11 : 8);
  return p;
}

/**
 * Ort eines Namens neben dem Punkt `p`, von der Sonne aus nach außen (`weg` = 1) oder innen (−1): so weit,
 * dass der Rand der Schrift die Bahnlinie um mindestens 12 px verfehlt.
 */
export function daneben(s: Punkt, p: Punkt, weg: 1 | -1): Punkt {
  const l = Math.hypot(p.x - s.x, p.y - s.y) || 1;
  const u = { x: (p.x - s.x) / l, y: (p.y - s.y) / l };
  const d = 16 + 48 * Math.abs(u.x) + 16 * Math.abs(u.y);
  return { x: p.x + weg * d * u.x, y: p.y + weg * d * u.y };
}

/** Namen an festen Zeitpunkten der Bahn: Neptun innen, Pluto außen; `pluto` ist die Deckkraft seines Namens. */
function bahnnamen(ctx: CanvasRenderingContext2D, a: Ansicht, pluto = 1): void {
  const s = bei(a, { x: 0, y: 0, z: 0 });
  for (const [id, t, farbe, weg] of [
    ['neptune', jd('1905-01-01T00:00'), BLAU, -1], ['pluto', jd('2090-01-01T00:00'), PLUTO, 1],
  ] as const) {
    const o = daneben(s, bei(a, ortAe(id, t)), weg);
    ctx.save();
    if (id === 'pluto') ctx.globalAlpha *= pluto;
    schrift(ctx, koerperName(id), o.x, o.y, { groesse: 26, farbe, lage: 'center' });
    ctx.restore();
  }
}

const massstabHinweis = (ctx: CanvasRenderingContext2D, seite = false): void => {
  const hoch = hochformat();
  hinweis(ctx, seite ? 'Höhen maßstäblich · Körper vergrößert' : 'Körper vergrößert', seite ? 'heights to scale · bodies enlarged' : 'bodies enlarged',
    hoch ? 262 : seite ? 24 : 936, hoch ? 776 : seite ? 512 : 466, hoch ? 'center' : seite ? 'left' : 'right');
};

function zeichneFrage(ctx: CanvasRenderingContext2D): void {
  const p = anteil();
  if (p === undefined) return;
  const a = ganz();
  grundriss(ctx, a);
  sonnenname(ctx, a);
  bahnnamen(ctx, a);
  koerper(ctx, a, 'neptune', JD_RIESEN);
  koerper(ctx, a, 'pluto', JD_RIESEN);
  if (p > 0.2) {
    for (const t of JD_KREUZUNG) {
      const k = bei(a, ortAe('pluto', t));
      ring(ctx, k, 17 + 4 * Math.max(0, Math.sin(14 * p)), gold, 3);
      schrift(ctx, '?', k.x, k.y + 42, { groesse: 40, farbe: gold, lage: 'center' });
    }
  }
  massstabHinweis(ctx);
}

export const JAHR_VON = jd('1979-01-01T00:00');
export const JAHR_BIS = jd('1999-02-11T00:00');

function zeichneBahnen(ctx: CanvasRenderingContext2D): void {
  const p = anteil();
  if (p === undefined) return;
  const hoch = hochformat();
  const a = zwischen(ganz(), nahe(), weich(p, 0.12, 0.36));
  const t = mische(JAHR_VON, JAHR_BIS, Math.min(1, Math.max(0, (p - 0.38) / 0.54)));
  grundriss(ctx, a);
  if (p < 0.3) {
    sonnenname(ctx, a);
    // Plutos Name verschwindet, bevor ihn die Fahrt durch den Titel zieht.
    bahnnamen(ctx, a, 1 - weich(p, 0.11, 0.17));
  } else {
    sonnenname(ctx, a);
  }
  if (p > 0.36) {
    // Das Stück, auf dem Pluto näher an der Sonne ist.
    zug(ctx, Array.from({ length: 121 }, (_, i) => bei(a, ortAe('pluto', JAHR_VON + (t - JAHR_VON) * i / 120))), '#ffffff', 7);
  }
  const jetzt = p > 0.36 ? t : JAHR_VON;
  const n = koerper(ctx, a, 'neptune', jetzt);
  const pl = koerper(ctx, a, 'pluto', jetzt);
  if (p > 0.36) {
    schrift(ctx, koerperName('pluto'), pl.x, pl.y - 30, { groesse: 26, farbe: PLUTO, lage: 'center' });
    // Außen neben der Bahn; am rechten Bildrand innen.
    const aussen = daneben(bei(a, { x: 0, y: 0, z: 0 }), n, 1);
    const no = aussen.x > window.innerWidth - 60 ? daneben(bei(a, { x: 0, y: 0, z: 0 }), n, -1) : aussen;
    schrift(ctx, koerperName('neptune'), no.x, no.y, { groesse: 26, farbe: BLAU, lage: 'center' });
    if (p > 0.55) {
      const mitte = bei(a, ortAe('pluto', (JAHR_VON + JAHR_BIS) / 2));
      // Hochkant tiefer: Neptuns Name steht dort innen neben der Bahn.
      const y = mitte.y - (hoch ? 74 : 104);
      linie(ctx, { x: mitte.x, y: y + 18 }, { x: mitte.x, y: mitte.y - 10 }, 'rgba(255, 255, 255, 0.7)', 2);
      schrift(ctx, jeSprache('hier näher als Neptun', 'closer than Neptune here'), mitte.x, y, { groesse: 24, lage: 'center' });
    }
    const x = hoch ? 262 : 480;
    const oben = hoch ? 232 : 112;
    schrift(ctx, String(new Date((jetzt - 2440587.5) * 86400000).getUTCFullYear()), hoch ? x : 80, hoch ? oben : 160, { groesse: 48, lage: 'center' });
    const [rp, rn] = [laenge(ortAe('pluto', jetzt)), laenge(ortAe('neptune', jetzt))];
    const zeilen = [
      [jeSprache('Abstand zur Sonne (× Erde–Sonne)', 'Distance from the Sun (× Earth–Sun)'), '#ffffff'],
      [`${koerperName('pluto')}: ${zahl(rp, 1)}`, PLUTO],
      [`${koerperName('neptune')}: ${zahl(rn, 1)}`, BLAU],
    ] as const;
    if (hoch) {
      schrift(ctx, zeilen[0][0], x, 676, { groesse: 23, lage: 'center' });
      schrift(ctx, zeilen[1][0], x - 105, 718, { groesse: 32, farbe: PLUTO, lage: 'center' });
      schrift(ctx, zeilen[2][0], x + 105, 718, { groesse: 32, farbe: BLAU, lage: 'center' });
    } else {
      schrift(ctx, jeSprache('Abstand zur', 'Distance from'), 24, 225, { groesse: 23 });
      schrift(ctx, jeSprache('Sonne', 'the Sun'), 24, 255, { groesse: 23 });
      schrift(ctx, jeSprache('(× Erde–Sonne)', '(× Earth–Sun)'), 24, 290, { groesse: 20 });
      schrift(ctx, zeilen[1][0], 24, 355, { groesse: 30, farbe: PLUTO });
      schrift(ctx, zeilen[2][0], 24, 395, { groesse: 30, farbe: BLAU });
    }
  }
  massstabHinweis(ctx);
}

/** Höhe Plutos über der Neptunbahn an der scheinbaren Kreuzung `i`, AE. */
export function hoeheUeber(i: 0 | 1): { pluto: Vec3; neptun: Vec3; ae: number } {
  const pluto = ortAe('pluto', JD_KREUZUNG[i]);
  const lang = Math.atan2(pluto.y, pluto.x);
  // Der Punkt der Neptunbahn in derselben Richtung von der Sonne.
  let neptun = bahn('neptune')[0]!;
  let best = Infinity;
  for (const v of bahn('neptune')) {
    const d = Math.abs(Math.atan2(Math.sin(Math.atan2(v.y, v.x) - lang), Math.cos(Math.atan2(v.y, v.x) - lang)));
    if (d < best) { best = d; neptun = v; }
  }
  return { pluto, neptun, ae: pluto.z - neptun.z };
}

function zeichneSeite(ctx: CanvasRenderingContext2D): void {
  const p = anteil();
  if (p === undefined) return;
  const hoch = hochformat();
  const u = weich(p, 0.08, 0.5);
  // Am Ende quer etwas näher, damit die Höhen nebeneinander Platz haben.
  const a = zwischen(nahe(), { ...nahe(90), s: hoch ? 9.6 : 11 }, u);
  grundriss(ctx, a);
  if (u < 0.5) sonnenname(ctx, a);
  const kreuz = [hoeheUeber(0), hoeheUeber(1)] as const;
  kreuz.forEach((k) => {
    const [oben, unten] = [bei(a, k.pluto), bei(a, { ...k.pluto, z: k.neptun.z })];
    punktMitName(ctx, oben, PLUTO, 8);
    punktMitName(ctx, unten, BLAU, 8);
    if (p > 0.52) {
      masslinie(ctx, oben, unten, gold, 4);
      // Zweizeilig unter der Maßlinie, links und rechts vom Namen Neptuns.
      const x = Math.min(window.innerWidth - (hoch ? 135 : 24), Math.max(hoch ? 92 : 24, unten.x));
      schrift(ctx, `${zahl(k.ae, 1)} ×`, x, unten.y + 54, { groesse: 30, farbe: gold, lage: 'center' });
      schrift(ctx, jeSprache('Erde–Sonne', 'Earth–Sun'), x, unten.y + 86, { groesse: 24, farbe: gold, lage: 'center' });
    }
  });
  // Während des Kippens ohne Namen: Die Bahnen laufen dann quer durcheinander.
  if (u > 0.2 && u < 0.85) {
    massstabHinweis(ctx, true);
    return;
  }
  const hochPunkt = bei(a, ortAe('pluto', jd('1989-09-01T00:00')));
  schrift(ctx, koerperName('pluto'), hochPunkt.x, hochPunkt.y - 34, { groesse: 30, farbe: PLUTO, lage: 'center' });
  // Am Anfang innen neben der Bahn, von der Seite unter dem ganzen Neptunkreis.
  const sonne = bei(a, { x: 0, y: 0, z: 0 });
  const innen = daneben(sonne, bei(a, ortAe('neptune', jd('2010-01-01T00:00'))), -1);
  const unten = Math.max(...bahn('neptune').map((v) => bei(a, v)).filter((q) => Math.abs(q.x - sonne.x) < 70).map((q) => q.y));
  // Quer läge der Name sonst neben dem Titel.
  const no = u <= 0.2 ? { x: innen.x, y: Math.max(innen.y, 150) } : { x: sonne.x, y: unten + 28 };
  schrift(ctx, koerperName('neptune'), no.x, no.y, { groesse: 30, farbe: BLAU, lage: 'center' });
  if (u > 0.9) {
    schrift(ctx, jeSprache('Plutos Bahn ist gekippt', 'Pluto’s orbit is tilted'), hoch ? 262 : 480, hoch ? 300 : 125,
      { groesse: 30, farbe: PLUTO, lage: 'center' });
  }
  massstabHinweis(ctx, true);
}

/** Dauer des gezeigten Takts in Tagen: drei Neptunumläufe. */
export const TAKT_TAGE = 3 * umlaufTage('neptune');

function zeichneTakt(ctx: CanvasRenderingContext2D): void {
  const p = anteil();
  if (p === undefined) return;
  const hoch = hochformat();
  const u = Math.min(1, Math.max(0, (p - 0.04) / 0.82));
  const a = ganz();
  if (!hoch) a.mitte = { x: 400, y: 290 };
  else a.mitte = { x: 258, y: 440 };
  grundriss(ctx, a);
  sonnenname(ctx, a);
  // Jeder läuft seine ganzen Runden: Pluto zwei, Neptun drei (der Unterschied der Dauern liegt unter 1 %).
  const n = koerper(ctx, a, 'neptune', JD_RIESEN + u * 3 * umlaufTage('neptune'));
  const pl = koerper(ctx, a, 'pluto', JD_RIESEN + u * 2 * umlaufTage('pluto'));
  ctx.save();
  ctx.setLineDash([6, 8]);
  linie(ctx, n, pl, 'rgba(255, 255, 255, 0.55)', 2);
  ctx.restore();
  const runden = [['pluto', 2, PLUTO], ['neptune', 3, BLAU]] as const;
  runden.forEach(([id, ziel, farbe], i) => {
    const x = hoch ? 150 + 225 * i : 800;
    const y = hoch ? 664 : 170 + 120 * i;
    const jetzt = Math.floor(ziel * u + 1e-6);
    schrift(ctx, koerperName(id), x, y, { groesse: 30, farbe, lage: 'center' });
    schrift(ctx, jeSprache(`${jetzt} ${jetzt === 1 ? 'Runde' : 'Runden'}`, `${jetzt} ${jetzt === 1 ? 'lap' : 'laps'}`),
      x, y + 42, { groesse: 40, farbe, lage: 'center' });
  });
  const jahre = Math.round(u * TAKT_TAGE / 365.25 / 5) * 5;
  if (jahre > 0) {
    schrift(ctx, jeSprache(`rund ${jahre} Jahre`, `about ${jahre} years`), hoch ? 262 : 800, hoch ? 748 : 430,
      { groesse: 28, farbe: gold, lage: 'center' });
  }
  massstabHinweis(ctx);
}

export const PLUTO_EINBLENDUNGEN: Record<string, (ctx: CanvasRenderingContext2D) => void> = {
  stossfrage: zeichneFrage,
  stossbahnen: zeichneBahnen,
  stossseite: zeichneSeite,
  stosstakt: zeichneTakt,
};
