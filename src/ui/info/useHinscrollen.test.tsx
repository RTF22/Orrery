// @vitest-environment jsdom
import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useHinscrollen } from './useHinscrollen';

afterEach(cleanup);

describe('useHinscrollen', () => {
  const karte = (): { el: HTMLElement; scroll: ReturnType<typeof vi.fn> } => {
    const el = document.createElement('a');
    const scroll = vi.fn();
    el.scrollIntoView = scroll;
    return { el, scroll };
  };

  it('holt die hervorgehobene Karte ins Bild, nur beim eigenen Vorsatz und bei Wechsel', () => {
    const eins = karte();
    const karten = { current: new Map([['eins', eins.el]]) };
    const { rerender } = renderHook(
      ({ h }: { h: string | null }) => { useHinscrollen(karten, h, 'quelle:'); },
      { initialProps: { h: null as string | null } },
    );
    rerender({ h: 'literatur:eins' });
    expect(eins.scroll).not.toHaveBeenCalled();
    rerender({ h: 'quelle:eins' });
    rerender({ h: 'quelle:eins' });
    expect(eins.scroll).toHaveBeenCalledTimes(1);
    expect(eins.scroll).toHaveBeenCalledWith({ block: 'nearest', behavior: 'smooth' });
  });

  it('bleibt ohne passende Karte und ohne scrollIntoView still', () => {
    const karten = { current: new Map<string, HTMLElement>([['ohne', document.createElement('div')]]) };
    expect(() => renderHook(() => { useHinscrollen(karten, 'quelle:ohne', 'quelle:'); })).not.toThrow();
    expect(() => renderHook(() => { useHinscrollen(karten, 'quelle:fehlt', 'quelle:'); })).not.toThrow();
  });
});
