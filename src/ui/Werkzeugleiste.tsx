import { t } from './i18n';
import { Symbol } from './Symbol';
import { useWerkzeug, werkzeugKnopfId, WERKZEUGFENSTER_ID } from './werkzeug';
import type { Werkzeug } from './werkzeug';

const WERKZEUGE = ['koerper', 'kino', 'ereignisse', 'kamera', 'darstellung'] as const satisfies readonly Werkzeug[];

/**
 * Leiste der Werkzeuge: links mit dem Wort neben dem Symbol, im Kompaktmodus
 * am unteren Rand mit dem Wort darunter (index.css, `.werkzeugleiste`).
 */
export function Werkzeugleiste(): React.JSX.Element {
  const offen = useWerkzeug((s) => s.offen);
  const kippen = useWerkzeug((s) => s.kippen);
  return (
    <nav aria-label={t('werkzeug.leiste')} className="werkzeugleiste glas pointer-events-auto">
      {WERKZEUGE.map((w) => (
        <button
          key={w}
          id={werkzeugKnopfId(w)}
          type="button"
          aria-expanded={offen === w}
          aria-controls={offen === w ? WERKZEUGFENSTER_ID : undefined}
          title={w === 'ereignisse' ? t('ereignisse.knopf') : undefined}
          // Wer die Kinobedienung öffnet, hält den Film nicht an (ui/idle.ts).
          data-cinema-control={w === 'kino' ? '' : undefined}
          onClick={() => { kippen(w); }}
          className={offen === w ? 'bg-sonne-matt text-sonne' : 'text-leise hover:bg-white/5 hover:text-schrift'}
        >
          <Symbol name={w} />
          <span>{t(`werkzeug.${w}`)}</span>
        </button>
      ))}
    </nav>
  );
}
