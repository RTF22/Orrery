import { describe, it, expect } from 'vitest';
import { bodyIndex } from '../../data/index';
import { EREIGNISSE, istSonnenfinsternis } from '../../data/ereignisse';
import { richtungAmOrt } from '../../sim/beobachter';
import { bildBei, bildZu, bodenPlan, jdZu, REGIE_SEKUNDEN, sekundeZu, tempoZu } from './regie';
import type { BodenPlan } from './regie';

const SOFIS = EREIGNISSE.filter(istSonnenfinsternis);
const plan = (kennung: string): BodenPlan => bodenPlan(kennung)!;
const GRAD = Math.PI / 180;
/** Lage der Höhe h im Bild als Anteil der halben Bildhöhe über der Mitte. */
const y = (h: number, b: { hoeheDeg: number; fovDeg: number }): number =>
  Math.tan((h - b.hoeheDeg) * GRAD) / Math.tan((b.fovDeg / 2) * GRAD);
const sonne = (p: BodenPlan, jd: number) => richtungAmOrt(bodyIndex, p.ort, jd, 'sun');

describe('bodenPlan', () => {
  it('gibt es für jede Sonnenfinsternis der Liste, gemerkt; sonst null', () => {
    for (const e of SOFIS) {
      const p = plan(e.kennung);
      expect(p).not.toBeNull();
      expect(bodenPlan(e.kennung)).toBe(p);
      const art = { 'sonne-total': 'total', 'sonne-ringfoermig': 'ringfoermig', 'sonne-hybrid': 'total', 'sonne-partiell': 'partiell' }[e.art as string];
      expect(p.art, e.kennung).toBe(art);
    }
    expect(bodenPlan('mofi-2026-03-03')).toBeNull();
    expect(bodenPlan('gibt-es-nicht')).toBeNull();
  });
});

describe.each(SOFIS.map((e) => [e.kennung]))('Zeitachse %s', (kennung) => {
  const p = plan(kennung);
  const N = 6500;

  it('dauert 60 bis 75 s, das Maximum liegt darin und die Sonne steht immer über dem Horizont', () => {
    expect(p.dauerSek).toBe(REGIE_SEKUNDEN);
    expect(p.dauerSek).toBeGreaterThanOrEqual(60);
    expect(p.dauerSek).toBeLessThanOrEqual(75);
    expect(p.startJd).toBeLessThan(p.kontakte.max);
    expect(p.stopJd).toBeGreaterThan(p.kontakte.max);
    for (let s = 0; s <= p.dauerSek; s++) expect(sonne(p, jdZu(p, s)).hoeheDeg).toBeGreaterThan(1.4);
  });

  it('steigt streng, ihr Tempo ist positiv, stetig und die Ableitung der Zeit', () => {
    const h = p.dauerSek / N;
    let vorher = jdZu(p, 0);
    let tempoVorher = tempoZu(p, 0);
    const groesstes = Math.max(...Array.from({ length: 651 }, (_, i) => tempoZu(p, i / 10)));
    let schlechteste = 0;
    let sprung = 0;
    let kleinstes = Infinity;
    let steigt = true;
    for (let i = 1; i <= N; i++) {
      const jd = jdZu(p, i * h);
      const tempo = tempoZu(p, i * h);
      steigt &&= jd > vorher;
      kleinstes = Math.min(kleinstes, tempo);
      sprung = Math.max(sprung, Math.abs(tempo - tempoVorher));
      schlechteste = Math.max(schlechteste, Math.abs((jd - vorher) / h - (tempo + tempoVorher) / 2));
      vorher = jd;
      tempoVorher = tempo;
    }
    expect(steigt).toBe(true);
    expect(kleinstes * 86400).toBeGreaterThan(0.2);
    expect(sprung / groesstes).toBeLessThan(0.01);
    expect(schlechteste / groesstes).toBeLessThan(0.002);
  });

  it('lässt sich stabil umkehren', () => {
    for (let s = 0; s <= p.dauerSek; s += 0.137) {
      expect(Math.abs(sekundeZu(p, jdZu(p, s)) - s)).toBeLessThan(2e-3);
    }
    expect(sekundeZu(p, p.startJd - 1)).toBe(0);
    expect(sekundeZu(p, p.stopJd + 1)).toBe(p.dauerSek);
    expect(jdZu(p, -1)).toBe(p.startJd);
    expect(jdZu(p, p.dauerSek)).toBe(p.stopJd);
  });

  it.each([[16 / 9], [412 / 915]])('Bild bei Seitenverhältnis %f: ohne Sprung, Sonne im Bild', (sv) => {
    let vorher = bildZu(p, 0, sv);
    for (let i = 1; i <= 60 * p.dauerSek; i += 1) {
      const jd = jdZu(p, i / 60);
      const b = bildBei(p, jd, sv);
      expect(Math.abs(Math.log(b.fovDeg / vorher.fovDeg))).toBeLessThan(0.05);
      expect(Math.abs(b.filter - vorher.filter)).toBeLessThan(0.02);
      const lage = y(sonne(p, jd).hoeheDeg, b);
      expect(lage).toBeGreaterThan(-1e-6);
      expect(lage).toBeLessThanOrEqual(0.9 + 1e-6);
      const drehung = Math.abs(((b.azimutDeg - vorher.azimutDeg + 540) % 360) - 180);
      expect(drehung).toBeLessThan(0.3);
      vorher = b;
    }
  });
});

describe('Ablauf einer totalen Finsternis', () => {
  const p = plan('sofi-2026-08-12');
  const { c2, c3 } = p.kontakte;

  it('zeigt beide Diamantringe und die Korona nah und ohne Filter, die Teilphasen nah mit Filter', () => {
    for (const jd of [c2! - 5 / 86400, c2!, c3!, c3! + 5 / 86400]) {
      expect(bildBei(p, jd, 16 / 9)).toMatchObject({ filter: 0 });
      expect(bildBei(p, jd, 16 / 9).fovDeg).toBeCloseTo(4, 6);
    }
    for (const s of [0, 5, 63]) {
      expect(bildZu(p, s, 16 / 9).filter).toBe(1);
      expect(bildZu(p, s, 16 / 9).fovDeg).toBeCloseTo(3, 6);
    }
  });

  it('hält den Diamantring je 2 bis 3,5 s', () => {
    for (const e of SOFIS) {
      const q = plan(e.kennung);
      if (q.art !== 'total') continue;
      const vor = sekundeZu(q, q.kontakte.c2!) - sekundeZu(q, q.kontakte.c2! - 5 / 86400);
      const nach = sekundeZu(q, q.kontakte.c3! + 5 / 86400) - sekundeZu(q, q.kontakte.c3!);
      for (const dauer of [vor, nach]) {
        expect(dauer, e.kennung).toBeGreaterThan(2);
        expect(dauer, e.kennung).toBeLessThan(3.5);
      }
    }
  });

  it('gibt der Totalität rund 20 s, dazwischen einmal weit', () => {
    const von = sekundeZu(p, c2!);
    const bis = sekundeZu(p, c3!);
    expect(bis - von).toBeGreaterThan(18);
    expect(bis - von).toBeLessThan(26);
    expect(bildZu(p, 35, 16 / 9).fovDeg).toBeCloseTo(60, 6);
    expect(bildZu(p, 35, 16 / 9).filter).toBe(0);
  });
});

describe('weites Bild', () => {
  it.each([
    ['sofi-2027-08-02', 82], ['sofi-2026-08-12', 26], ['sofi-2032-11-03', 6],
  ] as const)('%s (Sonne rund %d° hoch): Sonne oben, Horizont im Bild', (kennung, hoehe) => {
    const p = plan(kennung);
    const h = sonne(p, p.kontakte.max).hoeheDeg;
    expect(Math.abs(h - hoehe)).toBeLessThan(0.5);
    for (const sv of [16 / 9, 412 / 915]) {
      const b = bildBei(p, p.kontakte.max, sv);
      expect(b.fovDeg).toBeGreaterThanOrEqual(60 - 1e-9);
      expect(b.fovDeg).toBeLessThanOrEqual((sv > 1 ? 92 : 95) + 1e-9);
      expect(y(h, b)).toBeGreaterThan(0.15);
      expect(y(h, b)).toBeLessThan(0.75);
      // Bei 82° rückt der Horizont zum unteren Rand, damit über der Sonne Luft bleibt.
      expect(y(0, b)).toBeGreaterThan(hoehe === 82 ? -1 : -0.75);
    }
  });

  it('folgt außerhalb des Fensters der Uhrzeit, nicht unter den Horizont', () => {
    const p = plan('sofi-2026-08-12');
    const b = bildBei(p, p.stopJd + 0.2, 16 / 9);
    expect(sonne(p, p.stopJd + 0.2).hoeheDeg).toBeLessThan(0);
    expect(b.hoeheDeg).toBeCloseTo(0, 6);
    expect(b.filter).toBe(1);
  });

  it('nah hochkant gilt der engere Bildwinkel für die Breite', () => {
    const b = bildZu(plan('sofi-2026-08-12'), 3, 0.45);
    expect(2 * Math.atan(Math.tan((b.fovDeg / 2) * GRAD) * 0.45) / GRAD).toBeCloseTo(3 * 0.65, 6);
  });

  it('ohne Fahrt schneidet das Bild zwischen nah und weit', () => {
    const p = plan('sofi-2026-08-12');
    for (let s = 0; s <= p.dauerSek; s += 0.05) {
      const { fovDeg, filter } = bildZu(p, s, 16 / 9, { ohneFahrt: true });
      expect(fovDeg < 4.01 || fovDeg > 59.9).toBe(true);
      expect(filter === 0 || filter === 1).toBe(true);
    }
  });
});
