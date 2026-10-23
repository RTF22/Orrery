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
}

export interface Einstellung {
  id: string;
  dauer: number;
  art: 'kamera' | 'szene' | 'himmel' | 'schluss';
  jdStart: number;
  tageJeSekunde: number;
  preset: 'schaubild' | 'realistisch';
  /** Patch für `display`. */
  anzeige: Record<string, boolean | number>;
  /** Bedienmoment: `true` = Oberfläche während der ganzen Einstellung, `{ bis }` = von 0 bis `bis` Sekunden. */
  oberflaeche?: true | { bis: number };
  /** Art `kamera` und `schluss`. */
  punkte?: Kamerapunkt[];
  szene?: { id: string; seed: number; startSek: number };
  /** `lupe` = Größenüberhöhung der Himmelssicht (ohne Angabe 1). */
  himmel?: { ziel: string; fovGrad: number; lupe?: number };
  /** Art `schluss`; die Variante wertet erst das Zusammensetzen aus. */
  schluss?: { variante: 'A' | 'B' };
  einblendung?: 'sichtlinie';
  /** Übergang ZU dieser Einstellung. */
  uebergang?: 'schnitt' | 'blende';
  sprechtext: Record<Sprache, string>;
  /** Text für die Stimme: dieselben Sätze, Zahlen ausgeschrieben; ohne Angabe gilt `sprechtext`. */
  aussprache?: Partial<Record<Sprache, string>>;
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
