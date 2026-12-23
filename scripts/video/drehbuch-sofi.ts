/**
 * Drehbücher der Shorts zu den Sonnenfinsternissen 2027, vom Boden aus:
 * ringförmig am 06.02.2027 (Accra), total am 02.08.2027 (Tarifa). Reine Daten,
 * keine Importe aus src/. Kontaktzeiten, Dauern und Bedeckungen in Bild und Text
 * rechnet drehbuch-sofi.test.ts mit der Simulation nach.
 */
import type { Bildtext, Blickpunkt, Drehbuch, Einstellung, Sprache, Zeitpunkt } from './drehbuch.ts';

const SEK = 1 / 86400;
const MIN = 60 * SEK;

/** Orte mit ihren Kontakten (UTC als JD) und dem Abstand ihrer Ortszeit zu UTC. */
export const TARIFA = { breiteDeg: 36.01, laengeDeg: -5.6, c1: 2461619.819968, c2: 2461619.864568, max: 2461619.866173, c3: 2461619.867789, stunden: 2 } as const;
export const LUXOR = { breiteDeg: 25.69, laengeDeg: 32.64, c2: 2461619.917996, max: 2461619.920198, c3: 2461619.922395 } as const;
export const MUENCHEN = { breiteDeg: 48.14, laengeDeg: 11.58, c1: 2461619.839001, max: 2461619.882759, stunden: 2 } as const;
export const ACCRA = { breiteDeg: 5.56, laengeDeg: -0.2, c1: 2461443.195702, c2: 2461443.242787, max: 2461443.244697, c3: 2461443.246605, stunden: 0 } as const;

const TOTAL = 'sofi-2027-08-02';
const RING = 'sofi-2027-02-06';

type Text = Record<Sprache, string>;
interface Angaben {
  id: string; dauer: number; kennung: string;
  ort: { breiteDeg: number; laengeDeg: number };
  zeit: Zeitpunkt[]; blick: Blickpunkt[]; festJd?: number;
  uhr?: { name: Text; stunden: number; bis?: number };
  uebergang?: 'schnitt' | 'blende';
  sprechtext: Text; aussprache?: Partial<Text>; bildtexte?: Bildtext[];
}

function boden({ id, dauer, kennung, ort, zeit, blick, festJd, uhr, ...rest }: Angaben): Einstellung {
  return {
    id, dauer, art: 'boden', jdStart: zeit[0]!.jd, tageJeSekunde: 0, preset: 'realistisch', anzeige: { labels: true }, quellen: [],
    boden: {
      kennung, ort: { breiteDeg: ort.breiteDeg, laengeDeg: ort.laengeDeg }, zeit, blick,
      ...(festJd === undefined ? {} : { festJd }), ...(uhr === undefined ? {} : { uhr }),
    },
    ...rest,
  };
}

const titel = (von: number, bis: number, de: string, en: string): Bildtext => ({ von, bis, ort: 'oben', groesse: 1.75, text: { de, en } });
const zeile = (von: number, bis: number, de: string, en: string, ort: Bildtext['ort'] = 'oben'): Bildtext => ({ von, bis, ort, groesse: 1.05, text: { de, en } });

const UHR_TARIFA = { name: { de: 'Tarifa, Spanien', en: 'Tarifa, Spain' }, stunden: TARIFA.stunden };
const UHR_ACCRA = { name: { de: 'Accra, Ghana', en: 'Accra, Ghana' }, stunden: ACCRA.stunden };

export const SOFI_TOTAL: Drehbuch = {
  id: 'sofi-total', breite: 540, hoehe: 960, fps: 30,
  einstellungen: [
    boden({
      id: 'auftakt', dauer: 7, kennung: TOTAL, ort: TARIFA,
      zeit: [{ t: 0, jd: TARIFA.c2 - 11 * SEK }, { t: 7, jd: TARIFA.c2 + 1 * SEK }],
      blick: [{ t: 0, fovGrad: 6, sonneY: 0.1, filter: 0 }, { t: 7, fovGrad: 4.2, sonneY: 0.1, filter: 0 }],
      sprechtext: { de: 'Am 2. August 2027 wird in Südspanien der Tag zur Nacht.', en: 'On 2 August 2027, day turns to night in southern Spain.' },
      aussprache: {
        de: 'Am zweiten August zweitausendsiebenundzwanzig wird in Südspanien der Tag zur Nacht.',
        en: 'On the second of August twenty twenty-seven, day turns to night in southern Spain.',
      },
      bildtexte: [titel(0, 7, '2. August 2027', '2 August 2027'), { ...zeile(0, 7, 'Totale Sonnenfinsternis', 'Total solar eclipse'), zeile: 2 }],
    }),
    boden({
      id: 'sichel', dauer: 7.5, kennung: TOTAL, ort: TARIFA, uhr: UHR_TARIFA,
      zeit: [{ t: 0, jd: TARIFA.c1 + 12 * MIN }, { t: 3, jd: TARIFA.c2 - 14 * MIN }, { t: 7.5, jd: TARIFA.c2 - 45 * SEK }],
      blick: [
        { t: 0, fovGrad: 4.2, sonneY: 0.1, filter: 1 }, { t: 2.4, fovGrad: 4.2, sonneY: 0.1, filter: 1 },
        { t: 4.8, fovGrad: 62, sonneY: 0.42, filter: 0 }, { t: 7.5, fovGrad: 62, sonneY: 0.42, filter: 0 },
      ],
      sprechtext: { de: 'Der Mond schiebt sich vor die Sonne, und das Licht wird fahl.', en: 'The Moon slides in front of the Sun, and the light turns pale.' },
    }),
    boden({
      id: 'diamant', dauer: 9, kennung: TOTAL, ort: TARIFA, uhr: UHR_TARIFA,
      zeit: [{ t: 0, jd: TARIFA.c2 - 44 * SEK }, { t: 2.4, jd: TARIFA.c2 - 13 * SEK }, { t: 6, jd: TARIFA.c2 }, { t: 9, jd: TARIFA.c2 + 12 * SEK }],
      blick: [
        { t: 0, fovGrad: 62, sonneY: 0.42, filter: 0 }, { t: 2.8, fovGrad: 4.6, sonneY: 0.1, filter: 0 }, { t: 9, fovGrad: 5.4, sonneY: 0.1, filter: 0 },
      ],
      sprechtext: {
        de: 'Ein letzter Lichtblitz, der Diamantring. Dann steht die Korona am Himmel.',
        en: 'One last flash of light, the diamond ring. Then the corona appears.',
      },
      bildtexte: [zeile(3.2, 6.2, 'Diamantring', 'Diamond ring'), zeile(6.6, 9, 'Korona', 'Corona')],
    }),
    boden({
      // Die Uhr räumt den Platz, an dem gleich Jupiter erscheint.
      id: 'nacht', dauer: 9.5, kennung: TOTAL, ort: TARIFA, uhr: { ...UHR_TARIFA, bis: 3.5 },
      zeit: [{ t: 0, jd: TARIFA.c2 + 12 * SEK }, { t: 9.5, jd: TARIFA.c3 - 40 * SEK }],
      blick: [{ t: 0, fovGrad: 5.4, sonneY: 0.1, filter: 0 }, { t: 4.2, fovGrad: 62, sonneY: 0.42, filter: 0 }, { t: 9.5, fovGrad: 68, sonneY: 0.42, filter: 0 }],
      sprechtext: {
        de: 'Mehr als vier Minuten lang leuchten Venus und Jupiter am Taghimmel, und rundum glüht die Dämmerung.',
        en: 'For more than four minutes, Venus and Jupiter shine in the daytime, and twilight glows all around.',
      },
    }),
    boden({
      id: 'luxor', dauer: 6, kennung: TOTAL, ort: LUXOR, uebergang: 'schnitt',
      zeit: [{ t: 0, jd: LUXOR.max - 60 * SEK }, { t: 6, jd: LUXOR.max + 60 * SEK }],
      blick: [{ t: 0, fovGrad: 3.6, sonneY: 0.1, filter: 0 }, { t: 6, fovGrad: 3, sonneY: 0.1, filter: 0 }],
      sprechtext: { de: 'Bei Luxor in Ägypten dauert es sogar über sechs Minuten.', en: 'Near Luxor in Egypt, it lasts more than six minutes.' },
      bildtexte: [titel(0, 6, 'Luxor, Ägypten', 'Luxor, Egypt'), { ...zeile(0, 6, 'über 6 Minuten total', 'over 6 minutes of totality'), zeile: 2 }],
    }),
    boden({
      id: 'deutschland', dauer: 8.5, kennung: TOTAL, ort: MUENCHEN,
      zeit: [{ t: 0, jd: MUENCHEN.c1 + 6 * MIN }, { t: 6, jd: MUENCHEN.max - 2 * MIN }, { t: 8.5, jd: MUENCHEN.max }],
      blick: [{ t: 0, fovGrad: 3.6, sonneY: 0.1, filter: 1 }, { t: 8.5, fovGrad: 3.2, sonneY: 0.1, filter: 1 }],
      sprechtext: {
        de: 'In Deutschland verschwindet je nach Ort ein Drittel bis zur Hälfte der Sonne.',
        en: 'In Germany, between a third and half of the Sun disappears.',
      },
      bildtexte: [
        titel(0, 8.5, 'In Deutschland', 'In Europe'),
        { ...zeile(0, 8.5, 'gegen 11:10 Uhr', 'around 11:10 CEST'), zeile: 2 },
        zeile(0.6, 8.5, 'Hamburg 32 %\nBerlin 34 %\nMünchen 50 %', 'London 42 %\nBerlin 34 %\nMunich 50 %', 'unten'),
      ],
    }),
    boden({
      id: 'schluss', dauer: 6, kennung: TOTAL, ort: TARIFA,
      zeit: [{ t: 0, jd: TARIFA.c3 - 5 * SEK }, { t: 2, jd: TARIFA.c3 - 0.5 * SEK }, { t: 6, jd: TARIFA.c3 + 7 * SEK }],
      blick: [{ t: 0, fovGrad: 4.2, sonneY: 0.1, filter: 0 }, { t: 6, fovGrad: 5.4, sonneY: 0.1, filter: 0 }],
      sprechtext: { de: 'Sehen Sie es sich vorher an.', en: 'See it before it happens.' },
      bildtexte: [
        titel(0, 6, '2. August 2027', '2 August 2027'),
        zeile(0, 6, 'orrery3d.de', 'orrery3d.de', 'unten'),
        { ...zeile(0, 6, 'Echte Sonne nur mit Finsternisbrille', 'Real Sun: only with eclipse glasses', 'unten'), zeile: 2, groesse: 0.72 },
      ],
    }),
  ],
};

export const SOFI_RING: Drehbuch = {
  id: 'sofi-ring', breite: 540, hoehe: 960, fps: 30,
  einstellungen: [
    boden({
      id: 'auftakt', dauer: 7, kennung: RING, ort: ACCRA,
      zeit: [{ t: 0, jd: ACCRA.max - 50 * SEK }, { t: 7, jd: ACCRA.max + 10 * SEK }],
      blick: [{ t: 0, fovGrad: 8, sonneY: 0.1, filter: 0.4, glut: 1 }, { t: 7, fovGrad: 6, sonneY: 0.1, filter: 0.4, glut: 1 }],
      sprechtext: { de: 'Am 6. Februar 2027 steht ein Ring aus Feuer am Himmel.', en: 'On 6 February 2027, a ring of fire hangs in the sky.' },
      aussprache: {
        de: 'Am sechsten Februar zweitausendsiebenundzwanzig steht ein Ring aus Feuer am Himmel.',
        en: 'On the sixth of February twenty twenty-seven, a ring of fire hangs in the sky.',
      },
      bildtexte: [titel(0, 7, '6. Februar 2027', '6 February 2027'), { ...zeile(0, 7, 'Ringförmige Sonnenfinsternis', 'Annular solar eclipse'), zeile: 2 }],
    }),
    boden({
      id: 'schliessen', dauer: 9.5, kennung: RING, ort: ACCRA, uhr: UHR_ACCRA,
      zeit: [{ t: 0, jd: ACCRA.c1 + 8 * MIN }, { t: 5, jd: ACCRA.c2 - 2 * MIN }, { t: 8, jd: ACCRA.c2 + 10 * SEK }, { t: 9.5, jd: ACCRA.c2 + 50 * SEK }],
      blick: [{ t: 0, fovGrad: 3.6, sonneY: 0.1, filter: 1 }, { t: 9.5, fovGrad: 2.6, sonneY: 0.1, filter: 1 }],
      sprechtext: {
        de: 'Der Mond ist zu weit weg, um die Sonne ganz zu verdecken. Ein gleißender Rand bleibt übrig.',
        en: 'The Moon is too far away to cover the whole Sun. A blazing edge remains.',
      },
    }),
    boden({
      id: 'bahn', dauer: 8.5, kennung: RING, ort: ACCRA,
      zeit: [{ t: 0, jd: ACCRA.max - 60 * SEK }, { t: 8.5, jd: ACCRA.max + 30 * SEK }],
      blick: [{ t: 0, fovGrad: 2.6, sonneY: 0.1, filter: 1 }, { t: 8.5, fovGrad: 2.2, sonneY: 0.1, filter: 1 }],
      sprechtext: {
        de: 'Die Bahn führt über Chile und Argentinien, quer über den Atlantik bis nach Westafrika.',
        en: 'Its path crosses Chile and Argentina, then the Atlantic, all the way to West Africa.',
      },
      bildtexte: [
        zeile(0.4, 8.5, 'Chile · Argentinien\nUruguay · Brasilien', 'Chile · Argentina\nUruguay · Brazil'),
        zeile(3.4, 8.5, 'Elfenbeinküste · Ghana\nTogo · Benin · Nigeria', 'Ivory Coast · Ghana\nTogo · Benin · Nigeria', 'unten'),
      ],
    }),
    boden({
      id: 'accra', dauer: 8.5, kennung: RING, ort: ACCRA, uhr: UHR_ACCRA,
      zeit: [{ t: 0, jd: ACCRA.max + 30 * SEK }, { t: 8.5, jd: ACCRA.c3 - 30 * SEK }],
      blick: [{ t: 0, fovGrad: 2.2, sonneY: 0.1, filter: 1 }, { t: 5, fovGrad: 7, sonneY: 0.1, filter: 0.4, glut: 1 }, { t: 8.5, fovGrad: 8, sonneY: 0.1, filter: 0.4, glut: 1 }],
      sprechtext: {
        de: 'In Accra in Ghana steht der Ring fünfeinhalb Minuten lang knapp über dem Horizont.',
        en: 'In Accra, Ghana, the ring stands just above the horizon for five and a half minutes.',
      },
    }),
    boden({
      id: 'untergang', dauer: 7, kennung: RING, ort: ACCRA, uhr: UHR_ACCRA, festJd: ACCRA.c3 + 5 * MIN,
      zeit: [{ t: 0, jd: ACCRA.c3 + 20 * SEK }, { t: 7, jd: ACCRA.c3 + 8 * MIN }],
      blick: [{ t: 0, fovGrad: 7.5, sonneY: 0.12, filter: 0.4, glut: 1 }, { t: 7, fovGrad: 6, sonneY: 0.12, filter: 0.4, glut: 1 }],
      sprechtext: { de: 'Kurz danach geht die Sonne als Sichel unter.', en: 'Shortly after, the Sun sets as a crescent.' },
    }),
    boden({
      id: 'schluss', dauer: 6.5, kennung: RING, ort: ACCRA,
      zeit: [{ t: 0, jd: ACCRA.max - 20 * SEK }, { t: 6.5, jd: ACCRA.max + 40 * SEK }],
      blick: [{ t: 0, fovGrad: 6, sonneY: 0.1, filter: 0.4, glut: 1 }, { t: 6.5, fovGrad: 8, sonneY: 0.1, filter: 0.4, glut: 1 }],
      sprechtext: { de: 'In Deutschland ist davon nichts zu sehen. Hier schon.', en: 'Can’t be there? See it here.' },
      bildtexte: [
        titel(0, 6.5, '6. Februar 2027', '6 February 2027'),
        zeile(0, 6.5, 'orrery3d.de', 'orrery3d.de', 'unten'),
        { ...zeile(0, 6.5, 'Echte Sonne nur mit Finsternisbrille', 'Real Sun: only with eclipse glasses', 'unten'), zeile: 2, groesse: 0.72 },
      ],
    }),
  ],
};
