/**
 * Adressen der Wissensseiten: die einzige Quelle der Slugs, gelesen von der App (Buchsymbol,
 * src/ui/wissen.ts) und vom Seitenbau (scripts/wissen-daten.ts). Deshalb ohne Importe.
 *
 * Ein Slug ist Teil einer öffentlichen Adresse und wird nach der Veröffentlichung nicht mehr
 * geändert: Der Upload löscht alte Ordner nicht, die Seite läge sonst doppelt auf dem Server.
 */
export const WISSEN_SLUGS = {
  'thema:sonnensystem': { de: 'sonnensystem', en: 'solar-system' },
  'thema:finsternis': { de: 'finsternisse', en: 'eclipses' },
  'thema:achsneigung': { de: 'achsneigung', en: 'axial-tilt' },
  'thema:gebundene-rotation': { de: 'gebundene-rotation', en: 'tidal-locking' },
  'thema:ringe': { de: 'planetenringe', en: 'planetary-rings' },
  'thema:zwergplaneten': { de: 'zwergplaneten', en: 'dwarf-planets' },
  'thema:kirkwood-luecken': { de: 'kirkwood-luecken', en: 'kirkwood-gaps' },
  'thema:bahnelemente': { de: 'bahnelemente', en: 'orbital-elements' },
  'thema:modell': { de: 'grenzen-des-modells', en: 'limits-of-the-model' },
  'objekt:sun': { de: 'sonne', en: 'sun' },
  'objekt:mercury': { de: 'merkur', en: 'mercury' },
  'objekt:venus': { de: 'venus', en: 'venus' },
  'objekt:earth': { de: 'erde', en: 'earth' },
  'objekt:mars': { de: 'mars', en: 'mars' },
  'objekt:jupiter': { de: 'jupiter', en: 'jupiter' },
  'objekt:saturn': { de: 'saturn', en: 'saturn' },
  'objekt:uranus': { de: 'uranus', en: 'uranus' },
  'objekt:neptune': { de: 'neptun', en: 'neptune' },
  'objekt:moon': { de: 'mond', en: 'moon' },
  'objekt:phobos': { de: 'phobos', en: 'phobos' },
  'objekt:deimos': { de: 'deimos', en: 'deimos' },
  'objekt:io': { de: 'io', en: 'io' },
  'objekt:europa': { de: 'europa', en: 'europa' },
  'objekt:ganymede': { de: 'ganymed', en: 'ganymede' },
  'objekt:callisto': { de: 'kallisto', en: 'callisto' },
  'objekt:mimas': { de: 'mimas', en: 'mimas' },
  'objekt:enceladus': { de: 'enceladus', en: 'enceladus' },
  'objekt:tethys': { de: 'tethys', en: 'tethys' },
  'objekt:dione': { de: 'dione', en: 'dione' },
  'objekt:rhea': { de: 'rhea', en: 'rhea' },
  'objekt:titan': { de: 'titan', en: 'titan' },
  'objekt:iapetus': { de: 'iapetus', en: 'iapetus' },
  'objekt:miranda': { de: 'miranda', en: 'miranda' },
  'objekt:ariel': { de: 'ariel', en: 'ariel' },
  'objekt:umbriel': { de: 'umbriel', en: 'umbriel' },
  'objekt:titania': { de: 'titania', en: 'titania' },
  'objekt:oberon': { de: 'oberon', en: 'oberon' },
  'objekt:triton': { de: 'triton', en: 'triton' },
  'objekt:charon': { de: 'charon', en: 'charon' },
  'objekt:ceres': { de: 'ceres', en: 'ceres' },
  'objekt:pluto': { de: 'pluto', en: 'pluto' },
  'objekt:haumea': { de: 'haumea', en: 'haumea' },
  'objekt:makemake': { de: 'makemake', en: 'makemake' },
  'objekt:eris': { de: 'eris', en: 'eris' },
} as const satisfies Record<`${'thema' | 'objekt'}:${string}`, { de: string; en: string }>;

/** Kennung einer Wissensseite, wie in den Texten. */
export type WissenKennung = keyof typeof WISSEN_SLUGS;

/**
 * Nächste Seite für Szenen und Themen ohne eigene. Szenen, die hier fehlen, führen zur Seite
 * ihres Zielkörpers. Die Themen `innerer-aufbau` und `photometrie` fehlen absichtlich: Dort
 * liegt die Seite des gezeigten Körpers näher als jedes Thema.
 */
export const WISSEN_ERSATZ: Readonly<Partial<Record<string, WissenKennung>>> = {
  'szene:systemblick': 'thema:sonnensystem',
  'szene:mondtanz': 'objekt:moon',
  'szene:saturn-ringkante': 'thema:ringe',
  'szene:ringdurchflug': 'thema:ringe',
  'szene:triton-rueckwaerts': 'objekt:triton',
  'szene:iapetus-schief': 'objekt:iapetus',
  'szene:mondfinsternis': 'thema:finsternis',
  'thema:gezeiten': 'thema:gebundene-rotation',
  'thema:resonanzen': 'thema:kirkwood-luecken',
  'thema:bezugssysteme': 'thema:modell',
  'thema:entstehung': 'thema:sonnensystem',
};
