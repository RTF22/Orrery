import { describe, it, expect } from 'vitest';
import { bodyIndex } from '../data/index';
import { EREIGNISSE, maximumUtcMs } from '../data/ereignisse';
import { dateToJd, lichtlaufzeitTage } from './time';
import { groessteFinsternis, halbschattenFenster } from './sonnenfinsternis';
import { positionAt } from './orbit';
import { ERDE_ABPLATTUNG, ERDE_AEQUATORRADIUS_KM, erdAchsenEkliptik } from './erde';
import type { Vec3 } from './types';
import {
  GEBIET_BREITE, GEBIET_HOEHE, GEBIET_RANDBREITE_KM, zelleBreiteDeg, zelleLaengeDeg, zellenIndex, markiereHalbschatten,
} from './halbschattengebiet';

const maximumJd = (kennung: string): number => {
  const e = EREIGNISSE.find((x) => x.kennung === kennung)!;
  return groessteFinsternis(bodyIndex, dateToJd(new Date(maximumUtcMs(e)))).jd;
};

/** Zahl der Zellen im Gebiet (Wert ≥ 128). */
const imGebiet = (maske: Uint8Array): number => maske.reduce((s, v) => s + (v >= 128 ? 1 : 0), 0);

const gebietUeberFenster = (kennung: string): Uint8Array => {
  const g = maximumJd(kennung);
  const f = halbschattenFenster(bodyIndex, g)!;
  const maske = new Uint8Array(GEBIET_BREITE * GEBIET_HOEHE);
  for (let m = Math.ceil(f.beginn * 1440); m <= Math.floor(f.ende * 1440); m++) markiereHalbschatten(bodyIndex, m / 1440, maske);
  return maske;
};

describe('Zellenabbildung', () => {
  it('Zeile 0 ist der Süden, Spalte 0 beginnt an −180°', () => {
    expect(zelleBreiteDeg(0)).toBeCloseTo(-90 + 90 / GEBIET_HOEHE, 9);
    expect(zelleLaengeDeg(0)).toBeCloseTo(-180 + 180 / GEBIET_BREITE, 9);
    expect(zelleLaengeDeg(GEBIET_BREITE - 1)).toBeCloseTo(180 - 180 / GEBIET_BREITE, 9);
  });
  it('zellenIndex ist die Umkehrung, auch an der Datumsgrenze', () => {
    expect(zellenIndex(zelleBreiteDeg(17), zelleLaengeDeg(300))).toBe(17 * GEBIET_BREITE + 300);
    expect(zellenIndex(0, 180)).toBe(zellenIndex(0, -180));
  });
});

describe('Halbschattengebiet 02.08.2027', () => {
  const ORTE = {
    luxor: [25.70, 32.64], tokio: [35.68, 139.69],
    madrid: [40.42, -3.70], nairobi: [-1.29, 36.82],
    longyearbyen: [78.22, 15.63], johannesburg: [-26.20, 28.05],
  } as const;
  const zelle = (o: keyof typeof ORTE): number => zellenIndex(ORTE[o][0], ORTE[o][1]);

  it('zum Maximum: Luxor im Halbschatten, Tokio (Nacht) nicht', () => {
    const maske = new Uint8Array(GEBIET_BREITE * GEBIET_HOEHE);
    markiereHalbschatten(bodyIndex, maximumJd('sofi-2027-08-02'), maske);
    expect(maske[zelle('luxor')]).toBeGreaterThanOrEqual(128);
    expect(maske[zelle('tokio')]).toBeLessThan(128);
  });

  /*
   * Gegen die NASA-Karte der Finsternis (F. Espenak, NASA/GSFC), geöffnet:
   * https://eclipse.gsfc.nasa.gov/SEplot/SEplot2001/SE2027Aug02T.GIF
   * (zugehörige Seite: https://eclipse.gsfc.nasa.gov/SEgoogle/SEgoogle2001/SE2027Aug02Tgoogle.html).
   * Die Karte ist orthografisch um den Ort der größten Finsternis (25°29,6 N,
   * 33°13,2 O) gezeichnet; die äußerste hellblaue Linie ist die Grenze der
   * partiellen Sichtbarkeit (Größe 0). Orte, im Kartenbild nachgemessen:
   * innerhalb, weit mehr als 5° von der Grenze entfernt: Luxor (25,70 N, 32,64 O),
   *   Madrid (40,42 N, 3,70 W), Nairobi (1,29 S, 36,82 O);
   * außerhalb, mehr als 5° von der Grenze entfernt: Longyearbyen (78,22 N, 15,63 O,
   *   nördlich der Nordgrenze) und Johannesburg (26,20 S, 28,05 O, südlich der
   *   Südgrenze, die dort durch Namibia und Mosambik läuft).
   */
  it('ganzes Fenster: innen gesetzt, außen nicht (NASA-Karte)', () => {
    const maske = gebietUeberFenster('sofi-2027-08-02');
    for (const o of ['luxor', 'madrid', 'nairobi'] as const) expect(maske[zelle(o)], o).toBeGreaterThanOrEqual(128);
    for (const o of ['longyearbyen', 'johannesburg'] as const) expect(maske[zelle(o)], o).toBeLessThan(128);
  });

  it('Gegenrechnung aus Winkelabständen der Scheiben, 300 verteilte Zellen', () => {
    const jd = maximumJd('sofi-2027-08-02');
    const maske = new Uint8Array(GEBIET_BREITE * GEBIET_HOEHE);
    markiereHalbschatten(bodyIndex, jd, maske);

    const sub = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
    const dot = (a: Vec3, b: Vec3): number => a.x * b.x + a.y * b.y + a.z * b.z;
    const len = (a: Vec3): number => Math.hypot(a.x, a.y, a.z);
    const erde = positionAt('earth', bodyIndex, jd);
    const mondJetzt = positionAt('moon', bodyIndex, jd);
    const mond = positionAt('moon', bodyIndex, jd - lichtlaufzeitTage(len(sub(mondJetzt, erde))));
    const rSonne = bodyIndex['sun']!.physical.radiusKm;
    const rMond = bodyIndex['moon']!.physical.radiusKm;
    const ax = erdAchsenEkliptik(jd);
    const e2 = ERDE_ABPLATTUNG * (2 - ERDE_ABPLATTUNG);
    const mix = (v: number[]): Vec3 => ({
      x: v[0]! * ax.nullmeridian.x + v[1]! * ax.osten.x + v[2]! * ax.nordpol.x,
      y: v[0]! * ax.nullmeridian.y + v[1]! * ax.osten.y + v[2]! * ax.nordpol.y,
      z: v[0]! * ax.nullmeridian.z + v[1]! * ax.osten.z + v[2]! * ax.nordpol.z,
    });

    let innen = 0;
    let aussen = 0;
    let geprueft = 0;
    for (let n = 0; n < 300; n++) {
      const z = (n * 437 + 11) % (GEBIET_BREITE * GEBIET_HOEHE);
      const j = Math.floor(z / GEBIET_BREITE);
      const i = z % GEBIET_BREITE;
      const phi = (zelleBreiteDeg(j) * Math.PI) / 180;
      const lam = (zelleLaengeDeg(i) * Math.PI) / 180;
      const N = ERDE_AEQUATORRADIUS_KM / Math.sqrt(1 - e2 * Math.sin(phi) ** 2);
      const f = mix([N * Math.cos(phi) * Math.cos(lam), N * Math.cos(phi) * Math.sin(lam), N * (1 - e2) * Math.sin(phi)]);
      const normal = mix([Math.cos(phi) * Math.cos(lam), Math.cos(phi) * Math.sin(lam), Math.sin(phi)]);
      const p: Vec3 = { x: erde.x + f.x, y: erde.y + f.y, z: erde.z + f.z };
      const zurSonne: Vec3 = { x: -p.x, y: -p.y, z: -p.z };
      const zumMond = sub(mond, p);
      const dSonne = len(zurSonne);
      const dMond = len(zumMond);
      const abstand = Math.acos(dot(zurSonne, zumMond) / (dSonne * dMond));
      const radien = Math.asin(rSonne / dSonne) + Math.asin(rMond / dMond);
      const hoehe = dot(normal, zurSonne) / dSonne; // Sinus der Sonnenhöhe
      if (Math.abs(abstand - radien) < 1e-4 || Math.abs(hoehe) < 1e-4) continue; // Zellen am Rand ausnehmen
      geprueft++;
      const erwartet = abstand < radien && hoehe > 0;
      expect(maske[z]! >= 128, `Zelle ${z} (${zelleBreiteDeg(j).toFixed(2)}, ${zelleLaengeDeg(i).toFixed(2)})`).toBe(erwartet);
      if (erwartet) innen++;
      else aussen++;
    }
    expect(geprueft).toBeGreaterThan(280);
    expect(innen).toBeGreaterThanOrEqual(10);
    expect(aussen).toBeGreaterThanOrEqual(10);
  });
});

describe('weitere Fälle', () => {
  it('rein partielle Finsternis: mindestens 1 000 Zellen über das Fenster', () => {
    const e = EREIGNISSE.find((x) => x.art === 'sonne-partiell')!;
    const maske = gebietUeberFenster(e.kennung);
    expect(imGebiet(maske)).toBeGreaterThanOrEqual(1000);
  });

  it('kein Neumond: keine Zelle gesetzt, Rückgabe 0', () => {
    const maske = new Uint8Array(GEBIET_BREITE * GEBIET_HOEHE);
    expect(markiereHalbschatten(bodyIndex, 2461619.92121 + 14, maske)).toBe(0);
    expect(maske.some((v) => v > 0)).toBe(false);
  });

  it('Rückgabewert zählt nur neu gesetzte Zellen', () => {
    const jd = maximumJd('sofi-2027-08-02');
    const maske = new Uint8Array(GEBIET_BREITE * GEBIET_HOEHE);
    const erster = markiereHalbschatten(bodyIndex, jd, maske);
    expect(erster).toBeGreaterThan(1000);
    expect(imGebiet(maske)).toBe(erster);
    expect(markiereHalbschatten(bodyIndex, jd, maske)).toBe(0);
  });

  it('Laufzeit je Aufruf am Maximum unter 100 ms (grobe Schranke)', () => {
    const jd = maximumJd('sofi-2027-08-02');
    markiereHalbschatten(bodyIndex, jd, new Uint8Array(GEBIET_BREITE * GEBIET_HOEHE)); // Tafel aufbauen
    const t0 = performance.now();
    for (let n = 0; n < 20; n++) markiereHalbschatten(bodyIndex, jd, new Uint8Array(GEBIET_BREITE * GEBIET_HOEHE));
    const ms = (performance.now() - t0) / 20;
    expect(ms).toBeLessThan(100);
  });

  it('Abstandsfeld: steigt zum Inneren, Maximum 255 am Zentralpunkt, 0 weit außen', () => {
    const jd = maximumJd('sofi-2027-08-02');
    const maske = new Uint8Array(GEBIET_BREITE * GEBIET_HOEHE);
    markiereHalbschatten(bodyIndex, jd, maske);
    // Zentralpunkt der größten Finsternis (NASA): 25,49 N, 33,22 O.
    const mitte = maske[zellenIndex(25.49, 33.22)]!;
    expect(mitte).toBe(255);
    // Entlang des Meridians nach Norden: Werte fallen monoton, erst ≥ 128, dann < 128, am Ende 0.
    const j0 = Math.floor(((25.49 + 90) / 180) * GEBIET_HOEHE);
    const i0 = zellenIndex(25.49, 33.22) % GEBIET_BREITE;
    let letzter = 255;
    let randGefunden = false;
    for (let j = j0; j < GEBIET_HOEHE; j++) {
      const v = maske[j * GEBIET_BREITE + i0]!;
      expect(v, `Zeile ${j}`).toBeLessThanOrEqual(letzter);
      if (v < 128) randGefunden = true;
      letzter = v;
    }
    expect(randGefunden).toBe(true);
    expect(letzter).toBe(0);
    // Rand weit nördlich (Longyearbyen) liegt außerhalb des Bandes: 0.
    expect(maske[zellenIndex(78.22, 15.63)]).toBe(0);
    expect(GEBIET_RANDBREITE_KM).toBeGreaterThan(0);
  });

  it('Vereinigung über die Zeit: Höchstwert je Zelle, nichts sinkt', () => {
    const jd = maximumJd('sofi-2027-08-02');
    const a = new Uint8Array(GEBIET_BREITE * GEBIET_HOEHE);
    const b = new Uint8Array(GEBIET_BREITE * GEBIET_HOEHE);
    markiereHalbschatten(bodyIndex, jd - 1 / 24, a);
    markiereHalbschatten(bodyIndex, jd + 1 / 24, b);
    const beide = Uint8Array.from(a);
    markiereHalbschatten(bodyIndex, jd + 1 / 24, beide);
    for (let z = 0; z < beide.length; z++) expect(beide[z]).toBe(Math.max(a[z]!, b[z]!));
  });

  it('wirft bei falscher Maskenlänge mit klarer Meldung', () => {
    expect(() => markiereHalbschatten(bodyIndex, maximumJd('sofi-2027-08-02'), new Uint8Array(10)))
      .toThrow(/Maske muss 131072 Zellen haben/);
  });
});
