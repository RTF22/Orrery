import type { Body } from '../../sim/types';

export const earth: Body = {
  id: 'earth',
  parent: 'sun',
  kind: 'planet',
  orbit: {
    // JPL SSD, Approximate Positions of the Major Planets, Tabelle 1 (1800-2050)
    // https://ssd.jpl.nasa.gov/planets/approx_pos.html
    // Die Tabelle liefert für „Earth" den Erde-Mond-Schwerpunkt (EM Bary);
    // diese Elemente beschreiben nur noch die gezeichnete mittlere Bahn. Die
    // Position rechnet VSOP87 nach Meeus, Anhang III (sim/erde-vsop.ts,
    // modell: 'vsop87-erde') und liefert den Erdmittelpunkt.
    a: 1.00000261,     aDot: 0.00000562,
    e: 0.01671123,     eDot: -0.00004392,
    i: -0.00001531,    iDot: -0.01294668,
    L: 100.46457166,   LDot: 35999.37244981,
    lp: 102.93768193,  lpDot: 0.32327364,
    node: 0.0,         nodeDot: 0.0,
    frame: 'ecliptic',
    modell: 'vsop87-erde',
  },
  physical: {
    // NASA/JPL NSSDC, Earth Fact Sheet, Stand 2023 (über Webarchiv abgerufen,
    // siehe Kommentar in sun.ts zur Herkunft der Archivkopie)
    radiusKm: 6371.000,
    massKg: 5.9722e24,
    rotationPeriodH: 23.9345,
    // Pol aus dem IAU-Bericht über Rotationselemente (Archinal et al.).
    // Kontrollrechnung: Winkel zur eigenen Bahnnormale 23,44° — die Erdbahn
    // *ist* die Ekliptik, deshalb ist das zugleich die bekannte Schiefe der
    // Ekliptik (23,44°).
    pole: { raDeg: 0.00, decDeg: 90.00 },
    rotationAtEpochDeg: 0,
    // Die Drehung rechnet die Sternzeit Greenwich mit Präzession
    // (sim/erde.ts); rotationAtEpochDeg wird dafür nicht gelesen.
    rotationModell: 'erde',
    // NSSDC Earth Fact Sheet, Zeile „Geometric albedo", abgerufen 13.09.2026.
    albedo: 0.434,
  },
  appearance: {
    color: '#2a6fdb',
    // Blauer Streulichtsaum; Höhe überhöht (sichtbare Luft reicht real bis rund 100 km = 1,6 %).
    atmosphaere: { farbe: '#6fb1ff', hoehe: 0.035, staerke: 0.8 },
    // Kernschattenfarbe (Blutmond): Gestaltungswert nahe einer
    // Farbtemperatur von 2500 K, wie sie das durch die Erdatmosphäre
    // gebrochene Sonnenuntergangslicht hat (Danjon-Skala L2–L3, „dunkelrot
    // bis ziegelrot"). Linear ≈ 1,00 / 0,32 / 0,11 (Entwurf §2, §5).
    // Stärke 2: Mit dem bloßen Fülllicht (0,12) versänke das Kupferrot des
    // verfinsterten Mondes fast im Schwarz; Gestaltungswert.
    umbra: { color: '#ff9a5c', staerke: 2 },
  },
  info: { nameKey: 'body.earth.name' },
};
