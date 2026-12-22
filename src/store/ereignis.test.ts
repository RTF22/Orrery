import { describe, it, expect, beforeEach } from 'vitest';
import { useStore, DEFAULT_STATE } from './index';

beforeEach(() => {
  useStore.getState().replaceAll(structuredClone(DEFAULT_STATE));
});

function ereignisAn(stopJd: number | null = 5): void {
  useStore.getState().setUi({ ereignis: { kennung: 'sofi-2027-08-02', stopJd, ansicht: 'all', blick: null, tempoDavor: 1 }, zentrallinie: true });
}

describe('Ereignisansicht im Store', () => {
  it('Datum und Tempo lassen Ansicht und eigenen Blick stehen', () => {
    const blick = { seitDeg: 20, hochDeg: -5, fovDeg: 40 };
    useStore.getState().setUi({ ereignis: { kennung: 'sofi-2027-08-02', stopJd: 5, ansicht: 'boden', blick, tempoDavor: 1 } });
    useStore.getState().setTime({ rateDaysPerSec: 2 });
    expect(useStore.getState().ui.ereignis).toEqual({ kennung: 'sofi-2027-08-02', stopJd: null, ansicht: 'boden', blick, tempoDavor: 1 });
  });

  it('hat standardmäßig keine Ereignisansicht', () => {
    expect(DEFAULT_STATE.ui.ereignis).toBeNull();
  });

  it('Anhalten und Weiterlaufen allein behalten den Haltepunkt', () => {
    ereignisAn(5);
    const vorher = useStore.getState().ui;
    for (const paused of [true, false]) {
      useStore.getState().setTime({ paused });
      expect(useStore.getState().time.paused).toBe(paused);
      expect(useStore.getState().ui).toBe(vorher);
    }
  });

  it.each([
    ['Datum', { jd: 2461000 }], ['Tempo', { rateDaysPerSec: 2 }],
    ['Tempo mit Weiterlauf', { rateDaysPerSec: -1, paused: false }], ['Datum mit Pause', { jd: 2461000, paused: true }],
  ])('setTime mit %s löscht den Haltepunkt, die Ansicht bleibt', (_, patch) => {
    ereignisAn(5);
    useStore.getState().setTime(patch);
    expect(useStore.getState().ui.ereignis).toEqual({ kennung: 'sofi-2027-08-02', stopJd: null, ansicht: 'all', blick: null, tempoDavor: 1 });
    expect(useStore.getState().ui.zentrallinie).toBe(true);
  });

  it('setTime ohne Ereignis oder ohne Haltepunkt lässt ui unverändert', () => {
    const vorher = useStore.getState().ui;
    useStore.getState().setTime({ paused: false });
    expect(useStore.getState().ui).toBe(vorher);
    ereignisAn(null);
    const mitEreignis = useStore.getState().ui;
    useStore.getState().setTime({ jd: 2461000 });
    expect(useStore.getState().ui).toBe(mitEreignis);
  });

  it('setCamera mit Blickwinkel lässt das Ereignis stehen', () => {
    ereignisAn();
    useStore.getState().setCamera({ azimuth: 1 });
    expect(useStore.getState().ui.ereignis).not.toBeNull();
    expect(useStore.getState().ui.zentrallinie).toBe(true);
  });

  it('setCamera mit gleichem Ziel und Modus beendet nicht', () => {
    ereignisAn();
    const { targetId, mode } = useStore.getState().camera;
    useStore.getState().setCamera({ targetId, mode });
    expect(useStore.getState().ui.ereignis).not.toBeNull();
  });

  it('ein anderes Ziel beendet die Ansicht samt Zentrallinie', () => {
    ereignisAn();
    useStore.getState().setCamera({ targetId: 'mars' });
    expect(useStore.getState().ui.ereignis).toBeNull();
    expect(useStore.getState().ui.zentrallinie).toBe(false);
  });

  it('ein anderer Modus beendet die Ansicht samt Zentrallinie', () => {
    useStore.getState().setCamera({ mode: 'attached' });
    ereignisAn();
    useStore.getState().setCamera({ mode: 'free' });
    expect(useStore.getState().ui.ereignis).toBeNull();
    expect(useStore.getState().ui.zentrallinie).toBe(false);
  });

  it('ohne Ereignisansicht bleibt zentrallinie beim Kamerawechsel unberührt', () => {
    useStore.getState().setUi({ zentrallinie: true });
    useStore.getState().setCamera({ targetId: 'mars' });
    expect(useStore.getState().ui.zentrallinie).toBe(true);
  });
});
