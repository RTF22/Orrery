import { useEffect } from 'react';
import { useStore } from '../../store';
import { setSprache, sprache, t } from './index';
import type { Sprache } from './index';

/**
 * Koppelt die Modulvariable von t() an ui.language. setSprache läuft
 * synchron während des Renderns: Ein Effekt käme einen Durchlauf zu spät,
 * und alle Kinder von App lesen t() im selben Durchlauf. Alle Panels sind
 * Kinder von App, ein Sprachwechsel zeichnet also den gesamten Baum neu. Wer
 * außerhalb davon steht und übersetzt, ruft den Hook selbst (OhneGrafikHinweis).
 */
export function useSprache(): Sprache {
  const language = useStore((s) => s.ui.language);
  if (sprache() !== language) setSprache(language);

  useEffect(() => {
    document.documentElement.lang = language;
    document.title = t('app.dokumenttitel');
  }, [language]);

  return language;
}
