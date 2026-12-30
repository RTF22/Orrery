/**
 * Drehbücher zweier Shorts für Anfang Januar 2027: die Erde in Sonnennähe
 * (03.01.2027) und Galileis Entdeckung der Jupitermonde (07. bis 13.01.1610).
 * Reine Daten, keine Importe aus src/. Abstände, Daten und Mondstellungen in
 * Bild und Text rechnet drehbuch-januar.test.ts mit der Simulation nach.
 */
import type { Bildtext, Drehbuch, Einblendung, Einstellung, Kamerapunkt, Sprache } from './drehbuch.ts';

type Text = Record<Sprache, string>;

const titel = (von: number, bis: number, de: string, en: string): Bildtext => ({ von, bis, ort: 'oben', groesse: 1.75, text: { de, en } });
const zeile = (von: number, bis: number, de: string, en: string, ort: Bildtext['ort'] = 'oben'): Bildtext => ({ von, bis, ort, groesse: 1.05, text: { de, en } });
const zweite = (b: Bildtext): Bildtext => ({ ...b, zeile: 2 });

/** 03.01.2027, 02:20 UTC, und 05.07.2027, 05:00 UTC. */
export const JD_PERIHEL = 2461408.5972;
export const JD_APHEL = 2461591.7083;

interface KameraAngaben {
  id: string; dauer: number; jdStart: number; tageJeSekunde: number;
  preset?: Einstellung['preset']; anzeige?: Einstellung['anzeige']; leinwand?: Einstellung['leinwand'];
  /** Anfang und Ende der Kamerafahrt. */
  von: Omit<Kamerapunkt, 't'>; nach: Omit<Kamerapunkt, 't'>;
  sprechtext: Text; aussprache?: Partial<Text>; bildtexte?: Bildtext[]; uebergang?: Einstellung['uebergang']; einblendung?: Einblendung;
}

const RUHIG = { labels: false, markers: false, orbits: false, spuren: false, ekliptik: false, belts: false } as const;

function kamera({ von, nach, preset = 'schaubild', anzeige = {}, ...rest }: KameraAngaben): Einstellung {
  return {
    ...rest, art: 'kamera', preset, anzeige: { ...RUHIG, ...anzeige }, quellen: [],
    punkte: [{ t: 0, ...von }, { t: rest.dauer, ...nach }],
  };
}

/** Abstand der Draufsicht auf die Erdbahn. */
const BAHN_KM = 5.9e8;
const DRAUFSICHT: Omit<Kamerapunkt, 't'> = { ziel: 'sun', distanzKm: BAHN_KM, azGrad: 0, elGrad: 88, bezug: 'absolut' };

export const SONNENNAEHE: Drehbuch = {
  id: 'sonnennaehe', breite: 540, hoehe: 960, fps: 30,
  einstellungen: [
    kamera({
      id: 'auftakt', dauer: 7, jdStart: JD_PERIHEL, tageJeSekunde: 0.005,
      von: { ziel: 'earth', radien: 6.5, azGrad: 150, elGrad: 12, bezug: 'sonne' },
      nach: { ziel: 'earth', radien: 5, azGrad: 120, elGrad: 12, bezug: 'sonne' },
      sprechtext: {
        de: 'Mitten im Winter ist uns die Sonne so nah wie sonst nie im Jahr.',
        en: 'In midwinter, the Sun is at its closest all year.',
      },
      bildtexte: [titel(0, 7, '3. Januar 2027', '3 January 2027'), zweite(zeile(0, 7, 'Erde in Sonnennähe', 'Earth closest to the Sun'))],
    }),
    kamera({
      id: 'bahn', dauer: 12, jdStart: JD_PERIHEL, tageJeSekunde: (JD_APHEL - JD_PERIHEL) / 12, preset: 'realistisch', leinwand: 2,
      anzeige: { orbits: true, markers: true, labels: true },
      von: DRAUFSICHT, nach: DRAUFSICHT,
      sprechtext: {
        de: 'Anfang Januar sind es 147 Millionen Kilometer, Anfang Juli 152 Millionen. Denn die Erdbahn ist kein genauer Kreis.',
        en: 'In early January it is 147 million kilometres, in early July 152 million. Earth’s orbit is not a perfect circle.',
      },
      aussprache: {
        de: 'Anfang Januar sind es hundertsiebenundvierzig Millionen Kilometer, Anfang Juli hundertzweiundfünfzig Millionen. Denn die Erdbahn ist kein genauer Kreis.',
        en: 'In early January it is one hundred and forty-seven million kilometres, in early July one hundred and fifty-two million. Earth’s orbit is not a perfect circle.',
      },
      bildtexte: [
        titel(0, 4, '3. Januar', '3 January'), zweite(zeile(0, 4, '147,1 Mio. km', '147.1 million km')),
        titel(9, 12, '5. Juli', '5 July'), zweite(zeile(9, 12, '152,1 Mio. km', '152.1 million km')),
      ],
    }),
    kamera({
      id: 'achse', dauer: 10, einblendung: 'erdachse', jdStart: JD_PERIHEL, tageJeSekunde: 0.04, uebergang: 'schnitt',
      von: { ziel: 'earth', radien: 5.6, azGrad: 90, elGrad: 3, bezug: 'sonne' },
      nach: { ziel: 'earth', radien: 5.2, azGrad: 84, elGrad: 3, bezug: 'sonne' },
      sprechtext: {
        de: 'Warum ist es dann kalt? Weil die Erdachse schräg steht: Der Norden ist jetzt von der Sonne weggekippt.',
        en: 'So why is it cold? Because Earth’s axis is tilted: the north now leans away from the Sun.',
      },
      bildtexte: [titel(0, 10, 'Warum ist es kalt?', 'Why is it cold?'), zweite(zeile(3, 10, 'Der Norden kippt weg', 'The north leans away'))],
    }),
    kamera({
      id: 'sommer', dauer: 9, jdStart: JD_PERIHEL + 0.3, tageJeSekunde: 0.04, uebergang: 'schnitt',
      von: { ziel: 'earth', radien: 4.6, azGrad: 20, elGrad: -28, bezug: 'sonne' },
      nach: { ziel: 'earth', radien: 4.2, azGrad: 10, elGrad: -28, bezug: 'sonne' },
      sprechtext: {
        de: 'Bei uns steht die Sonne flach, und die Tage sind kurz. Auf der Südhalbkugel ist jetzt Sommer.',
        en: 'In the north, the Sun stays low and days are short. Down south, it is summer.',
      },
      bildtexte: [titel(0, 9, 'Südhalbkugel', 'Southern hemisphere'), zweite(zeile(0, 9, 'Hochsommer', 'Midsummer'))],
    }),
    kamera({
      id: 'schluss', dauer: 6, jdStart: JD_PERIHEL, tageJeSekunde: 0.005,
      von: { ziel: 'earth', radien: 5, azGrad: 120, elGrad: 12, bezug: 'sonne' },
      nach: { ziel: 'earth', radien: 6.5, azGrad: 150, elGrad: 12, bezug: 'sonne' },
      sprechtext: { de: 'Nicht der Abstand macht die Jahreszeiten, sondern die Neigung.', en: 'It is not distance that makes the seasons, but tilt.' },
      bildtexte: [titel(0, 6, 'Neigung, nicht Abstand', 'Tilt, not distance'), zeile(0, 6, 'orrery3d.de', 'orrery3d.de', 'unten')],
    }),
  ],
};

/** Beobachtungszeit am 07.01.1610, 17:30 UTC: erste Nachtstunde in Padua. */
export const JD_GALILEI = 2309107.22917;
/** Ab dieser Szenenzeit ist das Fernrohrbild eng (`himmel.fernrohr.zoomSec`). */
const ENG_SEK = 12;

interface NachtAngaben {
  id: string; dauer: number;
  /** Tage seit dem 7. Januar 1610 und Tage je Sekunde. */
  tag: number; rate?: number; startSek?: number; einblendung?: Einblendung;
  /** Vergrößerung am Anfang und am Ende. */
  zoom?: readonly [number, number];
  sprechtext: Text; aussprache?: Partial<Text>; bildtexte: Bildtext[];
}

function nacht({ tag, rate = 0, startSek = ENG_SEK, zoom = [1, 1], ...rest }: NachtAngaben): Einstellung {
  return {
    ...rest, art: 'szene', jdStart: JD_GALILEI + tag, tageJeSekunde: rate, preset: 'realistisch',
    anzeige: { labels: false, markers: true }, szene: { id: 'galilei-1610', seed: 1, startSek, zoom }, quellen: [],
  };
}

/** Galileis Aufzeichnung der Nacht: Kreis für Jupiter, Sterne für die Monde, Osten links. */
const notiz = (dauer: number, zeichen: string): Bildtext[] => [
  { von: 1, bis: dauer, ort: 'unten', groesse: 1.75, text: { de: zeichen, en: zeichen } },
  { ...zweite(zeile(1, dauer, 'Galileis Notiz', 'Galileo’s note', 'unten')), groesse: 0.9 },
];

export const GALILEI: Drehbuch = {
  id: 'galilei', breite: 540, hoehe: 960, fps: 30,
  einstellungen: [
    nacht({
      id: 'auftakt', dauer: 9, tag: 0, startSek: 4,
      sprechtext: {
        de: 'Am 7. Januar 1610 richtet Galileo Galilei in Padua sein neues Fernrohr auf den Jupiter.',
        en: 'On 7 January 1610, in Padua, Galileo Galilei points his new telescope at Jupiter.',
      },
      aussprache: {
        de: 'Am siebten Januar sechzehnhundertzehn richtet Galileo Galilei in Padua sein neues Fernrohr auf den Jupiter.',
        en: 'On the seventh of January sixteen ten, in Padua, Galileo Galilei points his new telescope at Jupiter.',
      },
      bildtexte: [titel(0, 9, '7. Januar 1610', '7 January 1610'), zweite(zeile(0, 9, 'Was Galilei sah', 'What Galileo saw'))],
    }),
    nacht({
      id: 'nacht-7', dauer: 8, tag: 0,
      sprechtext: {
        de: 'Er sieht drei kleine Sterne, zwei links, einen rechts, und hält sie für Fixsterne.',
        en: 'He sees three little stars, two left, one right, and takes them for fixed stars.',
      },
      bildtexte: [titel(0, 8, '7. Januar 1610', '7 January 1610'), ...notiz(8, '✶   ✶  ○    ✶')],
    }),
    nacht({
      id: 'nacht-8', dauer: 8, tag: 1, einblendung: 'kallisto',
      sprechtext: {
        de: 'Am nächsten Abend stehen drei rechts. Den vierten, weit links, bemerkt er nicht.',
        en: 'The next evening, three are on the right. He misses the fourth, far left.',
      },
      bildtexte: [titel(0, 8, '8. Januar 1610', '8 January 1610'), ...notiz(8, '○  ✶  ✶  ✶')],
    }),
    nacht({
      id: 'nacht-10', dauer: 6.5, tag: 3, zoom: [1.25, 1.25],
      sprechtext: { de: 'Zwei Nächte später sind es nur noch zwei, beide links.', en: 'Two nights later there are only two, both on the left.' },
      bildtexte: [titel(0, 6.5, '10. Januar 1610', '10 January 1610'), ...notiz(6.5, '✶   ✶  ○')],
    }),
    nacht({
      id: 'umlauf', dauer: 7, tag: 3, rate: 3 / 7, zoom: [1.25, 3],
      sprechtext: { de: 'Da begreift er: Das sind keine Sterne. Sie kreisen um den Jupiter.', en: 'Then he understands: these are not stars. They orbit Jupiter.' },
      bildtexte: [],
    }),
    nacht({
      id: 'nacht-13', dauer: 9, tag: 6, zoom: [3, 3], einblendung: 'monde',
      sprechtext: {
        de: 'Am 13. Januar sieht er erstmals alle vier: Io, Europa, Ganymed und Kallisto.',
        en: 'On 13 January he sees all four for the first time: Io, Europa, Ganymede and Callisto.',
      },
      aussprache: {
        de: 'Am dreizehnten Januar sieht er erstmals alle vier: Io, Europa, Ganymed und Kallisto.',
        en: 'On the thirteenth of January he sees all four for the first time: Io, Europa, Ganymede and Callisto.',
      },
      bildtexte: [titel(0, 9, '13. Januar 1610', '13 January 1610'), ...notiz(9, '✶  ○  ✶ ✶ ✶')],
    }),
    nacht({
      id: 'schluss', dauer: 6.5, tag: 6, rate: 0.1, zoom: [3, 1.8],
      sprechtext: { de: 'Nicht alles dreht sich um die Erde. Sehen Sie selbst.', en: 'Not everything revolves around Earth. See for yourself.' },
      bildtexte: [titel(0, 6.5, 'Nicht alles dreht\nsich um die Erde', 'Not everything\norbits Earth'), zeile(0, 6.5, 'orrery3d.de', 'orrery3d.de', 'unten')],
    }),
  ],
};
