// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, act, within } from '@testing-library/react';
import { Profiler } from 'react';
import { Zeitleiste } from './Zeitleiste';
import { useWerkzeug } from './werkzeug';
import { useIdleHide } from './idle';
import { startCinema, stopCinema } from './cinemaControl';
import { blendeSofort } from './blende';
import { starteEreignis } from './ereignisse/ablauf';
import { SCHMAL_ABFRAGE } from './info/konstanten';
import { useStore, DEFAULT_STATE } from '../store';
import { SCENES } from '../data/scenes';
import { sceneIndexFor } from '../sim/director';
import { dateToJd } from '../sim/time';
import { setSprache, t } from './i18n';

const zeit = () => useStore.getState().time;
const knopf = (name: string | RegExp) => screen.getByRole('button', { name });
const datum = () => knopf(/^Datum:/);
const wahl = () => screen.queryByRole('dialog', { name: 'Datum wählen' });
const feld = () => screen.getByLabelText('Datum') as HTMLInputElement;

function kompakt(): void {
  vi.stubGlobal('matchMedia', (abfrage: string) => ({
    matches: abfrage === SCHMAL_ABFRAGE, media: abfrage,
    addEventListener: () => {}, removeEventListener: () => {},
  }));
}

beforeEach(() => {
  setSprache('de');
  useStore.getState().replaceAll(structuredClone(DEFAULT_STATE));
  // Ohne Infotext reicht die Fensterbreite von 1024 px für die volle Leiste.
  useStore.getState().setUi({ panels: { ...DEFAULT_STATE.ui.panels, info: false } });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  stopCinema();
  useWerkzeug.getState().schliessen();
});

describe('Zeitleiste: Lauf der Zeit', () => {
  it('hält an und lässt weiterlaufen', () => {
    render(<Zeitleiste />);
    fireEvent.click(knopf('Pause'));
    expect(zeit().paused).toBe(true);
    fireEvent.click(knopf('Fortsetzen'));
    expect(zeit().paused).toBe(false);
  });

  it('setzt mit Rückwärts und Vorwärts das Vorzeichen und lässt die Zeit laufen', () => {
    useStore.getState().setTime({ rateDaysPerSec: 3, paused: true });
    render(<Zeitleiste />);
    const stand = () => ['Rückwärts', 'Vorwärts'].map((n) => knopf(n).getAttribute('aria-pressed'));
    expect(stand()).toEqual(['false', 'true']);
    fireEvent.click(knopf('Rückwärts'));
    expect([zeit().rateDaysPerSec, zeit().paused]).toEqual([-3, false]);
    expect(stand()).toEqual(['true', 'false']);
    fireEvent.click(knopf('Rückwärts'));
    expect(zeit().rateDaysPerSec).toBe(-3);
    fireEvent.click(knopf('Vorwärts'));
    expect(zeit().rateDaysPerSec).toBe(3);
  });

  it('stellt das Tempo logarithmisch und behält die Richtung', () => {
    useStore.getState().setTime({ rateDaysPerSec: -1 });
    render(<Zeitleiste />);
    const regler = screen.getByRole('slider', { name: 'Geschwindigkeit' });
    expect(regler.getAttribute('aria-valuetext')).toBe('−1 Tag/s');
    fireEvent.change(regler, { target: { value: '1' } });
    expect(zeit().rateDaysPerSec).toBeCloseTo(-365250, 6);
    fireEvent.change(regler, { target: { value: '0' } });
    expect(zeit().rateDaysPerSec).toBeCloseTo(-1 / 86400, 12);
    fireEvent.change(regler, { target: { value: '0.5' } });
    expect(zeit().rateDaysPerSec).toBeCloseTo(-Math.sqrt(365250 / 86400), 6);
  });

  it('springt auf die aktuelle Zeit', () => {
    useStore.getState().setTime({ jd: 2400000 });
    render(<Zeitleiste />);
    fireEvent.click(knopf('Jetzt'));
    expect(Math.abs(zeit().jd - dateToJd(new Date()))).toBeLessThan(0.01);
  });

  it('nennt hinter der Zeit die Zeitzone UTC (Deutsch und Englisch)', () => {
    const { unmount } = render(<Zeitleiste />);
    expect(datum().textContent).toContain('(UTC)');
    unmount();
    setSprache('en');
    render(<Zeitleiste />);
    expect(knopf(/^Date:/).textContent).toContain('(UTC)');
  });

  it('nennt die Kürzel im title', () => {
    render(<Zeitleiste />);
    expect(knopf('Pause').title).toBe('Pause (Leertaste)');
    expect(knopf('Rückwärts').title).toBe('Rückwärts (R)');
    expect(knopf('Vorwärts').title).toBe('Vorwärts (R)');
    expect(screen.getByRole('slider').title).toBe('Geschwindigkeit (← →)');
  });

  it.each([['', false], [', auch mit offener Datumswahl', true]])('zeichnet bei laufender Zeit höchstens viermal je Sekunde neu%s', (_, offen) => {
    vi.useFakeTimers();
    let anzahl = 0;
    render(<Profiler id="leiste" onRender={() => { anzahl += 1; }}><Zeitleiste /></Profiler>);
    // Versetzt zum Takt der Leiste: Ein eigener Takt der Datumswahl fiele auf.
    if (offen) { act(() => { vi.advanceTimersByTime(100); }); fireEvent.click(datum()); }
    anzahl = 0;
    for (let bild = 0; bild < 120; bild++) {
      act(() => {
        useStore.getState().setTime({ jd: zeit().jd + 1 / 60 });
        vi.advanceTimersByTime(1000 / 60);
      });
    }
    expect(anzahl).toBeGreaterThanOrEqual(7);
    expect(anzahl).toBeLessThanOrEqual(8);
  });
});

describe('Zeitleiste: Datumswahl', () => {
  const oeffne = () => { render(<Zeitleiste />); fireEvent.click(datum()); };

  it('öffnet sich über dem Datum und nimmt den Fokus', () => {
    render(<Zeitleiste />);
    expect(wahl()).toBeNull();
    fireEvent.click(datum());
    expect(wahl()).not.toBeNull();
    expect(datum().getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(feld());
    fireEvent.click(datum());
    expect(wahl()).toBeNull();
  });

  it('übernimmt das Datum erst mit „Übernehmen“, schließt und gibt den Fokus zurück', () => {
    oeffne();
    const vorher = zeit().jd;
    // Beim Tippen meldet der Browser auch Zwischenstände wie das Jahr 0002.
    fireEvent.change(feld(), { target: { value: '0002-05-17' } });
    fireEvent.change(feld(), { target: { value: '2030-05-17' } });
    expect(zeit().jd).toBe(vorher);
    fireEvent.click(knopf('Übernehmen'));
    expect(zeit().jd).toBeCloseTo(dateToJd(new Date(Date.UTC(2030, 4, 17))), 6);
    expect(wahl()).toBeNull();
    expect(document.activeElement).toBe(datum());
  });

  it('lässt die Uhrzeit stehen, wenn der Tag gleich bleibt', () => {
    useStore.getState().setTime({ jd: 2461345.92, paused: true });
    oeffne();
    fireEvent.click(knopf('Übernehmen'));
    expect(zeit().jd).toBe(2461345.92);
    expect(wahl()).toBeNull();
  });

  it('vergleicht mit dem beim Öffnen gezeigten Tag, nicht mit der laufenden Uhr', () => {
    useStore.getState().setTime({ jd: 2461345.92 });
    oeffne();
    act(() => { useStore.getState().setTime({ jd: 2461350.25 }); });
    fireEvent.click(knopf('Übernehmen'));
    expect(zeit().jd).toBe(2461350.25);
    // Umgekehrt: gewählt ist der Tag, den die Uhr inzwischen erreicht hat.
    fireEvent.click(datum());
    fireEvent.change(feld(), { target: { value: '2026-11-10' } });
    act(() => { useStore.getState().setTime({ jd: 2461354.9 }); });
    fireEvent.click(knopf('Übernehmen'));
    expect(zeit().jd).toBeCloseTo(dateToJd(new Date(Date.UTC(2026, 10, 10))), 6);
  });

  it('übernimmt die Jahre 1 bis 99 wörtlich statt sie ins 20. Jahrhundert zu verschieben', () => {
    oeffne();
    fireEvent.change(feld(), { target: { value: '0050-03-01' } });
    fireEvent.submit(feld());
    const d = new Date(0);
    d.setUTCFullYear(50, 2, 1);
    expect(zeit().jd).toBeCloseTo(dateToJd(d), 6);
  });

  it('begrenzt das Feld auf die Jahre 1 bis 9999', () => {
    oeffne();
    expect([feld().min, feld().max]).toEqual(['0001-01-01', '9999-12-31']);
  });

  it('bleibt bei leerem Feld offen und ändert nichts', () => {
    oeffne();
    const vorher = zeit().jd;
    fireEvent.change(feld(), { target: { value: '' } });
    fireEvent.submit(feld());
    expect(zeit().jd).toBe(vorher);
    expect(wahl()).not.toBeNull();
  });

  it('schließt mit Escape vor allem anderen, gleich wo der Fokus steht', () => {
    oeffne();
    expect(fireEvent.keyDown(feld(), { key: 'Escape' })).toBe(false);
    expect(wahl()).toBeNull();
    expect(document.activeElement).toBe(datum());
    fireEvent.click(datum());
    datum().focus();
    expect(fireEvent.keyDown(document.body, { key: 'Escape' })).toBe(false);
    expect(wahl()).toBeNull();
  });

  it('schließt mit einem Klick daneben, nicht mit einem Klick hinein', () => {
    vi.useFakeTimers();
    oeffne();
    fireEvent.pointerDown(feld());
    expect(wahl()).not.toBeNull();
    fireEvent.pointerDown(document.body);
    expect(wahl()).toBeNull();
    act(() => { vi.runOnlyPendingTimers(); });
    expect(document.activeElement).toBe(datum());
  });

  it('hält den Klick daneben vom Bild fern, nicht aber von der Oberfläche', () => {
    const bild = document.createElement('canvas');
    document.body.appendChild(bild);
    const amBild = vi.fn();
    bild.addEventListener('pointerdown', amBild);
    const amWerkzeug = vi.fn();
    render(<div className="ui-ebene"><button type="button" onPointerDown={amWerkzeug}>Werkzeug</button><Zeitleiste /></div>);
    fireEvent.click(datum());
    fireEvent.pointerDown(bild);
    expect([wahl(), amBild.mock.calls.length]).toEqual([null, 0]);
    fireEvent.pointerDown(bild);
    expect(amBild).toHaveBeenCalledTimes(1);
    fireEvent.click(datum());
    fireEvent.pointerDown(knopf('Werkzeug'));
    expect([wahl(), amWerkzeug.mock.calls.length]).toEqual([null, 1]);
    bild.remove();
  });

  it('schließt, wenn ein Werkzeug aufgeht', () => {
    oeffne();
    act(() => { useWerkzeug.getState().oeffnen('ereignisse'); });
    expect(wahl()).toBeNull();
  });

  it('warnt außerhalb des Gültigkeitsfensters in der Leiste und in der Datumswahl', () => {
    vi.useFakeTimers();
    render(<Zeitleiste />);
    const stelle = (jahr: number) => {
      act(() => {
        useStore.getState().setTime({ jd: dateToJd(new Date(Date.UTC(jahr, 0, 1))) });
        vi.advanceTimersByTime(250);
      });
    };
    expect(screen.getByRole('alert').textContent).toBe('');
    stelle(2200);
    expect(screen.getByRole('alert').textContent).toMatch(/ungenau/);
    fireEvent.click(datum());
    expect(within(wahl()!).getByText(/ungenau/)).toBeTruthy();
    stelle(2000);
    expect(screen.getByRole('alert').textContent).toBe('');
    expect(within(wahl()!).queryByText(/ungenau/)).toBeNull();
  });
});

describe('Zeitleiste bei wenig Platz', () => {
  function pruefe(): void {
    for (const n of ['Rückwärts', 'Vorwärts', 'Jetzt']) expect(screen.queryByRole('button', { name: n })).toBeNull();
    expect(knopf('Pause')).toBeTruthy();
    expect(screen.getByRole('slider', { name: 'Geschwindigkeit' })).toBeTruthy();
    fireEvent.click(datum());
    fireEvent.click(knopf('Rückwärts'));
    expect(zeit().rateDaysPerSec).toBeLessThan(0);
    expect(wahl()).not.toBeNull();
    useStore.getState().setTime({ jd: 2400000 });
    fireEvent.click(knopf('Jetzt'));
    expect(zeit().jd).toBeGreaterThan(2460000);
    expect(wahl()).toBeNull();
  }

  it('kompakt stehen Richtung und „Jetzt“ in der Datumswahl', () => {
    kompakt();
    render(<Zeitleiste />);
    pruefe();
  });

  it('ebenso breit neben offenem Infotext, wenn die Fläche nicht reicht', () => {
    useStore.getState().setUi({ panels: { ...DEFAULT_STATE.ui.panels, info: true } });
    render(<Zeitleiste />);
    pruefe();
  });

  it('kompakt weicht die Leiste einem Bogen, aber nicht dem Teilen-Menü', () => {
    kompakt();
    render(<Zeitleiste />);
    act(() => { useWerkzeug.getState().oeffnen('kamera'); });
    expect(screen.queryByRole('group', { name: 'Zeit' })).toBeNull();
    act(() => { useWerkzeug.getState().oeffnen('teilen'); });
    expect(screen.queryByRole('group', { name: 'Zeit' })).not.toBeNull();
    act(() => { useWerkzeug.getState().kippenInfo(); });
    expect(screen.queryByRole('group', { name: 'Zeit' })).toBeNull();
  });
});

function MitWaechter(): React.JSX.Element {
  useIdleHide();
  return <Zeitleiste />;
}

describe('Zeitleiste im Kino', () => {
  const titel = () => {
    const c = useStore.getState().cinema;
    return t(SCENES[sceneIndexFor(c.nummer, SCENES.length, c.seed, c.shuffle)]!.titleKey);
  };

  it('zeigt Szene und Datum statt der Bedienung und schaltet weiter', () => {
    startCinema();
    render(<Zeitleiste />);
    expect(screen.getByRole('status').textContent).toBe(titel());
    expect(screen.getByText(/\(UTC\)/)).toBeTruthy();
    // Statt der Geschwindigkeit der Uhr der Zeitablauf des Films, relativ zur Szene.
    expect(screen.queryByRole('slider', { name: 'Geschwindigkeit' })).toBeNull();
    const regler = screen.getByRole('slider', { name: 'Zeitablauf' });
    fireEvent.change(regler, { target: { value: '1' } });
    expect(useStore.getState().cinema.tempo).toBe(2);
    expect(regler.getAttribute('aria-valuetext')).toMatch(/^2× · /);
    const vorher = titel();
    fireEvent.click(knopf('Nächste'));
    expect(titel()).not.toBe(vorher);
    expect(screen.getByRole('status').textContent).toBe(titel());
  });

  it('beendet auch das angehaltene Kino und setzt den Fokus in die Leiste', () => {
    startCinema();
    useStore.getState().setCinema({ running: false });
    render(<Zeitleiste />);
    fireEvent.click(knopf('Beenden'));
    expect(useStore.getState().camera.mode).not.toBe('cinema');
    expect(document.activeElement).toBe(knopf(/Pause|Fortsetzen/));
  });

  it('ein Druck auf „Nächste“ oder „Beenden“ hält den Film nicht an', () => {
    startCinema();
    useStore.getState().setCinema({ pauseOnInput: true });
    render(<MitWaechter />);
    for (const n of ['Nächste', 'Beenden']) fireEvent.pointerDown(knopf(n));
    expect(useStore.getState().cinema.running).toBe(true);
    fireEvent.pointerDown(document.body);
    expect(useStore.getState().cinema.running).toBe(false);
  });

  it('bleibt kompakt bei jedem offenen Fenster stehen', () => {
    kompakt();
    startCinema();
    render(<Zeitleiste />);
    for (const w of ['kino', 'kamera', 'teilen'] as const) {
      act(() => { useWerkzeug.getState().oeffnen(w); });
      expect(knopf('Beenden')).toBeTruthy();
    }
    act(() => { useWerkzeug.getState().kippenInfo(); });
    expect(knopf('Beenden')).toBeTruthy();
  });

  it('nennt die Kürzel im title', () => {
    startCinema();
    render(<Zeitleiste />);
    expect(knopf('Nächste').title).toBe('Nächste Szene (N)');
    expect(knopf('Beenden').title).toBe('Kino beenden (C)');
  });
});

describe('Zeitleiste in der Ereignisansicht', () => {
  it('zeigt Art, Datum und „Beenden“, aber kein „Nächste“', () => {
    starteEreignis('sofi-2027-08-02');
    render(<Zeitleiste />);
    expect(screen.getByRole('status').textContent).toBe('Totale Sonnenfinsternis');
    expect(screen.getByText(/2027.*\(UTC\)/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Nächste' })).toBeNull();
    expect(knopf('Beenden').title).toBe('Beenden (Esc)');
    fireEvent.click(knopf('Beenden'));
    expect(useStore.getState().ui.ereignis).not.toBeNull();
    act(() => { blendeSofort(); });
    expect(useStore.getState().ui.ereignis).toBeNull();
    expect(knopf('Pause')).toBeTruthy();
  });

  it('hält an und läuft weiter, ohne den Haltepunkt zu verlieren', () => {
    starteEreignis('sofi-2027-08-02');
    const halt = useStore.getState().ui.ereignis;
    expect(halt?.stopJd).not.toBeNull();
    render(<Zeitleiste />);
    fireEvent.click(knopf('Pause'));
    expect(zeit().paused).toBe(true);
    fireEvent.click(knopf('Fortsetzen'));
    expect(zeit().paused).toBe(false);
    expect(useStore.getState().ui.ereignis).toBe(halt);
  });
});
