import { useStore } from '../store';
import { bodenPlan } from '../render/boden/regie';
import { bodenFolgen } from '../render/boden/blick';
import { ansichtWechseln } from './ereignisse/ablauf';
import { bodenstand } from './ereignisse/bodenstand';
import { blenden } from './blende';
import { wenigerBewegung } from './bewegung';
import { useLiveJd } from './info/useLiveJd';
import { t } from './i18n';
import { KNOPF, wahlKnopf } from './stil';

/** Eigener Baustein, damit nur er viermal je Sekunde neu zeichnet; bewusst keine laufende Ansage. */
function Standzeile(): React.JSX.Element {
  useLiveJd();
  const teile = bodenstand(useStore.getState(), window.innerWidth / window.innerHeight, wenigerBewegung());
  return (
    <p className="standzeile m-0 text-leise" data-stand="">
      {teile.map((teil) => <span key={teil}>{teil}</span>)}
    </p>
  );
}

/** Zeile über der Zeitleiste bei einer Sonnenfinsternis: Ansicht wählen, Stand am Himmel, eigener Blick. */
export function Bodenzeile(): React.JSX.Element | null {
  const kennung = useStore((s) => s.ui.ereignis?.kennung ?? null);
  const ansicht = useStore((s) => s.ui.ereignis?.ansicht ?? null);
  const eigen = useStore((s) => (s.ui.ereignis?.blick ?? null) !== null);
  if (kennung === null || bodenPlan(kennung) === null) return null;
  const waehle = (ziel: 'boden' | 'all'): void => { if (ansicht !== ziel) ansichtWechseln(); };
  return (
    <div className="bodenzeile glas pointer-events-auto" data-cinema-control="">
      <div role="group" aria-label={t('boden.ansicht')} className="flex flex-none gap-1">
        {(['boden', 'all'] as const).map((ziel) => (
          <button
            key={ziel}
            type="button"
            aria-pressed={ansicht === ziel}
            title={`${t(`boden.${ziel}`)} (B)`}
            className={`${wahlKnopf(ansicht === ziel)} pointer-coarse:min-h-11`}
            onClick={() => { waehle(ziel); }}
          >
            {t(`boden.${ziel}`)}
          </button>
        ))}
      </div>
      {ansicht === 'boden' && eigen ? (
        <button
          type="button"
          title={t('boden.folgenHinweis')}
          className={`${KNOPF} flex-none pointer-coarse:min-h-11`}
          onClick={() => { blenden(bodenFolgen); }}
        >
          {t('boden.folgen')}
        </button>
      ) : null}
      {ansicht === 'boden' ? <Standzeile /> : null}
    </div>
  );
}
