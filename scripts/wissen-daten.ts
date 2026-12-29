/**
 * Verzeichnis der Wissensseiten (dist/wissen/): Adressen, Titel, Beschreibungen und die
 * Ansicht in der App, zu der jede Seite führt. Der Seitentext selbst kommt wortgleich aus
 * src/data/texte/ (wissen-bauen.ts); hier stehen nur die Angaben, die es in der App nicht gibt.
 *
 * Ein Slug ist Teil einer öffentlichen Adresse und wird nach der Veröffentlichung nicht mehr
 * geändert: Der Upload löscht alte Ordner nicht, die Seite läge sonst doppelt auf dem Server.
 */
import { SEITEN_STAMM } from './doku-vorlage.ts';
import type { Sprache } from './doku-bauen.ts';

/** Ziel in der App: Parameter des Fragments samt Wert (src/store/deeplink.ts). */
export type Ansicht =
  | { parameter: 'event' | 'scene' | 'body'; wert: string };

export interface WissenSeite {
  /** Kennung wie in den Texten, etwa `thema:finsternis` oder `objekt:earth`. */
  kennung: `${'thema' | 'objekt'}:${string}`;
  slug: Record<Sprache, string>;
  titel: Record<Sprache, string>;
  /** Höchstens 160 Zeichen, sonst kürzt die Suchmaschine. */
  beschreibung: Record<Sprache, string>;
  /** Ziel von „In Orrery ansehen“. */
  ansicht: Ansicht;
  /** Weitere Ansicht mit eigener Beschriftung. */
  nebenansicht?: { ansicht: Ansicht; text: Record<Sprache, string> };
}

export const WISSEN_SEITEN: readonly WissenSeite[] = [
  {
    kennung: 'thema:finsternis',
    slug: { de: 'finsternisse', en: 'eclipses' },
    titel: {
      de: 'Wie entsteht eine Sonnen- oder Mondfinsternis?',
      en: 'How do solar and lunar eclipses happen?',
    },
    beschreibung: {
      de: 'Wann verdeckt der Mond die Sonne, und wann steht er im Schatten der Erde? Kurz und genauer erklärt, mit Links in die 3D-Simulation Orrery.',
      en: "When does the Moon cover the Sun, and when does it enter the Earth's shadow? Explained briefly and in more detail, with links to the 3D simulation Orrery.",
    },
    ansicht: { parameter: 'event', wert: 'sofi-2027-08-02' },
    nebenansicht: {
      ansicht: { parameter: 'scene', wert: 'mondfinsternis' },
      text: { de: 'Mondfinsternis ansehen', en: 'View a lunar eclipse' },
    },
  },
];

export function wissenSeite(kennung: string): WissenSeite | undefined {
  return WISSEN_SEITEN.find((s) => s.kennung === kennung);
}

/** Absolute Adresse einer Wissensseite, für Canonical, hreflang und Sitemap. */
export function wissenAdresse(sprache: Sprache, seite: WissenSeite): string {
  return `${SEITEN_STAMM}/wissen/${sprache}/${seite.slug[sprache]}/`;
}
