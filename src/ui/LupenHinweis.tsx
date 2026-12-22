import { useStore } from '../store';
import { t } from './i18n';
import { formatZahl } from './format';
import { useFensterbreite, useSchmal } from './fenster';

/** So breit muss die Fläche sein, damit der Hinweis neben dem Suchfeld Platz hat. */
const NEBEN_SUCHE_PX = 1100;
/** Abstand des Infotexts zum Fensterrand (--spacing-rand). */
const RAND_PX = 18;

/**
 * Hinweis „Größen überhöht (n×)“ (Entwurf §11.4): sichtbar, solange der
 * Handmodus von der Erde eine Lupe über 1 zeigt — auch bei ausgeblendeter
 * Oberfläche, weil ein Bildschirmfoto sonst überhöhte Größen als echte zeigte.
 * `verdeckt`: Ein offenes Fenster braucht die Stelle (App.tsx). `infoPx`: So
 * viel Breite nimmt der offene Infotext; der Hinweis steht mittig daneben.
 */
export function LupenHinweis({ verdeckt = false, infoPx = 0 }: { verdeckt?: boolean; infoPx?: number }): React.JSX.Element | null {
  const lupe = useStore((s) => (s.camera.mode === 'geozentrisch' ? s.camera.geo.lupe : 1));
  const schmal = useSchmal();
  const fensterbreite = useFensterbreite();
  if (lupe <= 1 || verdeckt) return null;
  const rechts = infoPx === 0 ? 0 : infoPx + RAND_PX;
  // In einer schmaleren Fläche reicht das Suchfeld bis an ihre Mitte, im
  // Kompaktmodus steht oben rechts die Ecke mit 44 px hohen Knöpfen im Weg.
  const tief = schmal || (fensterbreite !== null && fensterbreite - rechts < NEBEN_SUCHE_PX);
  return (
    <div role="status" style={{ left: `calc((100% - ${rechts}px) / 2)` }} className={`pointer-events-none fixed ${tief ? 'top-[4.25rem]' : 'top-3'} z-20 -translate-x-1/2 rounded bg-black/60 px-2 py-1 text-xs text-white/85`}>
      {t('himmel.groessenUeberhoeht').replace('{n}', formatZahl(lupe, lupe < 10 ? 1 : 0))}
    </div>
  );
}
