import { create } from 'zustand';

/** Die Werkzeuge der Leiste; „teilen“ öffnet die Ecke oben rechts. */
export type Werkzeug = 'koerper' | 'kino' | 'ereignisse' | 'kamera' | 'darstellung' | 'teilen';

interface WerkzeugZustand {
  offen: Werkzeug | null;
  /** Infotext als Bogen; gilt nur im Kompaktmodus. */
  infoBogen: boolean;
  /**
   * Das Fenster soll beim nächsten Einhängen den Fokus übernehmen. Nur das
   * Öffnen setzt ihn; blendet die Oberfläche ein offenes Fenster wieder ein,
   * bleibt der Fokus, wo er ist. „suche“ richtet ihn auf das Suchfeld.
   */
  fokusWunsch: boolean | 'suche';
  /** Eingabe im Suchfeld; gilt nur, solange „Körper“ offen ist. */
  suche: string;
  oeffnen(w: Werkzeug): void;
  /** Das Fenster hat den Fokus übernommen. */
  fokusErfuellt(): void;
  /** Öffnet `w`, schließt es, falls es schon offen ist, und ersetzt ein anderes. */
  kippen(w: Werkzeug): void;
  kippenInfo(): void;
  schliessen(): void;
  /** Öffnet „Körper“ mit dieser Eingabe; der Fokus bleibt, wo er ist. */
  suchen(eingabe: string): void;
  /** Öffnet „Körper“ und setzt den Fokus ins Suchfeld (Taste /). */
  zurSuche(): void;
}

/**
 * Welches Werkzeug ist offen? Höchstens eines, und nie zugleich mit dem
 * Infobogen. Bewusst ein eigener kleiner Zustand statt eines Feldes im
 * App-Store: Er kommt weder in Sitzung und Link noch in Ansichten.
 */
export const useWerkzeug = create<WerkzeugZustand>((set) => ({
  offen: null,
  infoBogen: false,
  fokusWunsch: false,
  suche: '',
  oeffnen: (offen) => { set({ offen, infoBogen: false, fokusWunsch: true, suche: '' }); },
  fokusErfuellt: () => { set({ fokusWunsch: false }); },
  kippen: (w) => { set((s) => ({ offen: s.offen === w ? null : w, infoBogen: false, fokusWunsch: s.offen !== w, suche: '' })); },
  kippenInfo: () => { set((s) => ({ offen: null, infoBogen: !s.infoBogen, fokusWunsch: false, suche: '' })); },
  schliessen: () => { set({ offen: null, infoBogen: false, fokusWunsch: false, suche: '' }); },
  suchen: (suche) => { set({ offen: 'koerper', infoBogen: false, fokusWunsch: false, suche }); },
  zurSuche: () => {
    set((s) => ({ offen: 'koerper', infoBogen: false, fokusWunsch: 'suche', suche: s.suche }));
  },
}));

/** Kennung der Schaltfläche eines Werkzeugs; dorthin kehrt der Fokus zurück. */
export const werkzeugKnopfId = (w: Werkzeug): string => `werkzeug-${w}`;

/** Kennung des Fensters für `aria-controls`. */
export const WERKZEUGFENSTER_ID = 'werkzeugfenster';

/** Kennung des Suchfelds; es steht je nach Breite in der Kopfzeile oder im Fenster. */
export const SUCHFELD_ID = 'suchfeld';
