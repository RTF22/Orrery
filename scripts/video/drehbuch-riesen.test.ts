import { describe, expect, it } from 'vitest';
import { bodyIndex } from '../../src/data/index';
import { poleVector } from '../../src/sim/frames';
import { AU_KM, positionAt, umlaufzeitTage } from '../../src/sim/orbit';
import { dateToJd, jdToDate } from '../../src/sim/time';
import { laenge, mal, minus } from '../../src/sim/vektor';
import { JD_ENCKE_PERIHEL, JD_RIESEN, riesenBuecher } from './drehbuch-riesen';
import {
  daemmerung, ERSTER_ABEND, JD_APHEL, JD_PERIHEL, JD_PERIHEL_ZUVOR, kometAmHimmel, LETZTER_ABEND, schweifPx,
} from './einblendungen-riesen-encke';
import { ABENDE, JD_BEGEGNUNG, laengeGrad, paar } from './einblendungen-riesen-gal';
import { AUFGANG } from './einblendungen-mond';
import { NEIGUNG, nordpol, sonnenbreite, STELLUNGEN } from './einblendungen-riesen-nacht';
import { ENCKE, ENCKE_UMLAUF_TAGE, enckeBahnpunkt, enckeOrt } from './komet-encke';

const jd = (utc: string): number => dateToJd(new Date(`${utc}Z`));
const GRAD = Math.PI / 180;

/** Ekliptik J2000 → Rektaszension und Deklination in Grad. */
function aequator(v: { x: number; y: number; z: number }): { ra: number; dek: number } {
  const e = 23.4392911 * GRAD;
  const y = v.y * Math.cos(e) - v.z * Math.sin(e);
  const z = v.y * Math.sin(e) + v.z * Math.cos(e);
  return { ra: (Math.atan2(y, v.x) / GRAD + 360) % 360, dek: Math.atan2(z, Math.hypot(v.x, y)) / GRAD };
}

describe('Riesen-Woche: Komet Encke', () => {
  it('Bahn wie in der Faktensammlung', () => {
    expect(ENCKE_UMLAUF_TAGE / 365.25).toBeCloseTo(3.3, 2);
    expect(laenge(enckeBahnpunkt(0))).toBeCloseTo(0.339, 3);
    expect(laenge(enckeBahnpunkt(Math.PI))).toBeCloseTo(4.1, 2);
    expect(jdToDate(JD_PERIHEL).toISOString().slice(0, 10)).toBe('2027-02-10');
    expect(JD_ENCKE_PERIHEL).toBeCloseTo(JD_PERIHEL, 2);
    // Die vorige Sonnennähe im Oktober 2023.
    expect(jdToDate(JD_PERIHEL_ZUVOR).toISOString().slice(0, 7)).toBe('2023-10');
    expect(laenge(enckeOrt(JD_APHEL))).toBeCloseTo(ENCKE.aAe * (1 + ENCKE.e), 3);
  });
  it('die Kepler-Lösung stimmt über den ganzen Umlauf', () => {
    for (let i = 0; i <= 2000; i++) {
      const t = JD_PERIHEL_ZUVOR + ENCKE_UMLAUF_TAGE * i / 2000;
      const r = laenge(enckeOrt(t));
      expect(r).toBeGreaterThan(0.338);
      expect(r).toBeLessThan(4.1);
      // Nachbarwerte ohne Sprung (höchstens rund 70 km/s).
      expect(laenge(minus(enckeOrt(t + 0.01), enckeOrt(t)))).toBeLessThan(0.0005);
    }
  });
  it('Ort am 25.1. wie bei JPL Horizons (von der Erde aus, 17:18 UT)', () => {
    const t = jd('2027-01-25T17:18');
    const { ra, dek } = aequator(minus(enckeOrt(t), mal(positionAt('earth', bodyIndex, t), 1 / AU_KM)));
    expect(Math.abs(ra - 333.337)).toBeLessThan(0.15);
    expect(Math.abs(dek - -2.343)).toBeLessThan(0.15);
  });
  it('Abendhimmel: Höhen und Richtung am Ende der Dämmerung', () => {
    const de = AUFGANG.de.ort;
    const en = AUFGANG.en.ort;
    expect(Math.abs(daemmerung(de, 25) - jd('2027-01-25T17:18')) * 1440).toBeLessThan(5);
    expect(Math.abs(daemmerung(en, 25) - jd('2027-01-25T23:08')) * 1440).toBeLessThan(5);
    for (const [tag, hDe, hEn] of [[15, 29, 32], [20, 24, 25], [25, 16, 17], [28, 11, 11], [31, 4, 4]] as const) {
      expect(Math.abs(kometAmHimmel(de, daemmerung(de, tag)).hoeheDeg - hDe), `Kassel ${tag}.`).toBeLessThan(1.2);
      expect(Math.abs(kometAmHimmel(en, daemmerung(en, tag)).hoeheDeg - hEn), `New York ${tag}.`).toBeLessThan(1.2);
    }
    expect(Math.abs(kometAmHimmel(de, daemmerung(de, 25)).azimutDeg - 245)).toBeLessThan(1.5);
    expect(Math.abs(kometAmHimmel(en, daemmerung(en, 25)).azimutDeg - 251)).toBeLessThan(1.5);
  });
  it('die gezeigten Abende liegen im Bildausschnitt, tief im Westsüdwesten und sinkend', () => {
    for (const { ort } of [AUFGANG.de, AUFGANG.en]) {
      let vorher = 90;
      for (let tag = ERSTER_ABEND; tag <= LETZTER_ABEND; tag++) {
        const k = kometAmHimmel(ort, daemmerung(ort, tag));
        // Hochformat: 60° breit um 247,5°.
        expect(Math.abs(k.azimutDeg - 247.5)).toBeLessThan(20);
        expect(k.hoeheDeg).toBeGreaterThan(1);
        expect(k.hoeheDeg).toBeLessThan(vorher);
        vorher = k.hoeheDeg;
      }
    }
  });
  it('der Schweif wächst zur Sonne hin', () => {
    expect(schweifPx(0.34, 34)).toBeGreaterThan(schweifPx(1, 34));
    expect(schweifPx(1, 34)).toBeGreaterThan(schweifPx(1.5, 34));
  });
});

describe('Riesen-Woche: Uranus', () => {
  it('98 Grad gegen die Bahn (Drehsinn), der Nordpol nach IAU bei 82 Grad', () => {
    const u = bodyIndex['uranus']!;
    const v = (t: number) => positionAt('uranus', bodyIndex, t);
    const a = v(JD_RIESEN);
    const b = v(JD_RIESEN + 30);
    const h = { x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x };
    const n = nordpol();
    const winkel = Math.acos((n.x * h.x + n.y * h.y + n.z * h.z) / laenge(h)) / GRAD;
    expect(180 - winkel).toBeCloseTo(NEIGUNG.uranus, 0);
    expect(u.physical.rotationPeriodH!).toBeLessThan(0);
    // Erde: 23°.
    const e = bodyIndex['earth']!.physical.pole;
    expect(Math.acos(poleVector(e.raDeg, e.decDeg).z) / GRAD).toBeCloseTo(NEIGUNG.earth, 0);
  });
  it('Umlauf 84 Jahre; Sonne am Nordpol von 2007 bis 2050', () => {
    expect(umlaufzeitTage(bodyIndex['uranus']!, bodyIndex)! / 365.25).toBeCloseTo(84, 0);
    const [voyager, gleiche, sommer, wieder] = STELLUNGEN.map((j) => sonnenbreite(jd(`${Math.floor(j)}-01-01T00:00`) + (j % 1) * 365.25));
    expect(voyager!).toBeLessThan(-70);
    expect(Math.abs(gleiche!)).toBeLessThan(2);
    expect(sommer!).toBeGreaterThan(75);
    expect(Math.abs(wieder!)).toBeLessThan(2);
    expect(Math.abs(sonnenbreite(JD_RIESEN) - 75)).toBeLessThan(2);
  });
});

describe('Riesen-Woche: Galilei und Neptun', () => {
  it('Abstand Stern–Neptun 3,1′ und 2,2′, wie aus den Koordinaten gerechnet', () => {
    const stern = { ra: 182.0034, dek: 0.6238 };
    const neptun = [{ ra: 182.0416, dek: 0.5889 }, { ra: 182.0267, dek: 0.5962 }];
    for (const [i, n] of neptun.entries()) {
      const soll = 60 * Math.hypot((n.ra - stern.ra) * Math.cos(0.6 * GRAD), n.dek - stern.dek);
      expect(Math.abs(paar(ABENDE[i]!).abstand - soll)).toBeLessThan(0.08);
    }
    expect(paar(ABENDE[0]).abstand).toBeGreaterThan(paar(ABENDE[1]).abstand + 0.8);
    // Am 28. stehen Jupiter, Stern und Neptun auf einer Linie.
    expect(ABENDE[1].stern[1]).toBe(ABENDE[1].neptun[1]);
  });
  it('233 Jahre vor der Entdeckung; Uranus und Neptun begegnen sich um 1821', () => {
    expect(Math.floor((jd('1846-09-23T00:00') - jd('1612-12-28T00:00')) / 365.2425)).toBe(233);
    expect(Math.abs(laengeGrad('uranus', JD_BEGEGNUNG) - laengeGrad('neptune', JD_BEGEGNUNG))).toBeLessThan(5);
  });
});

describe.each(['de', 'en'] as const)('Riesen-Woche: Bücher (%s)', (sprache) => {
  const buecher = riesenBuecher(sprache);

  it('gleiche Kennung heißt gleicher Text, gleiche Dauer und gleiche Zeichnung', () => {
    const je = new Map<string, string>();
    for (const b of Object.values(buecher)) {
      for (const e of b.einstellungen) {
        if (e.id === 'selbst') continue;
        const jetzt = JSON.stringify([e.sprechtext, e.aussprache, e.dauer, e.einblendung]);
        expect(je.get(e.id) ?? jetzt, e.id).toBe(jetzt);
        je.set(e.id, jetzt);
      }
    }
  });
  it('die fünf Shorts enden mit `selbst`, sonst keines', () => {
    const shorts = ['thema-encke', 'thema-uranusnacht', 'thema-neptun1613', 'thema-triton', 'thema-plutoneptun'];
    for (const [id, b] of Object.entries(buecher)) {
      expect(b.einstellungen.filter((e) => e.id === 'selbst'), id).toHaveLength(shorts.includes(id) ? 1 : 0);
      if (shorts.includes(id)) expect(b.einstellungen.at(-1)!.id, id).toBe('selbst');
    }
  });
  it('die Langfassung enthält die Kapitel der Shorts ohne Encke', () => {
    const lang = buecher['thema-riesen-lang']!.einstellungen.map((e) => e.id);
    for (const id of ['thema-uranusnacht', 'thema-neptun1613', 'thema-triton', 'thema-plutoneptun']) {
      for (const e of buecher[id]!.einstellungen.slice(0, -1)) expect(lang, id).toContain(e.id);
    }
    expect(lang.some((id) => id.startsWith('encke'))).toBe(false);
  });
  it('nur Schnitte; Platzhalter nur, wo die Bilder noch fehlen', () => {
    for (const b of Object.values(buecher)) {
      for (const e of b.einstellungen) {
        expect(e.uebergang, e.id).not.toBe('blende');
        if (e.id === 'selbst') continue;
        expect(e.einblendung === 'riesenplatzhalter', e.id).toBe(/^(riesen|triton|stoss|feb)-/.test(e.id));
      }
    }
  });
});
