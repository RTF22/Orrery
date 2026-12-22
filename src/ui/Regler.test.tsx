// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { Regler } from './Regler';

afterEach(cleanup);

function regler(value: number, min = 0, max = 20): HTMLInputElement {
  render(<Regler min={min} max={max} step={1} value={value} onChange={() => {}} />);
  return screen.getByRole('slider') as HTMLInputElement;
}

const anteil = (e: HTMLInputElement): string => e.style.getPropertyValue('--anteil');

describe('Regler', () => {
  it('gibt den gefüllten Anteil als CSS-Variable weiter', () => {
    expect(anteil(regler(5))).toBe('25%');
  });

  it('rechnet den Anteil ab der unteren Grenze', () => {
    expect(anteil(regler(0.5, 0.35, 0.65))).toBe('50%');
  });

  it.each([[-3, '0%'], [31, '100%']])('begrenzt den Anteil bei %s auf %s', (wert, erwartet) => {
    expect(anteil(regler(wert))).toBe(erwartet);
  });

  it('gibt ohne Spannweite 0 % an', () => {
    expect(anteil(regler(7, 7, 7))).toBe('0%');
  });

  it('meldet Änderungen als Zahl', () => {
    const onChange = vi.fn();
    render(<Regler min={0} max={20} step={1} value={5} onChange={onChange} />);
    fireEvent.change(screen.getByRole('slider'), { target: { value: '8' } });
    expect(onChange).toHaveBeenCalledWith(8);
  });

  it('reicht weitere Attribute und die id durch', () => {
    render(
      <Regler id="lupe" aria-label="Lupe" title="Hinweis" disabled min={0} max={1} step={0.1} value={0} onChange={() => {}} />,
    );
    const e = screen.getByRole('slider', { name: 'Lupe' }) as HTMLInputElement;
    expect([e.id, e.title, e.disabled, e.type, e.step]).toEqual(['lupe', 'Hinweis', true, 'range', '0.1']);
  });
});
