import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { punktUniforms, setzePunktgroesse } from './punktgroesse';

describe('setzePunktgroesse', () => {
  it('setzt Pixeldichte und Zuschlag, den Zuschlag nur bei geglättetem Zwischenpuffer', () => {
    const material = new THREE.ShaderMaterial({ uniforms: punktUniforms() });
    const { uPixelRatio, uZuschlag } = material.uniforms;
    expect([uPixelRatio!.value, uZuschlag!.value]).toEqual([1, 0]);
    setzePunktgroesse(material, 2, 4, 0.1);
    expect([uPixelRatio!.value, uZuschlag!.value]).toEqual([2, 0.1]);
    setzePunktgroesse(material, 1.5, 0, 0.1);
    expect([uPixelRatio!.value, uZuschlag!.value]).toEqual([1.5, 0]);
  });

  it('legt je Material eigene Uniforms an', () => {
    expect(punktUniforms().uZuschlag).not.toBe(punktUniforms().uZuschlag);
  });
});
