/** Julianisches Datum der Epoche J2000.0 (2000-01-01 12:00 UTC). */
export const J2000 = 2451545.0;

/**
 * Zeitbereich, in dem Orrery rechnet: vom 1. Januar 1, 0 Uhr UTC (proleptisch
 * gregorianisch, wie JavaScript `Date` rechnet; = 3. Januar 1 im julianischen
 * Kalender) bis zum 31. Dezember 9999, 0 Uhr UTC. Die linear fortgeschriebenen
 * Bahnelemente bleiben darin rechenbar (Exzentrizität e in [0, 1)) — jenseits
 * davon würde etwa Saturns Exzentrizität im Jahr 12 563 negativ, und der
 * Kepler-Löser wiese sie zurück. Store und Bildschleife klemmen auf diesen
 * Bereich, das Kino ebenso; der Prüfer verwirft Werte außerhalb. Das
 * Datumsfeld (`<input type="date">`) kann Jahre vor 1 ohnehin nicht
 * darstellen, die Untergrenze trifft also genau seinen unteren Rand.
 */
export const JD_MIN = 1721425.5;
export const JD_MAX = 5373483.5;

/** Klemmt einen Julianischen Tag auf den Zeitbereich [JD_MIN, JD_MAX]; NaN wird J2000. */
export function imZeitbereich(jd: number): number {
  if (Number.isNaN(jd)) return J2000;
  return Math.min(Math.max(jd, JD_MIN), JD_MAX);
}

/** Millisekunden pro Tag. */
const MS_PRO_TAG = 86_400_000;

/**
 * Julianisches Datum des Unix-Epochenbeginns (1970-01-01 00:00 UTC).
 * Damit ist die Umrechnung eine reine Verschiebung — die gregorianische
 * Schaltjahresregel steckt bereits in Date.UTC.
 */
const JD_UNIX_EPOCHE = 2440587.5;

export function dateToJd(date: Date): number {
  return date.getTime() / MS_PRO_TAG + JD_UNIX_EPOCHE;
}

export function jdToDate(jd: number): Date {
  return new Date(Math.round((jd - JD_UNIX_EPOCHE) * MS_PRO_TAG));
}

/** Julianische Jahrhunderte seit J2000.0 — das Argument aller Bahnelement-Raten. */
export function centuriesSinceJ2000(jd: number): number {
  return (jd - J2000) / 36525;
}

/**
 * ΔT = TT − UT in Sekunden nach den Polynomen von Espenak und Meeus (NASA,
 * „Polynomial Expressions for Delta T“,
 * https://eclipse.gsfc.nasa.gov/SEhelp/deltatpoly2004.html), hier angewandt
 * von −500 bis 2150 (von 2050 bis 2150 die Parabel mit Zusatzglied), außerhalb
 * davon die Parabel −20 + 32·u² mit u = (Jahr − 1820)/100.
 * Die Bahnen rechnen in TT (TDB ≈ TT, Unterschied unter 2 ms), die Uhr der
 * Anwendung zeigt UTC; UT1 und UTC gelten als gleich (unter 0,9 s).
 * Das Polynom 2005–2050 ist eine Vorhersage aus dem Jahr 2004 und liegt 2026
 * rund 6 s über dem gemessenen Wert; für Bahnpositionen ist das ohne Belang.
 */
export function deltaTSekunden(jdUtc: number): number {
  const y = 2000 + (jdUtc - J2000) / 365.25;
  if (y < -500 || y >= 2150) {
    const u = (y - 1820) / 100;
    return -20 + 32 * u * u;
  }
  if (y < 500) {
    const u = y / 100;
    return 10583.6 - 1014.41 * u + 33.78311 * u ** 2 - 5.952053 * u ** 3
      - 0.1798452 * u ** 4 + 0.022174192 * u ** 5 + 0.0090316521 * u ** 6;
  }
  if (y < 1600) {
    const u = (y - 1000) / 100;
    return 1574.2 - 556.01 * u + 71.23472 * u ** 2 + 0.319781 * u ** 3
      - 0.8503463 * u ** 4 - 0.005050998 * u ** 5 + 0.0083572073 * u ** 6;
  }
  if (y < 1700) {
    const t = y - 1600;
    return 120 - 0.9808 * t - 0.01532 * t ** 2 + t ** 3 / 7129;
  }
  if (y < 1800) {
    const t = y - 1700;
    return 8.83 + 0.1603 * t - 0.0059285 * t ** 2 + 0.00013336 * t ** 3 - t ** 4 / 1174000;
  }
  if (y < 1860) {
    const t = y - 1800;
    return 13.72 - 0.332447 * t + 0.0068612 * t ** 2 + 0.0041116 * t ** 3
      - 0.00037436 * t ** 4 + 0.0000121272 * t ** 5 - 0.0000001699 * t ** 6
      + 0.000000000875 * t ** 7;
  }
  if (y < 1900) {
    const t = y - 1860;
    return 7.62 + 0.5737 * t - 0.251754 * t ** 2 + 0.01680668 * t ** 3
      - 0.0004473624 * t ** 4 + t ** 5 / 233174;
  }
  if (y < 1920) {
    const t = y - 1900;
    return -2.79 + 1.494119 * t - 0.0598939 * t ** 2 + 0.0061966 * t ** 3 - 0.000197 * t ** 4;
  }
  if (y < 1941) {
    const t = y - 1920;
    return 21.2 + 0.84493 * t - 0.0761 * t ** 2 + 0.0020936 * t ** 3;
  }
  if (y < 1961) {
    const t = y - 1950;
    return 29.07 + 0.407 * t - t ** 2 / 233 + t ** 3 / 2547;
  }
  if (y < 1986) {
    const t = y - 1975;
    return 45.45 + 1.067 * t - t ** 2 / 260 - t ** 3 / 718;
  }
  if (y < 2005) {
    const t = y - 2000;
    return 63.86 + 0.3345 * t - 0.060374 * t ** 2 + 0.0017275 * t ** 3
      + 0.000651814 * t ** 4 + 0.00002373599 * t ** 5;
  }
  if (y < 2050) {
    const t = y - 2000;
    return 62.92 + 0.32217 * t + 0.005589 * t ** 2;
  }
  return -20 + 32 * ((y - 1820) / 100) ** 2 - 0.5628 * (2150 - y);
}

/** Terrestrische Zeit zur Uhrzeit der Anwendung (UTC), als Julianisches Datum. */
export function ttAusUtc(jdUtc: number): number {
  return jdUtc + deltaTSekunden(jdUtc) / 86400;
}

/**
 * Umkehrung von ttAusUtc. ΔT ändert sich auch am Rand des Zeitbereichs nur um
 * Sekunden je Tag, zwei Iterationen genügen deshalb für unter 1 ms.
 */
export function utcAusTt(jdTt: number): number {
  let jd = jdTt - deltaTSekunden(jdTt) / 86400;
  jd = jdTt - deltaTSekunden(jd) / 86400;
  return jdTt - deltaTSekunden(jd) / 86400;
}

/** Lichtgeschwindigkeit im Vakuum in km/s (exakt, SI). */
export const LICHTGESCHWINDIGKEIT_KM_S = 299_792.458;

/** Laufzeit des Lichts über km Kilometer, in Tagen. */
export function lichtlaufzeitTage(km: number): number {
  return km / LICHTGESCHWINDIGKEIT_KM_S / 86400;
}
