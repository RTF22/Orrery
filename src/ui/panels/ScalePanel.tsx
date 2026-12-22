import { useEffect, useRef } from 'react';
import { useStore } from '../../store';
import { SCALE_PRESETS } from '../../sim/scale';
import type { ScaleSettings } from '../../sim/scale';
import { himmelsansicht } from '../../store/himmelsansicht';
import { t } from '../i18n';
import { ReglerZeile } from '../ReglerZeile';
import { Feineinstellung } from '../Feineinstellung';
import { formatZahl } from '../format';
import { ABSCHNITT_TITEL, WAHL, wahlKnopf } from '../stil';
import { tweenScale } from '../tween';

const PRESET_NAMEN = ['realistisch', 'schaubild', 'kompakt'] as const;
type PresetName = typeof PRESET_NAMEN[number];

/** Dauer des Preset-Übergangs; kurz genug zum Vergleichen, lang genug zum Folgen. */
const UEBERGANG_MS = 700;

const GROESSE_MIN = 1;
const GROESSE_MAX = 1000;

/** Der Größenregler ist logarithmisch — zwischen 1 und 1000 liegen drei Dekaden. */
const reglerZuGroesse = (v: number): number =>
  GROESSE_MIN * (GROESSE_MAX / GROESSE_MIN) ** v;
const groesseZuRegler = (g: number): number =>
  Math.log(Math.min(Math.max(g, GROESSE_MIN), GROESSE_MAX) / GROESSE_MIN)
  / Math.log(GROESSE_MAX / GROESSE_MIN);

export function ScalePanel(): React.JSX.Element {
  const scale = useStore((s) => s.scale);
  // In der Ereignisansicht und von der Erde aus gilt ein fester Maßstab;
  // wirkungslose Vorgaben und Regler werden ausgeblendet, nicht gesperrt.
  const himmel = useStore((s) => himmelsansicht(s));
  const ereignis = useStore((s) => s.ui.ereignis !== null);
  const setScale = useStore((s) => s.setScale);
  const uebergang = useRef<{ ziel: PresetName; abbrechen: () => void } | null>(null);

  // Ein laufender Übergang darf den Komponentenwechsel nicht überleben. Wer
  // das Fenster vorher schließt, bekommt den gewählten Maßstab sofort; sonst
  // bliebe er auf halbem Weg stehen und trüge trotzdem den Namen der Vorgabe.
  useEffect(() => () => {
    const u = uebergang.current;
    if (u === null) return;
    u.abbrechen();
    uebergang.current = null;
    if (useStore.getState().scale.preset === u.ziel) setScale({ ...SCALE_PRESETS[u.ziel], preset: u.ziel });
  }, [setScale]);

  const waehlePreset = (name: PresetName): void => {
    uebergang.current?.abbrechen();
    const von: ScaleSettings = {
      sizeScale: scale.sizeScale,
      distanceExponent: scale.distanceExponent,
      sunDamping: scale.sunDamping,
    };
    // Der Name steht sofort, die Werte fahren weich nach — sonst wirkte der
    // Knopf erst nach dem Übergang gedrückt.
    setScale({ preset: name });
    uebergang.current = {
      ziel: name,
      abbrechen: tweenScale(von, SCALE_PRESETS[name], UEBERGANG_MS, (s) => {
        setScale({ ...s, preset: name });
      }),
    };
  };

  /** Jede Handbewegung löst das Preset — sonst würde die Beschriftung lügen. */
  const vonHand = (patch: Partial<ScaleSettings>): void => {
    uebergang.current?.abbrechen();
    setScale({ ...patch, preset: null });
  };

  return (
    <div role="group" aria-label={t('panel.scale')} className="flex flex-col gap-2">
      <h3 className={`${ABSCHNITT_TITEL} mb-0 px-2`}>{t('panel.scale')}</h3>
      {ereignis || himmel ? (
        <p className="m-0 px-2 text-[13px]">{t(ereignis ? 'scale.gesperrtEreignis' : 'scale.gesperrtHimmel')}</p>
      ) : (
        <>
          <div className={WAHL}>
            {PRESET_NAMEN.map((name) => (
              <button
                key={name}
                type="button"
                aria-pressed={scale.preset === name}
                onClick={() => { waehlePreset(name); }}
                className={wahlKnopf(scale.preset === name)}
              >
                {t(`scale.preset.${name}`)}
              </button>
            ))}
          </div>
          <Feineinstellung>
            <ReglerZeile
              titel={t('scale.size')}
              wert={`${formatZahl(scale.sizeScale, 1)}×`}
              min={0} max={1} step={0.001}
              value={groesseZuRegler(scale.sizeScale)}
              onChange={(wert) => { vonHand({ sizeScale: reglerZuGroesse(wert) }); }}
            />
            <ReglerZeile
              titel={t('scale.distance')}
              wert={formatZahl(scale.distanceExponent)}
              min={0.35} max={1} step={0.005}
              value={scale.distanceExponent}
              onChange={(wert) => { vonHand({ distanceExponent: wert }); }}
            />
            <ReglerZeile
              titel={t('scale.sunDamping')}
              wert={formatZahl(scale.sunDamping)}
              min={0.1} max={1} step={0.01}
              value={scale.sunDamping}
              onChange={(wert) => { vonHand({ sunDamping: wert }); }}
            />
          </Feineinstellung>
        </>
      )}
    </div>
  );
}
