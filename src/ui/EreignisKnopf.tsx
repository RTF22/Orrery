import { t } from './i18n';
import { useEreignisKarte } from './ereignisse/zustand';

/**
 * Runder Knopf neben „?“ oben rechts im Kompaktmodus: öffnet die Ereigniskarte.
 * Gleiche Größe wie HilfeKnopf (44 × 44 px).
 */
export function EreignisKnopf(): React.JSX.Element {
  const oeffnen = useEreignisKarte((s) => s.oeffnen);
  return (
    <button
      type="button"
      aria-label={t('ereignisse.knopf')}
      title={t('ereignisse.knopf')}
      onClick={() => { oeffnen(); }}
      className="ereignisknopf pointer-events-auto fixed right-16 top-3 flex h-11 w-11 items-center justify-center rounded-full border border-linie bg-flaeche text-lg font-semibold text-schrift backdrop-blur-md"
    >
      ◐
    </button>
  );
}
