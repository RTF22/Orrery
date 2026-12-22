import { describe, it, expect } from 'vitest';
import {
  positionAt, positionAtTt, AU_KM, umlaufzeitTage, achsneigungDeg, ellipsenStuetzen, bahnellipseRelativKm,
  elementsAt,
} from './orbit';
import { bodies, bodyIndex, getBody } from '../data/index';
import { J2000, JD_MIN, JD_MAX, ttAusUtc } from './time';
import type { BodyIndex } from './types';

const betrag = (v: { x: number; y: number; z: number }) =>
  Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z);

/** Bekannte siderische Umlaufzeiten in Tagen (Lehrbuchwerte). */
const PERIODEN_TAGE: Record<string, number> = {
  mercury: 87.969, venus: 224.701, earth: 365.256, mars: 686.980,
  jupiter: 4332.589, saturn: 10759.22, uranus: 30685.4, neptune: 60189,
};

describe('positionAt', () => {
  it('setzt die Sonne in den Ursprung', () => {
    const p = positionAt('sun', bodyIndex, J2000 + 1234.5);
    expect(betrag(p)).toBeCloseTo(0, 9);
  });

  it('hält die Erde zwischen Perihel und Aphel', () => {
    // Bekannte Werte: 0.98329 AE (Perihel) bis 1.01671 AE (Aphel).
    let min = Infinity;
    let max = -Infinity;
    for (let t = 0; t < 366; t += 1) {
      const r = betrag(positionAt('earth', bodyIndex, J2000 + t)) / AU_KM;
      min = Math.min(min, r);
      max = Math.max(max, r);
    }
    expect(min).toBeCloseTo(0.98329, 3);
    expect(max).toBeCloseTo(1.01671, 3);
  });

  it('kehrt nach einer siderischen Periode an dieselbe Stelle zurück', () => {
    // Prüft, dass LDot im Datensatz zur bekannten Umlaufzeit passt.
    for (const [id, periode] of Object.entries(PERIODEN_TAGE)) {
      const p0 = positionAt(id, bodyIndex, J2000);
      const p1 = positionAt(id, bodyIndex, J2000 + periode);
      const abstand = betrag({ x: p1.x - p0.x, y: p1.y - p0.y, z: p1.z - p0.z });
      const a = getBody(id).orbit!.a * AU_KM;
      expect(abstand / a).toBeLessThan(0.005);
    }
  });

  it('erfüllt das dritte Keplersche Gesetz', () => {
    // a^3 / T^2 muss für alle Planeten nahe 1 liegen (AE und Jahre).
    for (const id of Object.keys(PERIODEN_TAGE)) {
      const a = getBody(id).orbit!.a;
      const tJahre = PERIODEN_TAGE[id]! / 365.25;
      expect((a ** 3) / (tJahre ** 2)).toBeCloseTo(1, 2);
    }
  });

  it('ordnet die Planeten nach Sonnenabstand', () => {
    const reihenfolge = ['mercury', 'venus', 'earth', 'mars',
                         'jupiter', 'saturn', 'uranus', 'neptune'];
    const abstaende = reihenfolge.map(
      (id) => betrag(positionAt(id, bodyIndex, J2000)) / AU_KM,
    );
    // Merkur und Venus können sich wegen Exzentrizität nicht überholen,
    // die Reihenfolge der Bahnradien ist strikt.
    for (let i = 1; i < abstaende.length; i++) {
      expect(abstaende[i]!).toBeGreaterThan(abstaende[i - 1]!);
    }
  });

  it('hält alle Bahnen nahe der Ekliptik', () => {
    // Keine Planetenbahn ist stärker als 8 Grad geneigt.
    for (const id of Object.keys(PERIODEN_TAGE)) {
      const p = positionAt(id, bodyIndex, J2000 + 500);
      const neigungGrad = Math.abs(Math.atan2(p.z, Math.hypot(p.x, p.y)) * 180 / Math.PI);
      expect(neigungGrad).toBeLessThan(8);
    }
  });
});

describe('umlaufzeitTage (Kepler III)', () => {
  it('liefert das siderische Jahr der Erde und den siderischen Monat', () => {
    expect(umlaufzeitTage(bodyIndex.earth!, bodyIndex)).toBeCloseTo(365.25, 0);
    expect(Math.abs(umlaufzeitTage(bodyIndex.earth!, bodyIndex)! - 365.25)).toBeLessThan(0.3);
    expect(Math.abs(umlaufzeitTage(bodyIndex.moon!, bodyIndex)! - 27.32)).toBeLessThan(0.2);
  });

  it('ist für die Sonne null', () => {
    expect(umlaufzeitTage(bodyIndex.sun!, bodyIndex)).toBeNull();
  });
});

describe('achsneigungDeg (gegen die eigene Bahn, Epoche J2000)', () => {
  /** Schiefe gegen die eigene Bahn laut NSSDC-Faktenblättern, Zeile „Obliquity to orbit". */
  const SCHIEFE: Record<string, number> = {
    mercury: 0.03, venus: 177.36, earth: 23.44, mars: 25.19,
    jupiter: 3.13, saturn: 26.73, uranus: 97.77, neptune: 28.32,
  };

  it('trifft die bekannten Werte der Planeten, rückläufige Drehung über 90°', () => {
    for (const [id, soll] of Object.entries(SCHIEFE)) {
      expect(Math.abs(achsneigungDeg(getBody(id), bodyIndex) - soll), id).toBeLessThan(0.1);
    }
  });

  it('misst Monde gegen ihre eigene Bahn, nicht gegen die Ekliptik', () => {
    // 6,68° gegen die eigene Bahn (Cassinis Gesetze, siehe moon.ts); gegen
    // die Ekliptik wären es 1,54°.
    expect(Math.abs(achsneigungDeg(getBody('moon'), bodyIndex) - 6.68)).toBeLessThan(0.1);
    // Gebunden rotierende Monde in der Äquatorebene ihres Planeten liegen nahe
    // 0°, nicht bei der Neigung des Planeten (Saturn 26,7°). Ariel und Oberon
    // laufen gegen den IAU-Nordpol rückläufig (i ≈ 180°) und haben eine
    // negative Periode: Beide Vorzeichen müssen sich aufheben.
    for (const id of ['io', 'titan', 'enceladus', 'charon', 'ariel', 'oberon']) {
      expect(achsneigungDeg(getBody(id), bodyIndex), id).toBeLessThan(1);
    }
  });

  it('misst Pluto bei positiver Periode über 90°', () => {
    // Plutos IAU-Pol folgt der Rechte-Hand-Regel (positive Periode) und liegt
    // auf der Südseite seiner Bahnebene; die Neigung übersteigt 90° also ohne
    // Vorzeichenwechsel über die Periode.
    expect(Math.abs(achsneigungDeg(getBody('pluto'), bodyIndex) - 119.6)).toBeLessThan(0.2);
  });

  it('nimmt für die Sonne den Winkel zur Ekliptiknormale', () => {
    expect(Math.abs(achsneigungDeg(getBody('sun'), bodyIndex) - 7.25)).toBeLessThan(0.01);
  });
});

describe('bahnellipseRelativKm (momentane Bahnellipse)', () => {
  const N = 512;
  const stuetzen = ellipsenStuetzen(N);

  function ellipse(id: string, jd: number): Float64Array {
    const ziel = new Float64Array((N + 1) * 3);
    expect(bahnellipseRelativKm(id, bodyIndex, jd, stuetzen, ziel), id).toBe(true);
    return ziel;
  }

  /** Kleinster Abstand des Punkts zu den Segmenten des Linienzugs. */
  function abstandZumZug(p: { x: number; y: number; z: number }, zug: Float64Array): number {
    let min = Infinity;
    for (let i = 0; i + 1 <= N; i++) {
      const ax = zug[i * 3]!, ay = zug[i * 3 + 1]!, az = zug[i * 3 + 2]!;
      const abx = zug[(i + 1) * 3]! - ax, aby = zug[(i + 1) * 3 + 1]! - ay, abz = zug[(i + 1) * 3 + 2]! - az;
      const apx = p.x - ax, apy = p.y - ay, apz = p.z - az;
      const laenge2 = abx * abx + aby * aby + abz * abz;
      const t = laenge2 === 0
        ? 0
        : Math.min(Math.max((apx * abx + apy * aby + apz * abz) / laenge2, 0), 1);
      min = Math.min(min, Math.hypot(apx - t * abx, apy - t * aby, apz - t * abz));
    }
    return min;
  }

  it('läuft zu jeder Zeit durch die Position des Körpers relativ zum Mutterkörper', () => {
    // Die Elemente vieler Monde wandern schnell (Erdmond: Knoten −19°, Perigäum
    // +41° pro Jahr). Die Ellipse zum Zeitpunkt jd muss den Körper dennoch
    // tragen — ohne Abtastung über die Zeit.
    for (const body of bodies) {
      if (body.orbit === null || body.parent === null) continue;
      for (const tage of [0, 30, 365, 3650, -3650]) {
        const jd = J2000 + tage;
        const selbst = positionAt(body.id, bodyIndex, jd);
        const mutter = positionAt(body.parent, bodyIndex, jd);
        const rel = { x: selbst.x - mutter.x, y: selbst.y - mutter.y, z: selbst.z - mutter.z };
        // Der Mond rechnet nach Meeus Kap. 47 (Evektion, Variation) und weicht von
        // der gezeichneten mittleren Ellipse ab: gemessen höchstens 1,84 % der
        // Entfernung (±3650 Tage), darin bis 0,4 % Überschätzung durch die 720
        // Stützpunkte. Alle anderen Körper bleiben bei 1e-4.
        const grenze = body.id === 'moon' ? 0.025 : 1e-4;
        expect(abstandZumZug(rel, ellipse(body.id, jd)) / betrag(rel), `${body.id}, ${tage} Tage`)
          .toBeLessThan(grenze);
      }
    }
  });

  it('schließt die Ellipse', () => {
    for (const id of ['mars', 'moon', 'eris']) {
      const z = ellipse(id, J2000);
      const luecke = Math.hypot(z[0]! - z[N * 3]!, z[1]! - z[N * 3 + 1]!, z[2]! - z[N * 3 + 2]!);
      expect(luecke / Math.hypot(z[0]!, z[1]!, z[2]!), id).toBeLessThan(1e-12);
    }
  });

  it('liefert für die Sonne keine Ellipse', () => {
    const ziel = new Float64Array((N + 1) * 3);
    expect(bahnellipseRelativKm('sun', bodyIndex, J2000, stuetzen, ziel)).toBe(false);
  });
});

describe('Zeitbereich', () => {
  // e, a und i sind linear in der Zeit: Liegen sie an beiden Rändern im
  // gültigen Bereich, dann überall dazwischen.
  it('hält jede fortgeschriebene Exzentrizität an beiden Rändern in [0, 1)', () => {
    for (const body of bodies) {
      if (body.orbit === null) continue;
      for (const jd of [JD_MIN, JD_MAX]) {
        const { e } = elementsAt(body.orbit, jd);
        expect(e, `${body.id} bei jd ${jd}`).toBeGreaterThanOrEqual(0);
        expect(e, `${body.id} bei jd ${jd}`).toBeLessThan(1);
      }
    }
  });

  it('rechnet jede Position an beiden Rändern', () => {
    for (const body of bodies) {
      for (const jd of [JD_MIN, JD_MAX]) {
        expect(() => positionAt(body.id, bodyIndex, jd), `${body.id} bei jd ${jd}`).not.toThrow();
      }
    }
  });
});

describe('Zeitskala der Bahnen (Uhr UTC, Bahn TT)', () => {
  const jd = 2461315.5; // 2026-10-02 0h UTC

  it('rechnet positionAt zur Uhrzeit als positionAtTt zu TT', () => {
    for (const id of ['earth', 'moon', 'mars', 'io']) {
      const a = positionAt(id, bodyIndex, jd);
      const b = positionAtTt(id, bodyIndex, ttAusUtc(jd));
      expect(a.x).toBe(b.x);
      expect(a.y).toBe(b.y);
      expect(a.z).toBe(b.z);
    }
  });

  it('verschiebt die Erde 2026 um ΔT mal Bahngeschwindigkeit (rund 2 250 km)', () => {
    const a = positionAt('earth', bodyIndex, jd);
    const b = positionAtTt('earth', bodyIndex, jd);
    const d = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
    expect(d).toBeGreaterThan(1800);
    expect(d).toBeLessThan(2700);
  });

  it.each([JD_MIN, JD_MAX])('liefert bei JD %d endliche Positionen für Sonne, Erde, Mond und Mars', (rand) => {
    for (const id of ['sun', 'earth', 'moon', 'mars']) {
      const p = positionAt(id, bodyIndex, rand);
      expect(Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z), id).toBe(true);
    }
  });
});

describe('schwerpunktMit (Körpermittelpunkt aus dem Schwerpunkt)', () => {
  // Testkörper: Planet „primus" auf Kreisbahn um die Sonne, Trabant „secundus"
  // auf Kreisbahn um primus, Massenverhältnis 1 : 9 (μ = 0,1).
  const kreis = (a: number, L: number) => ({
    a, aDot: 0, e: 0, eDot: 0, i: 0, iDot: 0, L, LDot: 0, lp: 0, lpDot: 0,
    node: 0, nodeDot: 0, frame: 'ecliptic' as const,
  });
  const physik = (massKg: number) => ({
    radiusKm: 1000, massKg, rotationPeriodH: 10, pole: { raDeg: 0, decDeg: 90 }, rotationAtEpochDeg: 0,
  });
  const index = {
    sun: { ...bodyIndex['sun']! },
    primus: {
      id: 'primus', parent: 'sun', kind: 'planet' as const, orbit: kreis(1, 0), physical: physik(9e24),
      appearance: { color: '#fff' }, info: { nameKey: 'x' }, schwerpunktMit: 'secundus',
    },
    secundus: {
      id: 'secundus', parent: 'primus', kind: 'moon' as const, orbit: kreis(0.001, 90), physical: physik(1e24),
      appearance: { color: '#fff' }, info: { nameKey: 'x' },
    },
  } as unknown as BodyIndex;

  it('zieht den Massenanteil des Trabanten ab und hält den Schwerpunkt auf der Bahn', () => {
    const p = positionAtTt('primus', index, J2000);
    const s = positionAtTt('secundus', index, J2000);
    const schwerpunkt = { x: p.x + 0.1 * (s.x - p.x), y: p.y + 0.1 * (s.y - p.y), z: p.z + 0.1 * (s.z - p.z) };
    expect(schwerpunkt.x).toBeCloseTo(AU_KM, 3);
    expect(schwerpunkt.y).toBeCloseTo(0, 3);
    expect(Math.hypot(p.x - AU_KM, p.y, p.z)).toBeCloseTo(0.1 * 0.001 * AU_KM, 3);
  });
});
