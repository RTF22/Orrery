import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useDemo } from './ablauf';

/** Etwas länger als die Blenden `.geht` und `.kommt` in index.css. */
export const BLENDE_MS = 600;

/**
 * Blende der Oberfläche um die Demo: Sie steht, blendet aus (`geht`), ist weg
 * oder blendet ein (`kommt`). Startet die Seite mit der Demo, fehlt sie von
 * Anfang an. Der Fokus kehrt nach der Demo dorthin zurück, wo er war.
 */
export function useDemoBlende(): 'steht' | 'geht' | 'weg' | 'kommt' {
  const laeuft = useDemo((s) => s.laeuft);
  const [weg, setWeg] = useState(laeuft);
  const fokus = useRef<Element | null>(null);

  useLayoutEffect(() => {
    if (laeuft) {
      fokus.current = document.activeElement;
      return;
    }
    const ziel = fokus.current;
    fokus.current = null;
    if (ziel instanceof HTMLElement && ziel !== document.body && ziel.isConnected && document.activeElement === document.body) {
      ziel.focus({ preventScroll: true });
    }
  }, [laeuft]);

  useEffect(() => {
    const uhr = setTimeout(() => { setWeg(laeuft); }, BLENDE_MS);
    return () => { clearTimeout(uhr); };
  }, [laeuft]);

  if (laeuft) return weg ? 'weg' : 'geht';
  return weg ? 'kommt' : 'steht';
}
