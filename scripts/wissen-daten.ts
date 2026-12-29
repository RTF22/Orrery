/**
 * Verzeichnis der Wissensseiten (dist/wissen/): Adressen, Titel, Beschreibungen und die
 * Ansicht in der App, zu der jede Seite führt. Der Seitentext selbst kommt wortgleich aus
 * src/data/texte/ (wissen-bauen.ts); hier stehen nur die Angaben, die es in der App nicht gibt.
 *
 * Ein Slug ist Teil einer öffentlichen Adresse und wird nach der Veröffentlichung nicht mehr
 * geändert: Der Upload löscht alte Ordner nicht, die Seite läge sonst doppelt auf dem Server.
 */
import { wissenStartAdresse } from './doku-vorlage.ts';
import type { Sprache } from './doku-bauen.ts';

/** Ziel in der App: Parameter des Fragments samt Wert (src/store/deeplink.ts). */
export type Ansicht =
  | { parameter: 'event' | 'scene' | 'body'; wert: string };

export interface WissenSeite {
  /** Kennung wie in den Texten, etwa `thema:finsternis` oder `objekt:earth`. */
  kennung: `${'thema' | 'objekt'}:${string}`;
  slug: Record<Sprache, string>;
  titel: Record<Sprache, string>;
  /** Höchstens 160 Zeichen, sonst kürzt die Suchmaschine. */
  beschreibung: Record<Sprache, string>;
  /** Ziel von „In Orrery ansehen“. */
  ansicht: Ansicht;
  /** Weitere Ansicht mit eigener Beschriftung. */
  nebenansicht?: { ansicht: Ansicht; text: Record<Sprache, string> };
}

export interface WissenGruppe {
  titel: Record<Sprache, string>;
  seiten: readonly WissenSeite[];
}

/** Titel, Beschreibung und Einleitung der Übersicht je Sprache. */
export const WISSEN_UEBERSICHT: Record<Sprache, { titel: string; beschreibung: string; text: string }> = {
  de: {
    titel: 'Wissen: Planeten, Monde und Himmelsmechanik einfach erklärt',
    beschreibung: 'Sonne, Planeten, Monde und Zwergplaneten, dazu Finsternisse, Ringe und Jahreszeiten: kurz und genauer erklärt, mit Links in die 3D-Simulation Orrery.',
    text: 'Jede Seite erklärt einen Himmelskörper oder ein Thema in zwei Stufen, erst kurz, dann genauer. Von dort führt ein Link in die passende Ansicht der Simulation Orrery.',
  },
  en: {
    titel: 'Knowledge: planets, moons and celestial mechanics explained',
    beschreibung: 'The Sun, planets, moons and dwarf planets, plus eclipses, rings and seasons: explained briefly and in more detail, with links to the 3D simulation Orrery.',
    text: 'Each page explains one celestial body or one topic at two levels, first briefly, then in more detail. From there a link leads to the matching view in the Orrery simulation.',
  },
};

/** Alle Seiten in der Reihenfolge der Übersicht. */
export const WISSEN_GRUPPEN: readonly WissenGruppe[] = [
  {
    titel: { de: 'Themen', en: 'Topics' },
    seiten: [
      {
        kennung: 'thema:sonnensystem',
        slug: { de: 'sonnensystem', en: 'solar-system' },
        titel: {
          de: 'Das Sonnensystem: Aufbau, Planeten und was ein Orrery ist',
          en: 'The Solar System: its structure, its planets and what an orrery is',
        },
        beschreibung: {
          de: 'Sonne, acht Planeten, Monde, Zwergplaneten und Asteroiden im Überblick. Dazu: woher der Name Orrery für Modelle des Sonnensystems kommt.',
          en: 'The Sun, eight planets, moons, dwarf planets and asteroids at a glance. Plus: where the name orrery for models of the Solar System comes from.',
        },
        ansicht: { parameter: 'scene', wert: 'systemblick' },
      },
      {
        kennung: 'thema:finsternis',
        slug: { de: 'finsternisse', en: 'eclipses' },
        titel: {
          de: 'Wie entsteht eine Sonnen- oder Mondfinsternis?',
          en: 'How do solar and lunar eclipses happen?',
        },
        beschreibung: {
          de: 'Wann verdeckt der Mond die Sonne, und wann steht er im Schatten der Erde? Kurz und genauer erklärt, mit Links in die 3D-Simulation Orrery.',
          en: "When does the Moon cover the Sun, and when does it enter the Earth's shadow? Explained briefly and in more detail, with links to the 3D simulation Orrery.",
        },
        ansicht: { parameter: 'event', wert: 'sofi-2027-08-02' },
        nebenansicht: {
          ansicht: { parameter: 'scene', wert: 'mondfinsternis' },
          text: { de: 'Mondfinsternis ansehen', en: 'View a lunar eclipse' },
        },
      },
      {
        kennung: 'thema:achsneigung',
        slug: { de: 'achsneigung', en: 'axial-tilt' },
        titel: {
          de: 'Achsneigung: Warum gibt es Jahreszeiten?',
          en: 'Axial tilt: why are there seasons?',
        },
        beschreibung: {
          de: 'Die Erdachse ist um 23,4° geneigt, deshalb gibt es Jahreszeiten. Dazu: Uranus, der auf der Seite liegt, und Venus, die sich rückwärts dreht.',
          en: "The Earth's axis is tilted by 23.4°, and that is why there are seasons. Plus: Uranus lying on its side and Venus spinning backwards.",
        },
        ansicht: { parameter: 'scene', wert: 'uranus-gekippt' },
      },
      {
        kennung: 'thema:gebundene-rotation',
        slug: { de: 'gebundene-rotation', en: 'tidal-locking' },
        titel: {
          de: 'Warum sehen wir immer dieselbe Seite des Mondes?',
          en: 'Why do we always see the same side of the Moon?',
        },
        beschreibung: {
          de: 'Der Mond dreht sich genau einmal je Umlauf. Wie Gezeitenkräfte diese gebundene Rotation erzeugen und wo es sie sonst gibt, etwa bei Pluto und Charon.',
          en: 'The Moon spins exactly once per orbit. How tidal forces cause this tidal locking and where else it occurs, for example with Pluto and Charon.',
        },
        ansicht: { parameter: 'scene', wert: 'pluto-charon' },
      },
      {
        kennung: 'thema:ringe',
        slug: { de: 'planetenringe', en: 'planetary-rings' },
        titel: {
          de: 'Welche Planeten haben Ringe und woraus bestehen sie?',
          en: 'Which planets have rings, and what are they made of?',
        },
        beschreibung: {
          de: 'Saturn, Jupiter, Uranus und Neptun haben Ringe. Woraus die hellen Saturnringe bestehen, wie dünn sie sind und wie Monde sie formen, mit 3D-Ansicht.',
          en: "Saturn, Jupiter, Uranus and Neptune have rings. What Saturn's bright rings are made of, how thin they are and how moons shape them, with a 3D view.",
        },
        ansicht: { parameter: 'scene', wert: 'ringdurchflug' },
      },
      {
        kennung: 'thema:zwergplaneten',
        slug: { de: 'zwergplaneten', en: 'dwarf-planets' },
        titel: {
          de: 'Warum ist Pluto kein Planet mehr? Zwergplaneten erklärt',
          en: 'Why is Pluto no longer a planet? Dwarf planets explained',
        },
        beschreibung: {
          de: 'Was einen Planeten von einem Zwergplaneten unterscheidet, was 2006 entschieden wurde und welche fünf Zwergplaneten anerkannt sind.',
          en: 'What separates a planet from a dwarf planet, what was decided in 2006 and which five dwarf planets are recognised.',
        },
        ansicht: { parameter: 'scene', wert: 'pluto-charon' },
      },
      {
        kennung: 'thema:kirkwood-luecken',
        slug: { de: 'kirkwood-luecken', en: 'kirkwood-gaps' },
        titel: {
          de: 'Kirkwood-Lücken: Warum hat der Asteroidengürtel Lücken?',
          en: 'Kirkwood gaps: why are there gaps in the asteroid belt?',
        },
        beschreibung: {
          de: 'Manche Bahngrößen kommen im Asteroidengürtel kaum vor. Wie Jupiter diese Lücken freiräumt, kurz und genauer erklärt, mit 3D-Ansicht.',
          en: 'Some orbit sizes are rare in the asteroid belt. How Jupiter clears these gaps, explained briefly and in more detail, with a 3D view.',
        },
        ansicht: { parameter: 'scene', wert: 'ceres-guertel' },
      },
      {
        kennung: 'thema:bahnelemente',
        slug: { de: 'bahnelemente', en: 'orbital-elements' },
        titel: {
          de: 'Bahnelemente: Wie beschreibt man die Bahn eines Planeten?',
          en: "Orbital elements: how is a planet's orbit described?",
        },
        beschreibung: {
          de: 'Sechs Zahlen beschreiben, wie groß, wie gestreckt und wie geneigt eine Planetenbahn ist und wo der Planet gerade steht. Kurz und genauer erklärt.',
          en: "Six numbers describe how large, how stretched and how tilted a planet's orbit is, and where the planet is right now. Explained briefly and in more detail.",
        },
        ansicht: { parameter: 'scene', wert: 'merkurjagd' },
      },
      {
        kennung: 'thema:modell',
        slug: { de: 'grenzen-des-modells', en: 'limits-of-the-model' },
        titel: {
          de: 'Wie genau ist Orrery? Die Grenzen des Modells',
          en: 'How accurate is Orrery? The limits of the model',
        },
        beschreibung: {
          de: 'Was die Simulation Orrery berechnet, was sie vereinfacht und in welchem Zeitraum die Planetenbahnen gut stimmen.',
          en: 'What the Orrery simulation computes, what it simplifies and for which period its planetary orbits are reliable.',
        },
        ansicht: { parameter: 'scene', wert: 'systemblick' },
      },
    ],
  },
  {
    titel: { de: 'Sonne und Planeten', en: 'The Sun and the planets' },
    seiten: [
      {
        kennung: 'objekt:sun',
        slug: { de: 'sonne', en: 'sun' },
        titel: {
          de: 'Die Sonne: Wie groß, wie heiß und wie alt ist sie?',
          en: 'The Sun: how big, how hot and how old is it?',
        },
        beschreibung: {
          de: 'Woher die Sonne ihre Energie nimmt, wie sie sich dreht und wie lange ihr Licht zur Erde braucht. Kurz und genauer erklärt, mit 3D-Ansicht.',
          en: 'Where the Sun gets its energy, how it rotates and how long its light takes to reach the Earth. Explained briefly and in more detail, with a 3D view.',
        },
        ansicht: { parameter: 'body', wert: 'sun' },
      },
      {
        kennung: 'objekt:mercury',
        slug: { de: 'merkur', en: 'mercury' },
        titel: {
          de: 'Merkur: Warum ist es dort tags so heiß und nachts so kalt?',
          en: 'Mercury: why are its days so hot and its nights so cold?',
        },
        beschreibung: {
          de: 'Der kleinste Planet hat kaum Atmosphäre, einen großen Eisenkern und Krater, in die nie Sonnenlicht fällt. Merkur kurz und genauer erklärt, mit 3D-Ansicht.',
          en: 'The smallest planet has hardly any atmosphere, a large iron core and craters that never see sunlight. Mercury explained briefly and in more detail.',
        },
        ansicht: { parameter: 'body', wert: 'mercury' },
      },
      {
        kennung: 'objekt:venus',
        slug: { de: 'venus', en: 'venus' },
        titel: {
          de: 'Venus: Warum ist sie der heißeste Planet?',
          en: 'Venus: why is it the hottest planet?',
        },
        beschreibung: {
          de: 'Treibhauseffekt, dichte Wolken und eine Drehung, die länger dauert als ein Venusjahr. Die Venus kurz und genauer erklärt, mit 3D-Ansicht.',
          en: 'Greenhouse effect, thick clouds and a rotation that takes longer than a year on Venus. Explained briefly and in more detail, with a 3D view.',
        },
        ansicht: { parameter: 'body', wert: 'venus' },
      },
      {
        kennung: 'objekt:earth',
        slug: { de: 'erde', en: 'earth' },
        titel: {
          de: 'Die Erde: Größe, Umlaufbahn und Jahreszeiten',
          en: 'The Earth: size, orbit and seasons',
        },
        beschreibung: {
          de: 'Abstand zur Sonne, geneigte Achse, Wasser, Atmosphäre und der Einfluss des Mondes. Die Erde kurz und genauer erklärt, mit 3D-Ansicht.',
          en: "Distance from the Sun, tilted axis, water, atmosphere and the Moon's influence. The Earth explained briefly and in more detail, with a 3D view.",
        },
        ansicht: { parameter: 'body', wert: 'earth' },
      },
      {
        kennung: 'objekt:mars',
        slug: { de: 'mars', en: 'mars' },
        titel: {
          de: 'Mars: Warum ist er rot, und gab es dort Wasser?',
          en: 'Mars: why is it red, and was there ever water?',
        },
        beschreibung: {
          de: 'Rost im Staub, der höchste Berg des Sonnensystems, Jahreszeiten und Spuren von Wasser. Der Mars kurz und genauer erklärt, mit 3D-Ansicht.',
          en: 'Rust in the dust, the tallest mountain in the Solar System, seasons and traces of water. Mars explained briefly and in more detail, with a 3D view.',
        },
        ansicht: { parameter: 'body', wert: 'mars' },
      },
      {
        kennung: 'objekt:jupiter',
        slug: { de: 'jupiter', en: 'jupiter' },
        titel: {
          de: 'Jupiter: Wie groß ist der größte Planet?',
          en: 'Jupiter: how big is the largest planet?',
        },
        beschreibung: {
          de: 'Durchmesser, Masse, Wolkenbänder, der Große Rote Fleck und die vier großen Monde. Jupiter kurz und genauer erklärt, mit 3D-Ansicht.',
          en: 'Diameter, mass, cloud bands, the Great Red Spot and the four large moons. Jupiter explained briefly and in more detail, with a 3D view.',
        },
        ansicht: { parameter: 'body', wert: 'jupiter' },
      },
      {
        kennung: 'objekt:saturn',
        slug: { de: 'saturn', en: 'saturn' },
        titel: {
          de: 'Saturn: Ringe, Monde und warum er schwimmen würde',
          en: 'Saturn: rings, moons and why it would float',
        },
        beschreibung: {
          de: 'Der Planet mit den großen Ringen ist leichter als Wasser. Größe, Umlaufzeit, Ringe und Monde des Saturn, kurz und genauer erklärt.',
          en: "The planet with the big rings is lighter than water. Saturn's size, orbital period, rings and moons, explained briefly and in more detail.",
        },
        ansicht: { parameter: 'body', wert: 'saturn' },
      },
      {
        kennung: 'objekt:uranus',
        slug: { de: 'uranus', en: 'uranus' },
        titel: {
          de: 'Uranus: der Planet, der auf der Seite liegt',
          en: 'Uranus: the planet that lies on its side',
        },
        beschreibung: {
          de: 'Warum Uranus blaugrün schimmert, wie seine gekippte Achse jahrzehntelange Tage und Nächte an den Polen erzeugt und welche Monde ihn umkreisen.',
          en: 'Why Uranus shimmers blue-green, how its tilted axis gives the poles decades of light and darkness, and which moons orbit it.',
        },
        ansicht: { parameter: 'body', wert: 'uranus' },
      },
      {
        kennung: 'objekt:neptune',
        slug: { de: 'neptun', en: 'neptune' },
        titel: {
          de: 'Neptun: der Planet, der erst berechnet und dann gefunden wurde',
          en: 'Neptune: the planet that was calculated before it was found',
        },
        beschreibung: {
          de: 'Wie Neptun 1846 entdeckt wurde, wie schnell dort die Winde wehen und wie weit er von der Sonne entfernt ist. Kurz und genauer erklärt.',
          en: 'How Neptune was discovered in 1846, how fast its winds blow and how far it is from the Sun. Explained briefly and in more detail, with a 3D view.',
        },
        ansicht: { parameter: 'body', wert: 'neptune' },
      },
    ],
  },
  {
    titel: { de: 'Monde von Erde und Mars', en: 'Moons of the Earth and Mars' },
    seiten: [
      {
        kennung: 'objekt:moon',
        slug: { de: 'mond', en: 'moon' },
        titel: {
          de: 'Der Mond: Entfernung, Größe und Entstehung',
          en: 'The Moon: distance, size and origin',
        },
        beschreibung: {
          de: 'Wie weit der Mond entfernt ist, warum ein Monat von Vollmond zu Vollmond länger dauert als ein Umlauf und wie der Mond vermutlich entstand.',
          en: 'How far away the Moon is, why the time from full Moon to full Moon is longer than one orbit, and how the Moon probably formed.',
        },
        ansicht: { parameter: 'body', wert: 'moon' },
      },
      {
        kennung: 'objekt:phobos',
        slug: { de: 'phobos', en: 'phobos' },
        titel: {
          de: 'Phobos: Was passiert mit dem Marsmond in Zukunft?',
          en: 'Phobos: what will happen to this moon of Mars?',
        },
        beschreibung: {
          de: 'Phobos umkreist den Mars dreimal am Tag und kommt ihm langsam näher. Größe, Bahn und Zukunft des Marsmondes, kurz und genauer erklärt.',
          en: 'Phobos circles Mars three times a day and is slowly getting closer. The size, orbit and future of this Martian moon, explained briefly and in more detail.',
        },
        ansicht: { parameter: 'body', wert: 'phobos' },
      },
      {
        kennung: 'objekt:deimos',
        slug: { de: 'deimos', en: 'deimos' },
        titel: {
          de: 'Deimos: der kleine, äußere Mond des Mars',
          en: 'Deimos: the small outer moon of Mars',
        },
        beschreibung: {
          de: 'Wie groß Deimos ist, wie er vom Mars aus aussieht und was über seine Herkunft bekannt ist. Mit 3D-Ansicht.',
          en: 'How big Deimos is, what it looks like from Mars and what is known about its origin. With a 3D view.',
        },
        ansicht: { parameter: 'body', wert: 'deimos' },
      },
    ],
  },
  {
    titel: { de: 'Monde des Jupiter', en: 'Moons of Jupiter' },
    seiten: [
      {
        kennung: 'objekt:io',
        slug: { de: 'io', en: 'io' },
        titel: {
          de: 'Io: Warum hat der Jupitermond so viele Vulkane?',
          en: "Io: why does Jupiter's moon have so many volcanoes?",
        },
        beschreibung: {
          de: 'Kein Körper im Sonnensystem ist vulkanisch so aktiv wie Io. Woher die Wärme kommt und warum der Mond so bunt ist, kurz und genauer erklärt.',
          en: 'No body in the Solar System is as volcanically active as Io. Where the heat comes from and why the moon is so colourful, explained briefly and in more detail.',
        },
        ansicht: { parameter: 'body', wert: 'io' },
      },
      {
        kennung: 'objekt:europa',
        slug: { de: 'europa', en: 'europa' },
        titel: {
          de: 'Europa: Gibt es unter dem Eis einen Ozean?',
          en: 'Europa: is there an ocean beneath the ice?',
        },
        beschreibung: {
          de: 'Was für einen Ozean unter der Eiskruste des Jupitermondes Europa spricht und warum man dort nach Leben suchen will. Kurz und genauer erklärt.',
          en: "What points to an ocean beneath the icy crust of Jupiter's moon Europa, and why it is a place to search for life. Explained briefly and in more detail.",
        },
        ansicht: { parameter: 'body', wert: 'europa' },
      },
      {
        kennung: 'objekt:ganymede',
        slug: { de: 'ganymed', en: 'ganymede' },
        titel: {
          de: 'Ganymed: der größte Mond im Sonnensystem',
          en: 'Ganymede: the largest moon in the Solar System',
        },
        beschreibung: {
          de: 'Größer als der Planet Merkur und der einzige bekannte Mond mit eigenem Magnetfeld. Ganymed kurz und genauer erklärt, mit 3D-Ansicht.',
          en: 'Bigger than the planet Mercury and the only known moon with its own magnetic field. Ganymede explained briefly and in more detail, with a 3D view.',
        },
        ansicht: { parameter: 'body', wert: 'ganymede' },
      },
      {
        kennung: 'objekt:callisto',
        slug: { de: 'kallisto', en: 'callisto' },
        titel: {
          de: 'Kallisto: Warum ist der Jupitermond voller Krater?',
          en: "Callisto: why is Jupiter's moon covered in craters?",
        },
        beschreibung: {
          de: 'Die Oberfläche von Kallisto ist uralt und dicht mit Kratern bedeckt. Warum sich dort so wenig verändert hat, kurz und genauer erklärt.',
          en: "Callisto's surface is ancient and densely covered with craters. Why so little has changed there, explained briefly and in more detail.",
        },
        ansicht: { parameter: 'body', wert: 'callisto' },
      },
    ],
  },
  {
    titel: { de: 'Monde des Saturn', en: 'Moons of Saturn' },
    seiten: [
      {
        kennung: 'objekt:mimas',
        slug: { de: 'mimas', en: 'mimas' },
        titel: {
          de: 'Mimas: der Saturnmond mit dem riesigen Krater',
          en: "Mimas: Saturn's moon with the giant crater",
        },
        beschreibung: {
          de: 'Ein einziger Krater prägt das Gesicht von Mimas. Wie der kleine Eismond die Saturnringe formt und was in seinem Inneren stecken könnte.',
          en: "A single crater dominates the face of Mimas. How the small icy moon shapes Saturn's rings and what might be hidden inside it.",
        },
        ansicht: { parameter: 'body', wert: 'mimas' },
      },
      {
        kennung: 'objekt:enceladus',
        slug: { de: 'enceladus', en: 'enceladus' },
        titel: {
          de: 'Enceladus: Woher kommen die Fontänen aus Eis?',
          en: 'Enceladus: where do its fountains of ice come from?',
        },
        beschreibung: {
          de: 'Am Südpol des Saturnmondes schießen Wasserdampf und Eis ins All. Was die Fontänen über einen Ozean unter dem Eis verraten, kurz und genauer erklärt.',
          en: "Water vapour and ice shoot into space at the south pole of Saturn's moon. What the fountains reveal about an ocean beneath the ice, with a 3D view.",
        },
        ansicht: { parameter: 'body', wert: 'enceladus' },
      },
      {
        kennung: 'objekt:tethys',
        slug: { de: 'tethys', en: 'tethys' },
        titel: {
          de: 'Tethys: Saturnmond mit Riesenkrater und Riesengraben',
          en: "Tethys: Saturn's moon with a huge crater and a huge trench",
        },
        beschreibung: {
          de: 'Tethys besteht fast ganz aus Wassereis. Der Krater Odysseus, der Graben Ithaca Chasma und die zwei kleinen Begleiter auf derselben Bahn.',
          en: 'Tethys is made almost entirely of water ice. The crater Odysseus, the trench Ithaca Chasma and the two small companions that share its orbit.',
        },
        ansicht: { parameter: 'body', wert: 'tethys' },
      },
      {
        kennung: 'objekt:dione',
        slug: { de: 'dione', en: 'dione' },
        titel: {
          de: 'Dione: Was sind die hellen Streifen auf dem Saturnmond?',
          en: "Dione: what are the bright streaks on Saturn's moon?",
        },
        beschreibung: {
          de: 'Helle Streifen ziehen sich über die Rückseite von Dione. Was die Raumsonde Cassini dort fand und woraus der Mond besteht, kurz und genauer erklärt.',
          en: 'Bright streaks run across the trailing side of Dione. What the Cassini spacecraft found there and what the moon is made of, explained briefly and in detail.',
        },
        ansicht: { parameter: 'body', wert: 'dione' },
      },
      {
        kennung: 'objekt:rhea',
        slug: { de: 'rhea', en: 'rhea' },
        titel: {
          de: 'Rhea: der zweitgrößte Mond des Saturn',
          en: "Rhea: Saturn's second-largest moon",
        },
        beschreibung: {
          de: 'Viel Eis, wenig Gestein und eine alte Oberfläche voller Krater. Größe, Aufbau und Umlaufbahn von Rhea, kurz und genauer erklärt.',
          en: 'Plenty of ice, little rock and an old surface full of craters. The size, structure and orbit of Rhea, explained briefly and in more detail.',
        },
        ansicht: { parameter: 'body', wert: 'rhea' },
      },
      {
        kennung: 'objekt:titan',
        slug: { de: 'titan', en: 'titan' },
        titel: {
          de: 'Titan: der Mond mit Atmosphäre, Seen und Flüssen',
          en: 'Titan: the moon with an atmosphere, lakes and rivers',
        },
        beschreibung: {
          de: 'Auf Titan regnet es Methan, und oranger Dunst verhüllt den Boden. Der größte Saturnmond kurz und genauer erklärt, mit 3D-Ansicht.',
          en: "On Titan it rains methane, and an orange haze hides the ground. Saturn's largest moon explained briefly and in more detail, with a 3D view.",
        },
        ansicht: { parameter: 'body', wert: 'titan' },
      },
      {
        kennung: 'objekt:iapetus',
        slug: { de: 'iapetus', en: 'iapetus' },
        titel: {
          de: 'Iapetus: Warum hat der Saturnmond zwei Gesichter?',
          en: "Iapetus: why does Saturn's moon have two faces?",
        },
        beschreibung: {
          de: 'Eine Hälfte dunkel wie Kohle, die andere hell wie Schnee. Woher der Unterschied kommt und was der Bergrücken am Äquator ist, kurz und genauer erklärt.',
          en: 'One half is dark as coal, the other bright as snow. Where the contrast comes from, and the mountain ridge along the equator, explained in brief and in detail.',
        },
        ansicht: { parameter: 'body', wert: 'iapetus' },
      },
    ],
  },
  {
    titel: { de: 'Monde des Uranus', en: 'Moons of Uranus' },
    seiten: [
      {
        kennung: 'objekt:miranda',
        slug: { de: 'miranda', en: 'miranda' },
        titel: {
          de: 'Miranda: Warum sieht der Uranusmond so zerklüftet aus?',
          en: "Miranda: why does Uranus's moon look so jumbled?",
        },
        beschreibung: {
          de: 'Glatte Ebenen, Furchen und kilometerhohe Klippen dicht nebeneinander. Wie die Oberfläche von Miranda entstanden sein könnte, kurz und genauer erklärt.',
          en: "Smooth plains, grooves and cliffs several kilometres high, side by side. How Miranda's surface may have formed, explained briefly and in more detail.",
        },
        ansicht: { parameter: 'body', wert: 'miranda' },
      },
      {
        kennung: 'objekt:ariel',
        slug: { de: 'ariel', en: 'ariel' },
        titel: {
          de: 'Ariel: der hellste Mond des Uranus',
          en: 'Ariel: the brightest moon of Uranus',
        },
        beschreibung: {
          de: 'Lange Täler und vergleichsweise wenige große Krater zeigen, dass Ariel einmal geologisch aktiv war. Kurz und genauer erklärt, mit 3D-Ansicht.',
          en: 'Long valleys and a lack of large impact basins show that Ariel was once geologically active. Explained briefly and in more detail, with a 3D view.',
        },
        ansicht: { parameter: 'body', wert: 'ariel' },
      },
      {
        kennung: 'objekt:umbriel',
        slug: { de: 'umbriel', en: 'umbriel' },
        titel: {
          de: 'Umbriel: der dunkelste große Mond des Uranus',
          en: 'Umbriel: the darkest large moon of Uranus',
        },
        beschreibung: {
          de: 'Eine alte, dunkle Oberfläche und ein heller Ring in einem Krater. Was über den Uranusmond Umbriel bekannt ist, kurz und genauer erklärt.',
          en: 'An old, dark surface and a bright ring inside a crater. What is known about Umbriel, a moon of Uranus, explained briefly and in more detail.',
        },
        ansicht: { parameter: 'body', wert: 'umbriel' },
      },
      {
        kennung: 'objekt:titania',
        slug: { de: 'titania', en: 'titania' },
        titel: {
          de: 'Titania: der größte Mond des Uranus',
          en: 'Titania: the largest moon of Uranus',
        },
        beschreibung: {
          de: 'Riesige Grabenbrüche durchziehen die Oberfläche von Titania. Wie sie entstanden, woraus der Mond besteht und woher sein Name kommt.',
          en: 'Enormous rift valleys cross the surface of Titania. How they formed, what the moon is made of and where its name comes from.',
        },
        ansicht: { parameter: 'body', wert: 'titania' },
      },
      {
        kennung: 'objekt:oberon',
        slug: { de: 'oberon', en: 'oberon' },
        titel: {
          de: 'Oberon: der äußerste große Mond des Uranus',
          en: 'Oberon: the outermost large moon of Uranus',
        },
        beschreibung: {
          de: 'Alte Krater mit dunklem Boden und ein kilometerhoher Berg. Was Voyager 2 über den Uranusmond Oberon zeigte, kurz und genauer erklärt.',
          en: 'Old craters with dark floors and a mountain several kilometres high. What Voyager 2 revealed about Oberon, explained briefly and in more detail.',
        },
        ansicht: { parameter: 'body', wert: 'oberon' },
      },
    ],
  },
  {
    titel: { de: 'Monde von Neptun und Pluto', en: 'Moons of Neptune and Pluto' },
    seiten: [
      {
        kennung: 'objekt:triton',
        slug: { de: 'triton', en: 'triton' },
        titel: {
          de: 'Triton: Warum läuft der Neptunmond rückwärts?',
          en: "Triton: why does Neptune's moon orbit backwards?",
        },
        beschreibung: {
          de: 'Triton umkreist den Neptun gegen dessen Drehrichtung. Was das über seine Herkunft verrät und was ihm in Zukunft droht, kurz und genauer erklärt.',
          en: "Triton circles Neptune against the planet's spin. What this says about its origin and what lies ahead for it, explained briefly and in more detail.",
        },
        ansicht: { parameter: 'body', wert: 'triton' },
      },
      {
        kennung: 'objekt:charon',
        slug: { de: 'charon', en: 'charon' },
        titel: {
          de: 'Charon: der Mond, der halb so groß ist wie Pluto',
          en: 'Charon: the moon that is half the size of Pluto',
        },
        beschreibung: {
          de: 'Pluto und Charon umkreisen einander und zeigen sich immer dieselbe Seite. Das Doppelsystem kurz und genauer erklärt, mit 3D-Ansicht.',
          en: 'Pluto and Charon circle each other and always show each other the same face. The double system explained briefly and in more detail, with a 3D view.',
        },
        ansicht: { parameter: 'body', wert: 'charon' },
      },
    ],
  },
  {
    titel: { de: 'Zwergplaneten', en: 'Dwarf planets' },
    seiten: [
      {
        kennung: 'objekt:ceres',
        slug: { de: 'ceres', en: 'ceres' },
        titel: {
          de: 'Ceres: der Zwergplanet im Asteroidengürtel',
          en: 'Ceres: the dwarf planet in the asteroid belt',
        },
        beschreibung: {
          de: 'Helle Salzflecken, viel Wassereis und ein Himmelskörper, der dank Gauß wiedergefunden wurde. Ceres kurz und genauer erklärt, mit 3D-Ansicht.',
          en: 'Bright spots of salt, plenty of water ice and a body that was found again thanks to Gauss. Ceres explained briefly and in more detail, with a 3D view.',
        },
        ansicht: { parameter: 'body', wert: 'ceres' },
      },
      {
        kennung: 'objekt:pluto',
        slug: { de: 'pluto', en: 'pluto' },
        titel: {
          de: 'Pluto: Größe, Umlaufbahn und das helle Herz',
          en: 'Pluto: its size, its orbit and the bright heart',
        },
        beschreibung: {
          de: 'Wie groß Pluto ist, warum er nie mit Neptun zusammenstößt und was die Raumsonde New Horizons 2015 dort sah. Kurz und genauer erklärt.',
          en: 'How big Pluto is, why it never collides with Neptune and what the New Horizons spacecraft saw there in 2015. Explained briefly and in more detail.',
        },
        ansicht: { parameter: 'body', wert: 'pluto' },
      },
      {
        kennung: 'objekt:haumea',
        slug: { de: 'haumea', en: 'haumea' },
        titel: {
          de: 'Haumea: Warum sieht der Zwergplanet aus wie ein Ei?',
          en: 'Haumea: why is this dwarf planet shaped like an egg?',
        },
        beschreibung: {
          de: 'Haumea dreht sich in rund vier Stunden einmal und ist dadurch langgestreckt. Form, Ring und Monde des Zwergplaneten, kurz und genauer erklärt.',
          en: 'Haumea spins once in about four hours, which stretches it lengthways. The shape, ring and moons of the dwarf planet, explained briefly and in more detail.',
        },
        ansicht: { parameter: 'body', wert: 'haumea' },
      },
      {
        kennung: 'objekt:makemake',
        slug: { de: 'makemake', en: 'makemake' },
        titel: {
          de: 'Makemake: der rötliche Zwergplanet im Kuipergürtel',
          en: 'Makemake: the reddish dwarf planet in the Kuiper Belt',
        },
        beschreibung: {
          de: 'Woher Makemake seine Farbe hat, wie lange ein Umlauf um die Sonne dauert und nach welchem Gott der Osterinsel er benannt ist.',
          en: 'Where Makemake gets its colour, how long it takes to orbit the Sun and which god of Easter Island it is named after.',
        },
        ansicht: { parameter: 'body', wert: 'makemake' },
      },
      {
        kennung: 'objekt:eris',
        slug: { de: 'eris', en: 'eris' },
        titel: {
          de: 'Eris: der Zwergplanet, der die Planeten-Debatte auslöste',
          en: 'Eris: the dwarf planet that started the planet debate',
        },
        beschreibung: {
          de: 'Fast so groß wie Pluto, aber schwerer und viel weiter draußen. Wie die Entdeckung von Eris zur neuen Planetendefinition führte.',
          en: 'Almost as big as Pluto, but heavier and much farther out. How the discovery of Eris led to a new definition of what a planet is.',
        },
        ansicht: { parameter: 'body', wert: 'eris' },
      },
    ],
  },
];

export const WISSEN_SEITEN: readonly WissenSeite[] = WISSEN_GRUPPEN.flatMap((g) => g.seiten);

export function wissenSeite(kennung: string): WissenSeite | undefined {
  return WISSEN_SEITEN.find((s) => s.kennung === kennung);
}

/** Absolute Adresse einer Wissensseite, ohne Seite die der Übersicht; für Canonical, hreflang und Sitemap. */
export function wissenAdresse(sprache: Sprache, seite?: WissenSeite): string {
  const start = wissenStartAdresse(sprache);
  return seite === undefined ? start : `${start}${seite.slug[sprache]}/`;
}
