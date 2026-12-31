/**
 * Kapitel „Erdnähe“ (nur Hochformat): Erde und Mond im echten Größen- und Abstandsverhältnis, die
 * Springflut (überhöht) und der wachsende Abstand. Entfernungen aus `positionAt`; die im Text genannte
 * Zahl 357 283 km stammt aus JPL Horizons und wird im Test gegen die Simulation geprüft.
 */
import { JD_APOGAEUM, JD_PERIGAEUM } from './drehbuch-mond';
import { nachthimmel, scheibe } from './einblendungen-groesse';
import { GOLD, jeSprache, koerperName, linie, ring, schrift, type Punkt } from './einblendungen-helfer';
import { anteil, hinweis, kmText, masslinie, mische, mondAbstandKm, radiusKm, weich } from './einblendungen-mond-helfer';

const gold = `rgb(${GOLD})`;
/** Entfernung bei der Erdnähe laut JPL Horizons (km), wie im Sprechtext. */
export const PERIGAEUM_KM = 357283;

/** Pixel je km: Die Erdferne ist 500 Pixel lang. */
const massstab = (): number => 500 / mondAbstandKm(JD_APOGAEUM);
const ERDE: Punkt = { x: 150, y: 738 };
const bei = (km: number): Punkt => ({ x: ERDE.x, y: ERDE.y - km * massstab() });

/** So viel größer als maßstäblich sind Erde und Mond gezeichnet; sonst wäre der Mond nur 4 Pixel groß. */
const GROESSER = 4;

/** Erde, Strecke und Mond: Abstand maßstäblich, beide Körper gleich stark vergrößert. */
function paar(ctx: CanvasRenderingContext2D, km: number): Punkt {
  const mond = bei(km);
  linie(ctx, ERDE, mond, 'rgba(255, 255, 255, 0.4)', 2);
  scheibe(ctx, 'erdevoll', ERDE, GROESSER * 2 * radiusKm('earth') * massstab());
  scheibe(ctx, 'mond', mond, GROESSER * 2 * radiusKm('moon') * massstab());
  ring(ctx, mond, 19, '#ffffff', 2.5);
  schrift(ctx, koerperName('earth'), ERDE.x - 46, ERDE.y, { groesse: 30, lage: 'right' });
  schrift(ctx, koerperName('moon'), mond.x - 30, mond.y, { groesse: 30, lage: 'right' });
  return mond;
}

/** Platz, an dem der Mond vor zwei Wochen stand. */
function fern(ctx: CanvasRenderingContext2D, beschriftet = true): void {
  const f = bei(mondAbstandKm(JD_APOGAEUM));
  ctx.save();
  ctx.setLineDash([5, 6]);
  ring(ctx, f, 15, '#8fd6ff', 2.5);
  ctx.restore();
  if (!beschriftet) return;
  schrift(ctx, jeSprache('7. Januar', '7 January'), f.x + 34, f.y - 14, { groesse: 28, farbe: '#8fd6ff' });
  schrift(ctx, kmText(mondAbstandKm(JD_APOGAEUM)), f.x + 34, f.y + 20, { groesse: 28, farbe: '#8fd6ff' });
}

const massstabsHinweis = (ctx: CanvasRenderingContext2D): void =>
  hinweis(ctx, 'Abstand maßstäblich, Erde und Mond 4-fach vergrößert', 'distance to scale, Earth and Moon enlarged 4×', 270, 782);

/** Der Mond rückt vom fernsten zum nächsten Punkt, die Zahl läuft mit. */
function zeichneHeute(ctx: CanvasRenderingContext2D): void {
  const p = anteil();
  if (p === undefined) return;
  nachthimmel(ctx);
  const u = weich(p, 0.12, 0.62);
  const km = mische(mondAbstandKm(JD_APOGAEUM), mondAbstandKm(JD_PERIGAEUM), u);
  fern(ctx);
  paar(ctx, km);
  schrift(ctx, kmText(km), 190, 440, { groesse: 52, farbe: gold });
  if (u >= 1) {
    schrift(ctx, jeSprache('21. Januar:', '21 January:'), 190, 500, { groesse: 34 });
    schrift(ctx, jeSprache('nie näher 2027', 'closest of 2027'), 190, 544, { groesse: 34 });
  }
  massstabsHinweis(ctx);
}

function zeichneZahl(ctx: CanvasRenderingContext2D): void {
  const p = anteil();
  if (p === undefined) return;
  nachthimmel(ctx);
  const mond = paar(ctx, mondAbstandKm(JD_PERIGAEUM));
  schrift(ctx, jeSprache('357 283 km', '357,283 km'), 190, 480, { groesse: 52, farbe: gold });
  schrift(ctx, jeSprache('21. Januar, 22:50 Uhr', '21 January, 4:50 pm ET'), 190, 530, { groesse: 30 });
  if (p > 0.48) {
    fern(ctx, false);
    const f = bei(mondAbstandKm(JD_APOGAEUM));
    masslinie(ctx, { x: 196, y: f.y }, { x: 196, y: mond.y }, '#8fd6ff', 4);
    schrift(ctx, jeSprache('vor 2 Wochen:', '2 weeks ago:'), 216, f.y - 2, { groesse: 32, farbe: '#8fd6ff' });
    schrift(ctx, jeSprache('49 000 km mehr', '49,000 km more'), 216, f.y + 40, { groesse: 36, farbe: '#8fd6ff' });
  }
  massstabsHinweis(ctx);
}

/** Wasserhülle als Ellipse mit den Halbachsen `quer` und `lang` (zum Mond hin und von ihm weg). */
function wasser(ctx: CanvasRenderingContext2D, m: Punkt, quer: number, lang: number, farbe: string, voll: boolean): void {
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(m.x, m.y, quer, lang, 0, 0, 2 * Math.PI);
  if (voll) {
    ctx.fillStyle = farbe;
    ctx.fill();
  } else {
    ctx.setLineDash([7, 7]);
    ctx.strokeStyle = farbe;
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  ctx.restore();
}

/** Springflut: Sonne unten, Erde in der Mitte, Vollmond oben; rückt er heran, wächst der Flutberg. */
function zeichneGezeiten(ctx: CanvasRenderingContext2D): void {
  const p = anteil();
  if (p === undefined) return;
  nachthimmel(ctx);
  const erde = { x: 250, y: 488 };
  const u = weich(p, 0.3, 0.68);
  const mond = { x: erde.x, y: mische(232, 262, u) };
  const lang = mische(126, 156, u);
  wasser(ctx, erde, 92, lang, 'rgba(60, 140, 235, 0.85)', true);
  scheibe(ctx, 'erdevoll', erde, 166);
  if (u > 0) wasser(ctx, erde, 92, 126, '#ffffff', false);
  scheibe(ctx, 'mond', mond, mische(62, 70, u));
  schrift(ctx, jeSprache('Vollmond', 'Full Moon'), mond.x + 48, mond.y - 6, { groesse: 30 });
  if (u >= 1) schrift(ctx, jeSprache('ganz nah', 'very close'), mond.x + 48, mond.y + 30, { groesse: 28, farbe: gold });
  for (const s of [-1, 1]) {
    const y = erde.y + s * (lang - 18);
    linie(ctx, { x: erde.x + 58, y }, { x: erde.x + 128, y }, '#8fd6ff', 2.5);
    schrift(ctx, jeSprache('Flut', 'high tide'), erde.x + 136, y, { groesse: 30, farbe: '#8fd6ff' });
  }
  // Sonnenlicht von unten: Sonne, Erde und Mond stehen bei Vollmond in einer Linie.
  for (const x of [200, 250, 300]) {
    linie(ctx, { x, y: 728 }, { x, y: 682 }, '#ffdc8a', 4);
    linie(ctx, { x, y: 682 }, { x: x - 9, y: 695 }, '#ffdc8a', 4);
    linie(ctx, { x, y: 682 }, { x: x + 9, y: 695 }, '#ffdc8a', 4);
  }
  schrift(ctx, jeSprache('Sonne', 'Sun'), 340, 708, { groesse: 30, farbe: '#ffdc8a' });
  hinweis(ctx, 'gestrichelt: sonst · Flut stark überhöht, nicht maßstäblich', 'dashed: usual · tides greatly exaggerated, not to scale', 260, 765);
}

/** Der Mond wandert langsam nach außen; ein Lineal zeigt, wie wenig 3,8 cm sind. */
function zeichneWeg(ctx: CanvasRenderingContext2D): void {
  const p = anteil();
  if (p === undefined) return;
  nachthimmel(ctx);
  const erde = { x: 108, y: 450 };
  const mond = { x: mische(320, 410, weich(p, 0, 1)), y: mische(330, 288, weich(p, 0, 1)) };
  scheibe(ctx, 'erdevoll', erde, 130);
  scheibe(ctx, 'mond', mond, 62);
  const richtung = Math.atan2(mond.y - erde.y, mond.x - erde.x);
  const bei = (r: number): Punkt => ({ x: mond.x + r * Math.cos(richtung), y: mond.y + r * Math.sin(richtung) });
  const spitze = bei(92);
  linie(ctx, bei(42), spitze, gold, 6);
  for (const d of [2.6, -2.6]) {
    linie(ctx, spitze, { x: spitze.x + 20 * Math.cos(richtung + d), y: spitze.y + 20 * Math.sin(richtung + d) }, gold, 6);
  }
  schrift(ctx, jeSprache('+ 3,8 cm', '+ 3.8 cm'), 260, 570, { groesse: 66, farbe: gold, lage: 'center' });
  schrift(ctx, jeSprache('jedes Jahr', 'every year'), 260, 626, { groesse: 34, lage: 'center' });
  // Lineal von 0 bis 4 cm.
  const x = (cm: number): number => 70 + cm * 95;
  ctx.fillStyle = '#2a3148';
  ctx.fillRect(x(0), 668, x(4) - x(0), 46);
  ctx.fillStyle = gold;
  ctx.fillRect(x(0), 668, (x(3.8) - x(0)) * weich(p, 0.2, 0.7), 14);
  for (let cm = 0; cm <= 4; cm++) {
    linie(ctx, { x: x(cm), y: 686 }, { x: x(cm), y: 714 }, '#ffffff', 2.5);
    schrift(ctx, `${cm}`, x(cm), 736, { groesse: 24, lage: 'center' });
  }
  schrift(ctx, 'cm', x(4) + 26, 736, { groesse: 22 });
  hinweis(ctx, 'Erde und Mond nicht maßstäblich', 'Earth and Moon not to scale', 270, 772);
}

export const NAEHE_EINBLENDUNGEN = {
  naeheheute: zeichneHeute,
  naehezahl: zeichneZahl,
  naehegezeiten: zeichneGezeiten,
  naeheweg: zeichneWeg,
} satisfies Record<string, (ctx: CanvasRenderingContext2D) => void>;
