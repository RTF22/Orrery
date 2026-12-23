import { create } from 'zustand';
import type { AppState } from './types';
import { bodyIndex } from '../data';
import { SCALE_PRESETS, fokusAbstand } from '../sim/scale';
import { J2000, imZeitbereich } from '../sim/time';

export const DEFAULT_STATE: AppState = {
  time: { jd: J2000, rateDaysPerSec: 1, paused: false },
  scale: { ...SCALE_PRESETS.schaubild, preset: 'schaubild' },
  display: {
    orbits: true, labels: true, markers: true, belts: true, milchstrasse: true, wolken: true, spuren: true, ekliptik: true, aequator: false, shadows: true,
    bloom: true, brightness: 1, lightFalloff: 2,
    // Ohne diese beiden Standardwerte bliebe die abgewandte Hälfte jedes
    // Körpers bei absolut null und die äußeren Planeten bei rund einem
    // Prozent des Erdniveaus — im Dauerlauf sichtbar als schwarze Scheiben.
    // Beide Werte sind an Pixelmessungen kalibriert, nicht geschätzt.
    // nightFill 0,12: Der Terminator ist deutlich, und vor schwarzem Himmel
    // hebt sich auch der dunkelste Umriss (Phobos) noch um 4 von 255 ab; bei
    // 0,08 wären es 2. Die Erde trägt davon nur einen Teil (ERD_FUELLUNG in
    // render/erdoberflaeche.ts), damit ihre Meere nachts dunkel sind.
    // lightCompensation 0,7: Seit die Kamera auf ihr Ziel belichtet
    // (render/lighting.ts, targetExposure), bestimmt der Ausgleich nur noch
    // die Staffelung der übrigen Körper im selben Bild, nicht die Helligkeit
    // des betrachteten. In der Systemschau zeigt 0,7 Neptun mit 136 und
    // Uranus mit 108 (Maximum) bzw. 74,5 (Median) von 255, weit über dem
    // Kriterium 40/12 des Entwurfs, bei physikalischerer Abstufung als 0,85
    // (docs/phase3a-abnahme.md, Nachtrag 13.09.2026).
    nightFill: 0.12, lightCompensation: 0.7,
  },
  camera: {
    mode: 'free', targetId: 'sun', distance: 8e8,
    azimuth: 0.6, elevation: 0.5, freezeJd: null,
    // Ein Flug beginnt immer an der gezeigten Lage. Der Standard entspricht
    // der Startansicht: der Punkt aus distance/azimuth/elevation, Blick zur
    // Sonne (azimuth + π, −elevation).
    fly: {
      refId: 'sun',
      x: 8e8 * Math.cos(0.5) * Math.cos(0.6),
      y: 8e8 * Math.cos(0.5) * Math.sin(0.6),
      z: 8e8 * Math.sin(0.5),
      yaw: 0.6 + Math.PI,
      pitch: -0.5,
    },
    geo: { yaw: 0, pitch: 0, fovDeg: 60, lupe: 1 },
  },
  cinema: {
    running: false, nummer: 0, elapsedSec: 0,
    // Fester Standardkeim: Der erste Eindruck ist damit für alle gleich und
    // Fehlerberichte sind nachstellbar. Wer Abwechslung will, würfelt ihn
    // im Panel neu.
    seed: 20260912, shuffle: true, pauseOnInput: true, idleResumeSec: 30, tempo: 1,
  },
  visible: {},
  quality: { tier: 'auto' },
  ton: { modus: 'immer', lautstaerke: 0.5, stumm: false, nurEigene: false },
  ui: {
    hidden: false,
    demoBeiRuhe: true,
    eingebettet: false,
    zentrallinie: false,
    ereignis: null,
    panels: { time: true, scale: true, camera: true, tree: true },
    language: 'de',
    info: { niveau: 'gymnasium', breiteRem: 24, teilung: 0.65, thema: null },
    leiste: { breiteRem: 18 },
  },
};

interface Actions {
  setTime(patch: Partial<AppState['time']>): void;
  setScale(patch: Partial<AppState['scale']>): void;
  setDisplay(patch: Partial<AppState['display']>): void;
  setCamera(patch: Partial<AppState['camera']>): void;
  setUi(patch: Partial<AppState['ui']>): void;
  setInfo(patch: Partial<AppState['ui']['info']>): void;
  setCinema(patch: Partial<AppState['cinema']>): void;
  setTon(patch: Partial<AppState['ton']>): void;
  toggleVisible(id: string): void;
  replaceAll(state: AppState): void;
}

/**
 * Endet die Ereignisansicht samt Zentrallinie, wenn der Kamerapatch `p` Modus
 * oder Ziel gegenüber `s` ändert (sonst `{}`). Gemeinsame Regel für `setCamera`
 * und die Stellen, die Ziel und Thema in einem `setState` setzen (fahreZu,
 * himmelAusrichten); Blickwinkel und Abstand lassen die Ansicht stehen.
 */
export function ereignisNachKamera(
  s: Pick<AppState, 'camera' | 'ui'>, p: Partial<Pick<AppState['camera'], 'mode' | 'targetId'>>,
): { ereignis?: null; zentrallinie?: false } {
  const verlaesst = s.ui.ereignis !== null
    && ((p.mode !== undefined && p.mode !== s.camera.mode)
      || (p.targetId !== undefined && p.targetId !== s.camera.targetId));
  return verlaesst ? { ereignis: null, zentrallinie: false } : {};
}

/**
 * Die Kamera so, wie sie außerhalb der Ereignisansicht gälte: Während sie
 * läuft, steht `distance` im echten Maßstab (z. B. 22 299 km um die Erde);
 * im eigenen Maßstab läge die Kamera damit in der Erdkugel. Dann ist der
 * Abstand der Fokusabstand des eigenen Maßstabs, sonst bleibt die Kamera
 * unverändert. Alle Wege, die die Kamera aus der Ansicht heraus sichern,
 * speichern oder teilen, nehmen sie von hier.
 */
export function kameraOhneEreignis(
  s: Pick<AppState, 'camera' | 'ui' | 'scale'>,
): AppState['camera'] {
  if (s.ui.ereignis === null) return s.camera;
  const body = bodyIndex[s.camera.targetId];
  return body ? { ...s.camera, distance: fokusAbstand(body, s.scale) } : s.camera;
}

/** Tempo nach dem Verlassen der Ereignisansicht, wenn keines gemerkt ist: Echtzeit. */
const ECHTZEIT = 1 / 86400;

/**
 * Die Zeit so, wie sie außerhalb der Ereignisansicht gälte: Deren Tempo
 * wechselt in der Bodenansicht je Bild und gehört zur Vorstellung. Dieselben
 * Wege wie bei `kameraOhneEreignis`.
 */
export function zeitOhneEreignis(s: Pick<AppState, 'time' | 'ui'>): AppState['time'] {
  const { ereignis } = s.ui;
  return ereignis === null ? s.time : { ...s.time, rateDaysPerSec: ereignis.tempoDavor ?? ECHTZEIT };
}

/**
 * Der Zustand-Store liest der Renderer über getState() ohne Subscription in
 * seiner Animationsschleife (das hält render/ von React entkoppelt); UI-Panels
 * lesen und schreiben ihn über Hooks.
 */
export const useStore = create<AppState & Actions>((set) => ({
  ...structuredClone(DEFAULT_STATE),
  // Jede Zeit, die über die Oberfläche hereinkommt (Datumsfeld, „Jetzt"),
  // bleibt im Zeitbereich (sim/time.ts) — Bildschleife und Kino klemmen dort
  // jeweils selbst.
  setTime: (p) => set((s) => ({
    time: { ...s.time, ...p, ...(p.jd === undefined ? {} : { jd: imZeitbereich(p.jd) }) },
    // Ein neues Datum oder Tempo löscht den Haltepunkt der Ereignisansicht,
    // Anhalten und Weiterlaufen allein nicht; die Ansicht selbst bleibt
    // (Entwurf finsternisse §15 Nr. 2).
    ...(s.ui.ereignis?.stopJd != null && (p.jd !== undefined || p.rateDaysPerSec !== undefined) ? { ui: { ...s.ui, ereignis: { ...s.ui.ereignis, stopJd: null } } } : {}),
  })),
  setScale: (p) => set((s) => ({ scale: { ...s.scale, ...p } })),
  setDisplay: (p) => set((s) => ({ display: { ...s.display, ...p } })),
  setCamera: (p) => set((s) => {
    // Ein anderes Ziel oder ein anderer Modus beendet die Ereignisansicht samt
    // Zentrallinie; Blickwinkel und Abstand lassen sie stehen.
    const ende = ereignisNachKamera(s, p);
    // Endet die Ansicht hier und der Patch nennt keinen Abstand, gilt der des
    // eigenen Maßstabs (kameraOhneEreignis); sonst bliebe der echte stehen.
    const basis = ende.ereignis === null && p.distance === undefined ? kameraOhneEreignis(s) : s.camera;
    return {
      camera: { ...basis, ...p },
      ...(ende.ereignis === null ? { ui: { ...s.ui, ...ende }, time: zeitOhneEreignis(s) } : {}),
    };
  }),
  setUi: (p) => set((s) => ({ ui: { ...s.ui, ...p } })),
  setInfo: (p) => set((s) => ({ ui: { ...s.ui, info: { ...s.ui.info, ...p } } })),
  setCinema: (p) => set((s) => ({ cinema: { ...s.cinema, ...p } })),
  setTon: (p) => set((s) => ({ ton: { ...s.ton, ...p } })),
  // Blendet aus, indem der Schlüssel auf `false` gesetzt wird; blendet wieder
  // ein, indem der Schlüssel vollständig entfernt wird. `visible` enthält so
  // stets nur echte Abweichungen vom Standard „sichtbar" (DEFAULT_STATE.visible
  // ist {}) — sonst würde jedes Aus- und wieder Einblenden das geteilte
  // URL-Fragment dauerhaft vergrößern.
  toggleVisible: (id) => set((s) => {
    const visible = { ...s.visible };
    if (visible[id] === false) {
      delete visible[id];
    } else {
      visible[id] = false;
    }
    return { visible };
  }),
  replaceAll: (state) => set(structuredClone(state)),
}));
