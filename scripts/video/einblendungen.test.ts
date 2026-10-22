import { describe, it, expect } from 'vitest';
import { verlaengereBisRand } from './einblendungen';

describe('verlaengereBisRand', () => {
  it('waagerecht nach rechts endet am rechten Rand', () => {
    expect(verlaengereBisRand({ x: 100, y: 100 }, { x: 200, y: 100 }, 540, 960)).toEqual({ x: 540, y: 100 });
  });
  it('nach oben links endet auf y = 0 oder x = 0', () => {
    // Steiler als 45°: trifft y = 0 zuerst.
    const p = verlaengereBisRand({ x: 200, y: 300 }, { x: 190, y: 250 }, 540, 960);
    expect(p.y).toBeCloseTo(0, 9);
    expect(p.x).toBeCloseTo(200 - 10 * 6, 9);
    // Flacher als 45°: trifft x = 0 zuerst.
    const q = verlaengereBisRand({ x: 200, y: 300 }, { x: 100, y: 280 }, 540, 960);
    expect(q.x).toBeCloseTo(0, 9);
    expect(q.y).toBeCloseTo(260, 9);
  });
  it('gleiche Punkte ergeben b ohne NaN', () => {
    const p = verlaengereBisRand({ x: 50, y: 60 }, { x: 50, y: 60 }, 540, 960);
    expect(p).toEqual({ x: 50, y: 60 });
  });
  it('ein Punkt a außerhalb des Bildes ergibt keine Linie rückwärts', () => {
    // a rechts außerhalb, Richtung weiter nach rechts: kein Schnitt mit t > 0 -> b.
    const p = verlaengereBisRand({ x: 600, y: 100 }, { x: 650, y: 100 }, 540, 960);
    expect(p).toEqual({ x: 650, y: 100 });
  });
});
