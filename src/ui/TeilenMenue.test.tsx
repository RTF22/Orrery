// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { useInfoWahl } from './info/infoWahl';
import { TeilenMenue } from './TeilenMenue';
import { setSprache } from './i18n';
import { useStore, DEFAULT_STATE } from '../store';
import { fromShareable } from '../store/serialize';
import { fragmentAuswerten, einbettCode } from '../store/deeplink';
import { themaVerfallStarten } from './info/themaVerfall';
import { cinemaAktiv, startCinema, stopCinema } from './cinemaControl';
import { GROB_ABFRAGE } from './info/konstanten';
import { SCHLUESSEL_MERKEN, SCHLUESSEL_SITZUNG } from '../store/persist';

/** Ersetzt matchMedia so, dass nur die angegebenen Abfragen zutreffen (wie in ui/infokarte/geraet.test.ts). */
function stubMatchMedia(...zutreffend: string[]): void {
  vi.stubGlobal('matchMedia', (abfrage: string) => ({
    matches: zutreffend.includes(abfrage), media: abfrage,
    addEventListener: () => {}, removeEventListener: () => {},
  }));
}

/** Zustand nach dem Zerlegen eines kopierten oder geteilten Links. */
function zurueckAusLink(link: string): ReturnType<typeof fromShareable> {
  const ergebnis = fragmentAuswerten(link.slice(link.indexOf('#')));
  return fromShareable(ergebnis?.patch ?? {});
}

describe('TeilenMenue: Link kopieren und Zurücksetzen', () => {
  beforeEach(() => {
    useStore.getState().replaceAll(structuredClone(DEFAULT_STATE));
    window.history.replaceState(null, '', '/');
  });
  afterEach(() => {
    Reflect.deleteProperty(navigator, 'clipboard');
    Reflect.deleteProperty(navigator, 'share');
    vi.unstubAllGlobals();
    setSprache('de');
  });

  const mitZwischenablage = (): ReturnType<typeof vi.fn> => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    return writeText;
  };

  /** Attrappe für navigator.share; löst auf oder verwirft je nach Ergebnis. */
  const mitShare = (ergebnis: 'erfolg' | 'abbruch' | 'fehler'): ReturnType<typeof vi.fn> => {
    const share = vi.fn(async () => {
      if (ergebnis === 'erfolg') return Promise.resolve();
      if (ergebnis === 'abbruch') return Promise.reject(new DOMException('Abgebrochen', 'AbortError'));
      return Promise.reject(new Error('nicht verfügbar'));
    });
    Object.defineProperty(navigator, 'share', { value: share, configurable: true });
    return share;
  };

  it('kopiert den Link, meldet „Kopiert" und lässt die Adresszeile sauber', async () => {
    const writeText = mitZwischenablage();
    useStore.getState().setScale({ sizeScale: 3 });
    render(<TeilenMenue />);
    fireEvent.click(screen.getByRole('button', { name: 'Link kopieren' }));
    await waitFor(() => { expect(screen.getByTestId('teilen-meldung').textContent).toBe('Kopiert'); });
    expect(writeText).toHaveBeenCalledTimes(1);
    const link = writeText.mock.calls[0]?.[0] as string;
    expect(link.startsWith(`${window.location.origin}/#date=`)).toBe(true);
    expect(zurueckAusLink(link).scale.sizeScale).toBe(3);
    expect(window.location.hash).toBe('');
  });

  it('lässt Qualitätsstufe und Bedienzustand nicht in den Link', async () => {
    const writeText = mitZwischenablage();
    useStore.setState({ quality: { tier: 'high' } });
    useStore.getState().setUi({ hidden: true });
    render(<TeilenMenue />);
    fireEvent.click(screen.getByRole('button', { name: 'Link kopieren' }));
    await waitFor(() => { expect(writeText).toHaveBeenCalledTimes(1); });
    const link = writeText.mock.calls[0]?.[0] as string;
    const zurueck = zurueckAusLink(link);
    expect(zurueck.quality.tier).toBe('auto');
    expect(zurueck.ui.hidden).toBe(false);
  });

  it('fällt ohne Zwischenablage auf die Adresszeile zurück', async () => {
    render(<TeilenMenue />);
    fireEvent.click(screen.getByRole('button', { name: 'Link kopieren' }));
    await waitFor(() => {
      expect(screen.getByTestId('teilen-meldung').textContent).toBe('Adresse in der Adresszeile kopieren');
    });
    expect(window.location.hash.startsWith('#date=')).toBe(true);
    expect(window.location.hash).toContain('&p=');
  });

  it('teilt an Touchgeräten über navigator.share, ohne die Zwischenablage', async () => {
    stubMatchMedia(GROB_ABFRAGE);
    const writeText = mitZwischenablage();
    const share = mitShare('erfolg');
    render(<TeilenMenue />);
    fireEvent.click(screen.getByRole('button', { name: 'Link kopieren' }));
    await waitFor(() => { expect(share).toHaveBeenCalledTimes(1); });
    const daten = share.mock.calls[0]?.[0] as { url: string; title: string };
    expect(daten.url.startsWith(`${window.location.origin}/#date=`)).toBe(true);
    expect(daten.title).toBe('Orrery');
    expect(writeText).not.toHaveBeenCalled();
  });

  it('bricht der Nutzer die Freigabe ab, bleibt es still (keine Meldung)', async () => {
    stubMatchMedia(GROB_ABFRAGE);
    const writeText = mitZwischenablage();
    mitShare('abbruch');
    render(<TeilenMenue />);
    fireEvent.click(screen.getByRole('button', { name: 'Link kopieren' }));
    await waitFor(() => { expect(navigator.share).toHaveBeenCalledTimes(1); });
    // Kein Timer wartet auf eine Meldung, die nie kommt — eine kurze Wartezeit reicht.
    await new Promise((r) => { setTimeout(r, 10); });
    expect(screen.getByTestId('teilen-meldung').textContent).toBe('');
    expect(writeText).not.toHaveBeenCalled();
  });

  it('scheitert die Freigabe aus anderem Grund, fällt es auf die Zwischenablage zurück', async () => {
    stubMatchMedia(GROB_ABFRAGE);
    const writeText = mitZwischenablage();
    mitShare('fehler');
    render(<TeilenMenue />);
    fireEvent.click(screen.getByRole('button', { name: 'Link kopieren' }));
    await waitFor(() => { expect(screen.getByTestId('teilen-meldung').textContent).toBe('Kopiert'); });
    expect(writeText).toHaveBeenCalledTimes(1);
  });

  it('nutzt am Desktop die Zwischenablage, auch wenn der Browser navigator.share anbietet', async () => {
    stubMatchMedia(); // keine Abfrage trifft zu: grober Zeiger aus
    const writeText = mitZwischenablage();
    const share = mitShare('erfolg');
    render(<TeilenMenue />);
    fireEvent.click(screen.getByRole('button', { name: 'Link kopieren' }));
    await waitFor(() => { expect(writeText).toHaveBeenCalledTimes(1); });
    expect(share).not.toHaveBeenCalled();
  });

  it('blendet die Meldung nach zwei Sekunden aus', async () => {
    mitZwischenablage();
    vi.useFakeTimers();
    try {
      render(<TeilenMenue />);
      // Die Zwischenablage-Attrappe liefert ein Promise; zwei Mikrotask-
      // Umläufe reichen, bis „Kopiert" gesetzt ist (kein echter Timer nötig).
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Link kopieren' }));
        await Promise.resolve();
        await Promise.resolve();
      });
      expect(screen.getByTestId('teilen-meldung').textContent).toBe('Kopiert');
      act(() => { vi.advanceTimersByTime(1999); });
      expect(screen.getByTestId('teilen-meldung').textContent).toBe('Kopiert');
      act(() => { vi.advanceTimersByTime(1); });
      expect(screen.getByTestId('teilen-meldung').textContent).toBe('');
    } finally {
      vi.useRealTimers();
    }
  });

  it('setzt beim Zurücksetzen die aktuelle Zeit', () => {
    const HEUTE = 2461396.5;
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(new Date('2026-12-22T00:00:00Z'));
      useStore.getState().setTime({ jd: 2460000, paused: true });
      render(<TeilenMenue />);
      fireEvent.click(screen.getByRole('button', { name: 'Zurücksetzen' }));
      expect(useStore.getState().time.jd).toBe(HEUTE);
      expect(useStore.getState().time.paused).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it('setzt zurück und behält Sprache und Qualitätsstufe', () => {
    useStore.setState({ quality: { tier: 'high' } });
    useStore.getState().setUi({ language: 'en' });
    useStore.getState().setScale({ sizeScale: 3 });
    useStore.getState().setDisplay({ nightFill: 0.4 });
    useStore.getState().toggleVisible('mars');
    render(<TeilenMenue />);
    useInfoWahl.setState({ gewaehlt: true });
    fireEvent.click(screen.getByRole('button', { name: 'Zurücksetzen' }));
    expect(useInfoWahl.getState().gewaehlt).toBe(false);
    const s = useStore.getState();
    expect(s.display.nightFill).toBe(0.12);
    expect(s.scale.sizeScale).toBe(DEFAULT_STATE.scale.sizeScale);
    expect(s.visible).toEqual({});
    expect(s.ui.language).toBe('en');
    expect(s.quality.tier).toBe('high');
  });
});

describe('TeilenMenue: Einbetten', () => {
  beforeEach(() => {
    useStore.getState().replaceAll(structuredClone(DEFAULT_STATE));
  });
  afterEach(() => {
    Reflect.deleteProperty(navigator, 'clipboard');
    vi.unstubAllGlobals();
    setSprache('de');
  });

  const mitZwischenablage = (
    verhalten: 'erfolg' | 'fehler' = 'erfolg',
  ): ReturnType<typeof vi.fn> => {
    const writeText = vi.fn(async () => {
      if (verhalten === 'fehler') throw new Error('kein Zugriff');
      return Promise.resolve();
    });
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    return writeText;
  };

  it('zeigt den Knopf „Einbetten" am Desktop, direkt nach „Link kopieren"', () => {
    mitZwischenablage();
    render(<TeilenMenue />);
    const knoepfe = screen.getAllByRole('button').map((k) => k.textContent);
    const iLink = knoepfe.indexOf('Link kopieren');
    const iEinbetten = knoepfe.indexOf('Einbetten');
    expect(iEinbetten).toBeGreaterThan(-1);
    expect(iEinbetten).toBe(iLink + 1);
  });

  it('fehlt an Touchgeräten', () => {
    stubMatchMedia(GROB_ABFRAGE);
    mitZwischenablage();
    render(<TeilenMenue />);
    expect(screen.queryByRole('button', { name: 'Einbetten' })).toBeNull();
  });

  it('fehlt, wenn Orrery selbst in einem iframe läuft (ui.eingebettet)', () => {
    const state = structuredClone(DEFAULT_STATE);
    state.ui.eingebettet = true;
    useStore.getState().replaceAll(state);
    mitZwischenablage();
    render(<TeilenMenue />);
    expect(screen.queryByRole('button', { name: 'Einbetten' })).toBeNull();
  });

  it('kopiert beim Klick den iframe-Code in die Zwischenablage und meldet „Einbettcode kopiert"', async () => {
    const writeText = mitZwischenablage();
    useStore.getState().setCamera({ mode: 'attached', targetId: 'mars' });
    render(<TeilenMenue />);
    fireEvent.click(screen.getByRole('button', { name: 'Einbetten' }));
    await waitFor(() => { expect(screen.getByTestId('teilen-meldung').textContent).toBe('Einbettcode kopiert'); });
    expect(writeText).toHaveBeenCalledTimes(1);
    const code = writeText.mock.calls[0]?.[0] as string;
    expect(code).toBe(einbettCode(useStore.getState(), 'Orrery – Sonnensystem in 3D'));
  });

  it('meldet auf Englisch mit dem englischen Titel im Code', async () => {
    const writeText = mitZwischenablage();
    setSprache('en');
    render(<TeilenMenue />);
    fireEvent.click(screen.getByRole('button', { name: 'Embed' }));
    await waitFor(() => { expect(screen.getByTestId('teilen-meldung').textContent).toBe('Embed code copied'); });
    const code = writeText.mock.calls[0]?.[0] as string;
    expect(code).toContain('title="Orrery – Solar System in 3D"');
  });

  it('scheitert die Zwischenablage, meldet den Fehlertext und lässt die Adresszeile unverändert', async () => {
    mitZwischenablage('fehler');
    window.history.replaceState(null, '', '/');
    render(<TeilenMenue />);
    fireEvent.click(screen.getByRole('button', { name: 'Einbetten' }));
    await waitFor(() => {
      expect(screen.getByTestId('teilen-meldung').textContent).toBe('Einbettcode konnte nicht kopiert werden');
    });
    expect(window.location.hash).toBe('');
  });
});

describe('TeilenMenue: Zurücksetzen aus dem Kino', () => {
  let abbestellen: (() => void) | null = null;

  beforeEach(() => {
    stopCinema();
    useStore.getState().replaceAll(structuredClone(DEFAULT_STATE));
    abbestellen = themaVerfallStarten();
  });
  afterEach(() => {
    abbestellen?.();
    abbestellen = null;
    stopCinema();
    setSprache('de');
  });

  it('beendet ein laufendes Kino und zeigt das Sonnensystem, auch wenn es schon gewählt war', () => {
    startCinema();
    // Etwa über den Verweis im Text der Szene systemblick.
    useStore.getState().setInfo({ thema: 'sonnensystem' });
    render(<TeilenMenue />);
    fireEvent.click(screen.getByRole('button', { name: 'Zurücksetzen' }));
    const s = useStore.getState();
    expect(s.cinema.running).toBe(false);
    expect(cinemaAktiv()).toBe(false);
    expect(s.ui.info.thema).toBe('sonnensystem');
  });
});

describe('TeilenMenue: Sitzung merken', () => {
  beforeEach(() => {
    localStorage.clear();
    useStore.getState().replaceAll(structuredClone(DEFAULT_STATE));
  });

  const schalter = (): HTMLElement => screen.getByRole('switch', { name: 'Sitzung merken' });

  it('ist ohne Eintrag an', () => {
    render(<TeilenMenue />);
    expect(schalter().getAttribute('aria-checked')).toBe('true');
  });

  it('Ausschalten schreibt die Präferenz und löscht die gesicherte Sitzung', () => {
    localStorage.setItem(SCHLUESSEL_SITZUNG, '{"time":{"paused":true}}');
    render(<TeilenMenue />);
    fireEvent.click(schalter());
    expect(schalter().getAttribute('aria-checked')).toBe('false');
    expect(localStorage.getItem(SCHLUESSEL_MERKEN)).toBe('0');
    expect(localStorage.getItem(SCHLUESSEL_SITZUNG)).toBeNull();
  });

  it('Einschalten entfernt die Präferenz', () => {
    localStorage.setItem(SCHLUESSEL_MERKEN, '0');
    render(<TeilenMenue />);
    expect(schalter().getAttribute('aria-checked')).toBe('false');
    fireEvent.click(schalter());
    expect(schalter().getAttribute('aria-checked')).toBe('true');
    expect(localStorage.getItem(SCHLUESSEL_MERKEN)).toBeNull();
  });

  it('fehlt eingebettet', () => {
    const eingebettet = structuredClone(DEFAULT_STATE);
    eingebettet.ui.eingebettet = true;
    useStore.getState().replaceAll(eingebettet);
    render(<TeilenMenue />);
    expect(screen.queryByRole('switch', { name: 'Sitzung merken' })).toBeNull();
  });
});
