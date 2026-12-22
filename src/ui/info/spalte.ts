import { useStore } from '../../store';
import { INFO_BREITE_MAX_REM, INFO_BREITE_MIN_REM } from '../../store/types';
import { versatzFuer } from '../bildmitte';
import type { Versatz } from '../bildmitte';
import { RAND_PX, remPx, spaltenBreite, useFensterbreite, useSchmal } from '../fenster';
import { useWerkzeug } from '../werkzeug';
import { infoOffen, istQuer, istSchmal } from './konstanten';
import { infoOffenJetzt, useInfoWahl, vorstellungLaeuft } from './infoWahl';

/** Höchstbreite als Anteil der Fensterbreite. */
const BREITE_MAX_ANTEIL = 0.6;

/** Abstand der Zeitleiste zum Infotext in px. */
const ABSTAND_PX = 10;

/** Maße des Bogens im Kompaktmodus — Zwillinge von `.bogen` und --leistenhoehe in `src/index.css` (konstanten.test.ts prüft das). */
export const BOGEN_HOEHE_ANTEIL = 0.46;
export const BOGEN_BREITE_REM = 24;
export const BOGEN_BREITE_ANTEIL = 0.52;
export const LEISTENHOEHE_PX = 62;

const spalte = (gespeichert: number, fensterbreite: number | null): { breite: number; obergrenze: number } =>
  spaltenBreite(gespeichert, INFO_BREITE_MIN_REM, INFO_BREITE_MAX_REM, BREITE_MAX_ANTEIL, fensterbreite);

/**
 * Ist der Infotext offen, und wie breit steht er (rem)? Im Kompaktmodus zählt
 * der Infobogen (ui/werkzeug.ts), sonst infoOffen. `platzPx` ist die Breite,
 * die er samt Abstand der Zeitleiste nimmt, `verdecktPx` die vom Fensterrand
 * bis zu seiner linken Kante; ein Bogen ergibt 0.
 */
export function useInfoSpalte(): { offen: boolean; breite: number; obergrenze: number; platzPx: number; verdecktPx: number } {
  const schmal = useSchmal();
  const bogen = useWerkzeug((s) => s.infoBogen);
  const panels = useStore((s) => s.ui.panels);
  const gespeichert = useStore((s) => s.ui.info.breiteRem);
  const gewaehlt = useInfoWahl((s) => s.gewaehlt);
  const vorstellung = useStore(vorstellungLaeuft);
  const fensterbreite = useFensterbreite();
  const offen = schmal ? bogen : infoOffen(panels, gewaehlt, vorstellung);
  const mass = spalte(gespeichert, fensterbreite);
  const px = offen && !schmal ? mass.breite * remPx() : 0;
  return { offen, ...mass, platzPx: px === 0 ? 0 : px + ABSTAND_PX, verdecktPx: px === 0 ? 0 : px + RAND_PX };
}

/**
 * Versatz der Bildmitte, den der Infotext außerhalb einer Vorstellung ergibt,
 * aus Breite und Lage gerechnet statt gemessen: Direkt nach dem Ende des Kinos
 * steht er noch nicht wieder im Bild und hat nichts gemeldet
 * (`useBildmitte`). Null, wenn er zu oder die Oberfläche ausgeblendet ist.
 */
export function infoVersatzJetzt(): Versatz {
  const { ui } = useStore.getState();
  if (ui.hidden || !infoOffenJetzt()) return { x: 0, y: 0 };
  const fenster = { breite: window.innerWidth, hoehe: window.innerHeight };
  if (!istSchmal()) {
    const breite = spalte(ui.info.breiteRem, fenster.breite).breite * remPx();
    return versatzFuer('rechts', { links: fenster.breite - RAND_PX - breite, oben: 0, breite }, fenster);
  }
  if (istQuer()) {
    const breite = Math.min(BOGEN_BREITE_REM * remPx(), BOGEN_BREITE_ANTEIL * fenster.breite);
    return versatzFuer('links', { links: 0, oben: 0, breite }, fenster);
  }
  const oben = fenster.hoehe * (1 - BOGEN_HOEHE_ANTEIL) - LEISTENHOEHE_PX;
  return versatzFuer('unten', { links: 0, oben, breite: fenster.breite }, fenster);
}
