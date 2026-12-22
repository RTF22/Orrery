import { useEffect } from 'react';
import { blendeGeschlossen, blendeSofort, useBlende } from './blende';

/** Dunkle Fläche über der Szene, unter der Oberfläche. Den Ablauf führt ./blende.ts. */
export function Blende(): React.JSX.Element {
  const phase = useBlende((s) => s.phase);
  // Im verborgenen Tab stocken Uhren und Bilder; der neue Zustand gilt dort sofort.
  useEffect(() => {
    const beiWechsel = (): void => { if (document.visibilityState === 'hidden') blendeSofort(); };
    document.addEventListener('visibilitychange', beiWechsel);
    window.addEventListener('pagehide', blendeSofort);
    return () => {
      document.removeEventListener('visibilitychange', beiWechsel);
      window.removeEventListener('pagehide', blendeSofort);
    };
  }, []);
  return (
    <div
      aria-hidden="true"
      data-testid="blende"
      className={`blende ${phase === 'zu' || phase === 'dunkel' ? 'zu' : ''}`}
      onTransitionEnd={(e) => {
        // Ein eben noch endendes Aufhellen meldet sich auch hier.
        if (Number(getComputedStyle(e.currentTarget).opacity) > 0.99) blendeGeschlossen();
      }}
    />
  );
}
