import { useEffect } from 'react';
import { useStore, DEFAULT_STATE } from '../../store';
import { toggleCinema, nextScene, stopCinema, cinemaAktiv, kinoTempoSetzen } from '../cinemaControl';
import { infoOffenJetzt, infoSchliessen, infoUmschalten, useInfoWahl } from '../info/infoWahl';
import { istSchmal } from '../info/konstanten';
import { useWerkzeug } from '../werkzeug';
import { oberflaecheJetztSichtbar } from '../idle';
import { musikKippen, useMusikStand } from '../musikStand';
import { useInfoKarte } from '../infokarte/zustand';
import { useSteuerKarte } from '../steuerkarte/zustand';
import { himmelUmschalten, himmelVerlassen } from '../himmelsmodus';
import { bodenAngebot, bodenGilt, bodenSchwenken, regieAufnehmen } from '../../render/boden/blick';
import { ansichtWechseln, ausEreignisBlenden, ereignisVerlassen, zeitlaufUmschalten } from '../ereignisse/ablauf';

/** Faktor je Tastendruck auf die Zeitraffung — multiplikativ, nie additiv. */
const RATE_SCHRITT = 1.5;
/** Im Kino zwei Rasten des Reglers (ui/KinoTempo.tsx). */
const KINO_SCHRITT = Math.SQRT2;

export function istEingabefeld(ziel: EventTarget | null): boolean {
  if (!(ziel instanceof HTMLElement)) return false;
  if (ziel.isContentEditable) return true;
  const tag = ziel.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

/** Schwenk je Druck auf eine Pfeiltaste in der Bodenansicht, als Anteil der Bildhöhe. */
const PFEIL_SCHWENK = 0.06;
const PFEILE: Record<string, readonly [rechts: number, hoch: number]> = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1],
};

/** Schalter und Aufklapper bedient der Browser mit der Leertaste; sie hält dort nicht die Zeit an. */
const nimmtLeertaste = (ziel: EventTarget | null): boolean =>
  ziel instanceof Element && ziel.closest('[role="switch"], summary') !== null;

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

/** Infotext und Werkzeugfenster rollen mit den Pfeiltasten; dort schwenken sie nicht den Himmel. */
const rolltMitPfeilen = (ziel: EventTarget | null): boolean =>
  ziel instanceof Element && ziel.closest('.info-panel, .werkzeugfenster') !== null;

/** Eine der beiden modalen Karten (Info, Steuerung) ist offen. */
function kartenOffen(): boolean {
  return useInfoKarte.getState().offen || useSteuerKarte.getState().offen;
}

type Zustand = ReturnType<typeof useStore.getState>;

/** Escape räumt je Druck eine Stufe ab; ohne offene Stufe bleibt die Taste frei. */
function zurueckStufe(s: Zustand): boolean {
  // Zuerst das offene Werkzeug, sofern es zu sehen ist.
  if (oberflaecheJetztSichtbar() && useWerkzeug.getState().offen !== null) {
    useWerkzeug.getState().schliessen();
    return true;
  }
  // Im Kompaktmodus liegt auch der Infotext als Bogen über dem Bild.
  if (oberflaecheJetztSichtbar() && istSchmal() && infoOffenJetzt()) {
    infoSchliessen();
    return true;
  }
  // Beendet den Film (auch einen nur angehaltenen) und fällt auf den
  // Zustand von vor dem Start zurück; sonst beendet sie die Ereignisansicht,
  // danach verlässt sie den Himmelsmodus.
  if (cinemaAktiv()) {
    stopCinema();
    return true;
  }
  if (s.ui.ereignis !== null) {
    ereignisVerlassen();
    return true;
  }
  if (s.camera.mode === 'geozentrisch') {
    himmelVerlassen();
    return true;
  }
  return false;
}

/** Wirkung je Taste; `false` heißt: hier gerade unbelegt, der Browser behält die Taste. */
const WIRKUNGEN: Readonly<Record<string, (s: Zustand) => boolean | void>> = {
  b: (s) => {
    // Nur bei einer Sonnenfinsternis belegt.
    if (s.ui.ereignis === null || bodenAngebot(s.ui.ereignis.kennung) === null) return false;
    ansichtWechseln();
    return true;
  },
  h: (s) => { s.setUi({ hidden: !s.ui.hidden }); },
  f: () => { void vollbildUmschalten(); },
  ' ': () => { zeitlaufUmschalten(); },
  ArrowLeft: (s) => {
    if (cinemaAktiv()) kinoTempoSetzen(s.cinema.tempo / KINO_SCHRITT);
    else s.setTime({ rateDaysPerSec: s.time.rateDaysPerSec / RATE_SCHRITT });
  },
  ArrowRight: (s) => {
    if (cinemaAktiv()) kinoTempoSetzen(s.cinema.tempo * KINO_SCHRITT);
    else s.setTime({ rateDaysPerSec: s.time.rateDaysPerSec * RATE_SCHRITT });
  },
  r: (s) => {
    s.setTime({ rateDaysPerSec: -s.time.rateDaysPerSec });
    // Wieder vorwärts übernimmt vom Boden aus die Zeitachse der Regie.
    if (s.time.rateDaysPerSec < 0) regieAufnehmen();
  },
  c: () => { toggleCinema(); },
  n: () => { nextScene(); },
  Escape: zurueckStufe,
  g: () => { ausEreignisBlenden(himmelUmschalten); },
  l: (s) => { s.setUi({ language: s.ui.language === 'de' ? 'en' : 'de' }); },
  i: () => { infoUmschalten(); },
  Home: (s) => {
    ausEreignisBlenden(() => {
      useInfoWahl.setState({ gewaehlt: false });
      s.setCamera({ ...DEFAULT_STATE.camera });
    });
  },
  '?': () => { useSteuerKarte.getState().oeffnen(); },
  '/': () => {
    // Ohne sichtbare Oberfläche gibt es kein Suchfeld.
    if (!oberflaecheJetztSichtbar()) return false;
    useWerkzeug.getState().zurSuche();
    return true;
  },
  k: (s) => {
    // Ist die Oberfläche nicht im Bild (H, Kino-Ruhe), kippte K ein
    // unsichtbares Fenster; dann blendet die Taste sie ein und öffnet.
    if (!oberflaecheJetztSichtbar()) {
      s.setUi({ hidden: false });
      useWerkzeug.getState().oeffnen('ereignisse');
    } else {
      useWerkzeug.getState().kippen('ereignisse');
    }
  },
  m: () => {
    // Nur mit Musik belegt (Entwurf Phase 5 §6.4); sonst bleibt die Taste frei.
    if (!useMusikStand.getState().verfuegbar) return false;
    musikKippen();
    return true;
  },
};

/** Die Tastenbelegung als reine Funktion — ohne sie wäre sie nicht prüfbar. */
export function handleShortcut(taste: string): boolean {
  // Die Karten sind modal: Ihre Tasten (Escape, Tab, Pfeile) gehören ihnen.
  if (kartenOffen()) return false;

  const s = useStore.getState();

  // Vom Boden aus gibt der Ablauf das Tempo vor; die Pfeile schwenken den Blick.
  // hasOwn: Namen wie „constructor“ sind weder Pfeil noch Belegung.
  if (Object.hasOwn(PFEILE, taste) && bodenGilt()) {
    const [rechts, hoch] = PFEILE[taste]!;
    bodenSchwenken(rechts * PFEIL_SCHWENK, hoch * PFEIL_SCHWENK);
    return true;
  }

  return Object.hasOwn(WIRKUNGEN, taste) && WIRKUNGEN[taste]!(s) !== false;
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
      if (e.key === ' ' && nimmtLeertaste(e.target)) return;
      if (Object.hasOwn(PFEILE, e.key) && bodenGilt() && rolltMitPfeilen(e.target)) return;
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
