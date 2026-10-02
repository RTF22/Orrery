import { create } from 'zustand';

/** Reiter der Ereigniskarte; heute nur die Finsternisse. */
export type EreignisReiter = 'finsternisse';

interface EreignisKarteZustand {
  offen: boolean;
  reiter: EreignisReiter;
  oeffnen(reiter?: EreignisReiter): void;
  schliessen(): void;
  setReiter(reiter: EreignisReiter): void;
}

/** Flüchtig wie useSteuerKarte: nicht in Link, Sitzung oder Ansicht. */
export const useEreignisKarte = create<EreignisKarteZustand>((set) => ({
  offen: false,
  reiter: 'finsternisse',
  oeffnen: (reiter = 'finsternisse') => { set({ offen: true, reiter }); },
  schliessen: () => { set({ offen: false }); },
  setReiter: (reiter) => { set({ reiter }); },
}));
