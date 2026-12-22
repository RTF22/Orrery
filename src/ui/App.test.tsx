// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, act, within } from '@testing-library/react';
import { App } from './App';
import { useStore, DEFAULT_STATE } from '../store';
import { useWerkzeug, type Werkzeug } from './werkzeug';
import { starteEreignis } from './ereignisse/ablauf';
import { stopCinema } from './cinemaControl';
import { fahrtAbbrechen, fahrtLaeuft } from './kamerafahrt';
import { GROB_ABFRAGE, QUER_ABFRAGE, SCHMAL_ABFRAGE } from './info/konstanten';
import { IDLE_HIDE_SEC } from './idle';
import { useInfoWahl } from './info/infoWahl';
import { useMusikStand } from './musikStand';
import { useInfoKarte } from './infokarte/zustand';
import { useSteuerKarte } from './steuerkarte/zustand';
import { blendeSofort } from './blende';
import { demoStarten, demoTakt, demoVerbinden, demoWecken, demoZuruecksetzen, VORHANG_MAX_MS } from './demo/ablauf';
import { GEHT_MS, KOMMT_MS } from './demo/useDemoBlende';
import { HINWEIS_START_MS } from './demo/hinweis';
import css from '../index.css?raw';
import * as THREE from 'three';
import { createCameraController } from '../render/camera/controller';

/** Fenster, dessen Breite sich im Test ändern lässt. */
function fenster(schmal: boolean): (schmal: boolean) => void {
  let jetzt = schmal;
  const hoerer = new Set<() => void>();
  vi.stubGlobal('matchMedia', (abfrage: string) => ({
    get matches() { return abfrage === SCHMAL_ABFRAGE && jetzt; }, media: abfrage,
    addEventListener: (_: string, f: () => void) => { hoerer.add(f); },
    removeEventListener: (_: string, f: () => void) => { hoerer.delete(f); },
  }));
  return (neu) => { jetzt = neu; act(() => { for (const f of hoerer) f(); }); };
}

/** Kompaktmodus an, auf Wunsch im Querformat. */
function kompakt(quer = false): void {
  vi.stubGlobal('matchMedia', (abfrage: string) => ({
    matches: abfrage === SCHMAL_ABFRAGE || (quer && abfrage === QUER_ABFRAGE), media: abfrage,
    addEventListener: () => {}, removeEventListener: () => {},
  }));
}

beforeEach(() => {
  useStore.getState().replaceAll(structuredClone(DEFAULT_STATE));
  useInfoWahl.setState({ gewaehlt: false, fokusWunsch: null });
  useMusikStand.setState({ verfuegbar: false, aktuell: null });
});
afterEach(() => {
  vi.unstubAllGlobals();
  fahrtAbbrechen();
  useWerkzeug.getState().schliessen();
  useInfoKarte.setState({ offen: false });
  useSteuerKarte.setState({ offen: false });
});

describe('App', () => {
  it('beginnt ohne offenes Werkzeug', () => {
    render(<App />);
    expect(screen.getByRole('navigation', { name: 'Werkzeuge' })).toBeTruthy();
    expect(document.querySelector('.werkzeugfenster')).toBeNull();
  });

  it('beachtet eine früher eingeklappte Seitenspalte nicht mehr', () => {
    useStore.getState().setUi({ panels: { ...DEFAULT_STATE.ui.panels, leiste: false, scale: false } });
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Darstellung' }));
    expect(screen.getByRole('button', { name: 'Kompakt' })).toBeTruthy();
  });

  it('behält das offene Werkzeug beim Wechsel zwischen breit und schmal', () => {
    const stelle = fenster(false);
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Kamera' }));
    const werk = screen.getByRole('region', { name: 'Kamera' });
    stelle(true);
    expect(screen.getByRole('region', { name: 'Kamera' })).toBe(werk);
    expect(useWerkzeug.getState().offen).toBe('kamera');
    stelle(false);
    expect(screen.getByRole('region', { name: 'Kamera' })).toBe(werk);
  });

  it('zeigt breit trotz vorher offenem Infobogen den Infotext nach ui.panels', () => {
    useStore.getState().setUi({ panels: { ...DEFAULT_STATE.ui.panels, info: true } });
    const stelle = fenster(true);
    render(<App />);
    expect(document.querySelector('.info-panel')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Text lesen$/ }));
    expect(document.querySelector('.info-panel.bogen')).not.toBeNull();
    stelle(false);
    expect(document.querySelector('.info-panel')).not.toBeNull();
    expect(document.querySelector('.info-panel.bogen')).toBeNull();
  });

  it('zeigt im Kompaktmodus höchstens einen Bogen und gibt ihm den Platz der Zeit', () => {
    kompakt();
    render(<App />);
    expect(document.querySelector('.zeitleiste')).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Text lesen$/ }));
    expect(document.querySelectorAll('.bogen')).toHaveLength(1);
    expect(document.querySelector('.zeitleiste')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Kino' }));
    expect(document.querySelector('.info-panel')).toBeNull();
    expect(document.querySelectorAll('.bogen')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Schließen' }));
    expect(document.querySelectorAll('.bogen')).toHaveLength(0);
    expect(document.querySelector('.zeitleiste')).not.toBeNull();
  });

  it('lässt ui.panels beim Öffnen des Infobogens unberührt', () => {
    const vorher = structuredClone(useStore.getState().ui.panels);
    kompakt();
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Text lesen$/ }));
    expect(useStore.getState().ui.panels).toEqual(vorher);
  });

  it('führt die Seitenüberschrift auch bei ausgeblendeter Oberfläche und folgt der Sprache', () => {
    useStore.getState().setUi({ hidden: true });
    render(<App />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Orrery – das Sonnensystem in 3D');
    act(() => { useStore.getState().setUi({ language: 'en' }); });
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Orrery – the solar system in 3D');
    act(() => { useStore.getState().setUi({ language: 'de' }); });
  });

  it('zeigt eine offene Info-Karte auch bei ausgeblendeter Oberfläche', () => {
    useStore.getState().setUi({ hidden: true });
    useInfoKarte.setState({ offen: true, reiter: 'ueber' });
    render(<App />);
    expect(screen.getByRole('dialog', { name: 'Orrery' })).toBeTruthy();
  });

  it('legt die UI-Ebene bei offener Info-Karte mit inert still', () => {
    render(<App />);
    const ebene = () => document.querySelector('.ui-ebene');
    expect(ebene()?.hasAttribute('inert')).toBe(false);
    act(() => { useInfoKarte.getState().oeffnen('app'); });
    expect(ebene()?.hasAttribute('inert')).toBe(true);
    act(() => { useInfoKarte.getState().schliessen(); });
    expect(ebene()?.hasAttribute('inert')).toBe(false);
  });

  it('legt die UI-Ebene bei offener Steuerungskarte mit inert still', () => {
    render(<App />);
    const ebene = () => document.querySelector('.ui-ebene');
    expect(ebene()?.hasAttribute('inert')).toBe(false);
    act(() => { useSteuerKarte.getState().oeffnen(); });
    expect(ebene()?.hasAttribute('inert')).toBe(true);
    act(() => { useSteuerKarte.getState().schliessen(); });
    expect(ebene()?.hasAttribute('inert')).toBe(false);
  });

  it('behält denselben Dialogknoten über einen Sichtbarkeitswechsel und gibt den Fokus beim Schließen zurück', () => {
    // Ein externer Knopf steht hier für das auslösende Element (etwa ⓘ):
    // Der echte ⓘ-Knopf läge in der ausblendbaren Ebene und verschwände beim
    // Ausblenden selbst — dann verlöre auch der Test das Ziel der Fokusrückgabe.
    const knopf = document.createElement('button');
    document.body.appendChild(knopf);
    knopf.focus();
    render(<App />);
    act(() => { useInfoKarte.getState().oeffnen('app'); });
    const dialog = screen.getByRole('dialog', { name: 'Orrery' });

    // Die Info-Karte steht an fester Stelle im Baum (App.tsx): Ein Wechsel
    // der ausblendbaren Ebene hängt sie nicht neu ein.
    act(() => { useStore.getState().setUi({ hidden: true }); });
    expect(screen.getByRole('dialog', { name: 'Orrery' })).toBe(dialog);

    act(() => { useStore.getState().setUi({ hidden: false }); });
    expect(screen.getByRole('dialog', { name: 'Orrery' })).toBe(dialog);

    fireEvent.click(screen.getByRole('button', { name: 'Schließen' }));
    expect(document.activeElement).toBe(knopf);
    knopf.remove();
  });

  it('übersetzt eine offene Info-Karte beim Sprachwechsel sofort', () => {
    useInfoKarte.setState({ offen: true, reiter: 'bedienung' });
    render(<App />);
    expect(screen.getByRole('tab', { name: 'Bedienung' })).toBeTruthy();
    act(() => { useStore.getState().setUi({ language: 'en' }); });
    expect(screen.getByRole('tab', { name: 'Controls' })).toBeTruthy();
    act(() => { useStore.getState().setUi({ language: 'de' }); });
    useInfoKarte.setState({ offen: false });
  });

  it('wechselt von der Info-Karte über „Alle Tastenkürzel und Controller“ zur Steuerungskarte und zurück', () => {
    render(<App />);
    const infoKnopf = screen.getByRole('button', { name: 'Info und Hilfe' });
    infoKnopf.focus();
    fireEvent.click(infoKnopf);
    expect(useInfoKarte.getState().offen).toBe(true);

    fireEvent.click(screen.getByRole('tab', { name: 'Bedienung' }));
    fireEvent.click(screen.getByRole('button', { name: 'Alle Tastenkürzel und Controller' }));

    expect(useInfoKarte.getState().offen).toBe(false);
    expect(screen.getByRole('dialog', { name: 'Steuerung' })).toBeTruthy();
    const reiterTastatur = screen.getByRole('tab', { name: 'Tastatur' });
    expect(document.activeElement).toBe(reiterTastatur);

    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(useSteuerKarte.getState().offen).toBe(false);
    expect(document.activeElement).toBe(infoKnopf);
  });

  it('hat „?“ auch im Kompaktmodus in der Ecke', () => {
    kompakt();
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Info und Hilfe' }));
    expect(useInfoKarte.getState().offen).toBe(true);
  });

  // Fix-Runde 1, I2: useIdleHide darf nur einmal laufen (Nebenwirkungen
  // zeigerAus/resumeIfIdle/noteUserInput, siehe idle.ts) — App.tsx reicht
  // seinen Rückgabewert an die Minileiste durch, statt den Hook dort ein
  // zweites Mal aufzurufen. `pointermove` ist innerhalb des isoliert
  // gerenderten App-Baums nur in useIdleHide registriert (Fadenkreuz.tsx
  // hängt außerhalb, in app/main.tsx); ein versehentlicher zweiter
  // useIdleHide-Aufruf verdoppelte diese Registrierung.
  it('hängt den Ruhewächter (useIdleHide) nur einmal ein', () => {
    const addSpy = vi.spyOn(window, 'addEventListener');
    try {
      const { unmount } = render(<App />);
      const anzahl = (ereignis: string): number =>
        addSpy.mock.calls.filter(([name]) => name === ereignis).length;
      expect(anzahl('pointermove')).toBe(1);
      expect(anzahl('wheel')).toBe(1);
      expect(anzahl('touchstart')).toBe(1);
      unmount();
    } finally {
      addSpy.mockRestore();
    }
  });
});

/** Verbleib jeder Funktion der früheren Seitenspalte (Entwurf Gestaltung §6.1), je Werkzeug mit Beschriftung.
 * `fein` nennt, was einen dritten Klick braucht (Aufklappen); alles übrige steht nach dem Öffnen da. */
const VERBLEIB: Readonly<Record<Werkzeug, { name: string; knoepfe?: string[]; schalter?: string[]; regler?: string[]; felder?: string[]; links?: string[]; fein?: string[] }>> = {
  koerper: { name: 'Körper', knoepfe: ['Ganzes System', 'Sonne', 'Saturn', 'Zwergplaneten', 'Jupiter aufklappen'], schalter: ['Neptun anzeigen'] },
  kino: {
    name: 'Kino', knoepfe: ['Kino starten', 'Nächste Szene', 'Marsschleife', 'Nur Kino'],
    schalter: ['Szenen mischen', 'Bei Eingabe anhalten', 'Stumm (M)'], regler: ['Lautstärke'], felder: ['Zufallskeim'],
    fein: ['Nur Kino', 'Szenen mischen', 'Bei Eingabe anhalten', 'Stumm (M)', 'Lautstärke', 'Zufallskeim'],
  },
  ereignisse: { name: 'Ereignisse', links: ['Liste als Webseite'] },
  kamera: {
    name: 'Kamera', regler: ['Abstand'],
    knoepfe: ['Frei', 'Geheftet', 'Verfolgung', 'Flug', 'Von der Erde', 'Kinofahrt', 'Draufsicht', 'Seitenansicht', 'Von der Sonne', 'Zur Sonne'],
  },
  darstellung: {
    name: 'Darstellung', knoepfe: ['Realistisch', 'Schaubild', 'Kompakt'],
    schalter: ['Bahnlinien', 'Beschriftungen', 'Marker', 'Gürtel', 'Milchstraße', 'Wolken', 'Schatten', 'Leuchten'],
    regler: ['Körpergröße', 'Bahnabstände', 'Sonne dämpfen', 'Helligkeit', 'Lichtabfall', 'Nachtseite', 'Distanzausgleich'],
    fein: ['Körpergröße', 'Bahnabstände', 'Sonne dämpfen', 'Helligkeit', 'Lichtabfall', 'Nachtseite', 'Distanzausgleich'],
  },
  teilen: {
    name: 'Teilen und speichern', schalter: ['Sitzung merken'], felder: ['Name der Ansicht'],
    knoepfe: ['Link kopieren', 'Einbetten', 'Zurücksetzen', 'Speichern', 'Exportieren', 'Importieren'],
  },
};

describe('jede Funktion ist erreichbar', () => {
  beforeEach(() => { useMusikStand.setState({ verfuegbar: true }); });

  it.each(Object.entries(VERBLEIB))('Werkzeug %s', (_, w) => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: w.name }));
    const f = within(screen.getByRole('region', { name: w.name }));
    const pruefe = (n: string, e: HTMLElement): void => {
      expect([n, e.closest('details') !== null]).toEqual([n, w.fein?.includes(n) ?? false]);
    };
    // hidden: Zugeklapptes unter „Feineinstellung“ und „Mehr“ gehört dazu.
    for (const n of w.knoepfe ?? []) pruefe(n, f.getByRole('button', { name: n, hidden: true }));
    for (const n of w.schalter ?? []) pruefe(n, f.getByRole('switch', { name: n, hidden: true }));
    for (const n of w.regler ?? []) pruefe(n, f.getByRole('slider', { name: n, hidden: true }));
    for (const n of w.felder ?? []) pruefe(n, f.getByLabelText(n));
    for (const n of w.links ?? []) pruefe(n, f.getByRole('link', { name: n }));
  });

  it('außerhalb der Werkzeuge: Zeit, Sprache, Hilfe und Infotext', () => {
    useStore.getState().setInfo({ thema: 'sonnensystem' });
    render(<App />);
    for (const n of ['Pause', 'Sprache umschalten: DE', 'Info und Hilfe', 'Das Sonnensystem: Text lesen']) {
      expect(screen.getByRole('button', { name: n })).toBeTruthy();
    }
    expect(screen.getByRole('slider', { name: 'Geschwindigkeit' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Das Sonnensystem: Text lesen' }));
    expect(screen.getByRole('button', { name: 'Infotext schließen' })).toBeTruthy();
    // Neben dem offenen Infotext ist es bei 1024 px eng: Der Rest steht einen Klick tiefer.
    fireEvent.click(screen.getByRole('button', { name: /^Datum:/ }));
    for (const n of ['Rückwärts', 'Vorwärts', 'Jetzt']) expect(screen.getByRole('button', { name: n })).toBeTruthy();
    expect(screen.getByLabelText('Datum')).toBeTruthy();
  });

  it('am Touchgerät fehlt nur das Einbetten', () => {
    vi.stubGlobal('matchMedia', (abfrage: string) => ({
      matches: abfrage === SCHMAL_ABFRAGE || abfrage === GROB_ABFRAGE, media: abfrage,
      addEventListener: () => {}, removeEventListener: () => {},
    }));
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Teilen und speichern' }));
    const f = within(screen.getByRole('region', { name: 'Teilen und speichern' }));
    expect(f.queryByRole('button', { name: 'Einbetten' })).toBeNull();
    expect(f.getByRole('button', { name: 'Link kopieren' })).toBeTruthy();
  });

  it('von der Erde aus: Himmelsschalter in der Darstellung, Bildwinkel und Lupe in der Kamera', () => {
    useStore.getState().setCamera({ mode: 'geozentrisch' });
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Darstellung' }));
    for (const n of ['Planetenspuren (1 Jahr)', 'Ekliptik', 'Himmelsäquator']) expect(screen.getByRole('switch', { name: n })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Kamera' }));
    expect(screen.getByRole('slider', { name: 'Bildwinkel' })).toBeTruthy();
    expect(screen.getByRole('slider', { name: 'Scheiben vergrößern' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Geheftet' }));
    expect(useStore.getState().camera.mode).toBe('attached');
  });
});

describe('Tasten bei offenem Werkzeug', () => {
  const druecke = (key: string) => { fireEvent.keyDown(document.body, { key }); };
  afterEach(() => { stopCinema(); });

  it('K kippt das Werkzeug Ereignisse und gibt den Fokus zurück', () => {
    render(<App />);
    druecke('k');
    expect(screen.getByRole('region', { name: 'Ereignisse' })).toBeTruthy();
    druecke('k');
    expect(screen.queryByRole('region', { name: 'Ereignisse' })).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Ereignisse' }));
  });

  it('Esc schließt zuerst das Werkzeug, dann Kino, Ereignis und Himmelsansicht', () => {
    starteEreignis('sofi-2027-08-02');
    useStore.setState((s) => ({ camera: { ...s.camera, mode: 'geozentrisch' }, cinema: { ...s.cinema, running: true, pauseOnInput: false } }));
    render(<App />);
    act(() => { useWerkzeug.getState().oeffnen('kamera'); });
    const stand = () => {
      const s = useStore.getState();
      return [useWerkzeug.getState().offen !== null, s.cinema.running, s.ui.ereignis !== null, s.camera.mode === 'geozentrisch'];
    };
    expect(stand()).toEqual([true, true, true, true]);
    druecke('Escape');
    expect(stand()).toEqual([false, true, true, true]);
    druecke('Escape');
    expect(stand()).toEqual([false, false, true, true]);
    druecke('Escape');
    act(() => { blendeSofort(); });
    expect(stand()).toEqual([false, false, false, true]);
    druecke('Escape');
    expect(stand()).toEqual([false, false, false, false]);
  });
});

describe('Fokus beim Öffnen', () => {
  const druecke = (key: string) => { fireEvent.keyDown(document.activeElement ?? document.body, { key }); };
  const offenesFenster = () => document.querySelector('.werkzeugfenster');

  it('liegt nach Klick, Wechsel und K auf dem Fenster', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Kamera' }));
    expect(document.activeElement).toBe(screen.getByRole('region', { name: 'Kamera' }));
    fireEvent.click(screen.getByRole('button', { name: 'Kino' }));
    expect(document.activeElement).toBe(screen.getByRole('region', { name: 'Kino' }));
    druecke('k');
    expect(document.activeElement).toBe(screen.getByRole('region', { name: 'Ereignisse' }));
  });

  it('lässt die Kürzel wirken; Escape schließt und gibt den Fokus zurück', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Kamera' }));
    druecke(' ');
    expect(useStore.getState().time.paused).toBe(true);
    druecke('Escape');
    expect(offenesFenster()).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Kamera' }));
  });

  it('bleibt beim Wiedereinblenden der Oberfläche, wo er ist, folgt aber K', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Ereignisse' }));
    act(() => { useStore.getState().setUi({ hidden: true }); });
    act(() => { useStore.getState().setUi({ hidden: false }); });
    expect(offenesFenster()).not.toBeNull();
    expect(document.activeElement).toBe(document.body);
    act(() => { useStore.getState().setUi({ hidden: true }); });
    druecke('k');
    expect(document.activeElement).toBe(screen.getByRole('region', { name: 'Ereignisse' }));
  });
});

describe('Ereignis und Lupe in Leiste und Hinweiszeile', () => {
  const hinweis = () => screen.queryByRole('button', { name: 'Beenden (Esc)' });
  const beenden = () => screen.queryByRole('button', { name: 'Beenden' });
  const lupe = () => screen.queryByText(/Größen überhöht/);
  const oeffne = (w: Werkzeug) => { act(() => { useWerkzeug.getState().oeffnen(w); }); };
  const mitLupe = () => { useStore.getState().setCamera({ mode: 'geozentrisch', geo: { ...DEFAULT_STATE.camera.geo, lupe: 12 } }); };

  it.each([['breit', null], ['hochkant', false], ['quer', true]])('%s: „Beenden“ steht in der Zeitleiste, bei ausgeblendeter Oberfläche in der Hinweiszeile', (_, quer) => {
    if (quer !== null) kompakt(quer);
    starteEreignis('sofi-2027-08-02');
    render(<App />);
    const pruefe = () => { expect([beenden() !== null, hinweis() !== null]).toEqual([true, false]); };
    pruefe();
    for (const w of ['kamera', 'teilen'] as const) { oeffne(w); pruefe(); }
    act(() => { useWerkzeug.getState().kippenInfo(); });
    pruefe();
    act(() => { useStore.getState().setUi({ hidden: true }); });
    expect([beenden() !== null, hinweis() !== null]).toEqual([false, true]);
  });

  it('hochkant weicht der Lupenhinweis nur dem Teilen-Menü, bei ausgeblendeter Oberfläche nicht', () => {
    kompakt();
    mitLupe();
    render(<App />);
    oeffne('kamera');
    expect(lupe()).not.toBeNull();
    oeffne('teilen');
    expect(lupe()).toBeNull();
    act(() => { useStore.getState().setUi({ hidden: true }); });
    expect(lupe()).not.toBeNull();
  });

  it('quer weicht er auch den Bögen, Infobogen eingeschlossen', () => {
    kompakt(true);
    mitLupe();
    render(<App />);
    oeffne('kamera');
    expect(lupe()).toBeNull();
    act(() => { useWerkzeug.getState().kippenInfo(); });
    expect(lupe()).toBeNull();
    act(() => { useWerkzeug.getState().kippenInfo(); });
    expect(lupe()).not.toBeNull();
  });

  it('breit bleibt er stehen', () => {
    mitLupe();
    render(<App />);
    oeffne('teilen');
    expect(lupe()).not.toBeNull();
  });
});

describe('Escape bei offener Datumswahl', () => {
  it('schließt zuerst die Datumswahl, dann das Werkzeug, dann die Himmelsansicht', () => {
    useStore.getState().setCamera({ mode: 'geozentrisch' });
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Kamera' }));
    fireEvent.click(screen.getByRole('button', { name: /^Datum:/ }));
    const werk = screen.getByRole('region', { name: 'Kamera' });
    fireEvent.keyDown(werk, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Datum wählen' })).toBeNull();
    expect(useWerkzeug.getState().offen).toBe('kamera');
    fireEvent.keyDown(werk, { key: 'Escape' });
    expect(useWerkzeug.getState().offen).toBeNull();
    expect(useStore.getState().camera.mode).toBe('geozentrisch');
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(useStore.getState().camera.mode).not.toBe('geozentrisch');
  });
});

describe('Kino-Ruhe mit offenem Werkzeug', () => {
  afterEach(() => { vi.useRealTimers(); stopCinema(); });

  function ruhe(): void {
    vi.useFakeTimers();
    useStore.getState().setCinema({ running: true, pauseOnInput: false });
    render(<App />);
    act(() => { useWerkzeug.getState().oeffnen('ereignisse'); });
    act(() => { vi.advanceTimersByTime((IDLE_HIDE_SEC + 1) * 1000); });
    expect(document.querySelector('.ui-ebene')).toBeNull();
  }

  it('Escape beendet den Film statt eines unsichtbaren Fensters', () => {
    ruhe();
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(useStore.getState().cinema.running).toBe(false);
    expect(useWerkzeug.getState().offen).toBe('ereignisse');
  });

  it('K zeigt das unsichtbare Fenster, statt es zu schließen', () => {
    ruhe();
    fireEvent.keyDown(document.body, { key: 'k' });
    expect(screen.getByRole('region', { name: 'Ereignisse' })).toBe(document.activeElement);
  });
});

describe('Suche', () => {
  const feld = () => screen.getByRole<HTMLInputElement>('searchbox', { name: 'Körper suchen' });
  const druecke = (key: string) => fireEvent.keyDown(document.activeElement ?? document.body, { key });
  const abschicken = () => { fireEvent.submit(screen.getByRole('search')); };

  it('öffnet beim Klick, nicht beim bloßen Fokus, und behält den Fokus im Feld', () => {
    render(<App />);
    act(() => { feld().focus(); });
    expect(useWerkzeug.getState().offen).toBeNull();
    fireEvent.click(feld());
    expect(screen.getByRole('region', { name: 'Körper' })).toBeTruthy();
    expect(document.activeElement).toBe(feld());
    fireEvent.change(feld(), { target: { value: 'tit' } });
    expect(screen.getByRole('button', { name: 'Titania' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Mars' })).toBeNull();
    expect(document.activeElement).toBe(feld());
  });

  it('Eingabetaste fliegt zum ersten Treffer, leert das Feld und gibt es frei', () => {
    render(<App />);
    act(() => { feld().focus(); });
    fireEvent.change(feld(), { target: { value: 'tit' } });
    abschicken();
    expect(useStore.getState().camera.targetId).toBe('titan');
    expect(feld().value).toBe('');
    expect(useWerkzeug.getState().offen).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Körper' }));
  });

  it('eine gehaltene Eingabetaste löst danach nichts aus', () => {
    render(<App />);
    fireEvent.change(feld(), { target: { value: 'tit' } });
    abschicken();
    const halten = () => fireEvent.keyDown(document.activeElement!, { key: 'Enter', repeat: true });
    // false: verhindert, der Knopf bekommt keinen Klick; die Fahrt läuft weiter.
    expect([halten(), halten()]).toEqual([false, false]);
    expect(fahrtLaeuft()).toBe(true);
    fireEvent.keyUp(document.activeElement!, { key: 'Enter' });
    expect(fireEvent.keyDown(document.activeElement!, { key: 'Enter' })).toBe(true);
    expect(fahrtLaeuft()).toBe(false);
  });

  it('Eingabetaste ohne Treffer lässt Ziel und Eingabe stehen', () => {
    render(<App />);
    fireEvent.change(feld(), { target: { value: 'vulcan' } });
    abschicken();
    expect(useStore.getState().camera.targetId).toBe('sun');
    expect(feld().value).toBe('vulcan');
  });

  it('Escape leert, schließt und gibt den Fokus frei; danach wirken Stufen und Kürzel', () => {
    useStore.getState().setCamera({ mode: 'geozentrisch' });
    render(<App />);
    act(() => { feld().focus(); });
    fireEvent.change(feld(), { target: { value: 'mars' } });
    druecke('Escape');
    expect(feld().value).toBe('');
    expect(useWerkzeug.getState().offen).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Körper' }));
    expect(useStore.getState().camera.mode).toBe('geozentrisch');
    druecke('Escape');
    expect(useStore.getState().camera.mode).toBe('attached');
    druecke('/');
    expect(document.activeElement).toBe(feld());
    druecke('Escape');
    druecke('k');
    expect(useWerkzeug.getState().offen).toBe('ereignisse');
  });

  it('Escape im nur fokussierten Feld gibt allein den Fokus frei', () => {
    useStore.getState().setCamera({ mode: 'geozentrisch' });
    render(<App />);
    act(() => { feld().focus(); });
    druecke('Escape');
    expect(document.activeElement).toBe(document.body);
    expect(useStore.getState().camera.mode).toBe('geozentrisch');
  });

  it.each([['breit', false], ['kompakt', true]])('„/“ springt hinein, ohne selbst getippt zu werden (%s)', (_, schmal) => {
    if (schmal) kompakt();
    render(<App />);
    // false: Das Ereignis wurde verhindert.
    expect(druecke('/')).toBe(false);
    expect(document.activeElement).toBe(feld());
    expect(useWerkzeug.getState().offen).toBe('koerper');
    // Im Feld selbst ist „/“ ein gewöhnliches Zeichen.
    expect(druecke('/')).toBe(true);
  });

  it('steht kompakt nur im Werkzeug „Körper“, das ohne „/“ den Fokus auf sich zieht', () => {
    kompakt();
    render(<App />);
    expect(screen.queryByRole('searchbox')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Körper' }));
    expect(document.activeElement).toBe(screen.getByRole('region', { name: 'Körper' }));
    act(() => { feld().focus(); });
    druecke('Escape');
    expect(screen.queryByRole('searchbox')).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Körper' }));
  });

  it('eine andere Wahl in der Leiste verwirft die Eingabe', () => {
    render(<App />);
    fireEvent.change(feld(), { target: { value: 'mars' } });
    fireEvent.click(screen.getByRole('button', { name: 'Kamera' }));
    expect(feld().value).toBe('');
  });
});

describe('Demo', () => {
  beforeEach(() => { vi.useFakeTimers(); demoZuruecksetzen(); });
  afterEach(() => { demoZuruecksetzen(); vi.useRealTimers(); });
  const ebene = (): HTMLElement => document.querySelector<HTMLElement>('.ui-ebene')!;

  it('blendet die Oberfläche aus, hält sie eingehängt und zeigt sie nach dem Aufwachen wieder', () => {
    render(<App />);
    act(() => { useWerkzeug.getState().oeffnen('kino'); });
    const vorher = ebene();
    act(() => { demoStarten({ merken: true }); });
    expect(vorher.className).toContain('geht');
    expect(vorher.hasAttribute('inert')).toBe(true);
    act(() => { vi.advanceTimersByTime(GEHT_MS + 10); });
    expect(vorher.style.display).toBe('none');
    act(() => { demoWecken(); blendeSofort(); });
    expect(ebene()).toBe(vorher);
    expect(vorher.style.display).not.toBe('none');
    expect(vorher.hasAttribute('inert')).toBe(false);
    expect(vorher.className).toContain('kommt');
    expect(useWerkzeug.getState().offen).toBe('kino');
    act(() => { vi.advanceTimersByTime(KOMMT_MS + 10); });
    expect(vorher.className).not.toContain('kommt');
  });

  it('zeigt beim Laden keine Oberfläche, nur Vorhang und Hinweis, und sagt ihn einmal an', () => {
    demoVerbinden(() => false);
    demoStarten({ merken: false });
    render(<App />);
    expect(ebene()?.style.display ?? 'none').toBe('none');
    expect(screen.getByTestId('vorhang').className).not.toContain('auf');
    demoVerbinden(() => true);
    act(() => { demoTakt(0.01); });
    expect(screen.getByTestId('vorhang').className).toContain('auf');
    expect(document.querySelector('.demo-hinweis')!.className).toContain('an');
    expect(document.querySelector('.demo-hinweis')!.textContent).toBe('Klicken oder Taste drücken, um selbst zu steuern');
    const ansage = [...document.querySelectorAll('[role="status"]')].filter((e) => e.textContent!.includes('selbst zu steuern'));
    expect(ansage).toHaveLength(1);
    act(() => { vi.advanceTimersByTime(HINWEIS_START_MS); });
    expect(ansage[0]!.textContent).toBe('');
    // jsdom kennt keine Animationen; React hört dort auf den Namen mit Präfix.
    fireEvent(screen.getByTestId('vorhang'), new Event('webkitAnimationEnd', { bubbles: true }));
    expect(screen.queryByTestId('vorhang')).toBeNull();
  });

  /** Demo über die volle Blende und zurück. */
  const demoDazwischen = (): void => {
    // Ohne gezeigtes Bild hielte sie das für den Start der Seite.
    const s = useStore.getState();
    createCameraController(new THREE.PerspectiveCamera(50, 16 / 9, 0.001, 1e12)).update(s, s.time.jd, 0.016, s.scale);
    act(() => { demoStarten({ merken: true }); });
    act(() => { vi.advanceTimersByTime(GEHT_MS + 10); });
    act(() => { demoTakt(0.01); });
    // Der Ruhewächter zeichnet die versteckte Oberfläche neu, nun mit dem Ziel der Demo.
    act(() => { vi.advanceTimersByTime((IDLE_HIDE_SEC + 1) * 1000); });
    act(() => { demoWecken(); blendeSofort(); });
    act(() => { vi.advanceTimersByTime(KOMMT_MS + 10); });
  };

  it('Infotext behält Stelle und aufgeklappte Quellen, ein neuer Text beginnt oben', () => {
    const scrollTo = vi.fn();
    Element.prototype.scrollTo = scrollTo as never;
    useInfoWahl.setState({ gewaehlt: true });
    render(<App />);
    const quellen = document.querySelector<HTMLDetailsElement>('.info-panel details')!;
    fireEvent.click(quellen.querySelector('summary')!);
    const offen = quellen.open;
    const roller = document.querySelector<HTMLElement>('.info-panel .overflow-y-auto')!;
    roller.scrollTop = 120;
    scrollTo.mockClear();
    demoDazwischen();
    expect(scrollTo).not.toHaveBeenCalled();
    expect(roller.scrollTop).toBe(120);
    expect(quellen.open).toBe(offen);
    act(() => { useStore.getState().setCamera({ targetId: 'mars' }); });
    expect(scrollTo).toHaveBeenCalled();
    Reflect.deleteProperty(Element.prototype, 'scrollTo');
  });

  it('Ereignisliste rollt nur beim Öffnen zur nächsten Finsternis', () => {
    const rolle = vi.fn();
    Element.prototype.scrollIntoView = rolle;
    render(<App />);
    act(() => { useWerkzeug.getState().oeffnen('ereignisse'); });
    expect(rolle).toHaveBeenCalledTimes(1);
    demoDazwischen();
    expect(rolle).toHaveBeenCalledTimes(1);
    Reflect.deleteProperty(Element.prototype, 'scrollIntoView');
  });

  it('gibt den Fokus nach „Demo ansehen“ an den Auslöser der Karte', () => {
    render(<App />);
    const knopf = [...document.querySelectorAll<HTMLElement>('.ecke button')].at(-1)!;
    knopf.focus();
    fireEvent.click(knopf);
    fireEvent.click(screen.getByRole('tab', { name: 'Bedienung' }));
    fireEvent.click(screen.getByRole('button', { name: 'Demo ansehen' }));
    // Der Browser nimmt einem Element in inerter Umgebung den Fokus, jsdom nicht.
    act(() => { (document.activeElement as HTMLElement).blur(); });
    act(() => { vi.advanceTimersByTime(GEHT_MS + 10); });
    act(() => { demoWecken(); blendeSofort(); });
    expect(document.activeElement).toBe(knopf);
  });

  it('ohne Demo gibt es keinen Vorhang', () => {
    render(<App />);
    expect(screen.queryByTestId('vorhang')).toBeNull();
    expect(ebene().className).not.toMatch(/geht|kommt/);
  });
});

it('Vorhang: CSS öffnet ihn nach derselben Höchstdauer wie das Skript', () => {
  expect(css).toMatch(new RegExp(`\\.vorhang \\{[^}]*animation: vorhang-auf 1\\.8s ease-in-out ${VORHANG_MAX_MS / 1000}s forwards`));
  // Firefox hebt den Übergang einer Eigenschaft auf, die zugleich eine Animation führt.
  expect(/\.blende\.zu \{[^}]*animation: blende-weg /.test(css)).toBe(true);
  expect(/@keyframes blende-weg \{[^}]*opacity/.test(css)).toBe(false);
});

it('im Querformat stehen Ansichtswahl und Zeitleiste nebeneinander, damit sie die Sonne nicht verdecken', () => {
  const quer = css.slice(css.indexOf('@media (orientation: landscape)'));
  expect(quer).toMatch(/\.zeitbereich:has\(\.bodenzeile\) \{ flex-direction: row;/);
});
