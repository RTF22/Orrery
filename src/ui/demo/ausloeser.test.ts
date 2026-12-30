// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ausloeserAnhaengen, demoBeiRuheErlaubt, RUHE_LESEN_SEK, RUHE_SEK, wecktTaste } from './ausloeser';
import { PerspectiveCamera } from 'three';
import { createCameraController } from '../../render/camera/controller';
import { BLENDE_ZU_MS, BLENDE_ZUGABE_MS, blenden, blendeSofort, useBlende } from '../blende';
import { demoStarten, demoTakt, demoZuruecksetzen, useDemo } from './ablauf';
import { useDemoHinweis } from './hinweis';
import { DEFAULT_STATE, useStore } from '../../store';
import { startCinema, stopCinema } from '../cinemaControl';
import { eingabeMelden, ruheMs } from '../idle';
import { INFO_PANEL } from '../info/konstanten';
import { useInfoWahl } from '../info/infoWahl';
import { useInfoKarte } from '../infokarte/zustand';
import { useSteuerKarte } from '../steuerkarte/zustand';
import { useWerkzeug } from '../werkzeug';

const TYPEN = [
  'pointerdown', 'pointermove', 'pointerup', 'mousedown', 'mousemove', 'mouseup', 'click', 'dblclick', 'contextmenu',
  'touchstart', 'touchend', 'wheel', 'keydown', 'keyup',
];
/** Was hinter den Abfanghörern noch ankommt, in der Einfangphase wie die Flugtasten, das Rad wie bei der Canvas danach. */
let gesehen: string[] = [];
const horche = (e: Event): void => { gesehen.push(e.type); };
let loesen: () => void;

const zeiger = (typ: string, p: Partial<PointerEventInit> = {}): Event => {
  const e = new MouseEvent(typ, { bubbles: true, cancelable: true, clientX: p.clientX ?? 100, clientY: p.clientY ?? 100 });
  Object.assign(e, { pointerId: p.pointerId ?? 1 });
  document.body.dispatchEvent(e);
  return e;
};
const maus = (typ: string): Event => {
  const e = new MouseEvent(typ, { bubbles: true, cancelable: true });
  document.body.dispatchEvent(e);
  return e;
};
const taste = (typ: string, key: string, init: KeyboardEventInit = {}): KeyboardEvent => {
  const e = new KeyboardEvent(typ, { key, code: `T-${key}`, bubbles: true, cancelable: true, ...init });
  document.body.dispatchEvent(e);
  return e;
};
const rad = (): WheelEvent => {
  const e = new WheelEvent('wheel', { deltaY: 100, bubbles: true, cancelable: true });
  document.body.dispatchEvent(e);
  return e;
};
const laeuft = (): boolean => useDemo.getState().laeuft;
const klick = (): void => {
  zeiger('pointerdown'); maus('mousedown'); zeiger('pointerup'); maus('mouseup'); maus('click');
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date', 'performance'] });
  stopCinema();
  demoZuruecksetzen();
  useStore.getState().replaceAll(structuredClone(DEFAULT_STATE));
  useInfoWahl.setState({ gewaehlt: false });
  useInfoKarte.setState({ offen: false });
  useSteuerKarte.setState({ offen: false });
  useWerkzeug.getState().schliessen();
  eingabeMelden();
  loesen = ausloeserAnhaengen(window);
  gesehen = [];
  for (const t of TYPEN) window.addEventListener(t, horche, { capture: t !== 'wheel' });
});
afterEach(() => {
  loesen();
  for (const t of TYPEN) window.removeEventListener(t, horche, { capture: t !== 'wheel' });
  document.body.innerHTML = '';
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('die erste Eingabe weckt und bewirkt sonst nichts', () => {
  beforeEach(() => { demoStarten({ merken: true }); });

  it('Klick mit allen Folgen', () => {
    klick();
    expect(laeuft()).toBe(false);
    expect(gesehen).toEqual([]);
  });

  it('Doppelklick', () => {
    klick();
    vi.advanceTimersByTime(150);
    klick();
    maus('dblclick');
    expect(gesehen).toEqual([]);
    expect(laeuft()).toBe(false);
  });

  it('Tippen mit nachgestellten Mausereignissen', () => {
    zeiger('pointerdown', { pointerId: 7 }); maus('touchstart');
    zeiger('pointerup', { pointerId: 7 }); maus('touchend');
    vi.advanceTimersByTime(300);
    for (const t of ['mousemove', 'mousedown', 'mouseup', 'click']) maus(t);
    expect(laeuft()).toBe(false);
    expect(gesehen).toEqual([]);
  });

  it('zwei Finger und Ziehen, bis alle oben sind', () => {
    zeiger('pointerdown', { pointerId: 7 });
    zeiger('pointerdown', { pointerId: 8, clientX: 300 });
    zeiger('pointermove', { pointerId: 7, clientX: 130 });
    zeiger('pointerup', { pointerId: 7 });
    zeiger('pointermove', { pointerId: 8, clientX: 330 });
    zeiger('pointerup', { pointerId: 8 });
    expect(gesehen).toEqual([]);
  });

  it('Mausrad samt Nachlauf, danach wirkt es wieder', () => {
    expect(rad().defaultPrevented).toBe(true);
    expect(laeuft()).toBe(false);
    for (let i = 0; i < 5; i++) { vi.advanceTimersByTime(50); rad(); }
    expect(gesehen).toEqual([]);
    vi.advanceTimersByTime(300);
    rad();
    expect(gesehen).toEqual(['wheel']);
  });

  it.each(['c', 'k', '/', 'f', ' ', 'h', 'w', 'Tab', 'Escape', 'Enter', 'ArrowLeft'])('Taste „%s“ samt Wiederholung und Loslassen', (key) => {
    expect(taste('keydown', key).defaultPrevented).toBe(true);
    expect(laeuft()).toBe(false);
    taste('keydown', key, { repeat: true });
    taste('keyup', key);
    expect(gesehen).toEqual([]);
    taste('keydown', key);
    expect(gesehen).toEqual(['keydown']);
  });

  it('Browserkürzel, Umschalt-, Funktions- und Medientasten wecken nicht und bleiben erhalten', () => {
    for (const [key, init] of [
      ['r', { ctrlKey: true }], ['ArrowLeft', { altKey: true }], ['c', { metaKey: true }],
      ['Shift', { shiftKey: true }], ['Control', { ctrlKey: true }], ['Alt', { altKey: true }], ['Meta', { metaKey: true }],
      ['F5', {}], ['F12', {}], ['AudioVolumeUp', {}],
    ] as const) {
      expect(wecktTaste({ key, ctrlKey: false, altKey: false, metaKey: false, ...init }), key).toBe(false);
      expect(taste('keydown', key, init).defaultPrevented, key).toBe(false);
    }
    expect(laeuft()).toBe(true);
    expect(gesehen).toHaveLength(10);
  });

  it('die gehaltene Starttaste weckt nicht', () => {
    taste('keydown', 'Enter', { repeat: true });
    expect(laeuft()).toBe(true);
  });

  it('Klick eines Hilfsmittels ohne Zeiger', () => {
    maus('click');
    expect(laeuft()).toBe(false);
    expect(gesehen).toEqual([]);
  });

  it('Mausbewegung zeigt nur den Hinweis', () => {
    demoTakt(0);
    vi.advanceTimersByTime(6000);
    expect(useDemoHinweis.getState().an).toBe(false);
    zeiger('pointermove');
    zeiger('pointermove');
    expect(useDemoHinweis.getState().an).toBe(false);
    zeiger('pointermove', { clientX: 110 });
    expect(useDemoHinweis.getState()).toMatchObject({ art: 'demo', an: true, ansage: null });
    expect(laeuft()).toBe(true);
    expect(gesehen).toEqual([]);
    vi.advanceTimersByTime(2500);
    expect(useDemoHinweis.getState().an).toBe(false);
  });
});

describe('im Abblenden', () => {
  beforeEach(() => {
    // Nach einem gezeigten Bild beginnt die Demo ohne Vorhang.
    const s = useStore.getState();
    createCameraController(new PerspectiveCamera(50, 1.5, 0.001, 1e12)).update(s, s.time.jd, 0.016, s.scale);
    demoStarten({ merken: true });
  });
  // Ein neuer Controller vergisst die gezeigte Lage.
  afterEach(() => { blendeSofort(); createCameraController(new PerspectiveCamera()); });

  it.each([
    ['Druck', () => { klick(); }],
    ['Taste', () => { taste('keydown', 'c'); taste('keyup', 'c'); }],
    ['Mausrad', () => { rad(); }],
    ['Klick eines Hilfsmittels', () => { maus('click'); }],
  ])('%s: Die erste weckt, die zweite bewirkt nichts, danach wirkt sie', (_, tu) => {
    tu();
    expect(useBlende.getState().phase).toBe('zu');
    expect(laeuft()).toBe(true);
    vi.advanceTimersByTime(200);
    tu();
    expect(gesehen).toEqual([]);
    vi.advanceTimersByTime(BLENDE_ZU_MS + BLENDE_ZUGABE_MS - 200);
    expect(useBlende.getState().phase).toBe('dunkel');
    expect(laeuft()).toBe(false);
    vi.advanceTimersByTime(700);
    tu();
    expect(gesehen).not.toEqual([]);
  });

  it('Doppelklick weckt nur', () => {
    klick();
    vi.advanceTimersByTime(150);
    klick();
    maus('dblclick');
    vi.advanceTimersByTime(5000);
    expect(gesehen).toEqual([]);
    expect(laeuft()).toBe(false);
    expect(useBlende.getState().phase).toBe('aus');
  });
});

it('eine gehaltene Taste, die eine Blende auslöst, wiederholt sich bis zum Loslassen nicht', () => {
  const wechsel = vi.fn();
  const ausloesen = (e: Event): void => { if ((e as KeyboardEvent).key === 'Enter') blenden(wechsel); };
  document.body.addEventListener('keydown', ausloesen);
  taste('keydown', 'Enter');
  // Die erste Wiederholung kommt je nach Einstellung erst im Dunkeln.
  blendeSofort();
  for (let i = 0; i < 5; i++) expect(taste('keydown', 'Enter', { repeat: true }).defaultPrevented).toBe(true);
  expect(useBlende.getState().phase).toBe('aus');
  taste('keyup', 'Enter');
  expect(gesehen).toEqual(['keydown', 'keyup']);
  taste('keydown', 'Enter');
  blendeSofort();
  expect(wechsel).toHaveBeenCalledTimes(2);
  document.body.removeEventListener('keydown', ausloesen);
});

it('auch ohne Demo bewirken Eingaben nichts, solange eine Blende abdunkelt', () => {
  const wechsel = vi.fn();
  blenden(wechsel);
  klick();
  taste('keydown', 'c');
  taste('keyup', 'c');
  rad();
  maus('click');
  expect(gesehen).toEqual([]);
  blendeSofort();
  expect(wechsel).toHaveBeenCalledTimes(1);
  taste('keydown', 'c');
  expect(gesehen).toEqual(['keydown']);
});

it('ohne Demo bleibt jede Eingabe unberührt', () => {
  klick();
  rad();
  expect(taste('keydown', 'c').defaultPrevented).toBe(false);
  taste('keyup', 'c');
  expect(gesehen).toEqual(['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click', 'wheel', 'keydown', 'keyup']);
});

it('ein Doppelklick auf „Demo ansehen“ startet sie nur', () => {
  demoStarten({ merken: true, vonHand: true });
  vi.advanceTimersByTime(150);
  klick();
  maus('dblclick');
  expect(laeuft()).toBe(true);
  expect(gesehen).toEqual([]);
  vi.advanceTimersByTime(1000);
  klick();
  expect(laeuft()).toBe(false);
});

it.each([[false, false], [true, true]])('Bewegungsarmut zur Laufzeit (von Hand gestartet: %s): läuft weiter: %s', (vonHand, weiter) => {
  loesen();
  let an = false;
  const hoerer = new Set<() => void>();
  vi.stubGlobal('matchMedia', (media: string) => ({
    get matches() { return an && media.includes('reduced-motion'); }, media,
    addEventListener: (_: string, f: () => void) => { hoerer.add(f); }, removeEventListener: (_: string, f: () => void) => { hoerer.delete(f); },
  }));
  loesen = ausloeserAnhaengen(window);
  demoStarten({ merken: true, vonHand });
  an = true;
  for (const f of hoerer) f();
  expect(useDemo.getState()).toMatchObject({ laeuft: weiter });
  expect(useBlende.getState().phase).toBe('aus');
});

describe('nach dem Lösen', () => {
  it.each<[string, () => void]>([
    ['während der laufenden Demo', () => {}],
    ['nach einer beendeten Demo', () => {
      taste('keydown', 'c');
      taste('keyup', 'c');
      vi.advanceTimersByTime(2000);
      demoStarten({ merken: true });
    }],
  ])('%s zählt weder Taste, Rad noch Zeiger', (_, vorlauf) => {
    demoStarten({ merken: true });
    vorlauf();
    expect(laeuft()).toBe(true);
    loesen();
    gesehen = [];
    vi.advanceTimersByTime(5000);
    expect(taste('keydown', 'c').defaultPrevented).toBe(false);
    taste('keyup', 'c');
    expect(rad().defaultPrevented).toBe(false);
    klick();
    zeiger('pointermove', { clientX: 200 });
    zeiger('pointercancel');
    for (const t of ['dblclick', 'auxclick', 'contextmenu', 'touchstart', 'touchmove', 'touchend', 'touchcancel']) {
      expect(maus(t).defaultPrevented).toBe(false);
    }
    taste('keypress', 'c');
    document.body.dispatchEvent(new Event('scroll'));
    window.dispatchEvent(new Event('scroll'));
    document.dispatchEvent(new Event('visibilitychange'));
    expect(ruheMs()).toBeGreaterThanOrEqual(5000);
    expect(laeuft()).toBe(true);
    expect(useBlende.getState().phase).toBe('aus');
    expect(gesehen).toEqual([
      'keydown', 'keyup', 'wheel', 'pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click', 'pointermove',
      'dblclick', 'contextmenu', 'touchstart', 'touchend',
    ]);
  });
});

describe('Ruhe', () => {
  it('startet die Demo nach 120 s, jede Eingabe beginnt die Frist neu', () => {
    vi.advanceTimersByTime((RUHE_SEK - 5) * 1000);
    zeiger('pointermove');
    vi.advanceTimersByTime((RUHE_SEK - 1) * 1000);
    expect(laeuft()).toBe(false);
    vi.advanceTimersByTime(2000);
    expect(laeuft()).toBe(true);
  });

  it('wartet mit offenem Infotext 300 s', () => {
    useInfoWahl.setState({ gewaehlt: true });
    useStore.getState().setUi({ panels: { ...useStore.getState().ui.panels, [INFO_PANEL]: true } });
    vi.advanceTimersByTime((RUHE_LESEN_SEK - 1) * 1000);
    expect(laeuft()).toBe(false);
    vi.advanceTimersByTime(2000);
    expect(laeuft()).toBe(true);
  });

  it.each<[string, () => void, () => void]>([
    ['langen Kino, dessen Vollbild endet', () => { startCinema(); }, () => {
      stopCinema();
      document.dispatchEvent(new Event('fullscreenchange'));
    }],
    ['lange offenen Karte', () => { useInfoKarte.setState({ offen: true }); }, () => { useInfoKarte.setState({ offen: false }); }],
    ['Ereignis', () => { s().setUi({ ereignis: { kennung: 'x', stopJd: null } as never }); }, () => { s().setUi({ ereignis: null }); }],
  ])('beginnt nach einem %s von vorn', (_, sperren, freigeben) => {
    sperren();
    vi.advanceTimersByTime(600_000);
    freigeben();
    vi.advanceTimersByTime((RUHE_SEK - 2) * 1000);
    expect(laeuft()).toBe(false);
    vi.advanceTimersByTime(3000);
    expect(laeuft()).toBe(true);
  });

  it('beginnt nach der Rückkehr zum Tab von vorn', () => {
    vi.advanceTimersByTime((RUHE_SEK - 1) * 1000);
    document.dispatchEvent(new Event('visibilitychange'));
    vi.advanceTimersByTime(5000);
    expect(laeuft()).toBe(false);
  });

  const s = (): ReturnType<typeof useStore.getState> => useStore.getState();
  it.each<[string, () => void]>([
    ['abgeschaltet', () => { s().setUi({ demoBeiRuhe: false }); }],
    ['Oberfläche ausgeblendet', () => { s().setUi({ hidden: true }); }],
    ['eingebettet', () => { s().setUi({ eingebettet: true }); }],
    ['Kino', () => { s().setCinema({ running: true }); }],
    ['angehaltenes Kino', () => { s().setCamera({ mode: 'cinema' }); }],
    ['Ereignis', () => { s().setUi({ ereignis: { id: 'x', stopJd: null } as never }); }],
    ['Himmelsansicht', () => { s().setCamera({ mode: 'geozentrisch' }); }],
    ['Flug', () => { s().setCamera({ mode: 'fly' }); }],
    ['Info-Karte', () => { useInfoKarte.setState({ offen: true }); }],
    ['Steuerungskarte', () => { useSteuerKarte.setState({ offen: true }); }],
    ['Teilen-Menü', () => { useWerkzeug.setState({ offen: 'teilen' }); }],
    ['Datumswahl', () => { document.body.innerHTML = '<div class="datumswahl"></div>'; }],
    ['Textfeld', () => { document.body.innerHTML = '<input type="text">'; document.querySelector('input')!.focus(); }],
    ['weniger Bewegung', () => { vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduced-motion'), media: q })); }],
    ['verborgene Seite', () => { vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden'); }],
  ])('läuft nicht an: %s', (_, stelle) => {
    expect(demoBeiRuheErlaubt()).toBe(true);
    stelle();
    expect(demoBeiRuheErlaubt()).toBe(false);
    vi.restoreAllMocks();
  });

  it('ein Regler mit Fokus hindert nicht', () => {
    document.body.innerHTML = '<input type="range">';
    document.querySelector('input')!.focus();
    expect(demoBeiRuheErlaubt()).toBe(true);
  });
});

it('hält das Aufwachen auch nach mehreren Bildern zusammen', () => {
  demoStarten({ merken: true });
  demoTakt(1 / 60);
  zeiger('pointerdown');
  demoTakt(1 / 60);
  zeiger('pointerup');
  maus('click');
  expect(gesehen).toEqual([]);
});
