/**
 * Kapitel „Planetenreihe“: Erde und Mond im echten Abstand, dazwischen die sieben anderen Planeten in
 * demselben Maßstab. Die Kugeln sind Aufnahmen aus der App (`scheiben.ts`, Saturn ohne Ringe), Durchmesser
 * aus den Körperdaten, Abstände aus `positionAt`.
 */
import { JD_APOGAEUM, JD_PERIGAEUM } from './drehbuch-mond';
import { scheibe, nachthimmel, type Scheibe } from './einblendungen-groesse';
import { GOLD, jeSprache, koerperName, linie, ring, schrift, type Punkt } from './einblendungen-helfer';
import { anteil, hinweis, hochformat, kmText, mische, mondAbstandKm, radiusKm, weich } from './einblendungen-mond-helfer';

export const REIHE: readonly (readonly [string, Scheibe])[] = [
  ['mercury', 'merkur'], ['venus', 'venus'], ['mars', 'mars'], ['jupiter', 'jupiter'],
  ['saturn', 'saturn'], ['uranus', 'uranus'], ['neptune', 'neptun'],
];

/** Breite aller sieben Planeten nebeneinander (mittlere Durchmesser), km. */
export const reiheKm = (): number => REIHE.reduce((s, [id]) => s + 2 * radiusKm(id), 0);

/** Freie Strecke zwischen den Oberflächen von Erde und Mond, km. */
export const freiKm = (jd: number): number => mondAbstandKm(jd) - radiusKm('earth') - radiusKm('moon');

/** Wo Erde und Mond liegen: `ort(km)` ist der Punkt `km` vor der Erdmitte in Richtung Mond. */
interface Achse { s: number; ort: (km: number) => Punkt }

function achse(anfahrt = 1): Achse {
  const fern = mondAbstandKm(JD_APOGAEUM);
  if (hochformat()) {
    const s = 530 / fern;
    return { s, ort: (km) => ({ x: mische(130, 200, anfahrt), y: 760 - km * s }) };
  }
  const s = 830 / fern;
  return { s, ort: (km) => ({ x: 62 + km * s, y: mische(430, 270, anfahrt) }) };
}

/** Mittelpunkt des Planeten `i` in der Reihe, km von der Erdmitte. */
export function mitteKm(i: number): number {
  let km = radiusKm('earth');
  for (let k = 0; k < i; k++) km += 2 * radiusKm(REIHE[k]![0]);
  return km + radiusKm(REIHE[i]![0]);
}

/** Warteplätze im ersten Bild: ein Haufen neben der Strecke, maßstäblich wie in der Reihe. */
const WARTEN_HOCH: readonly Punkt[] = [
  { x: 300, y: 700 }, { x: 345, y: 700 }, { x: 392, y: 700 }, { x: 362, y: 335 },
  { x: 362, y: 505 }, { x: 320, y: 630 }, { x: 410, y: 630 },
];
const WARTEN_QUER: readonly Punkt[] = [
  { x: 72, y: 250 }, { x: 112, y: 250 }, { x: 150, y: 250 }, { x: 300, y: 240 },
  { x: 560, y: 240 }, { x: 725, y: 240 }, { x: 830, y: 240 },
];
const warteplatz = (i: number): Punkt => (hochformat() ? WARTEN_HOCH : WARTEN_QUER)[i]!;

/** Die Strecke von der Erde zum Mond; vor den Planeten gezeichnet. */
function strecke(ctx: CanvasRenderingContext2D, a: Achse, abstand: number): void {
  linie(ctx, a.ort(0), a.ort(abstand), 'rgba(255, 255, 255, 0.28)', 2);
}

/** Erde, Mond und ihre Namen. */
function erdeMond(ctx: CanvasRenderingContext2D, a: Achse, abstand: number): void {
  const erde = a.ort(0);
  const mond = a.ort(abstand);
  scheibe(ctx, 'erdevoll', erde, Math.max(12, 2 * radiusKm('earth') * a.s));
  scheibe(ctx, 'mond', mond, Math.max(7, 2 * radiusKm('moon') * a.s));
  if (hochformat()) {
    schrift(ctx, koerperName('earth'), erde.x - 22, erde.y, { groesse: 24, lage: 'right' });
    schrift(ctx, koerperName('moon'), mond.x - 18, mond.y, { groesse: 24, lage: 'right' });
  } else {
    schrift(ctx, koerperName('earth'), erde.x, erde.y + 34, { groesse: 22, lage: 'center' });
    schrift(ctx, koerperName('moon'), mond.x + 4, mond.y - 30, { groesse: 22, lage: 'center' });
  }
}

/** Name eines Planeten an seinem Platz in der Reihe; die drei kleinen rücken mit Hinweislinie auseinander. */
function name(ctx: CanvasRenderingContext2D, a: Achse, i: number, p: Punkt): void {
  const [id] = REIHE[i]!;
  const r = radiusKm(id) * a.s;
  if (hochformat()) {
    if (i < 3) {
      const ziel = { x: 96, y: 752 - 25 * i };
      linie(ctx, { x: p.x - r - 2, y: p.y }, { x: ziel.x + 6, y: ziel.y }, 'rgba(255, 255, 255, 0.45)', 1.5);
      schrift(ctx, koerperName(id), ziel.x, ziel.y, { groesse: 21, lage: 'right' });
    } else {
      schrift(ctx, koerperName(id), 312, p.y, { groesse: 25 });
    }
  } else if (i < 3) {
    const ziel = [{ x: 62, y: 190 }, { x: 66, y: 338 }, { x: 118, y: 372 }][i]!;
    linie(ctx, { x: p.x, y: p.y + (ziel.y < p.y ? -r - 2 : r + 2) }, { x: ziel.x, y: ziel.y + (ziel.y < p.y ? 12 : -12) },
      'rgba(255, 255, 255, 0.45)', 1.5);
    schrift(ctx, koerperName(id), ziel.x, ziel.y, { groesse: 20, lage: 'center' });
  } else {
    schrift(ctx, koerperName(id), p.x, p.y + r + 20, { groesse: 21, lage: 'center' });
  }
}

/** Klammer unter (hoch: links neben) der Reihe mit ihrer Breite. */
function summe(ctx: CanvasRenderingContext2D, a: Achse, km: number): void {
  const gold = `rgb(${GOLD})`;
  const text = kmText(Math.round(km / 1000) * 1000);
  if (hochformat()) {
    const z = { x: 372, y: 712 };
    schrift(ctx, jeSprache('nebeneinander', 'side by side'), z.x, z.y - 36, { groesse: 23, farbe: gold, lage: 'center' });
    schrift(ctx, text, z.x, z.y, { groesse: 34, farbe: gold, lage: 'center' });
  } else {
    const von = a.ort(radiusKm('earth'));
    const bis = a.ort(radiusKm('earth') + km);
    for (const [p, q] of [[von, bis], [von, von], [bis, bis]] as const) {
      linie(ctx, { x: p.x, y: p === q ? 443 : 451 }, { x: q.x, y: p === q ? 459 : 451 }, gold, 2.5);
    }
    schrift(ctx, `${jeSprache('nebeneinander', 'side by side')}: ${text}`, Math.max(200, (von.x + bis.x) / 2), 471, { groesse: 25, farbe: gold, lage: 'center' });
  }
}

/** Datum, Entfernung und freier Platz. */
function werte(ctx: CanvasRenderingContext2D, datum: string, jd: number): void {
  const zeilen = [
    [datum, '#ffffff'],
    [`${jeSprache('Mond', 'Moon')}: ${kmText(mondAbstandKm(jd))}`, '#ffffff'],
    [`${jeSprache('Platz', 'Room')}: ${kmText(freiKm(jd))}`, '#8fd6ff'],
  ] as const;
  if (hochformat()) {
    // Unter dem Titel, über dem Mond.
    schrift(ctx, `${zeilen[0][0]} · ${zeilen[1][0]}`, 250, 176, { groesse: 23, lage: 'center' });
    schrift(ctx, zeilen[2][0], 250, 206, { groesse: 23, farbe: zeilen[2][1], lage: 'center' });
  } else zeilen.forEach(([text, farbe], i) => schrift(ctx, text, 24, 92 + 30 * i, { groesse: 24, farbe }));
}

function zeichneFrage(ctx: CanvasRenderingContext2D): void {
  const p = anteil();
  if (p === undefined) return;
  const a = achse(0);
  nachthimmel(ctx);
  strecke(ctx, a, mondAbstandKm(JD_APOGAEUM));
  erdeMond(ctx, a, mondAbstandKm(JD_APOGAEUM));
  REIHE.forEach(([id, s], i) => {
    const w = warteplatz(i);
    scheibe(ctx, s, { x: w.x, y: w.y + 3 * Math.sin(6 * p + i) }, 2 * radiusKm(id) * a.s);
  });
  const q = hochformat() ? { x: 214, y: 440 } : { x: 430, y: 340 };
  schrift(ctx, '?', q.x, q.y, { groesse: 110 + 14 * Math.sin(9 * p), farbe: `rgb(${GOLD})`, lage: 'center' });
}

function zeichneLegen(ctx: CanvasRenderingContext2D): void {
  const p = anteil();
  if (p === undefined) return;
  const a = achse(weich(p, 0, 0.12));
  nachthimmel(ctx);
  strecke(ctx, a, mondAbstandKm(JD_APOGAEUM));
  erdeMond(ctx, a, mondAbstandKm(JD_APOGAEUM));
  let km = 0;
  const liegen: [number, Punkt][] = [];
  REIHE.forEach(([id, s], i) => {
    // Nacheinander, in der Reihenfolge, in der die Stimme sie nennt.
    const u = weich(p, 0.04 + 0.09 * i, 0.16 + 0.09 * i);
    const von = warteplatz(i);
    const nach = a.ort(mitteKm(i));
    const ort = { x: mische(von.x, nach.x, u), y: mische(von.y, nach.y, u) };
    scheibe(ctx, s, ort, 2 * radiusKm(id) * a.s);
    if (u >= 1) liegen.push([i, ort]);
    km += 2 * radiusKm(id) * u;
  });
  // Namen nach allen Kugeln, damit keine sie verdeckt.
  for (const [i, ort] of liegen) name(ctx, a, i, ort);
  if (km > 0) summe(ctx, a, km);
}

/** Die fertige Reihe, der Mond in seiner Entfernung zum Zeitpunkt `jd`. */
function reihe(ctx: CanvasRenderingContext2D, a: Achse, ohne = -1): void {
  REIHE.forEach(([id, s], i) => {
    if (i === ohne) return;
    const ort = a.ort(mitteKm(i));
    scheibe(ctx, s, ort, 2 * radiusKm(id) * a.s);
  });
  // Namen nach allen Kugeln, damit keine sie verdeckt.
  REIHE.forEach((_, i) => {
    if (i !== ohne) name(ctx, a, i, a.ort(mitteKm(i)));
  });
}

function zeichneFern(ctx: CanvasRenderingContext2D): void {
  const p = anteil();
  if (p === undefined) return;
  const a = achse();
  nachthimmel(ctx);
  strecke(ctx, a, mondAbstandKm(JD_APOGAEUM));
  reihe(ctx, a);
  erdeMond(ctx, a, mondAbstandKm(JD_APOGAEUM));
  summe(ctx, a, reiheKm());
  werte(ctx, jeSprache('7. Januar', '7 January'), JD_APOGAEUM);
  if (p > 0.35) {
    const z = hochformat() ? { x: 392, y: 545 } : { x: 700, y: 110 };
    schrift(ctx, jeSprache('Alle passen ✓', 'All fit ✓'), z.x, z.y, { groesse: 33, farbe: '#7ee08a', lage: 'center' });
  }
}

/** Der Mond rückt heran; Neptun hat keinen Platz mehr und wird hinausgeschoben. */
function zeichneNah(ctx: CanvasRenderingContext2D): void {
  const p = anteil();
  if (p === undefined) return;
  const a = achse();
  const fern = mondAbstandKm(JD_APOGAEUM);
  const nahe = mondAbstandKm(JD_PERIGAEUM);
  const u = weich(p, 0.12, 0.45);
  const abstand = mische(fern, nahe, u);
  nachthimmel(ctx);
  const neptun = REIHE.length - 1;
  strecke(ctx, a, abstand);
  reihe(ctx, a, neptun);
  erdeMond(ctx, a, abstand);
  const [id, s] = REIHE[neptun]!;
  const r = radiusKm(id) * a.s;
  const platz = a.ort(mitteKm(neptun));
  const draussen = hochformat() ? { x: 420, y: 690 } : { x: 868, y: 360 };
  const v = weich(p, 0.52, 0.68);
  const ort = { x: mische(platz.x, draussen.x, v), y: mische(platz.y, draussen.y, v) };
  scheibe(ctx, s, ort, 2 * r);
  if (p > 0.38) ring(ctx, ort, r + 4, '#ff3b30', 4);
  if (v >= 1) {
    // Hochformat: Name links neben der Kugel, die Meldung darunter; rechts der Reihe ist nur dort Platz.
    if (hochformat()) schrift(ctx, koerperName(id), ort.x - r - 10, ort.y, { groesse: 23, lage: 'right' });
    else schrift(ctx, koerperName(id), ort.x, ort.y + r + 22, { groesse: 23, lage: 'center' });
    const t = hochformat() ? { x: ort.x - 20, y: ort.y + r + 30 } : { x: ort.x - 20, y: ort.y - r - 26 };
    schrift(ctx, jeSprache('passt nicht!', 'no room!'), t.x, t.y, { groesse: 34, farbe: '#ff6a5f', lage: 'center' });
  }
  werte(ctx, u < 1 ? jeSprache('Der Mond kommt näher', 'The Moon moves closer') : jeSprache('21. Januar', '21 January'),
    u < 1 ? JD_APOGAEUM + (JD_PERIGAEUM - JD_APOGAEUM) * u : JD_PERIGAEUM);
  hinweis(ctx, 'Saturn ohne Ringe', 'Saturn without rings', hochformat() ? 372 : 930, hochformat() ? 778 : 471, hochformat() ? 'center' : 'right');
}

export const REIHE_EINBLENDUNGEN = {
  reihefrage: zeichneFrage,
  reihelegen: zeichneLegen,
  reihefern: zeichneFern,
  reihenah: zeichneNah,
} satisfies Record<string, (ctx: CanvasRenderingContext2D) => void>;
