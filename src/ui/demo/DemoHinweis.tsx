import { useEffect } from 'react';
import { ablageHolen } from '../../store/persist';
import { t } from '../i18n';
import { useGrob } from '../fenster';
import { useInfoSpalte } from '../info/spalte';
import { gesehenMerken, useInfoKarte } from '../infokarte/zustand';
import { useSteuerKarte } from '../steuerkarte/zustand';
import { useWerkzeug } from '../werkzeug';
import { useDemo, vorhangWeg } from './ablauf';
import { HINWEIS_GESEHEN_MS, steuerhinweisWeicht, useDemoHinweis } from './hinweis';
import type { HinweisArt } from './hinweis';

const text = (art: HinweisArt, grob: boolean): string => {
  if (art === 'demo') return t(grob ? 'demo.beendenTouch' : 'demo.beenden');
  return t(grob ? 'demo.steuernTouch' : 'demo.steuern');
};

/**
 * Hinweis am unteren Rand: in der Demo, wie man sie beendet, danach einmalig,
 * wie man sich bewegt. Die Schrift blendet nur aus und ein; Vorleseprogramme
 * bekommen den Text getrennt davon genau einmal.
 */
export function DemoHinweis(): React.JSX.Element {
  const { art, an, ansage, sofort } = useDemoHinweis();
  const grob = useGrob();
  const karteOffen = [useInfoKarte((s) => s.offen), useSteuerKarte((s) => s.offen)].includes(true);
  const werkzeug = useWerkzeug((s) => s.offen);
  const { offen: infoOffen } = useInfoSpalte();
  useEffect(() => {
    if (werkzeug !== null || infoOffen || karteOffen) steuerhinweisWeicht();
  }, [werkzeug, infoOffen, karteOffen]);
  // Am Handy läge er sonst auf einem Bogen, der schon vor der Demo offen war.
  const bogenOffen = useWerkzeug((s) => s.infoBogen || s.offen !== null) && grob;
  const sichtbar = an && (art === 'demo' || (!karteOffen && !bogenOffen));
  const steuernSichtbar = sichtbar && art === 'steuern';
  useEffect(() => {
    if (!steuernSichtbar) return;
    const uhr = setTimeout(() => {
      if (document.visibilityState !== 'hidden') gesehenMerken(ablageHolen());
    }, HINWEIS_GESEHEN_MS);
    return () => { clearTimeout(uhr); };
  }, [steuernSichtbar]);
  return (
    <>
      <div aria-hidden="true" className={`demo-hinweis ${art === 'demo' ? '' : 'ueber-zeit'} ${sichtbar ? 'an' : ''} ${sofort ? 'sofort' : ''}`}>
        {text(art, grob)}
      </div>
      <div role="status" className="sr-only">{ansage === null || !sichtbar ? '' : text(ansage, grob)}</div>
    </>
  );
}

/**
 * Dunkle Fläche über der Szene, bis der erste Körper geladen ist. Öffnet sich nach
 * spätestens 6 s allein durch CSS, auch wenn die Bildschleife stockt.
 */
export function DemoVorhang(): React.JSX.Element | null {
  const vorhang = useDemo((s) => s.vorhang);
  if (vorhang === null) return null;
  return (
    <div
      aria-hidden="true"
      data-testid="vorhang"
      className={`vorhang ${vorhang === 'auf' ? 'auf' : ''}`}
      onAnimationEnd={vorhangWeg}
    />
  );
}
