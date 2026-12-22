import { useStore } from '../../store';
import { WENIGER_BEWEGUNG, wenigerBewegung } from '../bewegung';
import { cinemaAktiv } from '../cinemaControl';
import { eingabeMelden, eingabeVermerken, ruheMs } from '../idle';
import { istSchmal } from '../info/konstanten';
import { infoOffenJetzt, vorstellungLaeuft } from '../info/infoWahl';
import { useInfoKarte } from '../infokarte/zustand';
import { istEingabefeld } from '../shortcuts/useShortcuts';
import { useSteuerKarte } from '../steuerkarte/zustand';
import { DOPPELTIPP_MS } from '../tippZiel';
import { useWerkzeug } from '../werkzeug';
import { blendeSchliesst, useBlende } from '../blende';
import { demoLaeuft, demoSeitMs, demoStarten, demoVonHand, demoWecken, useDemo } from './ablauf';
import { HINWEIS_MAUS_MS, hinweisZeigen } from './hinweis';

/**
 * Auslöser der Demo: Ruhe startet sie, die erste Eingabe beendet sie. Diese
 * Eingabe soll sonst nichts bewirken, deshalb fängt das Fenster sie samt allem
 * ab, was der Browser ihr folgen lässt (Loslassen, Klick, Mausereignisse nach
 * einer Berührung, das Nachlaufen des Mausrads). Solange eine Blende das Bild
 * abdunkelt (ui/blende.ts), bewirken Eingaben ebenso nichts.
 */

/** Ruhe bis zum Start der Demo; mit offenem Infotext länger, dort wird gelesen. */
export const RUHE_SEK = 120;
export const RUHE_LESEN_SEK = 300;
const PRUEF_MS = 1000;
/** Zuletzt durfte die Demo nicht anlaufen (Kino, offene Karte …); erst danach beginnt die Frist. */
let gesperrtMs = Number.NEGATIVE_INFINITY;

/** So lange nach dem Loslassen folgen Klick und nachgestellte Mausereignisse. */
const KLICK_FRIST_MS = 600;
/** Näher am weckenden Druck gilt ein zweiter kurz danach als sein Doppelklick. */
const DOPPEL_PX = 30;
/** Ohne Radereignis so lange gilt eine Radbewegung als beendet, spätestens nach RAD_MAX_MS. */
const RAD_PAUSE_MS = 200;
const RAD_MAX_MS = 1000;
/** Mausbewegung, ab der der Hinweis erscheint; der Browser meldet auch Bewegungen ohne Weg. */
const MAUS_PX = 2;

const ZEIGER = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'] as const;
const FOLGEN = [
  'mousedown', 'mousemove', 'mouseup', 'click', 'dblclick', 'auxclick', 'contextmenu',
  'touchstart', 'touchmove', 'touchend', 'touchcancel',
] as const;
const TASTEN = ['keydown', 'keypress', 'keyup'] as const;

const WECKTASTEN = new Set([
  'Enter', 'Tab', 'Escape', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown',
  'Backspace', 'Delete', 'Insert', 'Dead',
]);

/** Browserkürzel, reine Umschalttasten, Funktions- und Medientasten wecken nicht. */
export const wecktTaste = (e: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'altKey' | 'metaKey'>): boolean =>
  !e.ctrlKey && !e.altKey && !e.metaKey && (e.key.length === 1 || WECKTASTEN.has(e.key));

/** Bewirken Eingaben gerade nichts? */
const gesperrt = (): boolean => demoLaeuft() || blendeSchliesst();

function schlucken(e: Event): void {
  e.stopImmediatePropagation();
  // Bei Zeigerdruck und Berührung unterbliebe sonst der Klick, den die Frist erwartet.
  if (e.cancelable && !e.type.startsWith('pointer') && !e.type.startsWith('touch')) e.preventDefault();
}

/**
 * Hängt die Abfanghörer an das Fenster. Muss vor allen anderen Hörern in der
 * Einfangphase geschehen (Tastatur, Musik), damit sie die geschluckte Eingabe
 * nicht sehen. Gibt das Lösen zurück.
 */
export function ausloeserAnhaengen(fenster: Window = window): () => void {
  /** Zeiger, deren Druck die Demo beendet hat und die noch unten sind. */
  const zeiger = new Set<number>();
  let folgenBisMs = 0;
  let weckDruck: { ms: number; x: number; y: number } | null = null;
  const tasten = new Set<string>();
  /** Gedrückte Tasten, die gewirkt haben, und die, deren Wiederholungen seit Beginn einer Blende stumm sind. */
  const gehalten = new Set<string>();
  const stumm = new Set<string>();
  let radSeitMs = Number.NEGATIVE_INFINITY;
  let radZuletztMs = Number.NEGATIVE_INFINITY;
  let anker: { x: number; y: number } | null = null;

  /** Während einer Blende ohne Wirkung. */
  const wecken = (): void => {
    eingabeMelden();
    demoWecken();
  };

  const onZeiger = (roh: Event): void => {
    const e = roh as PointerEvent;
    eingabeVermerken();
    const jetzt = performance.now();
    if (e.type === 'pointerdown') {
      // Derselbe Zeiger noch einmal: Sein Loslassen geschah außerhalb des Fensters.
      zeiger.delete(e.pointerId);
      if (demoLaeuft() && demoVonHand() && demoSeitMs() <= DOPPELTIPP_MS) {
        // Zweiter Druck eines Doppelklicks auf „Demo ansehen“.
        zeiger.add(e.pointerId);
        schlucken(e);
        return;
      }
      if (gesperrt()) {
        if (!blendeSchliesst()) weckDruck = { ms: jetzt, x: e.clientX, y: e.clientY };
        zeiger.add(e.pointerId);
        schlucken(e);
        wecken();
        return;
      }
      const doppelt = weckDruck !== null && jetzt - weckDruck.ms <= DOPPELTIPP_MS
        && Math.hypot(e.clientX - weckDruck.x, e.clientY - weckDruck.y) <= DOPPEL_PX;
      if (zeiger.size > 0 || doppelt) {
        zeiger.add(e.pointerId);
        schlucken(e);
        return;
      }
      weckDruck = null;
      folgenBisMs = 0;
      return;
    }
    if (e.type === 'pointermove') {
      if (zeiger.has(e.pointerId)) { schlucken(e); return; }
      if (!demoLaeuft()) return;
      schlucken(e);
      if (anker !== null && Math.hypot(e.clientX - anker.x, e.clientY - anker.y) > MAUS_PX) {
        anker = null;
        eingabeMelden();
        if (useDemo.getState().vorhang !== 'zu' && !blendeSchliesst()) hinweisZeigen('demo', HINWEIS_MAUS_MS, false);
      }
      anker ??= { x: e.clientX, y: e.clientY };
      return;
    }
    if (zeiger.delete(e.pointerId)) {
      folgenBisMs = jetzt + KLICK_FRIST_MS;
      schlucken(e);
    }
  };

  const onFolge = (e: Event): void => {
    eingabeVermerken();
    const folge = zeiger.size > 0 || performance.now() < folgenBisMs;
    // Ein Klick ohne Zeiger kommt von einer Taste oder einem Hilfsmittel.
    const ohneZeiger = e.type === 'click' && !folge;
    if (demoLaeuft()) {
      schlucken(e);
      if (ohneZeiger) wecken();
      return;
    }
    if (folge || (ohneZeiger && blendeSchliesst())) schlucken(e);
  };

  const onTaste = (roh: Event): void => {
    const e = roh as KeyboardEvent;
    eingabeVermerken();
    const kennung = e.code !== '' ? e.code : e.key;
    if (e.type === 'keyup') {
      gehalten.delete(kennung);
      stumm.delete(kennung);
      if (tasten.delete(kennung)) schlucken(e);
      return;
    }
    if (tasten.has(kennung)) {
      if (e.repeat || e.type === 'keypress') { schlucken(e); return; }
      // Neuer Druck: Das Loslassen kam nie an.
      tasten.delete(kennung);
    }
    if (e.type !== 'keydown') return;
    // Eine gehaltene Eingabetaste löste ihren Knopf nach der Blende sonst immer wieder aus.
    if (e.repeat && stumm.has(kennung)) { schlucken(e); return; }
    if (!wecktTaste(e) || !gesperrt()) { gehalten.add(kennung); return; }
    schlucken(e);
    // Wiederholungen stammen von der Taste, die Demo oder Blende ausgelöst hat.
    if (e.repeat) { stumm.add(kennung); return; }
    tasten.add(kennung);
    wecken();
  };

  const onRad = (e: Event): void => {
    eingabeVermerken();
    const jetzt = performance.now();
    if (gesperrt()) {
      radSeitMs = jetzt;
      radZuletztMs = jetzt;
      schlucken(e);
      wecken();
      return;
    }
    if (jetzt - radZuletztMs <= RAD_PAUSE_MS && jetzt - radSeitMs <= RAD_MAX_MS) {
      radZuletztMs = jetzt;
      schlucken(e);
    }
  };

  const vergessen = (): void => { for (const m of [zeiger, tasten, gehalten, stumm]) m.clear(); };
  const onSichtbar = (): void => { eingabeVermerken(); };

  // Nur solange nötig nicht passiv: Sonst wartete jedes Scrollen in der Oberfläche auf diesen Hörer.
  // Er rückt beim Wechsel ans Ende der Reihe; andere fangen das Rad nicht am Fenster ein.
  let radAktiv = false;
  let radUhr: ReturnType<typeof setTimeout> | undefined;
  const radHoerer = (aktiv: boolean): void => {
    if (aktiv === radAktiv) return;
    radAktiv = aktiv;
    fenster.removeEventListener('wheel', onRad, { capture: true });
    fenster.addEventListener('wheel', onRad, { capture: true, passive: !aktiv });
  };
  const sperreGewechselt = (): void => {
    clearTimeout(radUhr);
    anker = null;
    if (gesperrt()) radHoerer(true);
    else radUhr = setTimeout(() => { radHoerer(false); }, RAD_MAX_MS + RAD_PAUSE_MS);
  };

  const fang = { capture: true, passive: true };
  for (const typ of ZEIGER) fenster.addEventListener(typ, onZeiger, fang);
  for (const typ of FOLGEN) fenster.addEventListener(typ, onFolge, { capture: true, passive: typ.startsWith('touch') });
  for (const typ of TASTEN) fenster.addEventListener(typ, onTaste, { capture: true });
  fenster.addEventListener('wheel', onRad, fang);
  fenster.addEventListener('scroll', eingabeVermerken, fang);
  fenster.addEventListener('blur', vergessen);
  fenster.document.addEventListener('visibilitychange', onSichtbar);
  const abbestellen = [
    useDemo.subscribe((neu, alt) => { if (neu.laeuft !== alt.laeuft) sperreGewechselt(); }),
    useBlende.subscribe(() => {
      if (blendeSchliesst()) for (const k of gehalten) stumm.add(k);
      sperreGewechselt();
    }),
  ];
  sperreGewechselt();
  // Wird Bewegungsarmut eingeschaltet, endet eine von selbst gestartete Demo ohne Blende.
  const bewegung = typeof fenster.matchMedia === 'function' ? fenster.matchMedia(WENIGER_BEWEGUNG) : null;
  const bewegungGewechselt = (): void => {
    if (wenigerBewegung() && !demoVonHand()) demoWecken();
  };
  bewegung?.addEventListener('change', bewegungGewechselt);
  gesperrtMs = Number.NEGATIVE_INFINITY;
  const uhr = setInterval(ruhePruefen, PRUEF_MS);

  return () => {
    for (const typ of ZEIGER) fenster.removeEventListener(typ, onZeiger, fang);
    for (const typ of FOLGEN) fenster.removeEventListener(typ, onFolge, { capture: true });
    for (const typ of TASTEN) fenster.removeEventListener(typ, onTaste, { capture: true });
    fenster.removeEventListener('wheel', onRad, { capture: true });
    fenster.removeEventListener('scroll', eingabeVermerken, fang);
    fenster.removeEventListener('blur', vergessen);
    fenster.document.removeEventListener('visibilitychange', onSichtbar);
    for (const ab of abbestellen) ab();
    bewegung?.removeEventListener('change', bewegungGewechselt);
    clearTimeout(radUhr);
    clearInterval(uhr);
  };
}

/** Darf die Demo bei Ruhe jetzt anlaufen? Die Ruhefrist prüft ruhePruefen. */
export function demoBeiRuheErlaubt(): boolean {
  const s = useStore.getState();
  if (!s.ui.demoBeiRuhe || s.ui.hidden || s.ui.eingebettet || demoLaeuft()) return false;
  if (document.visibilityState === 'hidden' || wenigerBewegung()) return false;
  if (cinemaAktiv() || vorstellungLaeuft(s) || s.camera.mode === 'geozentrisch' || s.camera.mode === 'fly') return false;
  if (useInfoKarte.getState().offen || useSteuerKarte.getState().offen) return false;
  if (useWerkzeug.getState().offen === 'teilen' || document.querySelector('.datumswahl') !== null) return false;
  const aktiv = document.activeElement;
  const regler = aktiv instanceof HTMLInputElement && (aktiv.type === 'range' || aktiv.type === 'checkbox');
  return regler || !istEingabefeld(aktiv);
}

/** Frist in Sekunden; im Entwicklungslauf kürzt window.demoRuheSek sie für Messungen. */
function fristSek(): number {
  if (import.meta.env.DEV) {
    const kurz = (window as unknown as { demoRuheSek?: number }).demoRuheSek;
    if (kurz !== undefined) return kurz;
  }
  const liest = infoOffenJetzt() || (istSchmal() && useWerkzeug.getState().infoBogen);
  return liest ? RUHE_LESEN_SEK : RUHE_SEK;
}

export function ruhePruefen(): void {
  const jetzt = Date.now();
  if (!demoBeiRuheErlaubt()) { gesperrtMs = jetzt; return; }
  if (Math.min(ruheMs(), jetzt - gesperrtMs) >= fristSek() * 1000) demoStarten({ merken: true });
}
