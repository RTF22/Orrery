import { beforeEach, describe, expect, it } from 'vitest';
import { musikKippen, useMusikStand } from './musikStand';
import { DEFAULT_STATE, useStore } from '../store';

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
