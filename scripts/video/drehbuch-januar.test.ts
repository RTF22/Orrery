import { describe, expect, it } from 'vitest';
import { bodyIndex } from '../../src/data/index';
import { SCENES } from '../../src/data/scenes';
import { geozentrischeRichtung } from '../../src/sim/geozentrisch';
import { AU_KM, positionAt } from '../../src/sim/orbit';
import { dateToJd } from '../../src/sim/time';
import { gesamtdauer } from './drehbuch';
import type { Einstellung } from './drehbuch';
import { zustandFuer } from './regie';
import { GALILEI, JD_APHEL, JD_GALILEI, JD_PERIHEL, SONNENNAEHE } from './drehbuch-januar';

const jd = (utc: string): number => dateToJd(new Date(`${utc}Z`));
const sonneKm = (t: number): number => {
  const p = positionAt('earth', bodyIndex, t);
  return Math.hypot(p.x, p.y, p.z);
};

/** Abstand von der Jupitermitte in Jupiterradien am Himmel, Osten (am Nordhimmel links) positiv. */
function stellung(id: string, t: number): number {
  const j = geozentrischeRichtung('jupiter', bodyIndex, t);
  const m = geozentrischeRichtung(id, bodyIndex, t);
  const p = positionAt('jupiter', bodyIndex, t);
  const e = positionAt('earth', bodyIndex, t);
  const radius = bodyIndex['jupiter']!.physical.radiusKm / Math.hypot(p.x - e.x, p.y - e.y, p.z - e.z);
  return (Math.atan2(m.y, m.x) - Math.atan2(j.y, j.x)) / radius;
}
const alle = (tag: number): Record<'io' | 'europa' | 'ganymede' | 'callisto', number> => ({
  io: stellung('io', JD_GALILEI + tag), europa: stellung('europa', JD_GALILEI + tag),
  ganymede: stellung('ganymede', JD_GALILEI + tag), callisto: stellung('callisto', JD_GALILEI + tag),
});

describe('Short Sonnennähe: Zahlen aus der Simulation', () => {
  it('nächster und fernster Punkt des Jahres 2027 am 3. Januar und 5. Juli', () => {
    expect(Math.abs(JD_PERIHEL - jd('2027-01-03T02:20'))).toBeLessThan(0.001);
    expect(Math.abs(JD_APHEL - jd('2027-07-05T05:00'))).toBeLessThan(0.001);
    for (const d of [0.5, 1, 30]) {
      for (const s of [-d, d]) {
        expect(sonneKm(JD_PERIHEL + s)).toBeGreaterThan(sonneKm(JD_PERIHEL));
        expect(sonneKm(JD_APHEL + s)).toBeLessThan(sonneKm(JD_APHEL));
      }
    }
  });
  it('147,1 und 152,1 Millionen km', () => {
    expect(sonneKm(JD_PERIHEL) / 1e6).toBeCloseTo(147.1, 1);
    expect(sonneKm(JD_APHEL) / 1e6).toBeCloseTo(152.1, 1);
    expect(AU_KM / 1e6).toBeCloseTo(149.6, 1);
  });
  it('dauert höchstens 50 s', () => expect(gesamtdauer(SONNENNAEHE)).toBeLessThanOrEqual(50));
});

describe('Short Galilei: Stellungen wie im Sidereus Nuncius', () => {
  it('beginnt am 7. Januar 1610 um 17:30 UTC', () => {
    expect(Math.abs(JD_GALILEI - jd('1610-01-07T17:30'))).toBeLessThan(0.001);
  });
  it('7. Januar: Io und Europa als ein Punkt und Kallisto im Osten, Ganymed im Westen', () => {
    const s = alle(0);
    expect(Math.abs(s.io - s.europa)).toBeLessThan(0.7);
    expect(s.io).toBeGreaterThan(2);
    expect(s.callisto).toBeGreaterThan(20);
    expect(s.ganymede).toBeLessThan(-10);
  });
  it('8. Januar: drei im Westen, Kallisto weit im Osten', () => {
    const s = alle(1);
    for (const x of [s.io, s.europa, s.ganymede]) expect(x).toBeLessThan(-2);
    expect(s.callisto).toBeGreaterThan(25);
  });
  it('10. Januar: Io vor oder hinter Jupiter, Europa und Ganymed dicht beisammen, Kallisto weiter im Osten', () => {
    const s = alle(3);
    expect(Math.abs(s.io)).toBeLessThan(1);
    expect(Math.abs(s.europa - s.ganymede)).toBeLessThan(1.5);
    expect(s.europa).toBeGreaterThan(5);
    expect(s.callisto).toBeGreaterThan(15);
  });
  it('13. Januar: einer im Osten, drei im Westen', () => {
    const s = Object.values(alle(6));
    expect(s.filter((x) => x > 2)).toHaveLength(1);
    expect(s.filter((x) => x < -2)).toHaveLength(3);
  });
  it('alle vier Monde bleiben in der Breite der Szene', () => {
    const szene = SCENES.find((x) => x.id === 'galilei-1610')!;
    const p = positionAt('jupiter', bodyIndex, JD_GALILEI);
    const e = positionAt('earth', bodyIndex, JD_GALILEI);
    const radiusGrad = (bodyIndex['jupiter']!.physical.radiusKm / Math.hypot(p.x - e.x, p.y - e.y, p.z - e.z)) * 180 / Math.PI;
    for (let tag = 0; tag <= 8; tag += 0.1) {
      for (const x of Object.values(alle(tag))) expect(Math.abs(x) * radiusGrad).toBeLessThan(szene.himmel!.querDeg / 2);
    }
  });
  it('das Fernrohrbild ist ab der zweiten Einstellung eng, der Auftakt endet eng', () => {
    const zoom = SCENES.find((x) => x.id === 'galilei-1610')!.himmel!.fernrohr!.zoomSec;
    const [auftakt, ...rest] = GALILEI.einstellungen as [Einstellung, ...Einstellung[]];
    expect(auftakt.szene!.startSek + auftakt.dauer).toBeGreaterThanOrEqual(zoom);
    for (const e of rest) expect(e.szene!.startSek, e.id).toBeGreaterThanOrEqual(zoom);
  });
  it('auch vergrößert bleiben alle vier Monde im Bild', () => {
    for (const e of GALILEI.einstellungen.slice(1)) {
      for (let t = 0; t <= e.dauer; t += 0.25) {
        const { zoom, time } = zustandFuer(e, t);
        // Jupiterradius im Entwurf: 9,2 px bei Zoom 1; 270 px bis zum Rand.
        for (const x of Object.values(alle(time.jd - JD_GALILEI))) expect(Math.abs(x) * 9.2 * zoom, `${e.id} ${t}`).toBeLessThan(258);
      }
    }
  });
  it('dauert höchstens 60 s', () => expect(gesamtdauer(GALILEI)).toBeLessThanOrEqual(60));
});
