import { describe, expect, it } from 'vitest';
import { bodyIndex } from '../../src/data/index';
import { ereignisZuKennung } from '../../src/data/ereignisse';
import { bodenPlan } from '../../src/render/boden/regie';
import { beobachte, kontakte, richtungAmOrt } from '../../src/sim/beobachter';
import type { Kontakte, Ort } from '../../src/sim/beobachter';
import { gesamtdauer, jdBei, ortszeit, startzeiten } from './drehbuch';
import { ACCRA, LUXOR, MUENCHEN, SOFI_RING, SOFI_TOTAL, TARIFA } from './drehbuch-sofi';
import { glutFilter, zustandFuer } from './regie';
import { assAus } from './untertitel';

const SEK = 1 / 86400;
const TOTAL = 'sofi-2027-08-02';
const RING = 'sofi-2027-02-06';

function amOrt(kennung: string, ort: Ort): Kontakte {
  return kontakte(bodyIndex, { breiteDeg: ort.breiteDeg, laengeDeg: ort.laengeDeg }, bodenPlan(kennung)!.kontakte.max)!;
}
const prozent = (ort: Ort): number => Math.round(100 * beobachte(bodyIndex, ort, amOrt(TOTAL, ort).max).bedeckung);

describe('Finsternis-Shorts: Zahlen aus der Simulation', () => {
  it.each([['Tarifa', TOTAL, TARIFA], ['Luxor', TOTAL, LUXOR], ['München', TOTAL, MUENCHEN], ['Accra', RING, ACCRA]] as const)(
    'Kontakte in %s auf 0,2 s', (_, kennung, ort) => {
      const k = amOrt(kennung, ort);
      for (const f of ['c1', 'c2', 'max', 'c3'] as const) {
        const soll = (ort as Partial<Record<typeof f, number>>)[f];
        if (soll !== undefined) expect(Math.abs(k[f]! - soll) / SEK, f).toBeLessThan(0.2);
      }
    });

  it('Dauern: Tarifa über vier, Luxor über sechs, Accra rund fünfeinhalb Minuten', () => {
    expect((TARIFA.c3 - TARIFA.c2) * 1440).toBeGreaterThan(4);
    expect((LUXOR.c3 - LUXOR.c2) * 1440).toBeGreaterThan(6);
    expect((ACCRA.c3 - ACCRA.c2) * 1440).toBeCloseTo(5.5, 1);
  });

  it('Bedeckungen der genannten Städte', () => {
    expect(prozent({ breiteDeg: 53.55, laengeDeg: 9.99 })).toBe(32);
    expect(prozent({ breiteDeg: 52.52, laengeDeg: 13.4 })).toBe(34);
    expect(prozent(MUENCHEN)).toBe(50);
    expect(prozent({ breiteDeg: 51.5, laengeDeg: -0.13 })).toBe(42);
  });

  it('die ringförmige ist in Deutschland nicht zu sehen', () => {
    for (const ort of [{ breiteDeg: 47.4, laengeDeg: 10.2 }, { breiteDeg: 49.3, laengeDeg: 6.6 }, { breiteDeg: 54.8, laengeDeg: 8.5 }]) {
      expect(kontakte(bodyIndex, ort, bodenPlan(RING)!.kontakte.max)).toBeNull();
    }
  });

  it('Accra: Ring knapp über dem Horizont; Tarifa: Venus und Jupiter stehen am Himmel', () => {
    const h = richtungAmOrt(bodyIndex, ACCRA, ACCRA.max, 'sun').hoeheDeg;
    expect(h).toBeGreaterThan(3);
    expect(h).toBeLessThan(5);
    for (const id of ['venus', 'jupiter']) expect(richtungAmOrt(bodyIndex, TARIFA, TARIFA.max, id).hoeheDeg).toBeGreaterThan(15);
  });
});

describe('Finsternis-Shorts: Aufbau', () => {
  it.each([SOFI_TOTAL, SOFI_RING])('$id: Zeit und Blick reichen über die Einstellung, die Zeit läuft vorwärts', (d) => {
    expect(gesamtdauer(d)).toBeLessThanOrEqual(60);
    for (const e of d.einstellungen) {
      const b = e.boden!;
      expect(ereignisZuKennung(b.kennung), e.id).toBeDefined();
      for (const punkte of [b.zeit, b.blick]) {
        expect(punkte[0]!.t, e.id).toBe(0);
        expect(punkte.at(-1)!.t, e.id).toBe(e.dauer);
      }
      let vorher = -Infinity;
      for (let t = 0; t <= e.dauer; t += 0.05) {
        const jd = jdBei(b.zeit, t);
        expect(jd, `${e.id} ${t}`).toBeGreaterThan(vorher);
        vorher = jd;
      }
    }
  });

  it('Regie: Bodenansicht mit Blick, Filter und Uhrzeit', () => {
    const e = SOFI_RING.einstellungen[0]!;
    const z = zustandFuer(e, 0);
    expect(z.time.jd).toBe(e.boden!.zeit[0]!.jd);
    expect(z.boden).toMatchObject({ ort: { breiteDeg: ACCRA.breiteDeg }, glut: 1, ereignis: { kennung: RING, ansicht: 'boden', stopJd: null, blick: { fovDeg: 8, filter: 0.4 } } });
    expect(z.boden!.ereignis.blick!.hochDeg).toBeLessThan(0);
  });

  it('bei stehender Kamera bleibt die Blickrichtung, während die Sonne sinkt', () => {
    const e = SOFI_RING.einstellungen.find((x) => x.id === 'untergang')!;
    const richtung = (t: number): number => {
      const z = zustandFuer({ ...e, boden: { ...e.boden!, blick: [e.boden!.blick[0]!] } }, t);
      return Math.max(0, richtungAmOrt(bodyIndex, ACCRA, z.time.jd, 'sun').hoeheDeg) + z.boden!.ereignis.blick!.hochDeg;
    };
    expect(richtung(6)).toBeCloseTo(richtung(0), 9);
  });

  it('räumt die Ortszeile, bevor im weiten Bild Jupiter erscheint', () => {
    const stelle = SOFI_TOTAL.einstellungen.findIndex((e) => e.id === 'nacht');
    const start = startzeiten(SOFI_TOTAL)[stelle]!;
    const sek = (z: string): number => z.split(':').reduce((summe, teil) => summe * 60 + Number(teil), 0);
    const uhren = assAus(SOFI_TOTAL, 'de').split('\n').filter((z) => z.includes('Tarifa')).map((z) => z.split(',').slice(1, 3).map(sek) as [number, number]);
    const nacht = uhren.filter(([von]) => von >= start && von < start + 9.5);
    expect(nacht.length).toBeGreaterThan(0);
    expect(Math.max(...nacht.map(([, bis]) => bis))).toBeCloseTo(start + 3.5, 1);
  });

  it('Ortszeit und Uhr im Bild', () => {
    expect(ortszeit(TARIFA.max, TARIFA.stunden)).toBe('10:47');
    expect(ortszeit(ACCRA.max, ACCRA.stunden)).toBe('17:52');
    const ass = assAus(SOFI_TOTAL, 'de');
    expect(ass).toContain('Tarifa, Spanien');
    expect(ass).toMatch(/10:4[4-8]$/m);
    expect(assAus(SOFI_TOTAL, 'en')).toContain('Tarifa, Spain');
  });

  it('ohne Glut kein Farbfilter', () => {
    expect(glutFilter(0)).toBe('none');
    expect(glutFilter(1)).toContain('sepia(1)');
  });
});
