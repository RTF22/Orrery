import { useStore } from '../store';
import { ereignisZuKennung, maximumUtcMs } from '../data/ereignisse';
import { dateToJd } from '../sim/time';
import { t } from './i18n';
import type { Key } from './i18n';
import { formatJd } from './format';
import { beendeEreignis } from './ereignisse/ablauf';
import { useSchmal } from './fenster';

/**
 * Hinweiszeile der Ereignisansicht: Art und Zeit des Maximums (UTC) mit
 * Knopf zum Beenden. Wie der Lupenhinweis außerhalb der ausblendbaren Ebene,
 * damit ein Bildschirmfoto die Finsternis benennt; beide schließen sich aus.
 * `verdeckt`: Ein offenes Fenster braucht die Stelle (App.tsx).
 */
export function EreignisHinweis({ verdeckt = false }: { verdeckt?: boolean }): React.JSX.Element | null {
  const kennung = useStore((s) => s.ui.ereignis?.kennung ?? null);
  // Im Kompaktmodus steht oben rechts die Ecke mit 44 px hohen Knöpfen:
  // Die Zeile rückt darunter (4,25 rem) und nimmt die volle Textbreite.
  const schmal = useSchmal();
  const e = kennung === null ? undefined : ereignisZuKennung(kennung);
  if (!e || verdeckt) return null;
  const datum = formatJd(dateToJd(new Date(maximumUtcMs(e))));
  return (
    <div role="status" className={`pointer-events-none fixed left-1/2 z-20 flex w-max max-w-[calc(100vw-1.5rem)] -translate-x-1/2 items-center gap-2 rounded ${schmal ? 'top-[4.25rem]' : 'top-3'} bg-black/60 px-2 py-1 text-xs text-white/85`}>
      <span>{t(`ereignis.art.${e.art}` as Key)} · {datum} {t('time.zone')}</span>
      <button
        type="button"
        onClick={beendeEreignis}
        className="pointer-events-auto rounded border border-white/25 px-2 py-0.5 hover:bg-white/10 pointer-coarse:min-h-11"
      >
        {t('ereignis.beenden')}
      </button>
    </div>
  );
}
