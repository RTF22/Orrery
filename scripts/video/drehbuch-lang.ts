/**
 * Drehbuch der Langfassung (Reise von innen nach außen) und das Schlussbild B
 * einzeln. Reine Daten, keine Importe aus src/: Werte, die man
 * aus src/ berechnen müsste, stehen als Literale und werden in
 * drehbuecher.test.ts abgesichert.
 */
import type { Bildtext, Drehbuch, Einstellung } from './drehbuch.ts';

/**
 * Julianisches Datum der Standbilder und Stationen: 09.01.2027, 10:05 UTC. Knapp zwei Tage
 * nach Neumond: Von hinter dem Mond aus sind Mond und Erde fast voll beleuchtet.
 * Saturnaufnahme: 24.05.2017, 12:00 UTC.
 */
const JD_VEROEFFENTLICHUNG = 2461414.92;
/** Sonnenaufgang im Auftakt: 08.01.2027, 22:30 UTC; auf der Nachtseite liegen dann Europas und Afrikas Lichter. */
const JD_NACHT = 2461414.4375;
/** Phobos kommt gerade aus der Nachtseite des Mars; der Umlauf dauert 0,319 Tage. */
const JD_PHOBOS = 2461415.19;
const JD_SATURN_2017 = 2457898.0;
/** 2,4 × dargestellter Neptunabstand im Maßstab „Schaubild“ (km), JD 2461414,92. */
const SYSTEM_ABSTAND_KM = 2756300357.5;

/** Ruhige Anzeige: keine Beschriftungen, Markierungen, Spuren, Ekliptik, Bahnen, Gürtel (Fülllicht bleibt App-Standard). */
const RUHIG = { labels: false, markers: false, spuren: false, ekliptik: false, orbits: false, belts: false } as const;

const MAI_2017: Bildtext = {
  von: 0.3, bis: 2.7, ort: 'unten',
  text: { de: '2017-05-24', en: '2017-05-24' },
};

function auftakt(dauer: number, uebergang: 'schnitt' | 'blende'): Einstellung[] {
  const u = { uebergang } as const;
  return [
    {
      id: 'auftakt-1', dauer, art: 'kamera', jdStart: JD_NACHT, tageJeSekunde: 0, preset: 'schaubild',
      anzeige: { ...RUHIG },
      punkte: [
        { t: 0, ziel: 'earth', radien: 2.6, azGrad: 160, elGrad: 6, bezug: 'sonne' },
        { t: dauer, ziel: 'earth', radien: 2.6, azGrad: 154, elGrad: 6, bezug: 'sonne' },
      ],
      ...u, sprechtext: { de: '', en: '' }, quellen: [],
    },
    {
      id: 'auftakt-2', dauer, art: 'kamera', jdStart: JD_VEROEFFENTLICHUNG, tageJeSekunde: 30, preset: 'schaubild',
      anzeige: { ...RUHIG, orbits: true },
      punkte: [
        { t: 0, ziel: 'sun', distanzKm: SYSTEM_ABSTAND_KM, azGrad: 200, elGrad: 45, bezug: 'sonne' },
        { t: dauer, ziel: 'sun', distanzKm: SYSTEM_ABSTAND_KM, azGrad: 218, elGrad: 45, bezug: 'sonne' },
      ],
      ...u, sprechtext: { de: '', en: '' }, quellen: [],
    },
    {
      id: 'auftakt-3', dauer, art: 'kamera', jdStart: JD_SATURN_2017, tageJeSekunde: 1, preset: 'schaubild',
      anzeige: { ...RUHIG },
      punkte: [
        { t: 0, ziel: 'saturn', radien: 6, azGrad: -35, elGrad: 18, bezug: 'sonne' },
        { t: dauer, ziel: 'saturn', radien: 6, azGrad: -15, elGrad: 18, bezug: 'sonne' },
      ],
      bildtexte: [{ ...MAI_2017, bis: Math.min(2.7, dauer - 0.3) }],
      ...u, sprechtext: { de: '', en: '' }, quellen: [],
    },
  ];
}

/** Eine Station auf Basis einer Kino-Szene (fester Seed, Start bei 0 s). */
function szenenStation(
  name: string, szene: string, rate: number, quellen: string[],
  sprechtext: { de: string; en: string }, extra: Partial<Einstellung> = {},
): Einstellung {
  return {
    id: `station-${name}`, dauer: 15, art: 'szene', jdStart: JD_VEROEFFENTLICHUNG, tageJeSekunde: rate, preset: 'schaubild',
    anzeige: { ...RUHIG }, szene: { id: szene, seed: 1, startSek: 0 },
    uebergang: 'blende', sprechtext, quellen: quellen.map((q) => `gymnasium/${q}.md`), ...extra,
  };
}

/** Eine Station als freie Kamera um ein Ziel (zwei Stützpunkte, Azimut je nach Bezug ab der Sonnenrichtung oder ekliptikal). */
function kameraStation(
  name: string, ziel: string, radien: number, az: [number, number], el: number | [number, number], rate: number,
  quellen: string[], sprechtext: { de: string; en: string }, extra: Partial<Einstellung> = {},
  bezug: 'sonne' | 'absolut' = 'sonne',
): Einstellung {
  const [el0, el1] = typeof el === 'number' ? [el, el] : el;
  const dauer = extra.dauer ?? 15;
  return {
    id: `station-${name}`, dauer, art: 'kamera', jdStart: JD_VEROEFFENTLICHUNG, tageJeSekunde: rate, preset: 'schaubild',
    anzeige: { ...RUHIG },
    punkte: [
      { t: 0, ziel, radien, azGrad: az[0], elGrad: el0, bezug },
      { t: dauer, ziel, radien, azGrad: az[1], elGrad: el1, bezug },
    ],
    uebergang: 'blende', sprechtext, quellen: quellen.map((q) => `gymnasium/${q}.md`), ...extra,
  };
}

/**
 * Schlussbild: Saturn 2017 wie im Auftakt, Versatz wandert über 10,5 s um 10°,
 * mit Oberfläche (Monitor und Handy zeigen dieselbe Szene live).
 */
function schlussEinstellung(variante: 'A' | 'B'): Einstellung {
  return {
    id: 'schluss', dauer: 10.5, art: 'schluss', jdStart: JD_SATURN_2017, tageJeSekunde: 1, preset: 'schaubild',
    anzeige: { ...RUHIG },
    oberflaeche: true,
    punkte: [
      { t: 0, ziel: 'saturn', radien: 6, azGrad: -35, elGrad: 18, bezug: 'sonne' },
      { t: 10.5, ziel: 'saturn', radien: 6, azGrad: -25, elGrad: 18, bezug: 'sonne' },
    ],
    schluss: { variante },
    uebergang: 'blende',
    sprechtext: {
      de: 'orrery3d.de. Im Browser und am Handy, kostenlos und ohne Installation.',
      en: 'orrery3d.de. In the browser and on your phone, free and with nothing to install.',
    },
    aussprache: {
      de: 'Orrery drei D Punkt D E. Im Browser und am Handy, kostenlos und ohne Installation.',
      en: 'Orrery three D dot D E. In the browser and on your phone, free and with nothing to install.',
    },
    quellen: [],
  };
}

/** Text für die Stimme der Stationen (Zahlen und Einheiten ausgeschrieben), nach Einstellungskennung. */
const AUSSPRACHE: Record<string, NonNullable<Einstellung['aussprache']>> = {
  'station-merkur': {
    de: 'Merkur, der schnellste Planet, rast mit durchschnittlich siebenundvierzig Kilometern pro Sekunde um die Sonne. Seine Bahn ist die exzentrischste aller Planeten; im sonnennächsten Punkt ist er sechsundvierzig Millionen Kilometer entfernt.',
    en: 'Mercury, the fastest planet, averages forty-seven kilometres per second. Its orbit is the most eccentric of all; at its closest it is forty-six million kilometres from the Sun.',
  },
  'station-venus': {
    de: 'Am Boden der Venus herrschen über neunzig Bar und rund vierhundertfünfundsechzig Grad Celsius. Eine Drehung um sich selbst dauert zweihundertdreiundvierzig Tage, länger als ihr Jahr von zweihundertfünfundzwanzig Tagen.',
    en: 'Venus’s ground pressure is over ninety bar, its temperature about four hundred and sixty-five degrees Celsius. One turn takes two hundred and forty-three days, longer than its year of two hundred and twenty-five days.',
  },
  'station-erde-mond': {
    de: 'Der Mond umläuft die Erde in siebenundzwanzig Komma drei Tagen und zeigt ihr dabei stets dieselbe Seite. Sein Abstand schwankt zwischen rund dreihundertdreiundsechzigtausend Kilometern und vierhundertfünftausend Kilometern.',
    en: 'The Moon circles Earth in twenty-seven point three days and always shows it the same side. Its distance varies between about three hundred and sixty-three thousand kilometres and four hundred and five thousand kilometres.',
  },
  'station-mars': {
    de: 'Phobos kreist rund sechstausend Kilometer über der Marsoberfläche, näher an seinem Planeten als jeder andere bekannte Mond. Dort erscheint der Mars achtzigmal so breit wie unser Vollmond.',
    en: 'Phobos orbits about six thousand kilometres above Mars, nearer its planet than any other known moon. There Mars looks eighty times as wide as our full Moon.',
  },
  'station-jupiter': {
    de: 'Jupiter dreht sich in knapp zehn Stunden einmal um sich selbst, schneller als jeder andere Planet. Seine Schwerkraft beschleunigte zweitausendsieben New Horizons um rund vierzehntausend Kilometer pro Stunde.',
    en: 'Jupiter turns once in just under ten hours, faster than any other planet. Its gravity redirects spacecraft: here in two thousand and seven New Horizons gained about fourteen thousand kilometres per hour.',
  },
  'station-saturn': {
    de: 'Saturns Ringe: Die Teilchen stoßen nur mit Millimetern bis Zentimetern je Sekunde aneinander. Cassini tauchte zweitausendsiebzehn zweiundzwanzigmal durch den zweitausend Kilometer breiten Spalt zwischen Ring und Planet.',
    en: 'Ring particles collide at only millimetres to centimetres per second. In twenty seventeen Cassini dived twenty-two times through the two-thousand-kilometre-wide gap between ring and planet.',
  },
  'station-uranus': {
    de: 'Uranus liegt auf der Seite: Seine Achse ist um achtundneunzig Grad geneigt. Auf seiner vierundachtzigjährigen Bahn zeigt jeder Pol rund zweiundvierzig Jahre lang mehr oder weniger zur Sonne.',
    en: 'Uranus lies on its side, tilted by ninety-eight degrees. In its eighty-four-year orbit each pole faces the Sun, more or less, for about forty-two years.',
  },
  'station-neptun': {
    de: 'Neptun, dreißig Komma eins Astronomische Einheiten von der Sonne entfernt. Ihr Licht braucht gut vier Stunden bis hierher, und es kommt nur etwa ein Neunhundertstel dessen an, was die Erde erreicht.',
    en: 'Neptune, thirty point one astronomical units from the Sun. Its light takes a good four hours to get here, and only about a nine-hundredth of what reaches Earth arrives.',
  },
  'station-pluto': {
    de: 'Am Rand liegt Pluto. Sein Mond Charon ist gut halb so groß, im Verhältnis zu seinem Mutterkörper der größte Mond im Sonnensystem. New Horizons flog zweitausendfünfzehn vorbei.',
    en: 'Charon is a good half Pluto’s size, the largest moon in the Solar System relative to its parent body. New Horizons flew past in twenty fifteen.',
  },
};

/** Kapitel der YouTube-Beschreibung: je Einstellungskennung der Titel in beiden Sprachen (der Leitsatz hat keines). */
const KAPITEL: Record<string, Record<'de' | 'en', string>> = {
  'auftakt-1': { de: 'Auftakt', en: 'Opening' },
  'station-merkur': { de: 'Merkur', en: 'Mercury' },
  'station-venus': { de: 'Venus', en: 'Venus' },
  'station-erde-mond': { de: 'Erde und Mond', en: 'Earth and Moon' },
  'station-mars': { de: 'Mars', en: 'Mars' },
  'station-ceres': { de: 'Asteroidengürtel', en: 'Asteroid belt' },
  'station-jupiter': { de: 'Jupiter', en: 'Jupiter' },
  'station-saturn': { de: 'Saturn', en: 'Saturn' },
  'station-uranus': { de: 'Uranus', en: 'Uranus' },
  'station-neptun': { de: 'Neptun', en: 'Neptune' },
  'station-pluto': { de: 'Pluto', en: 'Pluto' },
  'schluss': { de: 'orrery3d.de', en: 'orrery3d.de' },
};

/** Ergänzt Sprechfassung und Kapitel der Langfassung. */
function mitStimme(e: Einstellung): Einstellung {
  const aussprache = AUSSPRACHE[e.id];
  const kapitel = KAPITEL[e.id];
  return { ...e, ...(aussprache ? { aussprache } : {}), ...(kapitel ? { kapitel } : {}) };
}

const einstellungen: Einstellung[] = [
  ...auftakt(4, 'blende'),
  {
    id: 'leitsatz', dauer: 10, art: 'kamera', jdStart: JD_VEROEFFENTLICHUNG, tageJeSekunde: 0.01, preset: 'schaubild',
    anzeige: { ...RUHIG },
    punkte: [
      { t: 0, ziel: 'earth', radien: 6, azGrad: 40, elGrad: 20, bezug: 'sonne' },
      { t: 10, ziel: 'earth', radien: 6, azGrad: 70, elGrad: 20, bezug: 'sonne' },
    ],
    uebergang: 'blende',
    sprechtext: {
      de: 'Das ist kein Film. Jedes dieser Bilder ist berechnet, und jedes können Sie selbst aufrufen.',
      en: 'This is not a film. Every image is calculated, and you can open each one yourself.',
    },
    quellen: [],
  },
  kameraStation('merkur', 'mercury', 4.5, [50, 80], 8, 2, ['szene-merkurjagd'], {
    de: 'Merkur, der schnellste Planet, rast mit durchschnittlich 47 km/s um die Sonne. Seine Bahn ist die exzentrischste aller Planeten; im sonnennächsten Punkt ist er 46 Millionen km entfernt.',
    en: 'Mercury, the fastest planet, averages 47 km/s. Its orbit is the most eccentric of all; at its closest it is 46 million km from the Sun.',
  }, { dauer: 17.5 }),
  {
    id: 'station-venus', dauer: 18, art: 'kamera', jdStart: JD_VEROEFFENTLICHUNG, tageJeSekunde: 1, preset: 'schaubild',
    anzeige: { ...RUHIG },
    punkte: [
      { t: 0, ziel: 'venus', radien: 3, azGrad: 70, elGrad: 12, bezug: 'sonne' },
      { t: 18, ziel: 'venus', radien: 3, azGrad: 110, elGrad: 12, bezug: 'sonne' },
    ],
    uebergang: 'blende',
    sprechtext: {
      de: 'Am Boden der Venus herrschen über 90 bar und rund 465 °C. Eine Drehung um sich selbst dauert 243 Tage, länger als ihr Jahr von 225 Tagen.',
      en: 'Venus’s ground pressure is over 90 bar, its temperature about 465 °C. One turn takes 243 days, longer than its year of 225 days.',
    },
    quellen: ['gymnasium/objekt-venus.md'],
  },
  // Kamera hinter dem Mond, Blick über ihn zur Erde. Richtung Erde→Mond im Maßstab „Schaubild“ bei
  // JD 2461414,92: Azimut atan2(y, x) = −54,5°, Elevation atan2(z, hypot(x, y)) = −1,3° (absolut, ekliptikal).
  // Dazu ein Versatz von 12,8° in der Elevation, damit die Erde neben dem Mond frei steht: 11,5°, am Ende 13,5°.
  kameraStation('erde-mond', 'moon', 6, [-54.5, -54.5], [11.5, 13.5], 0.01, ['szene-mondtanz'], {
    de: 'Der Mond umläuft die Erde in 27,3 Tagen und zeigt ihr dabei stets dieselbe Seite. Sein Abstand schwankt zwischen rund 363 000 km und 405 000 km.',
    en: 'The Moon circles Earth in 27.3 days and always shows it the same side. Its distance varies between about 363,000 km and 405,000 km.',
  }, { dauer: 18, oberflaeche: { bis: 4 } }, 'absolut'),
  szenenStation('mars', 'phobos-tiefflug', 0.012, ['szene-phobos-tiefflug'], {
    de: 'Phobos kreist rund 6 000 km über der Marsoberfläche, näher an seinem Planeten als jeder andere bekannte Mond. Dort erscheint der Mars achtzigmal so breit wie unser Vollmond.',
    en: 'Phobos orbits about 6,000 km above Mars, nearer its planet than any other known moon. There Mars looks eighty times as wide as our full Moon.',
  }, { jdStart: JD_PHOBOS }),
  kameraStation('ceres', 'ceres', 4.5, [40, 60], 12, 0.02, ['szene-ceres-guertel'], {
    de: 'Zwischen Mars und Jupiter liegt der Asteroidengürtel, kein dichter Schwarm wie im Film. Alle Asteroiden zusammen haben wenige Prozent der Mondmasse, rund ein Drittel davon steckt in Ceres.',
    en: 'Between Mars and Jupiter the belt is no dense swarm; asteroids together have a few percent of the Moon’s mass, a third of that in Ceres.',
  }, { dauer: 15.5, oberflaeche: { bis: 4 } }),
  szenenStation('jupiter', 'jupiter-vorbeiflug', 0.3, ['szene-jupiter-vorbeiflug'], {
    de: 'Jupiter dreht sich in knapp zehn Stunden einmal um sich selbst, schneller als jeder andere Planet. Seine Schwerkraft beschleunigte 2007 New Horizons um rund 14 000 km/h.',
    en: 'Jupiter turns once in just under ten hours, faster than any other planet. Its gravity redirects spacecraft: here in 2007 New Horizons gained about 14,000 km/h.',
  }, { dauer: 18.5 }),
  szenenStation('saturn', 'ringdurchflug', 0.05, ['szene-ringdurchflug'], {
    de: 'Saturns Ringe: Die Teilchen stoßen nur mit Millimetern bis Zentimetern je Sekunde aneinander. Cassini tauchte 2017 zweiundzwanzigmal durch den 2 000 km breiten Spalt zwischen Ring und Planet.',
    en: 'Ring particles collide at only millimetres to centimetres per second. In 2017 Cassini dived 22 times through the 2,000 km wide gap between ring and planet.',
  }, { dauer: 17.5, oberflaeche: { bis: 4 } }),
  szenenStation('uranus', 'uranus-gekippt', 0.3, ['szene-uranus-gekippt'], {
    de: 'Uranus liegt auf der Seite: Seine Achse ist um 98° geneigt. Auf seiner 84-jährigen Bahn zeigt jeder Pol rund 42 Jahre lang mehr oder weniger zur Sonne.',
    en: 'Uranus lies on its side, tilted by 98°. In its 84-year orbit each pole faces the Sun, more or less, for about 42 years.',
  }, { dauer: 15.5 }),
  kameraStation('neptun', 'neptune', 8, [40, 60], 55, 0.5, ['szene-ferne-sonne'], {
    de: 'Neptun, 30,1 AE von der Sonne entfernt. Ihr Licht braucht gut vier Stunden bis hierher, und es kommt nur etwa ein Neunhundertstel dessen an, was die Erde erreicht.',
    en: 'Neptune, 30.1 AU from the Sun. Its light takes a good four hours to get here, and only about a nine-hundredth of what reaches Earth arrives.',
  }),
  kameraStation('pluto', 'pluto', 30, [30, 45], 35, 0.3, ['szene-pluto-charon'], {
    de: 'Am Rand liegt Pluto. Sein Mond Charon ist gut halb so groß, im Verhältnis zu seinem Mutterkörper der größte Mond im Sonnensystem. New Horizons flog 2015 vorbei.',
    en: 'Charon is a good half Pluto’s size, the largest moon in the Solar System relative to its parent body. New Horizons flew past in 2015.',
  }, { dauer: 15.5 }),
  schlussEinstellung('B'),
];

export const LANG: Drehbuch = { id: 'lang', breite: 960, hoehe: 540, fps: 30, einstellungen: einstellungen.map(mitStimme) };

export const SCHLUSS_B: Drehbuch = {
  id: 'schluss-b', breite: 960, hoehe: 540, fps: 30, einstellungen: [schlussEinstellung('B')],
};
