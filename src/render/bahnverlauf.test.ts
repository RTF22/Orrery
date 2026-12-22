import { describe, it, expect } from 'vitest';
import {
  bahnPhase, umlaufsinn, verlaufDeckkraft, fremdFaktor, gleichesSystem, erzeugeSystemradien,
  DECKKRAFT_KOPF, DECKKRAFT_SCHWANZ, FREMD_AB_PX, FREMD_VOLL_PX, FREMD_REST,
} from './bahnverlauf';
import { bodies, bodyIndex } from '../data/index';
import { bahnellipseRelativKm, ellipsenStuetzen, positionAt, umlaufzeitTage, velocityAt } from '../sim/orbit';
import { J2000 } from '../sim/time';
import type { Vec3 } from '../sim/types';

const N = 512;
const STUETZEN = ellipsenStuetzen(N);
const minus = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });

describe('verlaufDeckkraft', () => {
  it('ist am Körper am hellsten und fällt stetig ab', () => {
    expect(verlaufDeckkraft(0)).toBeCloseTo(DECKKRAFT_KOPF);
    expect(verlaufDeckkraft(1)).toBeCloseTo(DECKKRAFT_SCHWANZ);
    expect(DECKKRAFT_KOPF).toBe(0.7);
    expect(DECKKRAFT_SCHWANZ).toBe(0.18);
    for (let i = 0; i < 100; i++) {
      const hier = verlaufDeckkraft(i / 100);
      const weiter = verlaufDeckkraft((i + 1) / 100);
      expect(weiter).toBeLessThan(hier);
      expect(hier - weiter).toBeLessThan(0.02);
    }
  });
});

describe('fremdFaktor', () => {
  it('nimmt fremde Bahnen erst bei sichtbarer Scheibe zurück', () => {
    expect(fremdFaktor(0)).toBe(1);
    expect(fremdFaktor(FREMD_AB_PX)).toBe(1);
    expect(fremdFaktor(FREMD_VOLL_PX)).toBeCloseTo(FREMD_REST);
    expect(fremdFaktor(5000)).toBeCloseTo(0.15);
  });

  it('blendet dazwischen ohne Sprung', () => {
    for (let px = FREMD_AB_PX; px < FREMD_VOLL_PX; px++) {
      const abnahme = fremdFaktor(px) - fremdFaktor(px + 1);
      expect(abnahme).toBeGreaterThan(0);
      expect(abnahme).toBeLessThan(0.02);
    }
  });
});

describe('gleichesSystem', () => {
  it('ordnet Monde ihrem Planeten zu', () => {
    expect(gleichesSystem('io', 'jupiter')).toBe(true);
    expect(gleichesSystem('jupiter', 'io')).toBe(true);
    expect(gleichesSystem('io', 'europa')).toBe(true);
    expect(gleichesSystem('mars', 'mars')).toBe(true);
    expect(gleichesSystem('earth', 'mars')).toBe(false);
    expect(gleichesSystem('io', 'moon')).toBe(false);
    expect(gleichesSystem('sun', 'mars')).toBe(false);
  });
});

describe('erzeugeSystemradien', () => {
  it('liefert je Bahn den größten Radius außerhalb ihres Systems', () => {
    const radien = erzeugeSystemradien();
    // Die Reihenfolge darf nichts ändern: auch ein später gemeldetes Mitglied
    // des zweitgrößten Systems kann es an die Spitze heben.
    for (const [id, px] of [['earth', 50], ['io', 40], ['mars', 30], ['jupiter', 200], ['moon', 10]] as const) {
      radien.melde(id, px);
    }
    expect(radien.fremdRadius('mars')).toBe(200);
    expect(radien.fremdRadius('moon')).toBe(200);
    expect(radien.fremdRadius('jupiter')).toBe(50);
    expect(radien.fremdRadius('europa')).toBe(50);
  });

  it('zählt die Sonne nie und beginnt nach leeren von vorn', () => {
    const radien = erzeugeSystemradien();
    radien.melde('sun', 500);
    expect(radien.fremdRadius('mars')).toBe(0);
    radien.melde('jupiter', 200);
    expect(radien.fremdRadius('mars')).toBe(200);
    expect(radien.fremdRadius('io')).toBe(0);
    radien.leeren();
    expect(radien.fremdRadius('mars')).toBe(0);
  });

  it('bleibt stetig, wenn ein Körper schrumpft und ein anderer wächst', () => {
    const radien = erzeugeSystemradien();
    const vorher = new Map<string, number>();
    for (let px = 0; px <= 300; px++) {
      radien.leeren();
      radien.melde('earth', 300 - px);
      radien.melde('mars', px);
      for (const id of ['earth', 'moon', 'mars', 'venus']) {
        const faktor = fremdFaktor(radien.fremdRadius(id));
        if (px > 0) expect(Math.abs(faktor - vorher.get(id)!), `${id} ${px}`).toBeLessThan(0.02);
        vorher.set(id, faktor);
      }
    }
  });
});

describe('bahnPhase', () => {
  // Quadrat mit vier Segmenten, geschlossen: der fünfte Punkt ist der erste.
  const quadrat = new Float64Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0, 0, 0, 0]);

  it('interpoliert zwischen den Stützpunkten', () => {
    expect(bahnPhase(quadrat, 5, { x: 0.25, y: -0.1, z: 0 })).toBeCloseTo(0.0625, 12);
    expect(bahnPhase(quadrat, 5, { x: 1.2, y: 0.75, z: 0.3 })).toBeCloseTo(0.4375, 12);
  });

  it('findet auch die Stelle im letzten Segment vor der Nahtstelle', () => {
    expect(bahnPhase(quadrat, 5, { x: 0, y: 0.1, z: 0 })).toBeCloseTo(0.975, 12);
  });

  it('liest den Umlaufsinn an der Stelle der Phase ab', () => {
    expect(umlaufsinn(quadrat, 5, 0.1, { x: 1, y: 0, z: 0 })).toBe(1);
    expect(umlaufsinn(quadrat, 5, 0.1, { x: -1, y: 0, z: 0 })).toBe(-1);
    expect(umlaufsinn(quadrat, 5, 0.6, { x: -1, y: 0, z: 0 })).toBe(1);
  });

  for (const [zeit, jd] of [['J2000', J2000], ['JD 2461396', 2461396]] as const) {
    it(`läuft bei jedem Körper in Umlaufrichtung voran (${zeit})`, () => {
      const zug = new Float64Array((N + 1) * 3);
      for (const body of bodies) {
        if (body.orbit === null || body.parent === null) continue;
        const mutter = body.parent;
        const relativ = (t: number): Vec3 =>
          minus(positionAt(body.id, bodyIndex, t), positionAt(mutter, bodyIndex, t));
        const v = minus(velocityAt(body.id, bodyIndex, jd), velocityAt(mutter, bodyIndex, jd));
        // Beide Stellen auf der Ellipse des ersten Zeitpunkts.
        bahnellipseRelativKm(body.id, bodyIndex, jd, STUETZEN, zug);
        const hier = bahnPhase(zug, N + 1, relativ(jd));
        const spaeter = bahnPhase(zug, N + 1, relativ(jd + umlaufzeitTage(body, bodyIndex)! / 200));
        const roh = umlaufsinn(zug, N + 1, hier, v) * (spaeter - hier);
        const vorschub = roh - Math.round(roh);
        expect(vorschub, body.id).toBeGreaterThan(0);
        expect(vorschub, body.id).toBeLessThanOrEqual(0.03);
      }
    });
  }
});
