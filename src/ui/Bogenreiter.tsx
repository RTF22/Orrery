import { t } from './i18n';
import { useBogen } from './bogen';

const REITER = 'pointer-events-auto rounded-lg border px-3 py-2 text-xs font-semibold backdrop-blur-md';

/**
 * Zwei Reiter unten rechts im Kompaktmodus (Entwurf Phase 5 §4.1): Ein Tipp
 * öffnet den Bogen, ein zweiter auf denselben Reiter schließt ihn, der
 * andere Reiter ersetzt ihn. Die Lage regelt `.bogenreiter` in index.css.
 */
export function Bogenreiter(): React.JSX.Element {
  const bogen = useBogen((s) => s.bogen);
  const kippen = useBogen((s) => s.kippen);
  const reiter = (art: 'bedienung' | 'info', schluessel: string): React.JSX.Element => (
    <button
      type="button"
      aria-pressed={bogen === art}
      onClick={() => { kippen(art); }}
      className={`${REITER} ${bogen === art ? 'border-sonne bg-flaeche text-sonne' : 'border-linie bg-flaeche hover:bg-white/10'}`}
    >
      {t(schluessel)}
    </button>
  );
  return (
    <div className="bogenreiter" data-offen={bogen !== null ? 'true' : 'false'}>
      {reiter('bedienung', 'panel.leiste')}
      {reiter('info', 'panel.info')}
    </div>
  );
}
