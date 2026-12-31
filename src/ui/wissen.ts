import { SCENES } from '../data/scenes';
import { WISSEN_ERSATZ, WISSEN_SLUGS, type WissenKennung } from '../data/wissen';
import type { Sprache } from './i18n';
import { grundlage, type Auswahlzustand } from './info/aktuellerText';
import { kennungAus } from './info/kennung';

const eigene = (kennung: string): WissenKennung | null =>
  Object.hasOwn(WISSEN_SLUGS, kennung) ? (kennung as WissenKennung) : null;

const seiteOderErsatz = (kennung: string): WissenKennung | null => eigene(kennung) ?? WISSEN_ERSATZ[kennung] ?? null;

/**
 * Die Wissensseite, die zum gerade Gezeigten passt oder ihm am nächsten ist: erst im freien Flug
 * der Körper, bei dem man ist, dann das gewählte Thema, dann die Finsternis der Ereignisansicht, dann die Kinoszene oder das Kameraziel.
 * `null` heißt Übersicht.
 */
export function wissenKennung(s: Auswahlzustand): WissenKennung | null {
  // Im Flug bleibt das Ziel stehen, nur `refId` wandert mit, und ein Thema (etwa das vom Start)
  // verfällt nicht. Die Sonne als Bezug heißt meist nur „kein Körper in der Nähe“.
  const { mode, targetId, fly } = s.camera;
  if (mode === 'fly' && fly.refId !== 'sun' && fly.refId !== targetId) {
    const beimKoerper = eigene(`objekt:${fly.refId}`);
    if (beimKoerper !== null) return beimKoerper;
  }
  const { thema } = s.ui.info;
  const zumThema = thema === null ? null : seiteOderErsatz(`thema:${thema}`);
  if (zumThema !== null) return zumThema;
  if (s.ui.ereignis !== null) return 'thema:finsternis';

  const gezeigt = grundlage(s);
  const { art, kennung } = kennungAus(gezeigt);
  if (art !== 'szene') return eigene(gezeigt);
  const ziel = SCENES.find((x) => x.id === kennung)?.targetId;
  return WISSEN_ERSATZ[gezeigt] ?? eigene(`objekt:${ziel}`);
}

/** Die statischen Wissensseiten liegen neben der App; es gibt sie nur im Build (scripts/wissen-bauen.ts). */
export const wissenAdresse = (sprache: Sprache, kennung: WissenKennung | null = null): string => {
  const uebersicht = `${import.meta.env.BASE_URL}wissen/${sprache}/`;
  return kennung === null ? uebersicht : `${uebersicht}${WISSEN_SLUGS[kennung][sprache]}/`;
};
