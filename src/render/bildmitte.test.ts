// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import * as THREE from 'three';
import { projectToScreen } from './labels';
import { findeTreffer, projiziereZug, FANG_PX } from './treffer';

// Ohne WebGL: Der Renderer ist eine Attrappe, geprüft wird die Kamera.
vi.mock('three', async (original) => ({
  ...(await original<typeof import('three')>()),
  WebGLRenderer: class {
    setPixelRatio = vi.fn();
    setSize = vi.fn();
    dispose = vi.fn();
  },
}));
const { createRenderer } = await import('./renderer');

function buehne(breite: number, hoehe: number) {
  const flaeche = { width: breite, height: hoehe };
  const canvas = document.createElement('canvas');
  canvas.getBoundingClientRect = () => flaeche as DOMRect;
  const ctx = createRenderer(canvas);
  ctx.camera.lookAt(1, 0, 0);
  ctx.camera.updateMatrixWorld();
  return { ctx, flaeche };
}
const KOERPER = { x: 1000, y: 0, z: 0 };

describe('setBildmitte', () => {
  it.each([[1600, 900, -201, 0], [412, 892, 0, -236], [892, 412, 192, 0]])(
    '%i×%i: Der angeblickte Körper liegt in der Mitte der freien Fläche und ist dort zu treffen', (b, h, x, y) => {
      const { ctx } = buehne(b, h);
      ctx.setBildmitte(x, y);
      const p = projectToScreen(KOERPER, ctx.camera, b, h)!;
      expect(p.x).toBeCloseTo(b / 2 + x, 6);
      expect(p.y).toBeCloseTo(h / 2 + y, 6);
      const scheibe = { id: 'mars', ...p, radiusPx: 5, istMond: false, glyphe: false };
      const treffer = (px: number, py: number) =>
        findeTreffer({ x: px, y: py }, { scheiben: [scheibe], namen: [], bahnen: [] }, FANG_PX.maus);
      expect(treffer(b / 2 + x, h / 2 + y)).toBe('mars');
      expect(treffer(b / 2, h / 2)).toBeNull();
      // Bahnzüge laufen über dieselbe Matrix.
      const m = new THREE.Matrix4().multiplyMatrices(ctx.camera.projectionMatrix, ctx.camera.matrixWorldInverse);
      const zug = new Float64Array(2);
      projiziereZug([KOERPER.x, KOERPER.y, KOERPER.z], 1, m, b, h, zug);
      expect([zug[0], zug[1]]).toEqual([expect.closeTo(p.x, 6), expect.closeTo(p.y, 6)]);
    },
  );

  it('lässt den Maßstab, wie er ist, und stellt mit null die alte Matrix genau wieder her', () => {
    const { ctx } = buehne(1600, 900);
    const vorher = ctx.camera.projectionMatrix.toArray();
    ctx.setBildmitte(-201, 30);
    const e = ctx.camera.projectionMatrix.elements;
    expect([e[0], e[5]]).toEqual([expect.closeTo(vorher[0]!, 12), expect.closeTo(vorher[5]!, 12)]);
    ctx.setBildmitte(0, 0);
    expect(ctx.camera.projectionMatrix.toArray()).toEqual(vorher);
  });

  it('bleibt nach neuer Fenstergröße, neuem Pixeldeckel und neuem Bildwinkel richtig', () => {
    const { ctx, flaeche } = buehne(1600, 900);
    ctx.setBildmitte(-201, 0);
    Object.assign(flaeche, { width: 1000, height: 700 });
    ctx.resize();
    ctx.setPixelRatioCap(1);
    ctx.camera.fov = 20;
    ctx.camera.updateProjectionMatrix();
    expect(ctx.camera.aspect).toBeCloseTo(1000 / 700, 12);
    const p = projectToScreen(KOERPER, ctx.camera, 1000, 700)!;
    expect(p.x).toBeCloseTo(500 - 201, 6);
    expect(p.y).toBeCloseTo(350, 6);
  });
});
