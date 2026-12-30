// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { Profiler } from 'react';
import { render, screen, fireEvent, within, act } from '@testing-library/react';
import { CinemaPanel } from './CinemaPanel';
import { useStore, DEFAULT_STATE } from '../../store';
import { noteUserInput, stopCinema } from '../cinemaControl';
import { blendeSofort } from '../blende';
import { KINO_EREIGNISSE, SCENES } from '../../data/scenes';
import { t } from '../i18n';
import { sceneIndexFor } from '../../sim/director';
import { useMusikStand } from '../musikStand';
import { useWerkzeug } from '../werkzeug';

beforeEach(() => {
  stopCinema();
  useStore.getState().replaceAll(structuredClone(DEFAULT_STATE));
});

describe('CinemaPanel', () => {
  it('startet und beendet den Kino-Modus', () => {
    render(<CinemaPanel />);
    fireEvent.click(screen.getByRole('button', { name: /Kino starten/ }));
    expect(useStore.getState().cinema.running).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: /Kino beenden/ }));
    expect(useStore.getState().cinema.running).toBe(false);
  });

  it('zeigt im angehaltenen Zustand „Kino beenden" und beendet damit das Kino', () => {
    render(<CinemaPanel />);
    fireEvent.click(screen.getByRole('button', { name: /Kino starten/ }));
    noteUserInput();
    expect(useStore.getState().cinema.running).toBe(false);
    expect(useStore.getState().camera.mode).toBe('cinema');
    fireEvent.click(screen.getByRole('button', { name: /Kino beenden/ }));
    expect(useStore.getState().camera.mode).not.toBe('cinema');
  });

  it('stellt den Zeitablauf relativ zur Szene und setzt ihn zurück', () => {
    useStore.getState().setCinema({ shuffle: false, nummer: SCENES.findIndex((s) => s.id === 'systemblick') });
    render(<CinemaPanel />);
    const regler = screen.getByRole('slider', { name: 'Zeitablauf' });
    const standard = screen.getByRole<HTMLButtonElement>('button', { name: 'Voreinstellung' });
    expect(regler.getAttribute('aria-valuetext')).toBe('1× · 30 Tage/s');
    expect(standard.disabled).toBe(true);
    fireEvent.change(regler, { target: { value: '-1' } });
    expect(regler.getAttribute('aria-valuetext')).toBe('0,5× · 15 Tage/s');
    fireEvent.click(standard);
    expect(useStore.getState().cinema.tempo).toBe(1);
  });

  it('springt zur nächsten Szene', () => {
    render(<CinemaPanel />);
    fireEvent.click(screen.getByRole('button', { name: /Nächste Szene/ }));
    expect(useStore.getState().cinema.nummer).toBe(1);
  });

  const zeilen = (): HTMLElement[] => within(screen.getByTestId('szenenliste')).getAllByRole('button');
  const markiert = (): HTMLElement[] => zeilen().filter((k) => k.getAttribute('aria-current') === 'true');

  it('listet alle Szenen und markiert die laufende mit ●', () => {
    useStore.getState().setCinema({ running: true, nummer: 3, shuffle: false });
    render(<CinemaPanel />);
    expect(zeilen()).toHaveLength(SCENES.length + KINO_EREIGNISSE.length);
    expect(markiert()).toHaveLength(1);
    expect(markiert()[0]!.textContent).toBe(`●${t(SCENES[3]!.titleKey)} (läuft)`);
    for (const k of zeilen()) expect(k.textContent).not.toContain('['); // kein fehlender Sprachschlüssel
  });

  it('markiert bei stehendem Kino die Szene des nächsten Starts mit ○', () => {
    useStore.getState().setCinema({ running: false, nummer: 25, shuffle: false });
    render(<CinemaPanel />);
    expect(markiert()[0]!.textContent).toBe(`○${t(SCENES[25 % SCENES.length]!.titleKey)} (nächster Start)`);
  });

  it('die Markierung folgt einem neuen Keim sofort', () => {
    useStore.getState().setCinema({ running: true, nummer: 4, shuffle: true });
    render(<CinemaPanel />);
    fireEvent.change(screen.getByLabelText(/Zufallskeim/), { target: { value: '4711' } });
    const index = sceneIndexFor(4, SCENES.length, 4711, true);
    expect(markiert()[0]!.textContent).toBe(`●${t(SCENES[index]!.titleKey)} (läuft)`);
  });

  it('die Markierung folgt dem Umschalten des Mischens sofort', () => {
    useStore.getState().setCinema({ running: true, nummer: 4, shuffle: true });
    render(<CinemaPanel />);
    fireEvent.click(screen.getByRole('switch', { name: 'Szenen mischen', hidden: true }));
    expect(useStore.getState().cinema.shuffle).toBe(false);
    expect(markiert()[0]!.textContent).toBe(`●${t(SCENES[4]!.titleKey)} (läuft)`);
  });

  it('nennt den Zustand der markierten Zeile für Screenreader', () => {
    useStore.getState().setCinema({ running: true, nummer: 0, shuffle: false });
    render(<CinemaPanel />);
    const zusatz = markiert()[0]!.querySelector('.sr-only');
    expect(zusatz?.textContent).toBe(' (läuft)');
  });

  it('ein Klick startet das Kino ab dieser Szene', () => {
    useStore.getState().setCinema({ nummer: 5, shuffle: false });
    render(<CinemaPanel />);
    fireEvent.click(zeilen()[2]!);
    expect(useStore.getState().cinema).toMatchObject({ running: true, nummer: 2 + SCENES.length, elapsedSec: 0 });
  });

  it('nennt Himmelsereignisse nach Datum und startet eine Finsternis als Ereignis', () => {
    render(<CinemaPanel />);
    const termine = zeilen().slice(-5);
    expect(termine.map((k) => /\d\d\.\d\d\.2027/.exec(k.textContent)?.[0])).toEqual(
      ['06.02.2027', '11.02.2027', '02.08.2027', '18.10.2027', '25.11.2027']);
    fireEvent.click(termine[0]!);
    act(() => { blendeSofort(); });
    expect(useStore.getState().ui.ereignis?.kennung).toBe('sofi-2027-02-06');
  });

  it('übernimmt einen eingegebenen Zufallskeim', () => {
    render(<CinemaPanel />);
    fireEvent.change(screen.getByLabelText(/Zufallskeim/), { target: { value: '4711' } });
    expect(useStore.getState().cinema.seed).toBe(4711);
  });

  it('schaltet das Mischen um', () => {
    render(<CinemaPanel />);
    fireEvent.click(screen.getByRole('switch', { name: 'Szenen mischen', hidden: true }));
    expect(useStore.getState().cinema.shuffle).toBe(false);
  });

  it('zeigt die Musikbedienung nur mit verfügbarer Musik', () => {
    useMusikStand.setState({ verfuegbar: false, aktuell: null });
    const { unmount } = render(<CinemaPanel />);
    expect(screen.queryByTestId('musik')).toBeNull();
    unmount();
    useMusikStand.setState({ verfuegbar: true });
    render(<CinemaPanel />);
    expect(screen.getByTestId('musik')).toBeTruthy();
  });

  it('schließt das Werkzeug beim Start und beim Klick auf eine Szene', () => {
    useWerkzeug.getState().oeffnen('kino');
    render(<CinemaPanel />);
    fireEvent.click(screen.getByRole('button', { name: /Kino starten/ }));
    expect(useWerkzeug.getState().offen).toBeNull();
    act(() => { useWerkzeug.getState().oeffnen('kino'); });
    fireEvent.click(zeilen()[1]!);
    expect(useWerkzeug.getState().offen).toBeNull();
  });

  it('stellt Zufallskeim, Mischen, Pause bei Eingabe und Musik unter „Mehr“', () => {
    useMusikStand.setState({ verfuegbar: true });
    const { container } = render(<CinemaPanel />);
    const mehr = container.querySelector('details')!;
    expect(mehr.querySelector('summary')?.textContent).toBe('Mehr');
    expect(mehr.contains(screen.getByLabelText(/Zufallskeim/))).toBe(true);
    expect(mehr.contains(screen.getByTestId('musik'))).toBe(true);
    const pause = within(mehr).getByRole('switch', { name: 'Bei Eingabe anhalten', hidden: true });
    fireEvent.click(pause);
    expect(useStore.getState().cinema.pauseOnInput).toBe(false);
    expect(mehr.contains(screen.getByRole('button', { name: /Nächste Szene/ }))).toBe(false);
    useMusikStand.setState({ verfuegbar: false });
  });
});

it('schaltet die Demo beim Start und bei Ruhe', () => {
  render(<CinemaPanel />);
  fireEvent.click(screen.getByText(t('cinema.mehr')));
  const schalter = screen.getByRole('switch', { name: t('demo.beiRuhe') });
  expect(schalter.getAttribute('aria-checked')).toBe('true');
  fireEvent.click(schalter);
  expect(useStore.getState().ui.demoBeiRuhe).toBe(false);
});

it('zeichnet sich beim Kinotakt nicht neu, bei einem sichtbaren Feld schon', () => {
  let gezeichnet = 0;
  render(<Profiler id="kino" onRender={() => { gezeichnet += 1; }}><CinemaPanel /></Profiler>);
  gezeichnet = 0;
  act(() => { useStore.getState().setCinema({ elapsedSec: 1 }); });
  expect(gezeichnet).toBe(0);
  // Nicht `tempo`: Das zeichnet auch das Kind KinoTempo allein neu.
  expect(useStore.getState().cinema.pauseOnInput).toBe(true);
  act(() => { useStore.getState().setCinema({ pauseOnInput: false }); });
  expect(gezeichnet).toBeGreaterThan(0);
});
