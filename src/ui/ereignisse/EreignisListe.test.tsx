// @vitest-environment jsdom
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, act, within } from '@testing-library/react';
import { EreignisListe } from './EreignisListe';
import { useWerkzeug } from '../werkzeug';
import { SCHMAL_ABFRAGE } from '../info/konstanten';
import { blendeSofort } from '../blende';
import { starteEreignis } from './ablauf';
import { useStore, DEFAULT_STATE } from '../../store';
import { setSprache } from '../i18n';
import { EREIGNISSE, maximumUtcMs } from '../../data/ereignisse';

describe('EreignisListe', () => {
  beforeEach(() => {
    useStore.getState().replaceAll(structuredClone(DEFAULT_STATE));
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    useWerkzeug.getState().schliessen();
    vi.useRealTimers();
    setSprache('de');
  });

  it('zeigt je Eintrag eine Schaltfläche mit Art, Datum mit UTC und Sichtbarkeit', () => {
    render(<EreignisListe />);
    const e = EREIGNISSE.find((x) => x.kennung === 'sofi-2027-08-02')!;
    const zeile = screen.getByText(e.sichtbar.de).closest('button')!;
    expect(within(zeile).getByText('Totale Sonnenfinsternis')).toBeTruthy();
    expect(zeile.textContent).toContain('2027');
    expect(zeile.textContent).toContain('(UTC)');
    expect(screen.getAllByRole('button')).toHaveLength(EREIGNISSE.length);
  });

  it('gliedert nach Jahr: genau eine Überschrift je vorkommendem Jahr', () => {
    render(<EreignisListe />);
    const jahre = [...new Set(EREIGNISSE.map((e) => new Date(maximumUtcMs(e)).getUTCFullYear()))];
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(jahre.map(String));
  });

  it('markiert den ersten Eintrag nach dem heutigen Datum als nächsten', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2027-01-01T00:00:00Z'));
    render(<EreignisListe />);
    const erster = EREIGNISSE.find((e) => maximumUtcMs(e) > Date.parse('2027-01-01T00:00:00Z'))!;
    const markiert = document.querySelectorAll('[aria-current="true"]');
    expect(markiert).toHaveLength(1);
    expect(screen.getByText(erster.sichtbar.de).closest('li')).toBe(markiert[0]);
    expect(within(markiert[0] as HTMLElement).getByText('nächste')).toBeTruthy();
    expect(screen.getAllByText('nächste')).toHaveLength(1);
  });

  it('ein Klick auf die Zeile startet; breit bleibt das Werkzeug offen und die Zeile ist markiert', () => {
    useWerkzeug.getState().oeffnen('ereignisse');
    render(<EreignisListe />);
    const e = EREIGNISSE.find((x) => x.kennung === 'sofi-2027-08-02')!;
    const zeile = screen.getByText(e.sichtbar.de).closest('button')!;
    expect(zeile.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(zeile);
    expect(useStore.getState().ui.ereignis).toBeNull();
    act(() => { blendeSofort(); });
    expect(useStore.getState().ui.ereignis?.kennung).toBe('sofi-2027-08-02');
    expect(zeile.getAttribute('aria-pressed')).toBe('true');
    expect(useWerkzeug.getState().offen).toBe('ereignisse');
  });

  it('gibt im Kompaktmodus nach dem Klick das Bild frei', () => {
    vi.stubGlobal('matchMedia', (abfrage: string) => ({ matches: abfrage === SCHMAL_ABFRAGE, media: abfrage }));
    useWerkzeug.getState().oeffnen('ereignisse');
    render(<EreignisListe />);
    fireEvent.click(screen.getAllByRole('button')[0]!);
    expect(useWerkzeug.getState().offen).toBeNull();
  });

  it('hebt ein schon laufendes Ereignis hervor', () => {
    starteEreignis('mofi-2026-03-03');
    render(<EreignisListe />);
    expect(screen.getAllByRole('button').filter((k) => k.getAttribute('aria-pressed') === 'true')).toHaveLength(1);
  });

  it('verlinkt die Webseite je Sprache', () => {
    render(<EreignisListe />);
    const de = screen.getByRole('link', { name: 'Liste als Webseite' });
    expect(de.getAttribute('href')).toBe(`${import.meta.env.BASE_URL}ereignisse/de/`);
    act(() => { setSprache('en'); useStore.getState().setUi({ language: 'en' }); });
    const en = screen.getByRole('link', { name: 'List as a web page' });
    expect(en.getAttribute('href')).toBe(`${import.meta.env.BASE_URL}ereignisse/en/`);
  });

  it('Jahresüberschriften stehen außerhalb der Listeneinträge, je Jahr eine eigene Liste', () => {
    render(<EreignisListe />);
    const ueberschriften = screen.getAllByRole('heading', { level: 3 });
    for (const h of ueberschriften) {
      expect(h.closest('li')).toBeNull();
      expect(h.nextElementSibling?.tagName).toBe('UL');
    }
  });
});
