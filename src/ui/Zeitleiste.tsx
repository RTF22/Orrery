import {
  useCallback, useEffect, useId, useRef, useState,
} from 'react';
import type { CSSProperties } from 'react';
import { useStore } from '../store';
import { SCENES } from '../data/scenes';
import { ereignisZuKennung } from '../data/ereignisse';
import { sceneIndexFor } from '../sim/director';
import { t } from './i18n';
import { formatJd, formatRate, isOutOfRange } from './format';
import { useLiveJd } from './info/useLiveJd';
import { useInfoSpalte } from './info/spalte';
import { infoUmschalten } from './info/infoWahl';
import { useFokusWunsch } from './info/useFokusWunsch';
import { RAND_PX, useFensterbreite, useSchmal } from './fenster';
import { nextScene, stopCinema } from './cinemaControl';
import { ereignisVerlassen, zeitlaufUmschalten } from './ereignisse/ablauf';
import { useWerkzeug } from './werkzeug';
import { Datumswahl, aufJetzt } from './Datumswahl';
import { Laufrichtung } from './Laufrichtung';
import { Regler } from './Regler';
import { KinoTempo } from './KinoTempo';
import { Bodenzeile } from './Bodenzeile';
import { Symbol } from './Symbol';
import { Textknopf } from './Textknopf';
import { KNOPF } from './stil';

/** Reglerbereich: eine Sekunde bis tausend Jahre je Sekunde (Zwilling in store/pruefer.ts). */
const RATE_MIN = 1 / 86400;
const RATE_MAX = 1000 * 365.25;

/**
 * Der Regler arbeitet logarithmisch — sonst läge der gesamte nutzbare
 * Bereich unterhalb des ersten Prozents des Schiebewegs.
 */
const reglerZuRate = (v: number): number => RATE_MIN * (RATE_MAX / RATE_MIN) ** v;
const rateZuRegler = (rate: number): number =>
  Math.log(Math.min(Math.max(Math.abs(rate), RATE_MIN), RATE_MAX) / RATE_MIN)
  / Math.log(RATE_MAX / RATE_MIN);

/** So viel Breite in px braucht die Leiste mit allen Bedienelementen. */
const VOLLE_BREITE_PX = 690;

/**
 * Laufende Zeit, höchstens viermal je Sekunde (useLiveJd). Nur die Bausteine
 * mit dem Datum lesen sie; die übrige Leiste bleibt bei laufender Zeit ruhig.
 */
function useZeitpunkt(): { text: string; warnung: string } {
  const jd = useLiveJd();
  return { text: `${formatJd(jd)} ${t('time.zone')}`, warnung: isOutOfRange(jd) ? t('model.outOfRange') : '' };
}

/** Sichtbar als Zeichen am Datum, vorgelesen als ganzer Satz, sobald er hinzukommt. */
function Warnzeichen(): React.JSX.Element {
  return <span aria-hidden="true" className="mr-1 text-amber-300">⚠</span>;
}

function Datumsknopf({ eng }: { eng: boolean }): React.JSX.Element {
  const { text, warnung } = useZeitpunkt();
  const [offen, setOffen] = useState(false);
  const schliessen = useCallback(() => { setOffen(false); }, []);
  const knopf = useRef<HTMLButtonElement>(null);
  const wahlId = useId();
  return (
    <>
      <button
        ref={knopf}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={offen}
        aria-controls={offen ? wahlId : undefined}
        title={warnung === '' ? t('time.choose') : `${t('time.choose')}. ${warnung}`}
        onClick={() => { setOffen(!offen); }}
        className="datum rounded-lg border border-transparent text-left hover:bg-white/5"
      >
        {warnung === '' ? null : <Warnzeichen />}
        <span className="sr-only">{`${t('time.date')}: `}</span>
        {text}
      </button>
      <span role="alert" className="sr-only">{warnung}</span>
      {offen ? <Datumswahl id={wahlId} ausloeser={knopf} eng={eng} schliessen={schliessen} /> : null}
    </>
  );
}

function Tempo(): React.JSX.Element {
  const rate = useStore((s) => s.time.rateDaysPerSec);
  const text = formatRate(rate);
  return (
    <div className="tempo">
      <Regler
        aria-label={t('time.rate')}
        aria-valuetext={text}
        title={`${t('time.rate')} (← →)`}
        min={0}
        max={1}
        step={0.001}
        value={rateZuRegler(rate)}
        onChange={(wert) => {
          const betrag = reglerZuRate(wert);
          useStore.getState().setTime({ rateDaysPerSec: rate < 0 ? -betrag : betrag });
        }}
      />
      <span aria-hidden="true" className="tempo-text text-leise">{text}</span>
    </div>
  );
}

function Pausenknopf(): React.JSX.Element {
  const paused = useStore((s) => s.time.paused);
  const name = t(paused ? 'time.play' : 'time.pause');
  return (
    <button
      type="button"
      data-zeitlauf=""
      aria-label={name}
      title={`${name} (${t('key.space')})`}
      onClick={zeitlaufUmschalten}
      className="grid h-10 w-11 flex-none place-items-center rounded-[10px] border border-transparent bg-sonne-matt text-sonne hover:brightness-125"
    >
      <Symbol name={paused ? 'abspielen' : 'anhalten'} />
    </button>
  );
}

function Lauf({ eng }: { eng: boolean }): React.JSX.Element {
  return (
    <>
      <div className="flex flex-none gap-0.5">
        {eng ? null : <Laufrichtung richtung={-1} />}
        <Pausenknopf />
        {eng ? null : <Laufrichtung richtung={1} />}
      </div>
      <Datumsknopf eng={eng} />
      <Tempo />
      {eng ? null : (
        <button type="button" className={`${KNOPF} flex-none`} onClick={aufJetzt}>{t('time.now')}</button>
      )}
    </>
  );
}

/** Öffnet und schließt den Text zu Szene oder Ereignis; er kommt dort nicht von selbst. */
function Textsymbol({ offen }: { offen: boolean }): React.JSX.Element {
  const ref = useRef<HTMLButtonElement>(null);
  useFokusWunsch('knopf', ref);
  return (
    <button
      ref={ref}
      type="button"
      aria-label={t('info.text')}
      aria-expanded={offen}
      title={`${t('info.text')} (I)`}
      onClick={infoUmschalten}
      className={`grid h-10 w-11 flex-none place-items-center rounded-[10px] border border-transparent ${
        offen ? 'bg-sonne-matt text-sonne' : 'text-leise hover:bg-white/5 hover:text-schrift'
      }`}
    >
      <Symbol name="text" />
    </button>
  );
}

function Vorstellung({ titel, eng, kino, infoOffen, beenden }: {
  titel: string; eng: boolean; kino: boolean; infoOffen: boolean; beenden: () => void;
}): React.JSX.Element {
  const { text, warnung } = useZeitpunkt();
  return (
    <>
      {/* Im Kino gibt die Szene den Zeitlauf vor (app/cinema.ts); verstellbar ist nur sein Faktor. */}
      {kino ? null : <Pausenknopf />}
      <div className={`flex min-w-0 flex-auto ${eng ? 'flex-col text-[13px] leading-snug' : 'items-center gap-4 pl-2'}`}>
        <span role="status" title={titel} className="truncate font-semibold">{titel}</span>
        <span className="truncate text-leise">
          {warnung === '' ? null : <Warnzeichen />}
          {text}
        </span>
      </div>
      <span role="alert" className="sr-only">{warnung}</span>
      {/* Schmal steht der Regler nur im Kino-Fenster. */}
      {kino && !eng ? <KinoTempo /> : null}
      <Textsymbol offen={infoOffen} />
      {kino ? (
        <button type="button" title={`${t('cinema.next')} (N)`} className={`${KNOPF} flex-none`} onClick={nextScene}>
          {t('time.next')}
        </button>
      ) : null}
      <button
        type="button"
        title={kino ? `${t('cinema.stop')} (C)` : t('ereignis.beenden')}
        className={`${KNOPF} flex-none`}
        onClick={beenden}
      >
        {t('time.end')}
      </button>
    </>
  );
}

/**
 * Zeitleiste am unteren Rand. Im Kino und in der Ereignisansicht zeigt sie
 * statt der Bedienung, was gerade läuft, mit „Beenden“ (beim Ereignis auch Pause). Dieses „Beenden“ bleibt
 * auch im Kompaktmodus bei offenem Bogen stehen und weicht ihm nur aus
 * (index.css, `.zeitbereich`); die übrige Leiste macht dem Bogen dort Platz.
 * Die Hülle spannt die freie Fläche neben dem Infotext auf und lässt Zeiger
 * durch; was über der Leiste stehen soll, kommt als Kind davor.
 */
export function Zeitleiste(): React.JSX.Element | null {
  // Auch ein durch Eingabe angehaltenes Kino zählt, wie cinemaAktiv() in cinemaControl.ts.
  const kino = useStore((s) => s.cinema.running || s.camera.mode === 'cinema');
  const nummer = useStore((s) => s.cinema.nummer);
  const seed = useStore((s) => s.cinema.seed);
  const mischen = useStore((s) => s.cinema.shuffle);
  const kennung = useStore((s) => s.ui.ereignis?.kennung ?? null);
  const schmal = useSchmal();
  const info = useInfoSpalte();
  const fensterbreite = useFensterbreite();
  const bogen = useWerkzeug((s) => s.infoBogen || (s.offen !== null && s.offen !== 'teilen'));
  const teilen = useWerkzeug((s) => s.offen === 'teilen');

  const ereignis = kennung === null ? undefined : ereignisZuKennung(kennung);
  const vorstellung = kino || ereignis !== undefined;

  // „Beenden“ verschwindet mit dem Klick; der Fokus geht auf den
  // Pausenknopf, statt verloren zu gehen.
  const leiste = useRef<HTMLDivElement>(null);
  const fokusWunsch = useRef(false);
  useEffect(() => {
    if (!fokusWunsch.current) return;
    fokusWunsch.current = false;
    leiste.current?.querySelector<HTMLElement>('[data-zeitlauf]')?.focus({ preventScroll: true });
  }, [kino, ereignis]);

  if (schmal && bogen && !vorstellung) return null;

  const infoPx = info.platzPx;
  const eng = schmal || (fensterbreite !== null && fensterbreite - 2 * RAND_PX - infoPx < VOLLE_BREITE_PX);
  const lage = !schmal ? '' : bogen ? 'ueber-bogen' : teilen ? 'neben-teilen' : '';
  const beenden = (): void => {
    fokusWunsch.current = true;
    if (kino) stopCinema();
    else ereignisVerlassen();
  };

  return (
    <div className={`zeitbereich ${lage}`} style={{ '--infoplatz': `${infoPx}px` } as CSSProperties}>
      {info.offen || vorstellung || (schmal && teilen) ? null : <Textknopf />}
      {ereignis === undefined || kino || (schmal && (bogen || teilen)) ? null : <Bodenzeile />}
      <div
        ref={leiste}
        role="group"
        aria-label={t('panel.time')}
        // Die Bedienung des Films ist keine Störung und hält ihn nicht an (ui/idle.ts).
        data-cinema-control={vorstellung ? '' : undefined}
        className={`zeitleiste glas pointer-events-auto ${eng ? 'eng' : ''}`}
      >
        {vorstellung ? (
          <Vorstellung
            titel={kino
              ? t(SCENES[sceneIndexFor(nummer, SCENES.length, seed, mischen)]?.titleKey ?? '')
              : t(`ereignis.art.${ereignis?.art}`)}
            eng={eng}
            kino={kino}
            infoOffen={info.offen}
            beenden={beenden}
          />
        ) : <Lauf eng={eng} />}
      </div>
    </div>
  );
}
