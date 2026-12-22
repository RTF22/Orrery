// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { Activity } from 'react';
import { act, render, screen, fireEvent } from '@testing-library/react';
import { ScalePanel } from './ScalePanel';
import { useStore, DEFAULT_STATE } from '../../store';
import { SCALE_PRESETS } from '../../sim/scale';
import { SCENES } from '../../data/scenes';
import { starteEreignis } from '../ereignisse/ablauf';

beforeEach(() => { useStore.getState().replaceAll(structuredClone(DEFAULT_STATE)); });

describe('ScalePanel', () => {
  it('zeigt in der Ereignisansicht nur den Hinweis auf den echten Maßstab', () => {
    starteEreignis('sofi-2027-08-02');
    render(<ScalePanel />);
    expect(screen.getByText('Während der Finsternis gilt der echte Maßstab.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Kompakt' })).toBeNull();
    expect(screen.queryByRole('slider')).toBeNull();
  });

  it('bietet alle drei Presets an', () => {
    render(<ScalePanel />);
    for (const name of ['Realistisch', 'Schaubild', 'Kompakt']) {
      expect(screen.getByRole('button', { name })).toBeTruthy();
    }
  });

  it('merkt sich das gewählte Preset', () => {
    render(<ScalePanel />);
    fireEvent.click(screen.getByRole('button', { name: 'Kompakt' }));
    expect(useStore.getState().scale.preset).toBe('kompakt');
  });

  it('setzt bei realistischem Preset den Exponenten auf 1', async () => {
    render(<ScalePanel />);
    fireEvent.click(screen.getByRole('button', { name: 'Realistisch' }));
    await new Promise((r) => setTimeout(r, 1000)); // Animation abwarten
    expect(useStore.getState().scale.distanceExponent)
      .toBeCloseTo(SCALE_PRESETS.realistisch.distanceExponent, 2);
  });

  it('löst das Preset, sobald ein Regler von Hand bewegt wird', () => {
    render(<ScalePanel />);
    fireEvent.click(screen.getByRole('button', { name: 'Kompakt' }));
    fireEvent.change(screen.getByLabelText(/Körpergröße/), { target: { value: '2' } });
    expect(useStore.getState().scale.preset).toBeNull();
  });

  it('stellt die drei Regler unter „Feineinstellung“', () => {
    render(<ScalePanel />);
    const regler = screen.getAllByRole('slider', { hidden: true });
    expect(regler.map((r) => r.getAttribute('aria-label'))).toEqual(['Körpergröße', 'Bahnabstände', 'Sonne dämpfen']);
    for (const r of regler) expect(r.closest('details')).not.toBeNull();
  });

  it('bringt einen laufenden Übergang beim Schließen des Fensters zu Ende', () => {
    const { unmount } = render(<ScalePanel />);
    fireEvent.click(screen.getByRole('button', { name: 'Realistisch' }));
    unmount();
    expect(useStore.getState().scale).toEqual({ ...SCALE_PRESETS.realistisch, preset: 'realistisch' });
  });

  it('setzt nach der Demo keinen abgeschlossenen Übergang noch einmal durch', () => {
    const panel = (mode: 'visible' | 'hidden'): React.JSX.Element => <Activity mode={mode}><ScalePanel /></Activity>;
    const { rerender } = render(panel('visible'));
    fireEvent.click(screen.getByRole('button', { name: 'Kompakt' }));
    rerender(panel('hidden'));
    expect(useStore.getState().scale.sizeScale).toBe(SCALE_PRESETS.kompakt.sizeScale);
    rerender(panel('visible'));
    act(() => { useStore.getState().setScale({ sizeScale: 5 }); });
    rerender(panel('hidden'));
    expect(useStore.getState().scale.sizeScale).toBe(5);
  });

  it('zeigt in der Himmelsansicht statt Vorgaben und Reglern nur den Grund', () => {
    useStore.getState().setCamera({ mode: 'geozentrisch' });
    render(<ScalePanel />);
    expect(screen.queryByRole('button', { name: 'Kompakt' })).toBeNull();
    expect(screen.queryByRole('slider', { hidden: true })).toBeNull();
    expect(screen.getByText(/Von der Erde aus gilt der Maßstab/)).toBeTruthy();
  });

  it('zeigt auch in einer Himmelsszene des Kinos nur den Grund', () => {
    const nummer = SCENES.findIndex((s) => s.path === 'himmel');
    useStore.getState().setCinema({ nummer, shuffle: false });
    useStore.getState().setCamera({ mode: 'cinema' });
    render(<ScalePanel />);
    expect(screen.getByText(/Von der Erde aus gilt der Maßstab/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Kompakt' })).toBeNull();
  });

  it('zeigt nach dem Verlassen des Himmels wieder alle Regler mit dem alten Maßstab', () => {
    useStore.getState().setCamera({ mode: 'geozentrisch' });
    const { rerender } = render(<ScalePanel />);
    useStore.getState().setCamera({ mode: 'attached' });
    rerender(<ScalePanel />);
    expect(screen.getByRole('button', { name: 'Kompakt' })).toBeTruthy();
  });
});
