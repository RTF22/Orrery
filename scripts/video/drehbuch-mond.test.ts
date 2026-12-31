import { describe, expect, it } from 'vitest';
import { bodyIndex } from '../../src/data/index';
import { dateToJd } from '../../src/sim/time';
import {
  JD_APOGAEUM, JD_FINSTERNIS, JD_HALBSCHATTEN, JD_PERIGAEUM, JD_VOLLMOND_JANUAR, JD_VOLLMOND_JULI, mondBuecher,
} from './drehbuch-mond';
import { AUFGANG, durchmesserMinuten, draufsicht, feuerring, mondaufgang, ringspur, vergleichsKm } from './einblendungen-mond';
import { mondAbstandKm, mondVonErde } from './einblendungen-mond-helfer';
import { freiKm, mitteKm, REIHE, reiheKm } from './einblendungen-mond-reihe';
import { breitenVerhaeltnis, helligkeitsVerhaeltnis, sonnenuntergang } from './einblendungen-mond-super';
import { PERIGAEUM_KM } from './einblendungen-mond-naehe';
import { amEkliptikhimmel, ABEND, entfernungen, jupitermonde, mondUndJupiter } from './einblendungen-mond-jupiter';
import { neigungVonDerSonne, schemaHoehe, tagbogen } from './einblendungen-mond-winter';
import { neigungBei, schattenblick } from './einblendungen-mond-vollmond';
import { richtungAmOrt } from '../../src/sim/beobachter';

const jd = (utc: string): number => dateToJd(new Date(`${utc}Z`));

describe('Mond-Woche: behauptete Zahlen', () => {
  it('Erdferne am 7. Januar und Erdnähe am 21. Januar sind die Grenzen des Monats', () => {
    for (const [t, soll, sinn] of [[JD_APOGAEUM, 406607, 1], [JD_PERIGAEUM, 357283, -1]] as const) {
      expect(Math.abs(mondAbstandKm(t) - soll)).toBeLessThan(600);
      for (const d of [-2, 2]) expect(sinn * mondAbstandKm(t + d)).toBeLessThan(sinn * mondAbstandKm(t));
    }
  });
  it('Vollmond 22.1. rund 14 Stunden nach der Erdnähe', () => {
    expect(Math.abs(JD_VOLLMOND_JANUAR - jd('2027-01-22T12:17'))).toBeLessThan(0.01);
    expect(Math.round((JD_VOLLMOND_JANUAR - JD_PERIGAEUM) * 24)).toBe(14);
    expect(Math.abs(schattenblick(JD_VOLLMOND_JANUAR).ost)).toBeLessThan(0.3);
  });
  it('Planetenreihe: 380 000 km, passt am 7.1., am 21.1. erst ohne Neptun', () => {
    expect(Math.abs(reiheKm() - 380016)).toBeLessThan(100);
    expect(reiheKm()).toBeLessThan(freiKm(JD_APOGAEUM));
    expect(reiheKm()).toBeGreaterThan(freiKm(JD_PERIGAEUM));
    expect(reiheKm() - 2 * bodyIndex['neptune']!.physical.radiusKm).toBeLessThan(freiKm(JD_PERIGAEUM));
    const letzter = REIHE.length - 1;
    expect(mitteKm(letzter) + bodyIndex['neptune']!.physical.radiusKm).toBeCloseTo(reiheKm() + 6371, 0);
  });
  it('Schattenbild 22.1.: Mond 1,65° nördlich, knapp am Halbschatten vorbei', () => {
    const s = schattenblick(jd('2027-01-22T12:35'));
    expect(s.nord).toBeCloseTo(1.65, 1);
    expect(s.kernDeg).toBeCloseTo(0.77, 1);
    expect(s.halbDeg).toBeCloseTo(1.32, 1);
    const rand = Math.hypot(s.ost, s.nord) - s.mondDeg - s.halbDeg;
    expect(rand).toBeGreaterThan(0.01);
    expect(rand).toBeLessThan(0.12);
  });
  it('20./21.2.: fast ganz im Halbschatten, nicht im Kernschatten', () => {
    const s = schattenblick(JD_HALBSCHATTEN);
    const d = Math.hypot(s.ost, s.nord);
    // Größe im Halbschatten 0,927.
    expect((s.halbDeg + s.mondDeg - d) / (2 * s.mondDeg)).toBeCloseTo(0.93, 1);
    expect(d - s.mondDeg).toBeGreaterThan(s.kernDeg);
  });
  it('Feuerring: Mond kleiner als die Sonne, der Vollmond vom 22.1. breiter', () => {
    const f = feuerring();
    expect(f.mond / f.sonne).toBeCloseTo(0.93, 1);
    expect(durchmesserMinuten('moon', JD_VOLLMOND_JANUAR)).toBeCloseTo(33.4, 0);
    expect(mondAbstandKm(JD_FINSTERNIS)).toBeGreaterThan(400000);
  });
  it('die Ringspur führt von Südamerika über den Atlantik nach Westafrika, nicht nach Europa', () => {
    const s = ringspur();
    expect(s.some((p) => p.laengeDeg < -55 && p.breiteDeg < -25)).toBe(true);
    expect(s.some((p) => p.laengeDeg > -8 && p.laengeDeg < 10 && p.breiteDeg > 0 && p.breiteDeg < 12)).toBe(true);
    expect(s.every((p) => p.breiteDeg < 15)).toBe(true);
  });
  it('Aufgang am 22.1. im Nordosten bei Sonnenuntergang', () => {
    for (const [sprache, utc] of [['de', '2027-01-22T15:54'], ['en', '2027-01-22T22:25']] as const) {
      const { ort } = AUFGANG[sprache];
      const t = mondaufgang(ort);
      expect(Math.abs(t - jd(utc)) * 1440).toBeLessThan(12);
      const az = richtungAmOrt(bodyIndex, ort, t, 'moon').azimutDeg;
      expect(az).toBeGreaterThan(50);
      expect(az).toBeLessThan(70);
    }
  });
  it('Mondbahn: gegen den Vergleichskreis innen und außen sichtbar, die Erdnähe zeigt nach unten bzw. rechts', () => {
    expect(vergleichsKm() - mondAbstandKm(JD_PERIGAEUM)).toBeGreaterThan(20000);
    for (const hoch of [true, false]) {
      const d = draufsicht(hoch);
      const p = d.bild(mondVonErde(JD_PERIGAEUM));
      expect(hoch ? p.y > d.erde.y : p.x > d.erde.x).toBe(true);
      expect(Math.abs(hoch ? p.x - d.erde.x : p.y - d.erde.y)).toBeLessThan(25);
    }
  });
  it('die gezeichnete Bahn kippt erst nach oben, später nach unten', () => {
    expect(neigungBei(0)).toBe(0);
    expect(neigungBei(0.45)).toBeGreaterThan(10);
    expect(neigungBei(1)).toBeLessThan(-10);
  });
  it('Supermond: 14 Prozent breiter und rund 30 Prozent heller als der kleinste Vollmond (18.7.)', () => {
    expect(Math.abs(JD_VOLLMOND_JULI - jd('2027-07-18T15:45'))).toBeLessThan(0.01);
    expect(Math.abs(mondAbstandKm(JD_VOLLMOND_JULI) - 405979)).toBeLessThan(600);
    expect(Math.round((breitenVerhaeltnis() - 1) * 100)).toBeGreaterThanOrEqual(13);
    expect(Math.round((breitenVerhaeltnis() - 1) * 100)).toBeLessThanOrEqual(14);
    expect(helligkeitsVerhaeltnis()).toBeCloseTo(1.29, 1);
  });
  it('Sonnenuntergang am 22.1.: Kassel 16:54 MEZ, New York 17:01 EST', () => {
    expect(Math.abs(sonnenuntergang('de') - jd('2027-01-22T15:54')) * 1440).toBeLessThan(5);
    expect(Math.abs(sonnenuntergang('en') - jd('2027-01-22T22:01')) * 1440).toBeLessThan(5);
  });
  it('Erdnähe: die gesprochene Zahl und die 49 000 km passen zur Simulation', () => {
    expect(Math.abs(mondAbstandKm(JD_PERIGAEUM) - PERIGAEUM_KM)).toBeLessThan(600);
    expect(Math.round((mondAbstandKm(JD_APOGAEUM) - mondAbstandKm(JD_PERIGAEUM)) / 1000)).toBe(49);
  });
  it('Wintermond: Höhen wie in der Faktensammlung (Kassel und New York)', () => {
    for (const [name, de, en] of [
      ['wintermond', 57, 66], ['sommermond', 11, 22], ['wintersonne', 19, 30], ['sommersonne', 62, 73],
    ] as const) {
      expect(Math.abs(tagbogen(name, 'de').gipfel.hoeheDeg - de), name).toBeLessThan(0.7);
      expect(Math.abs(tagbogen(name, 'en').gipfel.hoeheDeg - en), name).toBeLessThan(0.7);
    }
    // Das Schema mit der geneigten Achse ergibt dieselben Höhen bis auf die Lage des Monds zur Ekliptik.
    expect(neigungVonDerSonne()).toBeCloseTo(19.6, 0);
    expect(schemaHoehe(51.3, neigungVonDerSonne(), false)).toBeCloseTo(19, 0);
    expect(Math.abs(schemaHoehe(51.3, neigungVonDerSonne(), true) - 57)).toBeLessThan(3);
  });
  it('Mond und Jupiter am 23.1.: 1,8° in Kassel, rund 2,5° in New York, Jupiter 1800-mal so weit', () => {
    expect(mondUndJupiter('de').abstandDeg).toBeCloseTo(1.79, 1);
    expect(mondUndJupiter('en').abstandDeg).toBeCloseTo(2.55, 0);
    for (const s of ['de', 'en'] as const) expect(mondUndJupiter(s).hoeheDeg).toBeGreaterThan(10);
    const e = entfernungen();
    expect(Math.round(e.jupiterKm / e.mondKm / 100) * 100).toBe(1800);
  });
  it('Jupitermonde wie bei JPL Horizons, keiner vor oder hinter der Scheibe', () => {
    const horizons = { de: [[75, 106], [70, 103], [192, 272], [-180, -262]], en: [[33, 104], [45, 150], [97, 314], [-93, -325]] } as const;
    for (const s of ['de', 'en'] as const) {
      jupitermonde(s).forEach((m, i) => {
        expect(Math.hypot(m.rechts - horizons[s][i]![0], m.oben - horizons[s][i]![1]), m.id).toBeLessThan(15);
        expect(Math.hypot(m.rechts, m.oben)).toBeGreaterThan(40);
      });
    }
  });
  it('der Mond läuft an diesen Tagen rund 15 Grad je Tag nach Osten', () => {
    for (const s of ['de', 'en'] as const) {
      for (const n of [0, 1]) {
        const weg = amEkliptikhimmel('moon', ABEND[s] + n + 1).laengeDeg - amEkliptikhimmel('moon', ABEND[s] + n).laengeDeg;
        expect((weg + 360) % 360).toBeGreaterThan(14);
        expect((weg + 360) % 360).toBeLessThan(15.6);
      }
    }
  });
});

describe.each(['de', 'en'] as const)('Mond-Woche: Bücher (%s)', (sprache) => {
  const buecher = mondBuecher(sprache);
  const lang = buecher['thema-mond-lang']!.einstellungen;
  it('gleiche Kennung heißt gleiche Aufnahme und Dauer', () => {
    const alle = Object.values(buecher).flatMap((b) => b.einstellungen).filter((e) => e.id !== 'selbst');
    for (const e of alle) {
      const erste = alle.find((x) => x.id === e.id)!;
      expect([e.sprechtext, e.aussprache, e.dauer], e.id).toEqual([erste.sprechtext, erste.aussprache, erste.dauer]);
    }
  });
  it('`selbst` nur am Ende der sechs Kapitel-Shorts, am passenden Körper', () => {
    for (const [id, b] of Object.entries(buecher)) {
      const mit = !['thema-mond-lang', 'thema-mond-teaser'].includes(id);
      expect(b.einstellungen.filter((e) => e.id === 'selbst'), id).toHaveLength(mit ? 1 : 0);
      if (mit) expect(b.einstellungen.at(-1)!.punkte![0]!.ziel).toBe(id === 'thema-mondjupiter' ? 'jupiter' : 'moon');
    }
  });
  it('Kapitel zu je mindestens 10 s', () => {
    let start = 0;
    const starts: number[] = [];
    for (const e of lang) { if (e.kapitel) starts.push(start); start += e.dauer; }
    expect(starts).toHaveLength(5);
    for (const [i, s] of starts.entries()) expect((starts[i + 1] ?? start) - s).toBeGreaterThanOrEqual(10);
  });
});
