// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { startLoop, zeitSchritt } from './loop';
import { useStore, DEFAULT_STATE } from '../store';
import { JD_MIN, JD_MAX } from '../sim/time';
import { bodenPlan, jdZu, sekundeZu, tempoZu } from '../render/boden/regie';
import { starteEreignis } from '../ui/ereignisse/ablauf';
import { handleShortcut } from '../ui/shortcuts/useShortcuts';
import { blendeSofort } from '../ui/blende';

// Die Schleife fordert jedes Bild über requestAnimationFrame an. Der Test
// sammelt die Rückrufe und führt sie von Hand aus, mit selbst gesetzter Zeit.
let rueckrufe: Array<(t: number) => void> = [];
let jetzt = 0;

beforeEach(() => {
  useStore.getState().replaceAll(structuredClone(DEFAULT_STATE));
  rueckrufe = [];
  jetzt = 1000;
  vi.stubGlobal('requestAnimationFrame', (cb: (t: number) => void) => {
    rueckrufe.push(cb);
    return rueckrufe.length;
  });
  vi.spyOn(performance, 'now').mockImplementation(() => jetzt);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** Führt das nächste angeforderte Bild aus, `ms` Millisekunden nach dem vorigen. */
function bild(ms: number): void {
  const cb = rueckrufe.shift();
  if (!cb) throw new Error('kein Bild angefordert');
  jetzt += ms;
  cb(jetzt);
}

describe('startLoop', () => {
  it('schreibt die Zeit im Bereich fort, ohne anzuhalten', () => {
    useStore.getState().setTime({ jd: 2461300.5, rateDaysPerSec: 10, paused: false });
    const stop = startLoop(() => {});
    bild(100);
    expect(useStore.getState().time.jd).toBeCloseTo(2461301.5, 9);
    expect(useStore.getState().time.paused).toBe(false);
    stop();
  });

  it('hält am oberen Rand des Zeitbereichs an und läuft weiter', () => {
    useStore.getState().setTime({ jd: JD_MAX - 1, rateDaysPerSec: 365, paused: false });
    const stop = startLoop(() => {});
    bild(100);
    expect(useStore.getState().time.jd).toBe(JD_MAX);
    expect(useStore.getState().time.paused).toBe(true);
    expect(rueckrufe).toHaveLength(1);
    stop();
  });

  it('hält am unteren Rand des Zeitbereichs an', () => {
    useStore.getState().setTime({ jd: JD_MIN + 1, rateDaysPerSec: -365, paused: false });
    const stop = startLoop(() => {});
    bild(100);
    expect(useStore.getState().time.jd).toBe(JD_MIN);
    expect(useStore.getState().time.paused).toBe(true);
    stop();
  });

  it('fordert nach einer Ausnahme in onFrame das nächste Bild an und meldet sie einmal', () => {
    const fehler = vi.spyOn(console, 'error').mockImplementation(() => {});
    let aufrufe = 0;
    const stop = startLoop(() => { aufrufe += 1; throw new Error('kaputt'); });
    bild(16);
    bild(16);
    expect(aufrufe).toBe(2);
    expect(rueckrufe).toHaveLength(1);
    expect(fehler).toHaveBeenCalledTimes(1);
    stop();
  });

  it('meldet denselben Fehler nach einer Erholung erneut', () => {
    const fehler = vi.spyOn(console, 'error').mockImplementation(() => {});
    let wirft = true;
    const stop = startLoop(() => { if (wirft) throw new Error('kaputt'); });
    bild(16); // wirft
    wirft = false;
    bild(16); // gelingt, löscht die letzte Meldung
    wirft = true;
    bild(16); // wirft erneut, dieselbe Meldung
    expect(fehler).toHaveBeenCalledTimes(2);
    stop();
  });
});

describe('zeitSchritt', () => {
  const basis = (jd: number, rate: number, stopJd: number | null | undefined) => {
    const s = structuredClone(DEFAULT_STATE);
    s.time = { ...s.time, jd, rateDaysPerSec: rate, paused: false };
    if (stopJd !== undefined) s.ui.ereignis = { kennung: 'sofi-2027-08-02', stopJd, ansicht: 'all', blick: null, tempoDavor: 1 };
    return s;
  };

  it('läuft ohne Haltepunkt normal', () => {
    const r = zeitSchritt(basis(2461300.5, 10, undefined), 0.1);
    expect(r.time.jd).toBeCloseTo(2461301.5, 9);
    expect(r.time.paused).toBe(false);
    expect(r.ereignis).toBeUndefined();
    expect(zeitSchritt(basis(2461300.5, 10, null), 0.1).ereignis).toBeUndefined();
  });

  it('läuft vor dem Haltepunkt normal', () => {
    const r = zeitSchritt(basis(2461300.5, 10, 2461305), 0.1);
    expect(r.time.jd).toBeCloseTo(2461301.5, 9);
    expect(r.time.paused).toBe(false);
    expect(r.ereignis).toBeUndefined();
  });

  it('hält vorwärts über den Haltepunkt genau dort an und löscht ihn', () => {
    const r = zeitSchritt(basis(2461300.5, 10, 2461301), 0.1);
    expect(r.time.jd).toBe(2461301);
    expect(r.time.paused).toBe(true);
    expect(r.ereignis).toEqual({ kennung: 'sofi-2027-08-02', stopJd: null, ansicht: 'all', blick: null, tempoDavor: 1 });
  });

  it('hält auch beim exakten Erreichen an', () => {
    const r = zeitSchritt(basis(2461300.5, 10, 2461301.5), 0.1);
    expect(r.time.jd).toBe(2461301.5);
    expect(r.time.paused).toBe(true);
  });

  it('hält rückwärts nicht an', () => {
    const r = zeitSchritt(basis(2461300.5, -10, 2461300), 0.1);
    expect(r.time.jd).toBeCloseTo(2461299.5, 9);
    expect(r.time.paused).toBe(false);
    expect(r.ereignis).toBeUndefined();
  });

  it('hält nicht, wenn die Zeit schon hinter dem Haltepunkt liegt', () => {
    const r = zeitSchritt(basis(2461310, 10, 2461301), 0.1);
    expect(r.time.paused).toBe(false);
    expect(r.ereignis).toBeUndefined();
  });

  it('klemmt am Rand des Zeitbereichs wie bisher', () => {
    const r = zeitSchritt(basis(JD_MAX - 1, 365, undefined), 0.1);
    expect(r.time.jd).toBe(JD_MAX);
    expect(r.time.paused).toBe(true);
  });
});

describe('zeitSchritt in der Bodenansicht', () => {
  const kennung = 'sofi-2026-08-12';
  const plan = bodenPlan(kennung)!;
  const stand = (jd: number, rate = 1, stopJd: number | null = plan.stopJd) => {
    const s = structuredClone(DEFAULT_STATE);
    s.time = { jd, rateDaysPerSec: rate, paused: false };
    s.ui.ereignis = { kennung, stopJd, ansicht: 'boden', blick: null, tempoDavor: 1 };
    return s;
  };

  it('folgt Bild für Bild der Zeitachse und hält nach ihrer Dauer am Ende', () => {
    for (const dt of [1 / 60, 0.1]) {
      const s = stand(plan.startJd);
      let sek = 0;
      while (!s.time.paused) {
        const r = zeitSchritt(s, dt);
        sek += dt;
        expect(r.time.jd).toBeGreaterThan(s.time.jd);
        if (r.time.paused) {
          expect(r.time.jd).toBe(plan.stopJd);
          expect(r.ereignis).toEqual({ kennung, stopJd: null, ansicht: 'boden', blick: null, tempoDavor: 1 });
        } else {
          expect(Math.abs(sekundeZu(plan, r.time.jd) - sek)).toBeLessThan(0.02);
        }
        s.time = r.time;
        if (sek > 100) throw new Error('hält nicht an');
      }
      expect(Math.abs(sek - plan.dauerSek)).toBeLessThan(0.15);
    }
  });

  it('nennt das Tempo der Stelle, ein großer Schritt endet am Haltepunkt', () => {
    const r = zeitSchritt(stand(jdZu(plan, 30)), 1);
    expect(r.time.rateDaysPerSec).toBeCloseTo(tempoZu(plan, 31), 9);
    const weit = zeitSchritt(stand(jdZu(plan, 30)), 1000);
    expect(weit.time).toMatchObject({ jd: plan.stopJd, paused: true });
    expect(weit.ereignis?.stopJd).toBeNull();
  });

  it('mit eigenem Tempo, auch rückwärts, gilt dieses', () => {
    const jd = plan.kontakte.max;
    for (const rate of [0.001, -0.001]) {
      const r = zeitSchritt(stand(jd, rate, null), 0.1);
      expect(r.time).toEqual({ jd: jd + rate * 0.1, rateDaysPerSec: rate, paused: false });
      expect(r.ereignis).toBeUndefined();
    }
  });
});

describe('Ablauf eines Ereignisses mit Pause', () => {
  beforeEach(() => { useStore.getState().replaceAll(structuredClone(DEFAULT_STATE)); });

  /** Lässt die Uhr wie die Schleife laufen, höchstens `sek` Sekunden; liefert, ob sie anhielt. */
  function laufe(sek: number): boolean {
    for (let i = 0; i < sek * 10; i++) {
      const s = useStore.getState();
      const r = zeitSchritt(s, 0.1);
      useStore.setState({ time: r.time, ...(r.ereignis === undefined ? {} : { ui: { ...s.ui, ereignis: r.ereignis } }) });
      if (r.time.paused) return true;
    }
    return false;
  }

  it('hält nach Leertaste und Weiterlaufen am Haltepunkt; die nächste Leertaste beginnt von vorn', () => {
    starteEreignis('sofi-2027-08-02');
    const halt = useStore.getState().ui.ereignis!.stopJd!;
    const start = useStore.getState().time.jd;
    expect(laufe(20)).toBe(false);
    handleShortcut(' ');
    expect(useStore.getState().time.paused).toBe(true);
    handleShortcut(' ');
    expect(laufe(60)).toBe(true);
    expect(useStore.getState().time.jd).toBe(halt);
    handleShortcut(' ');
    blendeSofort();
    expect(useStore.getState().time).toMatchObject({ jd: start, paused: false });
    expect(laufe(20)).toBe(false);
    expect(useStore.getState().time.jd).toBeLessThan(halt);
  });

  it('hält nicht an, wenn der Haltepunkt schon erreicht ist oder hinter der Uhr liegt', () => {
    for (const versatz of [0, 0.01]) {
      starteEreignis('sofi-2027-08-02');
      const s = useStore.getState();
      useStore.setState({ time: { ...s.time, jd: s.ui.ereignis!.stopJd! + versatz, paused: true } });
      handleShortcut(' ');
      expect(laufe(5)).toBe(false);
    }
  });
});
