import { useEffect, useState } from 'react';
import { useStore } from '../store';
import { cinemaAktiv, noteUserInput, resumeIfIdle } from './cinemaControl';

/** Nach so vielen Sekunden ohne Eingabe verschwinden UI und Mauszeiger. */
export const IDLE_HIDE_SEC = 3;

/** So oft wird geprüft, ob Ruhe eingetreten ist. */
const TAKT_MS = 500;

interface IdleOptionen {
  onIdle: () => void;
  onActive: () => void;
  onTick: (jetztMs: number) => void;
}

/** Zeitpunkt der letzten Eingabe, für den Ruhewächter und die Ruhefrist der Demo. */
let letzteEingabeMs = Date.now();

/**
 * Meldet Ruhe und Rückkehr anhand der letzten Eingabe. Bewusst ohne eigene
 * Zeitquelle: Der Aufrufer übergibt den Zeitstempel, wodurch der Wächter ohne
 * Timer prüfbar ist.
 */
export function createIdleWatcher(optionen: IdleOptionen): {
  handleInput(jetztMs: number): void;
  tick(jetztMs: number): void;
  dispose(): void;
} {
  letzteEingabeMs = Date.now();
  let untaetig = false;

  return {
    handleInput(jetztMs) {
      letzteEingabeMs = jetztMs;
      if (untaetig) {
        untaetig = false;
        optionen.onActive();
      }
    },
    tick(jetztMs) {
      optionen.onTick(jetztMs);
      if (!untaetig && jetztMs - letzteEingabeMs >= IDLE_HIDE_SEC * 1000) {
        untaetig = true;
        optionen.onIdle();
      }
    },
    dispose() { untaetig = false; },
  };
}

const EINGABE_EREIGNISSE = ['pointerdown', 'pointermove', 'wheel', 'keydown', 'touchstart'];

/**
 * Ruhezustand des Mauszeigers, synchron mit dem Wächter gesetzt. Die Klasse
 * `zeiger-aus` folgt erst in Reacts Effekt; die Szene fragt aber je Bild ab,
 * und Chrome liefert pointermove direkt vor dem nächsten Animationsframe. Mit
 * der Klasse als Quelle löschte dieses Bild den eben gemeldeten Zeiger wieder.
 */
let zeigerAus = false;

/** Ist der Mauszeiger gerade wegen Untätigkeit ausgeblendet? */
export const zeigerAusgeblendet = (): boolean => zeigerAus;

/** Steht die Bedienoberfläche im Bild? H blendet sie aus, im laufenden Film auch die Ruhe. */
export const oberflaecheSichtbar = (versteckt: boolean, laeuftKino: boolean, untaetig: boolean): boolean =>
  !(versteckt || (laeuftKino && untaetig));

/** Dieselbe Frage außerhalb von React, für Tasten und Controller. */
export function oberflaecheJetztSichtbar(): boolean {
  const { ui, cinema } = useStore.getState();
  return oberflaecheSichtbar(ui.hidden, cinema.running, zeigerAus);
}

/** Weckt den eingehängten Wächter; null, solange useIdleHide nicht läuft. */
let melden: ((jetztMs: number) => void) | null = null;

/**
 * Meldet eine Eingabe ohne Fensterereignis an den Ruhewächter (Entwurf Flug und
 * Controller §5.5): Controller-Eingaben halten Oberfläche, Mauszeiger und
 * Fadenkreuz sichtbar. Ohne eingehängten Wächter geschieht nichts.
 */
export function eingabeMelden(): void {
  eingabeVermerken();
  melden?.(letzteEingabeMs);
}

/** Vermerkt eine Eingabe, ohne die ausgeblendete Oberfläche zu wecken (ui/demo/ausloeser.ts). */
export function eingabeVermerken(): void {
  letzteEingabeMs = Date.now();
}

/** Millisekunden seit der letzten Eingabe, gleich welcher Art. */
export const ruheMs = (): number => Date.now() - letzteEingabeMs;

/**
 * Verbindet den Wächter mit den Ereignissen des Fensters und liefert, ob
 * gerade Ruhe herrscht. Der Mauszeiger wird über eine Klasse am
 * Wurzelelement ausgeblendet, damit CSS und nicht JavaScript die
 * Darstellung bestimmt.
 */
export function useIdleHide(): boolean {
  const [untaetig, setUntaetig] = useState(false);

  useEffect(() => {
    const waechter = createIdleWatcher({
      onIdle: () => { zeigerAus = true; setUntaetig(true); },
      onActive: () => { zeigerAus = false; setUntaetig(false); },
      onTick: (jetztMs) => { resumeIfIdle(jetztMs); },
    });
    melden = (jetztMs) => { waechter.handleInput(jetztMs); };

    const beiEingabe = (e: Event): void => {
      // Die Bedienung des Kino-Modus zählt nicht als Störung — sonst hielte
      // der Start ihn sofort wieder an und „Nächste Szene" bliebe stehen.
      const istSteuertaste = e instanceof KeyboardEvent
        && (['c', 'n', 'm', 'Escape'].includes(e.key)
          // Im Kino stellen die Pfeile den Zeitablauf des Films (useShortcuts.ts).
          || (cinemaAktiv() && ['ArrowLeft', 'ArrowRight'].includes(e.key)));
      const ausKinoBedienung = e.target instanceof Element
        && e.target.closest('[data-cinema-control]') !== null;
      waechter.handleInput(Date.now());
      if (!istSteuertaste && !ausKinoBedienung) noteUserInput();
    };

    const takt = window.setInterval(() => { waechter.tick(Date.now()); }, TAKT_MS);
    for (const name of EINGABE_EREIGNISSE) {
      window.addEventListener(name, beiEingabe, { passive: true });
    }

    return () => {
      window.clearInterval(takt);
      for (const name of EINGABE_EREIGNISSE) {
        window.removeEventListener(name, beiEingabe);
      }
      melden = null;
      waechter.dispose();
      zeigerAus = false;
    };
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('zeiger-aus', untaetig);
    return () => { document.documentElement.classList.remove('zeiger-aus'); };
  }, [untaetig]);

  return untaetig;
}
