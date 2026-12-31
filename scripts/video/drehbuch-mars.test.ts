import { describe, expect, it } from 'vitest';
import { bodyIndex } from '../../src/data/index';
import { naechsteOpposition } from '../../src/sim/geozentrisch';
import { dateToJd } from '../../src/sim/time';
import {
  JD_ANKUNFT, JD_ERDBLICK, JD_FENSTER_2028, JD_KAPITEL, JD_START, JD_MUSTER_BIS, JD_MUSTER_VON, JD_OPPOSITION_MARS, JD_PHOBOS, JD_STILLSTAND, JD_WIEDER_VOR, marsBuecher,
} from './drehbuch-mars';
import { erdblickWerte, mondRichtung, SONNE_HOEHE_DEG, vomOrt } from './einblendungen-erdblick';
import { monateSeitStart, naechstesFenster, polar, sonde, transfer, verfehlt } from './einblendungen-fenster';
import { KETTE, mondJeMars, VERGROESSERUNG } from './einblendungen-groesse';
import { flughoeheKm, marsDrehungH, phobosuhr, phobosUmlaufH } from './einblendungen-phobos';
import { marsAbstandMio, marsLaenge, schleifenZeiten, stehtStill } from './einblendungen-mars';

const jd = (utc: string): number => dateToJd(new Date(`${utc}Z`));

/** Tag der größten (`+1`) oder kleinsten (`-1`) geozentrischen Länge im Fenster, auf Viertelstunden. */
function wende(von: number, bis: number, sinn: 1 | -1): number {
  let beste = von;
  for (let t = von; t <= bis; t += 1 / 96) if (sinn * marsLaenge(t) > sinn * marsLaenge(beste)) beste = t;
  return beste;
}

describe('Mars-Woche: behauptete Zahlen', () => {
  it('Stillstand am 10. Januar 2027, danach läuft der Mars rückwärts', () => {
    const t = wende(jd('2026-12-20T00:00'), jd('2027-02-10T00:00'), 1);
    expect(Math.abs(t - jd('2027-01-10T12:00'))).toBeLessThan(0.5);
    expect(Math.abs(JD_STILLSTAND - t)).toBeLessThan(0.5);
    expect(marsLaenge(JD_STILLSTAND + 20)).toBeLessThan(marsLaenge(JD_STILLSTAND));
  });
  it('„Stillstand“ steht erst vom 10. Januar an im Bild', () => {
    expect(stehtStill(jd('2027-01-09T23:00'))).toBe(false);
    expect(stehtStill(jd('2027-01-10T01:00'))).toBe(true);
  });
  it('rückläufig bis Anfang April, dann wieder nach Osten', () => {
    const t = wende(jd('2027-03-01T00:00'), jd('2027-05-10T00:00'), -1);
    expect(Math.abs(t - jd('2027-04-01T12:00'))).toBeLessThan(0.5);
    expect(Math.abs(JD_WIEDER_VOR - t)).toBeLessThan(0.5);
    expect(marsLaenge(JD_WIEDER_VOR + 20)).toBeGreaterThan(marsLaenge(JD_WIEDER_VOR));
  });
  it('sieben Schleifen in 15 Jahren', () => {
    expect((JD_MUSTER_BIS - JD_MUSTER_VON) / 365.25).toBeCloseTo(15, 2);
    expect(schleifenZeiten()).toHaveLength(7);
  });
  it('Opposition am 19. Februar 2027, im Februar am nächsten', () => {
    const o = naechsteOpposition('mars', bodyIndex, jd('2026-10-01T00:00'))!;
    expect(Math.abs(o - jd('2027-02-19T15:41'))).toBeLessThan(0.05);
    expect(Math.abs(JD_OPPOSITION_MARS - o)).toBeLessThan(0.05);
    let naechster = JD_STILLSTAND;
    for (let t = JD_STILLSTAND; t <= JD_WIEDER_VOR; t += 0.25) if (marsAbstandMio(t) < marsAbstandMio(naechster)) naechster = t;
    expect(naechster).toBeGreaterThanOrEqual(jd('2027-02-01T00:00'));
    expect(naechster).toBeLessThan(jd('2027-03-01T00:00'));
    expect(Math.round(marsAbstandMio(naechster))).toBe(101);
  });
});

describe('Mars-Woche: Kapitel „Größe“', () => {
  it('140 Marsscheiben sind knapp so breit wie der Vollmond, 140-fach vergrößert ist der Mars mondgroß', () => {
    for (const t of [JD_KAPITEL, jd('2027-02-20T23:00')]) {
      expect(mondJeMars(t)).toBeGreaterThan(KETTE);
      expect(mondJeMars(t)).toBeLessThan(KETTE * 1.04);
    }
    expect(VERGROESSERUNG / mondJeMars()).toBeCloseTo(1, 1);
  });
});

describe('Mars-Woche: Kapitel „Phobos“', () => {
  it('Umlauf unter 8 Stunden, Marsdrehung über 24, Flughöhe rund 6000 km', () => {
    expect(phobosUmlaufH()).toBeLessThan(8);
    expect(marsDrehungH()).toBeGreaterThan(24);
    expect(Math.abs(flughoeheKm() - 6000)).toBeLessThan(100);
  });
  it('die gezeigte Uhr: drei Umläufe in einem Marstag, Aufgang immer im Westen, Untergang im Osten', () => {
    const tag = marsDrehungH() / 24;
    expect(Math.floor(phobosuhr(JD_PHOBOS + tag).phobos / 360)).toBe(3);
    let vorher = phobosuhr(JD_PHOBOS);
    expect(vorher.sichtbar).toBe(false);
    let aufgaenge = 0;
    for (let t = JD_PHOBOS; t <= JD_PHOBOS + tag; t += 1 / 1440) {
      const u = phobosuhr(t);
      // Vom Boden aus läuft Phobos stets nach Osten: Er holt das Fähnchen ein.
      expect(u.phobos - u.faehnchen).toBeGreaterThanOrEqual(vorher.phobos - vorher.faehnchen);
      if (u.sichtbar && !vorher.sichtbar) { expect(u.abstand).toBeLessThan(0); aufgaenge++; }
      if (!u.sichtbar && vorher.sichtbar) expect(u.abstand).toBeGreaterThan(0);
      vorher = u;
    }
    expect(aufgaenge).toBe(3);
  });
});

describe('Mars-Woche: Kapitel „Startfenster“', () => {
  it('die Beispielbahn: a 1,281 AE, e 0,226, gut acht Monate', () => {
    const b = transfer();
    expect(b.a).toBeCloseTo(1.281, 2);
    expect(b.e).toBeCloseTo(0.226, 2);
    expect(JD_ANKUNFT - JD_START).toBe(265);
    // Die Kepler-Flugzeit passt zu den Kalendertagen: Es ist keine zurechtgebogene Bahn.
    expect(Math.abs(b.tage - (JD_ANKUNFT - JD_START))).toBeLessThan(1.5);
    expect((JD_ANKUNFT - JD_START) / (365.25 / 12)).toBeGreaterThan(8);
  });
  it('Start an der Erde, Ankunft beim Mars, dazwischen nicht gleichmäßig', () => {
    for (const [t, id] of [[JD_START, 'earth'], [JD_ANKUNFT, 'mars']] as const) {
      expect(sonde(t).r).toBeCloseTo(polar(id, t).r, 3);
      expect(sonde(t).laenge).toBeCloseTo(polar(id, t).laenge, 2);
    }
    // Anfangs, nahe der Sonne, ist sie schneller als am Ende.
    expect(sonde(JD_START + 60).laenge - sonde(JD_START).laenge)
      .toBeGreaterThan(1.3 * (sonde(JD_ANKUNFT).laenge - sonde(JD_ANKUNFT - 60).laenge));
  });
  it('das Fenster liegt Anfang November 2026, das nächste Ende 2028 (diesmal 25 Monate, im Mittel 26)', () => {
    expect(Math.abs(verfehlt(JD_START))).toBeLessThan(0.7);
    expect(Math.abs(naechstesFenster() - JD_FENSTER_2028)).toBeLessThan(1);
    expect(naechstesFenster()).toBeGreaterThan(jd('2028-11-01T00:00'));
    expect(naechstesFenster()).toBeLessThan(jd('2029-01-01T00:00'));
    expect(Math.round(monateSeitStart(JD_FENSTER_2028))).toBe(25);
    expect(Math.round(779.94 / (365.25 / 12))).toBe(26);
  });
});

describe('Mars-Woche: Kapitel „Erdblick“', () => {
  it('121 Mio. km, 25 Grad neben der Sonne, Sichel zu 15 %, Mond 0,1 Grad daneben', () => {
    const w = erdblickWerte(JD_ERDBLICK);
    expect(Math.round(w.abstandKm / 1e6)).toBe(121);
    expect(w.sonnenabstandDeg).toBeCloseTo(25.2, 0);
    expect(Math.round(w.anteil * 100)).toBe(15);
    expect(w.erdDurchmesserSek).toBeCloseTo(21.7, 0);
    expect(Math.abs(w.mondMinuten - 6.2)).toBeLessThan(0.3);
    expect((w.mondMinuten / 60).toFixed(1)).toBe('0.1');
  });
  it('am gezeigten Ort steht die Erde abends über der untergegangenen Sonne, im Westen', () => {
    const erde = vomOrt('earth');
    const sonne = vomOrt('sun');
    expect(sonne.hoeheDeg).toBeCloseTo(SONNE_HOEHE_DEG, 3);
    expect(erde.hoeheDeg).toBeGreaterThan(10);
    expect(sonne.azimutDeg).toBeGreaterThan(250);
    expect(sonne.azimutDeg).toBeLessThan(320);
    const r = mondRichtung();
    expect(Math.hypot(r.x, r.y)).toBeCloseTo(1, 6);
  });
});

describe.each(['de', 'en'] as const)('Mars-Woche: Bücher (%s)', (sprache) => {
  const MARS_BUECHER = marsBuecher(sprache);
  it('jedes Kapitel der Langfassung ist mit derselben Aufnahme auch ein Short', () => {
    const lang = MARS_BUECHER['thema-mars-lang']!.einstellungen;
    for (const [id, buch] of Object.entries(MARS_BUECHER)) {
      if (id === 'thema-mars-lang' || id === 'thema-mars-teaser') continue;
      expect(buch.einstellungen.at(-1)!.id, id).toBe('selbst');
      for (const e of buch.einstellungen.slice(0, -1)) {
        const l = lang.find((x) => x.id === e.id)!;
        expect([l.sprechtext, l.aussprache, l.dauer], `${id}/${e.id}`).toEqual([e.sprechtext, e.aussprache, e.dauer]);
      }
    }
  });
  it('mindestens drei Kapitel zu je mindestens 10 s', () => {
    const lang = MARS_BUECHER['thema-mars-lang']!.einstellungen;
    let start = 0;
    const starts: number[] = [];
    for (const e of lang) { if (e.kapitel) starts.push(start); start += e.dauer; }
    expect(starts[0]).toBe(0);
    expect(starts.length).toBeGreaterThanOrEqual(3);
    for (const [i, s] of starts.entries()) expect((starts[i + 1] ?? start) - s).toBeGreaterThanOrEqual(10);
  });
});
