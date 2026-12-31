/**
 * Drehbücher der Themen-Shorts (Hochformat 540 × 960): je Short eine Frage, ein Bild, das sie ohne Ton
 * beantwortet, und der Blick selbst. Reine Daten, keine Importe aus src/. Die Zeichnungen stehen in
 * `einblendungen-themen.ts`; was sie und die Texte als Zahl behaupten, rechnet drehbuch-themen.test.ts nach.
 * Kennung je Einstellung `<kurz>-<id>`, nur der Schluss heißt überall `selbst` (eine Aufnahme).
 */
import type { Bildtext, Drehbuch, Einstellung } from './drehbuch.ts';
import { dauerFuer } from './drehbuch-fragen.ts';

/** 05.01.2027, 06:00 UTC: Venus nahe der größten westlichen Elongation, halb beleuchtet. */
export const JD_VENUS = 2461410.75;
/** Im Pendelbild läuft gut ein synodischer Umlauf der Venus ab und endet bei `JD_VENUS`. */
export const PENDEL_TAGE = 584;
/** In der Mitternachts-Einstellung steht die Uhr fast. */
export const NACHT_RATE = 0.05;
/** Morgenbild: 05.01.2027 von 04:50 bis 06:25 UTC (05:50 bis 07:25 Uhr MEZ), rund eine Stunde vor Sonnenaufgang. */
export const JD_MORGEN_VON = 2461410.5 + 290 / 1440;
export const JD_MORGEN_BIS = 2461410.5 + 385 / 1440;
/** Kassel. */
export const MORGEN_ORT = { breiteDeg: 51.3, laengeDeg: 9.5 } as const;

const RUHIG = { labels: false, markers: false, orbits: false, spuren: false, ekliptik: false, belts: false } as const;
/** Nur Sternenhimmel als Grund einer Zeichnung. */
const GRUND = { ...RUHIG, milchstrasse: false } as const;

/** Titel oder Schlagwort im oberen Titelstreifen; `y` ist die Mitte als Anteil der Höhe. */
const titel = (bis: number, de: string, en: string, groesse = 1.6, y = 0.14): Bildtext =>
  ({ von: 0, bis, ort: 'oben', y, groesse, text: { de, en } });

/** Draufsicht: Die Zeichnung bedeckt das Bild, dahinter stehen nur Sterne. */
function draufsicht(dauer: number): Pick<Einstellung, 'art' | 'preset' | 'anzeige' | 'sichtbar' | 'punkte'> {
  return {
    art: 'kamera', preset: 'realistisch', anzeige: GRUND, sichtbar: [],
    punkte: [0, dauer].map((t) => ({ t, ziel: 'sun', distanzKm: 3e9, azGrad: 0, elGrad: 89, bezug: 'absolut' as const })),
  };
}

/** Schluss aller Themen-Shorts: ruhige Fahrt am Hauptkörper. */
function selbst(ziel: string, jd: number): Einstellung {
  const dauer = dauerFuer('selbst', 2.5);
  return {
    id: 'selbst', art: 'kamera', dauer, jdStart: jd, tageJeSekunde: 0.01, preset: 'realistisch',
    anzeige: RUHIG,
    punkte: [
      { t: 0, ziel, radien: 6.4, azGrad: 48, elGrad: 8, bezug: 'sonne' },
      { t: dauer, ziel, radien: 5.8, azGrad: 38, elGrad: 8, bezug: 'sonne' },
    ],
    sprechtext: { de: 'Sehen Sie selbst.', en: 'See for yourself.' },
    bildtexte: [{ von: 0, bis: dauer, ort: 'unten', groesse: 1.3, text: { de: 'orrery3d.de', en: 'orrery3d.de' } }],
    quellen: [],
  };
}

function venus(): Einstellung[] {
  const frage = dauerFuer('venus-frage', 3.9);
  const pendel = dauerFuer('venus-pendel', 7.7);
  const nacht = dauerFuer('venus-mitternacht', 5.9);
  const morgen = dauerFuer('venus-morgen', 7.5);
  const halb = dauerFuer('venus-halb', 4.4);
  return [
    {
      id: 'venus-frage', art: 'kamera', dauer: frage, jdStart: JD_VENUS, tageJeSekunde: 0.01, preset: 'realistisch',
      anzeige: { ...GRUND, nightFill: 0.015 }, versatzY: [0.08, 0.08],
      punkte: [
        { t: 0, ziel: 'venus', radien: 5.8, azGrad: 80, elGrad: 6, bezug: 'sonne' },
        { t: frage, ziel: 'venus', radien: 5.1, azGrad: 92, elGrad: 6, bezug: 'sonne' },
      ],
      sprechtext: {
        de: 'Warum sehen wir die Venus nie mitten in der Nacht?',
        en: 'Why do we never see Venus in the middle of the night?',
      },
      bildtexte: [titel(frage, 'Warum sehen wir\ndie Venus nie\nmitten in der Nacht?', 'Why do we never\nsee Venus in the\nmiddle of the night?', 1.35, 0.17)],
      quellen: [],
    },
    {
      id: 'venus-pendel', ...draufsicht(pendel), dauer: pendel, jdStart: JD_VENUS - PENDEL_TAGE, tageJeSekunde: 0,
      zeit: [{ t: 0, jd: JD_VENUS - PENDEL_TAGE }, { t: pendel - 1, jd: JD_VENUS }, { t: pendel, jd: JD_VENUS }],
      einblendung: 'venuspendel',
      sprechtext: {
        de: 'Von der Erde aus gesehen pendelt die Venus um die Sonne. Weiter als 48 Grad entfernt sie sich nie von ihr.',
        en: 'Seen from Earth, Venus swings back and forth around the Sun. It never strays more than 48 degrees from it.',
      },
      aussprache: {
        de: 'Von der Erde aus gesehen pendelt die Venus um die Sonne. Weiter als achtundvierzig Grad entfernt sie sich nie von ihr.',
        en: 'Seen from Earth, Venus swings back and forth around the Sun. It never strays more than forty-eight degrees from it.',
      },
      bildtexte: [
        titel(pendel, 'Höchstens 48 Grad', '48 degrees at most', 1.5, 0.095),
        titel(pendel, 'Abstand zur Sonne am Himmel', 'from the Sun in our sky', 1.05, 0.145),
      ],
      quellen: [],
    },
    {
      id: 'venus-mitternacht', ...draufsicht(nacht), dauer: nacht, jdStart: JD_VENUS, tageJeSekunde: NACHT_RATE,
      einblendung: 'venusnacht',
      sprechtext: {
        de: 'Um Mitternacht blicken wir aber von der Sonne weg. Dorthin kommt die Venus nie.',
        en: 'But at midnight, we look away from the Sun. Venus never gets there.',
      },
      bildtexte: [
        // „Mitternacht“ steht im Bild am Pfeil.
        titel(nacht, 'Blick weg von der Sonne', 'Facing away from the Sun', 1.3, 0.11),
      ],
      quellen: [],
    },
    {
      id: 'venus-morgen', ...draufsicht(morgen), dauer: morgen, jdStart: JD_MORGEN_VON, tageJeSekunde: 0,
      zeit: [{ t: 0, jd: JD_MORGEN_VON }, { t: morgen, jd: JD_MORGEN_BIS }],
      einblendung: 'venusmorgen',
      sprechtext: {
        de: 'Darum sehen wir sie nur abends oder morgens. Jetzt im Januar leuchtet sie vor Sonnenaufgang im Südosten.',
        en: 'So we only see it in the evening or in the morning. This January, it shines in the southeast before sunrise.',
      },
      bildtexte: [
        titel(morgen, 'Morgenstern', 'Morning star', 1.75, 0.14),
        titel(morgen, 'Januar, vor Sonnenaufgang', 'January, before sunrise', 1.05, 0.2),
      ],
      quellen: [],
    },
    {
      id: 'venus-halb', art: 'himmel', dauer: halb, jdStart: JD_VENUS, tageJeSekunde: 0, preset: 'realistisch',
      // Ohne Nachtlicht: Die unbeleuchtete Hälfte bleibt schwarz wie im Fernrohr.
      anzeige: { ...GRUND, markers: true, nightFill: 0 }, sichtbar: ['sun', 'earth', 'venus'], einblendung: 'venusscheibe',
      himmel: { ziel: 'venus', fovGrad: 0.0185, fovBis: 0.017, nachfuehren: true },
      sprechtext: {
        de: 'Im Fernrohr sieht sie gerade aus wie ein kleiner Halbmond.',
        en: 'Through a telescope, it now looks like a tiny half Moon.',
      },
      bildtexte: [
        titel(halb, 'Halb beleuchtet', 'Half lit', 1.75, 0.14),
        titel(halb, 'die Venus im Fernrohr', 'Venus through a telescope', 1.05, 0.2),
      ],
      quellen: [],
    },
    selbst('venus', JD_VENUS),
  ];
}

const short = (id: string, einstellungen: Einstellung[]): Drehbuch => ({ id, breite: 540, hoehe: 960, fps: 30, einstellungen });

export const THEMEN_SHORTS: Record<string, Drehbuch> = {
  'thema-venus': short('thema-venus', venus()),
};
