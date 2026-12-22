// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act, within } from '@testing-library/react';
import { Werkzeugleiste } from './Werkzeugleiste';
import { Werkzeugfenster } from './Werkzeugfenster';
import { useWerkzeug } from './werkzeug';
import { useStore, DEFAULT_STATE } from '../store';
import { stopCinema } from './cinemaControl';

const beide = () => render(<><Werkzeugleiste /><Werkzeugfenster /></>);
const knopf = (name: string) => within(screen.getByRole('navigation')).getByRole('button', { name });

beforeEach(() => {
  stopCinema();
  useStore.getState().replaceAll(structuredClone(DEFAULT_STATE));
  useWerkzeug.getState().schliessen();
});
afterEach(() => { act(() => { useWerkzeug.getState().schliessen(); }); });

describe('Werkzeugleiste und Werkzeugfenster', () => {
  it('der Rollbereich eines Werkzeugs nimmt den Fokus eines Klicks an', () => {
    useWerkzeug.setState({ offen: 'ereignisse' });
    const { container } = beide();
    expect(container.querySelector('.werkzeugfenster .overflow-y-auto')!.getAttribute('tabindex')).toBe('-1');
  });
  it('nennt fünf Werkzeuge mit Wort, alle zunächst zu', () => {
    beide();
    const namen = within(screen.getByRole('navigation')).getAllByRole('button').map((k) => k.textContent);
    expect(namen).toEqual(['Körper', 'Kino', 'Ereignisse', 'Kamera', 'Darstellung']);
    for (const n of namen) expect(knopf(n!).getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('region')).toBeNull();
  });

  it('nennt das Kürzel der Ereignisse im Tooltip', () => {
    beide();
    expect(knopf('Ereignisse').title).toBe('Ereignisse (K)');
  });

  it.each(['Körper', 'Kino', 'Ereignisse', 'Kamera', 'Darstellung'])('%s: Klick öffnet, zweiter Klick schließt', (name) => {
    beide();
    fireEvent.click(knopf(name));
    expect(screen.getByRole('region', { name })).toBeTruthy();
    expect(knopf(name).getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(knopf(name));
    expect(screen.queryByRole('region', { name })).toBeNull();
  });

  it('zeigt höchstens ein Werkzeug zur Zeit', () => {
    beide();
    fireEvent.click(knopf('Kino'));
    fireEvent.click(knopf('Kamera'));
    expect(screen.queryByRole('region', { name: 'Kino' })).toBeNull();
    expect(screen.getByRole('region', { name: 'Kamera' })).toBeTruthy();
  });

  it('× schließt und gibt den Fokus an die Schaltfläche zurück', () => {
    beide();
    fireEvent.click(knopf('Kamera'));
    fireEvent.click(screen.getByRole('button', { name: 'Schließen' }));
    expect(useWerkzeug.getState().offen).toBeNull();
    expect(document.activeElement).toBe(knopf('Kamera'));
  });

  it('Esc schließt auch aus einem Eingabefeld und einem Regler heraus', () => {
    beide();
    fireEvent.click(knopf('Kamera'));
    const regler = screen.getByRole('slider');
    regler.focus();
    expect(fireEvent.keyDown(regler, { key: 'Escape' })).toBe(false);
    expect(useWerkzeug.getState().offen).toBeNull();
    expect(document.activeElement).toBe(knopf('Kamera'));
  });

  it('lässt ein bereits behandeltes Esc (Umbenennen einer Ansicht) das Fenster nicht schließen', () => {
    localStorage.setItem('orrery.ansichten.v1', JSON.stringify([{ name: 'A', state: {} }]));
    render(<Werkzeugfenster />);
    act(() => { useWerkzeug.getState().oeffnen('teilen'); });
    fireEvent.click(screen.getByRole('button', { name: 'Umbenennen: A' }));
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Neuer Name' }), { key: 'Escape' });
    expect(useWerkzeug.getState().offen).toBe('teilen');
    localStorage.clear();
  });

  it('nimmt beim Wechsel zum Infobogen den Fokus nicht an sich', () => {
    beide();
    fireEvent.click(knopf('Kamera'));
    act(() => { useWerkzeug.getState().kippenInfo(); });
    expect(document.activeElement).not.toBe(knopf('Kamera'));
  });

  it('zählt Kino-Schaltfläche und Kino-Fenster als Kinobedienung', () => {
    beide();
    fireEvent.click(knopf('Kino'));
    expect(knopf('Kino').closest('[data-cinema-control]')).not.toBeNull();
    expect(screen.getByRole('button', { name: 'Schließen' }).closest('[data-cinema-control]')).not.toBeNull();
    expect(knopf('Kamera').closest('[data-cinema-control]')).toBeNull();
  });
});
