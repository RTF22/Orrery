import { t } from './i18n';
import { useSprache } from './i18n/useSprache';
import { useGrafik } from './ohneGrafik';
import { wissenAdresse } from './wissen';

/**
 * Ohne 3D-Grafik bleibt die Mitte leer; dort steht, warum, und wo die
 * Erklärungen auch zu lesen sind. Außerhalb der Bedienoberfläche, damit H und
 * die Einbettung ihn nicht ausblenden; deren Fenster liegen darüber.
 */
export function OhneGrafikHinweis(): React.JSX.Element | null {
  const fehlt = useGrafik((s) => s.fehlt);
  const language = useSprache();
  if (!fehlt) return null;
  return (
    <div className="pointer-events-none fixed inset-0 flex items-center justify-center p-4">
      <div role="status" className="glas pointer-events-auto max-w-sm rounded-2xl px-5 py-4 text-center text-sm text-schrift">
        <p className="m-0">{t('ohneGrafik.hinweis')}</p>
        <p className="m-0 mt-3">
          <a
            href={wissenAdresse(language)}
            target="_blank"
            rel="noopener"
            className="text-sonne underline decoration-sonne/50 underline-offset-2 hover:brightness-110 pointer-coarse:inline-block pointer-coarse:py-3"
          >
            {t('ohneGrafik.link')}
          </a>
        </p>
      </div>
    </div>
  );
}
