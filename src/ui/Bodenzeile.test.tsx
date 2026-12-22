// @vitest-environment jsdom
import { beforeEach, afterEach, describe, expect, it } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { useStore, DEFAULT_STATE } from '../store';
import { bodenPlan } from '../render/boden/regie';
import { bildMerken, bodenZoomen } from '../render/boden/blick';
import { gezeigtesBild } from '../render/boden/bild';
import { Bodenzeile } from './Bodenzeile';
import { blendeGeschlossen, blendeSofort } from './blende';
import { bodenstand } from './ereignisse/bodenstand';
import { starteEreignis } from './ereignisse/ablauf';
import { handleShortcut, useShortcuts } from './shortcuts/useShortcuts';
import { setSprache } from './i18n';

const SOFI = 'sofi-2026-08-12';
const plan = bodenPlan(SOFI)!;
const stand = (jd: number): string => {
  useStore.getState().setTime({ jd });
  return bodenstand(useStore.getState(), 1.6, false).join(' · ');
};
const ereignis = () => useStore.getState().ui.ereignis;

beforeEach(() => {
  setSprache('de');
  useStore.getState().replaceAll(structuredClone(DEFAULT_STATE));
  starteEreignis(SOFI);
});
afterEach(() => { blendeSofort(); });

describe('Standzeile', () => {
  it('nennt Phase, Bedeckung, Sonnenstand und Filter', () => {
    expect(stand(plan.kontakte.c1! + 0.002)).toMatch(/^Partielle Phase, \d+ % bedeckt · Sonne \d+° hoch im \S+ · mit Sonnenfilter$/);
    expect(stand(plan.kontakte.max)).toMatch(/^Totalität, 100 % bedeckt · Sonne \d+° hoch im \S+$/);
    expect(stand(plan.kontakte.c2! - 1e-6)).toContain('Partielle Phase, 99 %');
    expect(stand(plan.kontakte.c4! + 1e-4)).toContain('Finsternis vorbei, 0 %');
  });
  it('gibt es auch auf Englisch', () => {
    setSprache('en');
    expect(stand(plan.kontakte.max)).toMatch(/^Totality, 100% covered · Sun \d+° high in the \S+$/);
  });
});

describe('Bodenzeile', () => {
  it('wechselt die Ansicht und zeigt den Stand nur vom Boden aus', () => {
    render(<Bodenzeile />);
    expect(screen.getByRole('button', { name: 'Vom Boden' }).getAttribute('aria-pressed')).toBe('true');
    expect(document.querySelector('[data-stand]')).not.toBeNull();
    expect(screen.queryByRole('status')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Aus dem All' }));
    act(blendeGeschlossen);
    expect(ereignis()?.ansicht).toBe('all');
    expect(document.querySelector('[data-stand]')).toBeNull();
  });
  it('bietet „Kamera folgt“ erst nach eigenem Blick an', () => {
    render(<Bodenzeile />);
    expect(screen.queryByRole('button', { name: 'Kamera folgt' })).toBeNull();
    act(() => {
      const s = useStore.getState();
      bildMerken(gezeigtesBild(s, 1.6, false)!.bild, s.time.jd);
      bodenZoomen(2);
    });
    fireEvent.click(screen.getByRole('button', { name: 'Kamera folgt' }));
    act(blendeGeschlossen);
    expect(ereignis()?.blick).toBeNull();
  });
  it('zeigt den Filter auch bei angehaltener Uhr nach dem Zoomen richtig an', () => {
    useStore.getState().setTime({ paused: true });
    render(<Bodenzeile />);
    act(() => {
      const s = useStore.getState();
      bildMerken(gezeigtesBild(s, 1.6, false)!.bild, s.time.jd);
      bodenZoomen(1.1);
    });
    expect(document.querySelector('[data-stand]')!.textContent).toContain('mit Sonnenfilter');
    act(() => { bodenZoomen(20); });
    expect(document.querySelector('[data-stand]')!.textContent).not.toContain('mit Sonnenfilter');
  });
  it('bietet „Kamera folgt“ auch nach dem Zurückspulen an und gibt den Fokus an die Ansichtswahl', () => {
    act(() => { useStore.setState((s) => ({ time: { ...s.time, jd: plan.kontakte.max } })); });
    render(<Bodenzeile />);
    act(() => { handleShortcut('r'); });
    const folgen = screen.getByRole('button', { name: 'Kamera folgt' });
    folgen.focus();
    fireEvent.click(folgen);
    act(blendeGeschlossen);
    expect(ereignis()?.stopJd).toBe(plan.stopJd);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Vom Boden' }));
  });
  it('fehlt bei Mondfinsternissen', () => {
    starteEreignis('mofi-2026-03-03');
    const { container } = render(<Bodenzeile />);
    expect(container.innerHTML).toBe('');
  });
});

describe('Tasten vom Boden aus', () => {
  it('Pfeile schwenken und lassen Tempo und Ablauf stehen', () => {
    const s = useStore.getState();
    bildMerken(gezeigtesBild(s, 1.6, false)!.bild, s.time.jd);
    const tempo = s.time.rateDaysPerSec;
    expect(handleShortcut('ArrowUp')).toBe(true);
    expect(ereignis()?.blick?.hochDeg).toBeGreaterThan(0);
    expect(useStore.getState().time.rateDaysPerSec).toBe(tempo);
    expect(ereignis()?.stopJd).not.toBeNull();
  });
  it('Pfeile rollen Infotext und Werkzeugfenster, statt zu schwenken', () => {
    const s = useStore.getState();
    bildMerken(gezeigtesBild(s, 1.6, false)!.bild, s.time.jd);
    const Probe = (): React.JSX.Element => {
      useShortcuts();
      return (
        <>
          <section className="info-panel" tabIndex={-1} data-testid="info" />
          <div className="werkzeugfenster" tabIndex={-1} data-testid="fenster" />
        </>
      );
    };
    render(<Probe />);
    for (const id of ['info', 'fenster']) {
      expect(fireEvent.keyDown(screen.getByTestId(id), { key: 'ArrowDown' })).toBe(true);
      expect(ereignis()?.blick).toBeNull();
    }
    expect(fireEvent.keyDown(document.body, { key: 'ArrowDown' })).toBe(false);
    expect(ereignis()?.blick).not.toBeNull();
  });
  it('B wechselt die Ansicht, ohne Sonnenfinsternis bleibt sie frei', () => {
    expect(handleShortcut('b')).toBe(true);
    blendeGeschlossen();
    expect(ereignis()?.ansicht).toBe('all');
    useStore.getState().setUi({ ereignis: null });
    expect(handleShortcut('b')).toBe(false);
    expect(handleShortcut('ArrowUp')).toBe(false);
  });
});
