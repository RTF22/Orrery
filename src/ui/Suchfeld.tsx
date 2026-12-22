import { useEffect, useRef } from 'react';
import type { FormEvent, KeyboardEvent } from 'react';
import { t } from './i18n';
import { Symbol } from './Symbol';
import { SUCHFELD_ID, WERKZEUGFENSTER_ID, useWerkzeug } from './werkzeug';
import { sucheKoerper } from './suche';
import { fahreZu } from './kamerafahrt';

/**
 * Verschluckt die Wiederholungen der noch gehaltenen Eingabetaste, bis sie
 * losgelassen oder neu gedrückt wird: Sie lösten sonst die Schaltfläche aus,
 * auf die der Fokus zurückkehrt, und brächen die Fahrt ab.
 */
function gehalteneEingabetasteVerschlucken(): void {
  const beiTaste = (e: globalThis.KeyboardEvent): void => {
    if (e.key !== 'Enter') return;
    if (e.type === 'keydown' && e.repeat) {
      e.preventDefault();
      e.stopImmediatePropagation();
      return;
    }
    window.removeEventListener('keydown', beiTaste, true);
    window.removeEventListener('keyup', beiTaste, true);
  };
  window.addEventListener('keydown', beiTaste, true);
  window.addEventListener('keyup', beiTaste, true);
}

/**
 * Suche nach einem Körper: breit neben dem Namenszug, im Kompaktmodus im
 * Werkzeug „Körper“. Klick, Tippen oder die Taste / öffnet das Werkzeug, dessen
 * Liste der Eingabe folgt; der Fokus bleibt dabei im Feld. Der Fokus allein
 * öffnet nichts: Er kommt auch beim Durchlaufen mit Tab und bei der Rückkehr
 * ins Browserfenster.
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
    gehalteneEingabetasteVerschlucken();
    useWerkzeug.getState().schliessen();
    fahreZu(erster);
  };

  // Escape räumt Suche und Werkzeug ab und gibt den Fokus frei: Die globalen
  // Kürzel übergehen Eingabefelder und wirken erst danach wieder.
  const taste = (e: KeyboardEvent): void => {
    if (e.key !== 'Escape' || e.defaultPrevented || e.nativeEvent.isComposing) return;
    e.preventDefault();
    feld.current?.blur();
    if (offen) useWerkzeug.getState().schliessen();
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
        onClick={oeffnen}
        onChange={(e) => { suchen(e.target.value); }}
        onKeyDown={taste}
      />
    </form>
  );
}
