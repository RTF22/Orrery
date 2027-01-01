/**
 * Datenformat des Drehbuchs für die Promo-Videos. Reine Typen und
 * Hilfsfunktionen ohne Importe (Node lädt die Datei später direkt).
 */
export type Sprache = 'de' | 'en';

/** Dauer einer Blende in Sekunden; die Einstellungen überlappen um diese Zeit. */
export const BLENDE_SEK = 1;

export interface Kamerapunkt {
  /** Sekunden seit Beginn der Einstellung. */
  t: number;
  ziel: string;
  /** Abstand in dargestellten Radien des Ziels. */
  radien?: number;
  /** Abstand in km (statt `radien`). */
  distanzKm?: number;
  azGrad: number;
  elGrad: number;
  /** `sonne`: `azGrad` zählt ab der Richtung zur Sonne; `absolut`: ekliptikal. */
  bezug: 'sonne' | 'absolut';
}

export interface Bildtext {
  von: number;
  bis: number;
  text: Record<Sprache, string>;
  ort: 'oben' | 'mitte' | 'unten';
  /** Schriftgröße als Vielfaches der üblichen (ohne Angabe 1). */
  groesse?: number;
  /** Zweite Zeile unter einem gleichzeitigen Bildtext desselben Orts. */
  zeile?: 2;
  /** Mitte des Texts als Anteil der Bildhöhe; ersetzt dann `ort`. */
  y?: number;
}

/** Uhrzeit (UTC als JD) bei `t` Sekunden seit Beginn der Einstellung. */
export interface Zeitpunkt { t: number; jd: number }

/**
 * Blick vom Boden bei `t`: senkrechter Bildwinkel, Platz der Sonne (−1 unten bis 1 oben) und Sonnenfilter (0 bis 1).
 * `glut` färbt das Bild wie eine lange Brennweite bei Sonnenuntergang (0 bis 1, ohne Angabe 0).
 */
export interface Blickpunkt { t: number; fovGrad: number; sonneY: number; filter: number; glut?: number }

export interface BodenAngaben {
  /** Kennung aus `src/data/ereignisse.ts`. */
  kennung: string;
  ort: { breiteDeg: number; laengeDeg: number };
  /** Streng steigend; dazwischen verläuft die Zeit monoton und ohne Knick. */
  zeit: Zeitpunkt[];
  blick: Blickpunkt[];
  /** Die Kamera steht still und blickt dorthin, wo die Sonne zu dieser Zeit steht (ohne Angabe folgt sie ihr). */
  festJd?: number;
  /** Laufende Uhr im Bild: Ortsname und Stunden vor UTC; `bis` blendet sie nach so vielen Sekunden aus. */
  uhr?: { name: Record<Sprache, string>; stunden: number; bis?: number };
}

/**
 * Zeichnung über dem Bild: Sichtlinie Erde → Mars, Erdachse, Namen aller Galileischen Monde oder nur Kallisto,
 * erdzugewandte Seite des Mondes, Zeiger Sonne → Erde in der Draufsicht, Namen von Jupiter und Mars am Himmel.
 */
export type Einblendung =
  | 'sichtlinie' | 'erdachse' | 'monde' | 'kallisto' | 'mondseite' | 'zeiger' | 'planetennamen'
  // Themen-Shorts (`einblendungen-themen.ts`): Venus in der Draufsicht, am Morgenhimmel und im Fernrohr.
  | 'venuspendel' | 'venusnacht' | 'venusmorgen' | 'venusscheibe'
  // Ceres: Spur am Himmel 1801, Draufsicht 1801 und heute.
  | 'ceresspur' | 'ceresbahn' | 'ceresheute'
  // Jupitermonde (`einblendungen-jupiter.ts`): Schatten auf der Scheibe und aus der Nähe, Draufsichten, Bahnen, Io.
  | 'jupiterschatten' | 'finsternisort' | 'mondtakt' | 'mondbahnen' | 'mondschatten' | 'iokurve' | 'iofernrohr'
  // Mars-Woche (`einblendungen-mars.ts`): Spur vor den Sternen, Überholen in der Draufsicht, Muster um die Erde.
  | 'marsspur' | 'marsueberholt' | 'musterfrage' | 'musterfest' | 'musterjahre' | 'musterwahr' | 'musterjetzt'
  // Kapitel „Größe“ (`einblendungen-groesse.ts`): Märchen, wahre Größe, Kette, Fernrohr, heller Mars.
  | 'groessefrage' | 'groessenein' | 'groessevergleich' | 'groessefernrohr' | 'groessehell'
  // Woche der Riesen (`einblendungen-riesen*.ts`): Encke, Uranusnacht, Neptun 1613, Triton, Neptun und Pluto,
  // Voyager und Platzhalter.
  | 'enckefrage' | 'enckebahn' | 'enckeschweif' | 'enckejetzt'
  | 'nachtfrage' | 'nachtachse' | 'nachtpol' | 'nachtjetzt'
  | 'tritonfrage' | 'tritonrichtung' | 'tritonherkunft' | 'tritonende' | 'stossfrage' | 'stossbahnen' | 'stossseite' | 'stosstakt'
  | 'riesenvoyager' | 'riesenneptun' | 'riesenweit' | 'riesenkurz' | 'riesenmehr'
  | 'galfrage' | 'galnacht' | 'galbewegt' | 'galentdeckt'
  | 'febstart' | 'febmerkur' | 'febjupiter' | 'febmars' | 'febmond' | 'febmehr'
  // Kapitel „Phobos“ (`einblendungen-phobos.ts`): Überholen in der Draufsicht und Flughöhe.
  | 'phobosuhr' | 'phobosnah'
  // Kapitel „Startfenster“ (`einblendungen-fenster.ts`): Draufsicht mit Beispielbahn.
  | 'fensterfrage' | 'fensterbahn' | 'fensterziel' | 'fenstertakt'
  // Kapitel „Erdblick“ (`einblendungen-erdblick.ts`): Marsabend und Fernrohr.
  | 'erdblickfrage' | 'erdblickabend' | 'erdblickmond' | 'erdblicksichel' | 'erdblickalle'
  // Mond-Woche: Anfang und Schluss (`einblendungen-mond.ts`).
  | 'mondzwei' | 'mondbahn' | 'mondvoll' | 'mondneu' | 'mondkurz' | 'mondort' | 'mondaufgang'
  | 'superfrage' | 'supervergleich' | 'superhell' | 'superaufgang' | 'supertaeuschung'
  | 'naeheheute' | 'naehezahl' | 'naehegezeiten' | 'naeheweg'
  | 'winterfrage' | 'wintersonne' | 'wintergegenueber' | 'winterhoehe'
  | 'nebenfrage' | 'nebenjupiter' | 'nebenweit' | 'nebenmonde' | 'nebentaeglich'
  // Kapitel „Planetenreihe“ (`einblendungen-mond-reihe.ts`).
  | 'reihefrage' | 'reihelegen' | 'reihefern' | 'reihenah'
  // Kapitel „Vollmond ohne Finsternis“ (`einblendungen-mond-vollmond.ts`).
  | 'vollmondfrage' | 'vollmondschatten' | 'vollmondneigung' | 'vollmondjanuar' | 'vollmondknoten';

/** Ein Weg über eine Wissensseite; Zeiten in Sekunden seit Beginn der Einstellung. */
export interface WebseitenAngaben {
  /** Adresse unter `wissen/`, z. B. `de/io/`. */
  pfad: Record<Sprache, string>;
  /** Breite des Fensters in CSS-Pixeln; unter 600 wie auf dem Handy. */
  breite: number;
  /** Die Oberkante des Fensters liegt `versatz` CSS-Pixel unter dem Element `sel` (leer: Seitenanfang). */
  weg: { t: number; sel: string; versatz: number }[];
  /** Mauszeiger; `dx`/`dy` sind Anteile des Elements, bei leerem `sel` des Fensters. */
  zeiger?: { t: number; sel: string; dx: number; dy: number }[];
  klicks?: { t: number; sel: string }[];
  /** Vor der Aufnahme geklickt, damit eine Einstellung mitten in der Bedienung beginnt. */
  vorab?: string[];
  /** Die Seite liest gerade diesen Abschnitt vor; er beginnt, wenn im Film die Stimme einsetzt. */
  vorlesenAb?: 2;
  /** Goldenes Schild mittig im Bild; `hoehe` ist der Abstand seiner Mitte vom oberen Rand (0 bis 1). */
  schild?: { text: string; hoehe: number };
  /** So lange laufen die Animationen der Seite schon, wenn die Einstellung beginnt. */
  vorlaufSek?: number;
}

export interface Einstellung {
  id: string;
  dauer: number;
  art: 'kamera' | 'szene' | 'himmel' | 'schluss' | 'boden' | 'webseite';
  jdStart: number;
  tageJeSekunde: number;
  preset: 'schaubild' | 'realistisch';
  /** Patch für `display`. */
  anzeige: Record<string, boolean | number>;
  /** Bedienmoment: `true` = Oberfläche während der ganzen Einstellung, `{ bis }` = von 0 bis `bis` Sekunden. */
  oberflaeche?: true | { bis: number };
  /** Art `kamera` und `schluss`. */
  punkte?: Kamerapunkt[];
  /**
   * Pixelfaktor der 3D-Leinwand in der Endfassung (ohne Angabe die volle Überabtastung). Bahnlinien sind
   * immer einen Leinwandpixel breit und verblassen sonst; ein kleinerer Faktor macht sie breiter.
   */
  leinwand?: number;
  /** `zoom` vergrößert das Bild der Szene nur im Video, vom ersten zum zweiten Faktor (ohne Angabe 1). */
  szene?: { id: string; seed: number; startSek: number; zoom?: readonly [number, number] };
  /**
   * `lupe` = Größenüberhöhung der Himmelssicht (ohne Angabe 1). Ohne `nachfuehren` steht der Blick fest auf
   * der Richtung zur Mitte der Einstellung; mit `nachfuehren` folgt er je Bild ohne Dämpfung dem Ziel
   * (mit `ziel2` der Mitte zwischen beiden). `fovBis` zoomt im Zeitfenster `zoomSek` dorthin.
   */
  himmel?: {
    ziel: string; fovGrad: number; lupe?: number;
    nachfuehren?: boolean; ziel2?: string; fovBis?: number; zoomSek?: readonly [number, number];
    /** Fester Blick in diese Richtung (ekliptikal, Grad) statt auf das Ziel. */
    richtung?: { laengeDeg: number; breiteDeg: number };
  };
  /** Art `himmel`: zweigeteiltes Bild. Oben gilt die Einstellung, unten dieses Ziel zu dieser Uhrzeit, gleicher Bildwinkel. */
  unten?: { ziel: string; jdStart: number; fovGrad?: number; fovBis?: number };
  /**
   * Zu `unten`: Oberkante des Ausschnitts je Hälfte als Anteil der vollen Bildhöhe (ohne Angabe liegt das
   * Ziel bei 270 von 480 Zeilen) und ob eine feine Linie die Hälften trennt.
   */
  teilung?: { oben: number; unten: number; linie: boolean };
  /** Uhr mit eigenem Verlauf (samt Halten) statt `jdStart` und `tageJeSekunde`. */
  zeit?: Zeitpunkt[];
  /** Verschiebt das Bild um diesen Anteil der Höhe nach unten, vom ersten zum zweiten Wert (wie `zoomSek`). */
  versatzY?: readonly [number, number];
  /** Nur diese Körper zeigen (ohne Angabe alle). */
  sichtbar?: readonly string[];
  /** Art `boden`: Sonnenfinsternis vom Boden; Uhrzeit und Blick stehen hier, nicht in `jdStart`. */
  boden?: BodenAngaben;
  /** Art `schluss`; die Variante wertet erst das Zusammensetzen aus. */
  schluss?: { variante: 'A' | 'B' };
  /** Art `webseite`: Aufnahme einer gebauten Wissensseite (`seitenaufnahme.ts`). */
  webseite?: WebseitenAngaben;
  einblendung?: Einblendung;
  /** Übergang ZU dieser Einstellung. */
  uebergang?: 'schnitt' | 'blende';
  sprechtext: Record<Sprache, string>;
  /** Text für die Stimme: dieselben Sätze, Zahlen ausgeschrieben; ohne Angabe gilt `sprechtext`. */
  aussprache?: Partial<Record<Sprache, string>>;
  /** Die Stimme kommt aus der Vorlese-Aufnahme dieser Wissensseite (`seitenton.ts`); `abschnitt` 0 ist die Überschrift, 2 der erste Absatz. */
  seite?: { name: Record<Sprache, string>; abschnitt: 0 | 2 };
  /** Beginnt hier ein Kapitel der Beschreibung? Titel je Sprache. */
  kapitel?: Record<Sprache, string>;
  bildtexte?: Bildtext[];
  /** Pfade relativ zu `src/data/texte/de/`. */
  quellen: string[];
}

export interface Drehbuch {
  id: string;
  breite: number;
  hoehe: number;
  fps: number;
  einstellungen: Einstellung[];
  /** Vor- und Nachlauf der Stimme je Einstellung in Sekunden; ohne Angabe gilt die Vorgabe aus `ton.ts`. */
  ton?: { vorlauf: number; nachlauf: number };
}

/** Startzeit jeder Einstellung im fertigen Film; eine Blende überlappt um BLENDE_SEK. */
export function startzeiten(d: Drehbuch): number[] {
  const starts: number[] = [];
  let ende = 0;
  for (const e of d.einstellungen) {
    const start = starts.length > 0 && e.uebergang === 'blende' ? ende - BLENDE_SEK : ende;
    starts.push(start);
    ende = start + e.dauer;
  }
  return starts;
}

export function gesamtdauer(d: Drehbuch): number {
  const starts = startzeiten(d);
  let ende = 0;
  d.einstellungen.forEach((e, i) => { ende = Math.max(ende, (starts[i] ?? 0) + e.dauer); });
  return ende;
}

/** Ist die Oberfläche zur lokalen Zeit `lokal` (Sekunden seit Beginn der Einstellung) sichtbar? `bis` gilt exklusiv. */
export function oberflaecheSichtbar(e: Einstellung, lokal: number): boolean {
  if (e.oberflaeche === undefined) return false;
  if (e.oberflaeche === true) return true;
  return lokal < e.oberflaeche.bis;
}

/** Ist die Oberfläche im zuletzt gerenderten Bild sichtbar? Maßgeblich für die Nachprüfung nach der Einstellung (auch bei Teilläufen). */
export function oberflaecheImLetztenBild(e: Einstellung, bilder: number, fps: number): boolean {
  return oberflaecheSichtbar(e, bilder <= 0 ? 0 : (bilder - 1) / fps);
}

/** Zeit für den Sprechtext der Einstellung `i`: `dauer`, abzüglich der Blende, wenn die nächste Einstellung mit Blende beginnt. */
export function sprechzeit(d: Drehbuch, i: number): number {
  const e = d.einstellungen[i];
  if (!e) throw new Error(`Einstellung ${i} fehlt`);
  return d.einstellungen[i + 1]?.uebergang === 'blende' ? e.dauer - BLENDE_SEK : e.dauer;
}

/** Text für die Stimme: `aussprache` der Sprache, sonst der `sprechtext`. */
export function sprechfassung(e: Einstellung, sprache: Sprache): string {
  return e.aussprache?.[sprache] ?? e.sprechtext[sprache];
}

/** Geschätzte Sprechdauer in Sekunden. */
export function sprechdauer(text: string, woerterJeMinute = 130): number {
  const woerter = text.trim().split(/\s+/).filter((w) => w.length > 0).length;
  return woerter / woerterJeMinute * 60;
}

export function bilderZahl(e: Einstellung, fps: number): number {
  return Math.round(e.dauer * fps);
}

/** Uhrzeit bei `t`: monotoner kubischer Verlauf (Fritsch und Carlson) durch die Zeitpunkte, außerhalb geklemmt. */
export function jdBei(zeit: Zeitpunkt[], t: number): number {
  const erster = zeit[0];
  const letzter = zeit[zeit.length - 1];
  if (!erster || !letzter) throw new Error('Keine Zeitpunkte');
  if (t <= erster.t) return erster.jd;
  if (t >= letzter.t) return letzter.jd;
  // Tage ab dem ersten Punkt: JD selbst hat für Sekundenbruchteile wenig Stellen übrig.
  const y = zeit.map((p) => p.jd - erster.jd);
  const m = zeit.slice(1).map((p, i) => (y[i + 1]! - y[i]!) / (p.t - zeit[i]!.t));
  const steigung = zeit.map((_, i) => {
    const a = m[i - 1];
    const b = m[i];
    if (a === undefined || b === undefined) return (a ?? b)!;
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
  let i = 0;
  while (t >= zeit[i + 1]!.t) i++;
  const h = zeit[i + 1]!.t - zeit[i]!.t;
  const u = (t - zeit[i]!.t) / h;
  return erster.jd + (2 * u ** 3 - 3 * u ** 2 + 1) * y[i]! + (u ** 3 - 2 * u ** 2 + u) * h * steigung[i]!
    + (3 * u ** 2 - 2 * u ** 3) * y[i + 1]! + (u ** 3 - u ** 2) * h * steigung[i + 1]!;
}

/** Ortszeit `HH:MM` zu einer Uhrzeit in UTC. */
export function ortszeit(jd: number, stunden: number): string {
  const minuten = Math.floor((jd + 0.5 + stunden / 24) % 1 * 1440 + 1e-6);
  const zwei = (n: number): string => String(n).padStart(2, '0');
  return `${zwei(Math.floor(minuten / 60) % 24)}:${zwei(minuten % 60)}`;
}
