import { useStore } from '../../store';
import type { BodenBlick } from '../../store/types';
import { bodyIndex } from '../../data/index';
import { richtungAmOrt } from '../../sim/beobachter';
import { bodenPlan, BLICK_FOV_DEG, BLICK_HOEHE_DEG } from './regie';
import type { BodenBild } from './regie';

/**
 * Eigener Blick in der Bodenansicht: Die erste Eingabe übernimmt das gezeigte
 * Bild, danach zählt er von der Sonne aus und zieht mit ihr.
 */

const GRAD = Math.PI / 180;

/** Zuletzt gezeichnetes Bild; von dort aus übernimmt die erste Eingabe. */
let gezeigt: { bild: BodenBild; jd: number } | null = null;
export function bildMerken(bild: BodenBild, jd: number): void { gezeigt = { bild, jd }; }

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
  const imBild = Math.max(Math.abs(b.seitDeg), Math.abs(b.hochDeg)) < b.fovDeg / 2;
  const mass = Math.tan((fovDeg / 2) * GRAD) / Math.tan((b.fovDeg / 2) * GRAD);
  const naeher = (deg: number): number => (imBild ? Math.atan(Math.tan(deg * GRAD) * mass) / GRAD : deg);
  setze({ seitDeg: naeher(b.seitDeg), hochDeg: naeher(b.hochDeg), fovDeg });
}

/** Der Blick folgt wieder der Regie. */
export function bodenFolgen(): void {
  const { ui, setUi } = useStore.getState();
  if (ui.ereignis !== null) setUi({ ereignis: { ...ui.ereignis, blick: null } });
}
