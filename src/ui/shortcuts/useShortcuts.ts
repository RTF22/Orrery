import { useEffect } from 'react';
import { useStore, DEFAULT_STATE } from '../../store';
import { toggleCinema, nextScene, stopCinema, cinemaAktiv } from '../cinemaControl';
import { INFO_PANEL, infoOffen, istSchmal } from '../info/konstanten';
import { useWerkzeug } from '../werkzeug';
import { oberflaecheJetztSichtbar } from '../idle';
import { useMusikStand } from '../musikStand';
import { useInfoKarte } from '../infokarte/zustand';
import { useSteuerKarte } from '../steuerkarte/zustand';
import { himmelUmschalten, himmelVerlassen } from '../himmelsmodus';
import { beendeEreignis } from '../ereignisse/ablauf';

/** Faktor je Tastendruck auf die Zeitraffung — multiplikativ, nie additiv. */
const RATE_SCHRITT = 1.5;

export function istEingabefeld(ziel: EventTarget | null): boolean {
  if (!(ziel instanceof HTMLElement)) return false;
  if (ziel.isContentEditable) return true;
  const tag = ziel.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

/**
 * Auch vom Vollbild-Knopf der Minileiste genutzt (Feature Einbettung, Schritt 2).
 * Eine Ablehnung (iframe ohne allow="fullscreen", schon verlassen) wird
 * abgefangen; das Versprechen erfüllt sich immer.
 */
export async function vollbildUmschalten(): Promise<void> {
  try {
    if (document.fullscreenElement === null) {
      await document.documentElement.requestFullscreen?.();
    } else {
      await document.exitFullscreen?.();
    }
  } catch {
    // Verweigert oder schon verlassen — die Anwendung läuft ohne Vollbild weiter.
  }
}

/** Eine der beiden modalen Karten (Info, Steuerung) ist offen. */
function kartenOffen(): boolean {
  return useInfoKarte.getState().offen || useSteuerKarte.getState().offen;
}

/** Die Tastenbelegung als reine Funktion — ohne sie wäre sie nicht prüfbar. */
export function handleShortcut(taste: string): boolean {
  // Die Karten sind modal: Ihre Tasten (Escape, Tab, Pfeile) gehören ihnen.
  if (kartenOffen()) return false;

  const s = useStore.getState();

  switch (taste) {
    case 'h':
      s.setUi({ hidden: !s.ui.hidden });
      return true;
    case 'f':
      void vollbildUmschalten();
      return true;
    case ' ':
      s.setTime({ paused: !s.time.paused });
      return true;
    case 'ArrowLeft':
      s.setTime({ rateDaysPerSec: s.time.rateDaysPerSec / RATE_SCHRITT });
      return true;
    case 'ArrowRight':
      s.setTime({ rateDaysPerSec: s.time.rateDaysPerSec * RATE_SCHRITT });
      return true;
    case 'r':
      s.setTime({ rateDaysPerSec: -s.time.rateDaysPerSec });
      return true;
    case 'c':
      toggleCinema();
      return true;
    case 'n':
      nextScene();
      return true;
    case 'Escape':
      // Zuerst das offene Werkzeug, sofern es zu sehen ist.
      if (oberflaecheJetztSichtbar() && useWerkzeug.getState().offen !== null) {
        useWerkzeug.getState().schliessen();
        return true;
      }
      // Beendet den Film (auch einen nur angehaltenen) und fällt auf den
      // Zustand von vor dem Start zurück; sonst beendet sie die Ereignisansicht,
      // danach verlässt sie den Himmelsmodus. Ohne alles bleibt die Taste frei.
      if (cinemaAktiv()) {
        stopCinema();
        return true;
      }
      if (s.ui.ereignis !== null) {
        beendeEreignis();
        return true;
      }
      if (s.camera.mode === 'geozentrisch') {
        himmelVerlassen();
        return true;
      }
      return false;
    case 'g':
      himmelUmschalten();
      return true;
    case 'l':
      s.setUi({ language: s.ui.language === 'de' ? 'en' : 'de' });
      return true;
    case 'i':
      // Im Kompaktmodus gibt es höchstens einen Bogen (ui/werkzeug.ts); die
      // Taste kippt den Infobogen und lässt ui.panels unberührt. Auf breiten
      // Bildschirmen gilt das Panel ohne Eintrag als offen (infoOffen).
      if (istSchmal()) {
        useWerkzeug.getState().kippenInfo();
        return true;
      }
      s.setUi({ panels: { ...s.ui.panels, [INFO_PANEL]: !infoOffen(s.ui.panels, false) } });
      return true;
    case 'Home':
      s.setCamera({ ...DEFAULT_STATE.camera });
      return true;
    case '?':
      useSteuerKarte.getState().oeffnen();
      return true;
    case '/':
      // Ohne sichtbare Oberfläche gibt es kein Suchfeld.
      if (!oberflaecheJetztSichtbar()) return false;
      useWerkzeug.getState().zurSuche();
      return true;
    case 'k':
      // Ist die Oberfläche nicht im Bild (H, Kino-Ruhe), kippte K ein
      // unsichtbares Fenster; dann blendet die Taste sie ein und öffnet.
      if (!oberflaecheJetztSichtbar()) {
        s.setUi({ hidden: false });
        useWerkzeug.getState().oeffnen('ereignisse');
        return true;
      }
      useWerkzeug.getState().kippen('ereignisse');
      return true;
    case 'm':
      // Nur mit Musik des Betreibers belegt (Entwurf Phase 5 §6.4); sonst bleibt die Taste frei.
      if (!useMusikStand.getState().verfuegbar) return false;
      s.setTon({ stumm: !s.ton.stumm });
      return true;
    default:
      return false;
  }
}

/**
 * Globale Tastenkürzel. Ereignisse aus Eingabefeldern bleiben unangetastet,
 * sonst würde die Leertaste im Datumsfeld die Simulation anhalten.
 */
export function useShortcuts(): void {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
      if (istEingabefeld(e.target)) return;
      if (handleShortcut(e.key)) e.preventDefault();
    };
    // Wer im Kino das Vollbild verlässt (Escape schluckt der Browser dort
    // unter Umständen selbst), verlässt auch das Kino.
    const onFullscreenChange = (): void => {
      // Kein strenger Vergleich mit null: jsdom kennt das Feld nicht (undefined).
      if (!document.fullscreenElement && cinemaAktiv()) stopCinema();
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
    };
  }, []);
}
