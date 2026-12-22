import * as THREE from 'three';
import type { BodyIndex } from '../sim/types';
import { zentralpunkt, sonnenfinsternisMoeglich } from '../sim/sonnenfinsternis';

/** Höchstzahl der Punkte: 4 Stunden im Minutenschritt samt Endpunkt. */
const MAX_PUNKTE = 241;
/** Rückblick der Linie in Tagen (4 Stunden). */
const RUECKBLICK_TAGE = 4 / 24;
/** Mindeständerung der Uhr in Tagen (eine Minute), ab der neu gerechnet wird. */
const NEU_RECHNEN_TAGE = 1 / 1440;
/** Minuten je Tag: Punkte liegen auf einem festen Minutenraster (Schlüssel `Math.round(jd·1440)`). */
const MIN_JE_TAG = 1440;
/** Radius der Linie auf der Einheitskugel: 3 ‰ über der Oberfläche gegen Z-Fighting. */
const LINIEN_RADIUS = 1.003;
/** Farbe der Zentrallinie; die Randlinie des Finsternisgebiets nutzt denselben Farbton. */
export const ZENTRALLINIE_FARBE = 0xffcc66;

/**
 * Punkt auf der Einheitskugel des Erdnetzes, passend zur Textur: lokal +x ist
 * Länge 0° (Texturmitte), +y der Nordpol, 90° Ost liegt auf lokal −z.
 */
export function lokalePunktposition(
  breiteDeg: number, laengeDeg: number, radius: number,
): { x: number; y: number; z: number } {
  const phi = (breiteDeg * Math.PI) / 180;
  const lambda = (laengeDeg * Math.PI) / 180;
  return {
    x: radius * Math.cos(phi) * Math.cos(lambda),
    y: radius * Math.sin(phi),
    z: -radius * Math.cos(phi) * Math.sin(lambda),
  };
}

export interface ZentrallinieAnsicht {
  linie: THREE.Line;
  update(jd: number, sichtbar: boolean, erde: THREE.Object3D | undefined): void;
  dispose(): void;
}

/**
 * Zentrallinie der Sonnenfinsternis auf dem Erdnetz: die Spur der Schattenachse
 * der letzten vier Stunden bis zur Uhrzeit. Die Linie sitzt nach geodätischer
 * Breite und Länge auf der Textur (Entwurf Finsternisse §14 Nr. 4); sie hängt
 * als Kind an der Erde und dreht mit ihr. Gerechnet wird nur bei eingeschalteter
 * Linie und wenn sich die Uhr um eine Minute geändert hat oder die Linie eben
 * eingeschaltet wurde. Die Punkte liegen auf einem festen Minutenraster und
 * werden zwischengespeichert: Bei einer neuen Uhrzeit entstehen nur die
 * fehlenden Minuten, Punkte außerhalb des Fensters entfallen; das Ergebnis
 * ist dasselbe wie bei vollständiger Rechnung. Steht der Mond am Anfang und
 * am Ende des Fensters weit von der Sonne (kein Neumond), bleibt die Linie
 * ohne Abtastung leer.
 */
export function erzeugeZentrallinie(index: BodyIndex): ZentrallinieAnsicht {
  const geometrie = new THREE.BufferGeometry();
  geometrie.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX_PUNKTE * 3), 3));
  geometrie.setDrawRange(0, 0);
  const material = new THREE.LineBasicMaterial({ color: ZENTRALLINIE_FARBE, depthTest: true });
  const linie = new THREE.Line(geometrie, material);
  linie.name = 'zentrallinie';
  linie.visible = false;
  linie.frustumCulled = false;

  let letzteJd: number | null = null;
  /** Zentralpunkte je Minutenschlüssel; null, wenn die Achse die Erde dort nicht trifft. */
  const speicher = new Map<number, { breiteDeg: number; laengeDeg: number } | null>();

  return {
    linie,
    update(jd, sichtbar, erde) {
      if (erde === undefined || !sichtbar) {
        linie.visible = false;
        // Beim nächsten Einschalten neu rechnen.
        letzteJd = null;
        speicher.clear();
        return;
      }
      if (linie.parent !== erde) erde.add(linie);
      linie.visible = true;
      if (letzteJd !== null && Math.abs(jd - letzteJd) < NEU_RECHNEN_TAGE) return;
      letzteJd = jd;
      const von = jd - RUECKBLICK_TAGE;
      if (!sonnenfinsternisMoeglich(index, von, jd)) {
        speicher.clear();
        geometrie.setDrawRange(0, 0);
        return;
      }
      // Minuten im Fenster [von, jd]; der Rasterpunkt liegt auf ganzen Minuten.
      const ersteMin = Math.ceil(von * MIN_JE_TAG - 1e-9);
      const letzteMin = Math.floor(jd * MIN_JE_TAG + 1e-9);
      for (const schluessel of speicher.keys()) {
        if (schluessel < ersteMin || schluessel > letzteMin) speicher.delete(schluessel);
      }
      const attr = geometrie.getAttribute('position') as THREE.BufferAttribute;
      let n = 0;
      for (let m = ersteMin; m <= letzteMin && n < MAX_PUNKTE; m++) {
        let z = speicher.get(m);
        if (z === undefined) {
          const treffer = zentralpunkt(index, m / MIN_JE_TAG);
          z = treffer ? { breiteDeg: treffer.breiteDeg, laengeDeg: treffer.laengeDeg } : null;
          speicher.set(m, z);
        }
        if (z === null) continue;
        const p = lokalePunktposition(z.breiteDeg, z.laengeDeg, LINIEN_RADIUS);
        attr.setXYZ(n++, p.x, p.y, p.z);
      }
      attr.needsUpdate = true;
      geometrie.setDrawRange(0, n);
    },
    dispose() {
      geometrie.dispose();
      material.dispose();
    },
  };
}
