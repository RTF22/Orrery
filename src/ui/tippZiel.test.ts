import { describe, it, expect } from 'vitest';
import { DOPPELTIPP_MS, erstelleTippZiel } from './tippZiel';

describe('erstelleTippZiel', () => {
  function aufbau() {
    const lage = { ms: 0, id: 'mars' as string | null };
    return { lage, tipp: erstelleTippZiel(() => lage.id, () => lage.ms) };
  }

  it.each([null, 'ceres'])('der zweite Tipp eines Doppelklicks behält das Ziel (darunter liegt %s)', (darunter) => {
    const { lage, tipp } = aufbau();
    expect(tipp(100, 100, 'maus')).toBe('mars');
    Object.assign(lage, { ms: DOPPELTIPP_MS, id: darunter });
    expect(tipp(103, 98, 'maus')).toBe('mars');
  });

  it('später oder an anderer Stelle zählt, was dort liegt', () => {
    const { lage, tipp } = aufbau();
    tipp(100, 100, 'maus');
    Object.assign(lage, { ms: DOPPELTIPP_MS + 1, id: 'ceres' });
    expect(tipp(100, 100, 'maus')).toBe('ceres');
    lage.id = null;
    expect(tipp(200, 100, 'maus')).toBeNull();
  });

  it('nach einem Tipp ins Leere entscheidet der nächste neu', () => {
    const { lage, tipp } = aufbau();
    lage.id = null;
    expect(tipp(100, 100, 'finger')).toBeNull();
    lage.id = 'venus';
    expect(tipp(100, 100, 'finger')).toBe('venus');
  });
});
