import { describe, it, expect } from 'vitest';
import {
  FLUG_MAX_SEK, FLUG_MIN_SEK, RUECKFLUG_MAX_SEK, RUECKFLUG_RUCK, RUECKFLUG_SEK, abflug, flugDauer, flugLage, haltAusKamera,
  haltAusPose, rueckflug, rueckflugDatum, stationsLage,
} from './demofahrt';
import type { DemoLage, FesterHalt, Halt } from './demofahrt';
import { targetFor } from './controller';
import { blickVektor, kreuz, laenge, minus, normiert, plus, punkt } from './flug';
import type { GezeigtePose } from './flug';
import { DEMO_STATIONEN } from '../../data/demo';
import { bodies, bodyIndex } from '../../data/index';
import { SCALE_PRESETS, fokusAbstand, scaledPositionAt, scaledRadius } from '../../sim/scale';
import type { ScaleSettings } from '../../sim/scale';
import { poleVector } from '../../sim/frames';
import type { Vec3 } from '../../sim/types';
import { DEFAULT_STATE } from '../../store/index';

const GRAD = Math.PI / 180;
const M = SCALE_PRESETS.schaubild;
const BREIT = 16 / 9;
/** 01.01.2000, dann je rund zwölfeinhalb Jahre weiter bis Ende 2049. */
const STARTDATEN = [2451544.5, 2456110.1, 2460676.7, 2465242.3, 2469807.9];

const halt = (i: number, sek = 0): Halt => ({ art: 'station', station: DEMO_STATIONEN[i % DEMO_STATIONEN.length]!, sek });
const ort = (id: string, jd: number, m: ScaleSettings) => scaledPositionAt(id, bodyIndex, jd, m);
const weltOrt = (l: DemoLage, jd: number, m: ScaleSettings): Vec3 => plus(ort(l.fly.refId, jd, m), l.fly);
const winkel = (a: Vec3, b: Vec3) => Math.atan2(laenge(kreuz(a, b)), punkt(a, b)) / GRAD;

function erwarteEndlich(l: DemoLage): void {
  const { x, y, z, yaw, pitch } = l.fly;
  if (![x, y, z, yaw, pitch, l.bahnen, l.tageProSek].every(Number.isFinite)) throw new Error(JSON.stringify(l));
}

interface Bild { l: DemoLage; jd: number; flug: boolean; name: string }

/** Ein ganzer Umlauf Bild für Bild, wie ihn der Ablauf mit laufender Uhr zeigt, bis kurz nach der Rückkehr zur Erde. */
function* umlauf(jd0: number, m: ScaleSettings, bild: number, dt: number): Generator<Bild> {
  let jd = jd0;
  for (let i = 0; i < DEMO_STATIONEN.length; i++) {
    const { id, dauerSek } = DEMO_STATIONEN[i]!;
    for (let k = 0; k < Math.round(dauerSek / dt); k++) {
      const l = stationsLage(halt(i), k * dt, jd, m, bild);
      yield { l, jd, flug: false, name: id };
      jd += l.tageProSek * dt;
    }
    const nach = halt(i + 1);
    const von = abflug(halt(i, dauerSek), nach, jd, m, bild);
    const n = Math.round(von.abflug!.dauerSek / dt);
    for (let k = 0; k < n; k++) {
      const l = flugLage(von, nach, k / n, jd, m, bild);
      yield { l, jd, flug: true, name: `${id} → ${DEMO_STATIONEN[(i + 1) % DEMO_STATIONEN.length]!.id} ${(k / n).toFixed(2)}` };
      jd += l.tageProSek * dt;
    }
  }
  for (let k = 0; k < 4; k++) {
    const l = stationsLage(halt(0), k * dt, jd, m, bild);
    yield { l, jd, flug: false, name: 'zurück an der Erde' };
    jd += l.tageProSek * dt;
  }
}

/** Meldet Körper näher als 1,2 Radien und Wege durch die Ringebene innerhalb der Ringe. */
function abstandsWaechter(m: ScaleSettings) {
  const vorher = new Map<string, number>();
  const verstoesse: string[] = [];
  return {
    verstoesse,
    pruefe({ l, jd, name }: Bild): void {
      const p = weltOrt(l, jd, m);
      for (const b of bodies) {
        const v = minus(p, ort(b.id, jd, m));
        const d = laenge(v);
        const q = d / scaledRadius(b, m);
        if (q < 1.2) verstoesse.push(`${b.id} ${q.toFixed(2)} (${name}, ${jd.toFixed(1)})`);
        const ring = b.appearance.rings;
        if (ring === undefined) continue;
        const h = punkt(v, poleVector(b.physical.pole.raDeg, b.physical.pole.decDeg));
        if (h * (vorher.get(b.id) ?? h) <= 0 && d < ring.outerKm * m.sizeScale) verstoesse.push(`Ring ${b.id} (${name})`);
        vorher.set(b.id, h);
      }
    },
  };
}

describe('Abstand zu Körpern und Ringen', () => {
  it('hält über einen ganzen Umlauf Abstand, für fünf Startdaten', () => {
    const waechter = abstandsWaechter(M);
    for (const jd of STARTDATEN) for (const b of umlauf(jd, M, BREIT, 1 / 20)) waechter.pruefe(b);
    expect(waechter.verstoesse).toEqual([]);
  }, 20000);

  it('hält Abstand auch in den anderen Maßstäben und im Hochformat', () => {
    // Im Maßstab „kompakt“ stehen Planeten und Mondbahnen einander im Weg:
    // Zu diesen Daten führte der gerade Weg durch Jupiter und durch die Sonne.
    const faelle: [ScaleSettings, number, number][] = [
      [SCALE_PRESETS.kompakt, BREIT, 2451545 + 20 * 743.37], [SCALE_PRESETS.kompakt, 0.46, 2451545 + 7 * 743.37],
      [SCALE_PRESETS.realistisch, BREIT, STARTDATEN[2]!], [M, 0.46, STARTDATEN[2]!],
    ];
    for (const [m, bild, jd] of faelle) {
      const waechter = abstandsWaechter(m);
      for (const b of umlauf(jd, m, bild, 1 / 10)) waechter.pruefe(b);
      expect(waechter.verstoesse).toEqual([]);
    }
  }, 20000);

  it('hält Abstand auf dem Weg von und zu Ansichten des Nutzers', () => {
    const jd = STARTDATEN[2]!;
    for (const b of bodies) {
      const ansicht: Halt = {
        art: 'fest', refId: b.id, abstandKm: 8 * scaledRadius(b, M), hoehe: 10, azimut: 130, seite: 0, neigung: 0,
      };
      for (const [a, z, dauer] of [[ansicht, halt(1), undefined], [halt(3), ansicht, 3.5]] as const) {
        const waechter = abstandsWaechter(M);
        const von = abflug(a, z, jd, M, BREIT, dauer);
        for (let k = 0; k <= 80; k++) {
          waechter.pruefe({ l: flugLage(von, z, k / 80, jd, M, BREIT), jd, flug: true, name: `Ansicht ${b.id}` });
        }
        expect(waechter.verstoesse).toEqual([]);
      }
    }
  }, 20000);
});

describe('Stetigkeit', () => {
  /** Größter Ruck: Abweichung vom gleichmäßigen Weg je Bild, in Anteilen des Abstands und in Grad Blick. */
  function groessterRuck(bilder: Iterable<Bild>, m: ScaleSettings) {
    const naht = { lage: 0, blick: 0, name: '' };
    const ueberall = { lage: 0, blick: 0, name: '' };
    let p1: Vec3 | null = null; let p2: Vec3 | null = null;
    let b1: Vec3 | null = null; let b2: Vec3 | null = null;
    let f1 = false; let f2 = false;
    for (const { l, jd, flug, name } of bilder) {
      erwarteEndlich(l);
      const p = weltOrt(l, jd, m);
      const b = blickVektor(l.fly);
      if (p1 && p2 && b1 && b2) {
        const lage = laenge(plus(minus(p, p1), minus(p2, p1))) / laenge(l.fly);
        const blick = laenge(plus(minus(b, b1), minus(b2, b1))) / GRAD;
        for (const r of flug !== f1 || f1 !== f2 ? [naht, ueberall] : [ueberall]) {
          if (lage > r.lage) { r.lage = lage; r.name = name; }
          r.blick = Math.max(r.blick, blick);
        }
      }
      p2 = p1; p1 = p; b2 = b1; b1 = b; f2 = f1; f1 = flug;
    }
    return { naht, ueberall };
  }

  it('hat weder an den Nahtstellen noch unterwegs einen Ruck, in jedem Maßstab', () => {
    for (const [m, jd] of [
      [M, STARTDATEN[0]!], [M, STARTDATEN[2]!], [SCALE_PRESETS.kompakt, STARTDATEN[2]!], [SCALE_PRESETS.realistisch, STARTDATEN[2]!],
    ] as const) {
      const { naht, ueberall } = groessterRuck(umlauf(jd, m, BREIT, 1 / 60), m);
      // Gefordert ist unter 1 % des Abstands je Bild; die Bahn liegt weit darunter.
      expect(naht.lage, naht.name).toBeLessThan(1e-4);
      expect(naht.blick).toBeLessThan(0.01);
      expect(ueberall.lage, ueberall.name).toBeLessThan(1e-2);
      expect(ueberall.blick).toBeLessThan(0.1);
    }
  }, 20000);

  it('weicht Hindernissen ohne Sprung aus', () => {
    const { ueberall } = groessterRuck(umlauf(2451545 + 20 * 743.37, SCALE_PRESETS.kompakt, BREIT, 1 / 60), SCALE_PRESETS.kompakt);
    expect(ueberall.lage, ueberall.name).toBeLessThan(1e-2);
  });

  it('trifft an beiden Enden genau die Halte', () => {
    const jd = STARTDATEN[2]!;
    DEMO_STATIONEN.forEach((s, i) => {
      const nach = halt(i + 1);
      const von = abflug(halt(i, s.dauerSek), nach, jd, M, BREIT);
      for (const [flug, soll] of [
        [flugLage(von, nach, 0, jd, M, BREIT), stationsLage(halt(i), s.dauerSek, jd, M, BREIT)],
        [flugLage(von, nach, 1, jd, M, BREIT), stationsLage(nach, 0, jd, M, BREIT)],
      ] as const) {
        expect(laenge(minus(flug.fly, soll.fly)) / laenge(soll.fly), s.id).toBeLessThan(1e-6);
        expect(winkel(blickVektor(flug.fly), blickVektor(soll.fly)), s.id).toBeLessThan(1e-6);
        expect(flug.zielId).toBe(soll.zielId);
        expect(flug.bahnen).toBeCloseTo(soll.bahnen, 9);
        expect(flug.tageProSek).toBeCloseTo(soll.tageProSek, 9);
      }
    });
  });

  it('behält den Drehsinn, wenn Start und Ziel fast gegenüber liegen', () => {
    const jd = STARTDATEN[2]!;
    const nach = halt(1);
    // Der Bogen am Mars läuft im Anflug um 15° weiter und kreuzt dabei die Gegenrichtung.
    const mars = ort('mars', jd, M);
    const anflug = Math.atan2(-mars.y, -mars.x) / GRAD + DEMO_STATIONEN[1]!.azimut[0];
    const start: Halt = {
      art: 'fest', refId: 'earth', abstandKm: 1e6, hoehe: 5, azimut: anflug - 185, seite: 0, neigung: 0,
    };
    const von = abflug(start, nach, jd, M, BREIT);
    let vorher = flugLage(von, nach, 0, jd, M, BREIT).fly.yaw;
    let ohne = 0;
    let vorherOhne = vorher;
    for (let k = 1; k <= 600; k++) {
      const { yaw } = flugLage(von, nach, k / 600, jd, M, BREIT).fly;
      expect(Math.abs(yaw - vorher) / GRAD).toBeLessThan(2);
      vorher = yaw;
      const frei = flugLage(start, nach, k / 600, jd, M, BREIT).fly.yaw;
      ohne = Math.max(ohne, Math.abs(frei - vorherOhne) / GRAD);
      vorherOhne = frei;
    }
    // Gegenprobe: Ohne die Festlegung beim Abflug springt der Azimut in diesem Fall.
    expect(ohne).toBeGreaterThan(20);
  });
});

describe('Stationen', () => {
  const jd = STARTDATEN[2]!;

  it('stehen im vorgegebenen Abstand auf der vorgegebenen Seite der Sonne', () => {
    const [erde] = DEMO_STATIONEN;
    for (const [t, i] of [[0, 0], [erde!.dauerSek, 1]] as const) {
      const l = stationsLage(halt(0), t, jd, M, BREIT);
      expect(laenge(l.fly) / scaledRadius(bodyIndex.earth!, M)).toBeCloseTo(erde!.abstand[i], 6);
      const p = ort('earth', jd, M);
      const phase = Math.atan2(l.fly.y, l.fly.x) - Math.atan2(-p.y, -p.x);
      expect(Math.cos(phase)).toBeCloseTo(Math.cos(erde!.azimut[i] * GRAD), 6);
      expect(l).toMatchObject({ zielId: 'earth', bahnen: 0, tageProSek: 0.008 });
    }
  });

  it('rücken den Körper mit positiver Seite nach rechts und mit positiver Neigung nach unten', () => {
    const station = { ...DEMO_STATIONEN[0]!, seite: [5, 5], neigung: [4, 4] } as const;
    const { fly } = stationsLage({ art: 'station', station, sek: 0 }, 0, jd, M, BREIT);
    const zumKoerper = normiert(minus({ x: 0, y: 0, z: 0 }, fly));
    const rechts = { x: Math.sin(fly.yaw), y: -Math.cos(fly.yaw), z: 0 };
    expect(punkt(zumKoerper, rechts)).toBeGreaterThan(0.05);
    expect(Math.asin(zumKoerper.z)).toBeLessThan(fly.pitch);
  });

  it('messen die Systemschau in Neptunabständen und zeigen dort die Bahnen', () => {
    const l = stationsLage(halt(5), 0, jd, M, BREIT);
    expect(laenge(l.fly) / laenge(ort('neptune', jd, M))).toBeCloseTo(1.25, 6);
    expect(l).toMatchObject({ zielId: 'sun', bahnen: 1 });
  });

  it('zählen ab dem Zeitpunkt des Halts', () => {
    expect(stationsLage(halt(2, 5), 3, jd, M, BREIT)).toEqual(stationsLage(halt(2), 8, jd, M, BREIT));
  });

  it('bleiben am Saturn über der Ringebene, auf jeder Seite seiner Bahn', () => {
    const { pole } = bodyIndex.saturn!.physical;
    const n = poleVector(pole.raDeg, pole.decDeg);
    for (let k = 0; k < 12; k++) {
      for (const t of [-4, 0, 6, 12, 18, 24, 28]) {
        const { fly } = stationsLage(halt(3), t, jd + k * 900, M, BREIT);
        expect(punkt(normiert(fly), n)).toBeGreaterThan(0);
      }
    }
  });

  it('bleiben im Hochformat weiter weg, ab 1,3 unverändert', () => {
    const d = (bild: number) => laenge(stationsLage(halt(0), 0, jd, M, bild).fly);
    expect(d(1.3)).toBeCloseTo(d(BREIT), 3);
    expect(d(0.65) / d(BREIT)).toBeCloseTo(2 ** 0.8, 6);
    expect(d(390 / 844) / d(BREIT)).toBeCloseTo((1.3 / (390 / 844)) ** 0.8, 6);
  });
});

describe('flugDauer', () => {
  it('bleibt zwischen 7 und 15 Sekunden', () => {
    for (const m of Object.values(SCALE_PRESETS)) {
      DEMO_STATIONEN.forEach((s, i) => {
        const dauer = flugDauer(halt(i, s.dauerSek), halt(i + 1), STARTDATEN[1]!, m, BREIT);
        expect(dauer).toBeGreaterThanOrEqual(FLUG_MIN_SEK);
        expect(dauer).toBeLessThanOrEqual(FLUG_MAX_SEK);
      });
    }
  });

  it('gilt im Abflug, sofern keine Dauer vorgegeben ist', () => {
    const jd = STARTDATEN[1]!;
    expect(abflug(halt(0, 24), halt(1), jd, M, BREIT).abflug!.dauerSek)
      .toBe(flugDauer(halt(0, 24), halt(1), jd, M, BREIT));
    expect(abflug(halt(0, 24), halt(1), jd, M, BREIT, 3.5).abflug!.dauerSek).toBe(3.5);
  });
});

describe('Halte aus der Kamera', () => {
  const jd = STARTDATEN[2]!;
  const kamera = { ...DEFAULT_STATE.camera, mode: 'attached' as const, targetId: 'jupiter', distance: 3e7, azimuth: 2.1, elevation: -0.4 };

  it('endet genau in der Umlaufansicht des Nutzers', () => {
    const ziel = haltAusKamera(kamera)!;
    const l = flugLage(abflug(halt(0), ziel, jd, M, 0.46, 3.5), ziel, 1, jd, M, 0.46);
    const soll = targetFor({ ...DEFAULT_STATE, camera: kamera }, jd, M);
    expect(laenge(minus(weltOrt(l, jd, M), soll.positionKm)) / kamera.distance).toBeLessThan(1e-9);
    expect(winkel(blickVektor(l.fly), minus(soll.lookAtKm, soll.positionKm))).toBeLessThan(1e-6);
  });

  it('nimmt auch die freie Übersicht um die Sonne als Umlauf', () => {
    const frei = { ...DEFAULT_STATE.camera, distance: 5e8 };
    const ziel = haltAusKamera(frei)!;
    const l = stationsLage(ziel, 0, jd, M, BREIT);
    const soll = targetFor({ ...DEFAULT_STATE, camera: frei }, jd, M);
    expect(laenge(minus(weltOrt(l, jd, M), soll.positionKm)) / 5e8).toBeLessThan(1e-9);
  });

  it('gibt für andere Modi null zurück', () => {
    for (const mode of ['free', 'follow', 'cinema', 'fly', 'geozentrisch'] as const) {
      expect(haltAusKamera({ ...kamera, mode })).toBeNull();
    }
  });

  it('beginnt ohne Sprung an jeder gezeigten Lage', () => {
    const erde = ort('earth', jd, M);
    const r = scaledRadius(bodyIndex.earth!, M);
    const blicke = [{ yaw: 0.3, pitch: 0.1 }, { yaw: -3, pitch: -1.2 }, { yaw: 7, pitch: 1.5 }];
    const orte = [
      // dicht über der Oberfläche, über dem Pol, weit draußen
      { x: 1.05 * r, y: 0, z: 0 }, { x: 0, y: 0, z: 3 * r }, { x: -40 * r, y: 25 * r, z: -9 * r },
    ];
    for (const o of orte) {
      for (const b of blicke) {
        const pose: GezeigtePose = { positionKm: plus(erde, o), blick: blickVektor(b), jd };
        const start = haltAusPose(pose, 'earth', M);
        const nach = halt(1);
        const von = abflug(start, nach, jd, M, BREIT);
        const l = flugLage(von, nach, 0, jd, M, BREIT);
        expect(laenge(minus(l.fly, o)) / r).toBeLessThan(1e-6);
        expect(winkel(blickVektor(l.fly), pose.blick)).toBeLessThan(1e-5);
        let vorher = l;
        for (let k = 1; k <= 400; k++) {
          const neu = flugLage(von, nach, k / 400, jd, M, BREIT);
          erwarteEndlich(neu);
          const schritt = laenge(minus(weltOrt(neu, jd, M), weltOrt(vorher, jd, M)));
          expect(schritt / Math.min(laenge(vorher.fly), laenge(neu.fly))).toBeLessThan(0.1);
          expect(winkel(blickVektor(neu.fly), blickVektor(vorher.fly))).toBeLessThan(3);
          vorher = neu;
        }
      }
    }
  });

  it('liest die Lage zum Zeitpunkt ihres Bildes', () => {
    const o = { x: 2e6, y: 1e6, z: 5e5 };
    const start = haltAusPose({ positionKm: plus(ort('earth', jd, M), o), blick: { x: 1, y: 0, z: 0 }, jd }, 'earth', M) as FesterHalt;
    expect(start.abstandKm).toBeCloseTo(laenge(o), 1);
    expect(laenge(minus(stationsLage(start, 0, jd + 5, M, BREIT).fly, o))).toBeLessThan(1);
  });

  it('verträgt eine Kamera im Mittelpunkt des Körpers', () => {
    const start = haltAusPose({ positionKm: ort('earth', jd, M), blick: { x: 1, y: 0, z: 0 }, jd }, 'earth', M);
    erwarteEndlich(flugLage(start, halt(1), 0.3, jd, M, BREIT));
  });
});

describe('Rückflug', () => {
  /**
   * Größter Ruck je Bild bei 60 Bildern/s, gezählt relativ zum Bezugskörper in Anteilen
   * des Abstands zu ihm, beim Planeten eines Zielmonds zu diesem; das Datum gleitet über `tage`.
   */
  function ruckVon(von: Halt, nach: Halt, jd: number, m: ScaleSettings, tage: number): number {
    const n = Math.round(von.abflug!.dauerSek * 60);
    let max = 0;
    const zielId = (nach as FesterHalt).refId;
    const { parent } = bodyIndex[zielId]!;
    const mond = parent === null || parent === 'sun' ? null : minus(ort(zielId, jd, m), ort(parent, jd, m));
    const vorher: { p: Vec3; ref: string }[] = [];
    for (let k = 0; k <= n; k++) {
      const t = rueckflugDatum(jd + tage, jd, k / n);
      const l = flugLage(von, nach, k / n, t, m, BREIT, jd);
      erwarteEndlich(l);
      vorher.push({ p: l.fly, ref: l.fly.refId });
      if (vorher.length < 3) continue;
      const [c, b, a] = vorher.splice(-3) as [typeof vorher[0], typeof vorher[0], typeof vorher[0]];
      vorher.push(b, a);
      if (a.ref !== c.ref) continue;
      max = Math.max(max, laenge(plus(minus(a.p, b.p), minus(c.p, b.p))) / laenge(mond !== null && a.ref === parent ? minus(a.p, mond) : a.p));
    }
    return max;
  }
  const zu = (id: string, azimut: number, m: ScaleSettings): Halt => ({
    art: 'fest', refId: id, abstandKm: fokusAbstand(bodyIndex[id]!, m), hoehe: 20, azimut, seite: 0, neigung: 0,
  });

  it('dauert auf freiem Weg 3,5 s, mit einem Körper im Weg höchstens 6 s', () => {
    const jd = STARTDATEN[2]!;
    for (const id of ['earth', 'mars', 'jupiter', 'sun']) {
      expect(rueckflug(halt(3, 10), zu(id, 130, M), jd, M, BREIT).abflug!.dauerSek, id).toBe(RUECKFLUG_SEK);
    }
    // Enceladus, gesehen durch den Saturn hindurch.
    const { dauerSek, steigenGrad } = rueckflug(halt(1, 10), zu('enceladus', 300, M), 2460676.7, M, BREIT).abflug!;
    expect(dauerSek).toBeLessThanOrEqual(RUECKFLUG_MAX_SEK);
    expect(dauerSek > RUECKFLUG_SEK || steigenGrad !== 16).toBe(true);
  });

  it('ruckt zu keinem Körper stärker als auf freiem Weg, auch wenn das Datum um einen Monat gleitet', () => {
    const verstoesse: string[] = [];
    for (const b of bodies) {
      for (const i of [1, 3]) {
        for (const az of [0, 180, 300]) {
          const nach = zu(b.id, az, M);
          for (const jd of [2460676.7]) {
            const von = rueckflug(halt(i, 10), nach, jd, M, BREIT);
            for (const tage of [0, 31]) {
              const r = ruckVon(von, nach, jd, M, tage);
              if (r > 1.1 * RUECKFLUG_RUCK) verstoesse.push(`${DEMO_STATIONEN[i]!.id} → ${b.id} ${az}° ${tage} d: ${r.toFixed(3)} in ${von.abflug!.dauerSek.toFixed(1)} s`);
            }
          }
        }
      }
    }
    expect(verstoesse).toEqual([]);
  }, 120000);

  it('führt das Datum weich zurück und steht vor der Ankunft genau darauf', () => {
    expect(rueckflugDatum(100, 40, 0)).toBe(100);
    expect(rueckflugDatum(100, 40, 0.3)).toBeCloseTo(70, 9);
    for (const x of [0.6, 0.9, 1, 2]) expect(rueckflugDatum(100, 40, x)).toBe(40);
  });
});

it('hält den festen Halt ohne Stationswerte im Bild des Nutzers', () => {
  const start: Halt = { art: 'fest', refId: 'mars', abstandKm: 4e5, hoehe: 0, azimut: 0, seite: 0, neigung: 0 };
  expect(stationsLage(start, 9, STARTDATEN[0]!, M, 0.46)).toMatchObject({ zielId: 'mars', bahnen: 1, fly: { refId: 'mars', x: 4e5 } });
});
