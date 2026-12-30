import { passt } from '../info/konstanten';

/** Läuft Orrery als installierte App (Manifest: display fullscreen; iOS: navigator.standalone)? */
export function laeuftAlsApp(): boolean {
  const ios = typeof navigator !== 'undefined'
    && (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return ios || passt('(display-mode: fullscreen)') || passt('(display-mode: standalone)');
}
