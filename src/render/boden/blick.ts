import { useStore } from '../../store';
import type { BodenBlick } from '../../store/types';
import { bodyIndex } from '../../data/index';
import { richtungAmOrt } from '../../sim/beobachter';
import { bodenPlan, BLICK_FOV_DEG, BLICK_HOEHE_DEG, sekundeZu, tempoZu } from './regie';
import type { BodenBild, BodenPlan } from './regie';
import type { AppState } from '../../store/types';

/**
 * Eigener Blick in der Bodenansicht: Die erste Eingabe übernimmt das gezeigte
 * Bild, danach zählt er von der Sonne aus und zieht mit ihr.
 */

const GRAD = Math.PI / 180;

/** Zuletzt gezeichnetes Bild; von dort aus übernimmt die erste Eingabe. */
let gezeigt: { bild: BodenBild; jd: number } | null = null;
export function bildMerken(bild: BodenBild, jd: number): void { gezeigt = { bild, jd }; }

/** Vor dem ersten Bild einer Ansicht gibt es keines zu übernehmen. */
export function bildVergessen(): void { gezeigt = null; }

let gesperrt = false;
/** Der Shader läuft auf diesem Gerät nicht. */
export function bodenSperren(): void { gesperrt = true; }
/** Ablauf vom Boden, wenn diese Finsternis dort gezeigt werden kann; sonst null. */
export const bodenAngebot = (kennung: string): BodenPlan | null => (gesperrt ? null : bodenPlan(kennung));

export const bodenGilt = (): boolean => useStore.getState().ui.ereignis?.ansicht === 'boden';

function sonneBei(jd: number): { azimutDeg: number; hoeheDeg: number } | null {
  const { ereignis } = useStore.getState().ui;
  const plan = ereignis?.ansicht === 'boden' ? bodenPlan(ereignis.kennung) : null;
  if (plan === null) return null;
  const s = richtungAmOrt(bodyIndex, plan.ort, jd, 'sun');
  return { azimutDeg: s.azimutDeg, hoeheDeg: Math.max(0, s.hoeheDeg) };
}

function blickJetzt(): BodenBlick | null {
  const { ereignis } = useStore.getState().ui;
  if (ereignis === null || ereignis.blick !== null) return ereignis?.blick ?? null;
  const sonne = gezeigt === null ? null : sonneBei(gezeigt.jd);
  if (gezeigt === null || sonne === null) return null;
  const { bild } = gezeigt;
  return {
    seitDeg: ((bild.azimutDeg - sonne.azimutDeg + 540) % 360) - 180,
    hochDeg: bild.hoeheDeg - sonne.hoeheDeg,
    fovDeg: bild.fovDeg,
  };
}

/** Schreibt den Blick; die Höhe bleibt zwischen Boden und Zenit. */
function setze(blick: BodenBlick): void {
  const { time, ui, setUi } = useStore.getState();
  const sonne = sonneBei(time.jd);
  if (ui.ereignis === null || sonne === null) return;
  const [unten, oben] = BLICK_HOEHE_DEG;
  setUi({
    ereignis: {
      ...ui.ereignis,
      blick: {
        seitDeg: ((((blick.seitDeg + 180) % 360) + 360) % 360) - 180,
        hochDeg: Math.min(oben, Math.max(unten, sonne.hoeheDeg + blick.hochDeg)) - sonne.hoeheDeg,
        fovDeg: blick.fovDeg,
      },
    },
  });
}

/** Schwenkt um Anteile der Bildhöhe: `rechts` und `hoch` sind Richtungen des Blicks. */
export function bodenSchwenken(rechts: number, hoch: number): void {
  const b = blickJetzt();
  const sonne = sonneBei(useStore.getState().time.jd);
  if (b === null || sonne === null) return;
  // Hoch am Himmel liegen die Azimute enger; nahe dem Zenit begrenzt.
  const eng = Math.max(0.15, Math.cos((sonne.hoeheDeg + b.hochDeg) * GRAD));
  setze({ ...b, seitDeg: b.seitDeg + (rechts * b.fovDeg) / eng, hochDeg: b.hochDeg + hoch * b.fovDeg });
}

/**
 * Bildwinkel mal `faktor`. Steht die Sonne im Bild, behält sie ihre Stelle
 * darin: Heranzoomen führt so zu ihr und nicht in den leeren Himmel.
 */
export function bodenZoomen(faktor: number): void {
  const b = blickJetzt();
  if (b === null || !Number.isFinite(faktor) || faktor <= 0) return;
  const fovDeg = Math.min(BLICK_FOV_DEG[1], Math.max(BLICK_FOV_DEG[0], b.fovDeg * faktor));
  const h = (sonneBei(useStore.getState().time.jd)?.hoeheDeg ?? 0) * GRAD;
  const neigung = h + b.hochDeg * GRAD;
  const a = -b.seitDeg * GRAD;
  // Sonne in Kamerakoordinaten (rechts, oben, voraus), dann auf der Bildebene.
  const voraus = Math.sin(h) * Math.sin(neigung) + Math.cos(h) * Math.cos(a) * Math.cos(neigung);
  const x = (Math.cos(h) * Math.sin(a)) / voraus;
  const y = (Math.sin(h) * Math.cos(neigung) - Math.cos(h) * Math.cos(a) * Math.sin(neigung)) / voraus;
  const rand = Math.tan((b.fovDeg / 2) * GRAD);
  if (voraus <= 0 || Math.max(Math.abs(x), Math.abs(y)) >= rand) { setze({ ...b, fovDeg }); return; }
  const mass = Math.tan((fovDeg / 2) * GRAD) / rand;
  const nx = x * mass;
  const ny = y * mass;
  // Gesucht ist die Neigung, bei der die Sonne in ihrer Höhe auf (nx, ny) fällt; von beiden Lösungen die nähere.
  const s = Math.asin(Math.min(1, (Math.hypot(nx, ny, 1) * Math.sin(h)) / Math.hypot(ny, 1)));
  const [p, q] = [s - Math.atan(ny), Math.PI - s - Math.atan(ny)];
  const neu = Math.abs(p - neigung) <= Math.abs(q - neigung) ? p : q;
  const seit = -Math.atan2(nx, Math.cos(neu) - ny * Math.sin(neu));
  setze({ seitDeg: seit / GRAD, hochDeg: (neu - h) / GRAD, fovDeg });
}

/** Hat eine Eingabe die Zeitachse gelöst (Rückwärtslauf, eigenes Tempo), obwohl der Ablauf noch nicht zu Ende ist? */
export function regieGeloest({ time, ui: { ereignis } }: Pick<AppState, 'time' | 'ui'>): boolean {
  if (ereignis === null || ereignis.ansicht !== 'boden' || ereignis.stopJd !== null) return false;
  const plan = bodenPlan(ereignis.kennung);
  return plan !== null && time.jd < plan.stopJd;
}

/** Die Zeitachse der Regie gilt wieder, von der aktuellen Uhrzeit an. */
export function regieAufnehmen(): void {
  const s = useStore.getState();
  const plan = s.ui.ereignis === null ? null : bodenPlan(s.ui.ereignis.kennung);
  if (plan === null || !regieGeloest(s)) return;
  useStore.setState({
    time: { ...s.time, rateDaysPerSec: tempoZu(plan, sekundeZu(plan, s.time.jd)) },
    ui: { ...s.ui, ereignis: { ...s.ui.ereignis!, stopJd: plan.stopJd } },
  });
}

/** Blick und Zeit folgen wieder der Regie. */
export function bodenFolgen(): void {
  regieAufnehmen();
  const { ui, setUi } = useStore.getState();
  if (ui.ereignis !== null) setUi({ ereignis: { ...ui.ereignis, blick: null } });
}
