import { useEffect } from 'react';
import type { RefObject } from 'react';
import { useInfoWahl } from './infoWahl';

/** Setzt den Fokus auf `ref`, sobald der Wunsch `art` ansteht, und löscht ihn. */
export function useFokusWunsch(art: 'text' | 'knopf', ref: RefObject<HTMLElement | null>, da = true): void {
  const wunsch = useInfoWahl((s) => s.fokusWunsch);
  useEffect(() => {
    if (!da || wunsch !== art || ref.current === null) return;
    ref.current.focus({ preventScroll: true });
    useInfoWahl.setState({ fokusWunsch: null });
  }, [art, da, ref, wunsch]);
}
