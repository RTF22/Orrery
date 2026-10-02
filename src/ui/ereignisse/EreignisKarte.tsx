import { useEffect, useRef } from 'react';
import { useStore } from '../../store';
import { EREIGNISSE, maximumUtcMs } from '../../data/ereignisse';
import { dateToJd } from '../../sim/time';
import { Kartendialog, type KartenReiter } from '../karte/Kartendialog';
import { t } from '../i18n';
import type { Key } from '../i18n';
import { formatJd } from '../format';
import { starteEreignis } from './ablauf';
import { useEreignisKarte, type EreignisReiter } from './zustand';

const REITER: readonly KartenReiter<EreignisReiter>[] = [
  { id: 'finsternisse', schluessel: 'ereignisse.reiter.finsternisse' },
];

/** Jahr des Maximums (UTC) als Gliederung der Liste. */
const jahrVon = (ms: number): number => new Date(ms).getUTCFullYear();

/** Liste der Finsternisse, nach Jahr gegliedert; die nächste ab jetzt ist markiert. */
function Finsternisse(): React.JSX.Element {
  const sprache = useStore((s) => s.ui.language) === 'de' ? 'de' : 'en';
  const jetzt = Date.now();
  const naechste = EREIGNISSE.find((e) => maximumUtcMs(e) > jetzt)?.kennung ?? null;
  const naechsteRef = useRef<HTMLLIElement>(null);
  useEffect(() => {
    naechsteRef.current?.scrollIntoView?.({ block: 'center' });
  }, []);
  const seite = `${import.meta.env.BASE_URL}ereignisse/${sprache}/`;
  const jahre: { jahr: number; eintraege: typeof EREIGNISSE[number][] }[] = [];
  for (const e of EREIGNISSE) {
    const j = jahrVon(maximumUtcMs(e));
    const letzte = jahre[jahre.length - 1];
    if (letzte !== undefined && letzte.jahr === j) letzte.eintraege.push(e);
    else jahre.push({ jahr: j, eintraege: [e] });
  }
  return (
    <div>
      <div className="max-h-[60vh] overflow-y-auto pr-1" data-testid="ereignisliste">
        {jahre.map(({ jahr, eintraege }) => (
          <section key={jahr} className="mb-2">
            <h3 className="mb-1 text-sm font-semibold text-sky-200">{jahr}</h3>
            <ul className="space-y-2">
              {eintraege.map((e) => {
                const ms = maximumUtcMs(e);
                const istNaechste = e.kennung === naechste;
                return (
                  <li
                    key={e.kennung}
                    ref={istNaechste ? naechsteRef : undefined}
                    aria-current={istNaechste ? 'true' : undefined}
                    className={`rounded border px-3 py-2 ${istNaechste ? 'border-sky-300/60 bg-sky-400/10' : 'border-white/10'}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-medium">
                          {t(`ereignis.art.${e.art}` as Key)}
                          {istNaechste ? <span className="ml-2 rounded bg-sky-400/30 px-1.5 text-xs">{t('ereignisse.naechste')}</span> : null}
                        </div>
                        <div className="text-xs text-slate-300">{formatJd(dateToJd(new Date(ms)))} {t('time.zone')}</div>
                        <div className="text-xs text-slate-400">{e.sichtbar[sprache]}</div>
                      </div>
                      <button
                        type="button"
                        aria-label={`${t('ereignisse.ansehen')}: ${t(`ereignis.art.${e.art}` as Key)}, ${formatJd(dateToJd(new Date(ms)))}`}
                        onClick={() => { useEreignisKarte.getState().schliessen(); starteEreignis(e.kennung); }}
                        className="shrink-0 rounded border border-white/25 px-3 py-1 text-sm hover:bg-white/10"
                      >
                        {t('ereignisse.ansehen')}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
      <p className="mt-3 text-xs">
        <a href={seite} target="_blank" rel="noopener noreferrer" className="text-sky-300 underline">{t('ereignisse.seite')}</a>
      </p>
    </div>
  );
}

/** Karte „Ereignisse“ mit der Finsternisliste. */
export function EreignisKarte(): React.JSX.Element | null {
  const offen = useEreignisKarte((s) => s.offen);
  const reiter = useEreignisKarte((s) => s.reiter);
  const setReiter = useEreignisKarte((s) => s.setReiter);
  const schliessen = useEreignisKarte((s) => s.schliessen);
  return (
    <Kartendialog
      offen={offen}
      titelSchluessel="ereignisse.titel"
      reiterSchluessel="ereignisse.reiter"
      reiter={REITER}
      aktiv={reiter}
      setAktiv={setReiter}
      schliessen={schliessen}
      kennung="ereigniskarte"
      breite="w-[min(96vw,48rem)]"
    >
      <Finsternisse />
    </Kartendialog>
  );
}
