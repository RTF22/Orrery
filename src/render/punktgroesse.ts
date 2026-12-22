import type * as THREE from 'three';

/**
 * Gemeinsame Größenregelung der Punktwolken (starfield.ts, belts.ts). Größen
 * gelten in geräteunabhängigen Pixeln: Mit der Pixeldichte multipliziert
 * erscheint ein Punkt auf jedem Bildschirm gleich groß, statt auf einem
 * 2×-Schirm auf die Hälfte zu schrumpfen.
 *
 * Mit Kantenglättung zählt an jedem Randpixel nur ein Teil der Proben, kleine
 * Punkte verlieren dadurch Licht. `uZuschlag` vergrößert sie zum Ausgleich; wie
 * er in die Größe eingeht und wie groß er ist, legt jede Wolke selbst fest,
 * denn der Verlust hängt an Punktgröße und Randverlauf.
 */
export function punktUniforms(): { uPixelRatio: THREE.IUniform<number>; uZuschlag: THREE.IUniform<number> } {
  return { uPixelRatio: { value: 1 }, uZuschlag: { value: 0 } };
}

/** `proben` ist die Probenzahl des Zwischenpuffers (msaaProbenFuer in postfx.ts), 0 = ungeglättet. */
export function setzePunktgroesse(
  material: THREE.ShaderMaterial, dichte: number, proben: number, zuschlag: number,
): void {
  const { uPixelRatio, uZuschlag } = material.uniforms;
  if (uPixelRatio !== undefined) uPixelRatio.value = dichte;
  if (uZuschlag !== undefined) uZuschlag.value = proben > 0 ? zuschlag : 0;
}
