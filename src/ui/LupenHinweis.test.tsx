// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { LupenHinweis } from './LupenHinweis';
import { useStore, DEFAULT_STATE } from '../store';

beforeEach(() => { useStore.getState().replaceAll(structuredClone(DEFAULT_STATE)); });

describe('LupenHinweis', () => {
  it('erscheint im Himmel bei Lupe über 1 mit gerundetem Faktor', () => {
    useStore.getState().setCamera({ mode: 'geozentrisch', geo: { ...DEFAULT_STATE.camera.geo, lupe: 12.4 } });
    const { rerender } = render(<LupenHinweis />);
    expect(screen.getByText('Größen überhöht (12×)')).toBeTruthy();
    expect(screen.getByRole('status').textContent).toBe('Größen überhöht (12×)');
    useStore.getState().setCamera({ geo: { ...DEFAULT_STATE.camera.geo, lupe: 1.3 } });
    rerender(<LupenHinweis />);
    expect(screen.getByText('Größen überhöht (1,3×)')).toBeTruthy();
  });
  it('fehlt bei Lupe 1 und außerhalb des Himmels', () => {
    useStore.getState().setCamera({ mode: 'geozentrisch' });
    const { container, rerender } = render(<LupenHinweis />);
    expect(container.textContent).toBe('');
    useStore.getState().setCamera({ mode: 'attached', geo: { ...DEFAULT_STATE.camera.geo, lupe: 12 } });
    rerender(<LupenHinweis />);
    expect(container.textContent).toBe('');
  });
  it('steht mittig neben dem Infotext und weicht dem Suchfeld nach unten', () => {
    useStore.getState().setCamera({ mode: 'geozentrisch', geo: { ...DEFAULT_STATE.camera.geo, lupe: 12 } });
    const breite = window.innerWidth;
    try {
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1400 });
      const { rerender } = render(<LupenHinweis />);
      const hinweis = screen.getByRole('status');
      expect(hinweis.classList).toContain('top-3');
      rerender(<LupenHinweis verdecktPx={402} />);
      expect(hinweis.style.left).toBe('calc(0.5 * (100% - 402px))');
      expect(hinweis.classList).toContain('top-[4.25rem]');
    } finally {
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: breite });
    }
  });
  it('weicht einem Fenster, das er überdecken würde', () => {
    useStore.getState().setCamera({ mode: 'geozentrisch', geo: { ...DEFAULT_STATE.camera.geo, lupe: 12 } });
    const { container } = render(<LupenHinweis verdeckt />);
    expect(container.textContent).toBe('');
  });
});
