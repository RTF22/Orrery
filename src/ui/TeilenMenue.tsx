import { useEffect, useRef, useState } from 'react';
import { useStore } from '../store';
import { zurueckgesetzt } from '../store/persist';
import { dateToJd } from '../sim/time';
import { lesbarerLink, einbettCode } from '../store/deeplink';
import { t } from './i18n';
import { cinemaAktiv, stopCinema } from './cinemaControl';
import { grobJetzt } from './infokarte/geraet';
import { useGrob } from './fenster';
import { useSitzungMerken } from './useSitzungMerken';
import { Schalter } from './Schalter';
import { useInfoWahl } from './info/infoWahl';
import { AnsichtenPanel } from './panels/AnsichtenPanel';
import { KNOPF, listenZeile } from './stil';

/** So lange steht die Rückmeldung nach dem Kopieren. */
const MELDUNG_MS = 2000;

/**
 * Menü „Teilen und speichern“: Link, Einbettung, Ansichten, „Sitzung merken“
 * und Zurücksetzen. Rückmeldungen stehen im Menü selbst.
 */
export function TeilenMenue(): React.JSX.Element {
  const replaceAll = useStore((s) => s.replaceAll);
  const eingebettet = useStore((s) => s.ui.eingebettet);
  // Reaktiv (anders als grobJetzt() beim Klick auf „Link kopieren"): Der
  // Knopf „Einbetten" muss verschwinden, sobald sich der Zeigertyp ändert,
  // nicht erst beim nächsten Klick.
  const grob = useGrob();
  const [merken, setMerken] = useSitzungMerken();
  const [meldung, setMeldung] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Ein laufender Timer darf den Komponentenwechsel nicht überleben.
  // In der Demo bleibt das Menü erhalten; ohne Uhr bliebe die Meldung stehen.
  useEffect(() => () => {
    if (timer.current !== null) clearTimeout(timer.current);
    setMeldung(null);
  }, []);

  const melde = (schluessel: string): void => {
    setMeldung(schluessel);
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setMeldung(null);
      timer.current = null;
    }, MELDUNG_MS);
  };

  const zwischenablage = async (link: string): Promise<void> => {
    try {
      // Ohne sicheren Kontext fehlt navigator.clipboard ganz; der Zugriff
      // wirft dann synchron und landet ebenfalls im Rückfall.
      await navigator.clipboard.writeText(link);
      melde('header.copied');
    } catch {
      // Rückfall: Fragment in die Adresszeile, der nächste Start verbraucht es.
      window.history.replaceState(null, '', link);
      melde('header.copyFallback');
    }
  };

  const linkKopieren = async (): Promise<void> => {
    const link = lesbarerLink(useStore.getState(), window.location);
    // Native Freigabe nur an Touchgeräten (dieselbe Abfrage wie useGrob in
    // ui/fenster.ts); am Desktop bleibt es bei der Zwischenablage, auch wenn
    // der Browser navigator.share anbietet.
    if (grobJetzt() && typeof navigator.share === 'function') {
      try {
        await navigator.share({ url: link, title: t('app.title') });
        return;
      } catch (fehler) {
        // Abbruch im Freigabe-Menü: still, keine Meldung. Jeder andere Fehler
        // fällt wie bisher auf die Zwischenablage zurück.
        if (fehler instanceof DOMException && fehler.name === 'AbortError') return;
      }
    }
    await zwischenablage(link);
  };

  const einbetten = async (): Promise<void> => {
    const code = einbettCode(useStore.getState(), t('header.embedTitle'));
    try {
      await navigator.clipboard.writeText(code);
      melde('header.embedCopied');
    } catch {
      // Anders als „Link kopieren": kein Rückfall in die Adresszeile, der
      // iframe-Code wäre dort nutzlos.
      melde('header.embedCopyFailed');
    }
  };

  const zuruecksetzen = (): void => {
    // Ein laufendes oder angehaltenes Kino zuerst beenden: Sonst wechselte
    // die Grundlage des Infopanels (Szene → Sonne) im selben Zug, in dem ein
    // schon gewähltes Sonnensystem gleich bliebe, und der Themenverfall
    // (ui/info/themaVerfall.ts) verwürfe es.
    if (cinemaAktiv()) stopCinema();
    useInfoWahl.setState({ gewaehlt: false });
    replaceAll(zurueckgesetzt(useStore.getState(), dateToJd(new Date())));
  };

  return (
    <>
      <div className="flex flex-col">
        <button type="button" className={listenZeile(false)} onClick={() => { void linkKopieren(); }}>
          {t('header.copyLink')}
        </button>
        {/* Fehlt an Touchgeräten (dort ist ein iframe-Code ohnehin unpraktisch)
            und wenn Orrery selbst schon in einem iframe läuft. */}
        {!grob && !eingebettet && (
          <button
            type="button"
            className={listenZeile(false)}
            title={t('header.embedTooltip')}
            onClick={() => { void einbetten(); }}
          >
            {t('header.embed')}
          </button>
        )}
        {/* Immer im Baum, damit die Live-Region beim ersten Text schon existiert. */}
        <p role="status" data-testid="teilen-meldung" className="m-0 min-h-5 px-2 text-[13px] text-sonne">
          {meldung === null ? '' : t(meldung)}
        </p>
      </div>
      <AnsichtenPanel />
      <div className="flex flex-col gap-2 border-t border-linie pt-2">
        {/* Im iframe wird ohnehin nichts gemerkt (main.tsx lässt
            sicherungStarten dort aus). */}
        {!eingebettet && (
          <Schalter an={merken} onAendern={setMerken}>{t('display.rememberSession')}</Schalter>
        )}
        <button type="button" className={`${KNOPF} mx-2`} onClick={zuruecksetzen}>
          {t('header.reset')}
        </button>
      </div>
    </>
  );
}
