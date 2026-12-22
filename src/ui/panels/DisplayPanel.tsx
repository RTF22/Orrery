import { useStore } from '../../store';
import type { AppState } from '../../store/types';
import { himmelsansicht } from '../../store/himmelsansicht';
import { t } from '../i18n';
import { ReglerZeile } from '../ReglerZeile';
import { Schalter } from '../Schalter';
import { Feineinstellung } from '../Feineinstellung';
import { formatZahl } from '../format';
import { ABSCHNITT_TITEL } from '../stil';

/** Schalter und zugehöriger Sprachschlüssel. */
const SCHALTER: readonly (readonly [keyof AppState['display'], string])[] = [
  ['orbits', 'display.orbits'],
  ['labels', 'display.labels'],
  ['markers', 'display.markers'],
  ['belts', 'display.belts'],
  ['milchstrasse', 'display.milchstrasse'],
  ['wolken', 'display.wolken'],
  ['shadows', 'display.shadows'],
  ['bloom', 'display.bloom'],
];

/** Nur in der Himmelsansicht (Entwurf geozentrische Sicht §10 Punkt 7). */
const HIMMEL_SCHALTER: readonly (readonly [keyof AppState['display'], string])[] = [
  ['spuren', 'display.spuren'],
  ['ekliptik', 'display.ekliptik'],
  ['aequator', 'display.aequator'],
];

export function DisplayPanel(): React.JSX.Element {
  const display = useStore((s) => s.display);
  const setDisplay = useStore((s) => s.setDisplay);
  const himmel = useStore((s) => himmelsansicht(s));

  const schalter = ([feld, schluessel]: readonly [keyof AppState['display'], string]): React.JSX.Element => (
    <Schalter key={feld} an={display[feld] === true} onAendern={(an) => { setDisplay({ [feld]: an }); }}>
      {t(schluessel)}
    </Schalter>
  );

  return (
    <>
      <div role="group" aria-label={t('display.imBild')}>
        <h3 className={`${ABSCHNITT_TITEL} px-2`}>{t('display.imBild')}</h3>
        {SCHALTER.map(schalter)}
      </div>

      {himmel && (
        <div role="group" aria-label={t('display.himmel')}>
          <h3 className={`${ABSCHNITT_TITEL} px-2`}>{t('display.himmel')}</h3>
          {HIMMEL_SCHALTER.map(schalter)}
        </div>
      )}

      <div role="group" aria-label={t('display.licht')}>
        <h3 className={`${ABSCHNITT_TITEL} px-2`}>{t('display.licht')}</h3>
        <Feineinstellung>
          <ReglerZeile
            titel={t('display.brightness')}
            wert={formatZahl(display.brightness)}
            min={0.1} max={20} step={0.1}
            value={display.brightness}
            onChange={(wert) => { setDisplay({ brightness: wert }); }}
          />
          {/* 2 ist der physikalische Wert; kleinere Exponenten heben die
              äußeren Planeten an, ohne die inneren auszubrennen. */}
          <ReglerZeile
            titel={t('display.lightFalloff')}
            wert={formatZahl(display.lightFalloff)}
            min={0} max={2} step={0.05}
            value={display.lightFalloff}
            onChange={(wert) => { setDisplay({ lightFalloff: wert }); }}
          />
          {/* 0 ist der physikalisch korrekte Wert — und genau der, bei dem
              die abgewandte Hälfte jedes Körpers absolut schwarz bleibt. */}
          <ReglerZeile
            titel={t('display.nightFill')}
            wert={formatZahl(display.nightFill)}
            min={0} max={0.5} step={0.01}
            value={display.nightFill}
            onChange={(wert) => { setDisplay({ nightFill: wert }); }}
          />
          {/* 0 lässt den Abstandsabfall unangetastet (Neptun rund ein Prozent
              des Erdniveaus), 1 macht alle Körper gleich hell. */}
          <ReglerZeile
            titel={t('display.lightCompensation')}
            wert={formatZahl(display.lightCompensation)}
            min={0} max={1} step={0.05}
            value={display.lightCompensation}
            onChange={(wert) => { setDisplay({ lightCompensation: wert }); }}
          />
        </Feineinstellung>
      </div>
    </>
  );
}
