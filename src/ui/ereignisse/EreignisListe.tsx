import { useEffect, useRef } from 'react';
import { useStore } from '../../store';
import { EREIGNISSE, maximumUtcMs } from '../../data/ereignisse';
import { dateToJd } from '../../sim/time';
import { t } from '../i18n';
import type { Key } from '../i18n';
import { formatJd } from '../format';
import { ereignisZeigen } from './ablauf';
import { useWerkzeug } from '../werkzeug';
import { istSchmal } from '../info/konstanten';
import { ABSCHNITT_TITEL } from '../stil';

/** Jahr des Maximums (UTC) als Gliederung der Liste. */
const jahrVon = (ms: number): number => new Date(ms).getUTCFullYear();

/** Liste der Finsternisse, nach Jahr gegliedert; die nächste ab jetzt ist markiert. */
export function EreignisListe(): React.JSX.Element {
  const sprache = useStore((s) => s.ui.language) === 'de' ? 'de' : 'en';
  const laufend = useStore((s) => s.ui.ereignis?.kennung ?? null);
  const jetzt = Date.now();
  const naechste = EREIGNISSE.find((e) => maximumUtcMs(e) > jetzt)?.kennung ?? null;
  const naechsteRef = useRef<HTMLLIElement>(null);
  // Nur beim Öffnen: Nach der Demo läuft der Effekt erneut (App.tsx).
  const gerollt = useRef(false);
  useEffect(() => {
    if (gerollt.current) return;
    gerollt.current = true;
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
    <div data-testid="ereignisliste" className="flex flex-col gap-2">
      {jahre.map(({ jahr, eintraege }) => (
        <section key={jahr}>
          <h3 className={`${ABSCHNITT_TITEL} px-2`}>{jahr}</h3>
          <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
            {eintraege.map((e) => {
              const istNaechste = e.kennung === naechste;
              const laeuft = e.kennung === laufend;
              return (
                <li
                  key={e.kennung}
                  ref={istNaechste ? naechsteRef : undefined}
                  aria-current={istNaechste ? 'true' : undefined}
                >
                  <button
                    type="button"
                    aria-pressed={laeuft}
                    title={t('ereignisse.ansehen')}
                    onClick={() => {
                      // Am Handy verdeckte der Bogen das Bild.
                      if (istSchmal()) useWerkzeug.getState().schliessen();
                      ereignisZeigen(e.kennung);
                    }}
                    className={`block w-full rounded-lg border px-2 py-1.5 text-left ${
                      istNaechste ? 'border-sonne/60' : 'border-transparent'
                    } ${laeuft ? 'bg-sonne-matt text-sonne' : 'hover:bg-white/5'}`}
                  >
                    <span className="block">
                      {t(`ereignis.art.${e.art}` as Key)}
                      {istNaechste ? <span className="ml-2 rounded bg-sonne-matt px-1.5 text-xs text-sonne">{t('ereignisse.naechste')}</span> : null}
                    </span>
                    <span className="block text-[12.5px] text-leise">{formatJd(dateToJd(new Date(maximumUtcMs(e))))} {t('time.zone')}</span>
                    <span className="block text-[12.5px] text-leise">{e.sichtbar[sprache]}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      <a href={seite} target="_blank" rel="noopener noreferrer" className="px-2 text-sonne underline">{t('ereignisse.seite')}</a>
    </div>
  );
}
