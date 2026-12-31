/**
 * Mond-Woche: eine Langfassung im Querformat, ein Teaser und sechs Shorts im Hochformat aus gemeinsamen
 * Einstellungen (Aufbau wie `drehbuch-mars.ts`). Jede Einstellung ist eine Funktion der Lage; Kennung und
 * Text sind in beiden Lagen gleich, also genügt eine Aufnahme. Reine Daten, keine Importe aus src/. Die
 * Zeichnungen stehen in `einblendungen-mond*.ts`, die Zahlen prüft drehbuch-mond.test.ts.
 *
 * Kapitel (je eine Funktion `(lage, sprache) => Einstellung[]`, ohne `selbst`): `planetenreihe`, `vollmond`,
 * `supermond`, `erdnaehe`, `wintermond`, `mondjupiter`.
 */
import type { Bildtext, Drehbuch, Einblendung, Einstellung, Kamerapunkt, Sprache } from './drehbuch.ts';
import { TON_THEMEN, dauerThema } from './drehbuch-fragen.ts';
import { selbst } from './drehbuch-themen.ts';

export type Lage = 'hoch' | 'quer';
type Text = Record<Sprache, string>;

/** 07.01.2027, 09:00 UTC: Mond in Erdferne. 21.01.2027, 21:49 UTC: Erdnähe. 03.02.2027: nächste Erdferne. */
export const JD_APOGAEUM = 2461412.875;
export const JD_PERIGAEUM = 2461427.409;
export const JD_APOGAEUM_FEBRUAR = 2461440.0;
/** 22.01.2027, 12:17 UTC: Vollmond. 06.02.2027, 16:00 UTC: Neumond mit ringförmiger Sonnenfinsternis. */
export const JD_VOLLMOND_JANUAR = 2461428.012;
export const JD_FINSTERNIS = 2461443.167;
/** 20.02.2027, 23:13 UTC: Halbschattenfinsternis. */
export const JD_HALBSCHATTEN = 2461457.467;
/** 18.07.2027, 15:45 UTC: kleinster Vollmond 2027. */
export const JD_VOLLMOND_JULI = 2461605.156;
/** 23.01.2027, 23:20 UTC: Mond neben Jupiter. */
export const JD_JUPITER = 2461429.472;
/**
 * Uhr der gezeichneten Bilder: Über die Dauer der Einstellung läuft sie um genau einen Tag. So kennt die
 * Zeichnung den Anteil der verstrichenen Zeit, in beiden Sprachfassungen.
 */
export const JD_BILD = 2461400.5;

const RUHIG = { labels: false, markers: false, orbits: false, spuren: false, ekliptik: false, belts: false } as const;
const GRUND = { ...RUHIG, milchstrasse: false } as const;

/** Titel im oberen Streifen; im Querformat höher, kleiner und in einer Zeile. */
const titel = (lage: Lage, bis: number, text: Text, groesse = 1.6, y = 0.14): Bildtext => (lage === 'hoch'
  ? { von: 0, bis, ort: 'oben', y, groesse, text }
  : {
    von: 0, bis, ort: 'oben', y: y > 0.15 ? 0.17 : 0.085, groesse: groesse * 0.82,
    text: { de: text.de.replace(/\n/g, ' '), en: text.en.replace(/\n/g, ' ') },
  });

const adresse = (lage: Lage, bis: number): Bildtext =>
  ({ von: 0, bis, ort: 'unten', y: lage === 'hoch' ? 0.76 : 0.82, groesse: 1.3, text: { de: 'orrery3d.de', en: 'orrery3d.de' } });

type Grundbild = Pick<Einstellung, 'art' | 'preset' | 'anzeige' | 'sichtbar' | 'punkte' | 'jdStart' | 'tageJeSekunde' | 'zeit' | 'quellen'>;

/** Gezeichnetes Bild: Die Einblendung deckt alles, die Uhr gibt ihr den Anteil der Zeit. */
function gezeichnet(dauer: number): Grundbild {
  return {
    art: 'kamera', preset: 'realistisch', anzeige: GRUND, sichtbar: [], tageJeSekunde: 0, quellen: [],
    jdStart: JD_BILD, zeit: [{ t: 0, jd: JD_BILD }, { t: dauer, jd: JD_BILD + 1 }],
    punkte: [0, dauer].map((t) => ({ t, ziel: 'sun', distanzKm: 3e9, azGrad: 0, elGrad: 89, bezug: 'absolut' as const })),
  };
}

/** Eine gezeichnete Einstellung samt Text und Titel. */
function bild(
  id: string, dauer: number, einblendung: Einblendung, sprechtext: Text, bildtexte: Bildtext[], aussprache?: Text,
): Einstellung {
  return { id, dauer, ...gezeichnet(dauer), einblendung, sprechtext, ...(aussprache ? { aussprache } : {}), bildtexte };
}

interface Kamera {
  ziel: string; jd: number; rate?: number; radien: Record<Lage, number>; az: number; dreh: number; el?: number;
  sichtbar?: readonly string[];
}

/** Ruhige Fahrt an einem Körper; im Hochformat rutscht er etwas unter den Titel. */
function nah(lage: Lage, dauer: number, k: Kamera): Grundbild & Pick<Einstellung, 'versatzY'> {
  const punkt = (t: number, az: number): Kamerapunkt =>
    ({ t, ziel: k.ziel, radien: k.radien[lage], azGrad: az, elGrad: k.el ?? 6, bezug: 'sonne' });
  return {
    art: 'kamera', preset: 'realistisch', anzeige: GRUND, quellen: [], ...(k.sichtbar ? { sichtbar: k.sichtbar } : {}),
    jdStart: k.jd, tageJeSekunde: k.rate ?? 0.01, versatzY: lage === 'hoch' ? [0.05, 0.05] : [0.04, 0.04],
    punkte: [punkt(0, k.az), punkt(dauer, k.az + k.dreh)],
  };
}

/** Gezeichnetes Bild eines Kapitels: Die Einblendung heißt wie die Kennung ohne Bindestrich. */
function kapitelbild(
  lage: Lage, sprache: Sprache, id: string, ohne: number, kopf: Text, sprechtext: Text, aussprache?: Text,
): Einstellung {
  const dauer = dauerThema(id, ohne, sprache);
  const zwei = kopf.de.includes('\n');
  return bild(id, dauer, id.replace('-', '') as Einblendung, sprechtext,
    [titel(lage, dauer, kopf, zwei ? 1.5 : 1.6, zwei ? 0.135 : 0.13)], aussprache);
}

/* ---------- Anfang und Schluss ---------- */

function zwei(lage: Lage, sprache: Sprache): Einstellung {
  const dauer = dauerThema('mond-zwei', 8, sprache);
  return bild('mond-zwei', dauer, 'mondzwei', {
    de: 'Ein sehr großer Vollmond am 22. Januar. Und zwei Wochen später eine Sonne, die zum Feuerring wird. Beides hat denselben Grund.',
    en: 'A big full Moon on 22 January. And two weeks later, a Sun that turns into a ring of fire. Both have the same cause.',
  }, [titel(lage, dauer, { de: 'Supermond und\nFeuerring', en: 'Supermoon and\nring of fire' }, 1.6, 0.135)], {
    de: 'Ein sehr großer Vollmond am zweiundzwanzigsten Januar. Und zwei Wochen später eine Sonne, die zum Feuerring wird. Beides hat denselben Grund.',
    en: 'A big full Moon on the twenty-second of January. And two weeks later, a Sun that turns into a ring of fire. Both have the same cause.',
  });
}

function bahn(lage: Lage, sprache: Sprache): Einstellung {
  const dauer = dauerThema('mond-bahn', 7, sprache);
  return bild('mond-bahn', dauer, 'mondbahn', {
    de: 'Die Bahn des Mondes ist kein Kreis. Mal ist er 357000 Kilometer entfernt, mal 407000.',
    en: 'The Moon’s orbit is not a circle. Sometimes it is 357,000 kilometres away, sometimes 407,000.',
  }, [titel(lage, dauer, { de: 'Kein Kreis', en: 'Not a circle' }, 1.75, 0.13)], {
    de: 'Die Bahn des Mondes ist kein Kreis. Mal ist er dreihundertsiebenundfünfzigtausend Kilometer entfernt, mal vierhundertsiebentausend.',
    en: 'The Moon’s orbit is not a circle. Sometimes it is three hundred and fifty-seven thousand kilometres away, sometimes four hundred and seven thousand.',
  });
}

function voll(lage: Lage, sprache: Sprache): Einstellung {
  const dauer = dauerThema('mond-voll', 8.5, sprache);
  return bild('mond-voll', dauer, 'mondvoll', {
    de: 'Am 22. Januar ist Vollmond, nur 14 Stunden nach dem erdnächsten Punkt. Darum wirkt er so groß wie sonst nie in diesem Jahr.',
    en: 'The full Moon on 22 January comes just 14 hours after its closest point. That is why it looks bigger than at any other time this year.',
  }, [
    titel(lage, dauer, { de: 'Voll und ganz nah', en: 'Full and very close' }, 1.6, 0.13),
    titel(lage, dauer, { de: '22. Januar 2027', en: '22 January 2027' }, 1.2, 0.2),
  ], {
    de: 'Am zweiundzwanzigsten Januar ist Vollmond, nur vierzehn Stunden nach dem erdnächsten Punkt. Darum wirkt er so groß wie sonst nie in diesem Jahr.',
    en: 'The full Moon on the twenty-second of January comes just fourteen hours after its closest point. That is why it looks bigger than at any other time this year.',
  });
}

function neu(lage: Lage, sprache: Sprache): Einstellung {
  const dauer = dauerThema('mond-neu', 11, sprache);
  return bild('mond-neu', dauer, 'mondneu', {
    de: 'Zwei Wochen später steht der Mond auf der anderen Seite seiner Bahn, weit weg. Er schiebt sich vor die Sonne, ist aber zu klein, um sie ganz zu verdecken. Übrig bleibt der Feuerring.',
    en: 'Two weeks later, the Moon is on the far side of its orbit. It moves in front of the Sun but is too small to cover it. What remains is a ring of fire.',
  }, [
    titel(lage, dauer, { de: 'Neu und weit weg', en: 'New and far away' }, 1.6, 0.13),
    titel(lage, dauer, { de: '6. Februar 2027', en: '6 February 2027' }, 1.2, 0.2),
  ]);
}

/** Die Erde aus dem All in Echtmaßstab; Mondschatten aus der App, die Ringspur zeichnet die Einblendung. */
function ort(lage: Lage, sprache: Sprache): Einstellung {
  const dauer = dauerThema('mond-ort', 7, sprache);
  const punkt = (t: number): Kamerapunkt =>
    ({ t, ziel: 'earth', radien: lage === 'hoch' ? 5.6 : 3.9, azGrad: 30, elGrad: -16, bezug: 'sonne' });
  return {
    id: 'mond-ort', dauer, art: 'kamera', preset: 'realistisch', anzeige: GRUND, sichtbar: ['sun', 'earth', 'moon'], quellen: [],
    jdStart: JD_FINSTERNIS, tageJeSekunde: 0,
    zeit: [{ t: 0, jd: JD_FINSTERNIS - 0.085 }, { t: dauer - 1, jd: JD_FINSTERNIS + 0.07 }, { t: dauer, jd: JD_FINSTERNIS + 0.07 }],
    punkte: [punkt(0), punkt(dauer)], versatzY: lage === 'hoch' ? [0.04, 0.04] : [0.05, 0.05], einblendung: 'mondort',
    sprechtext: {
      de: 'Zu sehen ist er am 6. Februar in Südamerika und Westafrika, nicht in Europa.',
      en: 'You can see it on 6 February from South America and West Africa, but not from the United States.',
    },
    aussprache: {
      de: 'Zu sehen ist er am sechsten Februar in Südamerika und Westafrika, nicht in Europa.',
      en: 'You can see it on the sixth of February from South America and West Africa, but not from the United States.',
    },
    bildtexte: [
      titel(lage, dauer, { de: '6. Februar 2027', en: '6 February 2027' }, 1.6, 0.13),
      titel(lage, dauer, { de: 'Kein Ring in Europa', en: 'No ring in the US' }, 1.2, 0.2),
    ],
  };
}

function kurz(lage: Lage, sprache: Sprache): Einstellung {
  const dauer = dauerThema('mond-kurz', 5.5, sprache);
  return bild('mond-kurz', dauer, 'mondkurz', {
    de: 'Die Mondbahn ist kein Kreis: Mal kommt er uns nah, mal ist er weit weg.',
    en: 'The Moon does not move in a perfect circle: sometimes it comes close, sometimes it is far away.',
  }, [titel(lage, dauer, { de: 'Kein Kreis', en: 'Not a circle' }, 1.75, 0.13)]);
}

function mehr(lage: Lage, sprache: Sprache): Einstellung {
  const dauer = dauerThema('mond-mehr', 3.5, sprache);
  return {
    id: 'mond-mehr', dauer,
    ...nah(lage, dauer, { ziel: 'moon', jd: JD_VOLLMOND_JANUAR, radien: { hoch: 6.2, quer: 4.6 }, az: 40, dreh: -16 }),
    sprechtext: { de: 'Wie das zusammenhängt, zeigt das ganze Video.', en: 'The full video shows how it all fits together.' },
    bildtexte: [titel(lage, dauer, { de: 'Das ganze Video', en: 'The full video' }, 1.75, 0.15)],
  };
}

function schluss(lage: Lage, sprache: Sprache): Einstellung {
  const dauer = dauerThema('mond-schluss', 8, sprache);
  return bild('mond-schluss', dauer, 'mondaufgang', {
    de: 'Schauen Sie am 22. Januar bei Mondaufgang nach Nordosten. Und die ganze Bahn sehen Sie auf orrery3d.de.',
    en: 'On the evening of 22 January, look northeast at moonrise. And see the whole orbit at orrery3d.de.',
  }, [
    titel(lage, dauer, { de: '22. Januar:\nBlick nach Nordosten', en: '22 January:\nlook northeast' }, 1.5, 0.135),
    adresse(lage, dauer),
  ], {
    de: 'Schauen Sie am zweiundzwanzigsten Januar bei Mondaufgang nach Nordosten. Und die ganze Bahn sehen Sie auf Orrerie drei Deh, Punkt, Deh, Eh.',
    en: 'On the evening of the twenty-second of January, look northeast at moonrise. And see the whole orbit at Orrery three D dot D E.',
  });
}

/* ---------- Kapitel „Planetenreihe“ ---------- */

export function planetenreihe(lage: Lage, sprache: Sprache): Einstellung[] {
  const frage = dauerThema('reihe-frage', 3.5, sprache);
  const legen = dauerThema('reihe-legen', 9, sprache);
  const fern = dauerThema('reihe-fern', 4.5, sprache);
  const nahe = dauerThema('reihe-nah', 7, sprache);
  return [
    bild('reihe-frage', frage, 'reihefrage', {
      de: 'Passen alle Planeten zwischen Erde und Mond?',
      en: 'Do all the planets fit between Earth and the Moon?',
    }, [titel(lage, frage, { de: 'Passen alle Planeten\ndazwischen?', en: 'Do all the planets\nfit in between?' }, 1.5, 0.135)]),
    bild('reihe-legen', legen, 'reihelegen', {
      de: 'Merkur, Venus, Mars, Jupiter, Saturn, Uranus und Neptun: Nebeneinander sind sie 380000 Kilometer breit.',
      en: 'Mercury, Venus, Mars, Jupiter, Saturn, Uranus and Neptune: side by side, they span 380,000 kilometres.',
    }, [titel(lage, legen, { de: 'Alle sieben nebeneinander', en: 'All seven side by side' }, 1.35, 0.13)], {
      de: 'Merkur, Venus, Mars, Jupiter, Saturn, Uranus und Neptun: Nebeneinander sind sie dreihundertachtzigtausend Kilometer breit.',
      en: 'Mercury, Venus, Mars, Jupiter, Saturn, Uranus and Neptune: side by side, they span three hundred and eighty thousand kilometres.',
    }),
    bild('reihe-fern', fern, 'reihefern', {
      de: 'Als der Mond am 7. Januar weit weg stand, passten sie alle hinein.',
      en: 'When the Moon was far away on 7 January, they all fit.',
    }, [titel(lage, fern, { de: '7. Januar: Mond fern', en: '7 January: Moon far' }, 1.45, 0.13)], {
      de: 'Als der Mond am siebten Januar weit weg stand, passten sie alle hinein.',
      en: 'When the Moon was far away on the seventh of January, they all fit.',
    }),
    bild('reihe-nah', nahe, 'reihenah', {
      de: 'Am 21. Januar, wenn er so nah ist wie nie in diesem Jahr, bleibt kein Platz mehr: Neptun muss draußen bleiben.',
      en: 'On 21 January, when it is closer than at any time this year, there is no room: Neptune has to stay outside.',
    }, [titel(lage, nahe, { de: '21. Januar: Mond nah', en: '21 January: Moon close' }, 1.45, 0.13)], {
      de: 'Am einundzwanzigsten Januar, wenn er so nah ist wie nie in diesem Jahr, bleibt kein Platz mehr: Neptun muss draußen bleiben.',
      en: 'On the twenty-first of January, when it is closer than at any time this year, there is no room: Neptune has to stay outside.',
    }),
  ];
}

/* ---------- Kapitel „Vollmond ohne Finsternis“ ---------- */

export function vollmond(lage: Lage, sprache: Sprache): Einstellung[] {
  const frage = dauerThema('vollmond-frage', 4, sprache);
  const schatten = dauerThema('vollmond-schatten', 7.5, sprache);
  const neigung = dauerThema('vollmond-neigung', 7.5, sprache);
  const januar = dauerThema('vollmond-januar', 4.5, sprache);
  const knoten = dauerThema('vollmond-knoten', 7, sprache);
  return [
    bild('vollmond-frage', frage, 'vollmondfrage', {
      de: 'Warum gibt es nicht bei jedem Vollmond eine Finsternis?',
      en: 'Why isn’t there an eclipse at every full Moon?',
    }, [titel(lage, frage, { de: 'Warum nicht jedes Mal\neine Finsternis?', en: 'Why no eclipse\nevery full Moon?' }, 1.45, 0.135)]),
    bild('vollmond-schatten', schatten, 'vollmondschatten', {
      de: 'Bei Vollmond steht der Mond hinter der Erde, dort, wo auch ihr Schatten ist. Eigentlich müsste er hineinlaufen.',
      en: 'At full Moon, the Moon is behind the Earth, right where its shadow is. It really should run into it.',
    }, [titel(lage, schatten, { de: 'Hinter der Erde\nliegt ihr Schatten', en: 'Behind Earth\nlies its shadow' }, 1.45, 0.135)]),
    bild('vollmond-neigung', neigung, 'vollmondneigung', {
      de: 'Aber die Mondbahn ist um fünf Grad gekippt. Meistens zieht er über den Schatten hinweg oder darunter vorbei.',
      en: 'But the Moon’s orbit is tilted by five degrees. Most of the time, it passes above the shadow or below it.',
    }, [titel(lage, neigung, { de: '5 Grad gekippt', en: 'Tilted by 5 degrees' }, 1.6, 0.13)]),
    bild('vollmond-januar', januar, 'vollmondjanuar', {
      de: 'So auch am 22. Januar: Er zieht über den Schatten hinweg.',
      en: 'That is what happens on 22 January: it passes above the shadow.',
    }, [titel(lage, januar, { de: '22. Januar:\ndrüber hinweg', en: '22 January:\nabove the shadow' }, 1.55, 0.135)], {
      de: 'So auch am zweiundzwanzigsten Januar: Er zieht über den Schatten hinweg.',
      en: 'That is what happens on the twenty-second of January: it passes above the shadow.',
    }),
    bild('vollmond-knoten', knoten, 'vollmondknoten', {
      de: 'Nur zweimal im Jahr passt die Richtung. Im Februar taucht er in den Halbschatten.',
      en: 'Only about twice a year does it line up. In February, the Moon will dip into the outer shadow.',
    }, [titel(lage, knoten, { de: 'Im Februar:\nhinein in den Schatten', en: 'In February:\ninto the shadow' }, 1.45, 0.135)]),
  ];
}

/* ---------- VORLÄUFIG: Erdnähe, Wintermond, Mond und Jupiter ---------- */

/**
 * VORLÄUFIG: schlichtes Platzhalterbild (Fahrt am Körper mit Titel), damit Ton und Bücher schon laufen. Die
 * Bilder dieser Kapitel entstehen noch; Kennung und Texte sind endgültig.
 */
function vorlaeufig(
  lage: Lage, sprache: Sprache, id: string, ohne: number, ziel: string, jd: number, kopf: Text, sprechtext: Text, aussprache?: Text,
): Einstellung {
  const dauer = dauerThema(id, ohne, sprache);
  return {
    id, dauer, ...nah(lage, dauer, { ziel, jd, radien: { hoch: 6.4, quer: 4.8 }, az: 36, dreh: -14 }),
    sprechtext, ...(aussprache ? { aussprache } : {}), bildtexte: [titel(lage, dauer, kopf, 1.45, 0.13)],
  };
}

/* ---------- Kapitel „Supermond“ ---------- */

export function supermond(lage: Lage, sprache: Sprache): Einstellung[] {
  const v = (id: string, ohne: number, kopf: Text, text: Text, aussprache?: Text): Einstellung =>
    kapitelbild(lage, sprache, id, ohne, kopf, text, aussprache);
  return [
    v('super-frage', 4.5, { de: 'Supermond', en: 'Supermoon' }, {
      de: 'Am 22. Januar steht der größte Vollmond des Jahres am Himmel.',
      en: 'On 22 January, the biggest full Moon of the year is in the sky.',
    }, {
      de: 'Am zweiundzwanzigsten Januar steht der größte Vollmond des Jahres am Himmel.',
      en: 'On the twenty-second of January, the biggest full Moon of the year is in the sky.',
    }),
    v('super-vergleich', 6, { de: '14 Prozent breiter', en: '14 percent wider' }, {
      de: 'Links der Vollmond vom Juli, rechts der vom Januar: Er ist 14 Prozent breiter.',
      en: 'On the left, July’s full Moon, on the right, January’s: it is 14 percent wider.',
    }, {
      de: 'Links der Vollmond vom Juli, rechts der vom Januar: Er ist vierzehn Prozent breiter.',
      en: 'On the left, July’s full Moon, on the right, January’s: it is fourteen percent wider.',
    }),
    v('super-hell', 5, { de: '30 Prozent heller', en: '30 percent brighter' }, {
      de: 'Dadurch leuchtet er rund 30 Prozent heller als der kleinste.',
      en: 'That makes it about 30 percent brighter than the smallest one.',
    }, {
      de: 'Dadurch leuchtet er rund dreißig Prozent heller als der kleinste.',
      en: 'That makes it about thirty percent brighter than the smallest one.',
    }),
    v('super-aufgang', 6, { de: 'Am schönsten\nbeim Aufgang', en: 'Best at\nmoonrise' }, {
      de: 'Am schönsten ist er beim Aufgang am Freitagabend, um Sonnenuntergang im Nordosten.',
      en: 'It is most beautiful at moonrise on Friday evening, around sunset, in the northeast.',
    }),
    v('super-taeuschung', 7, { de: 'Eine Täuschung', en: 'An illusion' }, {
      de: 'Dass er am Horizont riesig wirkt, ist aber eine Täuschung: Dort ist er nicht größer als oben am Himmel.',
      en: 'It looks huge near the horizon, but that is an illusion: it is no bigger there than high in the sky.',
    }),
  ];
}

/* ---------- Kapitel „Erdnähe“ ---------- */

export function erdnaehe(lage: Lage, sprache: Sprache): Einstellung[] {
  const v = (id: string, ohne: number, kopf: Text, text: Text, aussprache?: Text): Einstellung =>
    kapitelbild(lage, sprache, id, ohne, kopf, text, aussprache);
  return [
    v('naehe-heute', 5, { de: 'Heute so nah\nwie nie', en: 'Closest\ntonight' }, {
      de: 'Heute, am 21. Januar, kommt uns der Mond so nah wie sonst nie in diesem Jahr.',
      en: 'Today, 21 January, the Moon comes closer than at any other time this year.',
    }, {
      de: 'Heute, am einundzwanzigsten Januar, kommt uns der Mond so nah wie sonst nie in diesem Jahr.',
      en: 'Today, the twenty-first of January, the Moon comes closer than at any other time this year.',
    }),
    v('naehe-zahl', 9, { de: 'So nah ist er', en: 'This close' }, {
      de: 'Um 22 Uhr 50 sind es 357283 Kilometer. Vor zwei Wochen waren es 49000 Kilometer mehr.',
      en: 'At 4:50 pm Eastern Time, it will be 357,283 kilometres away. Two weeks ago, it was 49,000 kilometres farther.',
    }, {
      de: 'Um zweiundzwanzig Uhr fünfzig sind es dreihundertsiebenundfünfzigtausendzweihundertdreiundachtzig Kilometer. Vor zwei Wochen waren es neunundvierzigtausend Kilometer mehr.',
      en: 'At four fifty PM Eastern Time, it will be three hundred and fifty-seven thousand two hundred and eighty-three kilometres away. Two weeks ago, it was forty-nine thousand kilometres farther.',
    }),
    v('naehe-gezeiten', 7, { de: 'Höhere Flut', en: 'Higher tides' }, {
      de: 'Das spürt das Meer: Kommt er uns so nah und ist zugleich Vollmond, steigt die Flut höher als sonst.',
      en: 'The sea can feel it: when the Moon is this close and full at the same time, tides run higher than usual.',
    }),
    v('naehe-weg', 6, { de: 'Er entfernt sich', en: 'It is moving away' }, {
      de: 'Dabei entfernt sich der Mond im Lauf der Zeit von uns, knapp vier Zentimeter im Jahr.',
      en: 'Over the long run, though, the Moon is moving away from us, by almost four centimetres a year.',
    }),
  ];
}

/** VORLÄUFIG (Bilder). */
export function wintermond(lage: Lage, sprache: Sprache): Einstellung[] {
  const v = (id: string, ohne: number, kopf: Text, text: Text, aussprache?: Text): Einstellung =>
    vorlaeufig(lage, sprache, id, ohne, 'moon', JD_VOLLMOND_JANUAR, kopf, text, aussprache);
  return [
    v('winter-frage', 3.5, { de: 'So hoch\nim Winter?', en: 'So high\nin winter?' }, {
      de: 'Warum steht der Vollmond im Winter so hoch?',
      en: 'Why is the winter full Moon so high?',
    }),
    v('winter-sonne', 4.5, { de: 'Die Sonne steht tief', en: 'The Sun is low' }, {
      de: 'Im Winter ist es mittags genau umgekehrt: Die Sonne steht tief.',
      en: 'At noon in winter, it is just the opposite: the Sun is low.',
    }),
    v('winter-gegenueber', 7.5, { de: 'Immer gegenüber', en: 'Always opposite' }, {
      de: 'Der Vollmond steht der Sonne immer gegenüber. Er ist nachts etwa dort, wo im Sommer mittags die Sonne steht.',
      en: 'The full Moon is always opposite the Sun. At night, it is about where the summer Sun is at noon.',
    }),
    v('winter-hoehe', 7.5, { de: 'Januar: rund 60°\nJuni: etwa 10°', en: 'January: about 65°\nJune: about 20°' }, {
      de: 'Heute um Mitternacht sind das in Deutschland rund 60 Grad. Im Juni schafft er nur etwa zehn.',
      en: 'Tonight around midnight, that means about 65 degrees in New York. In June, it only reaches about 20.',
    }, {
      de: 'Heute um Mitternacht sind das in Deutschland rund sechzig Grad. Im Juni schafft er nur etwa zehn.',
      en: 'Tonight around midnight, that means about sixty-five degrees in New York. In June, it only reaches about twenty.',
    }),
  ];
}

/** VORLÄUFIG (Bilder). */
export function mondjupiter(lage: Lage, sprache: Sprache): Einstellung[] {
  const v = (id: string, ohne: number, ziel: string, kopf: Text, text: Text, aussprache?: Text): Einstellung =>
    vorlaeufig(lage, sprache, id, ohne, ziel, JD_JUPITER, kopf, text, aussprache);
  return [
    v('neben-frage', 3.5, 'moon', { de: 'Was leuchtet da?', en: 'What is that light?' }, {
      de: 'Was leuchtet da heute Nacht neben dem Mond?',
      en: 'What is that bright light next to the Moon tonight?',
    }),
    v('neben-jupiter', 4.5, 'jupiter', { de: 'Jupiter', en: 'Jupiter' }, {
      de: 'Das ist der Jupiter, der größte Planet im Sonnensystem.',
      en: 'It is Jupiter, the biggest planet in the solar system.',
    }),
    v('neben-weit', 6, 'jupiter', { de: '1800-mal so weit', en: '1,800 times farther' }, {
      de: 'Nah sind sie sich nur am Himmel. Der Jupiter ist 1800-mal so weit weg wie der Mond.',
      en: 'They are only close in the sky. Jupiter is 1,800 times farther away than the Moon.',
    }, {
      de: 'Nah sind sie sich nur am Himmel. Der Jupiter ist eintausendachthundertmal so weit weg wie der Mond.',
      en: 'They are only close in the sky. Jupiter is one thousand eight hundred times farther away than the Moon.',
    }),
    v('neben-monde', 4, 'jupiter', { de: 'Seine großen Monde', en: 'Its big moons' }, {
      de: 'Mit einem Fernglas sehen Sie auch seine großen Monde.',
      en: 'With binoculars, you can also see its big moons.',
    }),
    v('neben-taeglich', 6.5, 'moon', { de: '15° je Tag', en: '15° a day' }, {
      de: 'Morgen ist der Mond schon weitergezogen. Er läuft gerade jeden Tag um rund 15 Grad nach Osten.',
      en: 'Tomorrow, the Moon will have moved on. Right now, it travels about 15 degrees east every day.',
    }, {
      de: 'Morgen ist der Mond schon weitergezogen. Er läuft gerade jeden Tag um rund fünfzehn Grad nach Osten.',
      en: 'Tomorrow, the Moon will have moved on. Right now, it travels about fifteen degrees east every day.',
    }),
  ];
}

/* ---------- Bücher ---------- */

const hochfassung = (id: string, einstellungen: Einstellung[]): Drehbuch =>
  ({ id, breite: 540, hoehe: 960, fps: 30, ton: TON_THEMEN, einstellungen });

/** Short: das Kapitel und der gemeinsame Schluss „Sehen Sie selbst“. */
const short = (sprache: Sprache, id: string, kapitel: Einstellung[], jd: number, ziel = 'moon'): Drehbuch =>
  hochfassung(id, [...kapitel, selbst(sprache, ziel, jd, {}, 40)]);

const kapitel = (einstellungen: Einstellung[], de: string, en: string): Einstellung[] =>
  einstellungen.map((e, i) => (i === 0 ? { ...e, kapitel: { de, en } } : e));

/** Die Bücher der Mond-Woche in einer Sprache (Dauern wie bei `themenShorts`). */
export const mondBuecher = (sprache: Sprache): Record<string, Drehbuch> => ({
  'thema-mond-lang': {
    id: 'thema-mond-lang', breite: 960, hoehe: 540, fps: 30, ton: TON_THEMEN,
    einstellungen: [
      ...kapitel([zwei('quer', sprache), bahn('quer', sprache), voll('quer', sprache), neu('quer', sprache), ort('quer', sprache)],
        'Ein Grund für beides', 'One cause for both'),
      ...kapitel(planetenreihe('quer', sprache), 'Passen alle Planeten dazwischen?', 'Do all the planets fit?'),
      ...kapitel(vollmond('quer', sprache), 'Warum nicht jedes Mal eine Finsternis?', 'Why not an eclipse every time?'),
      ...kapitel(wintermond('quer', sprache), 'Der hohe Wintermond', 'The high winter Moon'),
      ...kapitel(mondjupiter('quer', sprache), 'Mond und Jupiter', 'The Moon and Jupiter'),
      schluss('quer', sprache),
    ],
  },
  'thema-mond-teaser': hochfassung('thema-mond-teaser', [zwei('hoch', sprache), kurz('hoch', sprache), mehr('hoch', sprache)]),
  'thema-planetenreihe': short(sprache, 'thema-planetenreihe', planetenreihe('hoch', sprache), JD_PERIGAEUM),
  'thema-vollmond': short(sprache, 'thema-vollmond', vollmond('hoch', sprache), JD_VOLLMOND_JANUAR),
  'thema-supermond': short(sprache, 'thema-supermond', supermond('hoch', sprache), JD_VOLLMOND_JANUAR),
  'thema-erdnaehe': short(sprache, 'thema-erdnaehe', erdnaehe('hoch', sprache), JD_PERIGAEUM),
  'thema-wintermond': short(sprache, 'thema-wintermond', wintermond('hoch', sprache), JD_VOLLMOND_JANUAR),
  'thema-mondjupiter': short(sprache, 'thema-mondjupiter', mondjupiter('hoch', sprache), JD_JUPITER, 'jupiter'),
});
