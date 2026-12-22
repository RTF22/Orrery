import { useStore } from '../../store';
import { INFO_BREITE_MAX_REM, INFO_BREITE_MIN_REM } from '../../store/types';
import { remPx, spaltenBreite, useFensterbreite, useSchmal } from '../fenster';
import { useWerkzeug } from '../werkzeug';
import { infoOffen } from './konstanten';
import { useInfoWahl, vorstellungLaeuft } from './infoWahl';

/** Höchstbreite als Anteil der Fensterbreite. */
const BREITE_MAX_ANTEIL = 0.6;

/** Abstand der Zeitleiste zum Infotext in px. */
const ABSTAND_PX = 10;

/**
 * Ist der Infotext offen, und wie breit steht er (rem)? Im Kompaktmodus zählt
 * der Infobogen (ui/werkzeug.ts), sonst infoOffen. `platzPx` ist die Breite,
 * die er samt Abstand der Zeitleiste und dem Lupenhinweis nimmt; ein Bogen
 * nimmt ihnen keine.
 */
export function useInfoSpalte(): { offen: boolean; breite: number; obergrenze: number; platzPx: number } {
  const schmal = useSchmal();
  const bogen = useWerkzeug((s) => s.infoBogen);
  const panels = useStore((s) => s.ui.panels);
  const gespeichert = useStore((s) => s.ui.info.breiteRem);
  const gewaehlt = useInfoWahl((s) => s.gewaehlt);
  const vorstellung = useStore(vorstellungLaeuft);
  const fensterbreite = useFensterbreite();
  const offen = schmal ? bogen : infoOffen(panels, gewaehlt, vorstellung);
  const mass = spaltenBreite(gespeichert, INFO_BREITE_MIN_REM, INFO_BREITE_MAX_REM, BREITE_MAX_ANTEIL, fensterbreite);
  return { offen, ...mass, platzPx: offen && !schmal ? mass.breite * remPx() + ABSTAND_PX : 0 };
}
