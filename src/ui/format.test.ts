import { describe, it, expect, afterEach } from 'vitest';
import {
  formatJd, formatRate, formatZahl, formatAbstand, formatMasse, isOutOfRange, jdZuDatumsfeld,
} from './format';
import { dateToJd, J2000, JD_MIN, JD_MAX } from '../sim/time';
import { setSprache } from './i18n';

describe('formatJd', () => {
  it('gibt deutsches Datumsformat aus', () => {
    const jd = dateToJd(new Date(Date.UTC(2026, 8, 11, 14, 32)));
    expect(formatJd(jd)).toMatch(/^11\.09\.2026/);
  });
});

describe('formatRate', () => {
  it('nennt Sekunden, Tage und Jahre je nach Größenordnung', () => {
    expect(formatRate(1 / 86400)).toContain('Sekunde');
    expect(formatRate(1)).toContain('Tag');
    expect(formatRate(365.25)).toContain('Jahr');
  });

  it('kennzeichnet Rueckwaertslauf', () => {
    expect(formatRate(-30)).toContain('−');
  });

  it('erkennt Stillstand', () => {
    expect(formatRate(0)).toContain('Pause');
  });

  it('verwendet das deutsche Dezimalkomma', () => {
    expect(formatRate(2.5 * 365.25)).toContain(',');
  });
});

describe('Formatierung je Sprache', () => {
  afterEach(() => { setSprache('de'); });

  it('formatiert Zahlen mit der Locale der Sprache', () => {
    expect(formatZahl(1234.5)).toBe('1.234,5');
    setSprache('en');
    expect(formatZahl(1234.5)).toBe('1,234.5');
    expect(formatZahl(0.123456, 3)).toBe('0.123');
  });

  it('formatiert das Datum deutsch numerisch, englisch mit Monatsnamen', () => {
    // J2000 = 1. Januar 2000, 12:00 UTC
    expect(formatJd(J2000)).toMatch(/^01\.01\.2000, 12:00$/);
    setSprache('en');
    expect(formatJd(J2000)).toMatch(/^1 Jan 2000, 12:00$/);
  });

  it('schreibt den Tag englisch mit Monatsnamen, deutsch unverändert', () => {
    const jd = dateToJd(new Date(Date.UTC(2026, 7, 12, 10, 6)));
    expect(formatJd(jd)).toBe('12.08.2026, 10:06');
    setSprache('en');
    expect(formatJd(jd)).toBe('12 Aug 2026, 10:06');
  });

  it('nennt englisch für das Jahr -500 Monatsnamen und Ära', () => {
    setSprache('en');
    const text = formatJd(dateToJd(new Date(Date.UTC(-500, 2, 5, 8, 30))));
    expect(text).toContain('Mar');
    expect(text).toContain('BC');
  });

  it('nennt für Jahre vor 1 die Ära (JD 0, 4714 v. Chr.)', () => {
    expect(formatJd(0)).toContain('v. Chr.');
    setSprache('en');
    expect(formatJd(0)).toContain('BC');
  });

  it('zeigt am unteren Rand des Zeitbereichs (JD_MIN, Jahr 1) keine Ära', () => {
    expect(formatJd(JD_MIN)).not.toContain('v. Chr.');
    setSprache('en');
    expect(formatJd(JD_MIN)).not.toContain('BC');
  });

  it('lässt ein Datum ab Jahr 1 ohne Ära, unverändert', () => {
    const jd = dateToJd(new Date(Date.UTC(2026, 8, 11, 14, 32)));
    expect(formatJd(jd)).not.toContain('v. Chr.');
    expect(formatJd(jd)).toMatch(/^11\.09\.2026/);
    setSprache('en');
    expect(formatJd(jd)).not.toContain('BC');
  });

  it('übersetzt die Zeitraffer-Einheit', () => {
    setSprache('en');
    expect(formatRate(2.5)).toBe('2.5 days/s');
    expect(formatRate(1)).toBe('1 day/s');
  });
});

describe('jdZuDatumsfeld', () => {
  it('formatiert ein Datum als yyyy-mm-dd', () => {
    const jd = dateToJd(new Date(Date.UTC(2026, 8, 19)));
    expect(jdZuDatumsfeld(jd)).toBe('2026-09-19');
  });

  it('liefert leer für Jahre vor 1 (JD 0, 4713 v. Chr.)', () => {
    expect(jdZuDatumsfeld(0)).toBe('');
  });

  it('erreicht am unteren Rand (JD_MIN) das Jahr 1', () => {
    expect(jdZuDatumsfeld(JD_MIN)).toBe('0001-01-01');
  });

  it('erreicht am oberen Rand (JD_MAX) noch das Jahr 9999', () => {
    expect(jdZuDatumsfeld(JD_MAX)).toBe('9999-12-31');
  });

  it('liefert leer knapp über JD_MAX (Jahr 10000)', () => {
    expect(jdZuDatumsfeld(JD_MAX + 1)).toBe('');
  });
});

describe('isOutOfRange', () => {
  it('akzeptiert das Fenster 1800 bis 2050', () => {
    expect(isOutOfRange(dateToJd(new Date(Date.UTC(1900, 0, 1))))).toBe(false);
    expect(isOutOfRange(dateToJd(new Date(Date.UTC(2026, 0, 1))))).toBe(false);
  });

  it('warnt außerhalb', () => {
    expect(isOutOfRange(dateToJd(new Date(Date.UTC(1700, 0, 1))))).toBe(true);
    expect(isOutOfRange(dateToJd(new Date(Date.UTC(2200, 0, 1))))).toBe(true);
  });
});

describe('formatAbstand und formatMasse', () => {
  afterEach(() => { setSprache('de'); });

  it('wählt km, Mio. km und AE nach Größenordnung', () => {
    expect(formatAbstand(384400)).toBe('384.400 km');
    expect(formatAbstand(5e6)).toBe('5 Mio. km');
    expect(formatAbstand(1.234e7)).toBe('12,3 Mio. km');
    expect(formatAbstand(149_597_870.7)).toBe('149,6 Mio. km (1 AE)');
    expect(formatAbstand(1.4e9)).toBe('1.400 Mio. km (9,36 AE)');
  });

  it('formatiert in der englischen Locale', () => {
    setSprache('en');
    expect(formatAbstand(384400)).toBe('384,400 km');
    expect(formatAbstand(149_597_870.7)).toBe('149.6 million km (1 AU)');
  });

  it('schreibt Massen als Mantisse mit hochgestelltem Exponenten', () => {
    expect(formatMasse(5.9722e24)).toBe('5,97 · 10²⁴ kg');
    expect(formatMasse(1.9885e30)).toBe('1,99 · 10³⁰ kg');
    expect(formatMasse(1.0659e16)).toBe('1,07 · 10¹⁶ kg');
  });

  it('erhöht den Exponenten, wenn die gerundete Mantisse auf 10 aufrundet', () => {
    expect(formatMasse(9.995e24)).toBe('1 · 10²⁵ kg');
    expect(formatMasse(9.994e24)).toBe('9,99 · 10²⁴ kg');
  });
});
