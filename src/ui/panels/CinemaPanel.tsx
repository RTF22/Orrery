import { useId } from 'react';
import { useStore } from '../../store';
import { t } from '../i18n';
import { SCENES } from '../../data/scenes';
import { sceneIndexFor } from '../../sim/director';
import { startCinema, stopCinema, nextScene, starteSzene, kinoTempoSetzen } from '../cinemaControl';
import { MusikSteuerung } from './MusikSteuerung';
import { KinoTempo } from '../KinoTempo';
import { Symbol } from '../Symbol';
import { Schalter } from '../Schalter';
import { Feineinstellung } from '../Feineinstellung';
import { ABSCHNITT_TITEL, FELD, HAUPTKNOPF, KNOPF, listenZeile } from '../stil';

export function CinemaPanel(): React.JSX.Element {
  const cinema = useStore((s) => s.cinema);
  const setCinema = useStore((s) => s.setCinema);
  const demoBeiRuhe = useStore((s) => s.ui.demoBeiRuhe);
  const setUi = useStore((s) => s.setUi);
  // Ein durch Eingabe angehaltenes Kino (camera.mode noch 'cinema') gilt als
  // aktiv (Entscheidung Jens 1, 25.09.2026), wie cinemaAktiv() in
  // ui/cinemaControl.ts — hier als eigener Selektor, damit der Knopf auf
  // beide Felder reagiert.
  const aktiv = useStore((s) => s.cinema.running || s.camera.mode === 'cinema');
  const keimId = useId();

  // Die laufende Szene (Kino läuft) bzw. die des nächsten Starts (Kino steht).
  const markiert = sceneIndexFor(cinema.nummer, SCENES.length, cinema.seed, cinema.shuffle);

  return (
    // Die Bedienung des Kino-Modus ist keine Störung: Ereignisse von hier
    // halten den Film nicht an (siehe ui/idle.ts).
    <div className="flex flex-col gap-3" data-cinema-control="">
      <div className="flex flex-col gap-2 px-2">
        <button
          type="button"
          title={`${aktiv ? t('cinema.stop') : t('cinema.start')} (C)`}
          className={HAUPTKNOPF}
          onClick={() => {
            if (aktiv) stopCinema();
            else startCinema();
          }}
        >
          <Symbol name={aktiv ? 'schliessen' : 'abspielen'} />
          {aktiv ? t('cinema.stop') : t('cinema.start')}
        </button>
        <button type="button" title={`${t('cinema.next')} (N)`} className={KNOPF} onClick={() => { nextScene(); }}>
          {t('cinema.next')}
        </button>
      </div>

      <div className="flex flex-col gap-1 px-2">
        <h3 className={`${ABSCHNITT_TITEL} mb-0`}>{t('cinema.tempo')}</h3>
        <KinoTempo />
        <button
          type="button"
          className={`${KNOPF} disabled:opacity-50`}
          disabled={cinema.tempo === 1}
          onClick={() => { kinoTempoSetzen(1); }}
        >
          {t('cinema.tempoStandard')}
        </button>
      </div>

      <div>
        <h3 className={`${ABSCHNITT_TITEL} px-2`}>{t('cinema.szenen')}</h3>
        <ul data-testid="szenenliste" className="m-0 flex list-none flex-col gap-0.5 p-0">
          {SCENES.map((szene, index) => {
            const aktuell = index === markiert;
            return (
              <li key={szene.id}>
                <button
                  type="button"
                  title={t('cinema.szeneStarten')}
                  aria-current={aktuell ? 'true' : undefined}
                  onClick={() => { starteSzene(index); }}
                  className={listenZeile(aktuell)}
                >
                  <span aria-hidden="true" className="inline-block w-3 shrink-0 text-center text-xs">
                    {aktuell ? (cinema.running ? '●' : '○') : ''}
                  </span>
                  <span>{t(szene.titleKey)}</span>
                  {aktuell ? (
                    <span className="sr-only">{` (${t(cinema.running ? 'cinema.laeuft' : 'cinema.naechsterStart')})`}</span>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <Feineinstellung titel={t('cinema.mehr')}>
        <Schalter an={cinema.shuffle} onAendern={(shuffle) => { setCinema({ shuffle }); }}>{t('cinema.shuffle')}</Schalter>
        <Schalter an={cinema.pauseOnInput} onAendern={(pauseOnInput) => { setCinema({ pauseOnInput }); }}>{t('cinema.pauseOnInput')}</Schalter>
        <Schalter an={demoBeiRuhe} onAendern={(an) => { setUi({ demoBeiRuhe: an }); }}>{t('demo.beiRuhe')}</Schalter>
        <label htmlFor={keimId} className="flex items-center justify-between gap-2 px-2">
          <span>{t('cinema.seed')}</span>
          <input
            id={keimId}
            type="number"
            className={`${FELD} w-28`}
            value={cinema.seed}
            onChange={(e) => {
              const wert = Number(e.target.value);
              if (Number.isFinite(wert)) setCinema({ seed: Math.trunc(wert) });
            }}
          />
        </label>
        <MusikSteuerung />
      </Feineinstellung>
    </div>
  );
}
