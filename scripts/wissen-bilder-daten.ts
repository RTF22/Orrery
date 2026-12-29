/**
 * Bilder der Wissensseiten: Was `wissen-bilder.ts` in der App aufnimmt und `wissen-bauen.ts`
 * einbindet. Nur Daten, damit beide Skripte dieselben Kennungen, Größen und Hinweise kennen.
 *
 *   public/wissen/bilder/kugel-<koerper>-<breite>.webp   freigestellter Körper
 *   public/wissen/bilder/ansicht-<name>-<breite>.webp    Ansicht aus der Simulation, 16:9
 */
import type { Sprache } from './doku-bauen.ts';

export const BILDORDNER = 'public/wissen/bilder';
export const KUGEL_BREITEN = [1080, 480, 160] as const;
export const ANSICHT_BREITEN = [1280, 640] as const;

export interface Kugel {
  /** Drehlage in Achteln eines Umlaufs seit `JD_KUGELN`; gewählt nach der ansehnlichsten Seite. */
  lage: number;
  /** Durchmesser der Scheibe als Anteil der Bildbreite; kleiner bei Ringen und Sonnenschein. */
  anteil?: number;
  /** Helligkeitsregler der App; dunkle Oberflächen werden angehoben. */
  hell?: number;
  /** Höhe der Kamera über der Ekliptik in Grad (ohne Angabe 10). */
  hoehe?: number;
}

/** Zeitpunkt der Aufnahmen; danach wird je Körper nur um Achteldrehungen weitergestellt. */
export const JD_KUGELN = 2461414.5;
export const KUGEL_ANTEIL = 0.95;

export const KUGELN: Record<string, Kugel> = {
  sun: { lage: 0, anteil: 0.5 },
  mercury: { lage: 1 },
  venus: { lage: 0 },
  earth: { lage: 5 },
  moon: { lage: 5, hell: 1.5 },
  mars: { lage: 2 },
  phobos: { lage: 5, hell: 2.2 },
  deimos: { lage: 0, hell: 1.8 },
  ceres: { lage: 4, hell: 2 },
  jupiter: { lage: 2, hoehe: 14 },
  io: { lage: 0 },
  europa: { lage: 3 },
  ganymede: { lage: 0 },
  callisto: { lage: 0, hell: 1.4 },
  saturn: { lage: 1, anteil: 0.41, hoehe: 17 },
  mimas: { lage: 4 },
  enceladus: { lage: 5 },
  tethys: { lage: 3 },
  dione: { lage: 3 },
  rhea: { lage: 6 },
  titan: { lage: 1 },
  iapetus: { lage: 6, hell: 1.5 },
  uranus: { lage: 0, anteil: 0.46 },
  miranda: { lage: 0 },
  ariel: { lage: 0 },
  umbriel: { lage: 0 },
  titania: { lage: 0 },
  oberon: { lage: 0 },
  neptune: { lage: 4 },
  triton: { lage: 0 },
  pluto: { lage: 4 },
  charon: { lage: 2 },
  haumea: { lage: 3 },
  makemake: { lage: 2 },
  eris: { lage: 7 },
};

export interface AnsichtBild {
  /** Kinoszene und Zeitpunkt darin (Anteil der Szenendauer). */
  szene?: { id: string; anteil: number; zoom?: number };
  /** Eigene Kamera: Ziel, Abstand in dargestellten Radien des Ziels, Winkel in Grad. */
  kamera?: { ziel: string; radien: number; azGrad: number; elGrad: number; zoom?: number };
  /** Totale Sonnenfinsternis vom Boden, Bildwinkel in Grad. */
  boden?: { fovGrad: number };
  /** Zeitpunkt, wenn er für das Bild zählt (ohne Angabe `JD_KUGELN`). */
  jd?: number;
  /** Nur diese Körper samt ihren Bahnen zeigen; ohne Angabe alle. */
  nur?: string[];
  /** Anzeigeschalter, die vom Grundzustand abweichen (Bahnen und Gürtel sind aus). */
  anzeige?: Record<string, boolean | number>;
}

const SATURNSYSTEM = ['saturn', 'mimas', 'enceladus', 'tethys', 'dione', 'rhea', 'titan', 'iapetus'];

/** Schlüssel ist bei Kinoszenen deren Kennung, sonst ein freier Name. */
export const ANSICHTEN: Record<string, AnsichtBild> = {
  'ceres-guertel': { szene: { id: 'ceres-guertel', anteil: 0.97, zoom: 1.2 }, anzeige: { belts: true, brightness: 2.2, lightCompensation: 1 } },
  'enceladus-hell': { szene: { id: 'enceladus-hell', anteil: 0.95, zoom: 1.1 } },
  'iapetus-schief': { szene: { id: 'iapetus-schief', anteil: 0.3, zoom: 1.7 }, nur: SATURNSYSTEM, anzeige: { orbits: true } },
  'jupiter-vorbeiflug': { szene: { id: 'jupiter-vorbeiflug', anteil: 0.36, zoom: 1.4 } },
  merkurjagd: { szene: { id: 'merkurjagd', anteil: 0.3, zoom: 3 }, anzeige: { brightness: 1.4 } },
  // Mitte der totalen Mondfinsternis vom 31.12.2028 (data/ereignisse.ts).
  mondfinsternis: { szene: { id: 'mondfinsternis', anteil: 0.3, zoom: 1.4 }, jd: 2462137.2028, anzeige: { brightness: 2 } },
  'ferne-sonne': { szene: { id: 'ferne-sonne', anteil: 0.3, zoom: 2.2 }, anzeige: { belts: true } },
  // Eigene Kamera: In der Szene selbst liegt Phobos am Bildrand oder außerhalb.
  'phobos-tiefflug': {
    kamera: { ziel: 'phobos', radien: 4.3, azGrad: -5, elGrad: -18 }, jd: 2461414.7, nur: ['mars', 'phobos'],
    anzeige: { brightness: 1.8, lightCompensation: 1 },
  },
  'pluto-charon': { szene: { id: 'pluto-charon', anteil: 0.3, zoom: 2 }, nur: ['pluto', 'charon'], anzeige: { orbits: true } },
  systemblick: { szene: { id: 'systemblick', anteil: 0.6, zoom: 1.2 }, anzeige: { orbits: true, belts: true } },
  'titan-dunst': { szene: { id: 'titan-dunst', anteil: 0.72, zoom: 2.8 } },
  'triton-rueckwaerts': { szene: { id: 'triton-rueckwaerts', anteil: 0.3, zoom: 2.2 }, nur: ['neptune', 'triton'], anzeige: { orbits: true } },
  'uranus-gekippt': { szene: { id: 'uranus-gekippt', anteil: 0.6, zoom: 1.3 } },
  ringdurchflug: { szene: { id: 'ringdurchflug', anteil: 0.34, zoom: 0.8 } },
  'saturn-ringkante': { szene: { id: 'saturn-ringkante', anteil: 0.3, zoom: 2.8 } },
  // Eigene Kamera nahe am Mond: Aus dem Abstand der Szene ist er kleiner als ein Bildpunkt.
  mondtanz: {
    kamera: { ziel: 'moon', radien: 68, azGrad: 12, elGrad: 28, zoom: 0.62 }, nur: ['earth', 'moon'],
    anzeige: { orbits: true, brightness: 2.2, lightCompensation: 1 },
  },
  korona: { boden: { fovGrad: 2.5 } },
  erdaufgang: { szene: { id: 'erdaufgang', anteil: 0.5 } },
  // Bei Vollmond von der Sonnenseite her: Das ist die der Erde zugewandte Seite.
  mond: { kamera: { ziel: 'moon', radien: 3.1, azGrad: -24, elGrad: 4 }, jd: 2461428.47, nur: ['moon'], anzeige: { brightness: 1.8 } },
  pluto: { kamera: { ziel: 'pluto', radien: 3.1, azGrad: 42, elGrad: 8 }, anzeige: { brightness: 1.4, lightCompensation: 1 } },
  ringe: { kamera: { ziel: 'saturn', radien: 3.4, azGrad: 60, elGrad: 46 } },
  asteroidenguertel: { kamera: { ziel: 'sun', radien: 62, azGrad: 0, elGrad: 48 }, anzeige: { orbits: true, belts: true } },
  innen: { kamera: { ziel: 'sun', radien: 24, azGrad: 30, elGrad: 32 }, nur: ['sun', 'mercury', 'venus', 'earth', 'mars'], anzeige: { orbits: true } },
};

/**
 * Lage der Bahnen in den Kugelbildern, in der Seite aus den Positionen der App berechnet
 * (`node scripts/wissen-bilder.ts --lage`): `verhaeltnis` = Stauchung der Ellipse, `polGrad` = Richtung des
 * Bahnpols im Bild (0 = oben, rechtsherum), `vonOben` = Blick auf die Seite, von der aus der Umlauf
 * gegen den Uhrzeigersinn geht, `tage` = Umlaufzeit.
 */
export interface Bahnlage { um: string; verhaeltnis: number; polGrad: number; vonOben: boolean; tage: number }

export const BAHNLAGEN: Record<string, Bahnlage> = {
  mercury: { um: 'sun', verhaeltnis: 0.193, polGrad: 7.0, vonOben: true, tage: 87.9693 },
  venus: { um: 'sun', verhaeltnis: 0.155, polGrad: 3.3, vonOben: true, tage: 224.7008 },
  earth: { um: 'sun', verhaeltnis: 0.174, polGrad: -0.0, vonOben: true, tage: 365.2564 },
  mars: { um: 'sun', verhaeltnis: 0.178, polGrad: 1.9, vonOben: true, tage: 686.9797 },
  jupiter: { um: 'sun', verhaeltnis: 0.158, polGrad: 1.0, vonOben: true, tage: 4332.8171 },
  saturn: { um: 'sun', verhaeltnis: 0.138, polGrad: 1.4, vonOben: true, tage: 10755.8843 },
  uranus: { um: 'sun', verhaeltnis: 0.170, polGrad: 0.8, vonOben: true, tage: 30687.4014 },
  neptune: { um: 'sun', verhaeltnis: 0.144, polGrad: 0.5, vonOben: true, tage: 60189.659 },
  moon: { um: 'earth', verhaeltnis: 0.133, polGrad: -4.7, vonOben: true, tage: 27.3217 },
  phobos: { um: 'mars', verhaeltnis: 0.563, polGrad: -9.8, vonOben: true, tage: 0.3189 },
  deimos: { um: 'mars', verhaeltnis: 0.552, polGrad: -9.4, vonOben: true, tage: 1.2624 },
  io: { um: 'jupiter', verhaeltnis: 0.218, polGrad: -1.8, vonOben: true, tage: 1.7691 },
  europa: { um: 'jupiter', verhaeltnis: 0.215, polGrad: -1.3, vonOben: true, tage: 3.5512 },
  ganymede: { um: 'jupiter', verhaeltnis: 0.216, polGrad: -1.9, vonOben: true, tage: 7.1546 },
  callisto: { um: 'jupiter', verhaeltnis: 0.213, polGrad: -1.8, vonOben: true, tage: 16.689 },
  mimas: { um: 'saturn', verhaeltnis: 0.215, polGrad: -3.3, vonOben: false, tage: 0.9424 },
  enceladus: { um: 'saturn', verhaeltnis: 0.188, polGrad: -3.4, vonOben: false, tage: 1.3702 },
  tethys: { um: 'saturn', verhaeltnis: 0.193, polGrad: -4.5, vonOben: false, tage: 1.8878 },
  dione: { um: 'saturn', verhaeltnis: 0.188, polGrad: -3.4, vonOben: false, tage: 2.7369 },
  rhea: { um: 'saturn', verhaeltnis: 0.192, polGrad: -3.7, vonOben: false, tage: 4.5175 },
  titan: { um: 'saturn', verhaeltnis: 0.182, polGrad: -3.4, vonOben: false, tage: 15.9454 },
  iapetus: { um: 'saturn', verhaeltnis: 0.027, polGrad: 5.9, vonOben: true, tage: 79.331 },
  miranda: { um: 'uranus', verhaeltnis: 0.773, polGrad: 89.3, vonOben: false, tage: 1.4135 },
  ariel: { um: 'uranus', verhaeltnis: 0.724, polGrad: 90.7, vonOben: false, tage: 2.5204 },
  umbriel: { um: 'uranus', verhaeltnis: 0.723, polGrad: 90.7, vonOben: false, tage: 4.1442 },
  titania: { um: 'uranus', verhaeltnis: 0.723, polGrad: 90.9, vonOben: false, tage: 8.7059 },
  oberon: { um: 'uranus', verhaeltnis: 0.725, polGrad: 90.9, vonOben: false, tage: 13.4632 },
  triton: { um: 'neptune', verhaeltnis: 0.438, polGrad: -129.5, vonOben: false, tage: 5.877 },
  pluto: { um: 'sun', verhaeltnis: 0.064, polGrad: 10.4, vonOben: false, tage: 90981.7165 },
  charon: { um: 'pluto', verhaeltnis: 0.571, polGrad: -127.1, vonOben: true, tage: 6.3872 },
  ceres: { um: 'sun', verhaeltnis: 0.102, polGrad: 9.8, vonOben: true, tage: 1679.8531 },
  eris: { um: 'sun', verhaeltnis: 0.381, polGrad: 44.1, vonOben: true, tage: 204516.6624 },
  haumea: { um: 'sun', verhaeltnis: 0.265, polGrad: 12.5, vonOben: false, tage: 103208.1171 },
  makemake: { um: 'sun', verhaeltnis: 0.022, polGrad: 26.9, vonOben: false, tage: 112364.8027 },
};

/** Rotationsachse der Erde im Kugelbild, gleiche Zählung. */
export const ERDACHSE = { verhaeltnis: 0.069, polGrad: 22.8 };

/** Was die Bühne oben auf einer Themenseite zeigt; Körperseiten zeigen ihren Körper. */
export type Buehne =
  | { art: 'koerper'; koerper: string; begleiter?: string; achse?: boolean }
  | { art: 'gruppe'; koerper: readonly string[] }
  | { art: 'ansicht'; ansicht: string }
  | { art: 'planetarium' };

export const THEMENBUEHNEN: Record<string, Buehne> = {
  finsternis: { art: 'ansicht', ansicht: 'korona' },
  ringe: { art: 'ansicht', ansicht: 'ringe' },
  'gebundene-rotation': { art: 'koerper', koerper: 'moon', begleiter: 'earth' },
  'kirkwood-luecken': { art: 'ansicht', ansicht: 'asteroidenguertel' },
  achsneigung: { art: 'koerper', koerper: 'earth', achse: true },
  zwergplaneten: { art: 'gruppe', koerper: ['pluto', 'eris', 'haumea', 'makemake', 'ceres'] },
  bahnelemente: { art: 'ansicht', ansicht: 'innen' },
  modell: { art: 'ansicht', ansicht: 'erdaufgang' },
  sonnensystem: { art: 'planetarium' },
};

/** Motiv der Ansichten, die als Bühne dienen, für den Alternativtext. */
export const MOTIVE: Record<string, Record<Sprache, string>> = {
  korona: { de: 'Totale Sonnenfinsternis', en: 'Total solar eclipse' },
  erdaufgang: { de: 'Erde', en: 'Earth' },
  ringe: { de: 'Saturn mit seinen Ringen', en: 'Saturn with its rings' },
  asteroidenguertel: { de: 'Asteroidengürtel und Planetenbahnen', en: 'Asteroid belt and planetary orbits' },
  innen: { de: 'Bahnen der inneren Planeten', en: 'Orbits of the inner planets' },
};

/** Kartenbild eines Themas, wenn die Bühne keine Ansicht ist. */
export const THEMENKARTEN: Record<string, string> = {
  'gebundene-rotation': 'mond',
  achsneigung: 'uranus-gekippt',
  zwergplaneten: 'pluto',
  sonnensystem: 'systemblick',
};

type Text = Record<Sprache, string>;

const GESTALTET: Text = {
  de: 'Die Oberfläche in diesem Bild ist künstlerisch gestaltet, keine Aufnahme.',
  en: 'The surface in this image is an artistic rendering, not a photograph.',
};
const EINFARBIG: Text = {
  de: 'Orrery zeigt diesen Mond einfarbig, ohne Oberflächenkarte.',
  en: 'Orrery shows this moon in a single colour, without a surface map.',
};

/** Was ein Bild nicht zeigt oder anders zeigt, laut ASSETS.md; steht unter dem Bild. */
export const BILDHINWEISE: Record<string, Text> = {
  ceres: GESTALTET, eris: GESTALTET, haumea: GESTALTET, makemake: GESTALTET,
  deimos: EINFARBIG, miranda: EINFARBIG, ariel: EINFARBIG, umbriel: EINFARBIG, titania: EINFARBIG, oberon: EINFARBIG,
  venus: {
    de: 'Das Bild zeigt die Karte der Oberfläche, nicht die Wolkendecke.',
    en: 'The image shows the map of the surface, not the cloud cover.',
  },
  triton: {
    de: 'Die schwarze Fläche ist nicht kartiert: Die Nordhalbkugel war beim Vorbeiflug von Voyager 2 unbeleuchtet.',
    en: 'The black area is not mapped: the northern hemisphere was unlit during the Voyager 2 flyby.',
  },
  callisto: {
    de: 'Die schwarzen Stellen sind Lücken in der verwendeten Oberflächenkarte.',
    en: 'The black patches are gaps in the surface map used.',
  },
  titan: {
    de: 'Das Bild zeigt eine Karte der Oberfläche im nahen Infrarot.',
    en: 'The image shows a near-infrared map of the surface.',
  },
};
