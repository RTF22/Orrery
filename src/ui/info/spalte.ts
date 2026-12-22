import { useStore } from '../../store';
import { INFO_BREITE_MAX_REM, INFO_BREITE_MIN_REM } from '../../store/types';
import { spaltenBreite, useFensterbreite, useSchmal } from '../fenster';
import { useWerkzeug } from '../werkzeug';
import { infoOffen } from './konstanten';

/** Höchstbreite als Anteil der Fensterbreite. */
const BREITE_MAX_ANTEIL = 0.6;

/**
 * Ist der Infotext offen, und wie breit steht er (rem)? Im Kompaktmodus zählt
 * der Infobogen (ui/werkzeug.ts), sonst die gespeicherte Wahl. Die Zeitleiste
 * richtet ihren Platz nach derselben Angabe.
 */
export function useInfoSpalte(): { offen: boolean; breite: number; obergrenze: number } {
  const schmal = useSchmal();
  const bogen = useWerkzeug((s) => s.infoBogen);
  const panels = useStore((s) => s.ui.panels);
  const gespeichert = useStore((s) => s.ui.info.breiteRem);
  const fensterbreite = useFensterbreite();
  return {
    offen: schmal ? bogen : infoOffen(panels, false),
    ...spaltenBreite(gespeichert, INFO_BREITE_MIN_REM, INFO_BREITE_MAX_REM, BREITE_MAX_ANTEIL, fensterbreite),
  };
}
