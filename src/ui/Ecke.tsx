import { useStore } from '../store';
import { t } from './i18n';
import { Symbol } from './Symbol';
import { useInfoKarte, startReiter } from './infokarte/zustand';
import { laeuftAlsApp } from './infokarte/geraet';
import { istGrob } from './info/konstanten';
import { musikKippen, sollSpielen, useMusikStand } from './musikStand';
import { useWerkzeug, werkzeugKnopfId, WERKZEUGFENSTER_ID } from './werkzeug';
import { ausweichTitel } from './info/aktuellerText';
import { kennungAus } from './info/kennung';
import { wissenAdresse, wissenKennung } from './wissen';

const KNOPF = 'grid min-h-8 min-w-9.5 place-items-center rounded-full px-2.5 hover:bg-white/10 hover:text-schrift';

/** Musik an und aus; nur, wenn es Stücke gibt. „An“ heißt: Es ist gerade etwas zu hören. */
function Musikknopf(): React.JSX.Element | null {
  const verfuegbar = useMusikStand((s) => s.verfuegbar);
  const gesperrt = useMusikStand((s) => s.gesperrt);
  const an = useStore((s) => sollSpielen(s.ton, s.cinema.running, true)) && !gesperrt;
  if (!verfuegbar) return null;
  return (
    <button
      type="button"
      role="switch"
      aria-checked={an}
      aria-label={t('musik.titel')}
      title={`${t(an ? 'musik.ausschalten' : 'musik.einschalten')} (M)`}
      // Der Klick schaltet selbst und hält den Film nicht an (app/musik.ts, ui/idle.ts).
      data-musikknopf=""
      data-cinema-control=""
      onClick={musikKippen}
      className={`${KNOPF} ${an ? 'text-sonne' : ''}`}
    >
      <Symbol name={an ? 'ton' : 'tonAus'} />
    </button>
  );
}

/** Ecke oben rechts: Musik, Sprache, „Teilen und speichern“, Wissen, Info und Hilfe. */
export function Ecke(): React.JSX.Element {
  const language = useStore((s) => s.ui.language);
  const setUi = useStore((s) => s.setUi);
  const offen = useWerkzeug((s) => s.offen === 'teilen');
  const kippen = useWerkzeug((s) => s.kippen);
  const oeffnen = useInfoKarte((s) => s.oeffnen);
  // Das Buch führt zur Seite des Gezeigten und nennt sie.
  const wissen = useStore(wissenKennung);
  const wissenName = wissen === null ? t('wissen.knopf') : `${t('wissen.knopf')}: ${ausweichTitel(kennungAus(wissen))}`;
  // Ein Sprachcode ist kein übersetzbarer Text und steht nicht in den Sprachdateien.
  const code = language.toUpperCase();
  return (
    <div className="ecke glas pointer-events-auto text-sm text-leise">
      <Musikknopf />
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
      <a
        href={wissenAdresse(language, wissen)}
        target="_blank"
        rel="noopener"
        aria-label={wissenName}
        title={wissenName}
        className={KNOPF}
      >
        <Symbol name="buch" />
      </a>
      <button
        type="button"
        aria-label={t('infokarte.knopf')}
        title={t('infokarte.knopf')}
        onClick={() => { oeffnen(startReiter(istGrob(), laeuftAlsApp())); }}
        className={KNOPF}
      >
        ?
      </button>
    </div>
  );
}
