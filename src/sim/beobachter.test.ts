import { describe, it, expect } from 'vitest';
import { bodyIndex } from '../data/index';
import { EREIGNISSE, istSonnenfinsternis, maximumUtcMs } from '../data/ereignisse';
import {
  bedeckterAnteil, beobachte, besterOrt, kontakte, richtungAmOrt, PARTIELL_SONNENHOEHE_DEG,
} from './beobachter';
import { dateToJd } from './time';

const jdZu = (iso: string): number => dateToJd(new Date(iso));

/**
 * NASA GSFC, Bahntafeln von Fred Espenak (https://eclipse.gsfc.nasa.gov/SEpath/SEpath2001/,
 * Zeilen „Greatest Eclipse“): Zeit (UT), Ort, Sonnenhöhe, Azimut und Dauer auf der Zentrallinie.
 */
const KANON = [
  { ut: '2024-04-08T18:17:18Z', breite: 25.287, laenge: -104.138, hoehe: 69.8, azimut: 149.4, dauer: 268.1 },
  { ut: '2026-02-17T12:11:54Z', breite: -64.717, laenge: 86.753, hoehe: 12.3, azimut: 268.2, dauer: 139.6 },
  { ut: '2026-08-12T17:45:54Z', breite: 65.225, laenge: -25.228, hoehe: 25.8, azimut: 248.4, dauer: 138.2 },
  { ut: '2027-02-06T15:59:36Z', breite: -31.303, laenge: -48.468, hoehe: 72.7, azimut: 333.5, dauer: 470.9 },
  { ut: '2027-08-02T10:06:38Z', breite: 25.505, laenge: 33.183, hoehe: 81.7, azimut: 202.0, dauer: 382.6 },
  { ut: '2028-01-26T15:07:47Z', breite: 2.958, laenge: -51.562, hoehe: 67.0, azimut: 161.0, dauer: 627.1 },
  { ut: '2028-07-22T02:55:27Z', breite: -15.573, laenge: 126.707, hoehe: 52.6, azimut: 17.2, dauer: 309.7 },
  { ut: '2030-06-01T06:27:56Z', breite: 56.525, laenge: 80.075, hoehe: 55.5, azimut: 176.1, dauer: 320.8 },
  { ut: '2030-11-25T06:50:19Z', breite: -43.613, laenge: 71.242, hoehe: 67.0, azimut: 7.0, dauer: 223.5 },
] as const;

describe('Kanon: Ort der größten Finsternis', () => {
  it.each(KANON.map((k) => [k.ut, k] as const))('%s: Dauer ±1 s, Sonne ±0,2°', (_t, k) => {
    // Am Ort des Kanons und am selbst bestimmten besten Ort.
    const b = besterOrt(bodyIndex, jdZu(k.ut))!;
    for (const ort of [{ breiteDeg: k.breite, laengeDeg: k.laenge }, b.ort]) {
      const z = kontakte(bodyIndex, ort, b.jd)!;
      expect(Math.abs((z.c3! - z.c2!) * 86400 - k.dauer)).toBeLessThan(1);
      const { sonne } = beobachte(bodyIndex, ort, jdZu(k.ut));
      expect(Math.abs(sonne.hoeheDeg - k.hoehe)).toBeLessThan(0.2);
      expect(Math.abs(sonne.azimutDeg - k.azimut)).toBeLessThan(0.5);
      expect(z.c1).toBeLessThan(z.c2!);
      expect(z.c2!).toBeLessThan(z.max);
      expect(z.max).toBeLessThan(z.c3!);
      expect(z.c3!).toBeLessThan(z.c4);
    }
  });

  it('partiell: Größe am Punkt nächst der Schattenachse wie im Katalog (12.06.2029: 0,4576 bei 67° N, 66° W)', () => {
    const l = beobachte(bodyIndex, { breiteDeg: 66.8, laengeDeg: -66.2 }, jdZu('2029-06-12T04:04:56Z'));
    expect(Math.abs(l.groesse - 0.4576)).toBeLessThan(0.005);
    expect(Math.abs(l.sonne.hoeheDeg)).toBeLessThan(1);
  });
});

describe('beobachte', () => {
  const b = besterOrt(bodyIndex, jdZu('2026-08-12T17:46:00Z'))!;
  const z = kontakte(bodyIndex, b.ort, b.jd)!;

  it('Bedeckung und Größe wachsen von C1 bis zur Totalität und fallen danach', () => {
    expect(beobachte(bodyIndex, b.ort, z.c1 - 1e-4).bedeckung).toBe(0);
    expect(beobachte(bodyIndex, b.ort, z.max).bedeckung).toBe(1);
    expect(beobachte(bodyIndex, b.ort, z.max).groesse).toBeGreaterThan(1);
    let vorher = 0;
    for (let i = 1; i <= 20; i++) {
      const { bedeckung } = beobachte(bodyIndex, b.ort, z.c1 + (i / 20) * (z.c2! - z.c1));
      expect(bedeckung).toBeGreaterThan(vorher);
      vorher = bedeckung;
    }
    expect(vorher).toBeGreaterThan(0.9999);
    expect(beobachte(bodyIndex, b.ort, z.c4).bedeckung).toBeLessThan(1e-4);
  });

  it('Positionswinkel und Abstand passen zu Azimut und Höhe beider Scheiben', () => {
    for (const jd of [z.c1, z.c1 + 0.02, z.c4 - 0.02, z.c4]) {
      const l = beobachte(bodyIndex, b.ort, jd);
      const w = (l.positionswinkelDeg * Math.PI) / 180;
      const links = (l.sonne.azimutDeg - l.mond.azimutDeg) * Math.cos((l.sonne.hoeheDeg * Math.PI) / 180);
      expect(l.abstandDeg * Math.sin(w)).toBeCloseTo(links, 2);
      expect(l.abstandDeg * Math.cos(w)).toBeCloseTo(l.mond.hoeheDeg - l.sonne.hoeheDeg, 2);
    }
  });

  it('bleibt mit der Sonne im Zenit endlich', () => {
    // Frühlingspunkt, Mittag am Äquator: die Sonne steht weniger als 1° neben dem Zenit.
    const jd = jdZu('2027-03-20T12:07:00Z');
    const l = beobachte(bodyIndex, { breiteDeg: -0.13, laengeDeg: 0 }, jd);
    expect(l.sonne.hoeheDeg).toBeGreaterThan(89);
    expect([l.positionswinkelDeg, l.abstandDeg, l.sonne.azimutDeg].every(Number.isFinite)).toBe(true);
  });

  it('richtungAmOrt stimmt für Sonne und Mond überein; Venus steht 2026-08-12 im Osten der Sonne', () => {
    const l = beobachte(bodyIndex, b.ort, z.max);
    expect(richtungAmOrt(bodyIndex, b.ort, z.max, 'sun').azimutDeg).toBeCloseTo(l.sonne.azimutDeg, 9);
    expect(richtungAmOrt(bodyIndex, b.ort, z.max, 'moon').hoeheDeg).toBeCloseTo(l.mond.hoeheDeg, 9);
    const venus = richtungAmOrt(bodyIndex, b.ort, z.max, 'venus');
    expect(l.sonne.azimutDeg - venus.azimutDeg).toBeGreaterThan(20);
    expect(l.sonne.azimutDeg - venus.azimutDeg).toBeLessThan(60);
  });
});

describe('bedeckterAnteil', () => {
  it('kennt die Ränder: getrennt, Berührung, ganz enthalten', () => {
    expect(bedeckterAnteil(1, 1.05, 3)).toBe(0);
    expect(bedeckterAnteil(1, 1.05, 2.05)).toBe(0);
    expect(bedeckterAnteil(1, 1.05, 0.05)).toBe(1);
    expect(bedeckterAnteil(1, 1.05, 0)).toBe(1);
    expect(bedeckterAnteil(1, 0.9, 0)).toBeCloseTo(0.81, 12);
    expect(bedeckterAnteil(1, 1, 0)).toBe(1);
  });
  it('ist an den Rändern stetig und dazwischen monoton', () => {
    for (const r of [0.9, 1, 1.05]) {
      const innen = Math.abs(r - 1);
      expect(bedeckterAnteil(1, r, innen + 1e-9)).toBeCloseTo(Math.min(1, r * r), 6);
      expect(bedeckterAnteil(1, r, 1 + r - 1e-9)).toBeCloseTo(0, 9);
      let vorher = 2;
      for (let i = 1; i < 200; i++) {
        const a = bedeckterAnteil(1, r, innen + (i / 200) * (1 + r - innen));
        expect(a).toBeLessThan(vorher);
        vorher = a;
      }
    }
  });
  it('gleich große Scheiben im Abstand des Radius: 2/3 − √3/(2π)', () => {
    expect(bedeckterAnteil(1, 1, 1)).toBeCloseTo(2 / 3 - Math.sqrt(3) / (2 * Math.PI), 12);
  });
});

describe('besterOrt und kontakte', () => {
  it.each(EREIGNISSE.filter(istSonnenfinsternis).map((e) => [e.kennung, e] as const))('%s', (_k, e) => {
    const b = besterOrt(bodyIndex, dateToJd(new Date(maximumUtcMs(e))))!;
    const z = kontakte(bodyIndex, b.ort, b.jd)!;
    const { sonne, bedeckung } = beobachte(bodyIndex, b.ort, z.max);
    expect(Math.abs(z.max - b.jd) * 1440).toBeLessThan(2);
    expect(bedeckung).toBeGreaterThan(0.1);
    if (e.art === 'sonne-partiell') {
      expect(b.art).toBe('partiell');
      expect(z.c2).toBeNull();
      expect(z.c3).toBeNull();
      expect(sonne.hoeheDeg).toBeCloseTo(PARTIELL_SONNENHOEHE_DEG, 2);
    } else {
      expect(z.c3! - z.c2!).toBeGreaterThan(0);
      expect(sonne.hoeheDeg).toBeGreaterThan(10);
    }
  });

  it('ohne Finsternis null, außerhalb des Halbschattens keine Kontakte', () => {
    expect(besterOrt(bodyIndex, jdZu('2027-08-17T10:00:00Z'))).toBeNull();
    const b = besterOrt(bodyIndex, jdZu('2027-08-02T10:06:38Z'))!;
    expect(kontakte(bodyIndex, { breiteDeg: -60, laengeDeg: 30 }, b.jd)).toBeNull();
  });

  it('findet das örtliche Maximum auch fern vom Ort der größten Finsternis (Berlin, 12.08.2026)', () => {
    const b = besterOrt(bodyIndex, jdZu('2026-08-12T17:46:00Z'))!;
    const z = kontakte(bodyIndex, { breiteDeg: 52.52, laengeDeg: 13.4 }, b.jd)!;
    expect(z.c2).toBeNull();
    expect((z.max - b.jd) * 1440).toBeGreaterThan(10);
    expect(beobachte(bodyIndex, { breiteDeg: 52.52, laengeDeg: 13.4 }, z.max).bedeckung).toBeGreaterThan(0.75);
  });
});
