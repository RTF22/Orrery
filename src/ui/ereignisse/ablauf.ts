import { useStore, kameraOhneEreignis, zeitOhneEreignis } from '../../store';
import { bodyIndex } from '../../data/index';
import { istSonnenfinsternis, maximumUtcMs, ereignisZuKennung } from '../../data/ereignisse';
import type { Ereignis } from '../../data/ereignisse';
import { ELEVATION_GRENZE } from '../../render/camera/flug';
import { bodenPlan, tempoZu } from '../../render/boden/regie';
import { bildVergessen, bodenAngebot, bodenSperren } from '../../render/boden/blick';
import { groessteFinsternis, halbschattenFenster, schattenachse } from '../../sim/sonnenfinsternis';
import { naechsteMondfinsternis } from '../../sim/finsternis';
import { positionAt } from '../../sim/orbit';
import type { EreignisZustand } from '../../store/types';
import { SCALE_PRESETS, scaledRadius } from '../../sim/scale';
import { dateToJd } from '../../sim/time';
import type { BodyIndex, Vec3 } from '../../sim/types';
import { blenden } from '../blende';
import { cinemaAktiv, stopCinema } from '../cinemaControl';

/** Dauer des Ablaufs aus dem All von Beginn bis Ende des Fensters, in Sekunden Wanduhr. */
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
 * Zeitfenster, Kamera und Zentrallinie einer Finsternis aus dem All. Sonnenfinsternis:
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

type Ansicht = EreignisZustand['ansicht'];

/** Tempo, zu dem das Verlassen zurückkehrt; von einem Ereignis zum nächsten bleibt es das von davor. */
function tempoVorEreignis(): number | null {
  const { time, ui: { ereignis } } = useStore.getState();
  return ereignis === null ? time.rateDaysPerSec : ereignis.tempoDavor;
}

/** Zeitfenster und Tempo zu Beginn einer Ansicht; vom Boden aus das Fenster am Ort. */
function fenster(kennung: string, ansicht: Ansicht, plan: EreignisPlan): Pick<EreignisPlan, 'startJd' | 'stopJd' | 'rateDaysPerSec'> {
  const boden = ansicht === 'boden' ? bodenPlan(kennung) : null;
  return boden === null ? plan : { startJd: boden.startJd, stopJd: boden.stopJd, rateDaysPerSec: tempoZu(boden, 0) };
}

/**
 * Startet die Ereignisansicht ohne Übergang, etwa beim Laden mit einem Link;
 * false bei unbekannter Kennung. Eine Sonnenfinsternis beginnt vom Boden, eine
 * Mondfinsternis aus dem All. Schreibt Zeit,
 * Kamera und Ereigniszustand in einem einzigen setState, damit die
 * Verlassen-Regeln von setTime/setCamera nicht greifen. `ausLink`: Es gab kein
 * Tempo davor, das sich zu merken lohnt.
 */
export function starteEreignis(kennung: string, { ausLink = false } = {}): boolean {
  const e = ereignisZuKennung(kennung);
  if (!e) return false;
  const plan = planeEreignis(e);
  const ansicht: Ansicht = bodenAngebot(kennung) === null ? 'all' : 'boden';
  const f = fenster(kennung, ansicht, plan);
  if (cinemaAktiv()) stopCinema();
  const tempoDavor = ausLink ? null : tempoVorEreignis();
  bildVergessen();
  useStore.setState((s) => ({
    time: { ...s.time, jd: f.startJd, rateDaysPerSec: f.rateDaysPerSec, paused: false },
    camera: {
      ...s.camera, mode: 'attached', targetId: plan.targetId, freezeJd: null,
      distance: plan.distance, azimuth: plan.azimuth, elevation: plan.elevation,
    },
    ui: {
      ...s.ui, ereignis: { kennung, stopJd: f.stopJd, ansicht, blick: null, tempoDavor },
      zentrallinie: ansicht === 'all' && plan.zentrallinie,
    },
  }));
  return true;
}

/** Ist der Ablauf durchgelaufen, und die Uhr steht noch vorwärts an seinem Haltepunkt? Rückwärts geht es von dort zurück. */
function amEnde(): boolean {
  const { ui: { ereignis }, time } = useStore.getState();
  const e = ereignis === null || ereignis.stopJd !== null || !time.paused || time.rateDaysPerSec <= 0 ? undefined : ereignisZuKennung(ereignis.kennung);
  return ereignis !== null && e !== undefined && time.jd === fenster(ereignis.kennung, ereignis.ansicht, planeEreignis(e)).stopJd;
}

/** Beginnt den Ablauf der gezeigten Ansicht von vorn. */
function vonVorn(): void {
  const { ereignis } = useStore.getState().ui;
  const e = ereignis === null ? undefined : ereignisZuKennung(ereignis.kennung);
  if (ereignis === null || e === undefined) return;
  const f = fenster(ereignis.kennung, ereignis.ansicht, planeEreignis(e));
  bildVergessen();
  useStore.setState((s) => ({
    time: { jd: f.startJd, rateDaysPerSec: f.rateDaysPerSec, paused: false },
    ui: { ...s.ui, ereignis: { ...ereignis, stopJd: f.stopJd, blick: null } },
  }));
}

/** Pause und Weiter für Knöpfe und Leertaste; am Ende eines Ablaufs beginnt er über eine Blende von vorn. */
export function zeitlaufUmschalten(): void {
  if (amEnde()) { blenden(() => { if (amEnde()) vonVorn(); }); return; }
  const { time, setTime } = useStore.getState();
  setTime({ paused: !time.paused });
}

/** Das Bodenbild lässt sich hier nicht zeichnen: Die Finsternis läuft aus dem All, der Boden wird nicht mehr angeboten. */
export function bodenRueckfall(): void {
  bodenSperren();
  const { ereignis } = useStore.getState().ui;
  if (ereignis !== null) zeigeAnsicht(ereignis.kennung, 'all');
}

/**
 * Zeigt die laufende Sonnenfinsternis in der anderen Ansicht. Uhrzeit und
 * Pause bleiben. Lief der Ablauf von selbst, folgt er nun dem Fenster und dem
 * Tempo der neuen Ansicht, sonst bleibt das eigene Tempo. Liegt die Uhrzeit
 * außerhalb des Fensters am Ort, beginnt die Bodenansicht vorn; nach dem Ende
 * der einen Ansicht beginnt auch die andere vorn.
 */
function zeigeAnsicht(kennung: string, ansicht: Ansicht): void {
  const { ui: { ereignis }, time } = useStore.getState();
  const e = ereignisZuKennung(kennung);
  if (ereignis === null || ereignis.kennung !== kennung || ereignis.ansicht === ansicht || e === undefined) return;
  const plan = planeEreignis(e);
  const f = fenster(kennung, ansicht, plan);
  const selbsttaetig = ereignis.stopJd !== null;
  const vorn = amEnde() || (ansicht === 'boden' && (time.jd < f.startJd || time.jd > f.stopJd));
  const jd = vorn ? f.startJd : time.jd;
  // Ist das Ende schon erreicht, gibt es nichts mehr anzuhalten.
  const laeuftMit = (selbsttaetig || vorn) && jd < f.stopJd;
  bildVergessen();
  useStore.setState((s) => ({
    time: {
      jd,
      rateDaysPerSec: laeuftMit ? f.rateDaysPerSec : time.rateDaysPerSec,
      // Von vorn läuft er wieder an, außer wer zusieht, hat ihn selbst angehalten.
      paused: vorn && !selbsttaetig ? false : time.paused,
    },
    ui: {
      ...s.ui, ereignis: { ...ereignis, stopJd: laeuftMit ? f.stopJd : null, ansicht, blick: null },
      zentrallinie: ansicht === 'all' && plan.zentrallinie,
    },
  }));
}

/** Wechselt bei einer Sonnenfinsternis über eine Blende zwischen Boden und All. */
export function ansichtWechseln(): void {
  const { ereignis } = useStore.getState().ui;
  if (ereignis === null || bodenAngebot(ereignis.kennung) === null) return;
  // Das Ziel steht beim Aufruf fest: Ein zweiter Klick vor dem Dunkel wechselt nicht zurück.
  const ziel: Ansicht = ereignis.ansicht === 'boden' ? 'all' : 'boden';
  blenden(() => { zeigeAnsicht(ereignis.kennung, ziel); });
}

/**
 * Beendet die Ereignisansicht: Zentrallinie aus, Abstand auf den Fokus des
 * eigenen Maßstabs und Tempo von davor zurück. Ohne aktives Ereignis geschieht nichts.
 */
export function beendeEreignis(): void {
  if (useStore.getState().ui.ereignis === null) return;
  useStore.setState((s) => ({
    camera: kameraOhneEreignis(s),
    time: zeitOhneEreignis(s),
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
