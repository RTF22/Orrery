import { useStore } from '../store';
import { ereignisZuKennung, maximumUtcMs } from '../data/ereignisse';
import { dateToJd } from '../sim/time';
import { t } from './i18n';
import type { Key } from './i18n';
import { formatJd } from './format';
import { ereignisVerlassen } from './ereignisse/ablauf';

/**
 * Hinweiszeile der Ereignisansicht bei ausgeblendeter Oberfläche: Art und Zeit
 * des Maximums (UTC) mit Knopf zum Beenden, damit ein Bildschirmfoto die
 * Finsternis benennt. Sonst übernimmt das die Zeitleiste (App.tsx).
 */
export function EreignisHinweis(): React.JSX.Element | null {
  const kennung = useStore((s) => s.ui.ereignis?.kennung ?? null);
  const e = kennung === null ? undefined : ereignisZuKennung(kennung);
  if (!e) return null;
  const datum = formatJd(dateToJd(new Date(maximumUtcMs(e))));
  return (
    <div role="status" className="ereignis-hinweis pointer-events-none fixed top-3 left-1/2 z-20 flex w-max max-w-[calc(100vw-1.5rem)] -translate-x-1/2 items-center gap-2 rounded bg-black/60 px-2 py-1 text-xs text-white/85">
      <span>{t(`ereignis.art.${e.art}` as Key)} · {datum} {t('time.zone')}</span>
      <button
        type="button"
        onClick={ereignisVerlassen}
        className="pointer-events-auto rounded border border-(--spur) px-2 py-0.5 hover:bg-white/10 pointer-coarse:min-h-11"
      >
        {t('ereignis.beenden')}
      </button>
    </div>
  );
}
