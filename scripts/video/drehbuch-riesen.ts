/**
 * Woche der Riesen und Februar-Vorschau: zwei Langfassungen im Querformat, zwei Teaser und fünf Shorts im
 * Hochformat (Aufbau wie `drehbuch-mond.ts`). Reine Daten, keine Importe aus src/. Die Zeichnungen stehen in
 * `einblendungen-riesen*.ts`, die Zahlen prüft drehbuch-riesen.test.ts.
 *
 * Kapitel (je eine Funktion `(lage, sprache) => Einstellung[]`, ohne `selbst`): `encke`, `uranusnacht`,
 * `neptun1613`, `triton`, `plutoneptun`.
 */
import type { Bildtext, Drehbuch, Einstellung, Kamerapunkt, Sprache } from './drehbuch.ts';
import { TON_THEMEN, dauerThema } from './drehbuch-fragen.ts';
import { type Lage, adresse, kapitelbild, nah, titel } from './drehbuch-mond.ts';
import { ACCRA, SOFI_RING } from './drehbuch-sofi.ts';
import { selbst } from './drehbuch-themen.ts';

type Text = Record<Sprache, string>;
const SEK = 1 / 86400;

/** 25.01.2027, 00:00 UTC: Tag der Uranus- und Neptunbilder. */
export const JD_RIESEN = 2461430.5;
/** 10.02.2027, 05:27 TDB: Sonnennähe des Kometen Encke (JPL Horizons). */
export const JD_ENCKE_PERIHEL = 2461446.727;

/* ---------- Kapitel „Encke“ ---------- */

export function encke(lage: Lage, sprache: Sprache): Einstellung[] {
  const v = (id: string, ohne: number, kopf: Text, text: Text, aussprache?: Text): Einstellung =>
    kapitelbild(lage, sprache, id, ohne, kopf, text, aussprache);
  return [
    v('encke-frage', 5, { de: 'Ein Komet\nkommt zurück', en: 'A comet\nreturns' }, {
      de: 'Ein Komet kommt zurück, und zwar alle drei Jahre: Encke.',
      en: 'A comet returns, and it does so every three years: Encke.',
    }, {
      de: 'Ein Komet kommt zurück, und zwar alle drei Jahre: Encke.',
      en: 'A comet returns, and it does so every three years: Ennkey.',
    }),
    v('encke-bahn', 9, { de: 'Eine lange Ellipse', en: 'A long ellipse' }, {
      de: 'Seine Bahn ist eine lange Ellipse: von jenseits des Mars bis innerhalb der Merkurbahn. Kein anderer heller Komet ist so schnell wieder da.',
      en: 'Its orbit is a long ellipse: from beyond Mars to inside the orbit of Mercury. No other bright comet comes back so quickly.',
    }),
    v('encke-schweif', 8, { de: 'Weg von der Sonne', en: 'Away from the Sun' }, {
      de: 'Je näher er der Sonne kommt, desto mehr Eis verdampft. Der Schweif zeigt dabei immer von der Sonne weg.',
      en: 'The closer it gets to the Sun, the more ice turns to gas. Its tail always points away from the Sun.',
    }),
    v('encke-jetzt', 10, { de: 'Jetzt abends:\ntief im Westen', en: 'Evenings now:\nlow in the west' }, {
      de: 'Am 10. Februar ist er der Sonne am nächsten. Bis Ende Januar steht er abends tief im Westen, zu sehen nur mit Fernglas oder Fernrohr.',
      en: 'On 10 February, it is closest to the Sun. Until late January, it is low in the west after dark, visible only with binoculars or a telescope.',
    }, {
      de: 'Am zehnten Februar ist er der Sonne am nächsten. Bis Ende Januar steht er abends tief im Westen, zu sehen nur mit Fernglas oder Fernrohr.',
      en: 'On the tenth of February it is closest to the Sun. Until late January, it is low in the west after dark, visible only with binoculars or a telescope.',
    }),
  ];
}

/* ---------- Kapitel „Uranusnacht“ ---------- */

export function uranusnacht(lage: Lage, sprache: Sprache): Einstellung[] {
  const v = (id: string, ohne: number, kopf: Text, text: Text, aussprache?: Text): Einstellung =>
    kapitelbild(lage, sprache, id, ohne, kopf, text, aussprache);
  const frage = dauerThema('nacht-frage', 4, sprache);
  return [
    {
      id: 'nacht-frage', dauer: frage,
      ...nah(lage, frage, { ziel: 'uranus', jd: JD_RIESEN, radien: { hoch: 9, quer: 5.6 }, az: 72, dreh: 10, el: 4, sichtbar: ['sun', 'uranus'] }),
      einblendung: 'nachtfrage',
      sprechtext: { de: 'Auf dem Uranus dauert eine Nacht bis zu 42 Jahre.', en: 'On Uranus, a night can last up to 42 years.' },
      aussprache: {
        de: 'Auf dem Uranus dauert eine Nacht bis zu zweiundvierzig Jahre.', en: 'On Uranus, a night can last up to forty-two years.',
      },
      bildtexte: [titel(lage, frage, { de: '42 Jahre Nacht', en: 'A 42-year night' }, 1.75, 0.15)],
    },
    v('nacht-achse', 9, { de: 'Er liegt auf der Seite', en: 'It lies on its side' }, {
      de: 'Denn der Planet liegt auf der Seite. Seine Achse ist um 98 Grad gekippt, er rollt fast auf seiner Bahn.',
      en: 'Because the planet lies on its side. Its axis is tilted by 98 degrees, so it almost rolls along its orbit.',
    }, {
      de: 'Denn der Planet liegt auf der Seite. Seine Achse ist um achtundneunzig Grad gekippt, er rollt fast auf seiner Bahn.',
      en: 'Because the planet lies on its side. Its axis is tilted by ninety-eight degrees, so it almost rolls along its orbit.',
    }),
    v('nacht-pol', 9, { de: '84 Jahre je Umlauf', en: '84 years per orbit' }, {
      de: 'Ein Umlauf um die Sonne dauert 84 Jahre. Die eine Hälfte davon hat ein Pol Sonne, die andere Hälfte Nacht.',
      en: 'One lap around the Sun takes 84 years. For half of it, a pole has sunlight; for the other half, it is night.',
    }, {
      de: 'Ein Umlauf um die Sonne dauert vierundachtzig Jahre. Die eine Hälfte davon hat ein Pol Sonne, die andere Hälfte Nacht.',
      en: 'One lap around the Sun takes eighty-four years. For half of it, a pole has sunlight; for the other half, it is night.',
    }),
    v('nacht-jetzt', 8.5, { de: 'Und jetzt?', en: 'And now?' }, {
      de: 'Gerade scheint die Sonne auf den Nordpol, noch bis 2050. Am Südpol ist es seit 2007 dunkel.',
      en: 'Right now, the Sun shines on the north pole, until 2050. The south pole has been dark since 2007.',
    }, {
      de: 'Gerade scheint die Sonne auf den Nordpol, noch bis zweitausendfünfzig; am Südpol ist es seit zweitausendsieben dunkel.',
      en: 'Right now, the Sun shines on the north pole, until twenty fifty; the south pole has been dark since two thousand and seven.',
    }),
  ];
}

/* ---------- Kapitel „Galilei und Neptun“ ---------- */

export function neptun1613(lage: Lage, sprache: Sprache): Einstellung[] {
  const v = (id: string, ohne: number, kopf: Text, text: Text, aussprache?: Text): Einstellung =>
    kapitelbild(lage, sprache, id, ohne, kopf, text, aussprache);
  return [
    v('gal-frage', 6.5, { de: 'Galilei sah\nden Neptun', en: 'Galileo saw\nNeptune' }, {
      de: 'Galileo Galilei hat den Neptun gesehen, 233 Jahre vor seiner Entdeckung. Er hat es nur nicht bemerkt.',
      en: 'Galileo saw Neptune 233 years before it was discovered. He just did not realise it.',
    }, {
      de: 'Galileo Galilei hat den Neptun gesehen, zweihundertdreiunddreißig Jahre vor seiner Entdeckung. Er hat es nur nicht bemerkt.',
      en: 'Galileo saw Neptune two hundred and thirty-three years before it was discovered. He just did not realise it.',
    }),
    v('gal-nacht', 8.5, { de: '27./28. Januar 1613', en: '27 January 1613' }, {
      de: 'In der Nacht zum 28. Januar 1613 beobachtet er den Jupiter und seine Monde. Daneben sieht er zwei Sterne.',
      en: 'On the night of 27 January 1613, he watches Jupiter and its moons. Nearby, he sees two stars.',
    }, {
      de: 'In der Nacht zum achtundzwanzigsten Januar sechzehnhundertdreizehn beobachtet er den Jupiter und seine Monde. Daneben sieht er zwei Sterne.',
      en: 'On the night of the twenty-seventh of January sixteen thirteen, he watches Jupiter and its moons. Nearby, he sees two stars.',
    }),
    v('gal-bewegt', 8, { de: 'Am nächsten Abend', en: 'The next evening' }, {
      de: 'Am nächsten Abend notiert er: Gestern standen die beiden weiter auseinander. Dabei bleibt es.',
      en: 'The next evening, he notes: last night they were farther apart. And that is where he leaves it.',
    }),
    v('gal-entdeckt', 12, { de: 'Es war der Neptun', en: 'It was Neptune' }, {
      de: 'Einer davon war der Neptun. Gefunden hat man ihn erst 1846, mit Papier und Bleistift: Seine Schwerkraft hatte den Uranus aus der Bahn gezogen.',
      en: 'One of them was Neptune. It was only found in 1846, with pencil and paper: its gravity had been tugging at Uranus.',
    }, {
      de: 'Einer davon war der Neptun. Gefunden hat man ihn erst achtzehnhundertsechsundvierzig, mit Papier und Bleistift: Seine Schwerkraft hatte den Uranus aus der Bahn gezogen.',
      en: 'One of them was Neptune. It was only found in eighteen forty-six, with pencil and paper: its gravity had been tugging at Uranus.',
    }),
  ];
}

export function triton(lage: Lage, sprache: Sprache): Einstellung[] {
  const v = (id: string, ohne: number, kopf: Text, text: Text): Einstellung =>
    kapitelbild(lage, sprache, id, ohne, kopf, text);
  const herum = v('triton-frage', 5.5, { de: 'Falsch herum', en: 'The wrong way' }, {
    de: 'Dieser Mond läuft falsch herum: Triton, der größte Mond des Neptun.',
    en: 'This moon orbits the wrong way: Triton, the biggest moon of Neptune.',
  });
  return [
    { ...herum, aussprache: { en: 'This moon orbits the wrong way: Try-ton, the biggest moon of Neptune.' } },
    v('triton-richtung', 7.5, { de: 'Gegen die Drehung', en: 'Against the spin' }, {
      de: 'Alle anderen großen Monde kreisen so herum, wie sich ihr Planet dreht. Nur Triton läuft dagegen an.',
      en: 'All other big moons circle the way their planet spins. Only Triton goes against it.',
    }),
    v('triton-herkunft', 8.5, { de: 'Eingefangen', en: 'Captured' }, {
      de: 'So kann er nicht beim Neptun entstanden sein. Vermutlich war er ein Zwergplanet wie Pluto, den der Neptun eingefangen hat.',
      en: 'So it cannot have formed around Neptune. It was probably a dwarf planet like Pluto, captured by Neptune.',
    }),
    v('triton-ende', 8, { de: 'Er kommt näher', en: 'Spiralling in' }, {
      de: 'Und er kommt langsam näher. In vielen Milliarden Jahren könnte ihn die Schwerkraft zu prächtigen Ringen zerreißen.',
      en: 'And it is slowly spiralling in. Billions of years from now, gravity may tear it into magnificent rings.',
    }),
  ];
}

export function plutoneptun(lage: Lage, sprache: Sprache): Einstellung[] {
  const v = (id: string, ohne: number, kopf: Text, text: Text, aussprache?: Text): Einstellung =>
    kapitelbild(lage, sprache, id, ohne, kopf, text, aussprache);
  return [
    v('stoss-frage', 3.5, { de: 'Ein Zusammenstoß?', en: 'A collision?' }, {
      de: 'Können Neptun und Pluto zusammenstoßen?',
      en: 'Could Neptune and Pluto collide?',
    }),
    v('stoss-bahnen', 8, { de: 'Gekreuzte Bahnen', en: 'Crossing orbits' }, {
      de: 'Von oben gesehen kreuzen sich ihre Bahnen. Von 1979 bis 1999 war Pluto der Sonne sogar näher als Neptun.',
      en: 'Seen from above, their orbits cross. From 1979 to 1999, Pluto was even closer to the Sun than Neptune.',
    }, {
      de: 'Von oben gesehen kreuzen sich ihre Bahnen. Von neunzehnhundertneunundsiebzig bis neunzehnhundertneunundneunzig war Pluto der Sonne sogar näher als Neptun.',
      en: 'Seen from above, their orbits cross. From nineteen seventy-nine to nineteen ninety-nine, Pluto was even closer to the Sun than Neptune.',
    }),
    v('stoss-seite', 8, { de: 'Von der Seite', en: 'From the side' }, {
      de: 'Von der Seite sieht man: Plutos Bahn ist gekippt. Dort, wo sie sich zu kreuzen scheinen, liegt sie weit über der des Neptun.',
      en: 'From the side, you can see that Pluto’s orbit is tilted. Where they seem to cross, it runs far above Neptune’s.',
    }),
    v('stoss-takt', 9.5, { de: 'Im Takt', en: 'In step' }, {
      de: 'Und sie laufen im Takt: Während Pluto zweimal um die Sonne läuft, schafft Neptun genau drei Runden. So kommen sie sich nie nahe.',
      en: 'And they move in step: while Pluto goes around the Sun twice, Neptune completes exactly three laps. So they never get close.',
    }),
  ];
}

/* ---------- Anfang und Schluss der Riesen-Woche ---------- */

function voyager(lage: Lage, sprache: Sprache): Einstellung {
  return kapitelbild(lage, sprache, 'riesen-voyager', 7, { de: '24. Januar 1986', en: '24 January 1986' }, {
    de: 'Heute vor 41 Jahren flog zum ersten und bis heute einzigen Mal eine Sonde am Uranus vorbei: Voyager 2.',
    en: 'Forty-one years ago today, a spacecraft flew past Uranus for the first and only time: Voyager 2.',
  }, {
    de: 'Heute vor einundvierzig Jahren flog zum ersten und bis heute einzigen Mal eine Sonde am Uranus vorbei: Voyager zwei.',
    en: 'Forty-one years ago today, a spacecraft flew past Uranus for the first and only time: Voyager two.',
  });
}

function riesenNeptun(lage: Lage, sprache: Sprache): Einstellung {
  return kapitelbild(lage, sprache, 'riesen-neptun', 5.5, { de: '25. August 1989', en: '25 August 1989' }, {
    de: 'Dreieinhalb Jahre später erreichte sie auch den Neptun. Seitdem war niemand mehr dort.',
    en: 'Three and a half years later, it reached Neptune as well. Nobody has been back since.',
  });
}

function weit(lage: Lage, sprache: Sprache): Einstellung {
  return kapitelbild(lage, sprache, 'riesen-weit', 9, { de: 'Zwei Riesen', en: 'Two giants' }, {
    de: 'Dabei sind es Riesen: Jeder von beiden ist viermal so breit wie die Erde. Aber sie sind 19- und 30-mal so weit von der Sonne entfernt wie wir.',
    en: 'Yet they are giants: each is four times as wide as the Earth. But they are 19 and 30 times as far from the Sun as we are.',
  }, {
    de: 'Dabei sind es Riesen: Jeder von beiden ist viermal so breit wie die Erde. Aber sie sind neunzehn- und dreißigmal so weit von der Sonne entfernt wie wir.',
    en: 'Yet they are giants: each is four times as wide as the Earth. But they are nineteen and thirty times as far from the Sun as we are.',
  });
}

/** Ruhiges Bild der App: die Kamera nähert sich dem Neptun. */
function riesenSchluss(lage: Lage, sprache: Sprache): Einstellung {
  const dauer = dauerThema('riesen-schluss', 7, sprache);
  const radien = lage === 'hoch' ? [16, 7] : [11, 5];
  const punkt = (t: number, i: 0 | 1): Kamerapunkt =>
    ({ t, ziel: 'neptune', radien: radien[i]!, azGrad: 52 - 18 * i, elGrad: 8, bezug: 'sonne' });
  return {
    ...nah(lage, dauer, { ziel: 'neptune', jd: JD_RIESEN, radien: { hoch: 16, quer: 11 }, az: 52, dreh: -18, sichtbar: ['sun', 'neptune', 'triton'] }),
    id: 'riesen-schluss', dauer, punkte: [punkt(0, 0), punkt(dauer, 1)],
    sprechtext: {
      de: 'Wann wieder jemand hinfliegt, ist offen. Auf orrery3d.de sind Sie in ein paar Sekunden dort.',
      en: 'When anyone will go back is an open question. At orrery3d.de, you can be there in seconds.',
    },
    aussprache: {
      de: 'Wann wieder jemand hinfliegt, ist offen. Auf Orrerie drei Deh, Punkt, Deh, Eh, sind Sie in ein paar Sekunden dort.',
      en: 'When anyone will go back is an open question. At Orrery three D dot D E, you can be there in seconds.',
    },
    bildtexte: [titel(lage, dauer, { de: 'Wann wieder?', en: 'When again?' }, 1.6, 0.13), adresse(lage, dauer)],
  };
}

/* ---------- Teaser der Riesen-Woche ---------- */

function kurz(lage: Lage, sprache: Sprache): Einstellung {
  return kapitelbild(lage, sprache, 'riesen-kurz', 6.5, { de: 'Was sie sah', en: 'What it saw' }, {
    de: 'Was sie sah: einen Planeten, der auf der Seite liegt, mit Ringen und einer Schar von Monden.',
    en: 'What it saw: a planet lying on its side, with rings and a crowd of moons.',
  });
}

function mehr(lage: Lage, sprache: Sprache): Einstellung {
  return kapitelbild(lage, sprache, 'riesen-mehr', 4.5, { de: 'Das ganze Video', en: 'The full video' }, {
    de: 'Mehr über die beiden vergessenen Riesen zeigt das ganze Video.',
    en: 'The full video has more about the two forgotten giants.',
  });
}

/* ---------- Februar-Vorschau ---------- */

function februarStart(lage: Lage, sprache: Sprache): Einstellung {
  return kapitelbild(lage, sprache, 'feb-start', 7, { de: 'Der Himmel\nim Februar 2027', en: 'The sky in\nFebruary 2027' }, {
    de: 'Feuerring, Jupiter, Mars und ein scheuer Planet: Das bringt der Himmel im Februar 2027.',
    en: 'A ring of fire, Jupiter, Mars and a shy planet: this is the sky in February 2027.',
  }, {
    de: 'Feuerring, Jupiter, Mars und ein scheuer Planet: Das bringt der Himmel im Februar zweitausendsiebenundzwanzig.',
    en: 'A ring of fire, Jupiter, Mars and a shy planet: this is the sky in February twenty twenty-seven.',
  });
}

/** Der Ring aus der Bodenansicht (Accra); die längste Dauer gehört zum Südatlantik, nicht zu Accra. */
function februarRing(lage: Lage, sprache: Sprache): Einstellung {
  const vorlage = SOFI_RING.einstellungen.find((e) => e.id === 'accra')!;
  const dauer = dauerThema('feb-ring', 7.5, sprache);
  const zeile = (y: number, de: string, en: string): Bildtext => ({ von: 0, bis: dauer, ort: 'unten', y, groesse: 1.05, text: { de, en } });
  // Ohne die Uhr der Vorlage: Unten stehen die Hinweise.
  const boden = { ...vorlage.boden!, uhr: undefined };
  return {
    ...vorlage, id: 'feb-ring', dauer, jdStart: ACCRA.c2 - 100 * SEK,
    boden: {
      ...boden,
      zeit: [{ t: 0, jd: ACCRA.c2 - 100 * SEK }, { t: dauer, jd: ACCRA.max }],
      blick: [{ t: 0, fovGrad: 2.8, sonneY: 0.1, filter: 1 }, { t: dauer, fovGrad: 2.4, sonneY: 0.1, filter: 1 }],
    },
    sprechtext: {
      de: 'Am 6. Februar wird die Sonne zum Feuerring, fast acht Minuten lang, über Südamerika und Westafrika.',
      en: 'On 6 February, the Sun becomes a ring of fire, for almost eight minutes, over South America and West Africa.',
    },
    aussprache: {
      de: 'Am sechsten Februar wird die Sonne zum Feuerring, fast acht Minuten lang, über Südamerika und Westafrika.',
      en: 'On the sixth of February, the Sun becomes a ring of fire, for almost eight minutes, over South America and West Africa.',
    },
    bildtexte: [
      titel(lage, dauer, { de: '6. Februar: Feuerring', en: '6 February: ring of fire' }, 1.6, 0.13),
      zeile(0.655, 'Blick aus Accra, Ghana', 'Seen from Accra, Ghana'),
      zeile(0.72, 'Ring in Südamerika und Westafrika', 'A ring in South America and West Africa'),
      zeile(0.785, 'längste Dauer 7:51 min (Südatlantik)', 'longest 7:51 min (South Atlantic)'),
      zeile(0.85, 'Nur mit Sonnenfinsternisbrille', 'Eclipse glasses only'),
    ],
  };
}

/** Ruhiges Bild der App zum Schluss: die Erde mit der Kamera in langsamer Fahrt. */
function februarSchluss(lage: Lage, sprache: Sprache): Einstellung {
  const dauer = dauerThema('feb-schluss', 4.5, sprache);
  return {
    ...nah(lage, dauer, { ziel: 'earth', jd: ACCRA.max, radien: { hoch: 9, quer: 5.5 }, az: 40, dreh: -14, sichtbar: ['sun', 'earth', 'moon'] }),
    id: 'feb-schluss', dauer,
    sprechtext: { de: 'Alles vorab ansehen können Sie auf orrery3d.de.', en: 'You can preview it all at orrery3d.de.' },
    aussprache: {
      de: 'Alles vorab ansehen können Sie auf Orrerie drei Deh, Punkt, Deh, Eh.',
      en: 'You can preview it all at Orrery three D dot D E.',
    },
    bildtexte: [titel(lage, dauer, { de: 'Vorab ansehen', en: 'Preview it' }, 1.6, 0.13), adresse(lage, dauer)],
  };
}

function februar(lage: Lage, sprache: Sprache): Einstellung[] {
  const v = (id: string, ohne: number, kopf: Text, text: Text, aussprache?: Text): Einstellung =>
    kapitelbild(lage, sprache, id, ohne, kopf, text, aussprache);
  const zeigt = (e: Einstellung, de: string, en: string): Einstellung => ({ ...e, kapitel: { de, en } });
  // YouTube verlangt je Kapitel mindestens 10 s, darum sind die kurzen Abschnitte zusammengefasst.
  return [
    zeigt(februarStart(lage, sprache), 'Überblick und Merkur', 'Overview and Mercury'),
    v('feb-merkur', 10, { de: '3. Februar: Merkur', en: '3 February: Mercury' }, {
      de: 'Anfang Februar zeigt sich der Merkur. Um den 3. Februar steht er kurz nach Sonnenuntergang tief im Südwesten. Eine Stunde später ist er weg.',
      en: 'Mercury shows itself in early February. Around the 3rd, look low in the southwest shortly after sunset. An hour later, it is gone.',
    }, {
      de: 'Anfang Februar zeigt sich der Merkur. Um den dritten Februar steht er kurz nach Sonnenuntergang tief im Südwesten. Eine Stunde später ist er weg.',
      en: 'Mercury shows itself in early February. Around the third, look low in the southwest shortly after sunset. An hour later, it is gone.',
    }),
    zeigt(februarRing(lage, sprache), 'Feuerring, Jupiter und Mars', 'Ring of fire, Jupiter and Mars'),
    v('feb-jupiter', 7.5, { de: '11. Februar: Jupiter', en: '11 February: Jupiter' }, {
      de: 'Am 11. Februar steht der Jupiter in Opposition: die ganze Nacht am Himmel, heller als jeder Stern.',
      en: 'Around 11 February, Jupiter is at opposition: up all night and brighter than any star.',
    }, {
      de: 'Am elften Februar steht der Jupiter in Opposition: die ganze Nacht am Himmel, heller als jeder Stern.',
      en: 'Around the eleventh of February; Jupiter is at opposition, up all night and brighter than any star.',
    }),
    v('feb-mars', 7.5, { de: '19. Februar: Mars', en: '19 February: Mars' }, {
      de: 'Acht Tage später folgt der Mars. Beide stehen dann im Löwen, eine Faustbreite auseinander.',
      en: 'Eight days later, it is Mars’s turn. The two are a fist’s width apart, in the constellation Leo.',
    }),
    zeigt(v('feb-mond', 10, { de: '20./21. Februar: Mond', en: '20 February: Moon' }, {
      de: 'Und in der Nacht zum 21. Februar taucht der Vollmond in den Halbschatten der Erde. Gegen Mitternacht ist sein oberer Rand leicht verdunkelt.',
      en: 'And on the evening of 20 February, the full Moon dips into the Earth’s outer shadow. Low in the east after sunset, one edge is slightly darker.',
    }, {
      de: 'Und in der Nacht zum einundzwanzigsten Februar taucht der Vollmond in den Halbschatten der Erde. Gegen Mitternacht ist sein oberer Rand leicht verdunkelt.',
      en: 'And on the evening of the twentieth of February, the full Moon dips into the Earth’s outer shadow. Low in the east after sunset, one edge is slightly darker.',
    }), 'Halbschatten am Mond', 'Shadow on the Moon'),
    februarSchluss(lage, sprache),
  ];
}

function februarMehr(lage: Lage, sprache: Sprache): Einstellung {
  return kapitelbild(lage, sprache, 'feb-mehr', 4, { de: 'Das ganze Video', en: 'The full video' }, {
    de: 'Wann und wo Sie hinschauen müssen, zeigt das ganze Video.',
    en: 'The full video shows when and where to look.',
  });
}

/* ---------- Bücher ---------- */

const buch = (id: string, lage: Lage, einstellungen: Einstellung[]): Drehbuch => ({
  id, breite: lage === 'hoch' ? 540 : 960, hoehe: lage === 'hoch' ? 960 : 540, fps: 30, ton: TON_THEMEN, einstellungen,
});

/** Short: das Kapitel und der gemeinsame Schluss „Sehen Sie selbst“. */
const short = (sprache: Sprache, id: string, kapitel: Einstellung[], ziel: string, jd: number, az = 40): Drehbuch =>
  buch(id, 'hoch', [...kapitel, selbst(sprache, ziel, jd, {}, az)]);

/** Schlussbild von unten: Den Norden Tritons hat Voyager nicht aufgenommen, er bliebe schwarz. */
const vonUnten = (b: Drehbuch): Drehbuch => ({
  ...b,
  einstellungen: b.einstellungen.map((e) => (e.id === 'selbst' ? { ...e, punkte: e.punkte!.map((p) => ({ ...p, elGrad: -55 })) } : e)),
});

const kapitel = (einstellungen: Einstellung[], de: string, en: string): Einstellung[] =>
  einstellungen.map((e, i) => (i === 0 ? { ...e, kapitel: { de, en } } : e));

/** Die Bücher der Riesen-Woche und der Februar-Vorschau in einer Sprache (Dauern wie bei `themenShorts`). */
export const riesenBuecher = (sprache: Sprache): Record<string, Drehbuch> => ({
  'thema-riesen-lang': buch('thema-riesen-lang', 'quer', [
    ...kapitel([voyager('quer', sprache), riesenNeptun('quer', sprache), weit('quer', sprache)], 'Nur einmal besucht', 'Visited only once'),
    ...kapitel(uranusnacht('quer', sprache), '42 Jahre Nacht auf dem Uranus', 'A 42-year night on Uranus'),
    ...kapitel(neptun1613('quer', sprache), 'Galilei sah Neptun', 'Galileo saw Neptune'),
    ...kapitel(triton('quer', sprache), 'Ein Mond läuft falsch herum', 'A moon orbits the wrong way'),
    ...kapitel(plutoneptun('quer', sprache), 'Neptun und Pluto', 'Neptune and Pluto'),
    riesenSchluss('quer', sprache),
  ]),
  'thema-riesen-teaser': buch('thema-riesen-teaser', 'hoch', [voyager('hoch', sprache), kurz('hoch', sprache), mehr('hoch', sprache)]),
  'thema-encke': short(sprache, 'thema-encke', encke('hoch', sprache), 'mercury', JD_ENCKE_PERIHEL),
  'thema-uranusnacht': short(sprache, 'thema-uranusnacht', uranusnacht('hoch', sprache), 'uranus', JD_RIESEN),
  'thema-neptun1613': short(sprache, 'thema-neptun1613', neptun1613('hoch', sprache), 'neptune', JD_RIESEN),
  'thema-triton': vonUnten(short(sprache, 'thema-triton', triton('hoch', sprache), 'triton', JD_RIESEN)),
  'thema-plutoneptun': short(sprache, 'thema-plutoneptun', plutoneptun('hoch', sprache), 'pluto', JD_RIESEN),
  'thema-februar-lang': buch('thema-februar-lang', 'quer', februar('quer', sprache)),
  'thema-februar-teaser': buch('thema-februar-teaser', 'hoch', [februarStart('hoch', sprache), februarMehr('hoch', sprache)]),
});
