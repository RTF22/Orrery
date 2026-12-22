import { useEffect, useRef } from 'react';
import { useStore } from '../store';
import { bodenAngebot, bodenFolgen, regieGeloest } from '../render/boden/blick';
import { ansichtWechseln } from './ereignisse/ablauf';
import { bodenstand } from './ereignisse/bodenstand';
import { blenden } from './blende';
import { wenigerBewegung } from './bewegung';
import { useLiveJd } from './info/useLiveJd';
import { t } from './i18n';
import { KNOPF, wahlKnopf } from './stil';

/** Eigener Baustein, damit nur er viermal je Sekunde neu zeichnet; bewusst keine laufende Ansage. */
function Standzeile(): React.JSX.Element {
  useLiveJd();
  // Auch bei angehaltener Uhr: Der Filter hängt am Bildwinkel.
  useStore((s) => s.ui.ereignis?.blick);
  const teile = bodenstand(useStore.getState(), window.innerWidth / window.innerHeight, wenigerBewegung());
  return (
    <p className="standzeile m-0 text-leise" data-stand="">
      {teile.map((teil) => <span key={teil}>{teil}</span>)}
    </p>
  );
}

/** Wahl zwischen Boden und All, dazu „Kamera folgt“, solange Blick oder Zeit nicht der Regie folgen. */
export function Ansichtswahl(): React.JSX.Element | null {
  const kennung = useStore((s) => s.ui.ereignis?.kennung ?? null);
  const ansicht = useStore((s) => s.ui.ereignis?.ansicht ?? null);
  const eigen = useStore((s) => (s.ui.ereignis?.blick ?? null) !== null || regieGeloest(s));
  const wahl = useRef<HTMLDivElement>(null);
  const folgen = ansicht === 'boden' && eigen;
  // „Kamera folgt“ verschwindet mit seiner Wirkung; der Fokus geht auf die gewählte Ansicht.
  const fokusWunsch = useRef(false);
  useEffect(() => {
    if (folgen || !fokusWunsch.current) return;
    fokusWunsch.current = false;
    wahl.current?.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus({ preventScroll: true });
  }, [folgen]);
  if (kennung === null || bodenAngebot(kennung) === null) return null;
  const waehle = (ziel: 'boden' | 'all'): void => { if (ansicht !== ziel) ansichtWechseln(); };
  return (
    <>
      <div ref={wahl} role="group" aria-label={t('boden.ansicht')} className="flex flex-none gap-1">
        {(['boden', 'all'] as const).map((ziel) => (
          <button
            key={ziel}
            type="button"
            aria-pressed={ansicht === ziel}
            title={`${t(`boden.${ziel}`)} (B)`}
            className={`${wahlKnopf(ansicht === ziel)} pointer-coarse:min-h-11`}
            onClick={() => { waehle(ziel); }}
          >
            {t(`boden.${ziel}`)}
          </button>
        ))}
      </div>
      {folgen ? (
        <button
          type="button"
          title={t('boden.folgenHinweis')}
          className={`${KNOPF} flex-none pointer-coarse:min-h-11`}
          onClick={() => { fokusWunsch.current = true; blenden(bodenFolgen); }}
        >
          {t('boden.folgen')}
        </button>
      ) : null}
    </>
  );
}

/** Zeile über der Zeitleiste bei einer Sonnenfinsternis: Ansicht wählen, Stand am Himmel, eigener Blick. */
export function Bodenzeile(): React.JSX.Element | null {
  const da = useStore((s) => s.ui.ereignis !== null && bodenAngebot(s.ui.ereignis.kennung) !== null);
  const boden = useStore((s) => s.ui.ereignis?.ansicht === 'boden');
  if (!da) return null;
  return (
    <div className="bodenzeile glas pointer-events-auto" data-cinema-control="">
      <Ansichtswahl />
      {boden ? <Standzeile /> : null}
    </div>
  );
}
