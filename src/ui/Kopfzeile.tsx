import { useEffect, useRef, useState } from 'react';
import { useStore } from '../store';
import { zurueckgesetzt } from '../store/persist';
import { dateToJd } from '../sim/time';
import { lesbarerLink, einbettCode } from '../store/deeplink';
import { t } from './i18n';
import { cinemaAktiv, stopCinema } from './cinemaControl';
import { useInfoKarte, startReiter } from './infokarte/zustand';
import { grobJetzt, laeuftAlsApp } from './infokarte/geraet';
import { useEreignisKarte } from './ereignisse/zustand';
import { useGrob } from './fenster';
import type { Sprache } from './i18n';

/**
 * „DE"/„EN" sind Sprachcodes, keine übersetzbaren Texte — sie stehen bewusst
 * als Literale und nicht in den Sprachdateien (Ausnahme von der
 * Literalregel).
 */
const SPRACHEN: readonly (readonly [Sprache, string, string])[] = [
  ['de', 'DE', 'language.de'],
  ['en', 'EN', 'language.en'],
];

/** So lange steht die Rückmeldung nach dem Kopieren. */
const MELDUNG_MS = 2000;

const KNOPF = 'rounded border border-transparent px-2 py-0.5 opacity-70 hover:opacity-100';

/** Grundform der Sprachknöpfe; ⓘ teilt sie. */
const SPRACHKNOPF = 'rounded border px-2 py-0.5 font-semibold';

/**
 * Schmale Leiste über der Panel-Spalte in zwei Zeilen: oben „Link kopieren",
 * „Zurücksetzen" und eine kurzlebige Statusmeldung, unten links ⓘ (öffnet
 * die Info-Karte) und rechts der Sprachschalter. Die weiteren Schaltflächen
 * aus dem Gesamtentwurf (UI aus, Vollbild, Kino) bekommen später hier ihren
 * Platz.
 */
export function Kopfzeile(): React.JSX.Element {
  const language = useStore((s) => s.ui.language);
  const setUi = useStore((s) => s.setUi);
  const replaceAll = useStore((s) => s.replaceAll);
  const oeffnen = useInfoKarte((s) => s.oeffnen);
  const eingebettet = useStore((s) => s.ui.eingebettet);
  // Reaktiv (anders als grobJetzt() beim Klick auf „Link kopieren"): Der
  // Knopf „Einbetten" muss verschwinden, sobald sich der Zeigertyp ändert,
  // nicht erst beim nächsten Klick.
  const grob = useGrob();
  const [meldung, setMeldung] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Ein laufender Timer darf den Komponentenwechsel nicht überleben.
  useEffect(() => () => { if (timer.current !== null) clearTimeout(timer.current); }, []);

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
    replaceAll(zurueckgesetzt(useStore.getState(), dateToJd(new Date())));
  };

  return (
    <header className="pointer-events-auto flex flex-col gap-1 rounded-lg border border-white/10 bg-slate-900/70 px-2 py-1 text-xs text-slate-100 backdrop-blur-md">
      <div className="flex flex-wrap items-center justify-end gap-1">
        <button type="button" className={KNOPF} onClick={() => { void linkKopieren(); }}>
          {t('header.copyLink')}
        </button>
        {/* Fehlt an Touchgeräten (dort ist ein iframe-Code ohnehin unpraktisch)
            und wenn Orrery selbst schon in einem iframe läuft (Feature
            Einbettung, Schritt 4). */}
        {!grob && !eingebettet && (
          <button
            type="button"
            className={KNOPF}
            title={t('header.embedTooltip')}
            onClick={() => { void einbetten(); }}
          >
            {t('header.embed')}
          </button>
        )}
        <button type="button" className={KNOPF} onClick={zuruecksetzen}>
          {t('header.reset')}
        </button>
        {/* Immer im Baum, damit die Live-Region beim ersten Text schon existiert. */}
        <span role="status" aria-live="polite" className="text-slate-300">
          {meldung === null ? '' : t(meldung)}
        </span>
      </div>
      {/* ⓘ links, Sprachschalter rechts; ⓘ im Stil der Sprachknöpfe. Das
          Zeichen ⓘ selbst fiele in der kleinen Schrift winzig aus, deshalb
          ein „i“ im Kreis aus Rahmen. */}
      <div className="flex items-center justify-between gap-1">
        <div className="flex items-center gap-1">
          <button
            type="button"
            className={`${SPRACHKNOPF} border-transparent opacity-70 hover:opacity-100`}
            aria-label={t('infokarte.knopf')}
            title={t('infokarte.knopf')}
            onClick={() => { oeffnen(startReiter(grobJetzt(), laeuftAlsApp())); }}
          >
            <span className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-current leading-none">
              i
            </span>
          </button>
          <button
            type="button"
            className={`${SPRACHKNOPF} border-transparent opacity-70 hover:opacity-100`}
            aria-label={t('ereignisse.knopf')}
            title={t('ereignisse.knopf')}
            onClick={() => { useEreignisKarte.getState().oeffnen(); }}
          >
            <span className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-current leading-none">
              ◐
            </span>
          </button>
        </div>
        <div role="group" aria-label={t('language.switch')} className="flex gap-1">
          {SPRACHEN.map(([code, kurz, schluessel]) => {
            const aktiv = code === language;
            return (
              <button
                key={code}
                type="button"
                aria-pressed={aktiv}
                aria-label={`${t(schluessel)} (${kurz})`}
                onClick={() => { setUi({ language: code }); }}
                className={`${SPRACHKNOPF} ${
                  aktiv
                    ? 'border-sky-300/60 bg-sky-400/20'
                    : 'border-transparent opacity-70 hover:opacity-100'
                }`}
              >
                {kurz}
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
}
