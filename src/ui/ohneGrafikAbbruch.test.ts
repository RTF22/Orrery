// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ohneGrafikAbfangen } from './ohneGrafikAbbruch';
import { useGrafik } from './ohneGrafik';
import { blenden, useBlende } from './blende';
import { cinemaAktiv, startCinema } from './cinemaControl';
import { demoLaeuft, demoStarten, demoZuruecksetzen, useDemo, vorhangSchliessen } from './demo/ablauf';
import { starteEreignis } from './ereignisse/ablauf';
import { useStore, DEFAULT_STATE } from '../store';

beforeEach(() => {
  vi.useFakeTimers();
  useStore.getState().replaceAll(structuredClone(DEFAULT_STATE));
});
afterEach(() => {
  demoZuruecksetzen();
  useGrafik.setState({ fehlt: false });
  vi.useRealTimers();
});

describe('ohneGrafikAbfangen', () => {
  it('beendet die Demo vom Start samt Vorhang und stellt den Zustand davor her', () => {
    const davor = useStore.getState();
    demoStarten({ merken: false, abJd: davor.time.jd + 100 });
    expect(useDemo.getState()).toEqual({ laeuft: true, vorhang: 'zu' });
    ohneGrafikAbfangen();
    expect(useDemo.getState()).toEqual({ laeuft: false, vorhang: null });
    const danach = useStore.getState();
    expect(danach.camera).toEqual(davor.camera);
    expect(danach.time).toEqual(davor.time);
    expect(danach.display).toEqual(davor.display);
    expect(danach.visible).toEqual(davor.visible);
  });

  it('öffnet den Vorhang eines Starts ohne Demo', () => {
    vorhangSchliessen();
    ohneGrafikAbfangen();
    expect(useDemo.getState().vorhang).toBeNull();
  });

  it('startet danach keine Demo mehr', () => {
    ohneGrafikAbfangen();
    demoStarten({ merken: true, vonHand: true });
    expect(demoLaeuft()).toBe(false);
  });

  it('beendet Kino und Ereignisansicht', () => {
    startCinema();
    ohneGrafikAbfangen();
    expect(cinemaAktiv()).toBe(false);
    useGrafik.setState({ fehlt: false });
    expect(starteEreignis('sofi-2027-08-02')).toBe(true);
    ohneGrafikAbfangen();
    expect(useStore.getState().ui.ereignis).toBeNull();
  });

  it('wechselt eine laufende und jede spätere Blende sofort', () => {
    const tu = vi.fn();
    blenden(tu);
    expect(useBlende.getState().phase).toBe('zu');
    ohneGrafikAbfangen();
    expect(tu).toHaveBeenCalledTimes(1);
    expect(useBlende.getState().phase).toBe('aus');
    blenden(tu);
    expect(tu).toHaveBeenCalledTimes(2);
    expect(useBlende.getState().phase).toBe('aus');
  });
});
