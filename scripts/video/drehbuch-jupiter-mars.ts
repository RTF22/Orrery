/**
 * Drehbuch des Shorts „Jupiter und Mars in Opposition“ (Februar 2027): erst das Überholmanöver von oben, dann
 * der Blick durchs Fernrohr. Reine Daten, keine Importe aus src/. Zeiten, Entfernungen, Größen und den Stand
 * des Zeigers rechnet drehbuch-jupiter-mars.test.ts mit der Simulation nach.
 */
import type { Bildtext, Drehbuch, Einstellung } from './drehbuch.ts';

const titel = (von: number, bis: number, de: string, en: string): Bildtext => ({ von, bis, ort: 'oben', groesse: 1.75, text: { de, en } });
const zeile = (von: number, bis: number, de: string, en: string, ort: Bildtext['ort'] = 'oben'): Bildtext => ({ von, bis, ort, groesse: 1.05, text: { de, en } });
const zweite = (b: Bildtext): Bildtext => ({ ...b, zeile: 2 });
/** Beschriftung oben in der oberen (0) oder unteren (1) Bildhälfte. */
const haelfte = (nr: 0 | 1, bis: number, de: string, en: string): Bildtext =>
  ({ von: 0, bis, ort: 'oben', y: nr / 2 + 0.064, groesse: 1.3, text: { de, en } });

/** 11.02.2027, 01:02 UTC, und 19.02.2027, 15:41 UTC. */
export const JD_JUPITER = 2461447.543;
export const JD_MARS = 2461456.154;
/** 11.09.2035, 14:55 UTC: Mars am erdnächsten. */
export const JD_MARS_2035 = 2464582.1215;
/** 15.02.2027, 12:00 UTC: zwischen beiden Oppositionen. */
const JD_AUFTAKT = 2461452;

/** Senkrechter Bildwinkel im Vergleich: Jupiter ist dann rund 300 von 540 Pixeln breit. */
export const FOV_VERGLEICH = 0.039;
/** Im Auftakt ragen beide Scheiben mit rund 720 Pixeln über das Bild hinaus. */
const FOV_AUFTAKT_JUPITER = 0.01637;
const FOV_AUFTAKT_MARS = 0.00511;
/** Enger, für den Vergleich des Mars mit sich selbst. */
const FOV_MARS = 0.025;
/** Eigendrehung im Fernrohr: rund 55° beim Jupiter in zehn Sekunden. */
const DREHUNG = 0.006;

/** Ohne Hilfslinien, Gürtel und Milchstraße (im engen Bild wäre sie nur ein grauer Schleier). */
const HIMMEL = { labels: false, markers: true, spuren: false, ekliptik: false, orbits: false, belts: false, milchstrasse: false } as const;

/**
 * Draufsicht: Die Kamera blickt von oben auf die Sonne, `AZIMUT` legt die Richtung der Oppositionen nach oben.
 * `ABSTAND_KM` stellt den Jupiter im Schaubild rund 440 Pixel über die Sonne.
 */
const AZIMUT = 326;
const ABSTAND_KM = 9.4e8;

const ueberholen: Einstellung = {
  id: 'ueberholen', art: 'kamera', dauer: 11.6, jdStart: JD_JUPITER - 40, tageJeSekunde: 0, preset: 'schaubild',
  zeit: [
    // Die Treffer liegen auf den gesprochenen Wörtern „Jupiter“ und „Mars“.
    { t: 0, jd: JD_JUPITER - 40 }, { t: 4.6, jd: JD_JUPITER }, { t: 5.4, jd: JD_JUPITER },
    { t: 6.9, jd: JD_MARS }, { t: 11.6, jd: JD_MARS },
  ],
  anzeige: { labels: false, markers: false, orbits: true, spuren: false, ekliptik: false, belts: false, milchstrasse: false },
  sichtbar: ['sun', 'earth', 'mars', 'jupiter'],
  leinwand: 2,
  versatzY: [0.28, 0.28],
  einblendung: 'zeiger',
  punkte: [0, 11.6].map((t) => ({ t, ziel: 'sun', distanzKm: ABSTAND_KM, azGrad: AZIMUT, elGrad: 89, bezug: 'absolut' as const })),
  sprechtext: {
    de: 'Die Erde läuft innen und überholt: am 11. Februar den Jupiter, am 19. den Mars. Sonne, Erde und Planet stehen in einer Linie.',
    en: 'Earth runs on the inside and overtakes: Jupiter on 11 February, Mars on the 19th. Sun, Earth and planet are in line.',
  },
  aussprache: {
    de: 'Die Erde läuft innen und überholt: am elften Februar den Jupiter, am neunzehnten den Mars. Sonne, Erde und Planet stehen in einer Linie.',
    en: 'Earth runs on the inside and overtakes: Jupiter on the eleventh of February, Mars on the nineteenth. Sun, Earth and planet are in line.',
  },
  bildtexte: [
    titel(0, 4.3, 'Die Erde überholt', 'Earth overtakes'),
    titel(4.4, 6.1, '11. Februar', '11 February'), zweite(zeile(4.4, 6.1, 'Jupiter in Opposition', 'Jupiter at opposition')),
    titel(6.6, 11.6, '19. Februar', '19 February'), zweite(zeile(6.6, 11.6, 'Mars in Opposition', 'Mars at opposition')),
  ],
  quellen: [],
};

export const JUPITER_MARS: Drehbuch = {
  id: 'jupiter-mars', breite: 540, hoehe: 960, fps: 30,
  einstellungen: [
    {
      id: 'auftakt', art: 'himmel', dauer: 6.6, jdStart: JD_JUPITER, tageJeSekunde: 0.01, preset: 'realistisch',
      anzeige: HIMMEL, sichtbar: ['sun', 'earth', 'mars', 'jupiter'],
      himmel: { ziel: 'jupiter', fovGrad: FOV_AUFTAKT_JUPITER, fovBis: FOV_AUFTAKT_JUPITER * 0.95, nachfuehren: true },
      unten: { ziel: 'mars', jdStart: JD_MARS, fovGrad: FOV_AUFTAKT_MARS, fovBis: FOV_AUFTAKT_MARS * 0.95 },
      // Jupiter hängt von oben, Mars ragt von unten ins Bild; dazwischen bleibt Schwarz für den Titel.
      teilung: { oben: 440 / 960, unten: 40 / 960, linie: false },
      sprechtext: {
        de: 'Im Februar 2027 stehen Jupiter und Mars in Opposition.',
        en: 'In February 2027, Jupiter and Mars are at opposition.',
      },
      aussprache: {
        de: 'Im Februar zweitausendsiebenundzwanzig stehen Jupiter und Mars in Opposition.',
        en: 'In February twenty twenty-seven, Jupiter and Mars are at opposition.',
      },
      bildtexte: [
        { ...titel(0, 6.6, 'Februar 2027', 'February 2027'), y: 0.473 },
        // So groß, wie die englische Zeile mit Rand in die Breite passt.
        { ...zeile(0, 6.6, 'Jupiter und Mars am größten', 'Jupiter and Mars at their biggest'), groesse: 1.27, y: 0.527 },
      ],
      quellen: [],
    },
    {
      id: 'himmel', art: 'himmel', dauer: 2.6, jdStart: JD_AUFTAKT, tageJeSekunde: 0.01, preset: 'realistisch',
      anzeige: HIMMEL, sichtbar: ['sun', 'earth', 'mars', 'jupiter'], einblendung: 'planetennamen',
      himmel: { ziel: 'jupiter', ziel2: 'mars', fovGrad: 28, fovBis: 26, nachfuehren: true },
      sprechtext: { de: 'Was heißt das?', en: 'What does that mean?' },
      quellen: [],
    },
    ueberholen,
    {
      id: 'fernrohr', art: 'himmel', dauer: 6.5, jdStart: JD_JUPITER - DREHUNG * 6.5, tageJeSekunde: DREHUNG, preset: 'realistisch',
      anzeige: HIMMEL, einblendung: 'planetennamen',
      himmel: { ziel: 'jupiter', fovGrad: 25, fovBis: FOV_VERGLEICH, zoomSek: [0.6, 6], nachfuehren: true },
      // Am Ende steht Jupiter dort, wo ihn die obere Hälfte des Vergleichs zeigt (270 von 960 Zeilen).
      versatzY: [0, -210 / 960],
      sprechtext: {
        de: 'Dann sind sie uns am nächsten und die ganze Nacht zu sehen.',
        en: 'That is when they are closest to us and visible all night.',
      },
      quellen: [],
    },
    {
      id: 'vergleich', art: 'himmel', dauer: 8, jdStart: JD_JUPITER, tageJeSekunde: DREHUNG, preset: 'realistisch',
      anzeige: HIMMEL, himmel: { ziel: 'jupiter', fovGrad: FOV_VERGLEICH, nachfuehren: true },
      // Ohne Phobos und Deimos: Als Lichtpunkte am Marsrand sähen sie wie Bildfehler aus.
      sichtbar: ['sun', 'earth', 'mars', 'jupiter', 'io', 'europa', 'ganymede', 'callisto'],
      unten: { ziel: 'mars', jdStart: JD_MARS },
      sprechtext: {
        de: 'Im Fernrohr wirkt Jupiter gut dreimal so breit wie der Mars, obwohl er sechsmal so weit weg ist.',
        en: 'Through a telescope, Jupiter looks three times as wide as Mars, from six times as far.',
      },
      bildtexte: [haelfte(0, 8, 'Jupiter\n652 Mio. km', 'Jupiter\n652 million km'), haelfte(1, 8, 'Mars\n101 Mio. km', 'Mars\n101 million km')],
      quellen: [],
    },
    {
      id: 'mars-2035', art: 'himmel', dauer: 6, jdStart: JD_MARS, tageJeSekunde: DREHUNG, preset: 'realistisch',
      anzeige: HIMMEL, himmel: { ziel: 'mars', fovGrad: FOV_MARS, nachfuehren: true },
      sichtbar: ['sun', 'earth', 'mars'],
      unten: { ziel: 'mars', jdStart: JD_MARS_2035 },
      sprechtext: {
        de: 'Im September 2035 kommt uns der Mars viel näher.',
        en: 'In September 2035, Mars will come much closer.',
      },
      aussprache: {
        de: 'Im September zweitausendfünfunddreißig kommt uns der Mars viel näher.',
        en: 'In September twenty thirty-five, Mars will come much closer.',
      },
      bildtexte: [haelfte(0, 6, 'Mars 2027\n101 Mio. km', 'Mars 2027\n101 million km'), haelfte(1, 6, 'Mars 2035\n57 Mio. km', 'Mars 2035\n57 million km')],
      quellen: [],
    },
    {
      id: 'schluss', art: 'kamera', dauer: 3.5, jdStart: JD_JUPITER, tageJeSekunde: 0.01, preset: 'realistisch',
      anzeige: { labels: false, markers: false, orbits: false, spuren: false, ekliptik: false, belts: false },
      punkte: [
        { t: 0, ziel: 'jupiter', radien: 6.5, azGrad: 35, elGrad: 8, bezug: 'sonne' },
        { t: 3.5, ziel: 'jupiter', radien: 6, azGrad: 28, elGrad: 8, bezug: 'sonne' },
      ],
      sprechtext: { de: 'Sehen Sie selbst.', en: 'See for yourself.' },
      bildtexte: [zeile(0, 3.5, 'orrery3d.de', 'orrery3d.de', 'unten')],
      quellen: [],
    },
  ],
};
