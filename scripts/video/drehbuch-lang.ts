/**
 * Drehbuch der Langfassung (Reise von innen nach außen) und der Auftakt in
 * der Blendenfassung. Reine Daten, keine Importe aus src/: Werte, die man
 * aus src/ berechnen müsste, stehen als Literale und werden in
 * drehbuecher.test.ts abgesichert.
 */
import type { Bildtext, Drehbuch, Einstellung } from './drehbuch.ts';

/** Julianisches Datum des Auftakts (02.08.2027, 10:05 UTC) und der Saturnaufnahme (24.05.2017, 12:00 UTC). */
const JD_AUFTAKT = 2461619.92;
const JD_SATURN_2017 = 2457898.0;
/** 2,4 × dargestellter Neptunabstand im Maßstab „Schaubild“ (km), JD 2461619,92. */
const SYSTEM_ABSTAND_KM = 2756098716;

/** Ruhige Anzeige: keine Beschriftungen, Markierungen, Spuren, Ekliptik. */
const RUHIG = { labels: false, markers: false, spuren: false, ekliptik: false } as const;

const MAI_2017: Bildtext = {
  von: 0.3, bis: 2.7, ort: 'unten',
  text: { de: '2017-05-24', en: '2017-05-24' },
};

function auftakt(dauer: number, uebergang: 'schnitt' | 'blende'): Einstellung[] {
  const u = { uebergang } as const;
  return [
    {
      id: 'auftakt-1', dauer, art: 'kamera', jdStart: JD_AUFTAKT, tageJeSekunde: 0, preset: 'schaubild',
      anzeige: { ...RUHIG, orbits: false, belts: false, nightFill: 0.02 },
      punkte: [
        { t: 0, ziel: 'earth', radien: 2.6, azGrad: 160, elGrad: 6, bezug: 'sonne' },
        { t: dauer, ziel: 'earth', radien: 2.6, azGrad: 154, elGrad: 6, bezug: 'sonne' },
      ],
      ...u, sprechtext: { de: '', en: '' }, quellen: [],
    },
    {
      id: 'auftakt-2', dauer, art: 'kamera', jdStart: JD_AUFTAKT, tageJeSekunde: 30, preset: 'schaubild',
      anzeige: { ...RUHIG, orbits: true, belts: true },
      punkte: [
        { t: 0, ziel: 'sun', distanzKm: SYSTEM_ABSTAND_KM, azGrad: 200, elGrad: 45, bezug: 'sonne' },
        { t: dauer, ziel: 'sun', distanzKm: SYSTEM_ABSTAND_KM, azGrad: 218, elGrad: 45, bezug: 'sonne' },
      ],
      ...u, sprechtext: { de: '', en: '' }, quellen: [],
    },
    {
      id: 'auftakt-3', dauer, art: 'kamera', jdStart: JD_SATURN_2017, tageJeSekunde: 1, preset: 'schaubild',
      anzeige: { ...RUHIG, orbits: false, belts: false, nightFill: 0.02 },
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
    id: `station-${name}`, dauer: 19, art: 'szene', jdStart: JD_AUFTAKT, tageJeSekunde: rate, preset: 'schaubild',
    anzeige: { ...RUHIG }, szene: { id: szene, seed: 1, startSek: 0 },
    sprechtext, quellen: quellen.map((q) => `gymnasium/${q}.md`), ...extra,
  };
}

/**
 * Schlussbild: Saturn 2017 wie im Auftakt, Versatz wandert über 10 s um 10°,
 * mit Oberfläche (Monitor und Handy zeigen dieselbe Szene live).
 */
function schlussEinstellung(variante: 'A' | 'B'): Einstellung {
  return {
    id: 'schluss', dauer: 10, art: 'schluss', jdStart: JD_SATURN_2017, tageJeSekunde: 1, preset: 'schaubild',
    anzeige: { ...RUHIG, orbits: false, belts: false, nightFill: 0.02 },
    oberflaeche: true,
    punkte: [
      { t: 0, ziel: 'saturn', radien: 6, azGrad: -35, elGrad: 18, bezug: 'sonne' },
      { t: 10, ziel: 'saturn', radien: 6, azGrad: -25, elGrad: 18, bezug: 'sonne' },
    ],
    schluss: { variante },
    sprechtext: {
      de: 'orrery3d.de. Im Browser und am Handy, kostenlos und ohne Installation.',
      en: 'orrery3d.de. In the browser and on your phone, free and with nothing to install.',
    },
    quellen: [],
  };
}

const einstellungen: Einstellung[] = [
  ...auftakt(3, 'schnitt'),
  {
    id: 'leitsatz', dauer: 10, art: 'kamera', jdStart: JD_AUFTAKT, tageJeSekunde: 5, preset: 'schaubild',
    anzeige: { ...RUHIG, orbits: false, belts: false, nightFill: 0.02 },
    punkte: [
      { t: 0, ziel: 'earth', radien: 6, azGrad: 40, elGrad: 20, bezug: 'sonne' },
      { t: 10, ziel: 'earth', radien: 6, azGrad: 70, elGrad: 20, bezug: 'sonne' },
    ],
    sprechtext: {
      de: 'Das ist kein Film. Jedes dieser Bilder ist berechnet, und jedes können Sie selbst aufrufen.',
      en: 'This is not a film. Every image here is calculated, and you can open each one yourself.',
    },
    quellen: [],
  },
  szenenStation('merkur', 'merkurjagd', 2, ['szene-merkurjagd'], {
    de: 'Wir beginnen bei Merkur, dem schnellsten Planeten: Mit durchschnittlich 47 km/s rast er um die Sonne. Seine Bahn ist die exzentrischste aller Planeten. Im sonnennächsten Punkt ist er nur 46 Millionen km von ihr entfernt.',
    en: 'We begin at Mercury, the fastest planet: it averages 47 km/s. Its orbit is the most eccentric of all; at its closest it is only 46 million km from the Sun.',
  }),
  {
    id: 'station-venus', dauer: 19, art: 'kamera', jdStart: JD_AUFTAKT, tageJeSekunde: 1, preset: 'schaubild',
    anzeige: { ...RUHIG, nightFill: 0.02 },
    punkte: [
      { t: 0, ziel: 'venus', radien: 3, azGrad: 70, elGrad: 12, bezug: 'sonne' },
      { t: 19, ziel: 'venus', radien: 3, azGrad: 110, elGrad: 12, bezug: 'sonne' },
    ],
    sprechtext: {
      de: 'Venus ist fast ein Zwilling der Erde, doch am Boden herrscht ein Druck von über 90 bar und rund 465 °C. Sie dreht sich in 243 Tagen einmal um sich selbst, länger als ihr Jahr von 225 Tagen.',
      en: 'Venus is almost a twin of Earth, but on the ground the pressure is over 90 bar and the temperature about 465 °C. One turn takes 243 days, longer than its year of 225 days.',
    },
    quellen: ['gymnasium/objekt-venus.md'],
  },
  szenenStation('erde-mond', 'mondtanz', 0.9, ['szene-mondtanz'], {
    de: 'Weiter zur Erde und ihrem Mond. Er umläuft sie in 27,3 Tagen und zeigt ihr dabei stets dieselbe Seite. Sein Abstand schwankt zwischen 363 000 km und 405 000 km.',
    en: 'On to Earth and its Moon. It circles Earth in 27.3 days and always shows it the same side. Its distance varies between 363,000 km and 405,000 km.',
  }, { oberflaeche: true }),
  szenenStation('mars', 'phobos-tiefflug', 0.05, ['szene-phobos-tiefflug'], {
    de: 'Der Mond Phobos kreist nur rund 6 000 km über der Oberfläche, näher an seinem Planeten als jeder andere bekannte Mond. Von dort erscheint der Mars achtzigmal so breit wie der Vollmond an unserem Himmel.',
    en: 'Phobos orbits only about 6,000 km above the surface of Mars, closer to its planet than any other known moon. From there Mars looks eighty times as wide as our full Moon.',
  }),
  szenenStation('ceres', 'ceres-guertel', 0.02, ['szene-ceres-guertel'], {
    de: 'Zwischen Mars und Jupiter liegt der Asteroidengürtel, doch kein dichter Schwarm wie im Film. Zusammen haben alle Asteroiden nur wenige Prozent der Masse des Erdmondes, ein Drittel davon steckt in Ceres.',
    en: 'Between Mars and Jupiter lies the asteroid belt, but not a dense swarm. Together all asteroids have only a few percent of the Moon’s mass, and a third of that is Ceres.',
  }, { oberflaeche: true, anzeige: { ...RUHIG, belts: true } }),
  szenenStation('jupiter', 'jupiter-vorbeiflug', 0.3, ['szene-jupiter-vorbeiflug'], {
    de: 'Jupiter dreht sich in knapp zehn Stunden einmal um sich selbst, schneller als jeder andere Planet. Seine Schwerkraft lenkt Raumsonden um: New Horizons wurde hier 2007 um rund 14 000 km/h schneller.',
    en: 'Jupiter turns once in just under ten hours, faster than any other planet. Its gravity redirects spacecraft: here in 2007 New Horizons gained about 14,000 km/h.',
  }),
  szenenStation('saturn', 'ringdurchflug', 0.05, ['szene-ringdurchflug'], {
    de: 'Saturns Ringe: Die Teilchen stoßen nur mit Millimetern bis Zentimetern je Sekunde aneinander. Die Sonde Cassini tauchte 2017 zweiundzwanzigmal durch den 2 000 km breiten Spalt zwischen Ring und Planet.',
    en: 'Saturn’s rings: the particles bump into each other at only millimetres to centimetres per second. In 2017 the Cassini probe dived 22 times through the 2,000 km wide gap between ring and planet.',
  }, { oberflaeche: true }),
  szenenStation('uranus', 'uranus-gekippt', 0.3, ['szene-uranus-gekippt'], {
    de: 'Uranus liegt auf der Seite: Seine Achse ist um 98° geneigt. In einem Umlauf von 84 Jahren zeigt jeder Pol rund 42 Jahre lang mehr oder weniger zur Sonne. Warum er so gekippt ist, wissen wir nicht.',
    en: 'Uranus lies on its side: its axis is tilted by 98°. In its 84-year orbit each pole points more or less toward the Sun for about 42 years. Nobody knows why it was tilted.',
  }),
  szenenStation('neptun', 'ferne-sonne', 0.5, ['szene-ferne-sonne'], {
    de: 'Neptun, 30,1 AE von der Sonne entfernt. Ihr Licht braucht gut vier Stunden bis hierher, und es kommt nur etwa ein Neunhundertstel dessen an, was die Erde erreicht.',
    en: 'Neptune, 30.1 AU from the Sun. Its light takes a good four hours to get here, and only about a nine-hundredth of what reaches Earth arrives.',
  }),
  {
    id: 'station-neptun-realistisch', dauer: 19, art: 'kamera', jdStart: JD_AUFTAKT, tageJeSekunde: 0.5, preset: 'realistisch',
    anzeige: { ...RUHIG, nightFill: 0.02 },
    oberflaeche: true,
    punkte: [
      { t: 0, ziel: 'neptune', radien: 12, azGrad: 160, elGrad: 8, bezug: 'sonne' },
      { t: 19, ziel: 'neptune', radien: 12, azGrad: 170, elGrad: 8, bezug: 'sonne' },
    ],
    sprechtext: {
      de: 'Jetzt stellen wir den Maßstab auf Realistisch. Die Sonne schrumpft zu einem Lichtpunkt, ein Dreißigstel ihres Anblicks von der Erde. So leer ist das Sonnensystem wirklich.',
      en: 'Now we switch the scale to Realistic. The Sun shrinks to a point of light, a thirtieth of how it looks from Earth. This is how empty the Solar System really is.',
    },
    quellen: ['gymnasium/szene-ferne-sonne.md'],
  },
  szenenStation('pluto', 'pluto-charon', 0.3, ['szene-pluto-charon'], {
    de: 'Am Rand liegt Pluto mit seinem Mond Charon. Charon ist gut halb so groß wie Pluto, im Verhältnis zu seinem Mutterkörper der größte Mond im Sonnensystem. Die Sonde New Horizons flog im Juli 2015 vorbei.',
    en: 'At the edge lies Pluto with its moon Charon, a good half its size, relative to its parent body the largest moon in the Solar System. The New Horizons probe flew past in July 2015.',
  }),
  schlussEinstellung('A'),
];

export const LANG: Drehbuch = { id: 'lang', breite: 960, hoehe: 540, fps: 30, einstellungen };

export const SCHLUSS_A: Drehbuch = {
  id: 'schluss-a', breite: 960, hoehe: 540, fps: 30, einstellungen: [schlussEinstellung('A')],
};

export const SCHLUSS_B: Drehbuch = {
  id: 'schluss-b', breite: 960, hoehe: 540, fps: 30, einstellungen: [schlussEinstellung('B')],
};

export const AUFTAKT_B: Drehbuch = {
  id: 'auftakt-b', breite: 960, hoehe: 540, fps: 30, einstellungen: auftakt(4, 'blende'),
};

/**
 * Vergleichsdrehbuch: Marsschleife aus der Sicht von der Erde als Alternative
 * zur Phobos-Station. 162 Tage um die Opposition vom 19.02.2027 (JD 2461456,0):
 * Beginn 30.11.2026, 12:00 UTC.
 */
export const STATION_MARS_SCHLEIFE: Drehbuch = {
  id: 'station-mars-schleife', breite: 960, hoehe: 540, fps: 30,
  einstellungen: [{
    id: 'station-mars-schleife', dauer: 20, art: 'himmel', jdStart: 2461375.0, tageJeSekunde: 8.1, preset: 'realistisch',
    anzeige: { labels: true, markers: false },
    himmel: { ziel: 'mars', fovGrad: 30 },
    sprechtext: {
      de: 'Im Januar 2027 hält der Mars an und läuft gut zweieinhalb Monate rückwärts, rund 19,5° weit. Das ist ein Perspektiveneffekt: Alle 780 Tage überholt die Erde den Mars auf der Innenbahn.',
      en: 'In January 2027 Mars stops and moves backwards for a good two and a half months, about 19.5° across. It is an effect of perspective: every 780 days Earth overtakes Mars on the inside track.',
    },
    quellen: ['gymnasium/szene-marsschleife.md'],
  }],
};
