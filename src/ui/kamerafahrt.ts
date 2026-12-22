import { useStore, ereignisNachKamera, kameraOhneEreignis, zeitOhneEreignis } from '../store';
import { bodyIndex } from '../data';
import { scaledPositionAt, FOKUS_FAKTOR, FOKUS_MIN_KM, fokusAbstand } from '../sim/scale';
import type { ScaleSettings } from '../sim/scale';
import { ankunftsWinkel } from '../store/ankunft';
import { systemRadiusKm } from '../render/camera/cinema';
import { KAMERA_FOV_GRAD } from '../render/renderer';
import { blenden } from './blende';
import { easeInOutCubic } from './tween';
import { cinemaAktiv, stopCinema } from './cinemaControl';
import { himmelAusrichten } from './himmelsmodus';
import { bodenGilt } from '../render/boden/blick';
import { ansichtWechseln } from './ereignisse/ablauf';
import { SYSTEM_THEMA } from '../data/themen';
import { letztePose } from '../render/camera/controller';
import { kugelUm } from '../render/camera/flug';
import type { GezeigtePose } from '../render/camera/flug';
import { useInfoWahl } from './info/infoWahl';
import { infoVersatzJetzt } from './info/spalte';

// FOKUS_FAKTOR, FOKUS_MIN_KM und fokusAbstand stehen in sim/scale.ts (dort
// auch von store/deeplink.ts genutzt); hier nur durchgereicht, damit
// bestehende Importe aus diesem Modul unverändert bleiben.
export { FOKUS_FAKTOR, FOKUS_MIN_KM, fokusAbstand };

/** Dauer der Fahrt (Entwurf 4c §5.3). */
export const FAHRT_MS = 1500;
/** Rand um die Bahn des äußersten Planeten in der Draufsicht aufs ganze System. */
export const SYSTEM_RAND = 1.15;
/** Blick senkrecht von oben, wie „Draufsicht" im Kamera-Panel. */
export const DRAUFSICHT_ELEVATION = Math.PI / 2;

/** Drehung von `von` nach `nach` auf dem kürzeren Weg, in −π bis π. */
const kuerzesteDrehung = (von: number, nach: number): number =>
  Math.atan2(Math.sin(nach - von), Math.cos(nach - von));

/**
 * Abstand, aus dem die Bahn des äußersten Planeten samt Rand ganz ins Bild
 * passt. Das Sichtfeld ist vertikal; im Hochformat begrenzt die Breite. Der
 * Abstand der Kinoszene `systemblick` (1,6 Systemradien) schnitt Uranus- und
 * Neptunbahn am Bildrand ab.
 */
export function systemAbstand(jd: number, scale: ScaleSettings, seitenverhaeltnis: number): number {
  const halbesSichtfeld = Math.tan((KAMERA_FOV_GRAD * Math.PI) / 360);
  const seiten = Number.isFinite(seitenverhaeltnis) && seitenverhaeltnis > 0 ? seitenverhaeltnis : 1;
  return (systemRadiusKm(jd, scale) * SYSTEM_RAND) / (halbesSichtfeld * Math.min(1, seiten));
}

/** Zeitquelle und Bildplanung sind austauschbar, damit die Fahrt ohne Timer prüfbar ist. */
export interface FahrtOptionen {
  /** Standard FAHRT_MS; 0 setzt die Kamera sofort ans Ziel. */
  dauerMs?: number;
  jetzt?: () => number;
  anfordern?: (schritt: () => void) => number;
  abbrechen?: (kennung: number) => void;
  /** Gezeigte Lage, an der eine Fahrt aus dem Flug beginnt; Standard letztePose(). */
  pose?: () => GezeigtePose | null;
}

/** Diese Ereignisse beenden eine laufende Fahrt; pointermove bewusst nicht. */
const ABBRUCH_EREIGNISSE = ['pointerdown', 'wheel', 'keydown'] as const;

let laufend: (() => void) | null = null;

/**
 * Eine vorzeitig beendete Fahrt zur beleuchteten Seite: Ziel und zuletzt
 * geschriebene Winkel. Stehen sie beim nächsten Aufruf unverändert im Store,
 * hat niemand selbst gedreht, und die Fahrt zum selben Ziel führt weiter
 * dorthin (Doppelklick: Der zweite Druck bricht die erste Fahrt ab).
 */
let unterbrochen: { id: string; azimuth: number; elevation: number } | null = null;

export function fahrtLaeuft(): boolean {
  return laufend !== null;
}

export function fahrtAbbrechen(): void {
  laufend?.();
}

/** Führt die Fahrt aus der Ereignisansicht hinaus? Dann ersetzt sie eine Blende. */
const ausEreignis = (optionen: FahrtOptionen): boolean =>
  optionen.dauerMs !== 0 && useStore.getState().ui.ereignis !== null;

/**
 * Fährt die Kamera in FAHRT_MS zum Körper: Das Ziel wird sofort gesetzt
 * (die Bahn führt sonst am Ziel vorbei), der Abstand gleitet logarithmisch
 * mit easeInOutCubic. Ein neues Ziel außer der Sonne erreicht sie auf der
 * beleuchteten Seite (`ankunftsWinkel`), die Winkel drehen sich über die Fahrt
 * hinein. Ist die Kamera schon an das Ziel geheftet, bleibt der Blickwinkel;
 * eine abgebrochene Fahrt dorthin wird aber fortgesetzt. Eine Nutzereingabe
 * bricht ab, ein weiterer Aufruf ersetzt die laufende Fahrt, ein laufendes
 * Kino wird zuerst beendet. Der Objektbaum und die Verweise in den Texten
 * nutzen dieselbe Funktion (Entwurf 4c §5.3). Die Kamera wechselt in den
 * Modus Geheftet. Ein gewähltes Thema verfällt, auch wenn das Ziel gleich
 * bleibt: Der Klick auf die Sonne nach der Systemansicht zeigt den
 * Sonnentext. Die Auswahl öffnet den Infotext (./info/infoWahl.ts).
 *
 * Die Ereignisansicht zeigt den echten Maßstab: Zu ihrem eigenen Körper bleibt
 * die Kamera dort stehen (vom Boden aus wechselt sie ins All), und der Infotext bleibt zu, der sonst erst nach dem
 * Beenden aufginge; zu einem anderen führt eine Blende.
 */
export function fahreZu(id: string, optionen: FahrtOptionen = {}): void {
  const body = bodyIndex[id];
  if (body === undefined) return;
  const { camera, ui } = useStore.getState();
  if (ui.ereignis !== null && camera.mode === 'attached' && camera.targetId === id) {
    useStore.getState().setInfo({ thema: null });
    if (bodenGilt()) ansichtWechseln();
    return;
  }
  // Auch die Auswahl wechselt erst im Dunkeln, sonst ginge kurz der alte Text auf.
  if (ausEreignis(optionen) && camera.mode !== 'geozentrisch') {
    blenden(() => { fahreZu(id, { ...optionen, dauerMs: 0 }); });
    return;
  }
  useInfoWahl.setState({ gewaehlt: true });
  // Im Himmelsmodus richtet ein Klick den Blick aus, statt zu fahren; nur die
  // Erde selbst ist von innen nicht zu sehen und führt hinaus.
  if (camera.mode === 'geozentrisch' && id !== 'earth') {
    fahrtAbbrechen();
    himmelAusrichten(id);
    return;
  }
  fahre(
    id,
    (_jd, scale) => fokusAbstand(body, scale),
    (jd, scale, elevation, blickBleibt) => (!blickBleibt && id !== 'sun' ? ankunftsWinkel(id, jd, scale, elevation) : {}),
    null,
    optionen,
  );
}

/**
 * Kleinere Seite der freien Fläche im Verhältnis zur Fensterhöhe; ohne offenen
 * Infotext das Seitenverhältnis des Fensters, höchstens 1. Die Canvas füllt
 * das Fenster.
 */
function freiesSeitenverhaeltnis(): number {
  if (typeof window === 'undefined') return 1;
  const v = infoVersatzJetzt();
  const breite = window.innerWidth - 2 * Math.abs(v.x);
  const hoehe = window.innerHeight - 2 * Math.abs(v.y);
  return Math.min(breite, hoehe) / Math.max(window.innerHeight, 1);
}

/**
 * Draufsicht auf das ganze Sonnensystem für die Wurzelzeile des Objektbaums:
 * Ziel Sonne, Abstand nach `systemAbstand`, die Elevation gleitet mit dem
 * Abstand in den Blick von oben. Sonst wie `fahreZu`. Das Infopanel zeigt
 * danach das Thema Sonnensystem (Entwurf 4c §3.3, Nachtrag 4c-4); von selbst
 * öffnet es sich dafür nicht. Bleibt es offen, passt das System in die freie
 * Fläche.
 */
export function fahreZuSystem(optionen: FahrtOptionen = {}): void {
  if (ausEreignis(optionen)) {
    blenden(() => { fahreZuSystem({ ...optionen, dauerMs: 0 }); });
    return;
  }
  useInfoWahl.setState({ gewaehlt: false });
  // `fahre` fragt den Abstand erst, wenn ein laufendes Kino beendet ist.
  fahre('sun', (jd, scale) => systemAbstand(jd, scale, freiesSeitenverhaeltnis()), () => ({ elevation: DRAUFSICHT_ELEVATION }), SYSTEM_THEMA, optionen);
}

/** Winkel, in die sich eine Fahrt dreht; ein fehlender Winkel bleibt, wie er ist. */
type Zielwinkel = (
  jd: number, scale: ScaleSettings, elevationVon: number, blickBleibt: boolean,
) => { azimuth?: number; elevation?: number };

function fahre(
  id: string,
  zielAbstand: (jd: number, scale: ScaleSettings) => number,
  zielWinkel: Zielwinkel,
  thema: string | null,
  optionen: FahrtOptionen,
): void {
  fahrtAbbrechen();
  const dauer = optionen.dauerMs ?? FAHRT_MS;
  const jetzt = optionen.jetzt ?? (() => performance.now());
  // Rückfall auf setTimeout für Umgebungen ohne requestAnimationFrame (jsdom
  // ohne pretendToBeVisual); im Browser läuft immer die Bildplanung.
  const hatRaf = typeof requestAnimationFrame === 'function';
  const anfordern = optionen.anfordern
    ?? ((schritt) => (hatRaf ? requestAnimationFrame(schritt) : Number(setTimeout(schritt, 16))));
  const abbrechen = optionen.abbrechen
    ?? ((kennung) => { if (hatRaf) cancelAnimationFrame(kennung); else clearTimeout(kennung); });

  // Auch ein nur angehaltenes Kino: Der Klick hat es mit seinem pointerdown
  // schon angehalten, bevor er hier ankommt.
  // Den Modus vorher lesen: stopCinema stellt die Kamera von vor dem Film her.
  const modusVorher = useStore.getState().camera.mode;
  if (cinemaAktiv()) stopCinema();
  const zustand = useStore.getState();
  const { camera, scale, time } = zustand;
  // Aus der Ereignisansicht beginnt die Fahrt im Abstand des eigenen Maßstabs.
  const kameraVor = kameraOhneEreignis(zustand);
  // Aus dem Flug gelten Abstand und Winkel der gezeigten Lage relativ zum
  // neuen Ziel; camera.distance stammt dort von vor dem Flug (Entwurf Flug und
  // Controller §4.5). Sonst beginnt die Fahrt wie bisher bei den Kugelwerten.
  // Aus dem Himmel zur Erde gäbe die Lage im Erdmittelpunkt den Abstand 0;
  // dann beginnt die Fahrt bei den Kugelwerten.
  const vonPose = camera.mode === 'fly' || (camera.mode === 'geozentrisch' && id !== 'earth');
  const pose = vonPose ? (optionen.pose ?? letztePose)() : null;
  const start = pose === null
    ? { distance: kameraVor.distance, azimuth: camera.azimuth, elevation: camera.elevation }
    : kugelUm(pose.positionKm, scaledPositionAt(id, bodyIndex, pose.jd, scale));
  const von = start.distance;
  const nach = zielAbstand(time.jd, scale);
  // Einmal beim Losfahren: Bei schneller Zeit wandert die Sonnenrichtung.
  const fortsetzen = unterbrochen !== null && unterbrochen.id === id
    && unterbrochen.azimuth === camera.azimuth && unterbrochen.elevation === camera.elevation;
  unterbrochen = null;
  const blickBleibt = modusVorher === 'attached' && camera.targetId === id && !fortsetzen;
  const { azimuth: azimutNach, elevation: elevationNach } =
    zielWinkel(time.jd, scale, start.elevation, blickBleibt);
  const drehung = azimutNach === undefined ? 0 : kuerzesteDrehung(start.azimuth, azimutNach);
  const hebung = elevationNach === undefined ? 0 : elevationNach - start.elevation;
  // Jede Fahrt endet geheftet: Im freien Modus zielte sie auf die eingefrorene
  // Stelle, von der der Körper bei laufender Uhr schon wegzog (Entwurf
  // Klickflächen §6, Entscheidung Jens 15.09.2026).
  // Ziel und Thema in einem Zug: Der Themenverfall verwirft ein Thema nur, wenn
  // die Grundlage wechselt und das Thema dabei gleich bleibt (ui/info/themaVerfall.ts).
  useStore.setState((s) => ({
    camera: {
      ...s.camera, targetId: id, mode: 'attached', freezeJd: null,
      distance: von, azimuth: start.azimuth, elevation: start.elevation,
    },
    // Anderes Ziel oder Modus beendet auch die Ereignisansicht (Store-Regel).
    ...(ereignisNachKamera(s, { targetId: id, mode: 'attached' }).ereignis === null ? { time: zeitOhneEreignis(s) } : {}),
    ui: { ...s.ui, ...ereignisNachKamera(s, { targetId: id, mode: 'attached' }), info: { ...s.ui.info, thema } },
  }));

  const startZeit = jetzt();
  let kennung = 0;
  let aktiv = true;
  let angekommen = false;
  let geschrieben = { azimuth: start.azimuth, elevation: start.elevation };

  const beenden = (): void => {
    aktiv = false;
    laufend = null;
    abbrechen(kennung);
    if (azimutNach !== undefined && !angekommen) unterbrochen = { id, ...geschrieben };
    if (typeof window !== 'undefined') {
      for (const name of ABBRUCH_EREIGNISSE) window.removeEventListener(name, beenden);
    }
  };

  const schritt = (): void => {
    if (!aktiv) return;
    const t = dauer > 0 ? Math.min((jetzt() - startZeit) / dauer, 1) : 1;
    const k = easeInOutCubic(t);
    geschrieben = { azimuth: start.azimuth + drehung * k, elevation: start.elevation + hebung * k };
    useStore.getState().setCamera({ distance: von * Math.pow(nach / von, k), ...geschrieben });
    angekommen = t >= 1;
    if (angekommen) beenden();
    else kennung = anfordern(schritt);
  };

  laufend = beenden;
  if (typeof window !== 'undefined') {
    for (const name of ABBRUCH_EREIGNISSE) window.addEventListener(name, beenden, { passive: true });
  }
  if (dauer > 0) kennung = anfordern(schritt);
  else schritt();
}
