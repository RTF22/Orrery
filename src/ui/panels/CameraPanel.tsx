import { useStore } from '../../store';
import type { AppState, CameraMode } from '../../store/types';
import { HIMMEL_FOV_MIN_GRAD, HIMMEL_FOV_MAX_GRAD, HIMMEL_LUPE_MAX, HIMMEL_LUPE_MIN } from '../../store/types';
import { bodyIndex } from '../../data';
import { scaledPositionAt } from '../../sim/scale';
import { letztePose } from '../../render/camera/controller';
import { laenge, minus } from '../../render/camera/flug';
import { flugStarten, heftenUm } from '../steuerung/anwenden';
import { ausEreignisBlenden } from '../ereignisse/ablauf';
import { himmelStarten, himmelVerlassen } from '../himmelsmodus';
import { t } from '../i18n';
import { ReglerZeile } from '../ReglerZeile';
import { formatZahl } from '../format';
import { ABSCHNITT_TITEL, WAHL, wahlKnopf } from '../stil';

// Der letzte Modus ist auswählbar, startet den Director aber nicht — das
// tun das Kino-Panel und die Taste C.
const MODI: readonly CameraMode[] = ['free', 'attached', 'follow', 'fly', 'geozentrisch', 'cinema'];

const ABSTAND_MIN_KM = 1e3;
const ABSTAND_MAX_KM = 1e10;

/** Der Abstand reicht über sieben Dekaden — linear wäre er unbedienbar. */
const reglerZuAbstand = (v: number): number =>
  ABSTAND_MIN_KM * (ABSTAND_MAX_KM / ABSTAND_MIN_KM) ** v;
const abstandZuRegler = (km: number): number =>
  Math.log(Math.min(Math.max(km, ABSTAND_MIN_KM), ABSTAND_MAX_KM) / ABSTAND_MIN_KM)
  / Math.log(ABSTAND_MAX_KM / ABSTAND_MIN_KM);

/** Der Bildwinkel reicht über knapp zwei Dekaden — logarithmisch wie der Abstand. */
const reglerZuFov = (v: number): number =>
  HIMMEL_FOV_MIN_GRAD * (HIMMEL_FOV_MAX_GRAD / HIMMEL_FOV_MIN_GRAD) ** v;
const fovZuRegler = (grad: number): number =>
  Math.log(Math.min(Math.max(grad, HIMMEL_FOV_MIN_GRAD), HIMMEL_FOV_MAX_GRAD) / HIMMEL_FOV_MIN_GRAD)
  / Math.log(HIMMEL_FOV_MAX_GRAD / HIMMEL_FOV_MIN_GRAD);

/** Zwilling von 'camera.geo.lupe' in store/pruefer.ts; logarithmisch wie der Bildwinkel. */
const reglerZuLupe = (v: number): number =>
  HIMMEL_LUPE_MIN * (HIMMEL_LUPE_MAX / HIMMEL_LUPE_MIN) ** v;
const lupeZuRegler = (l: number): number =>
  Math.log(Math.min(Math.max(l, HIMMEL_LUPE_MIN), HIMMEL_LUPE_MAX) / HIMMEL_LUPE_MIN)
  / Math.log(HIMMEL_LUPE_MAX / HIMMEL_LUPE_MIN);

/** Schreibt Bildwinkel oder Lupe in die aktuelle Himmelslage. */
const setzeHimmel = (patch: Partial<AppState['camera']['geo']>): void => {
  const { camera, setCamera } = useStore.getState();
  setCamera({ geo: { ...camera.geo, ...patch } });
};

/** Vordefinierte Blickwinkel als Kugelkoordinaten (Azimut, Elevation). */
const BLICKWINKEL: readonly (readonly [string, number, number])[] = [
  ['camera.view.top', 0, Math.PI / 2],
  ['camera.view.side', 0, 0],
  ['camera.view.fromSun', Math.PI, 0.15],
  ['camera.view.toSun', 0, 0.15],
];

const abstandText = (km: number): string =>
  `${formatZahl(km / 1e6)} ${t('unit.millionKm')}`;

/**
 * Im Flug wirken Modus-Schaltflächen, Abstandsregler und Blickwinkel auf das
 * Ziel: Sie beenden den Flug an der gezeigten Lage, geheftet um targetId
 * (Entwurf Flug und Controller §4.5), und setzen dann ihren Wert. Aus der
 * Himmelsansicht führt himmelVerlassen() zurück, das Kamera und Maßstab
 * wiederherstellt, bevor der Wert gesetzt wird.
 */
function setzeUmlauf(patch: Partial<AppState['camera']>): void {
  const { camera, setCamera } = useStore.getState();
  if (camera.mode === 'geozentrisch') {
    himmelVerlassen();
  } else if (camera.mode === 'fly') {
    const pose = letztePose();
    if (pose !== null) heftenUm(camera.targetId, pose);
  }
  setCamera(patch);
}

/** Angezeigter Abstand: im Flug der gezeigten Lage zum Ziel, sonst der Kugelabstand. */
function anzeigeAbstand(camera: AppState['camera']): number {
  const pose = camera.mode === 'fly' ? letztePose() : null;
  if (pose === null) return camera.distance;
  const { scale } = useStore.getState();
  return laenge(minus(pose.positionKm, scaledPositionAt(camera.targetId, bodyIndex, pose.jd, scale)));
}

/** Wechselt den Modus so, wie es Tasten und Schaltflächen gemeinsam verlangen. */
function waehleModus(modus: CameraMode): void {
  if (modus === 'geozentrisch') {
    himmelStarten();
    return;
  }
  if (modus === 'fly') {
    // Der Flug beginnt an der gezeigten Lage, wie mit W (§4.5).
    const pose = letztePose();
    if (pose !== null) flugStarten(pose);
    return;
  }
  // Beim Wechsel in den freien Modus wird der Bezugspunkt auf die aktuelle
  // Position des Ziels festgelegt; die beiden mitführenden Modi brauchen keinen.
  setzeUmlauf({ mode: modus, freezeJd: modus === 'free' ? useStore.getState().time.jd : null });
}

export function CameraPanel(): React.JSX.Element {
  const camera = useStore((s) => s.camera);
  const abstand = anzeigeAbstand(camera);

  return (
    <>
      <div role="group" aria-label={t('camera.modus')}>
        <h3 className={`${ABSCHNITT_TITEL} px-2`}>{t('camera.modus')}</h3>
        <div className={WAHL}>
          {MODI.map((modus) => (
            <button
              key={modus}
              type="button"
              aria-pressed={camera.mode === modus}
              title={modus === 'geozentrisch' ? `${t('camera.mode.geozentrisch')} (G)` : undefined}
              onClick={() => {
                // Der schon gewählte Modus verlässt eine Ereignisansicht nicht.
                if (camera.mode === modus) waehleModus(modus);
                else ausEreignisBlenden(() => { waehleModus(modus); });
              }}
              className={wahlKnopf(camera.mode === modus)}
            >
              {t(`camera.mode.${modus}`)}
            </button>
          ))}
        </div>
      </div>

      {camera.mode === 'geozentrisch' ? (
        <div className="flex flex-col gap-2">
          <ReglerZeile
            titel={t('camera.fov')}
            wert={`${formatZahl(camera.geo.fovDeg, 1)}°`}
            min={0} max={1} step={0.001}
            value={fovZuRegler(camera.geo.fovDeg)}
            onChange={(wert) => { setzeHimmel({ fovDeg: reglerZuFov(wert) }); }}
          />
          <ReglerZeile
            titel={t('scale.lupe')}
            wert={`${formatZahl(camera.geo.lupe, 1)}×`}
            min={0} max={1} step={0.001}
            value={lupeZuRegler(camera.geo.lupe)}
            onChange={(wert) => { setzeHimmel({ lupe: reglerZuLupe(wert) }); }}
          />
        </div>
      ) : (
        <>
          <div role="group" aria-label={t('camera.blickwinkel')}>
            <h3 className={`${ABSCHNITT_TITEL} px-2`}>{t('camera.blickwinkel')}</h3>
            <div className={WAHL}>
              {BLICKWINKEL.map(([schluessel, azimuth, elevation]) => (
                <button
                  key={schluessel}
                  type="button"
                  onClick={() => { setzeUmlauf({ azimuth, elevation }); }}
                  className={`${wahlKnopf(false)} basis-[45%]`}
                >
                  {t(schluessel)}
                </button>
              ))}
            </div>
          </div>
          <ReglerZeile
            titel={t('camera.distance')}
            wert={abstandText(abstand)}
            min={0} max={1} step={0.001}
            value={abstandZuRegler(abstand)}
            onChange={(wert) => { setzeUmlauf({ distance: reglerZuAbstand(wert) }); }}
          />
        </>
      )}
    </>
  );
}
