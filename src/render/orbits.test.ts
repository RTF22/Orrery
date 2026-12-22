import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import {
  createOrbitLines, ORBIT_SEGMENTS, BAHN_DECKKRAFT_HIMMEL, BAHN_DECKKRAFT_HERVOR,
} from './orbits';
import type { OrbitLines } from './orbits';
import { verlaufDeckkraft, erzeugeSystemradien } from './bahnverlauf';
import { bodies, bodyIndex } from '../data/index';
import { SCALE_PRESETS, scaledPositionAt, isSatellite } from '../sim/scale';
import type { ScaleSettings } from '../sim/scale';
import { J2000 } from '../sim/time';
import type { Vec3 } from '../sim/types';
import { kmToUnits } from './units';

const betrag = (v: Vec3): number => Math.hypot(v.x, v.y, v.z);

/**
 * Stützpunkte einer Linie nach genau einem update-Aufruf. Alle anderen Linien
 * sind ausgeblendet, damit der Test nur die eine rechnet. Die Kamera steht an
 * der übergebenen Stelle — in der Nähe des Körpers bleiben die Float32-Werte
 * klein und genau.
 */
function linieNachUpdate(id: string, jd: number, s: ScaleSettings, kameraKm: Vec3): Vec3[] {
  const linien = createOrbitLines(new THREE.Scene());
  const nurDiese = Object.fromEntries(bodies.map((b) => [b.id, b.id === id]));
  linien.update(new THREE.Vector3(kameraKm.x, kameraKm.y, kameraKm.z), nurDiese, true, jd, s);
  const linie = linien.lines.get(id);
  if (linie === undefined) throw new Error(`Linie fehlt: ${id}`);
  const attr = linie.geometry.getAttribute('position');
  const punkte: Vec3[] = [];
  for (let i = 0; i < attr.count; i++) {
    punkte.push({ x: attr.getX(i), y: attr.getY(i), z: attr.getZ(i) });
  }
  return punkte;
}

/** Kleinster Abstand des Punkts zum Linienzug — zu den Segmenten, nicht nur zu den Stützpunkten. */
function abstandZumLinienzug(p: Vec3, zug: Vec3[]): number {
  let min = Infinity;
  for (let i = 0; i + 1 < zug.length; i++) {
    const a = zug[i]!;
    const b = zug[i + 1]!;
    const ab = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
    const ap = { x: p.x - a.x, y: p.y - a.y, z: p.z - a.z };
    const laenge2 = ab.x ** 2 + ab.y ** 2 + ab.z ** 2;
    const t = laenge2 === 0
      ? 0
      : Math.min(Math.max((ap.x * ab.x + ap.y * ab.y + ap.z * ab.z) / laenge2, 0), 1);
    min = Math.min(min, betrag({ x: ap.x - t * ab.x, y: ap.y - t * ab.y, z: ap.z - t * ab.z }));
  }
  return min;
}

/** Dargestellter Bahnradius: zum Mutterkörper bei Satelliten, sonst zur Sonne. */
function bahnradiusKm(id: string, jd: number, s: ScaleSettings): number {
  const body = bodyIndex[id]!;
  const p = scaledPositionAt(id, bodyIndex, jd, s);
  if (!isSatellite(body)) return betrag(p);
  const m = scaledPositionAt(body.parent!, bodyIndex, jd, s);
  return betrag({ x: p.x - m.x, y: p.y - m.y, z: p.z - m.z });
}

const MIT_BAHN = bodies.filter((b) => b.orbit !== null).map((b) => b.id);
const VERSAETZE_TAGE = [0, 30, 365, 3650, -3650];

describe('createOrbitLines', () => {
  it('legt für die Sonne keine Linie an', () => {
    const linien = createOrbitLines(new THREE.Scene());
    expect(linien.lines.has('sun')).toBe(false);
    expect(linien.lines.size).toBe(MIT_BAHN.length);
  });

  it('schließt jede Linie', () => {
    const s = SCALE_PRESETS.schaubild;
    for (const id of ['mars', 'moon', 'eris']) {
      const zug = linieNachUpdate(id, J2000, s, scaledPositionAt(id, bodyIndex, J2000, s));
      expect(zug).toHaveLength(ORBIT_SEGMENTS + 1);
      // Eine Linie aus lauter Nullpunkten hätte ebenfalls keine Lücke.
      expect(Math.max(...zug.map(betrag)), id).toBeGreaterThan(kmToUnits(bahnradiusKm(id, J2000, s)));
      const erster = zug[0]!;
      const letzter = zug[ORBIT_SEGMENTS]!;
      const luecke = betrag({ x: erster.x - letzter.x, y: erster.y - letzter.y, z: erster.z - letzter.z });
      expect(luecke / kmToUnits(bahnradiusKm(id, J2000, s)), id).toBeLessThan(1e-4);
    }
  });

  // Der Fehler, den diese Tests festhalten: Die Linie wurde nur bei einer
  // Maßstabsänderung neu abgetastet. Monde mit schnell wandernden Elementen
  // (Knoten, Perizentrum) lösten sich dann mit der Zeit von ihrer Linie — der
  // Erdmond nach zehn Jahren um 14 % des Bahnradius.
  for (const preset of ['schaubild', 'realistisch'] as const) {
    it(`trägt jeden Körper zu jeder Zeit auf seiner eigenen Linie (${preset})`, () => {
      const s = SCALE_PRESETS[preset];
      for (const id of MIT_BAHN) {
        for (const tage of VERSAETZE_TAGE) {
          const jd = J2000 + tage;
          const koerper = scaledPositionAt(id, bodyIndex, jd, s);
          const zug = linieNachUpdate(id, jd, s, koerper);
          const radius = kmToUnits(bahnradiusKm(id, jd, s));
          const kennung = `${id}, ${tage} Tage`;

          // Eine Linie aus lauter Nullpunkten läge ebenfalls „auf" dem Körper
          // in der Bildmitte — sie muss sich deshalb wirklich um ihn spannen.
          expect(Math.max(...zug.map(betrag)), kennung).toBeGreaterThan(radius);
          // Der Mond rechnet nach Meeus Kap. 47 und weicht von der gezeichneten
          // mittleren Ellipse ab (Evektion, Variation): gemessen höchstens 1,84 %
          // der Entfernung (±3650 Tage). Alle anderen Körper bleiben bei 1e-3.
          const grenze = id === 'moon' ? 0.025 : 1e-3;
          expect(abstandZumLinienzug({ x: 0, y: 0, z: 0 }, zug) / radius, kennung)
            .toBeLessThan(grenze);
        }
      }
    });
  }

  it('legt die Mondbahn auch nach Jahren um die Erde', () => {
    const s = SCALE_PRESETS.schaubild;
    for (const tage of [10, 3650]) {
      const jd = J2000 + tage;
      const erde = scaledPositionAt('earth', bodyIndex, jd, s);
      const abstaende = linieNachUpdate('moon', jd, s, erde).map(betrag);
      expect(Math.min(...abstaende)).toBeGreaterThan(kmToUnits(300_000 * s.sizeScale));
      expect(Math.max(...abstaende)).toBeLessThan(kmToUnits(460_000 * s.sizeScale));
    }
  });
});

/** Deckkraft des Materials: die Stärke, mit der der Verlauf malgenommen wird. */
const staerke = (linien: OrbitLines, id: string): number =>
  (linien.lines.get(id)!.material as THREE.LineBasicMaterial).opacity;

/** Shader und Uniforms, wie three.js sie beim Übersetzen des Materials bekäme. */
function shaderVon(linien: OrbitLines, id: string) {
  const material = linien.lines.get(id)!.material as THREE.LineBasicMaterial;
  const shader = {
    uniforms: {} as Record<string, THREE.IUniform<number>>,
    vertexShader: THREE.ShaderLib.basic.vertexShader,
    fragmentShader: THREE.ShaderLib.basic.fragmentShader,
  };
  material.onBeforeCompile(
    shader as unknown as THREE.WebGLProgramParametersWithUniforms, null as unknown as THREE.WebGLRenderer,
  );
  return shader;
}

describe('createOrbitLines — Verlauf', () => {
  const jd = 2461396;
  const s = SCALE_PRESETS.schaubild;

  it('baut den Verlauf in ein weiterhin durchsichtiges Linienmaterial ein', () => {
    const linien = createOrbitLines(new THREE.Scene());
    for (const linie of linien.lines.values()) {
      expect(linie.material).toBeInstanceOf(THREE.LineBasicMaterial);
      expect((linie.material as THREE.LineBasicMaterial).transparent).toBe(true);
    }
    const shader = shaderVon(linien, 'mars');
    expect(shader.vertexShader).toContain('attribute float aPhase;');
    expect(shader.vertexShader).toContain('vPhase = aPhase;');
    expect(shader.fragmentShader).toContain('fract(uSinn * (uPhase - vPhase))');
    expect(shader.fragmentShader).toContain(
      `mix(${verlaufDeckkraft(0).toFixed(4)}, ${verlaufDeckkraft(1).toFixed(4)}, rueckstand)`,
    );
  });

  it('schreibt keine Tiefe, prüft sie aber', () => {
    // Sonst fiele der Atmosphärenschimmer hinter einer Linie durch den Tiefentest.
    for (const linie of createOrbitLines(new THREE.Scene()).lines.values()) {
      const material = linie.material as THREE.LineBasicMaterial;
      expect(material.depthWrite).toBe(false);
      expect(material.depthTest).toBe(true);
    }
  });

  it('nummeriert die Stützpunkte von 0 bis 1', () => {
    const attr = createOrbitLines(new THREE.Scene()).lines.get('mars')!.geometry.getAttribute('aPhase');
    expect(attr.count).toBe(ORBIT_SEGMENTS + 1);
    expect(attr.getX(0)).toBe(0);
    expect(attr.getX(ORBIT_SEGMENTS / 4)).toBe(0.25);
    expect(attr.getX(ORBIT_SEGMENTS)).toBe(1);
  });

  it('setzt den Kopf des Verlaufs auf den dargestellten Körper', () => {
    for (const id of ['mercury', 'mars', 'pluto', 'io', 'triton', 'tethys']) {
      const koerper = scaledPositionAt(id, bodyIndex, jd, s);
      const linien = createOrbitLines(new THREE.Scene());
      linien.update(new THREE.Vector3(koerper.x, koerper.y, koerper.z), {}, true, jd, s);
      const { uniforms } = shaderVon(linien, id);
      const stelle = uniforms['uPhase']!.value * ORBIT_SEGMENTS;
      const i = Math.floor(stelle);
      const attr = linien.lines.get(id)!.geometry.getAttribute('position');
      const a = new THREE.Vector3().fromBufferAttribute(attr, i);
      const b = new THREE.Vector3().fromBufferAttribute(attr, i + 1);
      // Die Kamera steht im Körper: Der Punkt an der Phase liegt im Ursprung.
      const radius = kmToUnits(bahnradiusKm(id, jd, s));
      expect(a.lerp(b, stelle - i).length() / radius, id).toBeLessThan(1e-3);
      expect(Math.abs(uniforms['uSinn']!.value), id).toBe(1);
      expect(uniforms['uVerlauf']!.value, id).toBe(1);
    }
  });
});

describe('createOrbitLines — Stärke', () => {
  const k = new THREE.Vector3();
  const s = SCALE_PRESETS.realistisch;

  it('hebt nur die Bahn des Körpers unter dem Zeiger gleichmäßig hervor', () => {
    const linien = createOrbitLines(new THREE.Scene());
    linien.update(k, {}, true, J2000, s, 'mars');
    expect(staerke(linien, 'mars')).toBe(BAHN_DECKKRAFT_HERVOR);
    expect(shaderVon(linien, 'mars').uniforms['uVerlauf']!.value).toBe(0);
    expect(staerke(linien, 'venus')).toBe(1);
    expect(shaderVon(linien, 'venus').uniforms['uVerlauf']!.value).toBe(1);
    linien.update(k, {}, true, J2000, s, null);
    expect(staerke(linien, 'mars')).toBe(1);
    expect(shaderVon(linien, 'mars').uniforms['uVerlauf']!.value).toBe(1);
  });

  const radienAus = (px: Record<string, number>) => {
    const radien = erzeugeSystemradien();
    for (const [id, wert] of Object.entries(px)) radien.melde(id, wert);
    return radien;
  };

  it('nimmt Bahnen zurück, wenn ein Körper eines anderen Systems groß im Bild steht', () => {
    const linien = createOrbitLines(new THREE.Scene());
    const jupiter = radienAus({ jupiter: 200 });
    linien.update(k, {}, true, J2000, s, null, null, jupiter);
    expect(staerke(linien, 'mars')).toBeCloseTo(0.15);
    expect(staerke(linien, 'io')).toBe(1);
    expect(staerke(linien, 'jupiter')).toBe(1);
    linien.update(k, {}, true, J2000, s, 'mars', null, jupiter);
    expect(staerke(linien, 'mars')).toBe(BAHN_DECKKRAFT_HERVOR);
    linien.update(k, {}, true, J2000, s, null, 'moon', jupiter);
    expect(staerke(linien, 'moon')).toBe(BAHN_DECKKRAFT_HIMMEL);
  });

  it('lässt alle Bahnen stehen, wenn nur die Sonne groß ist oder Radien fehlen', () => {
    const linien = createOrbitLines(new THREE.Scene());
    for (const radien of [radienAus({ sun: 500 }), null]) {
      linien.update(k, {}, true, J2000, s, null, null, radien);
      for (const id of linien.lines.keys()) expect(staerke(linien, id), id).toBe(1);
    }
  });

  it('vervielfacht jede Deckkraft mit der eingestellten Stärke', () => {
    const linien = createOrbitLines(new THREE.Scene());
    const jupiter = radienAus({ jupiter: 200 });
    const messe = (faktor: number, nurId: string | null = null) => {
      linien.setStaerke(faktor);
      linien.update(k, {}, true, J2000, s, 'venus', nurId, jupiter);
      return new Map([...linien.lines.keys()].map((id) => [id, staerke(linien, id)]));
    };
    const voll = messe(1);
    expect(voll.get('venus')).toBe(BAHN_DECKKRAFT_HERVOR);
    for (const [id, wert] of messe(0.25)) expect(wert, id).toBe(voll.get(id)! * 0.25);
    expect(messe(0.5, 'moon').get('moon')).toBe(BAHN_DECKKRAFT_HIMMEL * 0.5);
    // Ohne Aufsummieren: zurück auf 1 ist wieder der alte Stand.
    expect(messe(1)).toEqual(voll);
  });

  it('blendet bei Stärke 0 alle Bahnen aus und danach wieder ein', () => {
    const linien = createOrbitLines(new THREE.Scene());
    linien.setStaerke(0);
    linien.update(k, {}, true, J2000, s, 'mars');
    expect([...linien.lines.values()].some((l) => l.visible)).toBe(false);
    linien.setStaerke(1);
    linien.update(k, {}, true, J2000, s);
    expect([...linien.lines.values()].every((l) => l.visible)).toBe(true);
  });

  it('nimmt bei zwei großen Körpern beide Bahnen zurück', () => {
    const linien = createOrbitLines(new THREE.Scene());
    linien.update(k, {}, true, J2000, s, null, null, radienAus({ earth: 200, mars: 150 }));
    expect(staerke(linien, 'earth')).toBeCloseTo(0.15);
    expect(staerke(linien, 'mars')).toBeCloseTo(0.15);
  });

  it('zeichnet die Mondbahn der Himmelsansicht gleichmäßig', () => {
    const linien = createOrbitLines(new THREE.Scene());
    linien.update(k, {}, true, J2000, s, null, 'moon');
    expect(staerke(linien, 'moon')).toBe(BAHN_DECKKRAFT_HIMMEL);
    expect(shaderVon(linien, 'moon').uniforms['uVerlauf']!.value).toBe(0);
  });
});

describe('Mondbahn in der Himmelsansicht', () => {
  const jd = 2461456.0;
  it('zeigt mit nurId genau die eine Linie', () => {
    const szene = new THREE.Scene();
    const linien = createOrbitLines(szene);
    const erde = scaledPositionAt('earth', bodyIndex, jd, SCALE_PRESETS.realistisch);
    linien.update(new THREE.Vector3(erde.x, erde.y, erde.z), {}, true, jd, SCALE_PRESETS.realistisch, null, 'moon');
    const sichtbar = [...linien.lines].filter(([, l]) => l.visible).map(([id]) => id);
    expect(sichtbar).toEqual(['moon']);
    expect(szene.getObjectByName('bahn-moon')).toBe(linien.lines.get('moon'));
  });

  it('bleibt aus, wenn Bahnlinien aus sind oder der Mond abgewählt ist', () => {
    const linien = createOrbitLines(new THREE.Scene());
    const k = new THREE.Vector3();
    linien.update(k, {}, false, jd, SCALE_PRESETS.realistisch, null, 'moon');
    expect(linien.lines.get('moon')!.visible).toBe(false);
    linien.update(k, { moon: false }, true, jd, SCALE_PRESETS.realistisch, null, 'moon');
    expect(linien.lines.get('moon')!.visible).toBe(false);
  });

  it('liegt vom Erdmittelpunkt aus auf einem Großkreis, auch unter der Lupe', () => {
    for (const s of [SCALE_PRESETS.realistisch, { sizeScale: 30, distanceExponent: 1, sunDamping: 4 / 30 }]) {
      const linien = createOrbitLines(new THREE.Scene());
      const erde = scaledPositionAt('earth', bodyIndex, jd, s);
      linien.update(new THREE.Vector3(erde.x, erde.y, erde.z), {}, true, jd, s, null, 'moon');
      const attr = linien.lines.get('moon')!.geometry.getAttribute('position');
      const p = (i: number) => new THREE.Vector3(attr.getX(i), attr.getY(i), attr.getZ(i)).normalize();
      const normale = new THREE.Vector3().crossVectors(p(0), p(128)).normalize();
      for (let i = 0; i < attr.count; i += 16) {
        expect(Math.abs(p(i).dot(normale))).toBeLessThan(1e-3);
      }
    }
  });

  it('ändert ohne nurId nichts am bisherigen Verhalten', () => {
    const linien = createOrbitLines(new THREE.Scene());
    linien.update(new THREE.Vector3(), {}, true, jd, SCALE_PRESETS.schaubild);
    expect(linien.lines.get('mars')!.visible).toBe(true);
    expect(linien.lines.get('moon')!.visible).toBe(true);
  });
});
