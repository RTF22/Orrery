import * as THREE from 'three';
import type { ScaleSettings } from '../sim/scale';
import { scaledPositionAt, isSatellite, compressDistance } from '../sim/scale';
import {
  ellipsenStuetzen, bahnellipseRelativKm, positionAt, velocityAt,
} from '../sim/orbit';
import { bodies, bodyIndex } from '../data/index';
import type { Vec3 } from '../sim/types';
import {
  bahnPhase, umlaufsinn, fremdFaktor, DECKKRAFT_KOPF, DECKKRAFT_SCHWANZ,
} from './bahnverlauf';
import type { Systemradien } from './bahnverlauf';
import { kmToUnits } from './units';

export const ORBIT_SEGMENTS = 512;

/**
 * Gleichmäßige Deckkräfte ohne Verlauf: in der Himmelsansicht und für die Bahn
 * unter dem Zeiger (Entwurf Klickflächen §7). Alle übrigen Bahnen zeichnen den
 * Verlauf aus bahnverlauf.ts.
 */
export const BAHN_DECKKRAFT_HIMMEL = 0.45;
export const BAHN_DECKKRAFT_HERVOR = 0.9;

/** Stützwinkel der Ellipse — einmal für alle Linien und Bilder. */
const STUETZEN = ellipsenStuetzen(ORBIT_SEGMENTS);

/** Zusätzliche Uniforms je Linie; die Stärke steckt in der Deckkraft des Materials. */
interface VerlaufUniforms {
  /** Stelle des Körpers auf der Linie, 0 bis 1 (Zählung wie aPhase). */
  uPhase: THREE.IUniform<number>;
  /** 1 oder -1: läuft der Körper in Richtung wachsender Phase? */
  uSinn: THREE.IUniform<number>;
  /** 1 zeichnet den Verlauf, 0 gleichmäßig. */
  uVerlauf: THREE.IUniform<number>;
}

const VERLAUF_GLSL_VERTEX_PARS = `
attribute float aPhase;
varying float vPhase;
`;

const VERLAUF_GLSL_FRAGMENT_PARS = `
uniform float uPhase;
uniform float uSinn;
uniform float uVerlauf;
varying float vPhase;
`;

/** Zwilling zu verlaufDeckkraft in bahnverlauf.ts. */
const VERLAUF_GLSL_ANWENDUNG = `
float rueckstand = fract(uSinn * (uPhase - vPhase));
diffuseColor.a *= mix(1.0, mix(${DECKKRAFT_KOPF.toFixed(4)}, ${DECKKRAFT_SCHWANZ.toFixed(4)}, rueckstand), uVerlauf);
`;

/**
 * Linienmaterial mit Verlauf. Es bleibt ein durchsichtiges LineBasicMaterial:
 * Der Bloom-Durchgang (postfx.ts) blendet nur aus, was `transparent` trägt.
 * Es schreibt keine Tiefe, damit der später gezeichnete Atmosphärenschimmer
 * (atmosphaeren.ts) hinter einer Linie nicht ausfällt.
 */
function erzeugeMaterial(farbe: string, uniforms: VerlaufUniforms): THREE.LineBasicMaterial {
  const material = new THREE.LineBasicMaterial({
    color: new THREE.Color(farbe), transparent: true, opacity: 1, depthWrite: false,
  });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>${VERLAUF_GLSL_VERTEX_PARS}`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPhase = aPhase;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>${VERLAUF_GLSL_FRAGMENT_PARS}`)
      .replace('#include <color_fragment>', `#include <color_fragment>${VERLAUF_GLSL_ANWENDUNG}`);
  };
  // Der Quelltext ist für alle Linien derselbe: ein Programm genügt.
  material.customProgramCacheKey = () => 'bahnverlauf';
  return material;
}

export interface OrbitLines {
  update(
    cameraKm: THREE.Vector3,
    sichtbar: Record<string, boolean>,
    an: boolean,
    jd: number,
    s: ScaleSettings,
    hervorgehoben?: string | null,
    /**
     * Ist `nurId` gesetzt, zeigt die Schicht höchstens diese eine Bahn — in der
     * Himmelsansicht die des Mondes (Entwurf geozentrische Sicht §11.1).
     */
    nurId?: string | null,
    /** Scheinbare Radien dieses Bildes: Vor großen Körpern treten fremde Bahnen zurück. */
    radien?: Systemradien | null,
  ): void;
  /**
   * Faktor 0 bis 1 auf die Deckkraft aller Bahnen ab dem nächsten Bild; 1 lässt
   * sie unverändert, 0 blendet sie aus, dann reagieren sie auch nicht auf den Zeiger.
   */
  setStaerke(faktor: number): void;
  /** Die Linien je Körper-Id — für Tests und spätere Auswertung. */
  lines: Map<string, THREE.Line>;
}

/** Schreibt a − b nach ziel. */
function relativ(ziel: Vec3, a: Vec3, b: Vec3): void {
  ziel.x = a.x - b.x;
  ziel.y = a.y - b.y;
  ziel.z = a.z - b.z;
}

export function createOrbitLines(scene: THREE.Scene): OrbitLines {
  const linien = new Map<string, THREE.Line>();
  const verlaeufe = new Map<string, VerlaufUniforms>();
  // Ein Rechenpuffer für alle Linien: Die Punkte gehen sofort in das
  // Float32-Attribut der jeweiligen Linie, je Bild entstehen keine Objekte.
  const relativKm = new Float64Array((ORBIT_SEGMENTS + 1) * 3);
  let staerke = 1;
  // Zwei Hilfsvektoren für Lage und Geschwindigkeit zum Mutterkörper.
  const lage: Vec3 = { x: 0, y: 0, z: 0 };
  const tempo: Vec3 = { x: 0, y: 0, z: 0 };

  // Stelle auf der Linie, für alle Bahnen gleich und unveränderlich.
  const phasen = new Float32Array(ORBIT_SEGMENTS + 1);
  for (let i = 0; i <= ORBIT_SEGMENTS; i++) phasen[i] = i / ORBIT_SEGMENTS;
  const phasenAttribut = new THREE.BufferAttribute(phasen, 1);

  for (const body of bodies) {
    if (!body.orbit) continue;
    const geometrie = new THREE.BufferGeometry();
    geometrie.setAttribute('position',
      new THREE.BufferAttribute(new Float32Array((ORBIT_SEGMENTS + 1) * 3), 3));
    geometrie.setAttribute('aPhase', phasenAttribut);
    const uniforms: VerlaufUniforms = {
      uPhase: { value: 0 }, uSinn: { value: 1 }, uVerlauf: { value: 1 },
    };
    verlaeufe.set(body.id, uniforms);
    const linie = new THREE.Line(geometrie, erzeugeMaterial(body.appearance.color, uniforms));
    // Die Positionen sind kamerarelativ und ändern sich unabhängig vom
    // Objektursprung — Three.js' eigene Bounding-Sphere-Kullung träfe hier
    // eine falsche Annahme und würde Linien fälschlich ausblenden.
    linie.frustumCulled = false;
    linie.name = `bahn-${body.id}`;
    scene.add(linie);
    linien.set(body.id, linie);
  }

  /** Setzt Phase und Umlaufsinn aus der Ellipse, die gerade in relativKm steht. */
  const setzeVerlauf = (id: string, mutter: string, jd: number, u: VerlaufUniforms): void => {
    relativ(lage, positionAt(id, bodyIndex, jd), positionAt(mutter, bodyIndex, jd));
    relativ(tempo, velocityAt(id, bodyIndex, jd), velocityAt(mutter, bodyIndex, jd));
    u.uPhase.value = bahnPhase(relativKm, ORBIT_SEGMENTS + 1, lage);
    u.uSinn.value = umlaufsinn(relativKm, ORBIT_SEGMENTS + 1, u.uPhase.value, tempo);
  };

  return {
    lines: linien,
    setStaerke(faktor) { staerke = Math.min(Math.max(faktor, 0), 1); },
    // Läuft jeden Frame: Die Linie ist die momentane Bahnellipse zum
    // Zeitpunkt jd (bahnellipseRelativKm in sim/orbit.ts). Eine einmal über
    // einen Umlauf abgetastete Form blieb bei laufender Uhr und nach
    // Zeitsprüngen auf der Bahnlage ihres Aufbauzeitpunkts stehen — der
    // Erdmond löste sich nach zehn Jahren um 14 % des Bahnradius von ihr.
    update(cameraKm, sichtbar, an, jd, s, hervorgehoben = null, nurId = null, radien = null) {
      for (const [id, linie] of linien) {
        linie.visible = an && staerke > 0 && sichtbar[id] !== false && (nurId === null || id === nurId);
        if (!linie.visible) continue;
        if (!bahnellipseRelativKm(id, bodyIndex, jd, STUETZEN, relativKm)) continue;

        const body = bodyIndex[id]!;

        const material = linie.material as THREE.LineBasicMaterial;
        const verlauf = verlaeufe.get(id)!;
        const gleichmaessig = id === hervorgehoben || nurId !== null;
        verlauf.uVerlauf.value = gleichmaessig ? 0 : 1;
        if (gleichmaessig) {
          material.opacity = id === hervorgehoben ? BAHN_DECKKRAFT_HERVOR : BAHN_DECKKRAFT_HIMMEL;
        } else {
          material.opacity = radien === null ? 1 : fremdFaktor(radien.fremdRadius(id));
          setzeVerlauf(id, body.parent ?? 'sun', jd, verlauf);
        }
        material.opacity *= staerke;

        // Dieselbe Regel wie scaledPositionAt, nur für die ganze Ellipse:
        // Satelliten hängen mit sizeScale-skaliertem Relativvektor an ihrem
        // Mutterkörper, alles andere wird um die Sonne im Ursprung komprimiert.
        const anker = isSatellite(body) && body.parent !== null
          ? scaledPositionAt(body.parent, bodyIndex, jd, s)
          : null;

        const attr = linie.geometry.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i <= ORBIT_SEGMENTS; i++) {
          let x = relativKm[i * 3]!;
          let y = relativKm[i * 3 + 1]!;
          let z = relativKm[i * 3 + 2]!;
          if (anker !== null) {
            x = anker.x + x * s.sizeScale;
            y = anker.y + y * s.sizeScale;
            z = anker.z + z * s.sizeScale;
          } else {
            const r = Math.sqrt(x * x + y * y + z * z);
            const faktor = r === 0 ? 0 : compressDistance(r, s.distanceExponent) / r;
            x *= faktor;
            y *= faktor;
            z *= faktor;
          }
          attr.setXYZ(i, kmToUnits(x - cameraKm.x), kmToUnits(y - cameraKm.y), kmToUnits(z - cameraKm.z));
        }
        attr.needsUpdate = true;
      }
    },
  };
}
