import { useStore, kameraOhneEreignis } from '../../store';
import { bodyIndex } from '../../data/index';
import { istSonnenfinsternis, maximumUtcMs, ereignisZuKennung } from '../../data/ereignisse';
import type { Ereignis } from '../../data/ereignisse';
import { ELEVATION_GRENZE } from '../../render/camera/flug';
import { groessteFinsternis, halbschattenFenster, schattenachse } from '../../sim/sonnenfinsternis';
import { naechsteMondfinsternis } from '../../sim/finsternis';
import { positionAt } from '../../sim/orbit';
import { SCALE_PRESETS, scaledRadius } from '../../sim/scale';
import { dateToJd } from '../../sim/time';
import type { BodyIndex, Vec3 } from '../../sim/types';
import { blenden } from '../blende';
import { cinemaAktiv, stopCinema } from '../cinemaControl';

/** Dauer des Ablaufs von Beginn bis Ende des Fensters, in Sekunden Wanduhr. */
export const ABLAUF_SEKUNDEN = 60;

/** Rand vor Beginn und nach Ende des Fensters, in Minuten. */
export const RAND_MINUTEN = 5;

export interface EreignisPlan {
  startJd: number;
  stopJd: number;
  rateDaysPerSec: number;
  targetId: 'earth' | 'moon';
  distance: number;
  azimuth: number;
  elevation: number;
  zentrallinie: boolean;
}

const einheit = (v: Vec3): Vec3 => {
  const l = Math.hypot(v.x, v.y, v.z);
  return { x: v.x / l, y: v.y / l, z: v.z / l };
};

/** Blickrichtung als Winkel; die Elevation bleibt unter der Grenze des Heftmodus. */
function winkel(d: Vec3): { azimuth: number; elevation: number } {
  const elevation = Math.asin(d.z);
  return {
    azimuth: Math.atan2(d.y, d.x),
    elevation: Math.max(-ELEVATION_GRENZE, Math.min(ELEVATION_GRENZE, elevation)),
  };
}

/**
 * Zeitfenster, Kamera und Zentrallinie einer Finsternis. Sonnenfinsternis:
 * Halbschattenfenster der Erde ± Rand, Kamera auf der Erde in Richtung des
 * Eintrittspunkts der Schattenachse in die Erdkugel (Ort der größten
 * Finsternis bei zentralen Finsternissen). Mondfinsternis: Fenster
 * des Kernschattens ± Rand, Kamera auf dem Mond mit Blick von der Erdseite.
 * Die Dauer des Ablaufs ist immer ABLAUF_SEKUNDEN.
 */
export function planeEreignis(e: Ereignis, index: BodyIndex = bodyIndex): EreignisPlan {
  const naeherung = dateToJd(new Date(maximumUtcMs(e)));
  const rand = RAND_MINUTEN / 1440;
  if (istSonnenfinsternis(e)) {
    const g = groessteFinsternis(index, naeherung);
    const f = halbschattenFenster(index, g.jd);
    if (!f) throw new Error(`Kein Halbschatten zu ${e.kennung}`);
    const a = schattenachse(index, g.jd);
    const erde = positionAt('earth', index, g.jd);
    // Fußpunkt der Achse (nächster Punkt zur Erdmitte), dann auf der Achse zur
    // Sonne hin bis zur Erdkugel zurück: dieser Punkt liegt bei zentralen
    // Finsternissen am Ort der größten Finsternis. Der Fußpunkt allein stünde
    // senkrecht zur Achse, bei gamma nahe 0 in der Erdmitte.
    const p = { x: erde.x - a.mond.x, y: erde.y - a.mond.y, z: erde.z - a.mond.z };
    const s = p.x * a.richtung.x + p.y * a.richtung.y + p.z * a.richtung.z;
    const fuss = { x: a.mond.x + s * a.richtung.x, y: a.mond.y + s * a.richtung.y, z: a.mond.z + s * a.richtung.z };
    const lot = { x: fuss.x - erde.x, y: fuss.y - erde.y, z: fuss.z - erde.z };
    const rad = index['earth']!.physical.radiusKm;
    const zurueck = Math.sqrt(Math.max(0, rad * rad - (lot.x * lot.x + lot.y * lot.y + lot.z * lot.z)));
    const d = einheit({
      x: lot.x - zurueck * a.richtung.x, y: lot.y - zurueck * a.richtung.y, z: lot.z - zurueck * a.richtung.z,
    });
    const start = f.beginn - rand;
    const stop = f.ende + rand;
    return {
      startJd: start, stopJd: stop, rateDaysPerSec: (stop - start) / ABLAUF_SEKUNDEN,
      targetId: 'earth', distance: 3.5 * scaledRadius(index['earth']!, SCALE_PRESETS.realistisch),
      ...winkel(d), zentrallinie: true,
    };
  }
  const f = naechsteMondfinsternis(index, naeherung - 1);
  if (!f) throw new Error(`Keine Mondfinsternis zu ${e.kennung}`);
  const mond = positionAt('moon', index, f.maximumJd);
  const erde = positionAt('earth', index, f.maximumJd);
  const d = einheit({ x: erde.x - mond.x, y: erde.y - mond.y, z: erde.z - mond.z });
  const start = f.eintrittJd - rand;
  const stop = f.austrittJd + rand;
  return {
    startJd: start, stopJd: stop, rateDaysPerSec: (stop - start) / ABLAUF_SEKUNDEN,
    targetId: 'moon', distance: 4 * scaledRadius(index['moon']!, SCALE_PRESETS.realistisch),
    ...winkel(d), zentrallinie: false,
  };
}

/**
 * Startet die Ereignisansicht ohne Übergang, etwa beim Laden mit einem Link;
 * false bei unbekannter Kennung. Schreibt Zeit,
 * Kamera und Ereigniszustand in einem einzigen setState, damit die
 * Verlassen-Regeln von setTime/setCamera nicht greifen.
 */
export function starteEreignis(kennung: string): boolean {
  const e = ereignisZuKennung(kennung);
  if (!e) return false;
  const plan = planeEreignis(e);
  if (cinemaAktiv()) stopCinema();
  useStore.setState((s) => ({
    time: { ...s.time, jd: plan.startJd, rateDaysPerSec: plan.rateDaysPerSec, paused: false },
    camera: {
      ...s.camera, mode: 'attached', targetId: plan.targetId, freezeJd: null,
      distance: plan.distance, azimuth: plan.azimuth, elevation: plan.elevation,
    },
    ui: { ...s.ui, ereignis: { kennung, stopJd: plan.stopJd }, zentrallinie: plan.zentrallinie },
  }));
  return true;
}

/**
 * Beendet die Ereignisansicht: Zentrallinie aus, Abstand auf den Fokus des
 * eigenen Maßstabs zurück. Ohne aktives Ereignis geschieht nichts.
 */
export function beendeEreignis(): void {
  if (useStore.getState().ui.ereignis === null) return;
  useStore.setState((s) => ({
    camera: kameraOhneEreignis(s),
    ui: { ...s.ui, ereignis: null, zentrallinie: false },
  }));
}

/** Betritt die Ereignisansicht über eine Blende: Maßstab, Datum und Kamera wechseln im Dunkeln. */
export function ereignisZeigen(kennung: string): void {
  if (ereignisZuKennung(kennung) !== undefined) blenden(() => { starteEreignis(kennung); });
}

/** Führt einen Wechsel aus, der die Ereignisansicht verlässt: bei offener über eine Blende, sonst sofort. */
export function ausEreignisBlenden(tu: () => void): void {
  if (useStore.getState().ui.ereignis !== null) blenden(tu);
  else tu();
}

/** Verlässt die Ereignisansicht über eine Blende. */
export function ereignisVerlassen(): void {
  if (useStore.getState().ui.ereignis !== null) blenden(beendeEreignis);
}
