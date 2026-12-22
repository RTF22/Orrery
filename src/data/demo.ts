/** Wert am Beginn und am Ende einer Station; dazwischen läuft er gleichmäßig. */
export type Paar = readonly [beginn: number, ende: number];

/**
 * Eine Station der Demo: ein langsamer Bogen der Kamera um einen Körper.
 * Alle Winkel in Grad. Gerechnet wird in render/camera/demofahrt.ts.
 */
export interface DemoStation {
  /** Körper, um den die Kamera läuft. */
  id: string;
  /** Der Abstand zählt in dargestellten Neptunabständen statt in Körperradien: Blick auf das ganze System. */
  system?: true;
  /** Die Höhe zählt ab der Ringebene statt ab der Ekliptik. */
  ring?: true;
  /** Abstand zum Mittelpunkt in dargestellten Radien. */
  abstand: Paar;
  hoehe: Paar;
  /** Winkel zur Sonnenrichtung: 0 voll beleuchtet, 180 Gegenlicht; bei der Sonne ab der x-Achse. */
  azimut: Paar;
  /** Blick neben den Körper: positiv rückt ihn nach rechts … */
  seite: Paar;
  /** … und nach unten. */
  neigung: Paar;
  dauerSek: number;
  tageProSek: number;
  /** Deckkraft der Bahnlinien. */
  bahnen: 0 | 1;
}

/** Reihenfolge der Fahrt; nach der letzten Station beginnt sie von vorn. */
export const DEMO_STATIONEN: readonly DemoStation[] = [
  {
    // Sonnenaufgang über der Nachtseite.
    id: 'earth', abstand: [1.85, 3.0], hoehe: [12, 20], azimut: [149, 62], seite: [-7, 3], neigung: [9, 0],
    dauerSek: 24, tageProSek: 0.008, bahnen: 0,
  },
  {
    id: 'mars', abstand: [2.5, 1.75], hoehe: [12, -5], azimut: [-98, -42], seite: [6, 9], neigung: [2, 5],
    dauerSek: 15, tageProSek: 0.01, bahnen: 0,
  },
  {
    id: 'jupiter', abstand: [4.2, 1.9], hoehe: [5, 1], azimut: [88, 34], seite: [3, 10], neigung: [0, -3],
    dauerSek: 18, tageProSek: 0.012, bahnen: 0,
  },
  {
    // Dicht über der Ringebene.
    id: 'saturn', ring: true, abstand: [5.4, 2.75], hoehe: [17, 3], azimut: [24, 96], seite: [0, -6], neigung: [0, 3],
    dauerSek: 24, tageProSek: 0.012, bahnen: 0,
  },
  {
    id: 'neptune', abstand: [3.6, 2.2], hoehe: [-10, 8], azimut: [-104, -58], seite: [-4, -9], neigung: [0, 4],
    dauerSek: 14, tageProSek: 0.015, bahnen: 0,
  },
  {
    // Das ganze System mit Bahnlinien.
    id: 'sun', system: true, abstand: [1.25, 0.8], hoehe: [14, 48], azimut: [0, 34], seite: [0, 0], neigung: [0, 0],
    dauerSek: 20, tageProSek: 1.5, bahnen: 1,
  },
];
