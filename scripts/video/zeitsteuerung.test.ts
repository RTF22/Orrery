import { describe, expect, it, vi } from 'vitest';
import { installiereZeitsteuerung, zeitsteuerungsSkript, type ZeitFenster } from './zeitsteuerung.ts';

function neuesFenster(): ZeitFenster {
  return {
    requestAnimationFrame: () => 0,
    cancelAnimationFrame: () => undefined,
    performance: { now: () => 0 },
  };
}

function bereit(): ZeitFenster & Required<Pick<ZeitFenster, '__aufnahme'>> {
  const f = neuesFenster();
  installiereZeitsteuerung(f);
  return f as ZeitFenster & Required<Pick<ZeitFenster, '__aufnahme'>>;
}

describe('virtuelle Uhr', () => {
  it('rAF-Rückrufe laufen erst bei schritt', () => {
    const f = bereit();
    const cb = vi.fn();
    f.requestAnimationFrame(cb);
    expect(cb).not.toHaveBeenCalled();
    f.__aufnahme.schritt(1000 / 30);
    expect(cb).toHaveBeenCalledTimes(1);
    expect(cb).toHaveBeenCalledWith(1000 + 1000 / 30);
  });

  it('performance.now liefert die virtuelle Zeit', () => {
    const f = bereit();
    expect(f.performance.now()).toBe(1000);
    f.__aufnahme.schritt(10);
    f.__aufnahme.schritt(10);
    expect(f.performance.now()).toBe(1020);
  });

  it('Rückrufe aus einem Schritt laufen erst im nächsten', () => {
    const f = bereit();
    const cb = vi.fn(() => { f.requestAnimationFrame(cb); });
    f.requestAnimationFrame(cb);
    f.__aufnahme.schritt(10);
    expect(cb).toHaveBeenCalledTimes(1);
    f.__aufnahme.schritt(10);
    expect(cb).toHaveBeenCalledTimes(2);
  });

  it('cancelAnimationFrame entfernt einen wartenden Rückruf', () => {
    const f = bereit();
    const cb = vi.fn();
    const h = f.requestAnimationFrame(cb);
    f.cancelAnimationFrame(h);
    expect(f.__aufnahme.schritt(10)).toBe(0);
    expect(cb).not.toHaveBeenCalled();
  });

  it('zeitsteuerungsSkript läuft als Text', () => {
    const f = neuesFenster();
    new Function('window', zeitsteuerungsSkript())(f);
    expect(f.__aufnahme?.jetzt()).toBe(1000);
  });
});
