import { describe, it, expect } from 'vitest';
import {
  J2000, dateToJd, jdToDate, centuriesSinceJ2000, JD_MIN, JD_MAX, imZeitbereich,
  deltaTSekunden, ttAusUtc, utcAusTt, lichtlaufzeitTage,
} from './time';

describe('Julianisches Datum', () => {
  it('bildet die Epoche J2000.0 auf 2451545.0 ab', () => {
    // J2000.0 ist definiert als 2000-01-01 12:00:00 UTC
    const epoche = new Date(Date.UTC(2000, 0, 1, 12, 0, 0));
    expect(dateToJd(epoche)).toBeCloseTo(J2000, 6);
  });

  it('rechnet ein bekanntes Datum korrekt um', () => {
    // 2026-09-11 00:00 UTC
    const d = new Date(Date.UTC(2026, 8, 11, 0, 0, 0));
    expect(dateToJd(d)).toBeCloseTo(2461294.5, 4);
  });

  it('ist umkehrbar (Round-Trip auf die Millisekunde)', () => {
    const original = new Date(Date.UTC(1969, 6, 20, 20, 17, 40));
    const zurueck = jdToDate(dateToJd(original));
    expect(Math.abs(zurueck.getTime() - original.getTime())).toBeLessThan(2);
  });

  it('behandelt das Schaltjahr 2000 und das Nicht-Schaltjahr 1900', () => {
    const schalttag2000 = new Date(Date.UTC(2000, 1, 29, 0, 0, 0));
    const rueck = jdToDate(dateToJd(schalttag2000));
    expect(rueck.getUTCMonth()).toBe(1);
    expect(rueck.getUTCDate()).toBe(29);

    // 1900 war kein Schaltjahr — der 1. März folgt direkt auf den 28. Februar
    const feb28 = dateToJd(new Date(Date.UTC(1900, 1, 28)));
    const mar01 = dateToJd(new Date(Date.UTC(1900, 2, 1)));
    expect(mar01 - feb28).toBeCloseTo(1, 6);
  });

  it('liefert bei J2000 null Jahrhunderte', () => {
    expect(centuriesSinceJ2000(J2000)).toBeCloseTo(0, 12);
    expect(centuriesSinceJ2000(J2000 + 36525)).toBeCloseTo(1, 12);
  });
});

describe('Zeitbereich', () => {
  it('reicht vom 1. Januar 1 bis zum 31. Dezember 9999', () => {
    expect(JD_MIN).toBe(1721425.5);
    expect(JD_MAX).toBe(5373483.5);
    expect(jdToDate(JD_MIN).toISOString()).toBe('0001-01-01T00:00:00.000Z');
    expect(jdToDate(JD_MAX).toISOString()).toBe('9999-12-31T00:00:00.000Z');
  });

  it('klemmt auf den Bereich und lässt Werte darin unverändert', () => {
    expect(imZeitbereich(-1)).toBe(JD_MIN);
    expect(imZeitbereich(JD_MAX + 1)).toBe(JD_MAX);
    expect(imZeitbereich(JD_MIN)).toBe(JD_MIN);
    expect(imZeitbereich(JD_MAX)).toBe(JD_MAX);
    expect(imZeitbereich(2461300.5)).toBe(2461300.5);
  });

  it('macht aus NaN J2000 statt es durchzulassen', () => {
    // NaN ließe den Kepler-Löser in jedem Bild werfen.
    expect(imZeitbereich(Number.NaN)).toBe(J2000);
  });
});

/** Julianisches Datum (UTC) zur Mitte des Dezimaljahrs y, für die Stichproben. */
const jdAusJahr = (y: number): number => J2000 + (y - 2000) * 365.25;

describe('deltaTSekunden (Espenak und Meeus)', () => {
  // Stichproben aus der NASA-Tabelle „Historical Values of Delta T“,
  // https://eclipse.gsfc.nasa.gov/SEhelp/deltat2004.html.
  it.each([
    [1900, -2.7, 1],
    [1950, 29.1, 1],
    [2000, 63.8, 1],
    [1000, 1570, 30],
    [500, 5710, 100],
    [0, 10580, 150],
    [-500, 17190, 300],
  ])('trifft für das Jahr %d die Tabelle (%d s ± %d s)', (jahr, soll, toleranz) => {
    expect(Math.abs(deltaTSekunden(jdAusJahr(jahr)) - soll)).toBeLessThan(toleranz);
  });

  it('liegt für 2026 rund 6 s über dem Messwert (Vorhersage von 2004)', () => {
    // Gemessen sind für Mitte 2026 rund 69 s (IERS). Das Polynom für 2005–2050
    // ist eine Vorhersage von 2004 und liegt rund 6 s darüber; die Schranke hält
    // diesen bekannten Überschuss fest.
    const dt = deltaTSekunden(jdAusJahr(2026.5));
    expect(dt).toBeGreaterThan(74);
    expect(dt).toBeLessThan(77);
  });

  it('springt an keiner Abschnittsgrenze der Polynome um mehr als 0,5 s', () => {
    const grenzen = [-500, 500, 1600, 1700, 1800, 1860, 1900, 1920, 1941, 1961, 1986, 2005, 2050, 2150];
    const eps = 1e-6; // Tage
    for (const jahr of grenzen) {
      const jd = jdAusJahr(jahr);
      const sprung = Math.abs(deltaTSekunden(jd + eps) - deltaTSekunden(jd - eps));
      expect(sprung, `Grenze ${jahr}`).toBeLessThan(0.5);
    }
  });

  it('liefert an beiden Rändern des Zeitbereichs endliche Werte (rund 3 h bzw. rund 2,5 Tage)', () => {
    expect(deltaTSekunden(JD_MIN)).toBeGreaterThan(10000);
    expect(deltaTSekunden(JD_MIN)).toBeLessThan(11000);
    expect(deltaTSekunden(JD_MAX)).toBeGreaterThan(200000);
    expect(deltaTSekunden(JD_MAX)).toBeLessThan(230000);
  });
});

describe('ttAusUtc und utcAusTt', () => {
  it('addiert ΔT in Tagen', () => {
    const jd = jdAusJahr(2026.75);
    expect((ttAusUtc(jd) - jd) * 86400).toBeCloseTo(deltaTSekunden(jd), 3); // double-Auflösung des JD: rund 4e-5 s
  });

  it.each([JD_MIN, jdAusJahr(1600), J2000, jdAusJahr(2027.6), JD_MAX])(
    'kehrt bei JD %d auf unter 1 ms zurück',
    (jd) => {
      expect(Math.abs(utcAusTt(ttAusUtc(jd)) - jd) * 86400).toBeLessThan(0.001);
    },
  );
});

describe('lichtlaufzeitTage', () => {
  it('braucht für eine Astronomische Einheit 499,005 s', () => {
    expect(lichtlaufzeitTage(149_597_870.7) * 86400).toBeCloseTo(499.005, 3);
  });
});
