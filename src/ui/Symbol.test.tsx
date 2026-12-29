// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import { Symbol, SYMBOL_NAMEN } from './Symbol';

afterEach(cleanup);

describe('Symbol', () => {
  it('kennt alle achtzehn Namen', () => {
    expect([...SYMBOL_NAMEN].sort()).toEqual([
      'abspielen', 'anhalten', 'auge', 'augeZu', 'buch', 'darstellung', 'ereignisse', 'kamera', 'kino', 'koerper',
      'rueckwaerts', 'schliessen', 'suche', 'teilen', 'text', 'ton', 'tonAus', 'vorwaerts',
    ]);
  });

  it.each([...SYMBOL_NAMEN])('%s hat Inhalt und bleibt für Vorlesehilfen verborgen', (name) => {
    const { container } = render(<Symbol name={name} />);
    const svg = container.querySelector('svg')!;
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(svg.getAttribute('viewBox')).toBe('0 0 24 24');
    expect(svg.children.length).toBeGreaterThan(0);
  });
});
