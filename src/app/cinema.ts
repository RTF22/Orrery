import { useStore } from '../store';
import type { AppState } from '../store/types';
import { SCENES, terminMs, type Scene } from '../data/scenes';
import { plannedSceneAt } from '../sim/director';
import { naechsteMondfinsternis } from '../sim/finsternis';
import { naechsteOpposition } from '../sim/geozentrisch';
import { bodyIndex } from '../data/index';
import { dateToJd, imZeitbereich } from '../sim/time';

/**
 * Schaltet die Szene fort. Höchstens eine Szene je Aufruf: Ein Riesenschritt
 * nach einem Tabwechsel soll den Film nicht durchspulen, sondern nur die
 * aktuelle Szene beenden.
 */
export function advanceCinema(
  cinema: AppState['cinema'], dtSek: number,
): AppState['cinema'] {
  if (!cinema.running) return cinema;

  const geplant = plannedSceneAt(cinema.nummer, SCENES, cinema.seed, cinema.shuffle);
  const verstrichen = cinema.elapsedSec + dtSek;
  if (verstrichen < geplant.scene.durationSec) {
    return { ...cinema, elapsedSec: verstrichen };
  }
  return {
    ...cinema,
    // geplant.nummer statt cinema.nummer + 1: plannedSceneAt normalisiert
    // (nicht-negative Ganzzahl); eine unnormalisierte Nummer aus einem alten
    // Zustand liefe sonst unnormalisiert weiter.
    nummer: geplant.nummer + 1,
    // Der Überhang wandert in die neue Szene, damit sich über Stunden kein
    // Zeitversatz aufsummiert; er wird gedeckelt, falls er die neue Szene
    // schon wieder überschreiten würde.
    elapsedSec: Math.min(verstrichen - geplant.scene.durationSec, geplant.scene.durationSec),
  };
}

/**
 * Beginnt mit diesem Tick eine Szene? Beim Wechsel der Nummer offensichtlich.
 * Außerdem, wenn `elapsedSec` vor dem Tick 0 war: startCinema und nextScene
 * (ui/cinemaControl.ts) setzen den Zähler auf 0, damit springt eine Szene
 * mit `zeitpunkt` auch an Playlist-Position 0 und nach einem Neustart auf
 * ihr. Der Wiederanlauf nach Ruhe (resumeIfIdle) lässt den Zähler stehen
 * und zählt deshalb nicht als Beginn — kein zweiter Sprung mitten in der
 * Szene.
 */
export function szenenBeginn(
  vorher: AppState['cinema'], nachher: AppState['cinema'],
): boolean {
  return nachher.nummer !== vorher.nummer || vorher.elapsedSec === 0;
}

/** Höchstens so viele Mondfinsternisse überspringt die Szene auf der Suche nach einer totalen. */
const MAX_PARTIELLE_SPRUENGE = 12;

/**
 * Ziel des Zeitsprungs beim Beginn einer Szene mit `zeitpunkt` oder `termin`,
 * oder null (ohne beides oder wenn die Suche nichts findet — dann läuft die Szene
 * ohne Sprung). Mondfinsternis: die nächste totale; partielle werden
 * übersprungen (höchstens `MAX_PARTIELLE_SPRUENGE`, sonst kein Sprung).
 * Ein Zehntel der Durchgangsdauer vor dem Eintritt in den Kernschatten, der Mond läuft noch unverfinstert ein.
 * Opposition (Entwurf geozentrische Sicht §4.5): so weit davor, dass sie in
 * der Mitte der Szene liegt, halbe Szenendauer mal Zeitraffer der Szene mal
 * `tempo` (AppState.cinema.tempo). Ebenso liegt ein `termin` in der Mitte.
 */
export function sprungZiel(scene: Scene, jd: number, tempo = 1): number | null {
  const halbeSzene = (scene.durationSec / 2) * scene.timeRateDaysPerSec * tempo;
  const termin = terminMs(scene);
  if (termin !== null) return dateToJd(new Date(termin)) - halbeSzene;
  if (scene.zeitpunkt === 'naechste-mondfinsternis') {
    let start = jd;
    for (let i = 0; i <= MAX_PARTIELLE_SPRUENGE; i++) {
      const f = naechsteMondfinsternis(bodyIndex, start);
      if (f === null) return null;
      if (f.art === 'total') return f.eintrittJd - 0.1 * (f.austrittJd - f.eintrittJd);
      start = f.austrittJd + 1;
    }
    return null;
  }
  if (scene.zeitpunkt === 'naechste-opposition') {
    const opposition = naechsteOpposition(scene.targetId, bodyIndex, jd);
    return opposition === null ? null : opposition - halbeSzene;
  }
  return null;
}

/**
 * Ein Bild im Kino-Modus: Szene fortschalten und ihren Zeitraffer setzen. Wird aus der Renderschleife gerufen, nicht aus React.
 */
export function tickCinema(dtSek: number): void {
  const zustand = useStore.getState();
  if (!zustand.cinema.running) return;

  const vorher = zustand.cinema;
  const nachher = advanceCinema(vorher, dtSek);

  const geplant = plannedSceneAt(nachher.nummer, SCENES, nachher.seed, nachher.shuffle);
  // Zeitsprung beim Beginn einer Szene mit `zeitpunkt` (Entwurf §4; Beginn
  // siehe szenenBeginn, Ziel siehe sprungZiel): Die Suche läuft ab der
  // aktuellen Zeit, für die Mondfinsternis wie für die Opposition. Findet
  // die Suche nichts, bleibt die Zeit stehen und die Szene läuft ohne
  // Sprung. Der Sprung bleibt nach der Szene bestehen: Das Kino setzt heute
  // schon den Zeitraffer und stellt ihn nicht zurück, die Zeit ist im Kino
  // die des Kinos.
  let jdNeu = zustand.time.jd;
  if (szenenBeginn(vorher, nachher)) {
    const ziel = sprungZiel(geplant.scene, zustand.time.jd, nachher.tempo);
    if (ziel !== null) jdNeu = ziel;
  }

  useStore.setState({
    cinema: nachher,
    time: {
      ...zustand.time,
      // Die Suche selbst darf über den Zeitbereich hinausreichen (bis zu
      // SUCHE_MAX_TAGE), geschrieben wird nur ein geklemmter Wert.
      jd: imZeitbereich(jdNeu),
      paused: false,
      // Ohne Übergang vom vorigen Tempo: Schon zwei Sekunden mit einem Jahr je
      // Sekunde liefen über die Finsternis hinweg, für die die Szene springt.
      rateDaysPerSec: geplant.scene.timeRateDaysPerSec * nachher.tempo,
    },
  });
}
