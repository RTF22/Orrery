import { useMemo } from 'react';
import type { Body } from '../../sim/types';
import type { Niveau } from '../../data/themen';
import { bodyIndex } from '../../data';
import { useStore } from '../../store';
import { t } from '../i18n';
import { isOutOfRange } from '../format';
import { datenzeilen } from './datenzeilen';
import { useLiveJd } from './useLiveJd';

export const VERWEIS_KNOPF = 'cursor-pointer text-sonne underline decoration-sonne/50 underline-offset-2 hover:brightness-110';

interface Props {
  body: Body;
  niveau: Niveau;
  /** Klick auf „Grenzen des Modells". */
  onModell: () => void;
}

/** Kennzahlen über dem Text; Live-Werte laufen im Takt von useLiveJd. */
export function Datenblock({ body, niveau, onModell }: Props): React.JSX.Element {
  const jd = useLiveJd();
  const language = useStore((s) => s.ui.language);
  // language steht in den Abhängigkeiten, weil t() und die Locale davon abhängen.
  const zeilen = useMemo(() => datenzeilen(body, niveau, jd, bodyIndex), [body, niveau, jd, language]);
  const ausserhalb = isOutOfRange(jd);

  return (
    <dl data-testid="datenblock" className="kennzahlen m-0 grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-x-4 gap-y-3">
      {zeilen.map((z) => (
        <div key={z.schluessel} className="min-w-0">
          <dt className="text-[12.5px] text-leise">{t(z.schluessel)}</dt>
          <dd className="m-0 text-[15px] tabular-nums">
            {z.wert}
            {z.hinweis !== undefined ? <span className="ml-1 text-[12.5px] text-leise">{z.hinweis}</span> : null}
          </dd>
        </div>
      ))}
      {ausserhalb || niveau === 'hochschule' ? (
        <div className="col-span-full text-[13px]">
          {ausserhalb ? <span className="mr-1 text-amber-300">{t('info.ausserhalbFenster')}</span> : null}
          <button type="button" className={VERWEIS_KNOPF} onClick={onModell}>{t('info.modellgrenzen')}</button>
        </div>
      ) : null}
    </dl>
  );
}
