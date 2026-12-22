// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { BodyTree, buildTree, kaskadierendeSichtbarkeit, ZWERGPLANETEN_ZWEIG } from './BodyTree';
import { bodies, bodyIndex } from '../../data/index';
import { useStore, DEFAULT_STATE } from '../../store';
import { fahrtAbbrechen } from '../kamerafahrt';
import { useWerkzeug } from '../werkzeug';
import { SCHMAL_ABFRAGE } from '../info/konstanten';

beforeEach(() => {
  fahrtAbbrechen();
  useWerkzeug.getState().schliessen();
  useStore.getState().replaceAll(structuredClone(DEFAULT_STATE));
});

const PLANETEN = ['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'];
const ZWERGE = ['pluto', 'ceres', 'eris', 'haumea', 'makemake'];

describe('buildTree', () => {
  it('stellt Sonne, Planeten und den Zweig Zwergplaneten auf eine Ebene', () => {
    expect(buildTree(bodies).map((k) => k.id)).toEqual(['sun', ...PLANETEN, ZWERGPLANETEN_ZWEIG]);
  });

  it('lässt die Sonne ohne Kinder, obwohl in den Daten alle Planeten an ihr hängen', () => {
    expect(buildTree(bodies)[0]!.children).toEqual([]);
  });

  it('sammelt die fünf Zwergplaneten in einem Zweig ohne eigenen Körper', () => {
    const zweig = buildTree(bodies).find((k) => k.id === ZWERGPLANETEN_ZWEIG)!;
    expect(zweig.body).toBeNull();
    expect(zweig.children.map((k) => k.id)).toEqual(ZWERGE);
  });

  it('hängt den Mond unter die Erde und Charon unter Pluto', () => {
    const ebene = buildTree(bodies);
    expect(ebene.find((k) => k.id === 'earth')!.children.map((k) => k.id)).toEqual(['moon']);
    const pluto = ebene.find((k) => k.id === ZWERGPLANETEN_ZWEIG)!.children.find((k) => k.id === 'pluto')!;
    expect(pluto.children.map((k) => k.id)).toContain('charon');
  });
});

describe('kaskadierendeSichtbarkeit', () => {
  it('umfasst bei der Sonne nur die Sonne', () => {
    expect(kaskadierendeSichtbarkeit('sun')).toEqual(['sun']);
  });

  it('umfasst beim Zweig Zwergplaneten alle Zwergplaneten samt Monden', () => {
    const erwartet = bodies
      .filter((b) => b.kind === 'dwarf' || (b.parent !== null && bodyIndex[b.parent]?.kind === 'dwarf'))
      .map((b) => b.id);
    expect(erwartet).toContain('charon');
    expect([...kaskadierendeSichtbarkeit(ZWERGPLANETEN_ZWEIG)].sort()).toEqual([...erwartet].sort());
  });

  it('liefert für unbekannte Kennungen nichts', () => {
    expect(kaskadierendeSichtbarkeit('vulcan')).toEqual([]);
  });
});

describe('BodyTree', () => {
  it('zeigt die deutschen Namen', () => {
    render(<BodyTree />);
    expect(screen.getByText('Ganzes System')).toBeTruthy();
    expect(screen.getByText('Merkur')).toBeTruthy();
    expect(screen.getByText('Neptun')).toBeTruthy();
  });

  it('zeigt Sonne und Planeten sofort, den Zweig Zwergplaneten eingeklappt', () => {
    render(<BodyTree />);
    expect(screen.getByText('Sonne')).toBeTruthy();
    expect(screen.getByText('Zwergplaneten')).toBeTruthy();
    expect(screen.queryByText('Pluto')).toBeNull();
  });

  it('gibt der Wurzel weder Auge noch Klappknopf', () => {
    render(<BodyTree />);
    expect(screen.queryByLabelText(/Ganzes System anzeigen/)).toBeNull();
    expect(screen.queryByRole('button', { name: /Ganzes System .*klappen/ })).toBeNull();
  });

  it('fährt beim Klick auf „Ganzes System“ zur Sonne', () => {
    useStore.getState().setCamera({ targetId: 'saturn' });
    render(<BodyTree />);
    fireEvent.click(screen.getByText('Ganzes System'));
    expect(useStore.getState().camera.targetId).toBe('sun');
  });

  it('setzt bei Klick das Kameraziel', () => {
    render(<BodyTree />);
    fireEvent.click(screen.getByText('Saturn'));
    expect(useStore.getState().camera.targetId).toBe('saturn');
  });

  it('heftet beim Klick aus dem freien Modus an', () => {
    render(<BodyTree />);
    fireEvent.click(screen.getByText('Saturn'));
    const { camera } = useStore.getState();
    // Jede Kamerafahrt endet geheftet (Entwurf Klickflächen §6): Der Körper
    // bleibt dort, wo die Kamera ankommt.
    expect(camera.mode).toBe('attached');
    expect(camera.freezeJd).toBeNull();
  });

  it('lässt den gehefteten Modus den Körper weiter mitführen', () => {
    useStore.getState().setCamera({ mode: 'attached' });
    render(<BodyTree />);
    fireEvent.click(screen.getByText('Saturn'));
    const { camera } = useStore.getState();
    expect(camera.mode).toBe('attached');
    expect(camera.freezeJd).toBeNull();
  });

  it('blendet einen Körper über das Auge aus', () => {
    render(<BodyTree />);
    fireEvent.click(screen.getByLabelText(/Neptun anzeigen/));
    expect(useStore.getState().visible.neptune).toBe(false);
  });

  it('blendet über das Auge der Sonne nur die Sonne aus', () => {
    render(<BodyTree />);
    fireEvent.click(screen.getByLabelText('Sonne anzeigen'));
    const { visible } = useStore.getState();
    expect(visible.sun).toBe(false);
    expect(visible.earth).toBeUndefined();
    expect(visible.pluto).toBeUndefined();
  });
});

describe('BodyTree mit Zwergplaneten', () => {
  it('klappt den Zweig über seinen Namen auf', () => {
    render(<BodyTree />);
    fireEvent.click(screen.getByRole('button', { name: 'Zwergplaneten' }));
    expect(screen.getByText('Pluto')).toBeTruthy();
    expect(screen.getByText('Makemake')).toBeTruthy();
  });

  it('blendet über das Auge des Zweigs alle Zwergplaneten samt Monden aus und wieder ein', () => {
    render(<BodyTree />);
    const auge = screen.getByLabelText('Zwergplaneten anzeigen');
    const ids = kaskadierendeSichtbarkeit(ZWERGPLANETEN_ZWEIG);

    fireEvent.click(auge); // ausblenden
    ids.forEach((id) => { expect(useStore.getState().visible[id]).toBe(false); });
    expect(useStore.getState().visible.neptune).toBeUndefined();
    expect(auge.getAttribute('aria-checked')).toBe('false');

    fireEvent.click(auge); // wieder einblenden
    ids.forEach((id) => { expect(useStore.getState().visible[id]).toBeUndefined(); });
    expect(auge.getAttribute('aria-checked')).toBe('true');
  });

  it('gilt als eingeblendet, solange noch ein Zwergplanet sichtbar ist', () => {
    useStore.getState().toggleVisible('ceres');
    render(<BodyTree />);
    expect(screen.getByLabelText('Zwergplaneten anzeigen').getAttribute('aria-checked')).toBe('true');
  });
});

describe('BodyTree mit Monden', () => {
  it('zeigt Mondgruppen zunächst eingeklappt', () => {
    // toBeTruthy()/toBeNull() statt toBeInTheDocument(): jest-dom liegt zwar
    // als Abhängigkeit vor, ist aber in src/test/setup.ts nicht eingebunden,
    // und alle bestehenden Paneltests prüfen Präsenz auf diese Weise.
    render(<BodyTree />);
    expect(screen.getByText('Jupiter')).toBeTruthy();
    expect(screen.queryByText('Europa')).toBeNull();
  });

  it('klappt eine Gruppe auf Klick auf', () => {
    // fireEvent aus @testing-library/react, nicht user-event: Letzteres ist
    // keine Abhängigkeit dieses Projekts, und alle bestehenden Paneltests
    // arbeiten mit fireEvent.
    render(<BodyTree />);
    fireEvent.click(screen.getByRole('button', { name: /Jupiter aufklappen/ }));
    expect(screen.getByText('Europa')).toBeTruthy();
  });

  it('blendet mit dem Planeten auch seine Monde aus', () => {
    expect([...kaskadierendeSichtbarkeit('jupiter')].sort())
      .toEqual(['callisto', 'europa', 'ganymede', 'io', 'jupiter']);
  });

  // Der Test oben prüft nur die reine Funktion. Der tatsächlich verdrahtete
  // Weg — Klick auf das Auge, toggleVisible je Nachkomme, resultierender
  // Store-Zustand — braucht einen echten Verhaltenstest, sonst bliebe ein
  // Fehler wie "die Kaskade toggelt im UI gar nicht" unbemerkt.
  const galileischeMonde = ['io', 'europa', 'ganymede', 'callisto'];

  it('schaltet beim Ausblenden Jupiters über das Auge alle vier Galileischen Monde mit aus', () => {
    render(<BodyTree />);
    fireEvent.click(screen.getByRole('button', { name: /Jupiter aufklappen/ }));
    fireEvent.click(screen.getByLabelText(/Jupiter anzeigen/));

    const { visible } = useStore.getState();
    expect(visible.jupiter).toBe(false);
    galileischeMonde.forEach((id) => { expect(visible[id]).toBe(false); });
  });

  it('macht beim Wiedereinblenden Jupiters alle vier Monde erneut sichtbar', () => {
    render(<BodyTree />);
    fireEvent.click(screen.getByRole('button', { name: /Jupiter aufklappen/ }));
    const auge = screen.getByLabelText(/Jupiter anzeigen/);
    fireEvent.click(auge); // ausblenden
    fireEvent.click(auge); // wieder einblenden

    const { visible } = useStore.getState();
    // toggleVisible entfernt den Schlüssel beim Wiedereinblenden vollständig
    // (siehe store/index.ts) statt ihn auf true zu setzen.
    expect(visible.jupiter).toBeUndefined();
    galileischeMonde.forEach((id) => { expect(visible[id]).toBeUndefined(); });
  });
});

describe('BodyTree im Kompaktmodus', () => {
  it('schließt das Werkzeug nach der Wahl eines Ziels, breit bleibt es offen', () => {
    useWerkzeug.getState().oeffnen('koerper');
    render(<BodyTree />);
    fireEvent.click(screen.getByText('Saturn'));
    expect(useWerkzeug.getState().offen).toBe('koerper');
    vi.stubGlobal('matchMedia', (abfrage: string) => ({ matches: abfrage === SCHMAL_ABFRAGE, media: abfrage }));
    try {
      fireEvent.click(screen.getByText('Mars'));
      expect(useWerkzeug.getState().offen).toBeNull();
      useWerkzeug.getState().oeffnen('koerper');
      fireEvent.click(screen.getByRole('button', { name: 'Ganzes System' }));
      expect(useWerkzeug.getState().offen).toBeNull();
    } finally {
      vi.unstubAllGlobals();
      useWerkzeug.getState().schliessen();
    }
  });
});

describe('BodyTree mit Suche', () => {
  const zeilen = () => screen.getAllByRole('switch').map((e) => e.getAttribute('aria-label'));

  it('zeigt nur die Treffer, danach wieder den Baum mit Aufgeklapptem', () => {
    render(<BodyTree />);
    fireEvent.click(screen.getByRole('button', { name: /Jupiter aufklappen/ }));
    act(() => { useWerkzeug.getState().suchen('tit'); });
    expect(zeilen()).toEqual(['Titan anzeigen', 'Titania anzeigen']);
    expect(screen.queryByRole('button', { name: 'Ganzes System' })).toBeNull();
    expect(screen.getByRole('status').textContent).toBe('2 Körper gefunden');
    act(() => { useWerkzeug.getState().suchen(''); });
    expect(screen.getByRole('button', { name: 'Europa' })).toBeTruthy();
  });

  it('sagt, wenn nichts passt', () => {
    render(<BodyTree />);
    act(() => { useWerkzeug.getState().suchen('vulcan'); });
    expect(screen.getByRole('status').textContent).toBe('Kein Körper heißt so. Versuch es mit „Titan“ oder „Mars“.');
    act(() => { useWerkzeug.getState().suchen(' '); });
    expect(screen.getByRole('status').textContent).toBe('');
  });

  it('das Auge eines Treffers wirkt wie im Baum', () => {
    render(<BodyTree />);
    act(() => { useWerkzeug.getState().suchen('jupiter'); });
    fireEvent.click(screen.getByRole('switch', { name: 'Jupiter anzeigen' }));
    expect(useStore.getState().visible).toMatchObject({ jupiter: false, europa: false });
  });
});
