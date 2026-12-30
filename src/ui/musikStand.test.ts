import { beforeEach, describe, expect, it, vi } from 'vitest';
import { eigenenEntfernen, musikKippen, useMusikStand } from './musikStand';
import { klangEntfernen } from './klangAblage';
import { DEFAULT_STATE, useStore } from '../store';

vi.mock('./klangAblage', async (original) => ({
  ...await original<typeof import('./klangAblage')>(),
  klangEntfernen: vi.fn(),
}));

describe('useMusikStand', () => {
  it('beginnt ohne Musik und ohne laufendes Stück', () => {
    expect(useMusikStand.getState()).toMatchObject({ verfuegbar: false, aktuell: null });
  });
});

describe('musikKippen', () => {
  const ton = () => useStore.getState().ton;
  beforeEach(() => {
    useStore.getState().replaceAll(structuredClone(DEFAULT_STATE));
    useMusikStand.setState({ gesperrt: false });
  });

  it('schaltet hörbare Musik stumm und wieder an', () => {
    musikKippen();
    expect(ton()).toMatchObject({ modus: 'immer', stumm: true });
    musikKippen();
    expect(ton()).toMatchObject({ modus: 'immer', stumm: false });
  });

  it.each(['kino', 'aus'] as const)('macht aus stillem „%s“ hörbare Musik', (modus) => {
    useStore.getState().setTon({ modus });
    musikKippen();
    expect(ton()).toMatchObject({ modus: 'immer', stumm: false });
  });

  it('behält „Nur Kino“ bei laufendem Kino', () => {
    useStore.getState().setTon({ modus: 'kino' });
    useStore.getState().setCinema({ running: true });
    musikKippen();
    musikKippen();
    expect(ton()).toMatchObject({ modus: 'kino', stumm: false });
  });

  it('schaltet nicht ab, was der Browser noch sperrt', () => {
    useMusikStand.setState({ gesperrt: true });
    musikKippen();
    expect(ton()).toMatchObject({ modus: 'immer', stumm: false });
  });
});

describe('eigenenEntfernen', () => {
  const klang = { id: 7, name: 'eigen.mp3', blob: new Blob() };
  beforeEach(() => { useMusikStand.setState({ eigene: [klang] }); });

  it('nimmt den gelöschten Klang aus der Liste', async () => {
    vi.mocked(klangEntfernen).mockResolvedValueOnce();
    await eigenenEntfernen(7);
    expect(useMusikStand.getState().eigene).toEqual([]);
  });

  it('behält den Klang ohne Ablehnung, wenn das Löschen scheitert', async () => {
    vi.mocked(klangEntfernen).mockRejectedValueOnce(new Error('IndexedDB'));
    await expect(eigenenEntfernen(7)).resolves.toBeUndefined();
    expect(useMusikStand.getState().eigene).toEqual([klang]);
  });
});
