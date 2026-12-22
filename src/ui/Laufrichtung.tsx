import { useStore } from '../store';
import { t } from './i18n';
import { Symbol } from './Symbol';

/** Lässt die Zeit rückwärts (−1) oder vorwärts (1) laufen; hebt eine Pause auf. */
export function Laufrichtung({ richtung }: { richtung: -1 | 1 }): React.JSX.Element {
  const aktiv = useStore((s) => (s.time.rateDaysPerSec < 0 ? -1 : 1) === richtung);
  const name = t(richtung < 0 ? 'time.backward' : 'time.forward');
  return (
    <button
      type="button"
      aria-label={name}
      aria-pressed={aktiv}
      title={`${name} (R)`}
      onClick={() => {
        const { time, setTime } = useStore.getState();
        setTime({ paused: false, rateDaysPerSec: richtung * Math.abs(time.rateDaysPerSec) });
      }}
      className={`grid size-10 flex-none place-items-center rounded-[10px] border border-transparent forced-colors:aria-pressed:border-[Highlight] hover:bg-white/5 ${aktiv ? 'text-sonne' : 'text-leise hover:text-schrift'}`}
    >
      <Symbol name={richtung < 0 ? 'rueckwaerts' : 'vorwaerts'} />
    </button>
  );
}
