import { fragmentAuswerten } from '../store/deeplink';

/**
 * Gilt das ausgewertete Fragment als Link? Ja, sobald ein Schlüssel gültig ist
 * (p, date, body, scene, event, view, lang, ui).
 */
export const istLink = (ergebnis: ReturnType<typeof fragmentAuswerten>): boolean =>
  ergebnis !== null && (ergebnis.patch !== null || ergebnis.szeneId !== null || ergebnis.ereignisId !== null);

/**
 * Ein Link, der in einem Tab mit laufender Anwendung geöffnet wird, ändert nur
 * das Fragment; der Browser lädt nichts. Ein gültiger lädt die Seite deshalb
 * neu und nimmt so denselben Weg wie jeder andere. Der Start entfernt das
 * Fragment mit replaceState, das kein `hashchange` auslöst: Es gibt keine
 * Schleife, und derselbe Link wirkt auch ein zweites Mal.
 */
export function linkWechselAnhaengen(
  fenster: Pick<Window, 'addEventListener' | 'removeEventListener' | 'location'>,
  jetztJd: number,
  neuLaden: () => void = () => { fenster.location.reload(); },
): () => void {
  const beiWechsel = (): void => {
    if (istLink(fragmentAuswerten(fenster.location.hash, jetztJd))) neuLaden();
  };
  fenster.addEventListener('hashchange', beiWechsel);
  return () => { fenster.removeEventListener('hashchange', beiWechsel); };
}
