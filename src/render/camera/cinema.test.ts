import { describe, it, expect } from 'vitest';
import { blickzielVon, cinemaTargetFor, systemRadiusKm } from './cinema';
import { plannedSceneAt } from '../../sim/director';
import { SCENES } from '../../data/scenes';
import { scaledPositionAt, scaledRadius, SCALE_PRESETS } from '../../sim/scale';
import { positionAt, velocityAt } from '../../sim/orbit';
import { J2000 } from '../../sim/time';
import { bodyIndex } from '../../data/index';
import { DEFAULT_STATE } from '../../store';
import type { Scene } from '../../data/scenes';
import type { Vec3 } from '../../sim/types';

const jd = DEFAULT_STATE.time.jd;
const s = DEFAULT_STATE.scale;

const abstand = (
  a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number },
): number => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/** Eine Szene mit fester Variation, damit die Erwartungen exakt sind. */
function feste(scene: Scene) {
  return {
    scene, nummer: 0,
    azimuthDeg: scene.params.azimuthDeg,
    elevationDeg: scene.params.elevationDeg,
    distanceFactor: 1,
  };
}

const szene = (id: string): Scene => SCENES.find((x) => x.id === id)!;

/** Frühere Fassung von „Von Neptun zur fernen Sonne": Standort Neptun, fester Blick zur Sonne. */
const statischMitBlickziel: Scene = {
  id: 'test-static-lookat', titleKey: 'scene.ferneSonne', targetId: 'neptune', lookAtId: 'sun',
  path: 'static', distanceBasis: 'bodyRadius',
  params: { distanceInRadii: 12, elevationDeg: 15, azimuthDeg: 120, azimuthRateDegPerSec: 0 },
  durationSec: 30, timeRateDaysPerSec: 0.5,
  variation: { azimuthDeg: [0, 0], elevationDeg: [0, 0], distanceFactor: [1, 1] },
};

describe('systemRadiusKm', () => {
  it('entspricht dem dargestellten Abstand des äußersten Planeten', () => {
    const neptun = scaledPositionAt('neptune', bodyIndex, jd, s);
    expect(systemRadiusKm(jd, s)).toBeCloseTo(Math.hypot(neptun.x, neptun.y, neptun.z), 3);
  });

  it('wächst, wenn die Abstandskompression nachlässt', () => {
    const gestaucht = systemRadiusKm(jd, { ...s, distanceExponent: 0.4 });
    const echt = systemRadiusKm(jd, { ...s, distanceExponent: 1 });
    expect(echt).toBeGreaterThan(gestaucht);
  });
});

describe('cinemaTargetFor', () => {
  it('setzt den Blickpunkt auf den Standortkörper', () => {
    const ziel = cinemaTargetFor(feste(szene('saturn-streiflicht')), 0, jd, s);
    const saturn = scaledPositionAt('saturn', bodyIndex, jd, s);
    expect(abstand(ziel.lookAtKm, saturn)).toBeLessThan(1);
  });

  it('blickt bei gesetztem lookAtId auf den anderen Körper', () => {
    // „Von Neptun zur fernen Sonne": Standort Neptun, Blick zur Sonne.
    const ziel = cinemaTargetFor(feste(statischMitBlickziel), 0, jd, s);
    expect(abstand(ziel.lookAtKm, { x: 0, y: 0, z: 0 })).toBeLessThan(1);

    const neptun = scaledPositionAt('neptune', bodyIndex, jd, s);
    const radius = scaledRadius(bodyIndex.neptune!, s);
    // Die Kamera steht trotzdem bei Neptun, nicht bei der Sonne.
    expect(abstand(ziel.positionKm, neptun)).toBeLessThan(radius * 30);
  });

  it('hält den vorgegebenen Abstand in Körperradien ein', () => {
    const geplant = feste(szene('saturn-streiflicht'));
    const ziel = cinemaTargetFor(geplant, 0, jd, s);
    const saturn = scaledPositionAt('saturn', bodyIndex, jd, s);
    const erwartet = scaledRadius(bodyIndex.saturn!, s) * geplant.scene.params.distanceInRadii;
    expect(abstand(ziel.positionKm, saturn) / erwartet).toBeCloseTo(1, 2);
  });

  it('skaliert den Abstand mit dem Variationsfaktor', () => {
    const basis = feste(szene('saturn-streiflicht'));
    const weiter = { ...basis, distanceFactor: 2 };
    const saturn = scaledPositionAt('saturn', bodyIndex, jd, s);
    const nah = abstand(cinemaTargetFor(basis, 0, jd, s).positionKm, saturn);
    const fern = abstand(cinemaTargetFor(weiter, 0, jd, s).positionKm, saturn);
    expect(fern / nah).toBeCloseTo(2, 2);
  });

  it('dreht sich bei orbit mit der vorgegebenen Rate', () => {
    const geplant = feste(szene('saturn-streiflicht'));
    const saturn = scaledPositionAt('saturn', bodyIndex, jd, s);
    const start = cinemaTargetFor(geplant, 0, jd, s).positionKm;
    const spaeter = cinemaTargetFor(geplant, 10, jd, s).positionKm;

    // Zehn Sekunden mal 0,8 Grad je Sekunde sind acht Grad.
    const winkel = (p: { x: number; y: number }): number =>
      Math.atan2(p.y - saturn.y, p.x - saturn.x);
    const differenzGrad = ((winkel(spaeter) - winkel(start)) * 180) / Math.PI;
    expect(differenzGrad).toBeCloseTo(8, 1);
  });

  it('steht bei static still', () => {
    const geplant = feste(statischMitBlickziel);
    const a = cinemaTargetFor(geplant, 0, jd, s).positionKm;
    const b = cinemaTargetFor(geplant, 20, jd, s).positionKm;
    expect(abstand(a, b)).toBeLessThan(1);
  });

  it('zieht bei flyby seitlich vorbei und kommt dem Körper in der Mitte am nächsten', () => {
    const geplant = feste(szene('jupiter-vorbeiflug'));
    const jupiter = scaledPositionAt('jupiter', bodyIndex, jd, s);
    const dauer = geplant.scene.durationSec;
    const anfang = abstand(cinemaTargetFor(geplant, 0, jd, s).positionKm, jupiter);
    const mitte = abstand(cinemaTargetFor(geplant, dauer / 2, jd, s).positionKm, jupiter);
    const ende = abstand(cinemaTargetFor(geplant, dauer, jd, s).positionKm, jupiter);

    expect(mitte).toBeLessThan(anfang);
    expect(mitte).toBeLessThan(ende);
    expect(anfang / ende).toBeCloseTo(1, 1); // symmetrisch
  });

  it('steht bei chase hinter dem Körper', () => {
    const geplant = feste(szene('merkurjagd'));
    const ziel = cinemaTargetFor(geplant, 0, jd, s);
    const merkur = scaledPositionAt('mercury', bodyIndex, jd, s);
    const nachKamera = {
      x: ziel.positionKm.x - merkur.x,
      y: ziel.positionKm.y - merkur.y,
      z: ziel.positionKm.z - merkur.z,
    };
    // Die Kamera liegt entgegen der Flugrichtung: Das Skalarprodukt aus
    // Geschwindigkeit und Kameraversatz ist negativ.
    const v = velocityAt('mercury', bodyIndex, jd);
    expect(v.x * nachKamera.x + v.y * nachKamera.y + v.z * nachKamera.z).toBeLessThan(0);
  });

  it('stellt die Systemschau auf die Systemgröße ein, nicht auf den Sonnenradius', () => {
    const geplant = feste(szene('systemblick'));
    const ziel = cinemaTargetFor(geplant, 0, jd, s);
    const erwartet = systemRadiusKm(jd, s) * geplant.scene.params.distanceInRadii;
    expect(abstand(ziel.positionKm, { x: 0, y: 0, z: 0 }) / erwartet).toBeCloseTo(1, 2);
  });

  it('liefert für jede Szene des Katalogs endliche Werte', () => {
    for (const scene of SCENES) {
      for (const t of [0, scene.durationSec / 2, scene.durationSec]) {
        const ziel = cinemaTargetFor(plannedSceneAt(0, [scene], 1, false), t, jd, s);
        for (const wert of [
          ziel.positionKm.x, ziel.positionKm.y, ziel.positionKm.z,
          ziel.lookAtKm.x, ziel.lookAtKm.y, ziel.lookAtKm.z,
        ]) {
          expect(Number.isFinite(wert), `${scene.id} bei ${t}s`).toBe(true);
        }
      }
    }
  });
});

describe('cinemaTargetFor — Bahntyp sichtlinie', () => {
  /**
   * Die Mondfinsternis-Kamera: Standort Mond, Linie zur Erde. Anders als bei
   * den übrigen Bahntypen ist `lookAtId` hier NICHT das Blickziel, sondern
   * legt nur die Linie fest, auf der die Kamera steht (Entwurf §4).
   */
  const sichtlinie = (elevationDeg: number): Scene => ({
    id: 'test-sichtlinie',
    titleKey: 'scene.mondfinsternis',
    targetId: 'moon',
    lookAtId: 'earth',
    path: 'sichtlinie',
    distanceBasis: 'bodyRadius',
    params: { distanceInRadii: 4, elevationDeg, azimuthDeg: 0, azimuthRateDegPerSec: 0 },
    durationSec: 45,
    timeRateDaysPerSec: 0.0035,
    variation: { azimuthDeg: [0, 0], elevationDeg: [0, 0], distanceFactor: [1, 1] },
  });

  const winkelZwischen = (
    a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number },
  ): number => {
    // atan2 aus Kreuz- und Skalarprodukt: Der Arkuskosinus löst Winkel unter
    // rund 1,5·10⁻⁸ rad nicht mehr auf (Rundung von cos nahe 1).
    const kreuz = Math.hypot(
      a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x,
    );
    return Math.atan2(kreuz, a.x * b.x + a.y * b.y + a.z * b.z);
  };

  it('blickt auf den Standortkörper, nicht auf das Linienziel', () => {
    const ziel = cinemaTargetFor(feste(sichtlinie(0)), 0, jd, s);
    const mond = scaledPositionAt('moon', bodyIndex, jd, s);
    expect(abstand(ziel.lookAtKm, mond)).toBeLessThan(1);
  });

  it('stellt die Kamera ohne Versatz genau auf die Linie zum Linienziel', () => {
    const ziel = cinemaTargetFor(feste(sichtlinie(0)), 0, jd, s);
    const mond = scaledPositionAt('moon', bodyIndex, jd, s);
    const erde = scaledPositionAt('earth', bodyIndex, jd, s);

    const erwartet = scaledRadius(bodyIndex.moon!, s) * 4;
    expect(abstand(ziel.positionKm, mond) / erwartet).toBeCloseTo(1, 6);

    const zurKamera = {
      x: ziel.positionKm.x - mond.x, y: ziel.positionKm.y - mond.y, z: ziel.positionKm.z - mond.z,
    };
    const zurErde = { x: erde.x - mond.x, y: erde.y - mond.y, z: erde.z - mond.z };
    expect(winkelZwischen(zurKamera, zurErde)).toBeLessThan(1e-9);
  });

  it('kippt die Kamera um die vorgegebene Elevation aus der Linie', () => {
    const ziel = cinemaTargetFor(feste(sichtlinie(10)), 0, jd, s);
    const mond = scaledPositionAt('moon', bodyIndex, jd, s);
    const erde = scaledPositionAt('earth', bodyIndex, jd, s);

    const zurKamera = {
      x: ziel.positionKm.x - mond.x, y: ziel.positionKm.y - mond.y, z: ziel.positionKm.z - mond.z,
    };
    const zurErde = { x: erde.x - mond.x, y: erde.y - mond.y, z: erde.z - mond.z };
    const grad = (winkelZwischen(zurKamera, zurErde) * 180) / Math.PI;
    expect(grad).toBeCloseTo(10, 6);
  });
});

describe('blickzielVon (Nachtrag Flug §13.2)', () => {
  it('nennt den Körper, auf den die Szene blickt', () => {
    expect(blickzielVon(szene('erdaufgang'))).toBe('earth');
    expect(blickzielVon(szene('phobos-tiefflug'))).toBe('mars');
    // Sichtlinie: lookAtId legt nur die Linie fest, der Blick gilt dem Standortkörper.
    expect(blickzielVon(szene('mondfinsternis'))).toBe('moon');
  });

  it('stimmt für jede Szene mit dem Blickpunkt von cinemaTargetFor überein (Zwilling)', () => {
    for (const sc of SCENES) {
      const ziel = cinemaTargetFor(feste(sc), 0, jd, s);
      expect(abstand(ziel.lookAtKm, scaledPositionAt(blickzielVon(sc), bodyIndex, jd, s))).toBeLessThan(1e-6);
    }
  });
});

describe('Szene ferne-sonne — Kamera hinter Neptun', () => {
  const GRAD = 180 / Math.PI;
  const differenz = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
  const laenge = (v: Vec3): number => Math.hypot(v.x, v.y, v.z);
  const winkelGrad = (a: Vec3, b: Vec3): number => {
    const c = (a.x * b.x + a.y * b.y + a.z * b.z) / (laenge(a) * laenge(b));
    return Math.acos(Math.min(1, Math.max(-1, c))) * GRAD;
  };
  // 1800, 1900, J2000, 2026 und 2050 sowie ein voller Neptunumlauf in Vierteln ab J2000.
  const zeiten = [2378496.5, 2415020.5, 2451545.0, 2461300.5, 2469807.5,
    2451545.0 + 15047.5, 2451545.0 + 30095, 2451545.0 + 45142.5];
  const ecken = (bereich: readonly [number, number]): number[] => [bereich[0], (bereich[0] + bereich[1]) / 2, bereich[1]];

  it('zeigt Neptun und die Sonne zugleich im Bild, die Sonne neben der Neptunscheibe', () => {
    const scene = szene('ferne-sonne');
    expect(scene.path).toBe('sichtlinie');
    expect(scene.targetId).toBe('neptune');
    expect(scene.lookAtId).toBe('sun');
    for (const [name, preset] of Object.entries(SCALE_PRESETS)) {
      for (const jdTest of zeiten) {
        for (const az of ecken(scene.variation.azimuthDeg)) {
          for (const el of ecken(scene.variation.elevationDeg)) {
            for (const f of ecken(scene.variation.distanceFactor)) {
              const geplant = {
                scene, nummer: 0,
                azimuthDeg: scene.params.azimuthDeg + az,
                elevationDeg: scene.params.elevationDeg + el,
                distanceFactor: f,
              };
              const ziel = cinemaTargetFor(geplant, 0, jdTest, preset);
              const neptun = scaledPositionAt('neptune', bodyIndex, jdTest, preset);
              const zuNeptun = differenz(neptun, ziel.positionKm);
              const zuSonne = differenz({ x: 0, y: 0, z: 0 }, ziel.positionKm);
              const fall = `${name} jd=${jdTest} az=${az} el=${el} f=${f}`;
              // Blick auf Neptun, Kamera auf der sonnenabgewandten Seite.
              expect(abstand(ziel.lookAtKm, neptun), fall).toBeLessThan(1);
              expect(laenge(ziel.positionKm), fall).toBeGreaterThan(laenge(neptun));
              const theta = winkelGrad(zuNeptun, zuSonne);
              const neptunRadius = Math.asin(scaledRadius(bodyIndex.neptune!, preset) / laenge(zuNeptun)) * GRAD;
              const sonnenRadius = Math.asin(scaledRadius(bodyIndex.sun!, preset) / laenge(zuSonne)) * GRAD;
              // Sonnenscheibe ganz neben der Neptunscheibe, mit 2° Luft.
              expect(theta - neptunRadius - sonnenRadius, fall).toBeGreaterThan(2);
              // Sonnenscheibe ganz im Bild: innerhalb von 22° um die Bildmitte,
              // unter dem halben vertikalen Sichtfeld von 25° (KAMERA_FOV_GRAD 50).
              expect(theta + sonnenRadius, fall).toBeLessThan(22);
            }
          }
        }
      }
    }
  });
});

describe('cinemaTargetFor: Azimut mit Bezug zur Sonne', () => {
  const SONNENSZENEN = ['pluto-charon', 'enceladus-hell', 'triton-rueckwaerts', 'iapetus-schief'];
  const ZEITEN = [J2000, 2461396.5, 2475000, 2400000];
  /** Azimut der festen Werte, die die vier Szenen bei J2000 trugen. */
  const BEI_J2000: Record<string, number> = {
    'pluto-charon': 70.5, 'enceladus-hell': 225.58, 'triton-rueckwaerts': 123.92, 'iapetus-schief': 225.58,
  };

  const azimut = (von: Vec3, nach: Vec3): number =>
    (Math.atan2(nach.y - von.y, nach.x - von.x) * 180) / Math.PI;
  const winkelAbstand = (a: number, b: number): number =>
    Math.abs(((a - b + 540) % 360) - 180);
  const kameraAzimut = (id: string, t: number, zeit: number): number => {
    const ziel = cinemaTargetFor(feste(szene(id)), t, zeit, s);
    return azimut(scaledPositionAt(szene(id).targetId, bodyIndex, zeit, s), ziel.positionKm);
  };

  it('gilt für genau diese vier Szenen', () => {
    expect(SCENES.filter((x) => x.azimutBezug === 'sonne').map((x) => x.id)).toEqual(SONNENSZENEN);
  });

  it.each(SONNENSZENEN)('%s steht bei J2000 wie bisher', (id) => {
    expect(winkelAbstand(kameraAzimut(id, 0, J2000), BEI_J2000[id]!)).toBeLessThan(1);
  });

  it.each(SONNENSZENEN)('%s steht zu jedem Datum auf der Sonnenseite', (id) => {
    for (const zeit of ZEITEN) {
      const sonne = azimut(positionAt(szene(id).targetId, bodyIndex, zeit), { x: 0, y: 0, z: 0 });
      expect(winkelAbstand(kameraAzimut(id, 0, zeit), sonne), String(zeit)).toBeLessThan(1);
    }
  });

  it.each(SONNENSZENEN)('%s dreht vom Sonnenazimut aus weiter', (id) => {
    const rate = szene(id).params.azimuthRateDegPerSec;
    expect(winkelAbstand(kameraAzimut(id, 10, 2461396.5), kameraAzimut(id, 0, 2461396.5) + 10 * rate))
      .toBeLessThan(0.001);
  });

  it('lässt den Azimut der übrigen Kugelbahnen vom Datum unabhängig', () => {
    for (const x of SCENES) {
      if (x.azimutBezug !== undefined || !['static', 'orbit', 'system'].includes(x.path)) continue;
      for (const zeit of ZEITEN) {
        expect(winkelAbstand(kameraAzimut(x.id, 0, zeit), x.params.azimuthDeg), x.id).toBeLessThan(0.001);
      }
    }
  });
});
