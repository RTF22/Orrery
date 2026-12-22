// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import {
  BLENDE_AUF_MS, BLENDE_BILD_MS, BLENDE_ZU_MS, BLENDE_ZUGABE_MS, blendeBild, blenden, blendeSofort, useBlende,
} from './blende';
import { Blende } from './BlendeFlaeche';
import { bildmitteBei, bildmitteGeladen, bildmitteMelden, bildmitteZuruecksetzen } from './bildmitte';

const phase = (): string => useBlende.getState().phase;

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => {
  act(() => { blendeSofort(); });
  bildmitteZuruecksetzen();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('Blende', () => {
  it('wechselt im Dunkeln und hellt mit dem ersten Bild danach auf', () => {
    const tu = vi.fn();
    blenden(tu);
    blendeBild();
    vi.advanceTimersByTime(BLENDE_ZU_MS);
    expect(tu).not.toHaveBeenCalled();
    vi.advanceTimersByTime(BLENDE_ZUGABE_MS);
    expect(tu).toHaveBeenCalledTimes(1);
    expect(phase()).toBe('dunkel');
    blendeBild();
    expect(phase()).toBe('auf');
    vi.advanceTimersByTime(BLENDE_AUF_MS + BLENDE_ZUGABE_MS);
    expect(phase()).toBe('aus');
    expect(tu).toHaveBeenCalledTimes(1);
  });

  it('bleibt auch ohne Bilder und ohne Meldung des Stils nicht dunkel', () => {
    blenden(() => undefined);
    vi.advanceTimersByTime(BLENDE_ZU_MS + BLENDE_ZUGABE_MS + BLENDE_BILD_MS);
    expect(phase()).toBe('auf');
  });

  it('ein Fehler im Wechsel hält sie nicht an, ein zweiter Wechsel folgt in der Reihe', () => {
    const fehler = vi.spyOn(console, 'error').mockReturnValue(undefined);
    const zweiter = vi.fn();
    blenden(() => { throw new Error('x'); });
    blenden(zweiter);
    vi.advanceTimersByTime(3000);
    expect(fehler).toHaveBeenCalledTimes(1);
    expect(zweiter).toHaveBeenCalledTimes(1);
    expect(phase()).toBe('auf');
  });

  it('wird beim Aufhellen wieder dunkel, wenn ein neuer Wechsel kommt', () => {
    blenden(() => undefined);
    vi.advanceTimersByTime(BLENDE_ZU_MS + BLENDE_ZUGABE_MS);
    blendeBild();
    const tu = vi.fn();
    blenden(tu);
    expect(phase()).toBe('zu');
    expect(tu).not.toHaveBeenCalled();
    vi.advanceTimersByTime(BLENDE_ZU_MS + BLENDE_ZUGABE_MS);
    expect(tu).toHaveBeenCalledTimes(1);
  });

  it('wechselt mit weniger Bewegung sofort', () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduced-motion'), media: q }));
    const tu = vi.fn();
    blenden(tu);
    expect(tu).toHaveBeenCalledTimes(1);
    expect(phase()).toBe('aus');
  });

  it('verschiebt die Bildmitte im Dunkeln ohne Übergang', () => {
    bildmitteGeladen();
    blenden(() => { bildmitteMelden('rechts', { x: -200, y: 0 }); });
    blendeSofort();
    expect(bildmitteBei(performance.now())).toEqual({ x: -200, y: 0 });
  });
});

describe('Fläche', () => {
  const flaeche = (): HTMLElement => screen.getByTestId('blende');

  it('deckt vom Abdunkeln bis zum ersten Bild; das Ende des Übergangs löst den Wechsel aus', () => {
    render(<Blende />);
    expect(flaeche().className).not.toContain('zu');
    const tu = vi.fn();
    act(() => { blenden(tu); });
    expect(flaeche().className).toContain('zu');
    // Der Rest eines Aufhellens endet noch bei fast durchsichtiger Fläche.
    flaeche().style.opacity = '0.3';
    fireEvent.transitionEnd(flaeche());
    expect(tu).not.toHaveBeenCalled();
    flaeche().style.opacity = '1';
    fireEvent.transitionEnd(flaeche());
    expect(tu).toHaveBeenCalledTimes(1);
    expect(flaeche().className).toContain('zu');
    act(() => { blendeBild(); });
    expect(flaeche().className).not.toContain('zu');
  });

  it.each([
    ['Tabwechsel', () => {
      vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
      document.dispatchEvent(new Event('visibilitychange'));
    }],
    ['Schließen', () => { window.dispatchEvent(new Event('pagehide')); }],
  ])('%s: Der neue Zustand gilt sofort', (_, tu) => {
    render(<Blende />);
    const wechsel = vi.fn();
    act(() => { blenden(wechsel); });
    act(tu);
    expect(wechsel).toHaveBeenCalledTimes(1);
    expect(phase()).toBe('aus');
  });
});
