import * as THREE from 'three';
import type { BodyIndex } from '../sim/types';
import {
  GEBIET_BREITE, GEBIET_HOEHE, markiereHalbschatten, type MarkierStatistik,
} from '../sim/halbschattengebiet';
import { groessteFinsternis, halbschattenFenster, sonnenfinsternisMoeglich } from '../sim/sonnenfinsternis';
import { SCHATTEN_GLSL_KOERPER_ANWENDUNG } from './shadows';
import { nachInclude } from './shaderEinbau';
import { ZENTRALLINIE_FARBE } from './zentrallinie';

/** Zeitbudget der Gebietsrechnung je Bild in Millisekunden (mindestens eine Minute je Aufruf). */
const BUDGET_MS = 4;
/** Rand um das Fenster in Tagen, in dem das Fenster weiter gilt. */
const FENSTER_RAND_TAGE = 0.3;
/** Mindestabstand in Tagen zwischen zwei Prüfungen auf „keine Finsternis“. */
const PRUEF_ABSTAND_TAGE = 0.05;
/** Halbe Suchbreite für die Frage, ob eine Sonnenfinsternis möglich ist (Tage). */
const SUCH_TAGE = 0.25;
/** Teilfenster der Schnellabweisung in Tagen: `sonnenfinsternisMoeglich` gilt nur für höchstens vier Stunden. */
const SUCH_TEIL_TAGE = 1 / 6;
/**
 * Rückschritte der Uhr bis zu dieser Größe (Minuten) lassen das Gebiet stehen:
 * Es zeigt dann „bisher gesehen“ plus eine kleine Vorschau. Erst ein größerer
 * Rücksprung leert und baut neu auf; stetiger Rückwärtslauf löst so keinen
 * dauernden Neuaufbau aus.
 */
const RUECKSCHRITT_TOLERANZ_MIN = 60;

/**
 * Finsternisgebiet auf der Erde (nur Erdmaterial): Abdunklung auf 80 % und
 * eine dünne Randlinie dort, wo die Gebietstextur zwischen 0 und 1 wechselt.
 * Breite und Länge folgen lokalePunktposition (render/zentrallinie.ts): lokal
 * +x ist Länge 0, +y der Nordpol, 90 Grad Ost liegt auf -z; Gebiet und
 * Zentrallinie liegen damit deckungsgleich. Die Abbildung auf die Textur
 * ist ein TS/GLSL-Zwilling von gebietUv.
 */
const GEBIET_GLSL_VERTEX_PARS = 'varying vec3 vErdLokal;';
const GEBIET_GLSL_VERTEX = 'vErdLokal = normalize(transformed);';
const GEBIET_GLSL_FRAGMENT_PARS = `
uniform sampler2D tFinsternisGebiet;
uniform float uGebietAktiv;
uniform vec3 uRandFarbe;
varying vec3 vErdLokal;`;
const GEBIET_GLSL_ANWENDUNG = `
float gebietKante = 0.0;
if (uGebietAktiv > 0.5) {
  vec3 erdPunkt = normalize(vErdLokal);
  float gebietBreite = asin(clamp(erdPunkt.y, -1.0, 1.0));
  float gebietLaenge = atan(-erdPunkt.z, erdPunkt.x);
  vec2 gebietUv = vec2(gebietLaenge / (2.0 * PI) + 0.5, gebietBreite / PI + 0.5);
  float gebiet = texture2D(tFinsternisGebiet, gebietUv).r;
  float gebietBreiteFw = max(fwidth(gebiet), 1e-4);
  gebietKante = 1.0 - smoothstep(0.5 * gebietBreiteFw, 1.5 * gebietBreiteFw, abs(gebiet - 0.5));
  float gebietDunkel = mix(1.0, 0.8, step(0.5, gebiet));
  reflectedLight.directDiffuse *= gebietDunkel;
  reflectedLight.directSpecular *= gebietDunkel;
  totalEmissiveRadiance *= gebietDunkel;
}`;
const GEBIET_GLSL_RAND = 'outgoingLight = mix(outgoingLight, uRandFarbe, gebietKante * uGebietAktiv);';

/**
 * Abbildung eines Einheitsvektors im Objektraum des Erdnetzes auf die
 * Texturkoordinate des Gebietsrasters (TS/GLSL-Zwilling zu GEBIET_GLSL_ANWENDUNG:
 * dieselben Formeln, bei Änderung beide anpassen). Breite asin(y),
 * Länge atan2(-z, x), +x ist Länge 0, +y der Nordpol, 90 Grad Ost liegt auf -z.
 */
export function gebietUv(x: number, y: number, z: number): { u: number; v: number } {
  const breite = Math.asin(Math.min(Math.max(y, -1), 1));
  const laenge = Math.atan2(-z, x);
  return { u: laenge / (2 * Math.PI) + 0.5, v: breite / Math.PI + 0.5 };
}

/**
 * Näht das Gebiet in Threes Standard-Shader ein. Setzt den Schattenbaustein
 * voraus: Die Abdunklung folgt unmittelbar auf seine Anwendung.
 */
export function baueFinsternisgebietEin(
  shader: { uniforms: Record<string, THREE.IUniform>; vertexShader: string; fragmentShader: string },
  uniforms: GebietUniforms,
): void {
  Object.assign(shader.uniforms, uniforms);
  shader.vertexShader = nachInclude(shader.vertexShader, 'common', GEBIET_GLSL_VERTEX_PARS);
  shader.vertexShader = nachInclude(shader.vertexShader, 'project_vertex', GEBIET_GLSL_VERTEX);
  shader.fragmentShader = nachInclude(shader.fragmentShader, 'common', GEBIET_GLSL_FRAGMENT_PARS);
  shader.fragmentShader = shader.fragmentShader
    .replace(
      SCHATTEN_GLSL_KOERPER_ANWENDUNG,
      `${SCHATTEN_GLSL_KOERPER_ANWENDUNG}
${GEBIET_GLSL_ANWENDUNG}`,
    )
    .replace('#include <opaque_fragment>', `${GEBIET_GLSL_RAND}
#include <opaque_fragment>`);
}

/** Gibt es im Fenster jd ± SUCH_TAGE einen Neumond? In Teilfenstern zu vier Stunden geprüft. */
function neumondNah(index: BodyIndex, jd: number): boolean {
  for (let von = jd - SUCH_TAGE; von < jd + SUCH_TAGE - 1e-9; von += SUCH_TEIL_TAGE) {
    if (sonnenfinsternisMoeglich(index, von, Math.min(von + SUCH_TEIL_TAGE, jd + SUCH_TAGE))) return true;
  }
  return false;
}

export interface GebietUniforms {
  tFinsternisGebiet: { value: THREE.DataTexture };
  uGebietAktiv: { value: number };
  uRandFarbe: { value: THREE.Color };
}

export interface FinsternisgebietAnsicht {
  uniforms: GebietUniforms;
  /** Das gesammelte Abstandsfeld 0 … 255 (128 = Rand, ≥ 128 im Gebiet); dieselben Bytes wie die Textur. */
  readonly maske: Uint8Array;
  update(jd: number, sichtbar: boolean): void;
  dispose(): void;
}

/**
 * Das Gebiet, in dem eine Sonnenfinsternis bisher teilweise zu sehen war, als
 * Textur für den Erd-Shader. Gesammelt wird im Minutenraster vom Beginn des
 * Halbschattenfensters bis zur Uhrzeit (`markiereHalbschatten`); je Aufruf
 * höchstens 4 ms. Springt die Uhr um mehr als RUECKSCHRITT_TOLERANZ_MIN zurück, baut sich das
 * Gebiet neu auf; kleinere Rückschritte lassen es stehen.
 * Die Textur ist das Abstandsfeld selbst (siehe `sim/halbschattengebiet.ts`,
 * 128 auf dem Rand): bilinear gefiltert ist ihre 0,5-Kontur glatt. Sie liegt in
 * geodätischer Breite und Länge wie die Zentrallinie; Zeile 0 ist der Süden.
 *
 * @param jetzt Uhr in Millisekunden für das Zeitbudget (Tests setzen einen Zähler).
 */
export function erzeugeFinsternisgebiet(
  index: BodyIndex, jetzt: () => number = () => performance.now(),
): FinsternisgebietAnsicht {
  const zellen = GEBIET_BREITE * GEBIET_HOEHE;
  // Maske und Texturdaten sind dieselben Bytes: kein Kopieren je Minute.
  const maske = new Uint8Array(zellen);
  const textur = new THREE.DataTexture(maske, GEBIET_BREITE, GEBIET_HOEHE, THREE.RedFormat, THREE.UnsignedByteType);
  textur.magFilter = THREE.LinearFilter;
  textur.minFilter = THREE.LinearFilter;
  textur.generateMipmaps = false;
  textur.wrapS = THREE.RepeatWrapping;
  textur.wrapT = THREE.ClampToEdgeWrapping;
  textur.flipY = false;
  textur.colorSpace = THREE.NoColorSpace;
  textur.needsUpdate = true;

  const uniforms: GebietUniforms = {
    tFinsternisGebiet: { value: textur },
    uGebietAktiv: { value: 0 },
    uRandFarbe: { value: new THREE.Color(ZENTRALLINIE_FARBE) },
  };

  let fenster: { beginn: number; ende: number } | null = null;
  let naechsteMin: number | null = null;
  let pruefJd: number | null = null;
  /** Enthält die Maske gesetzte Zellen? Spart das Leeren im Leerlauf. */
  let belegt = false;
  const statistik: MarkierStatistik = { geaendert: 0 };

  const leeren = (): void => {
    if (!belegt) return;
    maske.fill(0);
    textur.needsUpdate = true;
    belegt = false;
  };

  return {
    uniforms,
    maske,
    update(jd, sichtbar) {
      if (!sichtbar) {
        fenster = null;
        naechsteMin = null;
        pruefJd = null;
        leeren();
        uniforms.uGebietAktiv.value = 0;
        return;
      }
      if (fenster === null || jd < fenster.beginn - FENSTER_RAND_TAGE || jd > fenster.ende + FENSTER_RAND_TAGE) {
        if (pruefJd !== null && Math.abs(jd - pruefJd) < PRUEF_ABSTAND_TAGE) {
          uniforms.uGebietAktiv.value = 0;
          return;
        }
        fenster = null;
        naechsteMin = null;
        leeren();
        if (neumondNah(index, jd)) {
          const g = groessteFinsternis(index, jd);
          fenster = halbschattenFenster(index, g.jd);
        }
        if (fenster === null) {
          pruefJd = jd;
          uniforms.uGebietAktiv.value = 0;
          return;
        }
        pruefJd = null;
        naechsteMin = Math.ceil(fenster.beginn * 1440);
      }
      const beginnMin = Math.ceil(fenster.beginn * 1440);
      const zielMin = Math.floor(Math.min(jd, fenster.ende) * 1440);
      if (naechsteMin === null || zielMin < naechsteMin - 1 - RUECKSCHRITT_TOLERANZ_MIN) {
        leeren();
        naechsteMin = beginnMin;
      }
      const start = jetzt();
      let geaendert = 0;
      for (let m = naechsteMin; m <= zielMin; m++) {
        markiereHalbschatten(index, m / 1440, maske, statistik);
        geaendert += statistik.geaendert;
        naechsteMin = m + 1;
        if (jetzt() - start >= BUDGET_MS) break;
      }
      if (geaendert > 0) {
        belegt = true;
        textur.needsUpdate = true;
      }
      uniforms.uGebietAktiv.value = 1;
    },
    dispose() {
      textur.dispose();
    },
  };
}
