import { useShallow } from 'zustand/react/shallow';
import { useStore } from '../store';
import { SCENES } from '../data/scenes';
import { sceneIndexFor } from '../sim/director';
import { t } from './i18n';
import { formatRate, formatZahl } from './format';
import { TEMPO_RASTE, TEMPO_STUFEN, kinoTempoSetzen } from './cinemaControl';
import { Regler } from './Regler';

/**
 * Zeitablauf des Films relativ zur Voreinstellung der Szene (`cinema.tempo`),
 * in Zweierpotenzen: Die Mitte des Reglers ist immer das Tempo, für das die
 * Szene gebaut ist, gleich ob dort Minuten oder Monate je Sekunde laufen.
 */
export function KinoTempo(): React.JSX.Element {
  // Nur die angezeigten Felder: Der Kinotakt schreibt je Bild elapsedSec.
  const { nummer, seed, shuffle, tempo } = useStore(useShallow(({ cinema: c }) =>
    ({ nummer: c.nummer, seed: c.seed, shuffle: c.shuffle, tempo: c.tempo })));
  const rate = SCENES[sceneIndexFor(nummer, SCENES.length, seed, shuffle)]!.timeRateDaysPerSec * tempo;
  const text = `${formatZahl(tempo)}× · ${formatRate(rate)}`;
  return (
    <div className="tempo kino-tempo">
      <Regler
        aria-label={t('cinema.tempo')}
        aria-valuetext={text}
        title={`${t('cinema.tempo')} (← →)`}
        min={-TEMPO_STUFEN}
        max={TEMPO_STUFEN}
        step={TEMPO_RASTE}
        value={Math.log2(tempo)}
        onChange={(stufe) => { kinoTempoSetzen(2 ** stufe); }}
      />
      <span aria-hidden="true" className="tempo-text text-leise">{text}</span>
    </div>
  );
}
