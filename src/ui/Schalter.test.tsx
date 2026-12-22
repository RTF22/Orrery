// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { Schalter } from './Schalter';

afterEach(cleanup);

describe('Schalter', () => {
  it.each([[false, true], [true, false]])('meldet bei Stand %s den Wert %s', (an, neu) => {
    const onAendern = vi.fn();
    render(<Schalter an={an} onAendern={onAendern}>Bahnen</Schalter>);
    fireEvent.click(screen.getByRole('switch', { name: 'Bahnen' }));
    expect(onAendern).toHaveBeenCalledWith(neu);
  });

  it('trägt den Stand als aria-checked und die Kennung', () => {
    const { rerender } = render(<Schalter id="bahnen" an={false} onAendern={() => {}}>Bahnen</Schalter>);
    const knopf = screen.getByRole('switch');
    expect(knopf.getAttribute('aria-checked')).toBe('false');
    expect(knopf.getAttribute('type')).toBe('button');
    expect(knopf.id).toBe('bahnen');
    rerender(<Schalter id="bahnen" an onAendern={() => {}}>Bahnen</Schalter>);
    expect(knopf.getAttribute('aria-checked')).toBe('true');
  });
});
