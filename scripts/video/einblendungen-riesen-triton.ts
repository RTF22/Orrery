/**
 * Kapitel „Triton“ (Hoch- und Querformat): der Mond gegen die Drehung, der Vergleich mit Jupiter, der
 * vermutete Einfang und ein mögliches Ende als Ring. Drehsinn, Umlaufsinn und Bahnlagen aus der Simulation,
 * Abstände und Größen nicht maßstäblich; Einfang und Ring sind schematisch.
 */
import type { Vec3 } from '../../src/sim/types';
import { laenge, mal, minus, normiert, plus, punkt } from '../../src/sim/vektor';
import { JD_RIESEN } from './drehbuch-riesen';
import { nachthimmel, scheibe } from './einblendungen-groesse';
import { GOLD, jeSprache, koerperName, linie, punktMitName, ring, schrift, type Punkt } from './einblendungen-helfer';
import { anteil, hinweis, hochformat, mische, weich, zufall } from './einblendungen-mond-helfer';
import { basis, drehachse, ebene, kugel, mondOrt, projiziere, spitze, zug, type Basis } from './einblendungen-riesen-raum';

const gold = `rgb(${GOLD})`;
const TRITON = '#ff9e6b';
const MOND = '#e8e4da';

/** Umlaufzeit Tritons in Tagen (für die Dauer der gezeigten Läufe). */
const TRITON_TAGE = 5.877;

/** Ansicht auf Neptun: 40° über dem Äquator, der Nordpol des Drehsinns nach oben. */
export function neptunSicht(): Basis {
  const w = drehachse('neptune');
  const [e] = ebene(w);
  return basis(plus(mal(w, Math.sin(40 * Math.PI / 180)), mal(e, Math.cos(40 * Math.PI / 180))), w);
}

/** Richtung Tritons von Neptun aus (Einheitsvektor). */
const tritonRichtung = (jd: number): Vec3 => normiert(mondOrt('triton', jd));

/** Pfeil auf dem Äquator im Drehsinn; `phase` lässt ihn mitwandern. */
function drehpfeil(ctx: CanvasRenderingContext2D, b: Basis, m: Punkt, r: number, achse: Vec3, phase: number): void {
  const [e1, e2] = ebene(achse);
  // Der Bogen liegt um die vordere Mitte und schwingt mit der Phase.
  const vorn = Math.atan2(punkt(e2, b.vor), punkt(e1, b.vor)) - 0.25 + 0.5 * phase;
  const punkte = Array.from({ length: 41 }, (_, i) => {
    const w = vorn - 1.15 + 2.3 * i / 40;
    return projiziere(b, m, r, plus(mal(e1, Math.cos(w)), mal(e2, Math.sin(w))));
  });
  zug(ctx, punkte, gold, 6);
  spitze(ctx, punkte[36]!, punkte[40]!, gold, 18, 6);
}

/** Mond auf seiner Bahn: Spur dahinter, Punkt und Pfeil davor. */
function mondLaeuft(
  ctx: CanvasRenderingContext2D, ort: (u: number) => Punkt, farbe: string, radius: number, spur: number,
): Punkt {
  ctx.save();
  for (let i = 1; i <= 20; i++) {
    ctx.globalAlpha = 1 - i / 21;
    linie(ctx, ort(-spur * (i - 1) / 20), ort(-spur * i / 20), farbe, radius * 0.8);
  }
  ctx.restore();
  const p = ort(0);
  punktMitName(ctx, p, farbe, radius);
  const vor = ort(spur * 0.28);
  const weiter = ort(spur * 0.55);
  linie(ctx, vor, weiter, farbe, 4);
  spitze(ctx, vor, weiter, farbe, 13, 4);
  return p;
}

/**
 * Name neben der Bahn: senkrecht zur Laufrichtung (von `vor` nach `nach`), auf der von `m` abgewandten
 * Seite, und im Bild gehalten.
 */
export function nebenBahn(m: Punkt, t: Punkt, vor: Punkt, nach: Punkt): Punkt {
  const l = Math.hypot(nach.x - vor.x, nach.y - vor.y) || 1;
  let n = { x: -(nach.y - vor.y) / l, y: (nach.x - vor.x) / l };
  if (n.x * (t.x - m.x) + n.y * (t.y - m.y) < 0) n = { x: -n.x, y: -n.y };
  const d = 26 + 42 * Math.abs(n.x) + 12 * Math.abs(n.y);
  const x = t.x + d * n.x;
  // Am Bildrand ist seitlich kein Platz: rechts unter, links über den Punkt. Die Bahn steigt nach rechts,
  // dort liegt beides außerhalb.
  if (x > window.innerWidth - 90 || x < 60) {
    return { x: Math.min(window.innerWidth - 62, Math.max(60, t.x + 12 * Math.sign(t.x - m.x))), y: t.y + (t.x > m.x ? 48 : -48) };
  }
  return { x, y: t.y + d * n.y };
}

function zeichneFrage(ctx: CanvasRenderingContext2D): void {
  const p = anteil();
  if (p === undefined) return;
  const hoch = hochformat();
  nachthimmel(ctx);
  const m = hoch ? { x: 255, y: 500 } : { x: 480, y: 290 };
  const R = hoch ? 82 : 70;
  const rBahn = hoch ? 200 : 190;
  const b = neptunSicht();
  const jd = JD_RIESEN + p * 0.7 * TRITON_TAGE;
  const bahnpunkt = (t: number) => projiziere(b, m, rBahn, tritonRichtung(t));
  const bahn = Array.from({ length: 121 }, (_, i) => bahnpunkt(JD_RIESEN + TRITON_TAGE * i / 120));
  zug(ctx, bahn, 'rgba(255, 158, 107, 0.45)', 3, 'hinten');
  const mond = (): Punkt => mondLaeuft(ctx, (u) => bahnpunkt(jd + u), TRITON, 13, 0.11 * TRITON_TAGE);
  const hinten = bahnpunkt(jd).tiefe < 0;
  if (hinten) mond();
  scheibe(ctx, 'neptun', m, 2 * R);
  zug(ctx, bahn, 'rgba(255, 158, 107, 0.75)', 3, 'vorn');
  drehpfeil(ctx, b, m, 1.28 * R, drehachse('neptune'), p);
  if (!hinten) mond();
  const o = nebenBahn(m, bahnpunkt(jd), bahnpunkt(jd - 0.05), bahnpunkt(jd + 0.05));
  schrift(ctx, 'Triton', o.x, o.y, { groesse: 30, farbe: TRITON, lage: 'center' });
  const fuss = hoch ? [{ x: 255, y: 705 }, { x: 255, y: 746 }] : [{ x: 160, y: 150 }, { x: 800, y: 150 }];
  schrift(ctx, jeSprache('Neptun dreht sich so', 'Neptune spins this way'), fuss[0]!.x, fuss[0]!.y,
    { groesse: hoch ? 28 : 25, farbe: gold, lage: 'center' });
  if (p > 0.3) {
    schrift(ctx, jeSprache('Triton läuft dagegen', 'Triton goes against it'), fuss[1]!.x, fuss[1]!.y,
      { groesse: hoch ? 28 : 25, farbe: TRITON, lage: 'center' });
  }
  hinweis(ctx, 'Abstand nicht maßstäblich', 'distance not to scale', hoch ? 255 : 936, hoch ? 776 : 462, hoch ? 'center' : 'right');
}

/* ---------- Vergleich mit Jupiter ---------- */

export const JUPITERMONDE = ['io', 'europa', 'ganymede', 'callisto'] as const;

/** Planet von Norden seines Drehsinns, mit Ringpfeil im Innern. */
function vonOben(ctx: CanvasRenderingContext2D, m: Punkt, r: number, hell: string, dunkel: string, dreh: number): void {
  kugel(ctx, m, r, hell, dunkel);
  // Gegen den Uhrzeigersinn: Blick aus der Richtung der Drehachse.
  const bei = (w: number): Punkt => ({ x: m.x + 0.6 * r * Math.cos(w), y: m.y - 0.6 * r * Math.sin(w) });
  const bogen = Array.from({ length: 31 }, (_, i) => bei(dreh + 4.6 * i / 30));
  for (let i = 1; i < bogen.length; i++) linie(ctx, bogen[i - 1]!, bogen[i]!, gold, 5);
  spitze(ctx, bogen[26]!, bogen[30]!, gold, 13, 5);
}

function system(
  ctx: CanvasRenderingContext2D, planet: 'jupiter' | 'neptune', monde: readonly string[], radien: readonly number[],
  m: Punkt, tage: number,
): Punkt[] {
  const w = drehachse(planet);
  const [e1] = ebene(w);
  const b = basis(w, e1);
  const farbe = planet === 'neptune' ? TRITON : MOND;
  return monde.map((id, i) => {
    const r = radien[i]!;
    ring(ctx, m, r, 'rgba(255, 255, 255, 0.22)', 1.5);
    const ort = (u: number): Punkt => {
      const v = projiziere(b, { x: 0, y: 0 }, 1, mondOrt(id, JD_RIESEN + tage + u));
      const l = Math.hypot(v.x, v.y);
      return { x: m.x + r * v.x / l, y: m.y + r * v.y / l };
    };
    // Spur von gut einem Zehntel Umlauf.
    const umlauf = { io: 1.77, europa: 3.55, ganymede: 7.15, callisto: 16.69, triton: TRITON_TAGE }[id]!;
    return mondLaeuft(ctx, ort, farbe, planet === 'neptune' ? 11 : 6, umlauf * (planet === 'neptune' ? 0.13 : 10 / r));
  });
}

function zeichneRichtung(ctx: CanvasRenderingContext2D): void {
  const p = anteil();
  if (p === undefined) return;
  const hoch = hochformat();
  nachthimmel(ctx);
  const j = hoch ? { x: 330, y: 362 } : { x: 255, y: 290 };
  const n = hoch ? { x: 330, y: 638 } : { x: 700, y: 290 };
  const tage = p * 2.4;
  system(ctx, 'jupiter', JUPITERMONDE, [56, 78, 100, 122], j, tage);
  vonOben(ctx, j, 36, '#f0d3a6', '#8a6a48', 2.2 * p);
  system(ctx, 'neptune', ['triton'], [100], n, tage);
  vonOben(ctx, n, 40, '#8fc3ff', '#27508f', 2.2 * p);
  const [tj, tn] = hoch ? [{ x: 24, y: 262 }, { x: 24, y: 556 }] : [{ x: 255, y: 135 }, { x: 700, y: 135 }];
  const lage = hoch ? 'left' as const : 'center' as const;
  schrift(ctx, koerperName('jupiter'), tj.x, tj.y, { groesse: 32, lage });
  schrift(ctx, koerperName('neptune'), tn.x, tn.y, { groesse: 32, lage });
  const zeilen = (text: readonly string[], at: Punkt, farbe: string): void => {
    if (hoch) text.forEach((z, i) => schrift(ctx, z, at.x, at.y + 44 + 30 * i, { groesse: 24, farbe }));
    else schrift(ctx, text.join(' '), at.x, 434, { groesse: 24, farbe, lage: 'center' });
  };
  zeilen([jeSprache('Monde laufen', 'moons circle'), jeSprache('mit der Drehung', 'with the spin')], tj, gold);
  if (p > 0.45) zeilen([jeSprache('Triton läuft', 'Triton goes'), jeSprache('dagegen', 'against it')], tn, TRITON);
  hinweis(ctx, 'von Norden gesehen · nicht maßstäblich', 'seen from the north · not to scale', hoch ? 270 : 480, hoch ? 786 : 476);
}

/* ---------- Einfang ---------- */

/** Weg des Körpers in Bildkoordinaten: von links heran, oben tangential auf die Bahn im Uhrzeigersinn. */
export function einfangWeg(m: Punkt, r: number, von: Punkt, u: number): Punkt {
  const oben = { x: m.x, y: m.y - r };
  if (u <= 1) {
    const k1 = { x: von.x + (m.x - von.x) * 0.25, y: von.y };
    const k2 = { x: m.x - r * 0.9, y: oben.y };
    const s = 1 - u;
    return {
      x: s ** 3 * von.x + 3 * s * s * u * k1.x + 3 * s * u * u * k2.x + u ** 3 * oben.x,
      y: s ** 3 * von.y + 3 * s * s * u * k1.y + 3 * s * u * u * k2.y + u ** 3 * oben.y,
    };
  }
  const w = Math.PI / 2 - (u - 1) * Math.PI;
  return { x: m.x + r * Math.cos(w), y: m.y - r * Math.sin(w) };
}

/** Bis hierher ist Triton groß zu sehen. */
const NAH = 0.3;

function zeichneHerkunft(ctx: CanvasRenderingContext2D): void {
  const p = anteil();
  if (p === undefined) return;
  const hoch = hochformat();
  nachthimmel(ctx);
  const titelY = hoch ? 735 : 455;
  const b = window.innerWidth;
  if (p < NAH) {
    const d = hoch ? 340 : 320;
    const m = hoch ? { x: 270, y: 450 } : { x: 480, y: 280 };
    scheibe(ctx, 'triton', m, mische(d, d * 1.08, p / NAH));
    schrift(ctx, 'Triton', hoch ? 270 : 180, hoch ? 690 : 280, { groesse: 40, farbe: TRITON, lage: 'center' });
    schrift(ctx, jeSprache('2 707 km breit', '2,707 km across'), hoch ? 270 : 180, hoch ? 735 : 325, { groesse: 26, lage: 'center' });
    return;
  }
  const u = (p - NAH) / (1 - NAH);
  const m = hoch ? { x: 265, y: 520 } : { x: 540, y: 285 };
  const r = hoch ? 150 : 140;
  const von = hoch ? { x: -20, y: 250 } : { x: 60, y: 260 };
  // Erst der Anflug, dann gut ein Umlauf auf der neuen Bahn.
  const weg = u < 0.55 ? weich(u, 0, 0.55) * 0.5 + 0.5 * u / 0.55 : 1 + (u - 0.55) / 0.45 * 1.5;
  scheibe(ctx, 'neptun', m, hoch ? 120 : 110);
  schrift(ctx, koerperName('neptune'), m.x, m.y + (hoch ? 86 : 82), { groesse: 28, lage: 'center' });
  const bahn = Array.from({ length: 61 }, (_, i) => einfangWeg(m, r, von, Math.min(weg, 1) * i / 60));
  for (let i = 1; i < bahn.length; i++) linie(ctx, bahn[i - 1]!, bahn[i]!, 'rgba(255, 158, 107, 0.45)', 3);
  if (weg > 1) {
    ctx.save();
    ctx.globalAlpha = weich(weg, 1, 1.4);
    ring(ctx, m, r, 'rgba(255, 158, 107, 0.6)', 3);
    ctx.restore();
  }
  const t = einfangWeg(m, r, von, weg);
  // Der Begleiter umkreist Triton beim Anflug und zieht an Neptun geradeaus weiter.
  const dreh = 14 * u;
  const oben = { x: m.x, y: m.y - r };
  const frei = Math.max(0, weg - 1);
  const partner = weg <= 1
    ? { x: t.x + 30 * Math.cos(dreh), y: t.y + 30 * Math.sin(dreh) }
    : { x: oben.x + 30 * Math.cos(14 * 0.55) + frei * (b - oben.x) * 1.1, y: oben.y + 30 * Math.sin(14 * 0.55) - frei * 130 };
  if (partner.y > 215 || !hoch) punktMitName(ctx, partner, '#b9b4aa', 8);
  punktMitName(ctx, t, TRITON, 13);
  schrift(ctx, 'Triton', Math.max(60, t.x), t.y + 34, { groesse: 28, farbe: TRITON, lage: 'center' });
  if (weg < 0.9) schrift(ctx, jeSprache('einst Teil eines Paars', 'once part of a pair'), hoch ? 24 : 40, hoch ? 225 : 120, { groesse: 26 });
  schrift(ctx, jeSprache('vermutet', 'likely'), hoch ? 270 : 180, titelY - (hoch ? 0 : 35), { groesse: 34, farbe: gold, lage: 'center' });
  hinweis(ctx, 'schematisch', 'schematic', hoch ? 270 : 936, hoch ? 776 : 462, hoch ? 'center' : 'right');
}

/* ---------- Ende ---------- */

/** Ab diesem Anteil zerreißt Triton. */
export const RISS = 0.58;
/** Bahnradius in Neptunradien am Anfang und beim Zerreißen (schematisch). */
const VOM = 2.7;
const ZUM = 1.75;

function zeichneEnde(ctx: CanvasRenderingContext2D): void {
  const p = anteil();
  if (p === undefined) return;
  const hoch = hochformat();
  nachthimmel(ctx);
  const m = hoch ? { x: 265, y: 500 } : { x: 480, y: 285 };
  const R = hoch ? 82 : 75;
  const b = neptunSicht();
  // Zwei Achsen in Tritons Bahnebene, die erste in Laufrichtung gesehen der Anfang.
  const e1 = tritonRichtung(JD_RIESEN);
  const q = tritonRichtung(JD_RIESEN + TRITON_TAGE / 4);
  const e2 = normiert(minus(q, mal(e1, punkt(q, e1))));
  const bei = (w: number, r: number) => projiziere(b, m, R * r, plus(mal(e1, Math.cos(w)), mal(e2, Math.sin(w))));
  const winkel = (u: number): number => 2 * Math.PI * (1.3 * u + 1.1 * u * u);
  const radius = (u: number): number => mische(VOM, ZUM, u / RISS);
  const u = Math.min(p, RISS);
  const riss = weich(p, RISS, 0.88);
  const ringBahn = Array.from({ length: 145 }, (_, i) => bei(winkel(RISS) - 2 * Math.PI * riss * i / 144, ZUM));
  const spur = Array.from({ length: 160 }, (_, i) => {
    const s = Math.max(0, u - 0.3) + (u - Math.max(0, u - 0.3)) * i / 159;
    return bei(winkel(s), radius(s));
  });
  const ringstuecke = (seite: 'vorn' | 'hinten'): void => {
    if (riss <= 0) return;
    zug(ctx, ringBahn, 'rgba(255, 190, 150, 0.45)', 16, seite);
    zug(ctx, ringBahn, 'rgba(255, 225, 200, 0.9)', 4, seite);
    for (let i = 0; i < 320; i++) {
      const c = bei(winkel(RISS) - 2 * Math.PI * riss * zufall(i) + p * 3, ZUM + 0.2 * (zufall(i + 500) - 0.5));
      if ((c.tiefe >= 0) === (seite === 'vorn')) punktMitName(ctx, c, 'rgba(255, 215, 180, 0.9)', 1 + 2 * zufall(i + 900));
    }
  };
  // Die Bahn von jetzt, blass, damit sie schon vor der Spur zu sehen ist.
  const jetztBahn = Array.from({ length: 121 }, (_, i) => bei(2 * Math.PI * i / 120, radius(u)));
  if (riss < 1) {
    ctx.save();
    ctx.globalAlpha = 1 - riss;
    zug(ctx, jetztBahn, 'rgba(255, 158, 107, 0.25)', 2, 'hinten');
    ctx.restore();
  }
  if (riss < 1) zug(ctx, spur, 'rgba(255, 158, 107, 0.45)', 3, 'hinten');
  ringstuecke('hinten');
  scheibe(ctx, 'neptun', m, 2 * R);
  if (riss < 1) {
    ctx.save();
    ctx.globalAlpha = 1 - riss;
    zug(ctx, jetztBahn, 'rgba(255, 158, 107, 0.4)', 2, 'vorn');
    ctx.restore();
    zug(ctx, spur, 'rgba(255, 158, 107, 0.75)', 3, 'vorn');
  }
  ringstuecke('vorn');
  if (p < RISS) {
    const t = bei(winkel(u), radius(u));
    if (t.tiefe >= 0 || Math.hypot(t.x - m.x, t.y - m.y) > R) {
      punktMitName(ctx, t, TRITON, 13);
      const o = nebenBahn(m, t, bei(winkel(u) - 0.05, radius(u)), bei(winkel(u) + 0.05, radius(u)));
      schrift(ctx, 'Triton', o.x, o.y, { groesse: 30, farbe: TRITON, lage: 'center' });
    }
  }
  schrift(ctx, koerperName('neptune'), hoch ? 30 : 40, hoch ? 262 : 130, { groesse: 32 });
  if (p > 0.3) {
    schrift(ctx, jeSprache('in vielen Milliarden Jahren', 'billions of years from now'), hoch ? 265 : 480, hoch ? 735 : 455,
      { groesse: 28, farbe: gold, lage: 'center' });
  }
  hinweis(ctx, 'so könnte es aussehen', 'how it might look', hoch ? 265 : 936, hoch ? 776 : 500, hoch ? 'center' : 'right');
}

export const TRITON_EINBLENDUNGEN: Record<string, (ctx: CanvasRenderingContext2D) => void> = {
  tritonfrage: zeichneFrage,
  tritonrichtung: zeichneRichtung,
  tritonherkunft: zeichneHerkunft,
  tritonende: zeichneEnde,
};

/** Abstand Tritons von Neptun in km (für die Prüfung). */
export const tritonAbstandKm = (jd: number): number => laenge(mondOrt('triton', jd));
