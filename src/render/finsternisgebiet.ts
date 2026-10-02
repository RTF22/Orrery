import * as THREE from 'three';
import type { BodyIndex } from '../sim/types';
import { GEBIET_BREITE, GEBIET_HOEHE, markiereHalbschatten } from '../sim/halbschattengebiet';
import { groessteFinsternis, halbschattenFenster, sonnenfinsternisMoeglich } from '../sim/sonnenfinsternis';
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
  /** Nur für Tests und Messungen: die gesammelte Maske (0 oder 1). */
  readonly maske: Uint8Array;
  update(jd: number, sichtbar: boolean): void;
  dispose(): void;
}

/**
 * Das Gebiet, in dem eine Sonnenfinsternis bisher teilweise zu sehen war, als
 * Textur für den Erd-Shader. Gesammelt wird im Minutenraster vom Beginn des
 * Halbschattenfensters bis zur Uhrzeit (`markiereHalbschatten`); je Aufruf
 * höchstens 4 ms. Springt die Uhr zurück, baut sich das Gebiet neu auf.
 * Die Textur hält 0 oder 255 und liegt in geodätischer Breite und Länge wie
 * die Zentrallinie; Zeile 0 ist der Süden.
 *
 * @param jetzt Uhr in Millisekunden für das Zeitbudget (Tests setzen einen Zähler).
 */
export function erzeugeFinsternisgebiet(
  index: BodyIndex, jetzt: () => number = () => performance.now(),
): FinsternisgebietAnsicht {
  const zellen = GEBIET_BREITE * GEBIET_HOEHE;
  const maske = new Uint8Array(zellen);
  const texturDaten = new Uint8Array(zellen);
  const textur = new THREE.DataTexture(texturDaten, GEBIET_BREITE, GEBIET_HOEHE, THREE.RedFormat, THREE.UnsignedByteType);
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
  const arbeit = new Uint8Array(zellen);

  const leeren = (): void => {
    if (!belegt) return;
    maske.fill(0);
    texturDaten.fill(0);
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
      if (naechsteMin === null || zielMin < naechsteMin - 1) {
        leeren();
        naechsteMin = beginnMin;
      }
      const start = jetzt();
      let neuGesamt = 0;
      for (let m = naechsteMin; m <= zielMin; m++) {
        arbeit.set(maske);
        const neu = markiereHalbschatten(index, m / 1440, maske);
        naechsteMin = m + 1;
        if (neu > 0) {
          neuGesamt += neu;
          // Nur die neu gesetzten Zellen in die Texturdaten übernehmen.
          for (let z = 0; z < zellen; z++) {
            if (maske[z] !== arbeit[z]) texturDaten[z] = 255;
          }
        }
        if (jetzt() - start >= BUDGET_MS) break;
      }
      if (neuGesamt > 0) {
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
