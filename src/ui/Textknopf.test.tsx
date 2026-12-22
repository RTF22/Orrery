// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { App } from './App';
import { useStore, DEFAULT_STATE } from '../store';
import { useInfoWahl } from './info/infoWahl';
import { useWerkzeug } from './werkzeug';
import { SCHMAL_ABFRAGE } from './info/konstanten';
import { fahreZu, fahrtAbbrechen } from './kamerafahrt';
import { startCinema, stopCinema } from './cinemaControl';
import { starteEreignis } from './ereignisse/ablauf';

const lesen = () => screen.queryByRole('button', { name: /Text lesen$/ });
const symbol = () => screen.queryByRole('button', { name: 'Infotext' });
const panel = () => document.querySelector<HTMLElement>('aside.info-panel');

function kompakt(): void {
  vi.stubGlobal('matchMedia', (abfrage: string) => ({
    matches: abfrage === SCHMAL_ABFRAGE, media: abfrage, addEventListener: () => {}, removeEventListener: () => {},
  }));
}

beforeEach(() => {
  useStore.getState().replaceAll(structuredClone(DEFAULT_STATE));
  useInfoWahl.setState({ gewaehlt: false, fokusWunsch: null });
});
afterEach(() => {
  fahrtAbbrechen();
  stopCinema();
  vi.unstubAllGlobals();
  useWerkzeug.getState().schliessen();
});

describe('Knopf „Text lesen“', () => {
  it('bietet beim Start den Text an, statt ihn zu öffnen', () => {
    useStore.getState().setInfo({ thema: 'sonnensystem' });
    render(<App />);
    expect(panel()).toBeNull();
    expect(lesen()?.textContent).toBe('Das Sonnensystem: Text lesen');
    fireEvent.click(lesen()!);
    expect(panel()).not.toBeNull();
    expect(document.activeElement).toBe(panel());
    expect(lesen()).toBeNull();
  });

  it('nach × bleibt der Text zu und der Fokus geht auf den Knopf, der dem Ziel folgt', () => {
    render(<App />);
    act(() => { fahreZu('mars'); });
    expect(panel()).not.toBeNull();
    // Das Öffnen durch Auswahl nimmt den Fokus nicht an sich.
    expect(panel()!.contains(document.activeElement)).toBe(false);
    const zu = screen.getByRole('button', { name: 'Infotext schließen' });
    zu.focus();
    fireEvent.click(zu);
    expect(panel()).toBeNull();
    expect(document.activeElement).toBe(lesen());
    act(() => { fahreZu('moon'); });
    expect(panel()).toBeNull();
    expect(lesen()?.textContent).toBe('Mond: Text lesen');
  });

  it('kompakt öffnet erst der Knopf den Bogen; ein offenes Werkzeug oder Teilen-Menü verdrängt ihn', () => {
    kompakt();
    render(<App />);
    act(() => { fahreZu('mars'); });
    expect(panel()).toBeNull();
    fireEvent.click(lesen()!);
    expect(panel()?.classList).toContain('bogen');
    for (const w of ['kamera', 'teilen'] as const) {
      act(() => { useWerkzeug.getState().oeffnen(w); });
      expect(lesen()).toBeNull();
    }
  });
});

describe('Textsymbol im Kino und beim Ereignis', () => {
  it.each([['breit', false, 'kino'], ['kompakt', true, 'kino'], ['breit', false, 'ereignis'], ['kompakt', true, 'ereignis']] as const)(
    '%s: öffnet und schließt den Text (%s, %s)', (_, schmal, was) => {
      if (schmal) kompakt();
      useInfoWahl.setState({ gewaehlt: true });
      if (was === 'kino') startCinema(); else starteEreignis('sofi-2027-08-02');
      render(<App />);
      expect([panel(), lesen()]).toEqual([null, null]);
      expect(symbol()?.title).toBe('Infotext (I)');
      expect(symbol()?.getAttribute('aria-expanded')).toBe('false');
      fireEvent.click(symbol()!);
      expect(panel()).not.toBeNull();
      expect(symbol()?.getAttribute('aria-expanded')).toBe('true');
      fireEvent.click(symbol()!);
      expect(panel()).toBeNull();
    },
  );
});
