import { create } from 'zustand';
import { useStore } from '../../store';
import type { AppState } from '../../store/types';
import { ablageHolen } from '../../store/persist';
import { bodyIndex } from '../../data';
import { DEMO_STATIONEN } from '../../data/demo';
import { scaledPositionAt } from '../../sim/scale';
import {
  abflug, flugLage, haltAusKamera, haltAusPose, rueckflug, rueckflugDatum, stationsLage,
} from '../../render/camera/demofahrt';
import type { DemoLage, Halt } from '../../render/camera/demofahrt';
import { flugWiederherstellungMelden, letztePose } from '../../render/camera/controller';
import { blickVektor, kugelUm, plus } from '../../render/camera/flug';
import type { GezeigtePose } from '../../render/camera/flug';
import { bildmitteSperren } from '../bildmitte';
import { stopCinema } from '../cinemaControl';
import { beendeEreignis } from '../ereignisse/ablauf';
import { fahrtAbbrechen } from '../kamerafahrt';
import { gesehen, useInfoKarte } from '../infokarte/zustand';
import { useSteuerKarte } from '../steuerkarte/zustand';
import {
  HINWEIS_START_MS, HINWEIS_STEUERN_MS, HINWEIS_STEUERN_NACH_MS, hinweisAus, hinweisSpaeter, hinweisZeigen,
} from './hinweis';

/**
 * Ablauf der Demo: die endlose Kamerafahrt nach dem Start und bei Ruhe
 * (Bahnrechnung in render/camera/demofahrt.ts). Die Bildschleife ruft
 * demoTakt je Bild, die Eingaben kommen aus ./ausloeser und dem Controller.
 * Während der Demo steht im Store die Lage der Fahrt; der Zustand davor liegt
 * hier und kehrt beim Aufwachen zurück.
 */

/** Größter Zeitschritt je Bild: Nach verborgenem Tab läuft die Fahrt weiter, statt zu springen. */
const MAX_SCHRITT_SEK = 0.1;
/** Längste Wartezeit auf die Erde hinter dem Vorhang; dieselbe Zahl steht als Verzögerung an `.vorhang` in index.css. */
export const VORHANG_MAX_MS = 6000;
/** Danach hat die Animation in index.css den Vorhang schon selbst geöffnet. */
const VORHANG_VERPASST_MS = VORHANG_MAX_MS + 300;
/** So lange blenden die Bahnlinien höchstens zwischen ganz und gar nicht; langsamer, wenn die Fahrt es vorgibt. */
const BAHNEN_BLENDE_SEK = 1.5;
/** Dauer, in der das Datum zurückgleitet, wenn die Kamera stehen bleibt. */
const DATUM_SEK = 3.5;

interface DemoZustand {
  /** Die Fahrt läuft, die Oberfläche ist ausgeblendet. */
  laeuft: boolean;
  /** Die Kamera fliegt nach dem Aufwachen zurück, die Oberfläche steht schon. */
  rueckflug: boolean;
  /** Dunkle Fläche beim Start: geschlossen, im Aufblenden oder weg. */
  vorhang: 'zu' | 'auf' | null;
}

/** Flüchtig wie ui/werkzeug.ts: weder in Sitzung und Link noch in Ansichten. */
export const useDemo = create<DemoZustand>(() => ({ laeuft: false, rueckflug: false, vorhang: null }));

/** Läuft die Fahrt oder der Rückflug? Dann führt die Demo die Kamera. */
export const demoFuehrt = (): boolean => {
  const { laeuft, rueckflug: zurueck } = useDemo.getState();
  return laeuft || zurueck;
};

/** Alles, was die Demo im Store verändert. */
interface Vorher {
  camera: AppState['camera'];
  time: AppState['time'];
  display: AppState['display'];
  visible: AppState['visible'];
  thema: string | null;
}
let vorher: Vorher | null = null;
/** Führt das Aufwachen zur vorherigen Ansicht zurück? Sonst bleibt der Nutzer am gezeigten Körper. */
let zurueck = false;
/** Ausdrücklich gestartet („Demo ansehen“), nicht beim Laden oder bei Ruhe. */
let handstart = false;
/**
 * Ist die Oberfläche schon aus dem Bild? Bis dahin bleibt das Kameraziel, wie
 * es war: Sonst wechselte der Infotext im Ausblenden und verlöre seine Stelle.
 */
let oberflaecheWeg = false;
/** Danach gilt sie auch ohne Meldung als ausgeblendet. */
const OBERFLAECHE_WEG_MS = 2000;

/** Stand der Fahrt: am Halt `von` seit `sek`, im Flug (`nach`) seit `sek`. */
let von: Halt = { art: 'station', station: DEMO_STATIONEN[0]!, sek: 0 };
let nach: Halt | null = null;
let sek = 0;
let index = 0;
let jdStart = 0;
let startMs = 0;
let bahnen = 1;
let bahnenSoll = 1;
/** Rest des Datums, der nach dem Aufwachen ohne Rückflug noch abgebaut wird. */
let datum: { rest: number; sek: number; jd: number } | null = null;

let erdeBereit: () => boolean = () => true;
/** Meldet, wie die Demo erfährt, dass die Erde samt kleinster Zusatzkarte geladen ist (app/main.tsx). */
export function demoVerbinden(bereit: () => boolean): void {
  erdeBereit = bereit;
}

/** Meldet, dass die Oberfläche ausgeblendet ist (ui/demo/useDemoBlende.ts). */
export function oberflaecheWegMelden(): void {
  oberflaecheWeg = true;
}

export const demoVonHand = (): boolean => handstart;

/** Millisekunden seit dem Start der Demo. */
export const demoSeitMs = (): number => performance.now() - startMs;

/**
 * Darf die Sitzung geschrieben werden? Nicht in der Demo eines Starts ohne
 * Sitzung: Sonst läge danach eine, und der nächste Besuch kehrte zum
 * Standardzustand zurück, statt am gezeigten Körper zu bleiben.
 */
export const demoErlaubtSichern = (): boolean => zurueck || !useDemo.getState().laeuft;

/** Deckkraft der Bahnlinien für SceneHandle.setBahnstaerke, ab dem nächsten Bild. */
export const demoBahnen = (): number => bahnen;

const station = (i: number): Halt => ({ art: 'station', station: DEMO_STATIONEN[i % DEMO_STATIONEN.length]!, sek: 0 });
const koerper = (h: Halt): string => (h.art === 'fest' ? h.refId : h.station.id);
const dauerVon = (h: Halt): number => (h.art === 'fest' ? 0 : h.station.dauerSek);
const seitenverhaeltnis = (): number =>
  (typeof window === 'undefined' || !(window.innerHeight > 0) ? 16 / 9 : window.innerWidth / window.innerHeight);
const weich = (t: number): number => t * t * t * (t * (t * 6 - 15) + 10);

/** Gezeigte Lage; vor dem ersten Bild die Lage aus dem Store. */
function gezeigt(): GezeigtePose {
  const pose = letztePose();
  if (pose !== null) return pose;
  const { camera: { fly }, scale, time: { jd } } = useStore.getState();
  return { positionKm: plus(scaledPositionAt(fly.refId, bodyIndex, jd, scale), fly), blick: blickVektor(fly), jd };
}

/** Schreibt die Lage der Fahrt in den Store, alles in einem Zug. */
function zeige(lage: DemoLage, zielId: string): void {
  bahnenSoll = lage.bahnen;
  if (demoSeitMs() > OBERFLAECHE_WEG_MS) oberflaecheWeg = true;
  const ziel = oberflaecheWeg || vorher === null ? zielId : vorher.camera.targetId;
  useStore.setState((s) => ({
    camera: { ...s.camera, mode: 'fly', targetId: ziel, fly: lage.fly },
    time: { ...s.time, rateDaysPerSec: lage.tageProSek, paused: false },
  }));
}

/**
 * Startet die Demo. `merken`: Nach dem Aufwachen fliegt die Kamera zur jetzigen
 * Ansicht zurück; sonst übernimmt der Nutzer am gezeigten Körper. Beim Laden
 * der Seite, vor dem ersten Bild, beginnt sie hinter dem Vorhang an der Erde,
 * später an der gezeigten Lage. `vonHand`: ausdrücklich verlangt. `abJd`:
 * Datum, ab dem die Fahrt läuft, sonst das eingestellte.
 */
export function demoStarten(
  { merken, vonHand = false, abJd }: { merken: boolean; vonHand?: boolean; abJd?: number },
): void {
  if (useDemo.getState().laeuft) return;
  demoSofort();
  // Gleitet das Datum noch, gilt schon sein Ende.
  if (datum !== null) useStore.setState({ time: zuSichern(useStore.getState()).time });
  datum = null;
  hinweisAus();
  fahrtAbbrechen();
  // Auch ohne laufenden Film: Ein nur angehaltener liefe sonst nach seiner Ruhefrist in der Demo an.
  stopCinema();
  beendeEreignis();
  if (useInfoKarte.getState().offen) useInfoKarte.getState().schliessen();
  if (useSteuerKarte.getState().offen) useSteuerKarte.getState().schliessen();

  const davor = useStore.getState();
  vorher = {
    camera: structuredClone(davor.camera), time: { ...davor.time }, display: { ...davor.display },
    visible: { ...davor.visible }, thema: davor.ui.info.thema,
  };
  if (abJd !== undefined) useStore.setState({ time: { ...davor.time, jd: abJd } });
  const s = useStore.getState();
  zurueck = merken;
  handstart = vonHand;
  jdStart = s.time.jd;
  nach = null;
  sek = 0;
  index = 0;
  bildmitteSperren(true);

  const pose = letztePose();
  const himmel = s.camera.mode === 'geozentrisch';
  const beimLaden = pose === null;
  oberflaecheWeg = beimLaden;
  startMs = performance.now();
  useStore.setState({ display: { ...s.display, labels: false, markers: false }, visible: {} });
  if (beimLaden || himmel) {
    von = station(0);
    bahnen = 0;
    zeige(stationsLage(von, 0, s.time.jd, s.scale, seitenverhaeltnis()), koerper(von));
  } else {
    von = haltAusPose(pose, s.camera.targetId, s.scale);
    index = DEMO_STATIONEN.findIndex((d) => d.id !== s.camera.targetId);
    nach = station(index);
    von = abflug(von, nach, s.time.jd, s.scale, seitenverhaeltnis());
    zeige(flugLage(von, nach, 0, s.time.jd, s.scale, seitenverhaeltnis()), koerper(nach));
  }
  // Aus dem Himmel spränge die Kamera vom Erdmittelpunkt an den Beginn der Fahrt; das deckt das Aufblenden.
  useDemo.setState({ laeuft: true, rueckflug: false, vorhang: beimLaden ? 'zu' : himmel ? 'auf' : null });
  if (!beimLaden) hinweisZeigen('demo', HINWEIS_START_MS);
}

/** Wartet hinter dem Vorhang auf die Erde; danach beginnt die Fahrt. */
function wartetNoch(): boolean {
  if (useDemo.getState().vorhang !== 'zu') return false;
  const ms = performance.now() - startMs;
  if (ms < VORHANG_MAX_MS && !erdeBereit()) return true;
  useDemo.setState({ vorhang: ms > VORHANG_VERPASST_MS ? null : 'auf' });
  hinweisZeigen('demo', HINWEIS_START_MS);
  return false;
}

function fahrtTakt(dt: number): void {
  const { time: { jd }, scale } = useStore.getState();
  const bild = seitenverhaeltnis();
  if (!wartetNoch()) sek += dt;
  if (nach !== null && sek >= von.abflug!.dauerSek) {
    sek -= von.abflug!.dauerSek;
    von = nach;
    nach = null;
  }
  if (nach === null && sek >= dauerVon(von)) {
    index = (index + 1) % DEMO_STATIONEN.length;
    nach = station(index);
    von = abflug(von.art === 'station' ? { ...von, sek } : von, nach, jd, scale, bild);
    sek = 0;
  }
  if (nach === null) zeige(stationsLage(von, sek, jd, scale, bild), koerper(von));
  // Schon im Flug ist die nächste Station das Ziel: Ihre Karten laden zuerst.
  else zeige(flugLage(von, nach, sek / von.abflug!.dauerSek, jd, scale, bild), koerper(nach));
}

function rueckflugTakt(dt: number): void {
  const ziel = nach;
  const v = vorher;
  if (ziel === null || v === null) return;
  sek += dt;
  const x = sek / von.abflug!.dauerSek;
  if (x >= 1) { demoSofort(); return; }
  const jd = rueckflugDatum(jdStart, v.time.jd, x);
  const lage = flugLage(von, ziel, x, jd, useStore.getState().scale, seitenverhaeltnis(), v.time.jd);
  useStore.setState((s) => ({
    camera: { ...s.camera, mode: 'fly', targetId: v.camera.targetId, fly: lage.fly },
    time: { ...v.time, jd },
  }));
}

/** Lässt nach dem Aufwachen ohne Rückflug das Datum zurückgleiten, bis jemand selbst ein Datum setzt. */
function datumTakt(dt: number): void {
  if (datum === null) return;
  const { time } = useStore.getState();
  const lauf = time.paused ? 0 : time.rateDaysPerSec * dt;
  if (Math.abs(time.jd - datum.jd - lauf) > 1e-6 + 0.01 * Math.abs(lauf)) { datum = null; return; }
  const alt = datum.rest * (1 - weich(datum.sek / DATUM_SEK));
  datum.sek = Math.min(datum.sek + dt, DATUM_SEK);
  const neu = datum.rest * (1 - weich(datum.sek / DATUM_SEK));
  // Unmittelbar statt über setTime: Das löschte den Haltepunkt eines inzwischen gestarteten Ereignisses.
  useStore.setState({ time: { ...time, jd: time.jd - alt + neu } });
  datum.jd = time.jd - alt + neu;
  if (datum.sek >= DATUM_SEK) datum = null;
}

/** Ein Bild der Demo; außerhalb blenden nur Bahnlinien und Datum zu Ende. */
export function demoTakt(dt: number): void {
  const schritt = Number.isFinite(dt) ? Math.min(Math.max(dt, 0), MAX_SCHRITT_SEK) : 0;
  const { laeuft, rueckflug: imRueckflug } = useDemo.getState();
  if (laeuft) fahrtTakt(schritt);
  else {
    bahnenSoll = 1;
    if (imRueckflug) rueckflugTakt(schritt);
    else datumTakt(schritt);
  }
  const weg = bahnenSoll - bahnen;
  bahnen += Math.sign(weg) * Math.min(Math.abs(weg), schritt / BAHNEN_BLENDE_SEK);
}

/** Setzt den gemerkten Zustand vollständig zurück. */
function herstellen(v: Vorher): void {
  if (v.camera.mode === 'fly') flugWiederherstellungMelden();
  useStore.setState((s) => ({
    camera: v.camera, time: v.time, display: v.display, visible: v.visible,
    ui: { ...s.ui, info: { ...s.ui.info, thema: v.thema } },
  }));
}

/** Umlaufansicht um `id` an der Lage `p` relativ zum Körper. */
const umlauf = (v: Vorher, id: string, kugel: ReturnType<typeof kugelUm>): AppState['camera'] =>
  ({ ...v.camera, mode: 'attached', targetId: id, freezeJd: null, ...kugel });

/** Beendet die Demo: Oberfläche und Einstellungen kehren sofort zurück, die Kamera fliegt heim. */
export function demoWecken(): void {
  if (!useDemo.getState().laeuft || vorher === null) return;
  const s = useStore.getState();
  const { scale } = s;
  const bild = seitenverhaeltnis();
  const pose = gezeigt();
  const { refId } = s.camera.fly;

  if (!zurueck) {
    const v = vorher;
    // Mitten im Flug gilt der Körper, bei dem die Kamera gerade ist; sein Bogen gibt die Ansicht vor.
    const halt = nach === null ? null : koerper(von) === refId ? von : nach;
    // Das ruhige Tempo der Station bleibt: Mit einem Tag je Sekunde drehte sich der Körper unter der Kamera weg.
    const bleibt = halt ?? von;
    if (bleibt.art === 'station') v.time = { ...v.time, rateDaysPerSec: bleibt.station.tageProSek };
    if (halt === null) {
      v.camera = umlauf(v, refId, kugelUm(pose.positionKm, scaledPositionAt(refId, bodyIndex, pose.jd, scale)));
    } else {
      const { fly } = stationsLage(halt, 0, v.time.jd, scale, bild);
      v.camera = umlauf(v, refId, kugelUm(fly, { x: 0, y: 0, z: 0 }));
    }
    // Das Thema Sonnensystem passt nur zur Schau auf das ganze System.
    if (refId !== 'sun') v.thema = null;
    if (halt === null) {
      const jd = s.time.jd;
      datum = { rest: jd - v.time.jd, sek: 0, jd };
      herstellen({ ...v, time: { ...v.time, jd } });
      beendet(false);
      return;
    }
  }

  const v = vorher;
  const ziel = haltAusKamera(v.camera);
  if (ziel === null) {
    nach = null;
    herstellen(v);
    beendet(false);
    return;
  }
  jdStart = s.time.jd;
  von = rueckflug(haltAusPose(pose, refId, scale), ziel, v.time.jd, scale, bild);
  nach = ziel;
  sek = 0;
  herstellen({ ...v, camera: { ...v.camera, mode: 'fly', fly: s.camera.fly }, time: { ...v.time, jd: s.time.jd } });
  beendet(true);
}

/** Gemeinsames Ende der Fahrt. */
function beendet(rueckflugLaeuft: boolean): void {
  if (!rueckflugLaeuft) vorher = null;
  bildmitteSperren(false);
  // Ein noch geschlossener Vorhang blendet auf; darunter lädt die Szene womöglich noch.
  useDemo.setState((s) => ({ laeuft: false, rueckflug: rueckflugLaeuft, vorhang: s.vorhang === 'zu' ? 'auf' : s.vorhang }));
  hinweisAus();
  if (!gesehen(ablageHolen())) {
    hinweisSpaeter('steuern', HINWEIS_STEUERN_NACH_MS, HINWEIS_STEUERN_MS);
  }
}

/** Beendet den Rückflug sofort: Es gilt genau der gemerkte Zustand. */
export function demoSofort(): void {
  if (!useDemo.getState().rueckflug || vorher === null) return;
  const v = vorher;
  vorher = null;
  nach = null;
  herstellen(v);
  useDemo.setState({ rueckflug: false });
}

/** Der Zustand, den die Sitzung sichern soll: während Demo und Rückflug der davor. */
export function zuSichern(state: AppState): AppState {
  if (vorher !== null) {
    return {
      ...state, camera: vorher.camera, time: vorher.time, display: vorher.display, visible: vorher.visible,
      ui: { ...state.ui, info: { ...state.ui.info, thema: vorher.thema } },
    };
  }
  if (datum === null) return state;
  const rest = datum.rest * (1 - weich(datum.sek / DATUM_SEK));
  return { ...state, time: { ...state.time, jd: state.time.jd - rest } };
}

/** Der Vorhang ist ganz aufgeblendet. */
export function vorhangWeg(): void {
  useDemo.setState({ vorhang: null });
}

/** Bedingungen für die Demo nach dem Laden der Seite. */
export function sollDemoStarten(p: {
  /** Einstellung ui.demoBeiRuhe. */
  an: boolean;
  mitLink: boolean;
  eingebettet: boolean;
  versteckt: boolean;
  wenigerBewegung: boolean;
  /** Kino oder Ereignisansicht. */
  vorstellung: boolean;
}): boolean {
  return p.an && !p.mitLink && !p.eingebettet && !p.versteckt && !p.wenigerBewegung && !p.vorstellung;
}

/** Für Tests: alles vergessen, ohne den Store anzufassen. */
export function demoZuruecksetzen(): void {
  vorher = null;
  nach = null;
  datum = null;
  bahnen = 1;
  bahnenSoll = 1;
  erdeBereit = () => true;
  hinweisAus();
  bildmitteSperren(false);
  useDemo.setState({ laeuft: false, rueckflug: false, vorhang: null });
}
