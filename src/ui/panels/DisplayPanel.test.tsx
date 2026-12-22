// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { DisplayPanel } from './DisplayPanel';
import { useStore, DEFAULT_STATE } from '../../store';

describe('DisplayPanel: Milchstraße', () => {
  beforeEach(() => {
    localStorage.clear();
    useStore.getState().replaceAll(structuredClone(DEFAULT_STATE));
  });

  it('zeigt den Schalter an und schaltet display.milchstrasse', () => {
    render(<DisplayPanel />);
    const schalter = screen.getByRole('switch', { name: 'Milchstraße' });
    expect(schalter.getAttribute('aria-checked')).toBe('true');
    fireEvent.click(schalter);
    expect(useStore.getState().display.milchstrasse).toBe(false);
  });
});

describe('DisplayPanel: Wolken', () => {
  beforeEach(() => {
    localStorage.clear();
    useStore.getState().replaceAll(structuredClone(DEFAULT_STATE));
  });

  it('zeigt den Schalter nach der Milchstraße, an, und schaltet display.wolken', () => {
    render(<DisplayPanel />);
    const namen = screen.getAllByRole('switch').map((k) => k.textContent);
    expect(namen.indexOf('Wolken')).toBe(namen.indexOf('Milchstraße') + 1);
    const schalter = screen.getByRole('switch', { name: 'Wolken' });
    expect(schalter.getAttribute('aria-checked')).toBe('true');
    fireEvent.click(schalter);
    expect(useStore.getState().display.wolken).toBe(false);
  });
});

describe('DisplayPanel: Himmelsschalter', () => {
  beforeEach(() => {
    localStorage.clear();
    useStore.getState().replaceAll(structuredClone(DEFAULT_STATE));
  });

  it('zeigt die Himmelsschalter nur in der Himmelsansicht', () => {
    const { unmount } = render(<DisplayPanel />);
    expect(screen.queryByRole('switch', { name: 'Planetenspuren (1 Jahr)' })).toBeNull();
    unmount();
    useStore.getState().setCamera({ mode: 'geozentrisch' });
    render(<DisplayPanel />);
    fireEvent.click(screen.getByRole('switch', { name: 'Planetenspuren (1 Jahr)' }));
    expect(useStore.getState().display.spuren).toBe(false);
    expect(screen.getByRole('switch', { name: 'Himmelsäquator' }).getAttribute('aria-checked')).toBe('false');
  });
});

describe('DisplayPanel: Lichtregler', () => {
  it('stehen alle vier unter „Feineinstellung“, die Schalter davor', () => {
    useStore.getState().replaceAll(structuredClone(DEFAULT_STATE));
    render(<DisplayPanel />);
    const regler = screen.getAllByRole('slider', { hidden: true });
    expect(regler.map((r) => r.getAttribute('aria-label'))).toEqual(['Helligkeit', 'Lichtabfall', 'Nachtseite', 'Distanzausgleich']);
    for (const r of regler) expect(r.closest('details')).not.toBeNull();
    for (const s of screen.getAllByRole('switch')) expect(s.closest('details')).toBeNull();
    fireEvent.change(regler[2]!, { target: { value: '0.3' } });
    expect(useStore.getState().display.nightFill).toBe(0.3);
  });
});
