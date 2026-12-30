import { describe, it, expect } from 'vitest';
import kanon from './__fixtures__/sonnenfinsternisse-kanon.json';
import {
  schattenachse, zentralpunkt, groessteFinsternis, halbschattenFenster,
  sonnenfinsternisMoeglich,
} from './sonnenfinsternis';
import { bodyIndex } from '../data/index';
import { dateToJd, ttAusUtc, utcAusTt } from './time';

interface Eintrag { datum: string; maximumTd: string; typ: string; gamma: number; breiteDeg: number; laengeDeg: number }
const liste = kanon.finsternisse as Eintrag[];
const GRAD = Math.PI / 180;

/** Großkreisabstand auf der Kugel mit 6 371 km, für die Ortsprüfung. */
function abstandKm(b1: number, l1: number, b2: number, l2: number): number {
  const h = Math.sin(((b2 - b1) * GRAD) / 2) ** 2
    + Math.cos(b1 * GRAD) * Math.cos(b2 * GRAD) * Math.sin(((l2 - l1) * GRAD) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

// Kanonzeiten sind TD; dateToJd liest die Zeichenkette als Julianisches Datum
// in TD, utcAusTt rechnet auf die Uhrzeit der Anwendung um.
const tdAlsJd = (e: Eintrag) => dateToJd(new Date(`${e.maximumTd}Z`));

/** Zentralpunkte in Schritten von schrittMin Minuten von jdVon bis jdBis, nur wo die Achse die Erde trifft. */
function zentrallinie(index: typeof bodyIndex, jdVon: number, jdBis: number, schrittMin: number) {
  const ergebnis: { jd: number; breiteDeg: number; laengeDeg: number }[] = [];
  const schritt = schrittMin / 1440;
  const n = Math.floor((jdBis - jdVon) / schritt + 1e-9);
  for (let i = 0; i <= n; i++) {
    const jd = jdVon + i * schritt;
    const z = zentralpunkt(index, jd);
    if (z) ergebnis.push({ jd, breiteDeg: z.breiteDeg, laengeDeg: z.laengeDeg });
  }
  return ergebnis;
}

describe('groessteFinsternis gegen den NASA-Kanon', () => {
  it('enthält acht Finsternisse', () => expect(liste).toHaveLength(8));

  it.each(liste.map((e) => [e.datum, e] as const))('%s: Zeitpunkt ±0,5 min, gamma ±0,002, Art, Ort ±10 km', (_d, e) => {
    const td = tdAlsJd(e);
    const g = groessteFinsternis(bodyIndex, utcAusTt(td));
    const minuten = (ttAusUtc(g.jd) - td) * 1440;
    expect(Math.abs(minuten), `${e.datum}: ${minuten.toFixed(2)} min`).toBeLessThan(0.5);
    expect(Math.abs(g.gamma - e.gamma), `${e.datum}: gamma ${g.gamma.toFixed(4)}`).toBeLessThan(0.002);
    if (e.typ.startsWith('P')) {
      expect(g.art).toBe('partiell');
      expect(g.ort).toBeNull();
      return;
    }
    if (e.typ.startsWith('H')) expect(['total', 'ringfoermig']).toContain(g.art);
    else expect(g.art).toBe(e.typ.startsWith('T') ? 'total' : 'ringfoermig');
    expect(g.ort).not.toBeNull();
    const km = abstandKm(g.ort!.breiteDeg, g.ort!.laengeDeg, e.breiteDeg, e.laengeDeg);
    expect(km, `${e.datum}: ${km.toFixed(1)} km`).toBeLessThan(10);
  });
});

describe('groessteFinsternis fern jeder Finsternis', () => {
  it('liefert „keine“ und keinen Ort (2027-08-02 plus 15 Tage)', () => {
    const e = liste.find((x) => x.datum === '2027-08-02')!;
    const g = groessteFinsternis(bodyIndex, utcAusTt(tdAlsJd(e)) + 15);
    expect(g.art).toBe('keine');
    expect(g.ort).toBeNull();
  });
});

describe('schattenachse', () => {
  it('liefert eine Einheitsrichtung von der Sonne weg und gamma mit Vorzeichen (2027-08-02 positiv)', () => {
    const e = liste.find((x) => x.datum === '2027-08-02')!;
    const a = schattenachse(bodyIndex, utcAusTt(tdAlsJd(e)));
    expect(Math.hypot(a.richtung.x, a.richtung.y, a.richtung.z)).toBeCloseTo(1, 12);
    expect(a.gamma).toBeGreaterThan(0);
  });
});

describe('zentralpunkt und zentrallinie', () => {
  const e = liste.find((x) => x.datum === '2027-08-02')!;
  const jdMax = utcAusTt(tdAlsJd(e));

  it('trifft zur größten Finsternis die Erde, drei Stunden vorher nicht', () => {
    expect(zentralpunkt(bodyIndex, jdMax)).not.toBeNull();
    expect(zentralpunkt(bodyIndex, jdMax - 3 / 24)).toBeNull();
  });

  it('zieht von West nach Ost und enthält den Ort der größten Finsternis', () => {
    const linie = zentrallinie(bodyIndex, jdMax - 2 / 24, jdMax + 2 / 24, 1);
    expect(linie.length).toBeGreaterThan(100);
    const naechster = Math.min(...linie.map((p) => abstandKm(p.breiteDeg, p.laengeDeg, e.breiteDeg, e.laengeDeg)));
    expect(naechster).toBeLessThan(60);
    // Längen steigen (Schatten nach Osten), abgesehen von einem Sprung über 180°.
    let fallend = 0;
    for (let i = 1; i < linie.length; i++) if (linie[i]!.laengeDeg < linie[i - 1]!.laengeDeg - 0.001) fallend++;
    expect(fallend).toBeLessThanOrEqual(1);
  });

  it('bleibt bei der partiellen Finsternis vom 29.03.2025 leer', () => {
    const p = liste.find((x) => x.datum === '2025-03-29')!;
    const jd = utcAusTt(tdAlsJd(p));
    expect(zentrallinie(bodyIndex, jd - 2 / 24, jd + 2 / 24, 1)).toHaveLength(0);
  });
});

describe('halbschattenFenster', () => {
  it('umschließt das Maximum und dauert bei 2027-08-02 zwischen 4 und 7 Stunden', () => {
    const e = liste.find((x) => x.datum === '2027-08-02')!;
    const jdMax = groessteFinsternis(bodyIndex, utcAusTt(tdAlsJd(e))).jd;
    const f = halbschattenFenster(bodyIndex, jdMax)!;
    expect(f.beginn).toBeLessThan(jdMax);
    expect(f.ende).toBeGreaterThan(jdMax);
    const stunden = (f.ende - f.beginn) * 24;
    expect(stunden).toBeGreaterThan(4);
    expect(stunden).toBeLessThan(7);
  });

  it('ist null, wenn kein Halbschatten die Erde berührt (Neumond ohne Finsternis, 2027-07-04)', () => {
    expect(halbschattenFenster(bodyIndex, dateToJd(new Date('2027-07-04T03:00:00Z')))).toBeNull();
  });
});

describe('sonnenfinsternisMoeglich', () => {
  const e = liste.find((x) => x.datum === '2027-08-02')!;
  const jdMax = utcAusTt(tdAlsJd(e));

  it('lässt das Fenster um eine Finsternis zu und weist Vollmond und Halbmond ab', () => {
    expect(sonnenfinsternisMoeglich(bodyIndex, jdMax - 4 / 24, jdMax)).toBe(true);
    expect(sonnenfinsternisMoeglich(bodyIndex, jdMax + 7 - 4 / 24, jdMax + 7)).toBe(false);
    expect(sonnenfinsternisMoeglich(bodyIndex, jdMax + 15 - 4 / 24, jdMax + 15)).toBe(false);
  });

  it('weist kein Fenster ab, in dem die Zentrallinie nicht leer ist (Kanon-Finsternisse)', () => {
    for (const k of liste) {
      const jd = utcAusTt(tdAlsJd(k));
      for (let h = -3; h <= 3; h += 1) {
        const bis = jd + h / 24;
        const linie = zentrallinie(bodyIndex, bis - 4 / 24, bis, 5);
        if (linie.length > 0) expect(sonnenfinsternisMoeglich(bodyIndex, bis - 4 / 24, bis), `${k.datum} ${h} h`).toBe(true);
      }
    }
  });
});
