// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { handleShortcut, useShortcuts, vollbildUmschalten } from './useShortcuts';
import { useInfoWahl } from '../info/infoWahl';
import { useStore, DEFAULT_STATE } from '../../store';
import { cinemaAktiv, noteUserInput, startCinema, stopCinema } from '../cinemaControl';
import { useWerkzeug } from '../werkzeug';
import { useMusikStand } from '../musikStand';
import { useInfoKarte } from '../infokarte/zustand';
import { useSteuerKarte } from '../steuerkarte/zustand';
import { himmelsansicht } from '../../store/himmelsansicht';
import { blendeSofort } from '../blende';
import { starteEreignis } from '../ereignisse/ablauf';

describe('handleShortcut', () => {
  // stopCinema zuerst: löscht den gemerkten Zustand von vor dem Kinostart.
  beforeEach(() => {
    stopCinema();
    useStore.getState().replaceAll(structuredClone(DEFAULT_STATE));
    useMusikStand.setState({ verfuegbar: false, aktuell: null });
  });

  it('beendet mit Escape das Kino und stellt die Kamera von vorher wieder her', () => {
    useStore.getState().setCamera({ targetId: 'mars', distance: 7e4 });
    const kamera = useStore.getState().camera;
    handleShortcut('c');
    expect(useStore.getState().camera.mode).toBe('cinema');
    expect(handleShortcut('Escape')).toBe(true);
    expect(useStore.getState().cinema.running).toBe(false);
    expect(useStore.getState().camera).toEqual(kamera);
  });

  it('beendet mit Escape auch ein durch Eingabe angehaltenes Kino', () => {
    const kamera = useStore.getState().camera;
    handleShortcut('c');
    noteUserInput();
    expect(useStore.getState().cinema.running).toBe(false);
    expect(handleShortcut('Escape')).toBe(true);
    expect(useStore.getState().camera).toEqual(kamera);
  });

  it('Escape ohne Kino bleibt unbelegt', () => {
    expect(handleShortcut('Escape')).toBe(false);
  });

  it('das Verlassen des Vollbilds beendet ein laufendes Kino', () => {
    const kamera = useStore.getState().camera;
    const hook = renderHook(() => { useShortcuts(); });
    handleShortcut('c');
    // jsdom hat kein Vollbild: fullscreenElement ist null, wie nach ESC im Browser.
    document.dispatchEvent(new Event('fullscreenchange'));
    expect(useStore.getState().cinema.running).toBe(false);
    expect(useStore.getState().camera).toEqual(kamera);
    hook.unmount();
  });

  it('blendet die Oberfläche aus und wieder ein', () => {
    handleShortcut('h');
    expect(useStore.getState().ui.hidden).toBe(true);
    handleShortcut('h');
    expect(useStore.getState().ui.hidden).toBe(false);
  });

  it('hält die Zeit mit der Leertaste an', () => {
    handleShortcut(' ');
    expect(useStore.getState().time.paused).toBe(true);
  });

  it('ändert die Zeitraffung multiplikativ und umkehrbar', () => {
    const vorher = useStore.getState().time.rateDaysPerSec;
    handleShortcut('ArrowRight');
    const schneller = useStore.getState().time.rateDaysPerSec;
    expect(schneller).toBeGreaterThan(vorher);
    handleShortcut('ArrowLeft');
    expect(useStore.getState().time.rateDaysPerSec).toBeCloseTo(vorher, 12);
  });

  it('stellt im Kino mit den Pfeilen den Zeitablauf des Films, hin und zurück genau auf die Voreinstellung', () => {
    startCinema();
    for (let i = 0; i < 3; i++) handleShortcut('ArrowRight');
    expect(useStore.getState().cinema.tempo).toBeCloseTo(2 ** 1.5, 12);
    for (let i = 0; i < 3; i++) handleShortcut('ArrowLeft');
    expect(useStore.getState().cinema.tempo).toBe(1);
    stopCinema();
  });

  it('kehrt die Laufrichtung um', () => {
    const vorher = useStore.getState().time.rateDaysPerSec;
    handleShortcut('r');
    expect(useStore.getState().time.rateDaysPerSec).toBe(-vorher);
  });

  it('setzt die Kamera auf die Standardwerte zurück', () => {
    useStore.getState().setCamera({ distance: 42, azimuth: 3 });
    useInfoWahl.setState({ gewaehlt: true });
    handleShortcut('Home');
    expect(useStore.getState().camera).toEqual(DEFAULT_STATE.camera);
    expect(useInfoWahl.getState().gewaehlt).toBe(false);
  });

  it.each([
    ['einem Schalter', '<button role="switch"><span id="z"></span></button>', false],
    ['einem Aufklapper', '<details><summary id="z">Mehr</summary></details>', false],
    ['einem gewöhnlichen Knopf', '<button id="z"></button>', true],
  ])('die Leertaste auf %s hält die Zeit an: %s', (_, html, haelt) => {
    const hook = renderHook(() => { useShortcuts(); });
    document.body.innerHTML = html;
    const e = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true });
    document.querySelector('#z')!.dispatchEvent(e);
    expect(useStore.getState().time.paused).toBe(haelt);
    expect(e.defaultPrevented).toBe(haelt);
    document.body.innerHTML = '';
    hook.unmount();
  });

  it('öffnet mit ? die Steuerungskarte', () => {
    expect(handleShortcut('?')).toBe(true);
    expect(useSteuerKarte.getState().offen).toBe(true);
    useSteuerKarte.setState({ offen: false });
  });

  it('kippt mit K das Werkzeug Ereignisse und lässt die übrigen Tasten frei', () => {
    expect(handleShortcut('k')).toBe(true);
    expect(useWerkzeug.getState().offen).toBe('ereignisse');
    expect(handleShortcut(' ')).toBe(true);
    expect(handleShortcut('k')).toBe(true);
    expect(useWerkzeug.getState().offen).toBeNull();
  });

  it('„/“ wirkt nur bei sichtbarer Oberfläche und ohne offene Karte', () => {
    useWerkzeug.getState().schliessen();
    useStore.getState().setUi({ hidden: true });
    expect(handleShortcut('/')).toBe(false);
    useStore.getState().setUi({ hidden: false });
    useSteuerKarte.setState({ offen: true });
    expect(handleShortcut('/')).toBe(false);
    useSteuerKarte.setState({ offen: false });
    expect(useWerkzeug.getState().offen).toBeNull();
    expect(handleShortcut('/')).toBe(true);
    expect(useWerkzeug.getState()).toMatchObject({ offen: 'koerper', fokusWunsch: 'suche' });
    useWerkzeug.getState().schliessen();
  });

  it('blendet mit K eine ausgeblendete Oberfläche ein, statt unsichtbar zu öffnen', () => {
    useStore.getState().setUi({ hidden: true });
    useWerkzeug.getState().oeffnen('ereignisse');
    handleShortcut('k');
    expect(useStore.getState().ui.hidden).toBe(false);
    expect(useWerkzeug.getState().offen).toBe('ereignisse');
    useWerkzeug.getState().schliessen();
  });

  it('Escape übergeht ein Werkzeug hinter der ausgeblendeten Oberfläche', () => {
    useStore.getState().setUi({ hidden: true });
    useWerkzeug.getState().oeffnen('kamera');
    expect(handleShortcut('Escape')).toBe(false);
    expect(useWerkzeug.getState().offen).toBe('kamera');
    useWerkzeug.getState().schliessen();
  });

  it('startet und beendet den Kino-Modus mit C', () => {
    handleShortcut('c');
    expect(useStore.getState().cinema.running).toBe(true);
    handleShortcut('c');
    expect(useStore.getState().cinema.running).toBe(false);
  });

  it('beendet mit C auch ein durch Eingabe angehaltenes Kino', () => {
    const kamera = useStore.getState().camera;
    handleShortcut('c');
    noteUserInput();
    expect(useStore.getState().cinema.running).toBe(false);
    expect(useStore.getState().camera.mode).toBe('cinema');
    handleShortcut('c');
    expect(useStore.getState().cinema.running).toBe(false);
    expect(useStore.getState().camera).toEqual(kamera);
  });

  it('springt mit N zur nächsten Szene', () => {
    handleShortcut('c');
    handleShortcut('n');
    expect(useStore.getState().cinema.nummer).toBe(1);
  });

  it('lässt unbelegte Tasten unangetastet', () => {
    expect(handleShortcut('x')).toBe(false);
  });

  // Die Namen aus Object.prototype stehen in keiner Belegung und dürfen auch dort nicht gefunden werden.
  it.each(['constructor', 'toString', '__proto__', 'q'])('%s ist unbelegt und lässt den Store, wie er ist', (taste) => {
    const vorher = useStore.getState();
    expect(handleShortcut(taste)).toBe(false);
    expect(useStore.getState()).toBe(vorher);
  });

  it('findet auch in der Bodenansicht keine Namen aus Object.prototype unter den Pfeilen', () => {
    useStore.getState().setUi({ ereignis: { kennung: 'x', stopJd: null, ansicht: 'boden', blick: null, tempoDavor: null } });
    expect(handleShortcut('constructor')).toBe(false);
  });

  it('schaltet die Sprache mit L um', () => {
    handleShortcut('l');
    expect(useStore.getState().ui.language).toBe('en');
    handleShortcut('l');
    expect(useStore.getState().ui.language).toBe('de');
  });

  it('schaltet das Infopanel mit I um', () => {
    expect(handleShortcut('i')).toBe(true);
    expect(useStore.getState().ui.panels.info).toBe(true);
    handleShortcut('i');
    expect(useStore.getState().ui.panels.info).toBe(false);
  });

  it('I bei ausgeblendeter Oberfläche verlangt keinen Fokus', () => {
    useInfoWahl.setState({ fokusWunsch: null });
    useStore.getState().setUi({ hidden: true });
    handleShortcut('i');
    expect(useStore.getState().ui.panels.info).toBe(true);
    expect(useInfoWahl.getState().fokusWunsch).toBeNull();
  });

  it('kippt im Kompaktmodus den Infobogen statt ui.panels.info', () => {
    useWerkzeug.getState().oeffnen('kamera');
    const matchMedia = vi.fn((abfrage: string) => ({ abfrage, matches: true }));
    vi.stubGlobal('matchMedia', matchMedia);
    try {
      expect(handleShortcut('i')).toBe(true);
      expect(useWerkzeug.getState()).toMatchObject({ offen: null, infoBogen: true });
      expect(useStore.getState().ui.panels.info).toBeUndefined();
      expect(handleShortcut('i')).toBe(true);
      expect(useWerkzeug.getState().infoBogen).toBe(false);
    } finally {
      vi.unstubAllGlobals();
      useWerkzeug.getState().schliessen();
    }
  });

  it('Escape schließt im Kompaktmodus den Infobogen vor Kino und Ereignis', () => {
    vi.stubGlobal('matchMedia', vi.fn((abfrage: string) => ({ abfrage, matches: true })));
    try {
      handleShortcut('c');
      useWerkzeug.getState().kippenInfo();
      expect(handleShortcut('Escape')).toBe(true);
      expect(useWerkzeug.getState().infoBogen).toBe(false);
      expect(cinemaAktiv()).toBe(true);
      expect(handleShortcut('Escape')).toBe(true);
      expect(cinemaAktiv()).toBe(false);
    } finally {
      vi.unstubAllGlobals();
      useWerkzeug.getState().schliessen();
    }
  });

  it('lässt die Taste M ohne Musik frei', () => {
    expect(handleShortcut('m')).toBe(false);
    expect(useStore.getState().ton.stumm).toBe(false);
  });

  it('schaltet mit M die Musik stumm und wieder an', () => {
    useMusikStand.setState({ verfuegbar: true });
    expect(handleShortcut('m')).toBe(true);
    expect(useStore.getState().ton.stumm).toBe(true);
    handleShortcut('m');
    expect(useStore.getState().ton.stumm).toBe(false);
  });
});

describe('handleShortcut bei offener Info-Karte', () => {
  it('lässt jede Taste durch, das Kino läuft bei Escape weiter', () => {
    startCinema();
    useInfoKarte.setState({ offen: true, reiter: 'app' });
    const paused = useStore.getState().time.paused;
    expect(handleShortcut(' ')).toBe(false);
    expect(handleShortcut('Escape')).toBe(false);
    expect(useStore.getState().time.paused).toBe(paused);
    expect(cinemaAktiv()).toBe(true);
    useInfoKarte.setState({ offen: false });
    stopCinema();
  });
});

describe('vollbildUmschalten', () => {
  // Ohne Abfangen bliebe die Ablehnung unbehandelt (iframe ohne allow="fullscreen").
  it('fängt eine verweigerte Vollbild-Anfrage ab', async () => {
    Object.defineProperty(document, 'fullscreenElement', { configurable: true, value: null });
    document.documentElement.requestFullscreen = vi.fn(() => Promise.reject(new TypeError('nicht erlaubt')));
    await expect(vollbildUmschalten()).resolves.toBeUndefined();
  });

  it('fängt ein fehlschlagendes Verlassen des Vollbilds ab', async () => {
    Object.defineProperty(document, 'fullscreenElement', { configurable: true, value: document.body });
    document.exitFullscreen = vi.fn(() => Promise.reject(new TypeError('kein Vollbild')));
    await expect(vollbildUmschalten()).resolves.toBeUndefined();
    Object.defineProperty(document, 'fullscreenElement', { configurable: true, value: null });
  });
});

describe('handleShortcut — Ereignisansicht', () => {
  beforeEach(() => {
    stopCinema();
    useStore.getState().replaceAll(structuredClone(DEFAULT_STATE));
  });

  it('beendet die Ereignisansicht mit Escape, danach bleibt Escape frei', () => {
    starteEreignis('sofi-2027-08-02');
    expect(handleShortcut('Escape')).toBe(true);
    blendeSofort();
    expect(useStore.getState().ui.ereignis).toBeNull();
    expect(useStore.getState().ui.zentrallinie).toBe(false);
    expect(handleShortcut('Escape')).toBe(false);
  });

  it.each([['Home', 'attached'], ['g', 'geozentrisch']])('%s verlässt sie über eine Blende', (taste, modus) => {
    starteEreignis('sofi-2027-08-02');
    const { camera } = useStore.getState();
    expect(handleShortcut(taste)).toBe(true);
    expect(useStore.getState().camera).toBe(camera);
    expect(useStore.getState().ui.ereignis).not.toBeNull();
    blendeSofort();
    expect(useStore.getState().ui.ereignis).toBeNull();
    expect(useStore.getState().camera.mode).toBe(modus === 'attached' ? DEFAULT_STATE.camera.mode : modus);
  });

  it('Escape beendet zuerst den Film, dann das Ereignis, dann den Himmelsmodus', () => {
    starteEreignis('sofi-2027-08-02');
    useStore.getState().setCinema({ running: true });
    expect(handleShortcut('Escape')).toBe(true);
    expect(useStore.getState().cinema.running).toBe(false);
    expect(useStore.getState().ui.ereignis).not.toBeNull();
    expect(handleShortcut('Escape')).toBe(true);
    blendeSofort();
    expect(useStore.getState().ui.ereignis).toBeNull();
  });

  it('Escape beendet das Ereignis vor der Himmelsansicht', () => {
    starteEreignis('sofi-2027-08-02');
    useStore.setState((s) => ({ camera: { ...s.camera, mode: 'geozentrisch' } }));
    expect(handleShortcut('Escape')).toBe(true);
    blendeSofort();
    expect(useStore.getState().ui.ereignis).toBeNull();
    expect(useStore.getState().camera.mode).toBe('geozentrisch');
  });
});

describe('handleShortcut — Himmelsmodus', () => {
  beforeEach(() => {
    stopCinema();
    useStore.getState().replaceAll(structuredClone(DEFAULT_STATE));
  });

  it('schaltet mit g ein und aus', () => {
    expect(handleShortcut('g')).toBe(true);
    expect(useStore.getState().camera.mode).toBe('geozentrisch');
    handleShortcut('g');
    expect(useStore.getState().camera.mode).not.toBe('geozentrisch');
  });

  it('verlässt ihn mit Escape und lässt Escape sonst frei', () => {
    handleShortcut('g');
    expect(handleShortcut('Escape')).toBe(true);
    expect(useStore.getState().camera.mode).not.toBe('geozentrisch');
    expect(handleShortcut('Escape')).toBe(false);
  });

  it('verlässt ihn mit Pos1 und kehrt nach einem Kino in ihn zurück', () => {
    handleShortcut('g');
    handleShortcut('Home');
    expect(himmelsansicht(useStore.getState())).toBe(false);
    handleShortcut('g');
    handleShortcut('c');
    expect(useStore.getState().camera.mode).toBe('cinema');
    handleShortcut('c');
    expect(useStore.getState().camera.mode).toBe('geozentrisch');
  });
});
