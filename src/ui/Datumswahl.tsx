import { useEffect, useId, useRef, useState } from 'react';
import type { FormEvent, RefObject } from 'react';
import { useStore } from '../store';
import { dateToJd } from '../sim/time';
import { t } from './i18n';
import { isOutOfRange, jdZuDatumsfeld } from './format';
import { useWerkzeug } from './werkzeug';
import { FELD, KNOPF } from './stil';
import { Laufrichtung } from './Laufrichtung';

/** „2030-05-17“ → JD um 0 Uhr UTC; null bei unvollständiger Eingabe. */
function datumsfeldZuJd(wert: string): number | null {
  const [jahr, monat, tag] = wert.split('-').map(Number);
  if (jahr === undefined || monat === undefined || tag === undefined) return null;
  if (!Number.isFinite(jahr * monat * tag)) return null;
  // Date.UTC bildet Jahre 0–99 auf 1900–1999 ab; setUTCFullYear nimmt das Jahr
  // wörtlich, auch für 1 bis 99.
  const datum = new Date(0);
  datum.setUTCFullYear(jahr, monat - 1, tag);
  return dateToJd(datum);
}

/** Setzt die Simulation auf die Uhr des Rechners. */
export function aufJetzt(): void {
  useStore.getState().setTime({ jd: dateToJd(new Date()) });
}

interface Props {
  id: string;
  /** Der Datumsknopf der Zeitleiste: Dorthin kehrt der Fokus zurück. */
  ausloeser: RefObject<HTMLButtonElement | null>;
  /** Richtung und „Jetzt“ haben in der Leiste keinen Platz und stehen hier. */
  eng: boolean;
  schliessen: () => void;
}

/**
 * Datumswahl über der Zeitleiste. Das Feld sammelt nur: Browser melden beim
 * Tippen und in ihrem Kalender auch Zwischenstände (Jahr 0002), deshalb gilt
 * ein Datum erst mit der Eingabetaste oder „Übernehmen“.
 */
export function Datumswahl({ id, ausloeser, eng, schliessen }: Props): React.JSX.Element {
  // Kein eigener Zeittakt: Nur der Wechsel über die Grenze zeichnet neu.
  const ausserhalb = useStore((s) => isOutOfRange(s.time.jd));
  const [gezeigt] = useState(() => jdZuDatumsfeld(useStore.getState().time.jd));
  const [wert, setWert] = useState(gezeigt);
  const feldId = useId();
  const flaeche = useRef<HTMLDivElement>(null);
  const feld = useRef<HTMLInputElement>(null);

  useEffect(() => { feld.current?.focus({ preventScroll: true }); }, []);

  const fertig = (): void => {
    schliessen();
    ausloeser.current?.focus({ preventScroll: true });
  };

  // Der Effekt hängt nur einmal ein und ruft die jeweils aktuelle Fassung.
  const fertigRef = useRef(fertig);
  useEffect(() => { fertigRef.current = fertig; });

  useEffect(() => {
    // Fangphase: Escape gilt hier vor Werkzeug, Kino und Ereignis, gleich wo
    // der Fokus steht. Unter einer offenen Karte ist die Ebene inert.
    const beiTaste = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape' || flaeche.current?.closest('[inert]')) return;
      e.preventDefault();
      fertigRef.current();
    };
    const beiDruck = (e: PointerEvent): void => {
      const ziel = e.target instanceof Node ? e.target : null;
      if (flaeche.current?.contains(ziel) || ausloeser.current?.contains(ziel)) return;
      // Der Druck neben die Oberfläche schließt nur: Vor der Bildfläche
      // abgefangen, dreht er die Kamera nicht und wählt keinen Körper.
      if (!(ziel instanceof Element && ziel.closest('.ui-ebene'))) e.stopPropagation();
      fertigRef.current();
      // Der Druck selbst verlegt den Fokus erst danach: auf ein angeklicktes
      // Bedienelement, sonst ins Leere — dann zurück auf das Datum.
      window.setTimeout(() => {
        if (document.activeElement === null || document.activeElement === document.body) {
          ausloeser.current?.focus({ preventScroll: true });
        }
      }, 0);
    };
    window.addEventListener('keydown', beiTaste, true);
    window.addEventListener('pointerdown', beiDruck, true);
    return () => {
      window.removeEventListener('keydown', beiTaste, true);
      window.removeEventListener('pointerdown', beiDruck, true);
    };
  }, [ausloeser]);

  // Geht ein Werkzeug oder der Infobogen auf, etwa mit K, weicht die Datumswahl.
  useEffect(() => useWerkzeug.subscribe((s, vorher) => {
    if (s.offen !== vorher.offen || s.infoBogen !== vorher.infoBogen) schliessen();
  }), [schliessen]);

  const uebernehmen = (e: FormEvent): void => {
    e.preventDefault();
    const neu = datumsfeldZuJd(wert);
    if (neu === null) return;
    // Unverändert übernommen: Die Uhr bleibt, statt auf 0 Uhr zu springen.
    if (wert !== gezeigt) useStore.getState().setTime({ jd: neu });
    fertig();
  };

  return (
    <div
      ref={flaeche}
      id={id}
      role="dialog"
      aria-label={t('time.choose')}
      className="datumswahl glas pointer-events-auto flex flex-col gap-3 p-3.5 text-sm"
    >
      <form onSubmit={uebernehmen} className="flex items-end gap-2">
        <label htmlFor={feldId} className="flex min-w-0 flex-col gap-1">
          <span className="text-[12.5px] text-leise">{t('time.date')}</span>
          <input
            ref={feld}
            id={feldId}
            type="date"
            required
            min="0001-01-01"
            max="9999-12-31"
            className={FELD}
            value={wert}
            onChange={(e) => { setWert(e.target.value); }}
          />
        </label>
        <button type="submit" className={KNOPF}>{t('time.apply')}</button>
      </form>
      {eng ? (
        <div className="flex items-center gap-2 whitespace-nowrap">
          <Laufrichtung richtung={-1} />
          <Laufrichtung richtung={1} />
          <button type="button" className={`${KNOPF} ml-auto`} onClick={() => { aufJetzt(); fertig(); }}>
            {t('time.now')}
          </button>
        </div>
      ) : null}
      {ausserhalb ? (
        <p className="m-0 max-w-64 rounded bg-amber-500/15 px-2 py-1 text-amber-200">{t('model.outOfRange')}</p>
      ) : null}
    </div>
  );
}
