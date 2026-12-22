import { useEffect, useRef } from 'react';
import type { FormEvent, KeyboardEvent } from 'react';
import { t } from './i18n';
import { Symbol } from './Symbol';
import { SUCHFELD_ID, WERKZEUGFENSTER_ID, useWerkzeug } from './werkzeug';
import { sucheKoerper } from './suche';
import { fahreZu } from './kamerafahrt';
import { handleShortcut } from './shortcuts/useShortcuts';

/**
 * Suche nach einem Körper: breit neben dem Namenszug, im Kompaktmodus im
 * Werkzeug „Körper“. Fokus oder Tippen öffnet das Werkzeug, dessen Liste der
 * Eingabe folgt; der Fokus bleibt dabei im Feld.
 */
export function Suchfeld(): React.JSX.Element {
  const suche = useWerkzeug((s) => s.suche);
  const suchen = useWerkzeug((s) => s.suchen);
  const offen = useWerkzeug((s) => s.offen === 'koerper');
  const fokusWunsch = useWerkzeug((s) => s.fokusWunsch === 'suche');
  const feld = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!fokusWunsch || feld.current === null) return;
    feld.current.focus({ preventScroll: true });
    feld.current.select();
    useWerkzeug.getState().fokusErfuellt();
  }, [fokusWunsch]);

  const oeffnen = (): void => { if (!offen) suchen(''); };

  // Abschicken statt Tastendruck: Das keydown der Eingabetaste erreicht das
  // Fenster erst nach dem Feld und bräche die eben begonnene Fahrt ab.
  const abschicken = (e: FormEvent): void => {
    e.preventDefault();
    const [erster] = sucheKoerper(suche);
    if (erster === undefined) return;
    // Der Fokus verlässt das Feld: Die Kürzel wirken wieder, am Touchgerät
    // verschwindet die Bildschirmtastatur.
    feld.current?.blur();
    useWerkzeug.getState().schliessen();
    fahreZu(erster);
  };

  // Die globalen Kürzel übergehen Eingabefelder. Escape räumt deshalb hier
  // zuerst Suche und Werkzeug ab und wirkt danach in den üblichen Stufen.
  const taste = (e: KeyboardEvent): void => {
    if (e.key !== 'Escape' || e.defaultPrevented || e.nativeEvent.isComposing) return;
    if (offen) useWerkzeug.getState().schliessen();
    else if (!handleShortcut('Escape')) return;
    e.preventDefault();
  };

  return (
    <form role="search" className="suche glas pointer-events-auto" onSubmit={abschicken}>
      <label htmlFor={SUCHFELD_ID} title={`${t('suche.feld')} (/)`}><Symbol name="suche" /></label>
      <input
        ref={feld}
        id={SUCHFELD_ID}
        type="search"
        value={suche}
        placeholder={t('suche.feld')}
        aria-label={t('suche.feld')}
        aria-controls={offen ? WERKZEUGFENSTER_ID : undefined}
        title={`${t('suche.feld')} (/)`}
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        enterKeyHint="go"
        onFocus={oeffnen}
        onClick={oeffnen}
        onChange={(e) => { suchen(e.target.value); }}
        onKeyDown={taste}
      />
    </form>
  );
}
