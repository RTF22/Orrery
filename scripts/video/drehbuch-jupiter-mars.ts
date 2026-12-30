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
/** 31.07.2018, 08:10 UTC: Mars am erdnächsten. */
export const JD_MARS_2018 = 2458330.8403;
/** 15.02.2027, 12:00 UTC: zwischen beiden Oppositionen. */
const JD_AUFTAKT = 2461452;

/** Senkrechter Bildwinkel im Vergleich: Jupiter ist dann rund 300 von 540 Pixeln breit. */
export const FOV_VERGLEICH = 0.039;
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
  id: 'ueberholen', art: 'kamera', dauer: 12, jdStart: JD_JUPITER - 40, tageJeSekunde: 0, preset: 'schaubild',
  zeit: [
    { t: 0, jd: JD_JUPITER - 40 }, { t: 4.8, jd: JD_JUPITER }, { t: 6, jd: JD_JUPITER },
    { t: 8.2, jd: JD_MARS }, { t: 12, jd: JD_MARS },
  ],
  anzeige: { labels: false, markers: false, orbits: true, spuren: false, ekliptik: false, belts: false, milchstrasse: false },
  sichtbar: ['sun', 'earth', 'mars', 'jupiter'],
  leinwand: 2,
  versatzY: [0.28, 0.28],
  einblendung: 'zeiger',
  punkte: [0, 12].map((t) => ({ t, ziel: 'sun', distanzKm: ABSTAND_KM, azGrad: AZIMUT, elGrad: 89, bezug: 'absolut' as const })),
  sprechtext: {
    de: 'Die Erde läuft innen und überholt: am 11. Februar den Jupiter, am 19. den Mars. Sonne, Erde und Planet stehen in einer Linie.',
    en: 'Earth runs on the inside and overtakes: Jupiter on 11 February, Mars on the 19th. Sun, Earth and planet are in line.',
  },
  aussprache: {
    de: 'Die Erde läuft innen und überholt: am elften Februar den Jupiter, am neunzehnten den Mars. Sonne, Erde und Planet stehen in einer Linie.',
    en: 'Earth runs on the inside and overtakes: Jupiter on the eleventh of February, Mars on the nineteenth. Sun, Earth and planet are in line.',
  },
  bildtexte: [
    titel(4.6, 7, '11. Februar', '11 February'), zweite(zeile(4.6, 7, 'Jupiter in Opposition', 'Jupiter at opposition')),
    titel(8, 12, '19. Februar', '19 February'), zweite(zeile(8, 12, 'Mars in Opposition', 'Mars at opposition')),
  ],
  quellen: [],
};

export const JUPITER_MARS: Drehbuch = {
  id: 'jupiter-mars', breite: 540, hoehe: 960, fps: 30,
  einstellungen: [
    {
      id: 'auftakt', art: 'himmel', dauer: 7, jdStart: JD_AUFTAKT, tageJeSekunde: 0.01, preset: 'realistisch',
      anzeige: HIMMEL, sichtbar: ['sun', 'earth', 'mars', 'jupiter'], einblendung: 'planetennamen',
      himmel: { ziel: 'jupiter', ziel2: 'mars', fovGrad: 29, fovBis: 25, nachfuehren: true },
      sprechtext: {
        de: 'Im Februar 2027 stehen Jupiter und Mars in Opposition. Was heißt das?',
        en: 'In February 2027, Jupiter and Mars are at opposition. What does that mean?',
      },
      aussprache: {
        de: 'Im Februar zweitausendsiebenundzwanzig stehen Jupiter und Mars in Opposition. Was heißt das?',
        en: 'In February twenty twenty-seven, Jupiter and Mars are at opposition. What does that mean?',
      },
      bildtexte: [titel(0, 7, 'Februar 2027', 'February 2027'), zweite(zeile(0, 7, 'Jupiter und Mars am größten', 'Jupiter and Mars at their biggest'))],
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
      id: 'vergleich', art: 'himmel', dauer: 10.5, jdStart: JD_JUPITER, tageJeSekunde: DREHUNG, preset: 'realistisch',
      anzeige: HIMMEL, himmel: { ziel: 'jupiter', fovGrad: FOV_VERGLEICH, nachfuehren: true },
      // Ohne Phobos und Deimos: Als Lichtpunkte am Marsrand sähen sie wie Bildfehler aus.
      sichtbar: ['sun', 'earth', 'mars', 'jupiter', 'io', 'europa', 'ganymede', 'callisto'],
      unten: { ziel: 'mars', jdStart: JD_MARS },
      sprechtext: {
        de: 'Im Fernrohr wirkt Jupiter gut dreimal so breit wie der Mars, obwohl er sechsmal so weit weg ist.',
        en: 'In a telescope, Jupiter looks three times as wide as Mars, though it is six times as far away.',
      },
      bildtexte: [haelfte(0, 10.5, 'Jupiter\n652 Mio. km', 'Jupiter\n652 million km'), haelfte(1, 10.5, 'Mars\n101 Mio. km', 'Mars\n101 million km')],
      quellen: [],
    },
    {
      id: 'mars-damals', art: 'himmel', dauer: 8, jdStart: JD_MARS_2018, tageJeSekunde: DREHUNG, preset: 'realistisch',
      anzeige: HIMMEL, himmel: { ziel: 'mars', fovGrad: FOV_MARS, nachfuehren: true },
      sichtbar: ['sun', 'earth', 'mars'],
      unten: { ziel: 'mars', jdStart: JD_MARS },
      sprechtext: {
        de: '2018 kam uns der Mars viel näher. So nah wird er erst 2035 wieder.',
        en: 'In 2018, Mars came much closer. It won’t be that near again until 2035.',
      },
      aussprache: {
        de: 'Zweitausendachtzehn kam uns der Mars viel näher. So nah wird er erst zweitausendfünfunddreißig wieder.',
        en: 'In twenty eighteen, Mars came much closer. It won’t be that near again until twenty thirty-five.',
      },
      bildtexte: [haelfte(0, 8, 'Mars 2018\n58 Mio. km', 'Mars 2018\n58 million km'), haelfte(1, 8, 'Mars 2027\n101 Mio. km', 'Mars 2027\n101 million km')],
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
