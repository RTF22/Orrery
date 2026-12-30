import { useId } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useStore } from '../../store';
import { t } from '../i18n';
import { KINO_EREIGNISSE, SCENES, terminMs } from '../../data/scenes';
import { ereignisZuKennung, maximumUtcMs } from '../../data/ereignisse';
import { dateToJd } from '../../sim/time';
import { sceneIndexFor } from '../../sim/director';
import { startCinema, stopCinema, nextScene, starteSzene, kinoTempoSetzen } from '../cinemaControl';
import { ereignisZeigen } from '../ereignisse/ablauf';
import { formatTag } from '../format';
import { istSchmal } from '../info/konstanten';
import { useWerkzeug } from '../werkzeug';
import { MusikSteuerung } from './MusikSteuerung';
import { KinoTempo } from '../KinoTempo';
import { Symbol } from '../Symbol';
import { Schalter } from '../Schalter';
import { Feineinstellung } from '../Feineinstellung';
import { ABSCHNITT_TITEL, FELD, HAUPTKNOPF, KNOPF, listenZeile } from '../stil';

const tag = (ms: number): string => formatTag(dateToJd(new Date(ms)));

/** Szenen mit festem Datum und die Finsternisse des Kinos, nach Datum; `index` zeigt in SCENES. */
const TERMINE: readonly ({ ms: number } & ({ index: number } | { kennung: string }))[] = [
  ...SCENES.flatMap((szene, index) => {
    const ms = terminMs(szene);
    return ms === null ? [] : [{ ms, index }];
  }),
  ...KINO_EREIGNISSE.flatMap((kennung) => {
    const e = ereignisZuKennung(kennung);
    return e === undefined ? [] : [{ ms: maximumUtcMs(e), kennung }];
  }),
].sort((a, b) => a.ms - b.ms);

export function CinemaPanel(): React.JSX.Element {
  // Nur die angezeigten Felder: Der Kinotakt schreibt je Bild elapsedSec.
  const cinema = useStore(useShallow(({ cinema: c }) => ({
    running: c.running, nummer: c.nummer, seed: c.seed, shuffle: c.shuffle, tempo: c.tempo, pauseOnInput: c.pauseOnInput,
  })));
  const setCinema = useStore((s) => s.setCinema);
  const demoBeiRuhe = useStore((s) => s.ui.demoBeiRuhe);
  const setUi = useStore((s) => s.setUi);
  // Ein durch Eingabe angehaltenes Kino (camera.mode noch 'cinema') gilt als
  // aktiv (Entscheidung Jens 1, 25.09.2026), wie cinemaAktiv() in
  // ui/cinemaControl.ts — hier als eigener Selektor, damit der Knopf auf
  // beide Felder reagiert.
  const aktiv = useStore((s) => s.cinema.running || s.camera.mode === 'cinema');
  const ereignis = useStore((s) => s.ui.ereignis?.kennung ?? null);
  const keimId = useId();

  // Die laufende Szene (Kino läuft) bzw. die des nächsten Starts (Kino steht).
  const markiert = sceneIndexFor(cinema.nummer, SCENES.length, cinema.seed, cinema.shuffle);

  const zeile = (index: number, datum?: string): React.JSX.Element => {
    const szene = SCENES[index]!;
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
          <span>
            {t(szene.titleKey)}
            {datum === undefined ? null : <span className="block text-[12.5px] text-leise">{datum}</span>}
          </span>
          {aktuell ? (
            <span className="sr-only">{` (${t(cinema.running ? 'cinema.laeuft' : 'cinema.naechsterStart')})`}</span>
          ) : null}
        </button>
      </li>
    );
  };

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

      <div data-testid="szenenliste" className="flex flex-col gap-3">
        <div>
          <h3 className={`${ABSCHNITT_TITEL} px-2`}>{t('cinema.szenen')}</h3>
          <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
            {SCENES.map((szene, index) => (szene.termin === undefined ? zeile(index) : null))}
          </ul>
        </div>
        <div>
          <h3 className={`${ABSCHNITT_TITEL} px-2`}>{t('cinema.termine')}</h3>
          <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
            {TERMINE.map((termin) => {
              if ('index' in termin) {
                const [von, bis] = SCENES[termin.index]!.termin!;
                return zeile(termin.index, [von, bis].flatMap((d) => (d === undefined ? [] : [tag(Date.parse(`${d}Z`))])).join(' · '));
              }
              const e = ereignisZuKennung(termin.kennung)!;
              const laeuft = ereignis === termin.kennung;
              return (
                <li key={termin.kennung}>
                  <button
                    type="button"
                    title={t('ereignisse.ansehen')}
                    aria-pressed={laeuft}
                    className={listenZeile(laeuft)}
                    onClick={() => {
                      // Wie in der Ereignisliste: Am Handy verdeckte der Bogen das Bild.
                      if (istSchmal()) useWerkzeug.getState().schliessen();
                      ereignisZeigen(termin.kennung);
                    }}
                  >
                    <span aria-hidden="true" className="inline-block w-3 shrink-0 text-center text-xs">{laeuft ? '●' : ''}</span>
                    <span>
                      {t(`ereignis.art.${e.art}`)}
                      <span className="block text-[12.5px] text-leise">{tag(termin.ms)}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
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
