// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, act, cleanup } from '@testing-library/react';
import { OhneGrafikHinweis } from './OhneGrafikHinweis';
import { useGrafik } from './ohneGrafik';
import { setSprache } from './i18n';
import { useStore, DEFAULT_STATE } from '../store';

beforeEach(() => { useStore.getState().replaceAll(structuredClone(DEFAULT_STATE)); });
afterEach(() => {
  cleanup();
  setSprache('de');
  useGrafik.setState({ fehlt: false });
});

describe('OhneGrafikHinweis', () => {
  it('bleibt mit 3D-Grafik weg', () => {
    const { container } = render(<OhneGrafikHinweis />);
    expect(container.firstChild).toBeNull();
  });

  it('erklärt in der App-Sprache, warum nichts zu sehen ist, und führt zu den Wissensseiten', () => {
    useGrafik.setState({ fehlt: true });
    render(<OhneGrafikHinweis />);
    expect(screen.getByRole('status').textContent).toContain('keine 3D-Grafik (WebGL)');
    const link = screen.getByRole('link', { name: 'Zu den Wissensseiten' });
    expect(link.getAttribute('href')).toBe(`${import.meta.env.BASE_URL}wissen/de/`);
    expect(link.getAttribute('target')).toBe('_blank');
    act(() => { useStore.getState().setUi({ language: 'en' }); });
    expect(screen.getByRole('status').textContent).toContain('no 3D graphics (WebGL)');
    expect(screen.getByRole('link', { name: 'Open the knowledge pages' }).getAttribute('href'))
      .toBe(`${import.meta.env.BASE_URL}wissen/en/`);
  });
});
