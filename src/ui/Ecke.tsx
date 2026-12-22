import { useStore } from '../store';
import { t } from './i18n';
import { Symbol } from './Symbol';
import { useInfoKarte, startReiter } from './infokarte/zustand';
import { grobJetzt, laeuftAlsApp } from './infokarte/geraet';
import { useWerkzeug, werkzeugKnopfId, WERKZEUGFENSTER_ID } from './werkzeug';

const KNOPF = 'grid min-h-8 min-w-9.5 place-items-center rounded-full px-2.5 hover:bg-white/10 hover:text-schrift';

/** Ecke oben rechts: Sprache, „Teilen und speichern“, Info und Hilfe. */
export function Ecke(): React.JSX.Element {
  const language = useStore((s) => s.ui.language);
  const setUi = useStore((s) => s.setUi);
  const offen = useWerkzeug((s) => s.offen === 'teilen');
  const kippen = useWerkzeug((s) => s.kippen);
  const oeffnen = useInfoKarte((s) => s.oeffnen);
  // Ein Sprachcode ist kein übersetzbarer Text und steht nicht in den Sprachdateien.
  const code = language.toUpperCase();
  return (
    <div className="ecke glas pointer-events-auto text-sm text-leise">
      <button
        type="button"
        aria-label={`${t('shortcuts.language')}: ${code}`}
        title={`${t('shortcuts.language')} (L)`}
        onClick={() => { setUi({ language: language === 'de' ? 'en' : 'de' }); }}
        className={KNOPF}
      >
        {code}
      </button>
      <button
        id={werkzeugKnopfId('teilen')}
        type="button"
        aria-label={t('werkzeug.teilen')}
        title={t('werkzeug.teilen')}
        aria-expanded={offen}
        aria-controls={offen ? WERKZEUGFENSTER_ID : undefined}
        onClick={() => { kippen('teilen'); }}
        className={`${KNOPF} ${offen ? 'bg-sonne-matt text-sonne' : ''}`}
      >
        <Symbol name="teilen" />
      </button>
      <button
        type="button"
        aria-label={t('infokarte.knopf')}
        title={t('infokarte.knopf')}
        onClick={() => { oeffnen(startReiter(grobJetzt(), laeuftAlsApp())); }}
        className={KNOPF}
      >
        ?
      </button>
    </div>
  );
}
