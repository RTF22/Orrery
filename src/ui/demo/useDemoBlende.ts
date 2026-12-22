import { useEffect, useLayoutEffect, useState } from 'react';
import { oberflaecheWegMelden, useDemo } from './ablauf';

/** Etwas länger als die Übergänge `.geht` und `.kommt` in index.css. */
export const GEHT_MS = 600;
export const KOMMT_MS = 1000;

/** Bekommt nach der Demo den Fokus. */
let fokusZiel: Element | null = null;

/** Wer während der Demo den Fokus bekommen sollte, erhält ihn danach; ohne Demo ohne Wirkung. */
export function fokusNachDemo(ziel: HTMLElement): void {
  if (useDemo.getState().laeuft) fokusZiel = ziel;
}

/** Rollstände der Oberfläche: Nicht jeder Browser behält sie bei `display: none`. */
let rollstaende: { el: Element; top: number }[] = [];

function rollstaendeMerken(): void {
  rollstaende = [...document.querySelectorAll('.ui-ebene *')]
    .filter((el) => el.scrollTop > 0).map((el) => ({ el, top: el.scrollTop }));
}

/**
 * Blende der Oberfläche um die Demo: Sie steht, blendet aus (`geht`), ist weg
 * oder blendet ein (`kommt`). Startet die Seite mit der Demo, fehlt sie von
 * Anfang an. Fokus und Rollstände kehren nach der Demo zurück.
 */
export function useDemoBlende(): 'steht' | 'geht' | 'weg' | 'kommt' {
  const laeuft = useDemo((s) => s.laeuft);
  const [weg, setWeg] = useState(laeuft);

  useLayoutEffect(() => {
    if (laeuft) {
      fokusZiel = document.activeElement;
      return;
    }
    for (const { el, top } of rollstaende) el.scrollTop = top;
    rollstaende = [];
    const ziel = fokusZiel;
    fokusZiel = null;
    if (ziel instanceof HTMLElement && ziel !== document.body && ziel.isConnected && document.activeElement === document.body) {
      ziel.focus({ preventScroll: true });
    }
  }, [laeuft]);

  useEffect(() => {
    const uhr = setTimeout(() => {
      if (laeuft) rollstaendeMerken();
      setWeg(laeuft);
    }, laeuft ? GEHT_MS : KOMMT_MS);
    return () => { clearTimeout(uhr); };
  }, [laeuft]);

  useEffect(() => {
    if (laeuft && weg) oberflaecheWegMelden();
  }, [laeuft, weg]);

  if (laeuft) return weg ? 'weg' : 'geht';
  return weg ? 'kommt' : 'steht';
}
