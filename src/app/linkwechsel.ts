import { fragmentAuswerten } from '../store/deeplink';

/**
 * Gilt das ausgewertete Fragment als Link? Ja, sobald ein Schlüssel gültig ist
 * (p, date, body, scene, event, view, lang, ui).
 */
export const istLink = (ergebnis: ReturnType<typeof fragmentAuswerten>): boolean =>
  ergebnis !== null && (ergebnis.patch !== null || ergebnis.szeneId !== null || ergebnis.ereignisId !== null);

/**
 * Ein Link, der in einem Tab mit laufender Anwendung geöffnet wird, ändert nur
 * das Fragment; der Browser lädt nichts. Ein gültiger geht an `anwenden`
 * (app/main.tsx), das ihn ohne Neuladen über eine Blende zeigt und das Fragment
 * sofort mit replaceState entfernt: Das löst kein `hashchange` aus, und derselbe
 * Link wirkt auch ein zweites Mal.
 */
export function linkWechselAnhaengen(
  fenster: Pick<Window, 'addEventListener' | 'removeEventListener' | 'location'>,
  jetztJd: number,
  anwenden: (hash: string) => void,
): () => void {
  const beiWechsel = (): void => {
    const { hash } = fenster.location;
    if (istLink(fragmentAuswerten(hash, jetztJd))) anwenden(hash);
  };
  fenster.addEventListener('hashchange', beiWechsel);
  return () => { fenster.removeEventListener('hashchange', beiWechsel); };
}

/** Nennt das Fragment einen bekannten Schlüssel, auch mit ungültigem Wert? Dann startet keine Demo. */
export const nenntLink = (hash: string): boolean => /[#&](?:p|date|body|scene|event|view|lang|ui)=/.test(hash);

/** Link, mit dem dieser Tab geöffnet wurde; `vorstellung`: Sein Ereignis oder seine Szene läuft noch. */
export interface GemerkterLink { hash: string; vorstellung: boolean }

type Verlauf = Pick<History, 'state' | 'replaceState'>;

/**
 * Der Start entfernt den Link aus der Adresse. Damit ein erneutes Laden
 * (Neuladen, wiederhergestellter Tab) nicht in der Demo statt am Ziel landet,
 * bleibt er im Verlaufseintrag des Tabs, der das Neuladen übersteht und kein
 * Speicher der Seite ist.
 */
export function linkMerken(verlauf: Verlauf, link: GemerkterLink, adresse?: string): void {
  verlauf.replaceState({ orreryLink: link }, '', adresse);
}

export function gemerkterLink(verlauf: Pick<History, 'state'>): GemerkterLink | null {
  const link = (verlauf.state as { orreryLink?: Partial<GemerkterLink> } | null)?.orreryLink;
  return typeof link?.hash === 'string' ? { hash: link.hash, vorstellung: link.vorstellung === true } : null;
}
