// @vitest-environment jsdom
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, act, within } from '@testing-library/react';
import { EreignisKarte } from './EreignisKarte';
import { useEreignisKarte } from './zustand';
import { handleShortcut } from '../shortcuts/useShortcuts';
import { useStore, DEFAULT_STATE } from '../../store';
import { setSprache } from '../i18n';
import { EREIGNISSE, maximumUtcMs } from '../../data/ereignisse';

describe('EreignisKarte', () => {
  beforeEach(() => {
    useStore.getState().replaceAll(structuredClone(DEFAULT_STATE));
    useEreignisKarte.setState({ offen: false, reiter: 'finsternisse' });
  });
  afterEach(() => {
    useEreignisKarte.setState({ offen: false });
    vi.useRealTimers();
    setSprache('de');
  });

  it('öffnet mit der Taste K und zeigt je Eintrag Art, Datum mit UTC, Sichtbarkeit und Knopf', () => {
    render(<EreignisKarte />);
    expect(screen.queryByRole('dialog')).toBeNull();
    act(() => { expect(handleShortcut('k')).toBe(true); });
    expect(screen.getByRole('dialog', { name: 'Ereignisse' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Finsternisse 2026–2035' })).toBeTruthy();
    const e = EREIGNISSE.find((x) => x.kennung === 'sofi-2027-08-02')!;
    const zeile = screen.getByText(e.sichtbar.de).closest('li')!;
    expect(within(zeile).getByText('Totale Sonnenfinsternis')).toBeTruthy();
    expect(zeile.textContent).toContain('2027');
    expect(zeile.textContent).toContain('(UTC)');
    expect(within(zeile).getByRole('button', { name: /^Ansehen/ })).toBeTruthy();
    expect(screen.getAllByRole('button', { name: /^Ansehen/ })).toHaveLength(EREIGNISSE.length);
  });

  it('gliedert nach Jahr: genau eine Überschrift je vorkommendem Jahr', () => {
    useEreignisKarte.getState().oeffnen();
    render(<EreignisKarte />);
    const jahre = [...new Set(EREIGNISSE.map((e) => new Date(maximumUtcMs(e)).getUTCFullYear()))];
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(jahre.map(String));
  });

  it('markiert den ersten Eintrag nach dem heutigen Datum als nächsten', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2027-01-01T00:00:00Z'));
    useEreignisKarte.getState().oeffnen();
    render(<EreignisKarte />);
    const erster = EREIGNISSE.find((e) => maximumUtcMs(e) > Date.parse('2027-01-01T00:00:00Z'))!;
    const markiert = document.querySelectorAll('[aria-current="true"]');
    expect(markiert).toHaveLength(1);
    expect(screen.getByText(erster.sichtbar.de).closest('li')).toBe(markiert[0]);
    expect(within(markiert[0] as HTMLElement).getByText('nächste')).toBeTruthy();
    expect(screen.getAllByText('nächste')).toHaveLength(1);
  });

  it('startet mit „Ansehen“ die Ereignisansicht und schließt die Karte', () => {
    useEreignisKarte.getState().oeffnen();
    render(<EreignisKarte />);
    const e = EREIGNISSE.find((x) => x.kennung === 'sofi-2027-08-02')!;
    const zeile = screen.getByText(e.sichtbar.de).closest('li')!;
    fireEvent.click(within(zeile).getByRole('button', { name: /^Ansehen/ }));
    expect(useEreignisKarte.getState().offen).toBe(false);
    expect(useStore.getState().ui.ereignis?.kennung).toBe('sofi-2027-08-02');
  });

  it('verlinkt die Webseite je Sprache', () => {
    useEreignisKarte.getState().oeffnen();
    render(<EreignisKarte />);
    const de = screen.getByRole('link', { name: 'Liste als Webseite' });
    expect(de.getAttribute('href')).toBe(`${import.meta.env.BASE_URL}ereignisse/de/`);
    act(() => { setSprache('en'); useStore.getState().setUi({ language: 'en' }); });
    const en = screen.getByRole('link', { name: 'List as a web page' });
    expect(en.getAttribute('href')).toBe(`${import.meta.env.BASE_URL}ereignisse/en/`);
  });

  it('Jahresüberschriften stehen außerhalb der Listeneinträge, je Jahr eine eigene Liste', () => {
    useEreignisKarte.getState().oeffnen();
    render(<EreignisKarte />);
    const ueberschriften = screen.getAllByRole('heading', { level: 3 });
    for (const h of ueberschriften) {
      expect(h.closest('li')).toBeNull();
      expect(h.nextElementSibling?.tagName).toBe('UL');
    }
  });

  it('schließt mit Escape', () => {
    useEreignisKarte.getState().oeffnen();
    render(<EreignisKarte />);
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(useEreignisKarte.getState().offen).toBe(false);
  });
});
