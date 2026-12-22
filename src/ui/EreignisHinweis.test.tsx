// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { EreignisHinweis } from './EreignisHinweis';
import { starteEreignis } from './ereignisse/ablauf';
import { useStore, DEFAULT_STATE } from '../store';

beforeEach(() => { useStore.getState().replaceAll(structuredClone(DEFAULT_STATE)); });

describe('EreignisHinweis', () => {
  it('fehlt ohne Ereignis', () => {
    const { container } = render(<EreignisHinweis />);
    expect(container.textContent).toBe('');
  });
  it('zeigt Art und Zeit (UTC) als Status', () => {
    starteEreignis('sofi-2027-08-02');
    render(<EreignisHinweis />);
    const status = screen.getByRole('status');
    expect(status.textContent).toContain('Totale Sonnenfinsternis');
    expect(status.textContent).toContain('2027');
    expect(status.textContent).toContain('(UTC)');
  });
  it('beendet das Ereignis per Knopf', () => {
    starteEreignis('mofi-2026-03-03');
    render(<EreignisHinweis />);
    fireEvent.click(screen.getByRole('button', { name: 'Beenden (Esc)' }));
    expect(useStore.getState().ui.ereignis).toBeNull();
  });
  it('weicht einem Fenster, das er überdecken würde', () => {
    starteEreignis('sofi-2027-08-02');
    const { container } = render(<EreignisHinweis verdeckt />);
    expect(container.textContent).toBe('');
  });
});
