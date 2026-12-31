/**
 * Drehbücher der Themen-Shorts (Hochformat 540 × 960): je Short eine Frage, ein Bild, das sie ohne Ton
 * beantwortet, und der Blick selbst. Reine Daten, keine Importe aus src/. Die Zeichnungen stehen in
 * `einblendungen-themen.ts`; was sie und die Texte als Zahl behaupten, rechnet drehbuch-themen.test.ts nach.
 * Kennung je Einstellung `<kurz>-<id>`, nur der Schluss heißt überall `selbst` (eine Aufnahme).
 */
import type { Bildtext, Drehbuch, Einstellung, Sprache } from './drehbuch.ts';
import { TON_THEMEN, dauerThema } from './drehbuch-fragen.ts';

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
/** Ceres 1801, 0 Uhr: Piazzis erste (1.1.) und letzte Beobachtung (11.2.). */
export const JD_ENTDECKT = 2378861.5;
export const JD_ABBRUCH = JD_ENTDECKT + 41;
/** 18.07.1801: Ceres steht am Himmel bei der Sonne. */
export const JD_BEI_DER_SONNE = JD_ENTDECKT + 198;
/** 01.10.1801: Die ganze Bahn ist gezeichnet. */
export const JD_BAHN_FERTIG = JD_ENTDECKT + 273;
/** 31.12.1801: wiedergefunden. */
export const JD_GEFUNDEN = JD_ENTDECKT + 364;
/** 07.01.2027: Ceres in Opposition. */
export const JD_OPPOSITION = 2461413.0;
/** Mitte des Himmelsbilds von 1801 (ekliptikal, Grad): dort zieht Ceres im Januar und Februar ihre Schleife. */
export const CERES_BLICK = { laengeDeg: 57.9, breiteDeg: -0.5 } as const;
/** Ceres ist dunkel; heller belichtet, damit sie auf dem Handy zu sehen ist. */
const CERES_HELL = { brightness: 2.4, milchstrasse: false } as const;

/** 09.01.2027, 06:00 UTC der App: Io und Europa werfen beide ihren Schatten (an der Erde 06:37 UTC). */
export const JD_DOPPEL = 2461414.75;
/** Siderische Umlaufzeit der Europa in Tagen. */
export const EUROPA_UMLAUF_TAGE = 3.551181;
/** 15.01.2027, 03:30 UTC der App: Ganymeds Schatten liegt mitten auf Io (an der Erde 04:07 UTC). */
export const JD_IO_MITTE = 2461420.5 + 210 / 1440;
const MIN = 1 / 1440;
/** Höhe der Kamera (ekliptikal, Grad), bei der die Mondbahnen von der Sonne aus als Strich erscheinen. */
export const KANTE_HOEHE_GRAD = -0.6;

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
/** `az` ist die Lage der Kamera ab der Sonnenrichtung zu Beginn; kleiner zeigt mehr Tagseite. */
export function selbst(sprache: Sprache, ziel: string, jd: number, anzeige: Einstellung['anzeige'] = {}, az = 48): Einstellung {
  const dauer = dauerThema('selbst', 2.5, sprache);
  return {
    id: 'selbst', art: 'kamera', dauer, jdStart: jd, tageJeSekunde: 0.01, preset: 'realistisch',
    anzeige: { ...RUHIG, ...anzeige },
    punkte: [
      { t: 0, ziel, radien: 6.4, azGrad: az, elGrad: 8, bezug: 'sonne' },
      { t: dauer, ziel, radien: 5.8, azGrad: az - 10, elGrad: 8, bezug: 'sonne' },
    ],
    sprechtext: { de: 'Sehen Sie selbst.', en: 'See for yourself.' },
    bildtexte: [{ von: 0, bis: dauer, ort: 'unten', groesse: 1.3, text: { de: 'orrery3d.de', en: 'orrery3d.de' } }],
    quellen: [],
  };
}

function venus(sprache: Sprache): Einstellung[] {
  const frage = dauerThema('venus-frage', 3.9, sprache);
  const pendel = dauerThema('venus-pendel', 7.7, sprache);
  const nacht = dauerThema('venus-mitternacht', 5.9, sprache);
  const morgen = dauerThema('venus-morgen', 7.5, sprache);
  const halb = dauerThema('venus-halb', 4.4, sprache);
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
      bildtexte: [titel(frage, 'Warum sehen wir\ndie Venus nie\nmitten in der Nacht?', 'Why do we never\nsee Venus in the\nmiddle of the night?', 1.75, 0.17)],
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
      id: 'venus-halb', ...draufsicht(halb), dauer: halb, jdStart: JD_VENUS, tageJeSekunde: 0, einblendung: 'venusscheibe',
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
    selbst(sprache, 'venus', JD_VENUS),
  ];
}

function ceres(sprache: Sprache): Einstellung[] {
  const auftakt = dauerThema('ceres-auftakt', 2.8, sprache);
  const piazzi = dauerThema('ceres-piazzi', 7.2, sprache);
  const verloren = dauerThema('ceres-verloren', 8.5, sprache);
  const gauss = dauerThema('ceres-gauss', 6.8, sprache);
  const gefunden = dauerThema('ceres-gefunden', 5.9, sprache);
  const heute = dauerThema('ceres-heute', 6.7, sprache);
  return [
    {
      id: 'ceres-auftakt', art: 'kamera', dauer: auftakt, jdStart: JD_OPPOSITION, tageJeSekunde: 0.02, preset: 'realistisch',
      anzeige: { ...GRUND, ...CERES_HELL }, versatzY: [0.07, 0.07],
      punkte: [
        { t: 0, ziel: 'ceres', radien: 5.2, azGrad: 22, elGrad: 8, bezug: 'sonne' },
        { t: auftakt, ziel: 'ceres', radien: 4.6, azGrad: 34, elGrad: 8, bezug: 'sonne' },
      ],
      sprechtext: { de: 'Im Jahr 1801 ging ein Planet verloren.', en: 'In 1801, a planet got lost.' },
      aussprache: {
        de: 'Im Jahr achtzehnhunderteins ging ein Planet verloren.',
        en: 'In eighteen oh one, a planet got lost.',
      },
      bildtexte: [titel(auftakt, 'Der Planet,\nder verloren ging', 'The planet\nthat got lost', 1.75, 0.17)],
      quellen: [],
    },
    {
      id: 'ceres-piazzi', art: 'himmel', dauer: piazzi, jdStart: JD_ENTDECKT, tageJeSekunde: 0, preset: 'realistisch',
      zeit: [
        { t: 0, jd: JD_ENTDECKT }, { t: 0.4, jd: JD_ENTDECKT }, { t: piazzi - 1, jd: JD_ABBRUCH }, { t: piazzi, jd: JD_ABBRUCH },
      ],
      anzeige: GRUND, sichtbar: [], einblendung: 'ceresspur',
      himmel: { ziel: 'ceres', fovGrad: 16, richtung: CERES_BLICK },
      sprechtext: {
        de: 'In Palermo hatte Giuseppe Piazzi einen Lichtpunkt entdeckt, der zwischen den Sternen wanderte: Ceres.',
        en: 'In Palermo, Giuseppe Piazzi had found a point of light wandering among the stars: Ceres.',
      },
      bildtexte: [titel(piazzi, '1. Januar 1801', '1 January 1801', 1.6, 0.11), titel(piazzi, 'Palermo', 'Palermo', 1.2, 0.17)],
      quellen: [],
    },
    {
      id: 'ceres-verloren', ...draufsicht(verloren), dauer: verloren, jdStart: JD_ENTDECKT, tageJeSekunde: 0,
      zeit: [
        { t: 0, jd: JD_ENTDECKT }, { t: 2.6, jd: JD_ABBRUCH }, { t: verloren - 2.2, jd: JD_BEI_DER_SONNE },
        { t: verloren, jd: JD_BEI_DER_SONNE },
      ],
      einblendung: 'ceresbahn',
      sprechtext: {
        de: 'Doch nach sechs Wochen riss die Spur ab, und dann verdeckte das Licht der Sonne den neuen Planeten. Wo sollte man suchen?',
        en: 'But after six weeks the trail broke off, and then the glare of the Sun hid the new planet. Where should anyone look?',
      },
      bildtexte: [titel(verloren, 'Verschollen', 'Lost', 1.75, 0.11)],
      quellen: [],
    },
    {
      id: 'ceres-gauss', ...draufsicht(gauss), dauer: gauss, jdStart: JD_BEI_DER_SONNE, tageJeSekunde: 0,
      zeit: [{ t: 0, jd: JD_BEI_DER_SONNE + 2 }, { t: gauss - 1.2, jd: JD_BAHN_FERTIG }, { t: gauss, jd: JD_BAHN_FERTIG }],
      einblendung: 'ceresbahn',
      sprechtext: {
        de: 'Der junge Mathematiker Carl Friedrich Gauß berechnete aus diesem kurzen Bogen die ganze Bahn.',
        en: 'A young mathematician, Carl Friedrich Gauss, computed the whole orbit from this short arc.',
      },
      bildtexte: [titel(gauss, 'Gauß rechnet', 'Gauss computes', 1.75, 0.11)],
      quellen: [],
    },
    {
      id: 'ceres-gefunden', ...draufsicht(gefunden), dauer: gefunden, jdStart: JD_BAHN_FERTIG, tageJeSekunde: 0,
      zeit: [{ t: 0, jd: JD_BAHN_FERTIG + 1 }, { t: gefunden - 2.4, jd: JD_GEFUNDEN }, { t: gefunden, jd: JD_GEFUNDEN }],
      einblendung: 'ceresbahn',
      sprechtext: {
        de: 'Ende 1801 fand man Ceres wieder, fast genau dort, wo er sie erwartet hatte.',
        en: 'At the end of 1801, Ceres was found again, almost exactly where he had expected it.',
      },
      aussprache: {
        de: 'Ende achtzehnhunderteins fand man Ceres wieder, fast genau dort, wo er sie erwartet hatte.',
        en: 'At the end of eighteen oh one, Ceres was found again, almost exactly where he had expected it.',
      },
      bildtexte: [
        titel(gefunden, 'Wiedergefunden', 'Found again', 1.75, 0.11),
        titel(gefunden, 'Ende 1801', 'End of 1801', 1.2, 0.18),
      ],
      quellen: [],
    },
    {
      id: 'ceres-heute', ...draufsicht(heute), dauer: heute, jdStart: JD_OPPOSITION - 70, tageJeSekunde: 0,
      zeit: [{ t: 0, jd: JD_OPPOSITION - 70 }, { t: heute - 2, jd: JD_OPPOSITION }, { t: heute, jd: JD_OPPOSITION }],
      einblendung: 'ceresheute',
      sprechtext: {
        de: 'Heute zählt sie zu den Zwergplaneten. In diesen Nächten genügt ein Fernglas, um sie zu sehen.',
        en: 'Today it counts as a dwarf planet. Right now, binoculars are enough to see it.',
      },
      bildtexte: [
        titel(heute, '7. Januar 2027', '7 January 2027', 1.6, 0.11),
        titel(heute, 'Ceres in Opposition', 'Ceres at opposition', 1.2, 0.17),
      ],
      quellen: [],
    },
    selbst(sprache, 'ceres', JD_OPPOSITION, CERES_HELL, 30),
  ];
}

/**
 * Doppelschatten: Alle Bilder zeigen den 9. Januar 2027. Die Uhr der App läuft dabei um die Lichtlaufzeit
 * (rund 38 Minuten) vor den Zeiten an der Erde, die der Text nennt.
 */
function doppelschatten(sprache: Sprache): Einstellung[] {
  const auftakt = dauerThema('doppelschatten-auftakt', 4.4, sprache);
  const finsternis = dauerThema('doppelschatten-finsternis', 6.6, sprache);
  const takt = dauerThema('doppelschatten-takt', 8.6, sprache);
  const termin = dauerThema('doppelschatten-termin', 7.4, sprache);
  const nurJupiter = ['sun', 'earth', 'jupiter', 'io', 'europa'];
  return [
    {
      id: 'doppelschatten-auftakt', art: 'himmel', dauer: auftakt, jdStart: JD_DOPPEL - 12 * MIN, tageJeSekunde: 0,
      preset: 'realistisch', zeit: [{ t: 0, jd: JD_DOPPEL - 12 * MIN }, { t: auftakt, jd: JD_DOPPEL + 24 * MIN }],
      anzeige: { ...GRUND, nightFill: 0.02 }, sichtbar: nurJupiter, einblendung: 'jupiterschatten',
      himmel: { ziel: 'jupiter', fovGrad: 0.022, nachfuehren: true }, versatzY: [0.05, 0.05],
      sprechtext: {
        de: 'Zwei schwarze Punkte auf dem Jupiter: Das sind die Schatten zweier Monde.',
        en: 'Two black dots on Jupiter: these are the shadows of two moons.',
      },
      bildtexte: [titel(auftakt, 'Zwei Schatten\nauf dem Jupiter', 'Two shadows\non Jupiter', 1.75, 0.16)],
      quellen: [],
    },
    {
      id: 'doppelschatten-finsternis', art: 'kamera', dauer: finsternis, jdStart: JD_DOPPEL - 4 * MIN, tageJeSekunde: 0,
      preset: 'realistisch', zeit: [{ t: 0, jd: JD_DOPPEL - 4 * MIN }, { t: finsternis, jd: JD_DOPPEL + 14 * MIN }],
      anzeige: { ...GRUND, nightFill: 0.02 }, sichtbar: nurJupiter, einblendung: 'finsternisort', versatzY: [0.13, 0.13],
      punkte: [
        { t: 0, ziel: 'io', distanzKm: 34000, azGrad: 3, elGrad: 11, bezug: 'sonne' },
        { t: finsternis, ziel: 'io', distanzKm: 30000, azGrad: 3, elGrad: 12, bezug: 'sonne' },
      ],
      sprechtext: {
        de: 'Die Monde Io und Europa ziehen zugleich vor der Sonne vorbei. Wo ihr Schatten hinfällt, herrscht Sonnenfinsternis.',
        en: 'The moons Io and Europa pass in front of the Sun at the same time. Where their shadows fall, there is a solar eclipse.',
      },
      bildtexte: [
        titel(finsternis, 'Dort: Sonnenfinsternis', 'A solar eclipse,\nright there', 1.45, 0.13),
      ],
      quellen: [],
    },
    {
      id: 'doppelschatten-takt', ...draufsicht(takt), dauer: takt, jdStart: JD_DOPPEL - EUROPA_UMLAUF_TAGE, tageJeSekunde: 0,
      zeit: [
        { t: 0, jd: JD_DOPPEL - EUROPA_UMLAUF_TAGE }, { t: 0.5, jd: JD_DOPPEL - EUROPA_UMLAUF_TAGE },
        { t: takt - 1.4, jd: JD_DOPPEL }, { t: takt, jd: JD_DOPPEL },
      ],
      einblendung: 'mondtakt',
      sprechtext: {
        de: 'Europa braucht für eine Runde fast genau doppelt so lange wie Io. Darum wiederholt sich das Schauspiel gerade alle dreieinhalb Tage.',
        en: 'Europa takes almost exactly twice as long as Io for one lap. So right now, the show repeats every three and a half days.',
      },
      bildtexte: [titel(takt, 'Alle 3½ Tage', 'Every 3½ days', 1.75, 0.12)],
      quellen: [],
    },
    {
      id: 'doppelschatten-termin', art: 'himmel', dauer: termin, jdStart: JD_DOPPEL - 8 * MIN, tageJeSekunde: 0,
      preset: 'realistisch', zeit: [{ t: 0, jd: JD_DOPPEL - 8 * MIN }, { t: termin, jd: JD_DOPPEL + 22 * MIN }],
      anzeige: { ...GRUND, nightFill: 0.02 }, sichtbar: nurJupiter, einblendung: 'jupiterschatten',
      himmel: { ziel: 'jupiter', fovGrad: 0.12, fovBis: 0.03, zoomSek: [1.8, termin - 1.6], nachfuehren: true },
      sprechtext: {
        de: 'Das nächste Mal am Samstag, dem 9. Januar, morgens ab sieben, im Westen. Dafür braucht es ein Fernrohr.',
        en: 'Next time: Saturday, 9 January, from one in the morning in New York. You will need a telescope.',
      },
      aussprache: {
        de: 'Das nächste Mal am Samstag, dem neunten Januar, morgens ab sieben, im Westen. Dafür braucht es ein Fernrohr.',
        en: 'Next time: Saturday, the ninth of January, from one in the morning in New York. You will need a telescope.',
      },
      bildtexte: [
        titel(termin, '9. Januar', '9 January', 1.75, 0.11),
        titel(termin, '6:57 bis 8:14 Uhr', '12:57 to 2:14 am EST', 1.2, 0.18),
      ],
      quellen: [],
    },
    selbst(sprache, 'jupiter', JD_DOPPEL, {}, 24),
  ];
}

/** Gegenseitige Verfinsterung am 15. Januar 2027: Ganymeds Schatten trifft Io. */
function mondschatten(sprache: Sprache): Einstellung[] {
  const auftakt = dauerThema('mondschatten-auftakt', 3.2, sprache);
  const kante = dauerThema('mondschatten-kante', 5.6, sprache);
  const schatten = dauerThema('mondschatten-schatten', 3.9, sprache);
  const termin = dauerThema('mondschatten-termin', 10.4, sprache);
  const fernrohr = dauerThema('mondschatten-fernrohr', 3.2, sprache);
  const ioBild = { ...GRUND, nightFill: 0.02 };
  return [
    {
      id: 'mondschatten-auftakt', art: 'kamera', dauer: auftakt, jdStart: JD_IO_MITTE - 4 * MIN, tageJeSekunde: 0,
      preset: 'realistisch',
      zeit: [{ t: 0, jd: JD_IO_MITTE - 3.5 * MIN }, { t: auftakt, jd: JD_IO_MITTE + 3.5 * MIN }],
      anzeige: { ...ioBild, brightness: 1.3 }, sichtbar: ['sun', 'io', 'ganymede'], versatzY: [0.06, 0.06],
      punkte: [
        { t: 0, ziel: 'io', radien: 5.3, azGrad: 24, elGrad: 6, bezug: 'sonne' },
        { t: auftakt, ziel: 'io', radien: 4.8, azGrad: 30, elGrad: 6, bezug: 'sonne' },
      ],
      sprechtext: {
        de: 'Jupiters Monde verfinstern sich gerade gegenseitig.',
        en: 'Right now, Jupiter’s moons are eclipsing each other.',
      },
      bildtexte: [titel(auftakt, 'Ein Mond verfinstert\nden anderen', 'One moon\neclipses another', 1.65, 0.16)],
      quellen: [],
    },
    {
      id: 'mondschatten-kante', art: 'kamera', dauer: kante, jdStart: JD_IO_MITTE - 0.4, tageJeSekunde: 0.02,
      preset: 'realistisch', anzeige: GRUND, sichtbar: ['sun', 'jupiter'], einblendung: 'mondbahnen',
      punkte: [
        { t: 0, ziel: 'jupiter', distanzKm: 4.6e6, azGrad: 0, elGrad: 26, bezug: 'sonne' },
        { t: 0.6, ziel: 'jupiter', distanzKm: 4.6e6, azGrad: 0, elGrad: 26, bezug: 'sonne' },
        { t: kante - 1.4, ziel: 'jupiter', distanzKm: 4.6e6, azGrad: 0, elGrad: KANTE_HOEHE_GRAD, bezug: 'sonne' },
        { t: kante, ziel: 'jupiter', distanzKm: 4.6e6, azGrad: 0, elGrad: KANTE_HOEHE_GRAD, bezug: 'sonne' },
      ],
      sprechtext: {
        de: 'Nur alle sechs Jahre sehen Sonne und Erde ihre Bahnen genau von der Kante.',
        en: 'Only every six years do the Sun and Earth see their orbits edge-on.',
      },
      aussprache: {
        de: 'Nur alle sechs Jahre sehen Sonne und Erde ihre Bahnen genau von der Kante.',
        en: 'Only every six years do the Sun and Earth see their orbits edge on.',
      },
      bildtexte: [
        titel(kante, 'Genau von der Kante', 'Exactly edge-on', 1.6, 0.11),
        titel(kante, 'nur alle sechs Jahre', 'only every six years', 1.2, 0.17),
      ],
      quellen: [],
    },
    {
      id: 'mondschatten-schatten', ...draufsicht(schatten), dauer: schatten, jdStart: JD_IO_MITTE - 0.3, tageJeSekunde: 0,
      zeit: [{ t: 0, jd: JD_IO_MITTE - 0.3 }, { t: schatten - 1.1, jd: JD_IO_MITTE }, { t: schatten, jd: JD_IO_MITTE }],
      einblendung: 'mondschatten',
      sprechtext: {
        de: 'Dann kann der Schatten des einen Mondes auf den anderen fallen.',
        en: 'Then the shadow of one moon can fall on another.',
      },
      bildtexte: [titel(schatten, 'Schatten trifft Mond', 'Shadow hits moon', 1.6, 0.12)],
      quellen: [],
    },
    {
      id: 'mondschatten-termin', art: 'kamera', dauer: termin, jdStart: JD_IO_MITTE - 6 * MIN, tageJeSekunde: 0,
      preset: 'realistisch',
      zeit: [{ t: 0, jd: JD_IO_MITTE - 6 * MIN }, { t: termin, jd: JD_IO_MITTE + 6 * MIN }],
      anzeige: { ...ioBild, brightness: 1.3 }, sichtbar: ['sun', 'io', 'ganymede'], einblendung: 'iokurve',
      versatzY: [-0.09, -0.09],
      punkte: [
        { t: 0, ziel: 'io', radien: 7, azGrad: 6, elGrad: 0, bezug: 'sonne' },
        { t: termin, ziel: 'io', radien: 7, azGrad: 6, elGrad: 0, bezug: 'sonne' },
      ],
      sprechtext: {
        de: 'Am 15. Januar, um fünf Uhr früh, trifft Ganymeds Schatten den Mond Io. Für ein paar Minuten verliert er rund 70 Prozent seines Lichts.',
        en: 'On 14 January, at eleven at night in New York, Ganymede’s shadow hits Io. For a few minutes, it loses about 70 percent of its light.',
      },
      aussprache: {
        de: 'Am fünfzehnten Januar, um fünf Uhr früh, trifft Ganymeds Schatten den Mond Io. Für ein paar Minuten verliert er rund siebzig Prozent seines Lichts.',
        en: 'On the fourteenth of January, at eleven at night in New York, Ganymede’s shadow hits Io. For a few minutes, it loses about seventy percent of its light.',
      },
      bildtexte: [
        titel(termin, '15. Januar', '14 January', 1.75, 0.11),
        titel(termin, '4:59 bis 5:08 Uhr', '10:59 to 11:08 pm EST', 1.2, 0.18),
      ],
      quellen: [],
    },
    {
      id: 'mondschatten-fernrohr', art: 'himmel', dauer: fernrohr, jdStart: JD_IO_MITTE - 7 * MIN, tageJeSekunde: 0,
      preset: 'realistisch',
      zeit: [
        { t: 0, jd: JD_IO_MITTE - 6 * MIN }, { t: fernrohr * 0.55, jd: JD_IO_MITTE }, { t: fernrohr, jd: JD_IO_MITTE + 6 * MIN },
      ],
      anzeige: { ...GRUND, nightFill: 0.02 }, sichtbar: ['sun', 'earth', 'jupiter'], einblendung: 'iofernrohr',
      himmel: { ziel: 'jupiter', fovGrad: 0.25, nachfuehren: true }, versatzY: [-0.04, -0.04],
      sprechtext: {
        de: 'Im Fernrohr sieht man ihn schwächer werden.',
        en: 'Through a telescope, you can watch it fade.',
      },
      bildtexte: [titel(fernrohr, 'Im Fernrohr', 'Through a telescope', 1.6, 0.12)],
      quellen: [],
    },
    selbst(sprache, 'io', JD_IO_MITTE + 0.05),
  ];
}

const short = (id: string, einstellungen: Einstellung[]): Drehbuch =>
  ({ id, breite: 540, hoehe: 960, fps: 30, ton: TON_THEMEN, einstellungen });

/** Die Themen-Shorts in einer Sprache: Jede Einstellung dauert so lang, wie diese Sprache braucht. */
export const themenShorts = (sprache: Sprache): Record<string, Drehbuch> => ({
  'thema-venus': short('thema-venus', venus(sprache)),
  'thema-ceres': short('thema-ceres', ceres(sprache)),
  'thema-doppelschatten': short('thema-doppelschatten', doppelschatten(sprache)),
  'thema-mondschatten': short('thema-mondschatten', mondschatten(sprache)),
});
