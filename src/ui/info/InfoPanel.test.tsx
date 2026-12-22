// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { InfoPanel } from './InfoPanel';
import { infoOeffnen, useInfoWahl } from './infoWahl';
import { bildmitteZiel, bildmitteZuruecksetzen } from '../bildmitte';
import { useStore, DEFAULT_STATE } from '../../store';
import { setSprache } from '../i18n';
import { fahrtAbbrechen, fahreZuSystem } from '../kamerafahrt';
import { zurueckgesetzt } from '../../store/persist';
import { bodyIndex } from '../../data';
import { J2000 } from '../../sim/time';
import { themaVerfallStarten } from './themaVerfall';
import { useWerkzeug } from '../werkzeug';
import { INFO_PANEL, QUER_ABFRAGE, SCHMAL_ABFRAGE } from './konstanten';

/** Kompaktmodus an, im Hoch- oder Querformat. */
function kompakt(quer = false): void {
  vi.stubGlobal('matchMedia', (abfrage: string) => ({
    matches: abfrage === SCHMAL_ABFRAGE || (quer && abfrage === QUER_ABFRAGE), media: abfrage,
    addEventListener: () => {}, removeEventListener: () => {},
  }));
}

// Der Themenverfall ist ein Store-Abonnement (themaVerfall.ts), das
// app/main.tsx einmal startet; ohne es verfiele hier kein Thema.
let abbestellen: (() => void) | null = null;

beforeEach(() => {
  fahrtAbbrechen();
  useStore.getState().replaceAll(structuredClone(DEFAULT_STATE));
  useInfoWahl.setState({ gewaehlt: true, fokusWunsch: null });
  abbestellen = themaVerfallStarten();
  setSprache('de');
});
afterEach(() => {
  abbestellen?.();
  abbestellen = null;
  setSprache('de');
  vi.unstubAllGlobals();
  useWerkzeug.getState().schliessen();
});

const titel = (name: string): Promise<HTMLElement> => screen.findByRole('heading', { level: 2, name });

describe('InfoPanel', () => {
  // Chromium rollt mit den Pfeiltasten nur, was selbst den Fokus hat oder ihn enthält.
  it('der Rollbereich nimmt den Fokus eines Klicks an', async () => {
    useStore.getState().setCamera({ targetId: 'earth' });
    const { container } = render(<InfoPanel />);
    await titel('Erde');
    expect(container.querySelector<HTMLElement>('.overflow-y-auto')!.getAttribute('tabindex')).toBe('-1');
  });

  it('lädt den Text zum Kameraziel, zeigt Titel, Datenblock, Tabs und Quellen', async () => {
    useStore.getState().setCamera({ targetId: 'earth' });
    render(<InfoPanel />);
    expect(await titel('Erde')).toBeTruthy();
    expect(screen.getByTestId('datenblock')).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Gymnasium', selected: true })).toBeTruthy();
    expect(await screen.findByText(/Astronomischen Einheit/)).toBeTruthy();
    expect(screen.getByRole('link', { name: /Erde: Faktenblatt \(NSSDC\)/ })).toBeTruthy();
    // Die Überschrift der Datei steht nicht noch einmal im Text.
    expect(screen.getAllByRole('heading', { name: 'Erde' })).toHaveLength(1);
  });

  it('Tabs schalten das Niveau, Pfeiltasten wandern', async () => {
    useStore.getState().setCamera({ targetId: 'earth' });
    render(<InfoPanel />);
    await titel('Erde');
    fireEvent.click(screen.getByRole('tab', { name: 'Grundschule' }));
    expect(useStore.getState().ui.info.niveau).toBe('grundschule');
    expect(await titel('Die Erde')).toBeTruthy();
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Grundschule' }), { key: 'ArrowRight' });
    expect(useStore.getState().ui.info.niveau).toBe('gymnasium');
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Gymnasium' }), { key: 'ArrowLeft' });
    expect(useStore.getState().ui.info.niveau).toBe('grundschule');
  });

  it('verknüpft den aktiven Reiter und den Textbereich über aria-controls/aria-labelledby', async () => {
    useStore.getState().setCamera({ targetId: 'earth' });
    render(<InfoPanel />);
    await titel('Erde');
    const aktiverReiter = screen.getByRole('tab', { name: 'Gymnasium', selected: true });
    const tabpanel = screen.getByRole('tabpanel');
    expect(aktiverReiter.getAttribute('aria-controls')).toBe(tabpanel.id);
    expect(tabpanel.getAttribute('aria-labelledby')).toBe(aktiverReiter.id);
  });

  it('Pos1 und Ende springen zum ersten/letzten Reiter und fokussieren ihn', async () => {
    useStore.getState().setCamera({ targetId: 'earth' });
    render(<InfoPanel />);
    await titel('Erde');
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Gymnasium' }), { key: 'End' });
    expect(useStore.getState().ui.info.niveau).toBe('hochschule');
    expect(document.activeElement).toBe(screen.getByRole('tab', { name: 'Hochschule' }));
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Hochschule' }), { key: 'Home' });
    expect(useStore.getState().ui.info.niveau).toBe('grundschule');
    expect(document.activeElement).toBe(screen.getByRole('tab', { name: 'Grundschule' }));
  });

  it('Fokus liegt nach Pfeil rechts auf dem neuen Reiter', async () => {
    useStore.getState().setCamera({ targetId: 'earth' });
    render(<InfoPanel />);
    await titel('Erde');
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Gymnasium' }), { key: 'ArrowRight' });
    expect(document.activeElement).toBe(screen.getByRole('tab', { name: 'Hochschule' }));
  });

  it('Themenverweis wechselt den Text; ein Zielwechsel löscht das Thema', async () => {
    useStore.getState().setCamera({ targetId: 'earth' });
    render(<InfoPanel />);
    fireEvent.click(await screen.findByRole('button', { name: 'Mondfinsternis' }));
    expect(useStore.getState().ui.info.thema).toBe('finsternis');
    expect(await titel('Finsternisse')).toBeTruthy();
    act(() => { useStore.getState().setCamera({ targetId: 'mars' }); });
    expect(useStore.getState().ui.info.thema).toBeNull();
    expect(await titel('Mars')).toBeTruthy();
  });

  it('Wurzel des Objektbaums und Zurücksetzen zeigen das Sonnensystem, obwohl das Ziel wechselt', async () => {
    useStore.getState().setCamera({ targetId: 'mars' });
    render(<InfoPanel />);
    expect(await titel('Mars')).toBeTruthy();
    // Von Hand geöffnet bleibt er auch beim ganzen System stehen.
    act(() => { infoOeffnen(); });
    act(() => { fahreZuSystem(); });
    fahrtAbbrechen();
    expect(useStore.getState().ui.info.thema).toBe('sonnensystem');
    expect(await titel('Das Sonnensystem')).toBeTruthy();
    act(() => { useStore.getState().setCamera({ targetId: 'mars' }); });
    expect(useStore.getState().ui.info.thema).toBeNull();
    expect(await titel('Mars')).toBeTruthy();
    act(() => { useStore.getState().replaceAll(zurueckgesetzt(useStore.getState(), J2000)); infoOeffnen(); });
    expect(useStore.getState().ui.info.thema).toBe('sonnensystem');
    expect(await titel('Das Sonnensystem')).toBeTruthy();
  });

  it('Objektverweis fährt die Kamera und wechselt den Text', async () => {
    useStore.getState().setCamera({ targetId: 'earth' });
    render(<InfoPanel />);
    fireEvent.click(await screen.findByRole('button', { name: 'Mond' }));
    expect(useStore.getState().camera.targetId).toBe('moon');
    expect(await titel('Mond')).toBeTruthy();
    fahrtAbbrechen();
  });

  it('Quellenverweis klappt die Quellen auf und hebt die Karte hervor; ein neuer Text klappt sie zu', async () => {
    useStore.getState().setCamera({ targetId: 'earth' });
    render(<InfoPanel />);
    const verweis = await screen.findByRole('link', { name: 'NSSDC Earth Fact Sheet' });
    const klappe = screen.getByText(/^Quellen \(\d+\)$/).closest('details')!;
    expect(klappe.querySelectorAll('[data-quelle]')).toHaveLength(Number(/\d+/.exec(klappe.textContent!)![0]));
    expect(klappe.open).toBe(false);
    fireEvent.click(verweis);
    expect(klappe.open).toBe(true);
    expect(screen.getByRole('link', { name: /Erde: Faktenblatt \(NSSDC\)/ }).className).toContain('border-sonne');
    act(() => { useStore.getState().setCamera({ targetId: 'mars' }); });
    await titel('Mars');
    expect(klappe.open).toBe(false);
  });

  it('im laufenden Kino zeigt es die Szene mit Standort und Blickziel', async () => {
    useStore.getState().setCinema({ running: true, shuffle: false, nummer: 18 });
    infoOeffnen();
    render(<InfoPanel />);
    expect(await titel('Szene: Mondfinsternis')).toBeTruthy();
    expect(screen.getByText('Standort')).toBeTruthy();
    expect(screen.queryByTestId('datenblock')).toBeNull();
  });

  it('Standort und Blickziel der Szene tragen data-verweis wie die Verweise im Text', async () => {
    // Mondfinsternis: Standort Mond, Blickziel Erde.
    useStore.getState().setCinema({ running: true, shuffle: false, nummer: 18 });
    infoOeffnen();
    render(<InfoPanel />);
    await titel('Szene: Mondfinsternis');
    const kopf = screen.getByText('Standort').closest('dl') as HTMLElement;
    const knoepfe = [...kopf.querySelectorAll('button')].map((b) => [b.textContent, b.getAttribute('data-verweis')]);
    expect(knoepfe).toEqual([['Mond', 'objekt:moon'], ['Erde', 'objekt:earth']]);
  });

  it('der Breitengriff schreibt in den Store; einen Teilungsgriff gibt es nicht mehr', async () => {
    render(<InfoPanel />);
    await titel('Sonne');
    fireEvent.keyDown(screen.getByRole('separator', { name: 'Breite des Infotexts' }), { key: 'ArrowLeft' });
    expect(useStore.getState().ui.info.breiteRem).toBe(25);
    expect(screen.getAllByRole('separator')).toHaveLength(1);
  });

  it('Breite wird auf 60 % der Fensterbreite gekappt', async () => {
    useStore.getState().setInfo({ breiteRem: 100 });
    render(<InfoPanel />);
    await titel('Sonne');
    const aside = document.querySelector('aside.info-panel') as HTMLElement;
    // jsdom-Fensterbreite 1024: floor(1024 · 0,6 / 16) = 38.
    expect(aside.style.width).toBe('38rem');
    const griff = screen.getByRole('separator', { name: 'Breite des Infotexts' });
    expect(griff.getAttribute('aria-valuenow')).toBe('38');
    expect(griff.getAttribute('aria-valuemax')).toBe('38');
  });

  it('Höchstbreite folgt dem Fenster', async () => {
    useStore.getState().setInfo({ breiteRem: 100 });
    render(<InfoPanel />);
    await titel('Sonne');
    const urspruenglich = window.innerWidth;
    try {
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: 640 });
      act(() => { window.dispatchEvent(new Event('resize')); });
      const aside = document.querySelector('aside.info-panel') as HTMLElement;
      // floor(640 · 0,6 / 16) = 24.
      expect(aside.style.width).toBe('24rem');
    } finally {
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: urspruenglich });
    }
  });

  it('schließt mit × und merkt sich das', async () => {
    render(<InfoPanel />);
    await titel('Sonne');
    fireEvent.click(screen.getByRole('button', { name: 'Infotext schließen' }));
    expect(useStore.getState().ui.panels[INFO_PANEL]).toBe(false);
    expect(document.querySelector('aside.info-panel')).toBeNull();
  });

  it('trägt den Streifen in der Farbe des Körpers', async () => {
    useStore.getState().setCamera({ targetId: 'mars' });
    render(<InfoPanel />);
    await titel('Mars');
    const aside = document.querySelector('aside.info-panel') as HTMLElement;
    expect(aside.style.getPropertyValue('--koerperfarbe')).toBe(bodyIndex['mars']!.appearance.color);
    act(() => { useStore.getState().setInfo({ thema: 'ringe' }); });
    expect(aside.style.getPropertyValue('--koerperfarbe')).toBe('var(--color-sonne)');
  });

  it('meldet seinen Platz für die Bildmitte, im Kino und nach dem Schließen nicht', async () => {
    bildmitteZuruecksetzen();
    // jsdom rechnet kein Layout: Die linke Kante liegt bei 624 von 1024 px.
    const kante = vi.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockReturnValue(624);
    try {
      infoOeffnen();
      const { unmount } = render(<InfoPanel />);
      await titel('Sonne');
      expect(bildmitteZiel()).toEqual({ x: -200, y: 0 });
      act(() => { useStore.getState().setCinema({ running: true }); });
      expect(document.querySelector('aside.info-panel')).not.toBeNull();
      expect(bildmitteZiel()).toEqual({ x: 0, y: 0 });
      act(() => { useStore.getState().setCinema({ running: false }); });
      expect(bildmitteZiel()).toEqual({ x: -200, y: 0 });
      unmount();
      expect(bildmitteZiel()).toEqual({ x: 0, y: 0 });
    } finally {
      kante.mockRestore();
    }
  });

  it.each([
    ['Hochformat: unten', false, { x: 0, y: -200 }],
    ['Querformat: links', true, { x: 192, y: 0 }],
  ])('meldet den Bogen im %s', (_name, quer, versatz) => {
    bildmitteZuruecksetzen();
    kompakt(quer);
    // Oberkante bei 368 von 768 px, Breite 384 px.
    const oben = vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockReturnValue(368);
    const breite = vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(384);
    try {
      infoOeffnen();
      const { unmount } = render(<InfoPanel />);
      expect(bildmitteZiel()).toEqual(versatz);
      unmount();
    } finally {
      oben.mockRestore();
      breite.mockRestore();
      useWerkzeug.getState().schliessen();
      vi.unstubAllGlobals();
    }
  });

  it('zeigt englische Texte', async () => {
    useStore.getState().setUi({ language: 'en' });
    setSprache('en');
    useStore.getState().setCamera({ targetId: 'saturn' });
    render(<InfoPanel />);
    expect(await screen.findByText(/second largest/)).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Secondary school' })).toBeTruthy();
  });

  it('ist im Kompaktmodus ein Bogen; Schließen schließt den Bogen und lässt ui.panels.info stehen', async () => {
    kompakt();
    useWerkzeug.getState().kippenInfo();
    render(<InfoPanel />);
    await titel('Sonne');
    const aside = document.querySelector('aside.info-panel') as HTMLElement;
    expect(aside.classList).toContain('bogen');
    expect(screen.queryByRole('separator', { name: 'Breite des Infotexts' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Infotext schließen' }));
    expect(useWerkzeug.getState().infoBogen).toBe(false);
    expect(useStore.getState().ui.panels.info).toBeUndefined();
  });
});
