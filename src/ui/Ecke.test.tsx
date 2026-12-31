// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { Ecke } from './Ecke';
import { useSprache } from './i18n/useSprache';
import { setSprache } from './i18n';
import { useWerkzeug } from './werkzeug';
import { useInfoKarte } from './infokarte/zustand';
import { useStore, DEFAULT_STATE } from '../store';
import { useMusikStand } from './musikStand';

function Probe(): React.JSX.Element { useSprache(); return <Ecke />; }

beforeEach(() => { useStore.getState().replaceAll(structuredClone(DEFAULT_STATE)); });
afterEach(() => {
  setSprache('de');
  useInfoKarte.setState({ offen: false });
  useWerkzeug.getState().schliessen();
  useMusikStand.setState({ verfuegbar: false, gesperrt: false });
});

describe('Ecke', () => {
  it('schaltet die Musik neben der Sprache an und aus, sobald es welche gibt', () => {
    render(<Probe />);
    expect(screen.queryByRole('switch')).toBeNull();
    act(() => { useMusikStand.setState({ verfuegbar: true, gesperrt: true }); });
    const knopf = screen.getByRole('switch', { name: 'Musik' });
    expect(knopf.getAttribute('aria-checked')).toBe('false');
    expect(knopf.title).toBe('Musik einschalten (M)');
    act(() => { useMusikStand.setState({ gesperrt: false }); });
    expect(knopf.getAttribute('aria-checked')).toBe('true');
    fireEvent.click(knopf);
    expect(useStore.getState().ton.stumm).toBe(true);
    expect(knopf.getAttribute('aria-checked')).toBe('false');
    expect(knopf.nextElementSibling?.textContent).toBe('DE');
  });

  it('zeigt die aktive Sprache und schaltet sie um', () => {
    render(<Probe />);
    const knopf = screen.getByRole('button', { name: 'Sprache umschalten: DE' });
    expect(knopf.textContent).toBe('DE');
    expect(knopf.title).toBe('Sprache umschalten (L)');
    fireEvent.click(knopf);
    expect(useStore.getState().ui.language).toBe('en');
    fireEvent.click(screen.getByRole('button', { name: 'Switch language: EN' }));
    expect(useStore.getState().ui.language).toBe('de');
  });

  it('öffnet die Info-Karte über „?“', () => {
    useInfoKarte.setState({ offen: false, reiter: 'ueber' });
    render(<Probe />);
    fireEvent.click(screen.getByRole('button', { name: 'Info und Hilfe' }));
    expect(useInfoKarte.getState()).toMatchObject({ offen: true, reiter: 'bedienung' });
  });

  it('führt neben „?“ in einem neuen Tab zur passenden Wissensseite der Sprache', () => {
    render(<Probe />);
    const link = screen.getByRole('link', { name: 'Wissen: Sonne' });
    expect(link.getAttribute('href')).toBe(`${import.meta.env.BASE_URL}wissen/de/sonne/`);
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toBe('noopener');
    expect(link.title).toBe('Wissen: Sonne');
    expect(link.nextElementSibling?.textContent).toBe('?');
    act(() => { useStore.getState().setCamera({ targetId: 'saturn' }); });
    expect(link.getAttribute('href')).toBe(`${import.meta.env.BASE_URL}wissen/de/saturn/`);
    act(() => { useStore.getState().setUi({ language: 'en' }); });
    const englisch = screen.getByRole('link', { name: 'Knowledge: Saturn' });
    expect(englisch.getAttribute('href')).toBe(`${import.meta.env.BASE_URL}wissen/en/saturn/`);
  });

  it('kippt das Menü „Teilen“', () => {
    render(<Probe />);
    const knopf = screen.getByRole('button', { name: 'Teilen und speichern' });
    fireEvent.click(knopf);
    expect(useWerkzeug.getState().offen).toBe('teilen');
    expect(knopf.getAttribute('aria-expanded')).toBe('true');
    act(() => { fireEvent.click(knopf); });
    expect(useWerkzeug.getState().offen).toBeNull();
  });
});
