export interface Vec3 { x: number; y: number; z: number }

/** Bahnelemente zur Epoche J2000 samt säkularen Raten (pro julianischem Jahrhundert). */
export interface OrbitElements {
  a: number;    aDot: number;     // große Halbachse [AE]
  e: number;    eDot: number;     // Exzentrizität [-]
  i: number;    iDot: number;     // Inklination [Grad]
  L: number;    LDot: number;     // mittlere Länge [Grad]
  lp: number;   lpDot: number;    // Länge des Perihels [Grad]
  node: number; nodeDot: number;  // Länge des aufsteigenden Knotens [Grad]
  /** Bezugsebene: Ekliptik J2000 oder Äquatorebene des Mutterkörpers. */
  frame: 'ecliptic' | 'parentEquator';
  /**
   * Rechenverfahren der Position. Fehlt es, gilt die Kepler-Bahn aus den
   * Elementen. 'meeus47': geozentrischer Mond nach Meeus Kap. 47 (sim/mond.ts);
   * die Elemente bleiben dann die mittlere Bahn für die gezeichnete Bahnlinie.
   * 'vsop87-erde': heliozentrische Erde nach VSOP87 (sim/erde-vsop.ts); die
   * Elemente bleiben die mittlere Bahn für die Bahnlinie.
   */
  modell?: 'meeus47' | 'vsop87-erde';
}

export interface PhysicalData {
  radiusKm: number;
  massKg: number;
  /** Siderische Rotationsperiode in Stunden; negativ bei retrograder Rotation. */
  rotationPeriodH: number;
  /**
   * Nordpolrichtung in äquatorialen Koordinaten J2000 (IAU-Bericht über
   * Rotationselemente). Aus ihr folgen Achsneigung, Ringebene und die
   * Bezugsebene der Monde — deshalb steht hier der Pol und nicht die
   * Neigung: Die Neigung sagt, wie stark die Achse steht, nicht wohin.
   */
  pole: { raDeg: number; decDeg: number };
  /** Rotationsphase zur Epoche J2000 in Grad. */
  rotationAtEpochDeg: number;
  /**
   * Rechenverfahren der Drehung. Fehlt es, gilt die gleichförmige Drehung aus
   * rotationPeriodH und rotationAtEpochDeg. 'erde': Sternzeit Greenwich mit
   * Präzession (sim/erde.ts, greenwichWinkelRad für `rotationAt`; die Darstellung
   * richtet die Erde über `erdQuaternion` aus); rotationPeriodH bleibt für
   * die Datenzeile im Infopanel, rotationAtEpochDeg wird nicht gelesen.
   */
  rotationModell?: 'erde';
  /**
   * Geometrische Albedo im V-Band, dimensionslos. Quelle je Datensatz im
   * Kommentar. Sie wird in render/bodies.ts als Normalalbedo der
   * Lambert-Fläche verwendet: Die Albedo-Textur wird beim Laden so
   * skaliert, dass ihre mittlere lineare Reflexion diesem Wert entspricht —
   * die Karten sind kontrastnormierte Mosaike, keine Reflexionskarten. Die
   * geometrische Albedo enthält den Oppositionseffekt und kann über 1
   * liegen; sie wird nicht abgeschnitten (dokumentierte Vereinfachung, siehe
   * docs/superpowers/specs/2026-09-13-zielbelichtung-albedo-design.md,
   * Abschnitt 4.1). Die Sonne trägt das Feld nicht — sie leuchtet selbst.
   */
  albedo?: number;
}

export interface Appearance {
  /** Fallback-Farbe sowie Farbe von Marker und Bahnlinie. */
  color: string;
  /**
   * Schimmer am Rand (render/atmosphaeren.ts): `farbe` als sRGB-Hex, `hoehe` als
   * Anteil des Körperradius, `staerke` als Helligkeit relativ zum gemeinsamen
   * Bezugswert dort. Gestaltungswerte: Bei Erde, Venus und Mars ist die Höhe
   * überhöht, maßstäblich wäre die Lufthülle der Erde nur gut ein Prozent des
   * Radius dick und im Bild kaum zu sehen. Bei Titan ist sie es nicht.
   */
  atmosphaere?: { farbe: string; hoehe: number; staerke: number };
  /**
   * Ringsystem. `texture` ist ein radialer Streifen (u = 0 Innenkante,
   * u = 1 Außenkante) oder leer. `profil` beschreibt die Ringe als Daten,
   * aus denen render/ringProfil.ts den Streifen selbst rechnet — für
   * Systeme ohne freie Bildquelle (Uranus). Ist beides gesetzt, gewinnt die
   * Bilddatei.
   */
  rings?: { innerKm: number; outerKm: number; texture: string; profil?: RingBand[] };
  /**
   * Färbung des Kernschattens (Blutmond), sRGB-Hex wie `color`. Nur gesetzt,
   * wo eine Atmosphäre das durchtretende Sonnenlicht nachweisbar rötet
   * (Entwurf docs/superpowers/specs/2026-09-13-schatten-design.md, §2
   * „Blutmond" und §5 „Datenkatalog"); Körper ohne Eintrag färben ihren
   * Kernschatten neutral (render/shadows.ts, kernschattenFarbeLinear).
   * `staerke` vervielfacht darin das Fülllicht der Nachtseite: Das durch die
   * Atmosphäre gebrochene Sonnenlicht hellt den Kernschatten eigens auf.
   */
  umbra?: { color: string; staerke: number };
}

/**
 * Ein Ring als Messgröße: Mittelradius, Breite und normale optische Tiefe,
 * wie sie der PDS Ring-Moon Systems Node tabelliert. `art` trennt die
 * schmalen, dichten Ringe (Breite wenige Kilometer, τ um 0,3 bis 2) von den
 * breiten, diffusen Staubkomponenten (Breite Tausende Kilometer, τ um 0,005).
 */
export interface RingBand {
  name: string;
  radiusKm: number;
  widthKm: number;
  opticalDepth: number;
  art: 'schmal' | 'breit';
}

export interface Body {
  id: string;
  parent: string | null;
  kind: 'star' | 'planet' | 'moon' | 'dwarf';
  /** null genau dann, wenn der Körper im Ursprung ruht (die Sonne). */
  orbit: OrbitElements | null;
  /**
   * Die Bahnelemente beschreiben den gemeinsamen Schwerpunkt mit diesem
   * Trabanten (die JPL-Tafel führt für „Earth“ das Erde-Mond-Baryzentrum; die
   * Erde selbst rechnet seit VSOP87 den Mittelpunkt direkt und nutzt das nicht).
   * positionAt zieht dann den Massenanteil des Trabanten ab und liefert den
   * Körpermittelpunkt.
   */
  schwerpunktMit?: string;
  physical: PhysicalData;
  appearance: Appearance;
  info: { nameKey: string };
}

export type BodyIndex = Record<string, Body>;
