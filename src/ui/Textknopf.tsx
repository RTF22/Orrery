import { useRef } from 'react';
import { useStore } from '../store';
import { t } from './i18n';
import { Symbol } from './Symbol';
import { textSchluessel } from '../data/texte';
import { aktuellerText, ausweichTitel } from './info/aktuellerText';
import { kennungAus } from './info/kennung';
import { infoOeffnen } from './info/infoWahl';
import { useFokusWunsch } from './info/useFokusWunsch';

/** „<Name>: Text lesen“ über der Zeitleiste; bietet den geschlossenen Infotext an. */
export function Textknopf(): React.JSX.Element {
  const schluessel = useStore((s) => textSchluessel(aktuellerText(s)));
  const ref = useRef<HTMLButtonElement>(null);
  useFokusWunsch('knopf', ref);
  return (
    <button
      ref={ref}
      type="button"
      title={`${t('info.text')} (I)`}
      onClick={infoOeffnen}
      className="textknopf glas pointer-events-auto text-leise hover:text-schrift"
    >
      <Symbol name="text" />
      <span className="truncate">{t('info.lesen').replace('{name}', ausweichTitel(kennungAus(schluessel)))}</span>
    </button>
  );
}
