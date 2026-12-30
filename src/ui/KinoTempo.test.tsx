// @vitest-environment jsdom
import { Profiler } from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, act } from '@testing-library/react';
import { KinoTempo } from './KinoTempo';
import { useStore, DEFAULT_STATE } from '../store';

beforeEach(() => {
  useStore.getState().replaceAll(structuredClone(DEFAULT_STATE));
});

describe('KinoTempo', () => {
  it('zeichnet sich beim Kinotakt nicht neu, bei einem sichtbaren Feld schon', () => {
    let gezeichnet = 0;
    render(<Profiler id="tempo" onRender={() => { gezeichnet += 1; }}><KinoTempo /></Profiler>);
    gezeichnet = 0;
    act(() => { useStore.getState().setCinema({ elapsedSec: 1 }); });
    expect(gezeichnet).toBe(0);
    act(() => { useStore.getState().setCinema({ tempo: 2 }); });
    expect(gezeichnet).toBeGreaterThan(0);
  });
});
