import { create } from 'zustand';
import { useStore } from '../../store';
import type { AppState } from '../../store/types';
import { ablageHolen } from '../../store/persist';
import { DEMO_STATIONEN } from '../../data/demo';
import { abflug, flugLage, haltAusPose, stationsLage } from '../../render/camera/demofahrt';
import type { DemoLage, Halt } from '../../render/camera/demofahrt';
import { kameraSchnittMelden, letztePose } from '../../render/camera/controller';
import { kugelUm } from '../../render/camera/flug';
import { bildmitteSperren } from '../bildmitte';
import { blenden, blendeSchliesst } from '../blende';
import { stopCinema } from '../cinemaControl';
import { beendeEreignis } from '../ereignisse/ablauf';
import { fahrtAbbrechen } from '../kamerafahrt';
import { gesehen, useInfoKarte } from '../infokarte/zustand';
import { useGrafik } from '../ohneGrafik';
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
/** Längste Wartezeit auf den Körper hinter dem Vorhang; dieselbe Zahl steht als Verzögerung an `.vorhang` in index.css. */
export const VORHANG_MAX_MS = 6000;
/** Danach hat die Animation in index.css den Vorhang schon selbst geöffnet. */
const VORHANG_VERPASST_MS = VORHANG_MAX_MS + 300;
/** So lange blenden die Bahnlinien höchstens zwischen ganz und gar nicht; langsamer, wenn die Fahrt es vorgibt. */
const BAHNEN_BLENDE_SEK = 1.5;

interface DemoZustand {
  /** Die Fahrt läuft, die Oberfläche ist ausgeblendet. */
  laeuft: boolean;
  /** Dunkle Fläche beim Start: geschlossen, im Aufblenden oder weg. */
  vorhang: 'zu' | 'auf' | null;
}

/** Flüchtig wie ui/werkzeug.ts: weder in Sitzung und Link noch in Ansichten. */
export const useDemo = create<DemoZustand>(() => ({ laeuft: false, vorhang: null }));

/** Läuft die Fahrt? Dann führt die Demo die Kamera, auch noch im Abblenden nach dem Aufwachen. */
export const demoLaeuft = (): boolean => useDemo.getState().laeuft;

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
let startMs = 0;
let bahnen = 1;
let bahnenSoll = 1;

let bereit: (id: string) => boolean = () => true;
/** Meldet, wie der Vorhang erfährt, dass ein Körper mit seinen kleinsten Karten geladen ist (app/main.tsx). */
export function demoVerbinden(koerperBereit: (id: string) => boolean): void {
  bereit = koerperBereit;
}

/** Start ohne Demo (Link, Sitzung): Auch dann bleibt es dunkel, bis der gezeigte Körper geladen ist. */
export function vorhangSchliessen(): void {
  startMs = performance.now();
  useDemo.setState({ vorhang: 'zu' });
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
export const demoErlaubtSichern = (): boolean => zurueck || !demoLaeuft();

/** Deckkraft der Bahnlinien für SceneHandle.setBahnstaerke, ab dem nächsten Bild. */
export const demoBahnen = (): number => bahnen;

const station = (i: number): Halt => ({ art: 'station', station: DEMO_STATIONEN[i % DEMO_STATIONEN.length]!, sek: 0 });
const koerper = (h: Halt): string => (h.art === 'fest' ? h.refId : h.station.id);
const dauerVon = (h: Halt): number => (h.art === 'fest' ? 0 : h.station.dauerSek);
const seitenverhaeltnis = (): number =>
  (typeof window === 'undefined' || !(window.innerHeight > 0) ? 16 / 9 : window.innerWidth / window.innerHeight);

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

interface DemoStart { merken: boolean; vonHand?: boolean; abJd?: number }

/**
 * Startet die Demo. `merken`: Das Aufwachen führt zur jetzigen Ansicht zurück;
 * sonst übernimmt der Nutzer am gezeigten Körper. Beim Laden
 * der Seite, vor dem ersten Bild, beginnt sie hinter dem Vorhang an der Erde,
 * später an der gezeigten Lage. Aus Ereignis- und Himmelsansicht führt eine
 * Blende zur ersten Station: Ihre Lage gilt nur im echten Maßstab. `vonHand`: ausdrücklich verlangt. `abJd`:
 * Datum, ab dem die Fahrt läuft, sonst das eingestellte.
 */
export function demoStarten(optionen: DemoStart): void {
  if (useGrafik.getState().fehlt || demoLaeuft()) return;
  hinweisAus();
  fahrtAbbrechen();
  // Auch ohne laufenden Film: Ein nur angehaltener liefe sonst nach seiner Ruhefrist in der Demo an.
  stopCinema();
  if (useInfoKarte.getState().offen) useInfoKarte.getState().schliessen();
  if (useSteuerKarte.getState().offen) useSteuerKarte.getState().schliessen();
  const { camera, ui } = useStore.getState();
  const neuAnsetzen = ui.ereignis !== null || camera.mode === 'geozentrisch';
  if (neuAnsetzen && letztePose() !== null) blenden(() => { beginnen(optionen, true); });
  else beginnen(optionen, neuAnsetzen);
}

function beginnen({ merken, vonHand = false, abJd }: DemoStart, neuAnsetzen: boolean): void {
  if (demoLaeuft()) return;
  beendeEreignis();
  const davor = useStore.getState();
  vorher = {
    camera: structuredClone(davor.camera), time: { ...davor.time }, display: { ...davor.display },
    visible: { ...davor.visible }, thema: davor.ui.info.thema,
  };
  if (abJd !== undefined) useStore.setState({ time: { ...davor.time, jd: abJd } });
  const s = useStore.getState();
  zurueck = merken;
  handstart = vonHand;
  nach = null;
  sek = 0;
  index = 0;
  bildmitteSperren(true);

  const pose = letztePose();
  const beimLaden = pose === null;
  oberflaecheWeg = beimLaden;
  startMs = performance.now();
  useStore.setState({ display: { ...s.display, labels: false, markers: false }, visible: {} });
  if (beimLaden || neuAnsetzen) {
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
  useDemo.setState({ laeuft: true, vorhang: beimLaden ? 'zu' : null });
  if (!beimLaden) hinweisZeigen('demo', HINWEIS_START_MS);
}

/** Wartet hinter dem Vorhang auf den Körper `id`, in der Demo auf die Erde; danach beginnt die Fahrt. */
function wartetNoch(id = 'earth'): boolean {
  if (useDemo.getState().vorhang !== 'zu') return false;
  const ms = performance.now() - startMs;
  if (ms < VORHANG_MAX_MS && !bereit(id)) return true;
  useDemo.setState({ vorhang: ms > VORHANG_VERPASST_MS ? null : 'auf' });
  if (demoLaeuft()) hinweisZeigen('demo', HINWEIS_START_MS);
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

/** Ein Bild der Demo; außerhalb öffnet es nur den Vorhang eines Starts ohne Demo. */
export function demoTakt(dt: number): void {
  const schritt = Number.isFinite(dt) ? Math.min(Math.max(dt, 0), MAX_SCHRITT_SEK) : 0;
  if (!demoLaeuft()) {
    wartetNoch(useStore.getState().camera.targetId);
    return;
  }
  fahrtTakt(schritt);
  const weg = bahnenSoll - bahnen;
  bahnen += Math.sign(weg) * Math.min(Math.abs(weg), schritt / BAHNEN_BLENDE_SEK);
}

/**
 * Beendet die Demo über eine Blende (ui/blende.ts); bis zum Dunkel läuft die
 * Fahrt weiter. Hinter dem geschlossenen Vorhang ist es schon dunkel.
 */
export function demoWecken(): void {
  if (!demoLaeuft() || blendeSchliesst()) return;
  hinweisAus();
  if (useDemo.getState().vorhang !== 'zu') { blenden(uebergeben); return; }
  uebergeben();
  kameraSchnittMelden();
}

/**
 * Stellt in einem Zug den Zustand von vor der Demo her. Ohne gemerkte Ansicht
 * bleibt die Kamera stattdessen am gezeigten Körper, mitten im Flug am näheren,
 * und die Zeit läuft im ruhigen Tempo seiner Station: Mit einem Tag je Sekunde
 * drehte er sich unter der Kamera weg.
 */
function uebergeben(): void {
  const v = vorher;
  if (!demoLaeuft() || v === null) return;
  if (!zurueck) {
    const { camera: { fly: { refId } }, scale } = useStore.getState();
    const halt = nach === null || koerper(von) === refId ? von : nach;
    // Am alten Datum gerechnet: Der Bogen zählt ab der Sonne, die Beleuchtung bleibt.
    const { fly } = stationsLage(halt, nach === null ? sek : 0, v.time.jd, scale, seitenverhaeltnis());
    v.camera = { ...v.camera, mode: 'attached', targetId: refId, freezeJd: null, ...kugelUm(fly, { x: 0, y: 0, z: 0 }) };
    if (halt.art === 'station') v.time = { ...v.time, rateDaysPerSec: halt.station.tageProSek };
    // Das Thema Sonnensystem passt nur zur Schau auf das ganze System.
    if (refId !== 'sun') v.thema = null;
  }
  // Vor dem Zustand: Dessen Änderung stößt die Sicherung an, und die gilt erst nach der Demo.
  // Ein noch geschlossener Vorhang blendet auf; darunter lädt die Szene womöglich noch.
  beendet();
  useDemo.setState((s) => ({ vorhang: s.vorhang === 'zu' ? 'auf' : s.vorhang }));
  useStore.setState((s) => ({
    camera: v.camera, time: v.time, display: v.display, visible: v.visible,
    ui: { ...s.ui, info: { ...s.ui.info, thema: v.thema } },
  }));
  if (!gesehen(ablageHolen())) {
    hinweisSpaeter('steuern', HINWEIS_STEUERN_NACH_MS, HINWEIS_STEUERN_MS);
  }
}

function beendet(): void {
  vorher = null;
  nach = null;
  bahnen = 1;
  bahnenSoll = 1;
  useDemo.setState({ laeuft: false });
  bildmitteSperren(false);
}

/** Beendet die Demo, ohne den Zustand davor herzustellen: Der Aufrufer setzt gleich einen neuen (Link). */
export function demoVerwerfen(): void {
  if (!demoLaeuft()) return;
  hinweisAus();
  beendet();
}

/**
 * Ohne 3D-Grafik gibt es nichts zu zeigen (ui/ohneGrafikAbbruch.ts): Demo und
 * Vorhang enden sofort, und der Zustand von vor der Demo gilt wieder.
 */
export function demoOhneBild(): void {
  const v = vorher;
  demoVerwerfen();
  useDemo.setState({ vorhang: null });
  if (v === null) return;
  useStore.setState((s) => ({
    camera: v.camera, time: v.time, display: v.display, visible: v.visible,
    ui: { ...s.ui, info: { ...s.ui.info, thema: v.thema } },
  }));
}

/** Der Zustand, den die Sitzung sichern soll: während der Demo der davor. */
export function zuSichern(state: AppState): AppState {
  if (vorher === null) return state;
  return {
    ...state, camera: vorher.camera, time: vorher.time, display: vorher.display, visible: vorher.visible,
    ui: { ...state.ui, info: { ...state.ui.info, thema: vorher.thema } },
  };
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
  bahnen = 1;
  bahnenSoll = 1;
  bereit = () => true;
  hinweisAus();
  bildmitteSperren(false);
  useDemo.setState({ laeuft: false, vorhang: null });
}
