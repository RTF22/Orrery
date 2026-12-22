// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { Ecke } from './Ecke';
import { useSprache } from './i18n/useSprache';
import { setSprache } from './i18n';
import { useWerkzeug } from './werkzeug';
import { useInfoKarte } from './infokarte/zustand';
import { useStore, DEFAULT_STATE } from '../store';

function Probe(): React.JSX.Element { useSprache(); return <Ecke />; }

beforeEach(() => { useStore.getState().replaceAll(structuredClone(DEFAULT_STATE)); });
afterEach(() => {
  setSprache('de');
  useInfoKarte.setState({ offen: false });
  useWerkzeug.getState().schliessen();
});

describe('Ecke', () => {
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
