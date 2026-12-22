import { create } from 'zustand';
import { ablageHolen, type Ablage } from '../../store/persist';

/** Reiter der Info-Karte (Entwurf Info-Karte §3). */
export type InfoReiter = 'app' | 'bedienung' | 'ueber';

/** Merkmal „schon gesehen“ in der Ablage des Browsers, Wert '1'. */
export const SCHLUESSEL_INFOKARTE = 'orrery.infokarte.gesehen.v1';

/** Schon der Zugriff kann werfen (gesperrte Websitedaten); dann gilt „nicht gesehen“. */
export function gesehen(ablage: Ablage | null): boolean {
  try {
    return ablage?.getItem(SCHLUESSEL_INFOKARTE) === '1';
  } catch {
    return false;
  }
}

/** Beim Schließen der Karte und mit dem Hinweis zur Steuerung nach der Demo. */
export function gesehenMerken(ablage: Ablage | null): void {
  try {
    ablage?.setItem(SCHLUESSEL_INFOKARTE, '1');
  } catch {
    // Ohne Ablage erscheint der Hinweis zur Steuerung nach der nächsten Demo eben wieder.
  }
}

/** „App“ zuerst nur auf Touchgeräten, die Orrery noch nicht als App nutzen. */
export function startReiter(grob: boolean, alsApp: boolean): InfoReiter {
  return grob && !alsApp ? 'app' : 'bedienung';
}

interface InfoKarteZustand {
  offen: boolean;
  reiter: InfoReiter;
  oeffnen(reiter: InfoReiter): void;
  /** Schließt und merkt „gesehen“. */
  schliessen(): void;
  setReiter(reiter: InfoReiter): void;
}

/**
 * Bewusst außerhalb des App-Stores wie useWerkzeug (ui/werkzeug.ts): Die Karte
 * gehört weder in Links noch in Sitzungen oder Ansichten, und „Zurücksetzen“
 * lässt sie unberührt.
 */
export const useInfoKarte = create<InfoKarteZustand>((set) => ({
  offen: false,
  reiter: 'bedienung',
  oeffnen: (reiter) => { set({ offen: true, reiter }); },
  schliessen: () => {
    gesehenMerken(ablageHolen());
    set({ offen: false });
  },
  setReiter: (reiter) => { set({ reiter }); },
}));
