import type { AppState } from '../../store/types';
import type { Vec3 } from '../../sim/types';
import { SCENES } from '../../data/scenes';
import type { Scene } from '../../data/scenes';
import { plannedSceneAt } from '../../sim/director';
import { geozentrischeRichtung } from '../../sim/geozentrisch';
import { bodyIndex } from '../../data/index';
import { blickVektor } from './flug';

/** Bildwinkel einer Himmelsszene ohne eigenes `himmel.fovDeg`, in Grad. */
export const HIMMEL_KINO_FOV_STANDARD = 30;

export interface HimmelsBlick {
  richtung: Vec3;
  fovDeg: number;
  /** Ohne Dämpfung zeigen: Im engen Bild eines Fernrohrs liefe das Ziel ihr davon. */
  sofort: boolean;
}

/** Bildhöhe in Grad, bei der mindestens `querDeg` in die Breite passen. */
function bildwinkel({ fovDeg, querDeg }: { fovDeg: number; querDeg: number }, seitenverhaeltnis: number): number {
  const halb = Math.atan(Math.tan((querDeg * Math.PI) / 360) / seitenverhaeltnis);
  return Math.max(fovDeg, (halb * 360) / Math.PI);
}

/**
 * Sollblick der Himmelsansicht (Entwurf geozentrische Sicht §4.2, §4.5). Im
 * Handmodus aus `camera.geo`; im Kino fest auf die geozentrische Richtung
 * des Zielkörpers zur Szenenmitte, damit die Schleife vor ruhenden Sternen
 * entsteht, statt dass der Blick dem Planeten folgt. Die Szenenmitte wird aus
 * der verbleibenden Szenenzeit und dem voreingestellten Zeitraffer der Szene
 * geschätzt. `cinema.tempo` geht bewusst nicht ein: Der Blick spränge sonst
 * beim Verstellen; so wandert er ruhig mit, und der Planet bleibt im Bild.
 * Ein Fernrohr (`himmel.fernrohr`) hält das Ziel dagegen in der Mitte und
 * verengt den Bildwinkel gleichmäßig im Logarithmus. `seitenverhaeltnis` ist Breite
 * durch Höhe des Bildes, `szenen` nur für Tests.
 */
export function himmelsBlick(state: AppState, jd: number, szenen: readonly Scene[] = SCENES, seitenverhaeltnis = 16 / 9): HimmelsBlick {
  if (state.camera.mode === 'cinema') {
    const { scene } = plannedSceneAt(state.cinema.nummer, szenen, state.cinema.seed, state.cinema.shuffle);
    if (scene.path === 'himmel') {
      const ziel = scene.lookAtId ?? scene.targetId;
      const fernrohr = scene.himmel?.fernrohr;
      if (scene.himmel !== undefined && fernrohr !== undefined) {
        const x = Math.min(1, Math.max(0, state.cinema.elapsedSec / fernrohr.zoomSec));
        const weich = x * x * (3 - 2 * x);
        const ende = bildwinkel(scene.himmel, seitenverhaeltnis);
        return {
          richtung: geozentrischeRichtung(ziel, bodyIndex, jd),
          fovDeg: fernrohr.vonFovDeg * (ende / fernrohr.vonFovDeg) ** weich,
          sofort: true,
        };
      }
      const jdMitte = jd + (scene.durationSec / 2 - state.cinema.elapsedSec) * scene.timeRateDaysPerSec;
      return {
        richtung: geozentrischeRichtung(ziel, bodyIndex, jdMitte),
        fovDeg: scene.himmel === undefined ? HIMMEL_KINO_FOV_STANDARD : bildwinkel(scene.himmel, seitenverhaeltnis),
        sofort: false,
      };
    }
  }
  return { richtung: blickVektor(state.camera.geo), fovDeg: state.camera.geo.fovDeg, sofort: false };
}
