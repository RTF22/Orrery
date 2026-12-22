/** Gemeinsame Klassen der Bedienelemente in den Werkzeugfenstern. */

export const ABSCHNITT_TITEL = 'm-0 mb-1.5 text-[12.5px] font-normal text-leise';

export const KNOPF = 'min-h-9 rounded-lg border border-linie px-3 py-1 hover:border-sonne hover:text-sonne disabled:opacity-40 disabled:hover:border-linie disabled:hover:text-inherit';

/** Die eine wichtigste Handlung eines Fensters. */
export const HAUPTKNOPF = 'flex min-h-10 w-full items-center justify-center gap-2 rounded-lg bg-sonne px-3 font-semibold text-nacht hover:brightness-110';

/** Gruppe einander ausschließender Knöpfe. */
export const WAHL = 'flex flex-wrap gap-1 rounded-lg bg-black/30 p-1';
export const wahlKnopf = (an: boolean): string =>
  `min-h-8 flex-auto rounded-md px-2 py-0.5 text-[13px] ${an ? 'bg-sonne-matt text-sonne' : 'text-leise hover:text-schrift'}`;

/** Zeile einer Liste, die als Ganzes eine Schaltfläche ist. */
export const listenZeile = (an: boolean): string =>
  `flex min-h-9 w-full items-center gap-2 rounded-lg px-2 py-1 text-left ${an ? 'bg-sonne-matt text-sonne' : 'hover:bg-white/5'}`;

/** Eingabefeld: dunkler Grund und Rand in der Farbe der Reglerspur (mindestens 3 : 1), damit es sich abhebt. */
export const FELD = 'min-h-9 min-w-0 rounded-lg border border-(--spur) bg-nacht px-2 py-1 [color-scheme:dark]';
