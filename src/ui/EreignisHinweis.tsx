import { useStore } from '../store';
import { ereignisZuKennung, maximumUtcMs } from '../data/ereignisse';
import { dateToJd } from '../sim/time';
import { t } from './i18n';
import type { Key } from './i18n';
import { formatJd } from './format';
import { beendeEreignis } from './ereignisse/ablauf';

/**
 * Hinweiszeile der Ereignisansicht: Art und Zeit des Maximums (UTC) mit
 * Knopf zum Beenden. Wie der Lupenhinweis außerhalb der ausblendbaren Ebene,
 * damit ein Bildschirmfoto die Finsternis benennt; beide schließen sich aus.
 */
export function EreignisHinweis(): React.JSX.Element | null {
  const kennung = useStore((s) => s.ui.ereignis?.kennung ?? null);
  const e = kennung === null ? undefined : ereignisZuKennung(kennung);
  if (!e) return null;
  const datum = formatJd(dateToJd(new Date(maximumUtcMs(e))));
  return (
    <div role="status" className="pointer-events-none fixed left-1/2 top-3 z-20 flex -translate-x-1/2 items-center gap-2 rounded bg-black/60 px-2 py-1 text-xs text-white/85">
      <span>{t(`ereignis.art.${e.art}` as Key)} · {datum} {t('time.zone')}</span>
      <button
        type="button"
        onClick={beendeEreignis}
        className="pointer-events-auto rounded border border-white/25 px-2 py-0.5 hover:bg-white/10"
      >
        {t('ereignis.beenden')}
      </button>
    </div>
  );
}
