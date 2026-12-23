/**
 * Drehbücher der Shorts „Warum läuft der Mars rückwärts?“ (Hochformat und
 * zweigeteilte Fassung). Reine Daten, keine Importe aus src/. Die Opposition
 * vom 19.02.2027 liegt bei JD 2461456,0 (12:00 UTC); die Himmelseinstellung läuft
 * 162 Tage um sie herum, daher JD_START = Opposition − 81 Tage = 30.11.2026, 12:00 UTC. Der Test in
 * drehbuecher.test.ts rechnet die Opposition mit der Simulation nach.
 */
import type { Bildtext, Drehbuch, Einstellung } from './drehbuch.ts';

const JD_START = 2461375.0;
/** Tag der Opposition; das Schlussbild zeigt ihn und nennt sein Datum. */
const JD_OPPOSITION = JD_START + 81;
/** Dauer der zweigeteilten Fassung: Stimme (deutsch 32,16 s) plus je 0,5 s Vor- und Nachlauf, auf 0,5 s aufgerundet. */
const DAUER_B = 33.5;
const QUELLE = ['gymnasium/szene-marsschleife.md'];
/** Gleiche Anzeige für Himmel und Draufsicht: Spuren und Ekliptik kommen in der Himmelssicht automatisch. */
const ANZEIGE_DRAUFSICHT = { labels: true, markers: true, orbits: true, spuren: false, ekliptik: false } as const;

const FRAGE: Bildtext = {
  von: 0.3, bis: 3, ort: 'oben',
  text: { de: 'Mars läuft rückwärts?', en: 'Mars goes backwards?' },
};

const TEXT_HIMMEL = {
  de: 'Im Januar 2027 geschieht am Himmel etwas Seltsames: Der Mars hält an und läuft rückwärts. Gut zweieinhalb Monate lang, rund vierzig Vollmondbreiten weit. Am 19. Februar 2027 steht er der Sonne genau gegenüber. Ptolemäus beschrieb das mit Epizykeln, Kopernikus sah es einfacher: Wir sind es, die sich bewegen.',
  en: 'In January 2027, something strange happens: Mars stops and moves backwards for two and a half months, about forty full-Moon widths. On 19 February 2027 it stands opposite the Sun. Ptolemy used epicycles; Copernicus saw it more simply: we are the ones who move.',
};

const TEXT_DRAUFSICHT = {
  de: 'Alle 780 Tage überholt die Erde den Mars, er scheint zurückzufallen.',
  en: 'Every 780 days Earth overtakes Mars, so it seems to fall back.',
};

/** Sprechfassung für die Stimme: dieselben Sätze, Zahlen und Daten ausgeschrieben. */
const AUSSPRACHE_HIMMEL = {
  de: 'Im Januar zweitausendsiebenundzwanzig geschieht am Himmel etwas Seltsames: Der Mars hält an und läuft rückwärts. Gut zweieinhalb Monate lang, rund vierzig Vollmondbreiten weit. Am neunzehnten Februar zweitausendsiebenundzwanzig steht er der Sonne genau gegenüber. Ptolemäus beschrieb das mit Epizykeln, Kopernikus sah es einfacher: Wir sind es, die sich bewegen.',
  en: 'In January twenty twenty-seven, something strange happens: Mars stops and moves backwards for two and a half months, about forty full-Moon widths. On the nineteenth of February twenty twenty-seven it stands opposite the Sun. Ptolemy used epicycles; Copernicus saw it more simply: we are the ones who move.',
};

const AUSSPRACHE_DRAUFSICHT = {
  de: 'Alle siebenhundertachtzig Tage überholt die Erde den Mars, er scheint zurückzufallen.',
  en: 'Every seven hundred and eighty days Earth overtakes Mars, so it seems to fall back.',
};

function himmel(id: string, dauer: number, rate: number, sprechtext: { de: string; en: string }, aussprache: { de: string; en: string }, bildtexte?: Bildtext[]): Einstellung {
  return {
    id, dauer, art: 'himmel', jdStart: JD_START, tageJeSekunde: rate, preset: 'realistisch',
    anzeige: { labels: true, markers: false },
    himmel: { ziel: 'mars', fovGrad: 55, lupe: 50 },
    sprechtext, aussprache, quellen: QUELLE, ...(bildtexte ? { bildtexte } : {}),
  };
}

function draufsicht(id: string, dauer: number, rate: number, jdStart: number, abstandKm: number, sprechtext: { de: string; en: string }, aussprache?: { de: string; en: string }): Einstellung {
  return {
    id, dauer, art: 'kamera', jdStart, tageJeSekunde: rate, preset: 'realistisch',
    anzeige: { ...ANZEIGE_DRAUFSICHT }, einblendung: 'sichtlinie',
    punkte: [
      { t: 0, ziel: 'sun', distanzKm: abstandKm, azGrad: 0, elGrad: 85, bezug: 'absolut' },
      { t: dauer, ziel: 'sun', distanzKm: abstandKm, azGrad: 0, elGrad: 85, bezug: 'absolut' },
    ],
    sprechtext, ...(aussprache ? { aussprache } : {}), quellen: QUELLE,
  };
}

/** Hochformat: Himmel 24 s, Draufsicht 8 s (dieselben 162 Tage), 4 s Schlussbild. */
export const SHORT_A: Drehbuch = {
  id: 'short-a', breite: 540, hoehe: 960, fps: 30,
  einstellungen: [
    himmel('himmel', 24, 6.75, TEXT_HIMMEL, AUSSPRACHE_HIMMEL, [FRAGE]),
    draufsicht('draufsicht', 8, 162 / 8, JD_START, 1.05e9, TEXT_DRAUFSICHT, AUSSPRACHE_DRAUFSICHT),
    {
      id: 'schluss', dauer: 4, art: 'kamera', jdStart: JD_OPPOSITION, tageJeSekunde: 0, preset: 'realistisch',
      anzeige: { ...ANZEIGE_DRAUFSICHT },
      punkte: [
        { t: 0, ziel: 'sun', distanzKm: 1.05e9, azGrad: 0, elGrad: 85, bezug: 'absolut' },
        { t: 4, ziel: 'sun', distanzKm: 1.05e9, azGrad: 0, elGrad: 85, bezug: 'absolut' },
      ],
      sprechtext: { de: 'Sehen Sie selbst.', en: 'See for yourself.' },
      bildtexte: [
        { von: 0, bis: 4, ort: 'oben', text: { de: '19.02.2027', en: '19 Feb 2027' } },
        { von: 0, bis: 4, ort: 'unten', text: { de: 'orrery3d.de', en: 'orrery3d.de' } },
      ],
      quellen: QUELLE,
    },
  ],
};

/** Zweigeteilt, obere Hälfte: der Himmel; trägt den ganzen Sprechtext. */
export const SHORT_B_OBEN: Drehbuch = {
  id: 'short-b-oben', breite: 540, hoehe: 480, fps: 30,
  einstellungen: [
    himmel('himmel', DAUER_B, 162 / DAUER_B, {
      de: `${TEXT_HIMMEL.de} ${TEXT_DRAUFSICHT.de}`,
      en: `${TEXT_HIMMEL.en} ${TEXT_DRAUFSICHT.en}`,
    }, {
      de: `${AUSSPRACHE_HIMMEL.de} ${AUSSPRACHE_DRAUFSICHT.de}`,
      en: `${AUSSPRACHE_HIMMEL.en} ${AUSSPRACHE_DRAUFSICHT.en}`,
    }, [FRAGE]),
  ],
};

/** Zweigeteilt, untere Hälfte: die Draufsicht mit Sichtlinie, gleichzeitig. */
export const SHORT_B_UNTEN: Drehbuch = {
  id: 'short-b-unten', breite: 540, hoehe: 480, fps: 30,
  einstellungen: [draufsicht('draufsicht', DAUER_B, 162 / DAUER_B, JD_START, 5.2e8, { de: '', en: '' })],
};
