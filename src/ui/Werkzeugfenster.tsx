import { useEffect, useId, useRef } from 'react';
import type { KeyboardEvent } from 'react';
import { t } from './i18n';
import { Symbol } from './Symbol';
import { SUCHFELD_ID, useWerkzeug, werkzeugKnopfId, WERKZEUGFENSTER_ID } from './werkzeug';
import type { Werkzeug } from './werkzeug';
import { Suchfeld } from './Suchfeld';
import { useSchmal } from './fenster';
import { BodyTree } from './panels/BodyTree';
import { CinemaPanel } from './panels/CinemaPanel';
import { EreignisListe } from './ereignisse/EreignisListe';
import { CameraPanel } from './panels/CameraPanel';
import { ScalePanel } from './panels/ScalePanel';
import { DisplayPanel } from './panels/DisplayPanel';
import { TeilenMenue } from './TeilenMenue';

const INHALT: Readonly<Record<Werkzeug, () => React.JSX.Element>> = {
  koerper: () => <BodyTree />,
  kino: () => <CinemaPanel />,
  ereignisse: () => <EreignisListe />,
  kamera: () => <CameraPanel />,
  darstellung: () => <><ScalePanel /><DisplayPanel /></>,
  teilen: () => <TeilenMenue />,
};

/**
 * Fenster des offenen Werkzeugs: neben der Leiste, im Kompaktmodus als Bogen;
 * „Teilen“ hängt in beiden Fällen unter der Ecke oben rechts.
 */
export function Werkzeugfenster(): React.JSX.Element | null {
  const offen = useWerkzeug((s) => s.offen);
  const schliessen = useWerkzeug((s) => s.schliessen);
  const schmal = useSchmal();
  const titelId = useId();

  // Nach dem Schließen, gleich auf welchem Weg, steht der Fokus wieder auf der
  // Schaltfläche. Ein Wechsel zu einem anderen Werkzeug oder zum Infobogen
  // behält ihn, wo er ist, ebenso das Suchfeld der Kopfzeile.
  const zuletzt = useRef<Werkzeug | null>(null);
  useEffect(() => {
    const vorher = zuletzt.current;
    zuletzt.current = offen;
    if (vorher === null || offen !== null || useWerkzeug.getState().infoBogen) return;
    if (document.activeElement?.id === SUCHFELD_ID) return;
    document.getElementById(werkzeugKnopfId(vorher))?.focus({ preventScroll: true });
  }, [offen]);

  // Das Fenster steht im DOM zuletzt; ohne den Fokus führte Tab erst durch
  // Infopanel, Zeit und Ecke.
  const fenster = useRef<HTMLElement>(null);
  const fokusWunsch = useWerkzeug((s) => s.fokusWunsch);
  useEffect(() => {
    // Den Wunsch „suche“ erfüllt das Suchfeld selbst.
    if (fokusWunsch !== true || fenster.current === null) return;
    fenster.current.focus({ preventScroll: true });
    useWerkzeug.getState().fokusErfuellt();
  }, [fokusWunsch, offen]);

  if (offen === null) return null;

  // Eingabefelder und Regler erreichen die globalen Kürzel nicht
  // (useShortcuts.ts), deshalb behandelt das Fenster Escape selbst.
  const taste = (e: KeyboardEvent): void => {
    if (e.key !== 'Escape' || e.defaultPrevented) return;
    e.preventDefault();
    schliessen();
  };

  return (
    <section
      key={offen}
      ref={fenster}
      tabIndex={-1}
      id={WERKZEUGFENSTER_ID}
      aria-labelledby={titelId}
      onKeyDown={taste}
      data-cinema-control={offen === 'kino' ? '' : undefined}
      className={`werkzeugfenster ${offen === 'teilen' ? 'teilenfenster' : 'bogen'} glas pointer-events-auto text-sm`}
    >
      <header className="flex items-center justify-between py-2 pr-2 pl-4.5">
        <h2 id={titelId} className="m-0 text-[15px] font-semibold">{t(`werkzeug.${offen}`)}</h2>
        <button
          type="button"
          aria-label={t('karte.schliessen')}
          title={`${t('karte.schliessen')} (Esc)`}
          onClick={schliessen}
          className="grid size-9 place-items-center rounded-lg text-leise hover:bg-white/10 hover:text-schrift"
        >
          <Symbol name="schliessen" />
        </button>
      </header>
      {offen === 'koerper' && schmal ? <div className="px-2.5 pb-2"><Suchfeld /></div> : null}
      <div className="flex min-h-0 flex-col gap-4 overflow-y-auto px-2.5 pb-3.5">
        {INHALT[offen]()}
      </div>
    </section>
  );
}
