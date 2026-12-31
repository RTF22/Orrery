/**
 * Kapitel „Supermond“ (nur Hochformat): der größte und der kleinste Vollmond 2027 im selben Maßstab, die
 * Helligkeit, der Aufgang und die Mondtäuschung. Größen und Entfernungen kommen aus `positionAt`, die
 * Mondscheibe ist eine Aufnahme aus der App.
 */
import { bodyIndex } from '../../src/data/index';
import { richtungAmOrt } from '../../src/sim/beobachter';
import { JD_VOLLMOND_JANUAR, JD_VOLLMOND_JULI } from './drehbuch-mond';
import { nachthimmel, scheibe } from './einblendungen-groesse';
import { GOLD, jeSprache, linie, punktMitName, ring, schrift, type Punkt } from './einblendungen-helfer';
import { AUFGANG, durchmesserMinuten, zeichneAufgang } from './einblendungen-mond';
import { anteil, hinweis, masslinie, mische, mondAbstandKm, weich, zufall } from './einblendungen-mond-helfer';

const gold = `rgb(${GOLD})`;

/** Um wie viel der Januarmond breiter ist als der vom Juli (1,135). */
export const breitenVerhaeltnis = (): number =>
  durchmesserMinuten('moon', JD_VOLLMOND_JANUAR) / durchmesserMinuten('moon', JD_VOLLMOND_JULI);

/** Helligkeit nach der Entfernung allein (1,29). */
export const helligkeitsVerhaeltnis = (): number => (mondAbstandKm(JD_VOLLMOND_JULI) / mondAbstandKm(JD_VOLLMOND_JANUAR)) ** 2;

function hof(ctx: CanvasRenderingContext2D, p: Punkt, r: number, weite: number, staerke: number): void {
  const g = ctx.createRadialGradient(p.x, p.y, r, p.x, p.y, weite * r);
  g.addColorStop(0, `rgba(255, 244, 214, ${staerke})`);
  g.addColorStop(1, 'rgba(255, 244, 214, 0)');
  punktMitName(ctx, p, g as unknown as string, weite * r);
}

function zeichneFrage(ctx: CanvasRenderingContext2D): void {
  const p = anteil();
  if (p === undefined) return;
  nachthimmel(ctx);
  const mitte = { x: 260, y: 440 };
  const r = mische(150, 190, weich(p, 0, 0.9));
  hof(ctx, mitte, r, 1.45, 0.4);
  scheibe(ctx, 'mond', mitte, 2 * r);
  schrift(ctx, jeSprache('größter Vollmond', 'biggest full Moon'), 260, 680, { groesse: 40, farbe: gold, lage: 'center' });
  schrift(ctx, jeSprache('des Jahres 2027', 'of 2027'), 260, 728, { groesse: 40, farbe: gold, lage: 'center' });
}

/** Halbe Scheibe: links oder rechts der senkrechten Linie durch die Mitte. */
function halb(ctx: CanvasRenderingContext2D, mitte: Punkt, d: number, links: boolean): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(links ? mitte.x - d : mitte.x, mitte.y - d, d, 2 * d);
  ctx.clip();
  scheibe(ctx, 'mond', mitte, d);
  ctx.restore();
}

/** Erst nebeneinander mit Maßlinie, dann beide Hälften aneinander: Die Stufe zeigt den Unterschied. */
function zeichneVergleich(ctx: CanvasRenderingContext2D): void {
  const p = anteil();
  if (p === undefined) return;
  nachthimmel(ctx);
  const u = weich(p, 0.5, 0.66);
  const verhaeltnis = breitenVerhaeltnis();
  const jan = mische(220, 390, u);
  const juli = jan / verhaeltnis;
  const y = 430;
  if (u < 1) {
    const l = { x: mische(127, 260, u), y };
    const r = { x: mische(362, 260, u), y };
    ctx.save();
    ctx.globalAlpha = u > 0.6 ? 1 - weich(u, 0.6, 1) : 1;
    scheibe(ctx, 'mond', l, juli);
    scheibe(ctx, 'mond', r, jan);
    // Maße und Daten verschwinden, sobald die Scheiben aufeinander zurücken.
    for (const [m, d, text] of u > 0.05 ? [] : [[l, juli, jeSprache('18. Juli', '18 July')], [r, jan, jeSprache('22. Januar', '22 January')]] as const) {
      masslinie(ctx, { x: m.x - d / 2, y: y + 135 }, { x: m.x + d / 2, y: y + 135 }, gold);
      schrift(ctx, text, m.x, y + 180, { groesse: 36, lage: 'center' });
    }
    ctx.restore();
  }
  if (u > 0.6) {
    const m = { x: 260, y };
    ctx.save();
    ctx.globalAlpha = weich(u, 0.6, 1);
    halb(ctx, m, juli, true);
    halb(ctx, m, jan, false);
    linie(ctx, { x: m.x, y: y - jan / 2 - 16 }, { x: m.x, y: y + jan / 2 + 16 }, '#ffffff', 2);
    // Die Stufe oben und unten: so weit reicht der Januarmond über den Julimond hinaus.
    for (const s of [-1, 1]) {
      linie(ctx, { x: m.x - 75, y: y + s * jan / 2 }, { x: m.x, y: y + s * jan / 2 }, gold, 3);
      linie(ctx, { x: m.x - 75, y: y + s * juli / 2 }, { x: m.x, y: y + s * juli / 2 }, gold, 3);
    }
    schrift(ctx, jeSprache('Juli', 'July'), m.x - 110, y + 220, { groesse: 36, lage: 'center' });
    schrift(ctx, jeSprache('Januar', 'January'), m.x + 110, y + 220, { groesse: 36, lage: 'center' });
    schrift(ctx, jeSprache('14 % breiter', '14% wider'), m.x, 710, { groesse: 56, farbe: gold, lage: 'center' });
    ctx.restore();
  }
  hinweis(ctx, 'gleicher Maßstab', 'same scale', 260, 752);
}

/** Zwei Balken: Licht des kleinsten und des größten Vollmonds. */
function zeichneHell(ctx: CanvasRenderingContext2D): void {
  const p = anteil();
  if (p === undefined) return;
  nachthimmel(ctx);
  const faktor = helligkeitsVerhaeltnis();
  const jan = 220;
  const juli = jan / breitenVerhaeltnis();
  const l = { x: 130, y: 355 };
  const r = { x: 355, y: 355 };
  hof(ctx, l, juli / 2, 1.3, 0.22);
  hof(ctx, r, jan / 2, 1.5, 0.55);
  scheibe(ctx, 'mond', l, juli);
  scheibe(ctx, 'mond', r, jan);
  const zeile = (y: number, name: string, breite: number, farbe: string): void => {
    schrift(ctx, name, 40, y, { groesse: 30 });
    ctx.fillStyle = farbe;
    ctx.fillRect(40, y + 26, breite, 38);
  };
  const basis = 300;
  zeile(520, jeSprache('18. Juli (kleinster)', '18 July (smallest)'), basis, '#8a94a8');
  zeile(630, jeSprache('22. Januar', '22 January'), mische(basis, basis * faktor, weich(p, 0.1, 0.6)), gold);
  linie(ctx, { x: 40 + basis, y: 530 }, { x: 40 + basis, y: 715 }, 'rgba(255, 255, 255, 0.7)', 2);
  if (p > 0.4) schrift(ctx, jeSprache('+ 30 %', '+ 30%'), 260, 735, { groesse: 46, farbe: gold, lage: 'center' });
}

/** Sonnenuntergang (Oberrand am Horizont) am 22.01.2027 am Ort der Sprache. */
export function sonnenuntergang(sprache: 'de' | 'en'): number {
  let jd = 2461428.1;
  while (richtungAmOrt(bodyIndex, AUFGANG[sprache].ort, jd, 'sun').hoeheDeg > -0.833) jd += 1 / 1440;
  // Zwischen der letzten Minute darüber und der ersten darunter.
  return jd - 0.5 / 1440;
}

function zeichneSuperAufgang(ctx: CanvasRenderingContext2D): void {
  if (anteil() === undefined) return;
  zeichneAufgang(ctx);
  const sprache = jeSprache('de', 'en') === 'en' ? 'en' : 'de';
  const minuten = Math.round(((sonnenuntergang(sprache) + 0.5 + AUFGANG[sprache].stunden / 24) % 1) * 1440);
  const [h, m] = [Math.floor(minuten / 60), String(minuten % 60).padStart(2, '0')];
  schrift(ctx, jeSprache('Freitag, 22. Januar', 'Friday, 22 January'), 260, 300, { groesse: 34, lage: 'center' });
  schrift(ctx, jeSprache(`Sonnenuntergang ${h}:${m} Uhr`, `Sunset ${((h + 11) % 12) + 1}:${m} pm`), 260, 344,
    { groesse: 30, farbe: '#ffb08a', lage: 'center' });
}

/** Derselbe Mond unten am Horizont und hoch oben; die Maßlinie wandert mit nach oben. */
function zeichneTaeuschung(ctx: CanvasRenderingContext2D): void {
  const p = anteil();
  if (p === undefined) return;
  const horizont = 668;
  const himmel = ctx.createLinearGradient(0, 0, 0, horizont);
  himmel.addColorStop(0, '#050a1c');
  himmel.addColorStop(0.75, '#1b2a55');
  himmel.addColorStop(1, '#6a5a7c');
  ctx.fillStyle = himmel;
  ctx.fillRect(0, 0, window.innerWidth, window.innerHeight);
  for (let i = 0; i < 80; i++) {
    punktMitName(ctx, { x: zufall(i) * 540, y: zufall(i + 200) * horizont * 0.7 }, 'rgba(255, 255, 255, 0.55)', 0.5 + zufall(i + 400) ** 3);
  }
  const d = 130;
  const unten = { x: 175, y: horizont - 62 };
  const oben = { x: 345, y: 295 };
  scheibe(ctx, 'mond', unten, d);
  scheibe(ctx, 'mond', oben, d);

  // Land mit Häusern und Bäumen: Neben ihnen wirkt der tiefe Mond groß.
  ctx.fillStyle = '#0a0d14';
  ctx.fillRect(0, horizont, 540, 960 - horizont);
  for (const [x, b, h] of [[30, 46, 34], [82, 30, 52], [258, 40, 30], [305, 56, 42], [440, 44, 56]] as const) {
    ctx.fillRect(x, horizont - h, b, h);
    ctx.beginPath();
    ctx.moveTo(x - 6, horizont - h);
    ctx.lineTo(x + b / 2, horizont - h - 26);
    ctx.lineTo(x + b + 6, horizont - h);
    ctx.fill();
  }
  for (const x of [8, 122, 132, 232, 390, 405, 505, 522]) {
    ctx.beginPath();
    ctx.moveTo(x - 9, horizont);
    ctx.lineTo(x, horizont - 30 - 18 * zufall(x));
    ctx.lineTo(x + 9, horizont);
    ctx.fill();
  }

  const u = weich(p, 0.45, 0.72);
  const mass = (m: Punkt): void => masslinie(ctx, { x: m.x - d / 2, y: m.y - d / 2 - 14 }, { x: m.x + d / 2, y: m.y - d / 2 - 14 }, gold);
  mass(unten);
  if (p > 0.42) {
    const m = { x: mische(unten.x, oben.x, u), y: mische(unten.y, oben.y, u) };
    ctx.save();
    ctx.setLineDash([9, 8]);
    ring(ctx, m, d / 2 + 2, gold, 3);
    ctx.restore();
    mass(m);
  }
  schrift(ctx, jeSprache('am Horizont', 'at the horizon'), unten.x, horizont + 34, { groesse: 30, lage: 'center' });
  schrift(ctx, jeSprache('hoch oben', 'high up'), oben.x, oben.y + d / 2 + 32, { groesse: 30, lage: 'center' });
  if (u >= 1) schrift(ctx, jeSprache('Gleich breit!', 'Same width!'), 260, 480, { groesse: 52, farbe: gold, lage: 'center' });
  hinweis(ctx, 'gezeichnet, Mond vergrößert', 'drawing, Moon enlarged', 260, 750);
}

export const SUPER_EINBLENDUNGEN = {
  superfrage: zeichneFrage,
  supervergleich: zeichneVergleich,
  superhell: zeichneHell,
  superaufgang: zeichneSuperAufgang,
  supertaeuschung: zeichneTaeuschung,
} satisfies Record<string, (ctx: CanvasRenderingContext2D) => void>;
