import { create } from 'zustand';
import { useStore } from '../../store';
import type { AppState } from '../../store/types';
import { oberflaecheJetztSichtbar } from '../idle';
import { useWerkzeug } from '../werkzeug';
import { INFO_PANEL, infoOffen, istSchmal } from './konstanten';

interface InfoWahl {
  /**
   * Hat der Nutzer etwas ausgewählt (Körper, Verweis, Thema oder Link mit
   * Ziel)? Dann öffnet sich der Infotext auf breiten Bildschirmen von selbst.
   */
  gewaehlt: boolean;
  /**
   * Wohin der Fokus nach dem Öffnen oder Schließen von Hand gehört: in den
   * Infotext oder auf den Knopf, der ihn wieder öffnet. Öffnet er sich durch
   * eine Auswahl, bleibt der Fokus, wo er ist.
   */
  fokusWunsch: 'text' | 'knopf' | null;
}

/** Bewusst flüchtig wie ui/werkzeug.ts: weder in Sitzung und Link noch in Ansichten. */
export const useInfoWahl = create<InfoWahl>(() => ({ gewaehlt: false, fokusWunsch: null }));

/** Kino, auch das angehaltene (wie cinemaAktiv in ui/cinemaControl.ts), oder Ereignisansicht. */
export const vorstellungLaeuft = (s: Pick<AppState, 'cinema' | 'camera' | 'ui'>): boolean =>
  s.cinema.running || s.camera.mode === 'cinema' || s.ui.ereignis !== null;

/** Dieselbe Frage wie `offen` in useInfoSpalte (./spalte), außerhalb von React. */
export function infoOffenJetzt(): boolean {
  if (istSchmal()) return useWerkzeug.getState().infoBogen;
  const s = useStore.getState();
  return infoOffen(s.ui.panels, useInfoWahl.getState().gewaehlt, vorstellungLaeuft(s));
}

/** Im Kompaktmodus kippt nur der Bogen; ui.panels bleibt die Wahl für breite Bildschirme. */
function stelle(offen: boolean): void {
  if (istSchmal()) {
    if (useWerkzeug.getState().infoBogen !== offen) useWerkzeug.getState().kippenInfo();
    return;
  }
  const { ui, setUi } = useStore.getState();
  setUi({ panels: { ...ui.panels, [INFO_PANEL]: offen } });
}

export function infoOeffnen(): void {
  // Ausgeblendet gäbe es kein Ziel; der Wunsch bliebe stehen und risse den
  // Fokus beim Einblenden mit.
  useInfoWahl.setState({ fokusWunsch: oberflaecheJetztSichtbar() ? 'text' : null });
  stelle(true);
}

/** Bleibende Wahl „zu“, bis der Nutzer den Text wieder öffnet. */
export function infoSchliessen(): void {
  // Der Fokus wandert nur, wenn er mit dem Infotext verschwände.
  const imText = typeof document !== 'undefined' && document.activeElement?.closest('.info-panel') != null;
  useInfoWahl.setState({ fokusWunsch: imText ? 'knopf' : null });
  stelle(false);
}

/** Taste I und das Textsymbol der Zeitleiste. */
export function infoUmschalten(): void {
  if (infoOffenJetzt()) infoSchliessen();
  else infoOeffnen();
}
