import type { Sprache } from './i18n';

/** Die statischen Wissensseiten liegen neben der App; es gibt sie nur im Build (scripts/wissen-bauen.ts). */
export const wissenAdresse = (sprache: Sprache): string => `${import.meta.env.BASE_URL}wissen/${sprache}/`;
