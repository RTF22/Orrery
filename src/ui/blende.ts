import { create } from 'zustand';
import { kameraSchnittMelden } from '../render/camera/controller';
import { wenigerBewegung } from './bewegung';
import { useGrafik } from './ohneGrafik';

/**
 * Blende für Wechsel, die Kamera, Maßstab oder Datum weit versetzen: Das Bild
 * wird dunkel, dort wechselt der Zustand in einem Zug, dann hellt es auf. Bis
 * zum Dunkel läuft die alte Szene weiter. Die Fläche dazu ist `Blende`
 * (./BlendeFlaeche.tsx) mit `.blende` in index.css.
 *
 * Uhren statt Bildern führen den Ablauf, damit er auch ohne Bildschleife und
 * ohne Ereignisse des Stils endet; bleibt selbst das aus, öffnet index.css
 * die Fläche von allein.
 */

/** Dauer des Abdunkelns und Aufhellens; Zwillinge der Übergänge von `.blende` in index.css. */
export const BLENDE_ZU_MS = 500;
export const BLENDE_AUF_MS = 900;
/** Meldet der Stil das Dunkel nicht, gilt es nach dieser Zugabe als erreicht. */
export const BLENDE_ZUGABE_MS = 400;
/** So lange wartet das Dunkel höchstens auf das erste Bild des neuen Zustands. */
export const BLENDE_BILD_MS = 1000;

/** `zu`: wird dunkel; `dunkel`: der neue Zustand gilt, sein Bild steht noch aus; `auf`: hellt auf. */
export type BlendePhase = 'aus' | 'zu' | 'dunkel' | 'auf';

export const useBlende = create<{ phase: BlendePhase }>(() => ({ phase: 'aus' }));

/** Wird das Bild gerade dunkel? Dann bewirken Eingaben nichts (ui/demo/ausloeser.ts, ui/steuerung/anwenden.ts). */
export const blendeSchliesst = (): boolean => useBlende.getState().phase === 'zu';

/** Verdeckt die Fläche das Bild ganz? */
export const blendeDunkel = (): boolean => useBlende.getState().phase === 'dunkel';

const wechsel: (() => void)[] = [];
let uhr: ReturnType<typeof setTimeout> | undefined;

function setze(phase: BlendePhase, dauerMs?: number, danach?: () => void): void {
  clearTimeout(uhr);
  useBlende.setState({ phase });
  if (danach !== undefined) uhr = setTimeout(danach, dauerMs);
}

/** Ein Fehler in einem Wechsel darf das Bild nicht dunkel lassen. */
function wechseln(): void {
  for (const tu of wechsel.splice(0)) {
    try { tu(); } catch (fehler) { console.error('Wechsel fehlgeschlagen:', fehler); }
  }
  kameraSchnittMelden();
}

function aufhellen(): void {
  setze('auf', BLENDE_AUF_MS + BLENDE_ZUGABE_MS, () => { setze('aus'); });
}

/** Führt `tu` im Dunkeln aus; mit `prefers-reduced-motion`, im verborgenen Tab oder ohne 3D-Grafik sofort. */
export function blenden(tu: () => void): void {
  wechsel.push(tu);
  if (wenigerBewegung() || document.visibilityState === 'hidden' || useGrafik.getState().fehlt) {
    if (useBlende.getState().phase === 'zu') blendeSofort();
    else wechseln();
    return;
  }
  const { phase } = useBlende.getState();
  if (phase === 'zu') return;
  if (phase === 'dunkel') { wechseln(); return; }
  setze('zu', BLENDE_ZU_MS + BLENDE_ZUGABE_MS, blendeGeschlossen);
}

/** Die Fläche deckt: Jetzt wechselt der Zustand. */
export function blendeGeschlossen(): void {
  if (!blendeSchliesst()) return;
  setze('dunkel', BLENDE_BILD_MS, aufhellen);
  wechseln();
}

/** Ein Bild ist gezeichnet (Bildschleife in app/main.tsx); im Dunkeln ist es das erste des neuen Zustands. */
export function blendeBild(): void {
  if (blendeDunkel()) aufhellen();
}

/** Beendet die Blende ohne Verzug; ein ausstehender Wechsel gilt sofort. */
export function blendeSofort(): void {
  const { phase } = useBlende.getState();
  if (phase === 'aus') return;
  if (phase === 'zu') {
    // Als dunkel führen, damit auch die Bildmitte ohne Übergang wechselt.
    setze('dunkel');
    wechseln();
  }
  setze('aus');
}
