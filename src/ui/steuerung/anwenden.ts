import { useStore } from '../../store';
import { bodies, bodyIndex } from '../../data';
import { scaledPositionAt } from '../../sim/scale';
import { SCENES } from '../../data/scenes';
import { plannedSceneAt } from '../../sim/director';
import {
  begrenze, blickAus, blickDrehen, flugSchritt, fluggeschwindigkeit, koerperNaechstDerMitte, koerperStaende, kugelUm,
  mindesthoehe, waehleBezug, ELEVATION_GRENZE, MAX_DISTANCE_KM, kleinsterAbstand,
} from '../../render/camera/flug';
import { laenge, minus, plus } from '../../sim/vektor';
import type { Absicht, GezeigtePose } from '../../render/camera/flug';
import { cinemaAktiv, noteUserInput, stopCinema } from '../cinemaControl';
import { fahreZu, fahreZuSystem, fahrtAbbrechen } from '../kamerafahrt';
import { himmelSchwenken, HIMMEL_ZOOM_JE_S } from '../himmelsmodus';
import { bodenGilt, bodenSchwenken, bodenZoomen } from '../../render/boden/blick';
import { dargestellterMassstab, himmelsansicht } from '../../store/himmelsansicht';
import { blickzielVon } from '../../render/camera/cinema';
import { eingabeMelden, oberflaecheJetztSichtbar, zeigerAusgeblendet } from '../idle';
import { blendeSchliesst } from '../blende';
import { demoLaeuft, demoWecken } from '../demo/ablauf';
import { handleShortcut } from '../shortcuts/useShortcuts';
import { useInfoKarte } from '../infokarte/zustand';
import { useSteuerKarte } from '../steuerkarte/zustand';
import { useWerkzeug } from '../werkzeug';
import { padAuswerten, PAD } from './gamepad';
import type { PadAbsicht, PadBild, PadRoh, Stick } from './gamepad';
import { tastenAbsicht } from './tastatur';
import type { Tastenstand } from './tastatur';
import type { Zeigerart } from '../../render/treffer';
import {
  kreuzAusblenden, kreuzBewegen, kreuzLage, kreuzMeldet, kreuzMeldeteZuletzt, kreuzMitte, kreuzSichtbar,
  kreuzZeichnen, kreuzZeigen, zeigerVonMaus,
} from './kreuz';
import type { Leinwand } from './kreuz';

/**
 * Tempofaktor des Flugs (Entwurf Flug und Controller §3.4): flüchtig, nicht in
 * Link, Sitzung oder Ansicht. Geschwindigkeit = Faktor mal Höhe je Sekunde.
 */
export const TEMPO_START = 0.5;
export const TEMPO_MIN = 0.02;
export const TEMPO_MAX = 20;

/** Schwenk in der Bodenansicht in Bildhöhen je Sekunde. */
const BODEN_SCHWENK_JE_S = 0.7;

let tempo = TEMPO_START;
const tempoHoerer = new Set<(wert: number) => void>();

export const tempoFaktor = (): number => tempo;

/**
 * Vervielfacht den Tempofaktor in seinen Grenzen und meldet den neuen Wert.
 * NaN und ±Infinity werden verworfen, das Tempo bleibt (Raddeltas sind heute
 * stets endlich, ein künftiger Aufrufer aus dem Controller womöglich nicht).
 */
export function tempoAendern(faktor: number): void {
  if (!Number.isFinite(faktor)) return;
  tempo = begrenze(tempo * faktor, TEMPO_MIN, TEMPO_MAX);
  for (const hoerer of tempoHoerer) hoerer(tempo);
}

export function tempoAbonnieren(hoerer: (wert: number) => void): () => void {
  tempoHoerer.add(hoerer);
  return () => { tempoHoerer.delete(hoerer); };
}

/** Für Tests: Tempofaktor zurück auf den Start. */
export function tempoZuruecksetzen(): void {
  tempo = TEMPO_START;
}

export interface SteuerungUmgebung {
  tasten(): Tastenstand;
  /** Gezeigte Kameralage des letzten Bildes samt jd (render/camera/controller.ts). */
  letztePose(): GezeigtePose | null;
  /** Controller dieses Bildes (Leser aus gamepad.ts); ohne ihn gibt es keinen. */
  pad?(): PadRoh | null;
  /** Größe der Canvas in CSS-Pixeln, für das Fadenkreuz; ohne sie ruht es. */
  leinwand?(): Leinwand;
  /** Zeiger für den Hover der Szene (szene.setZeiger). */
  zeiger?(z: { x: number; y: number; art: Zeigerart } | null): void;
  /** Körper unter dem Fadenkreuz aus dem zuletzt berechneten Bild (szene.trefferBei mit Zeigerart pad). */
  trefferBei?(x: number, y: number): string | null;
}

/** Körper, auf den die geplante Szene des Kinos blickt (Nachtrag §13.2). */
function kinoBlickziel(): string {
  const { cinema } = useStore.getState();
  return blickzielVon(plannedSceneAt(cinema.nummer, SCENES, cinema.seed, cinema.shuffle).scene);
}

/**
 * Startet den Flug an einer gezeigten Lage (Entwurf §3.1): Kino und Fahrt
 * enden, Bezug ist der Körper, dem die Lage in eigenen Radien am nächsten ist.
 * Gerechnet wird mit den Körperlagen des gezeigten Bildes (pose.jd); die
 * Kamera zieht danach mit dem Bezug weiter und springt auch bei laufender Uhr
 * nicht. targetId bleibt (Entscheidung 8) — außer beim Wechsel aus dem Kino:
 * Dann wird der Körper Ziel, auf den die Szene blickt (Nachtrag §13.2), sonst
 * zeigte das Infopanel einen Körper, den die Kamera gar nicht ansteuert. Er
 * wird vor stopCinema gelesen, das die Kamera von vor dem Start zurückholt.
 */
export function flugStarten(pose: GezeigtePose): void {
  const kinoZiel = cinemaAktiv() ? kinoBlickziel() : null;
  if (kinoZiel !== null) stopCinema();
  fahrtAbbrechen();
  const { scale, visible, setCamera } = useStore.getState();
  const staende = koerperStaende(bodies, bodyIndex, pose.jd, scale, visible);
  // Aus dem Himmel liegt die gezeigte Lage im Erdmittelpunkt; der Flug läuft im
  // eingestellten Maßstab, dort steckt sie im Körper. Erst herausschieben.
  const lage = mindesthoehe(pose.positionKm, staende);
  const refId = waehleBezug(lage, staende, null) ?? 'sun';
  const ref = scaledPositionAt(refId, bodyIndex, pose.jd, scale);
  setCamera({
    mode: 'fly',
    ...(kinoZiel === null ? {} : { targetId: kinoZiel }),
    fly: { refId, ...minus(lage, ref), ...blickAus(pose.blick) },
  });
}

/** Drehen mit Shift (Entwurf §4.2): A/D 60°/s, Q/E 45°/s, W/S Faktor 2 je Sekunde. */
export const DREH_AZIMUT_JE_S = Math.PI / 3;
export const DREH_ELEVATION_JE_S = Math.PI / 4;
export const ZOOM_JE_S = 2;
/** Controller (§5.2): Blick mit dem linken Stick im Flug und Drehen mit LB, je bei vollem Ausschlag. */
export const STICK_BLICK_JE_S = Math.PI / 2;
export const STICK_DREH_JE_S = Math.PI / 2;

/** Drehraten um den Körper in rad/s: seitlich (Azimut) sowie auf und ab (Elevation). */
interface Drehraten { azimut: number; elevation: number }
const TASTEN_RATEN: Drehraten = { azimut: DREH_AZIMUT_JE_S, elevation: DREH_ELEVATION_JE_S };
const PAD_RATEN: Drehraten = { azimut: STICK_DREH_JE_S, elevation: STICK_DREH_JE_S };

/**
 * Heftet die Kamera an einen Körper, mit Abstand und Winkeln der gezeigten
 * Lage relativ zum Körper im gezeigten Bild (pose.jd, §4.2, §4.5): Die Kamera
 * bleibt stehen, nur der Blick schwenkt.
 */
export function heftenUm(id: string, pose: GezeigtePose): void {
  const { scale, setCamera } = useStore.getState();
  setCamera({
    mode: 'attached', targetId: id, freezeJd: null,
    ...kugelUm(pose.positionKm, scaledPositionAt(id, bodyIndex, pose.jd, scale)),
  });
}

/**
 * Ein Bild Drehen mit Shift oder LB (§4.2). Aus Flug, Frei und Kino wird der
 * Körper nächst der Bildmitte Ziel; in Geheftet und Folgen bleibt das Ziel,
 * das dort ohnehin in der Mitte steht (ein vorbeiziehender Mond wird so nicht
 * Ziel). Folgen wird Geheftet. Ohne Körper vor der Kamera bleibt der Modus,
 * wie er war — ein begonnenes Kino endet trotzdem (stopCinema lief schon
 * vorher). In einer Himmelsszene wird der Szenenkörper Ziel: Die Szene blickt
 * auf die Mitte seiner Schleife, nicht auf ihn (Handprüfung 30.09.2026).
 */
function drehen(dt: number, absicht: Absicht, raten: Drehraten, u: SteuerungUmgebung): void {
  const davor = useStore.getState();
  const modus = davor.camera.mode;
  if (modus !== 'attached') {
    const pose = u.letztePose();
    if (pose === null) return;
    const neuWaehlen = modus === 'fly' || modus === 'free' || modus === 'cinema';
    // Der Maßstab des gezeigten Bildes gilt vor dem Kino-Ende: In einer
    // Himmelsszene ist es „realistisch“, danach wieder der eingestellte.
    const gezeigt = dargestellterMassstab(davor);
    // Ebenso vor dem Kino-Ende zu lesen: der Körper der Himmelsszene.
    const himmelsZiel = modus === 'cinema' && himmelsansicht(davor)
      ? plannedSceneAt(davor.cinema.nummer, SCENES, davor.cinema.seed, davor.cinema.shuffle).scene.targetId
      : null;
    // Das Kino zuerst beenden: stopCinema stellt die Kamera von vor dem Start
    // her, gewählt wird aber im gezeigten Bild.
    if (cinemaAktiv()) stopCinema();
    fahrtAbbrechen();
    const { visible, camera } = useStore.getState();
    const id = himmelsZiel ?? (neuWaehlen
      ? koerperNaechstDerMitte(pose, koerperStaende(bodies, bodyIndex, pose.jd, gezeigt, visible))
      : camera.targetId);
    if (id === null) return;
    heftenUm(id, pose);
  }
  const { camera, scale, setCamera } = useStore.getState();
  setCamera({
    azimuth: camera.azimuth + absicht.seit * raten.azimut * dt,
    elevation: begrenze(
      camera.elevation + absicht.hoch * raten.elevation * dt, -ELEVATION_GRENZE, ELEVATION_GRENZE,
    ),
    distance: begrenze(
      camera.distance * ZOOM_JE_S ** (-absicht.vor * dt),
      kleinsterAbstand(bodyIndex[camera.targetId], scale),
      MAX_DISTANCE_KM,
    ),
  });
}

/**
 * Ein Bild im Flug: Schritt aus der Absicht, dann Mindesthöhe und Bezugswahl
 * (§3.3, §3.4). Ohne Bewegung und ohne Bezugswechsel bleibt der Store
 * unberührt, sonst trüge jedes Bild Rundungsreste hinein.
 */
function flugNachfuehren(jd: number, dt: number, absicht: Absicht | null): void {
  const { camera, scale, visible, setCamera } = useStore.getState();
  const fly = camera.fly;
  const staende = koerperStaende(bodies, bodyIndex, jd, scale, visible);
  const ref = scaledPositionAt(fly.refId, bodyIndex, jd, scale);
  const start = plus(ref, fly);
  let welt = start;
  if (absicht !== null) {
    welt = flugSchritt(welt, fly, absicht, fluggeschwindigkeit(welt, staende, tempo), dt);
  }
  welt = mindesthoehe(welt, staende);
  const refId = waehleBezug(welt, staende, fly.refId) ?? fly.refId;
  if (welt === start && refId === fly.refId) return;
  const neuRef = refId === fly.refId ? ref : scaledPositionAt(refId, bodyIndex, jd, scale);
  let lage = minus(welt, neuRef);
  const weite = laenge(lage);
  if (weite > MAX_DISTANCE_KM) {
    // Höchstens 10¹³ km um den Bezug wie camera.distance (§3.4); komponentenweise
    // nachgeklemmt, damit Rundung den Prüferbereich nicht überschreitet.
    const k = MAX_DISTANCE_KM / weite;
    lage = {
      x: begrenze(lage.x * k, -MAX_DISTANCE_KM, MAX_DISTANCE_KM),
      y: begrenze(lage.y * k, -MAX_DISTANCE_KM, MAX_DISTANCE_KM),
      z: begrenze(lage.z * k, -MAX_DISTANCE_KM, MAX_DISTANCE_KM),
    };
  }
  setCamera({ fly: { ...fly, refId, ...lage } });
}

/**
 * Drehen und danach — falls der Flug bleibt, weil kein Körper gefunden wurde —
 * Bezugswahl und Mindesthöhe, je Bild auch ohne Eingabe (M1, §3.3).
 */
function drehenUndNachfuehren(
  jd: number, dt: number, absicht: Absicht, raten: Drehraten, u: SteuerungUmgebung,
): void {
  drehen(dt, absicht, raten, u);
  if (useStore.getState().camera.mode === 'fly') flugNachfuehren(jd, dt, null);
}

/**
 * Fliegen (§4.1, §5.2): startet den Flug an der gezeigten Lage, lenkt den
 * Blick mit dem linken Stick und macht den Flugschritt.
 *
 * Im Eintrittsbild (Moduswechsel zu fly) nur flugStarten und sofort zurück,
 * ohne Blickdrehung oder Flugschritt (Nacharbeit I-1): Der Controller
 * (render/camera/controller.ts) vergleicht beim Eintritt die gezeigte Lage
 * mit der Solllage aus dem Store; bewegte fliegen im selben Bild schon,
 * wähnte er eine Wiederherstellung und dämpfte mit 0,45 s statt der
 * schnellen 0,15 s eines echten Flugstarts (Nachtrag §13.4 letzter Absatz).
 * Der erste sichtbare Schritt folgt dadurch ein Bild (rund 16 ms) später.
 */
function fliegen(jd: number, dt: number, absicht: Absicht, blick: Stick | null, u: SteuerungUmgebung): void {
  if (useStore.getState().camera.mode !== 'fly') {
    const pose = u.letztePose();
    if (pose === null) return;
    flugStarten(pose);
    return;
  }
  if (blick !== null && (blick.x !== 0 || blick.y !== 0)) {
    const { camera, setCamera } = useStore.getState();
    // Wie in Spielen: rechts = nach rechts schauen (yaw sinkt), oben = nach
    // oben schauen; die y-Achse der API zählt nach unten.
    const neu = blickDrehen(camera.fly, -blick.x * STICK_BLICK_JE_S * dt, -blick.y * STICK_BLICK_JE_S * dt);
    setCamera({ fly: { ...camera.fly, ...neu } });
  }
  flugNachfuehren(jd, dt, absicht);
}

/** Gedrückte Tasten des letzten Controllerbildes; null vor dem ersten Auftauchen. */
let padVorher: boolean[] | null = null;
let lbVorher = false;
/** LB wurde losgelassen, während Stick oder Trigger lenkten (Nachtrag §13.3). */
let padGesperrt = false;
/** Eine Eingabe hat die Demo beendet oder fiel in eine Blende; der Controller wirkt erst wieder, wenn er einmal ganz ruht. */
let padBisRuhe = false;

/** Vergisst den Controller: beim Trennen und für Tests. Das nächste Auftauchen gilt wieder als erstes. */
export function padZuruecksetzen(): void {
  padVorher = null;
  lbVorher = false;
  padGesperrt = false;
}

/** Für Tests: auch die Sperre nach dem Aufwachen aus der Demo vergessen. */
export function padSperreLoesen(): void {
  padBisRuhe = false;
}

const lenkt = (a: PadAbsicht): boolean => a.links.x !== 0 || a.links.y !== 0 || a.vor !== 0;
const bewegt = (a: PadAbsicht): boolean => lenkt(a) || a.rechts.x !== 0 || a.rechts.y !== 0;

/** Controller eines Bildes: ausgewertetes Bild und ob er in diesem Bild verschwand. */
interface PadTakt { bild: PadBild | null; getrennt: boolean }

/**
 * Liest den Controller und führt padVorher. Ohne Controller und beim ersten
 * Auftauchen ist das Bild null; `getrennt` meldet, dass er in diesem Bild
 * verschwand.
 */
function padLesen(u: SteuerungUmgebung): PadTakt {
  const roh = u.pad?.() ?? null;
  if (roh === null) {
    const getrennt = padVorher !== null;
    padZuruecksetzen();
    return { bild: null, getrennt };
  }
  const erstes = padVorher === null;
  const { bild, gedrueckt } = padAuswerten(roh, padVorher);
  padVorher = gedrueckt;
  return { bild: erstes ? null : bild, getrennt: false };
}

/**
 * Liest den Controller (padLesen), führt die LB-Sperre und meldet Eingaben
 * (§5.5), weil der Controller keine Fensterereignisse auslöst: jede an den
 * Ruhewächter; jede außer Menü/Start und RB hält ein Kino an, wie C und N;
 * jede außer A, B, rechtem Stick und R3 bricht eine Kamerafahrt ab — A und B
 * starten selbst eine, und das Fadenkreuz darf wie die Maus während der Fahrt
 * weiterwandern (Abnahme Flug Etappe 2, §7 Frage 3, Jens 19.09.2026).
 */
function padTakt(u: SteuerungUmgebung): PadTakt {
  const takt = padLesen(u);
  const { bild } = takt;
  if (bild === null) return takt;
  const a = bild.absicht;
  if (lbVorher && !a.lb && lenkt(a)) padGesperrt = true;
  if (!lenkt(a)) padGesperrt = false;
  lbVorher = a.lb;
  if (bild.eingabe) {
    eingabeMelden();
    if (bewegt(a) || bild.flanken.some((t) => t !== PAD.MENUE && t !== PAD.RB)) noteUserInput();
    if (lenkt(a) || bild.flanken.some((t) => t !== PAD.A && t !== PAD.B && t !== PAD.R3)) fahrtAbbrechen();
  }
  return takt;
}

/**
 * Schwenk und Zoom im Himmel und vom Boden: gehaltene Tasten, sonst linker
 * Stick und Trigger, mit und ohne Shift/LB; null ohne beides.
 */
function blickAbsicht(u: SteuerungUmgebung, bild: PadBild | null): Absicht | null {
  const { gehalten } = u.tasten();
  if (gehalten.size > 0) return tastenAbsicht(gehalten);
  const a = bild?.absicht;
  if (a === undefined || !lenkt(a) || padGesperrt) return null;
  // Stick oben = Blick hoch (die y-Achse der API zählt nach unten), RT heran.
  return { vor: -a.links.y, seit: a.links.x, hoch: a.vor };
}

/** Bewegung eines Bildes, die Tastatur vor dem Controller. */
function bewegen(jd: number, dt: number, u: SteuerungUmgebung, bild: PadBild | null): void {
  if (bodenGilt()) {
    // Sonnenfinsternis vom Boden: wie im Himmel schwenken und zoomen, kein Flug.
    const absicht = blickAbsicht(u, bild);
    if (absicht === null) return;
    if (absicht.seit !== 0 || absicht.vor !== 0) {
      bodenSchwenken(absicht.seit * BODEN_SCHWENK_JE_S * dt, absicht.vor * BODEN_SCHWENK_JE_S * dt);
    }
    if (absicht.hoch !== 0) bodenZoomen(HIMMEL_ZOOM_JE_S ** (-absicht.hoch * dt));
    return;
  }
  if (useStore.getState().camera.mode === 'geozentrisch') {
    // Himmelsansicht (Entwurf geozentrische Sicht §10 Punkt 5): kein Flug.
    const absicht = blickAbsicht(u, bild);
    if (absicht !== null) himmelSchwenken(dt, absicht);
    return;
  }
  const stand = u.tasten();
  if (stand.gehalten.size > 0) {
    const absicht = tastenAbsicht(stand.gehalten);
    if (stand.shift) drehenUndNachfuehren(jd, dt, absicht, TASTEN_RATEN, u);
    else fliegen(jd, dt, absicht, null, u);
    return;
  }
  const a = bild?.absicht;
  if (a !== undefined && lenkt(a) && !padGesperrt) {
    // LB wirkt wie Shift (§5.2): Stick rechts = Kamera nach rechts, oben = nach
    // oben (die y-Achse der API zählt nach unten), RT heran, LT weiter weg.
    if (a.lb) drehenUndNachfuehren(jd, dt, { vor: a.vor, seit: a.links.x, hoch: -a.links.y }, PAD_RATEN, u);
    else fliegen(jd, dt, { vor: a.vor, seit: 0, hoch: 0 }, a.links, u);
    return;
  }
  if (useStore.getState().camera.mode === 'fly') flugNachfuehren(jd, dt, null);
}

/** Fadenkreuz bei vollem Ausschlag: eine Canvas-Höhe je Sekunde (Entwurf §5.2). */
export const KREUZ_HOEHEN_JE_S = 1;

/** Nimmt den Hover zurück, falls ihn zuletzt das Fadenkreuz gemeldet hat. */
function hoverLoesen(u: SteuerungUmgebung): void {
  if (!kreuzMeldeteZuletzt()) return;
  u.zeiger?.(null);
  zeigerVonMaus();
}

/**
 * Fadenkreuz eines Bildes (§5.4): Jede Controller-Eingabe zeigt es, der rechte
 * Stick bewegt es, R3 holt es zur Mitte, Trennen blendet es aus und löscht den
 * Hover. Solange es sichtbar ist, geht seine Lage als Zeiger der Art pad an
 * die Szene. Eine Mausbewegung blendet es aus (Fadenkreuz.tsx); den Hover der
 * Maus löscht es dabei nicht — das übernimmt hier der Merker `kreuzMeldet`
 * (M-1), sobald das Kreuz unsichtbar wird, aber noch als dessen Quelle gilt.
 *
 * Nach 3 s Ruhe zeigt nur eine erneute Controller-Eingabe das Kreuz wieder,
 * keine Tastatur- oder Mausrad-Eingabe (M-2, §5.4): `zeigerAusgeblendet`
 * blendet es am Anfang jedes Bildes aus, solange Ruhe herrscht; eine
 * Controller-Eingabe im selben Bild hat den Ruhewächter in padTakt schon
 * geweckt und zeigt es weiter unten über `bild.eingabe` wieder.
 */
function kreuzTakt(dt: number, u: SteuerungUmgebung, pad: PadTakt): void {
  // Vom Boden aus gibt es nichts anzuwählen.
  if (bodenGilt()) { kreuzWeg(u); return; }
  const leinwand = u.leinwand?.();
  if (leinwand === undefined) return;
  if (zeigerAusgeblendet()) kreuzAusblenden();
  const { bild } = pad;
  if (bild !== null) {
    if (bild.eingabe) kreuzZeigen();
    const r = bild.absicht.rechts;
    const weg = leinwand.hoehe * KREUZ_HOEHEN_JE_S * dt;
    if (r.x !== 0 || r.y !== 0) kreuzBewegen(r.x * weg, r.y * weg, leinwand);
    if (bild.flanken.includes(PAD.R3)) kreuzMitte();
  }
  if (pad.getrennt) kreuzAusblenden();
  if (kreuzSichtbar()) {
    u.zeiger?.({ ...kreuzLage(leinwand), art: 'pad' });
    kreuzMeldet();
  } else {
    hoverLoesen(u);
  }
  kreuzZeichnen(leinwand);
}

/**
 * Tasten, die wie ihr Tastenkürzel wirken (Entwurf §5.3): Tastatur und
 * Controller verhalten sich dadurch gleich, auch im Kino.
 */
const KUERZEL_TASTEN: Readonly<Partial<Record<number, string>>> = {
  [PAD.LINKS]: 'ArrowLeft',
  [PAD.RECHTS]: 'ArrowRight',
  [PAD.HOCH]: ' ',
  [PAD.RUNTER]: 'r',
  [PAD.MENUE]: 'c',
  [PAD.RB]: 'n',
  [PAD.VIEW]: 'h',
  [PAD.Y]: 'i',
};

/**
 * Tasten eines Bildes, nach Bewegung und Fadenkreuz (§5.3): A fährt zum
 * Körper unter dem Kreuz (ohne Treffer nichts), B in die Draufsicht auf das
 * System, die übrigen belegten Tasten rufen ihr Tastenkürzel. R3 wirkt im
 * Fadenkreuz-Takt; X, L3 und die Xbox-Taste bleiben frei. War beim Druck ein
 * Werkzeug zu sehen (`sichtbar`), schließt B zuerst dieses.
 */
function padTasten(bild: PadBild, u: SteuerungUmgebung, sichtbar: boolean): void {
  for (const t of bild.flanken) {
    if (t === PAD.A) {
      const leinwand = u.leinwand?.();
      if (leinwand === undefined) continue;
      const { x, y } = kreuzLage(leinwand);
      const id = u.trefferBei?.(x, y) ?? null;
      if (id !== null) fahreZu(id);
    } else if (t === PAD.B) {
      if (sichtbar && useWerkzeug.getState().offen !== null) useWerkzeug.getState().schliessen();
      else fahreZuSystem();
    } else {
      const taste = KUERZEL_TASTEN[t];
      if (taste !== undefined) handleShortcut(taste);
    }
  }
}

/**
 * Bei offener Info- oder Steuerungskarte ausgewertetes Controller-Bild
 * (Kartensperre, wie `handleShortcut` in useShortcuts.ts): Nur der
 * Vorzustand (padLesen) wird fortgeschrieben, sonst entstünde beim
 * Schließen ein Nachläufer — ein im Folgebild noch gehaltenes B läse sich
 * sonst wieder als frische Flanke und löste `fahreZuSystem` aus. Pad-B
 * schließt dabei die offene Karte (übliche Zurück-Taste am Controller,
 * sonst bliebe ein Controller-Nutzer darin gefangen); jede andere Taste
 * bleibt wirkungslos.
 */
function padTaktKarteGesperrt(u: SteuerungUmgebung): void {
  const { bild } = padLesen(u);
  if (bild === null || !bild.flanken.includes(PAD.B)) return;
  if (useInfoKarte.getState().offen) useInfoKarte.getState().schliessen();
  else if (useSteuerKarte.getState().offen) useSteuerKarte.getState().schliessen();
}

/** Blendet das Fadenkreuz und seinen Hover aus. */
function kreuzWeg(u: SteuerungUmgebung): void {
  kreuzAusblenden();
  hoverLoesen(u);
  const leinwand = u.leinwand?.();
  if (leinwand !== undefined) kreuzZeichnen(leinwand);
}

/**
 * In der Demo weckt die erste Eingabe am Controller nur, und solange eine
 * Blende das Bild abdunkelt, bewirkt keine etwas (wie ui/demo/ausloeser.ts).
 * Taucht er erst jetzt auf, geschah das durch einen Druck; der zählt schon.
 * Liefert, ob das Bild damit erledigt ist.
 */
function sperrTakt(u: SteuerungUmgebung): boolean {
  const demo = demoLaeuft();
  if (!demo && !blendeSchliesst()) return false;
  const roh = u.pad?.() ?? null;
  const { bild, gedrueckt } = roh === null ? { bild: null, gedrueckt: null } : padAuswerten(roh, padVorher ?? []);
  padVorher = gedrueckt;
  if (bild?.eingabe === true) {
    padBisRuhe = true;
    if (demo) {
      eingabeMelden();
      demoWecken();
    }
  }
  if (demo) kreuzWeg(u);
  return true;
}

/**
 * Je Bild vor dem Kino-Takt (Entwurf §6.2). Gehaltene Flugtasten ohne Shift
 * sowie linker Stick oder Trigger ohne LB starten den Flug an der gezeigten
 * Lage und fliegen; im Flug laufen Mindesthöhe und Bezugswahl auch ohne
 * Eingabe. Mit Shift oder LB dreht die Kamera um den Körper nächst der
 * Bildmitte (§4.2, §5.2). Danach bewegt der rechte Stick das Fadenkreuz.
 * Zuletzt wirken die Tasten des Controllers.
 *
 * Kartensperre: Solange die Info- oder Steuerungskarte offen ist (wie in
 * `handleShortcut`), bewegt und dreht sich nichts, es wird nicht gezoomt,
 * Pad-Aktionen (A, B, Kürzeltasten) bleiben aus und ein sichtbares
 * Fadenkreuz verschwindet — sonst erschiene es über der Karte. Einzige
 * Ausnahme ist Pad-B, das die offene Karte schließt (padTaktKarteGesperrt).
 */
export function steuerungTakt(jd: number, dt: number, umgebung: SteuerungUmgebung): void {
  let u = umgebung;
  if (padBisRuhe) {
    const roh = u.pad?.() ?? null;
    // Gegen einen leeren Vorzustand zählt jede noch gehaltene Taste als Eingabe.
    if (roh === null || !padAuswerten(roh, []).bild.eingabe) padBisRuhe = false;
    else u = { ...umgebung, pad: () => null };
  }
  if (sperrTakt(u)) return;
  if (useInfoKarte.getState().offen || useSteuerKarte.getState().offen) {
    padTaktKarteGesperrt(u);
    // Meldete zuletzt das Kreuz den Zeiger, bliebe dessen Körper sonst
    // hinter der Karte hervorgehoben.
    kreuzWeg(u);
    return;
  }
  // Vor padTakt gefragt: Die Eingabe selbst weckt die Oberfläche aus der Ruhe.
  const sichtbar = oberflaecheJetztSichtbar();
  const pad = padTakt(u);
  bewegen(jd, dt, u, pad.bild);
  kreuzTakt(dt, u, pad);
  if (pad.bild !== null) padTasten(pad.bild, u, sichtbar);
}
