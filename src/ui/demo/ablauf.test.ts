// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import * as THREE from 'three';
import {
  demoBahnen, demoLaeuft, demoStarten, demoTakt, demoVerbinden, demoVerwerfen, demoWecken, demoZuruecksetzen,
  oberflaecheWegMelden, sollDemoStarten, useDemo, VORHANG_MAX_MS, zuSichern,
  vorhangSchliessen,
} from './ablauf';
import { createElement } from 'react';
import { act, render } from '@testing-library/react';
import { DemoHinweis } from './DemoHinweis';
import { HINWEIS_GESEHEN_MS, HINWEIS_START_MS, HINWEIS_STEUERN_MS, HINWEIS_STEUERN_NACH_MS, useDemoHinweis } from './hinweis';
import { zeitSchritt } from '../../app/loop';
import { createCameraController, letztePose, targetFor } from '../../render/camera/controller';
import { DEMO_STATIONEN } from '../../data/demo';
import { SYSTEM_THEMA } from '../../data/themen';
import { DEFAULT_STATE, useStore } from '../../store';
import type { AppState } from '../../store/types';
import { sicherungStarten } from '../../app/persistenz';
import { SCHLUESSEL_MERKEN, SCHLUESSEL_SITZUNG } from '../../store/persist';
import { useInfoWahl } from '../info/infoWahl';
import { useWerkzeug } from '../werkzeug';
import { themaVerfallStarten } from '../info/themaVerfall';
import { SCHLUESSEL_INFOKARTE, useInfoKarte } from '../infokarte/zustand';
import { cinemaAktiv, startCinema, stopCinema } from '../cinemaControl';
import { bodyIndex } from '../../data';
import { scaledRadius } from '../../sim/scale';
import { blendeGeschlossen, blendeSofort, useBlende } from '../blende';
import { starteEreignis } from '../ereignisse/ablauf';
import { bildmitteMelden, bildmitteZiel, bildmitteZuruecksetzen } from '../bildmitte';

const R = 1 / 60;
let kamera: ReturnType<typeof createCameraController>;
let verfallStoppen: () => void;

/** Bilder wie in der Schleife: erst die Uhr, dann die Demo, dann die Kamera. */
function bilder(sekunden: number, dt = R): void {
  for (let i = 0; i < Math.round(sekunden / dt); i++) {
    const s = useStore.getState();
    if (!s.time.paused) useStore.setState({ time: zeitSchritt(s, dt).time });
    demoTakt(dt);
    const n = useStore.getState();
    kamera.update(n, n.time.jd, dt, n.scale);
  }
}
/** Nur Daten, ohne Aktionen und ohne die laufende Uhr. */
const daten = (s: AppState): AppState => JSON.parse(JSON.stringify(s)) as AppState;

function setze(aendern: (s: AppState) => void): AppState {
  const s = structuredClone(DEFAULT_STATE);
  aendern(s);
  useStore.getState().replaceAll(s);
  return daten(useStore.getState());
}
/** Weckt und überspringt die Blende. */
function aufwachen(): void {
  demoWecken();
  blendeSofort();
}
const marsAnsicht = (s: AppState): void => {
  s.camera = { ...s.camera, mode: 'attached', targetId: 'mars', distance: 4e7, azimuth: 1, elevation: 0.3 };
  s.time = { ...s.time, jd: 2461397, rateDaysPerSec: 3, paused: true };
  s.display = { ...s.display, markers: true, labels: true, orbits: false };
  s.visible = { moon: false };
  s.ui.info = { ...s.ui.info, thema: 'modell' };
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date', 'performance'] });
  localStorage.clear();
  stopCinema();
  blendeSofort();
  demoZuruecksetzen();
  bildmitteZuruecksetzen();
  useInfoKarte.setState({ offen: false });
  useStore.getState().replaceAll(structuredClone(DEFAULT_STATE));
  // Ein neuer Controller vergisst die gezeigte Lage: Es gab noch kein Bild.
  kamera = createCameraController(new THREE.PerspectiveCamera(50, 16 / 9, 0.001, 1e12));
  verfallStoppen = themaVerfallStarten();
});
afterEach(() => {
  verfallStoppen();
  vi.useRealTimers();
});

describe('sollDemoStarten', () => {
  const frei = { an: true, mitLink: false, eingebettet: false, versteckt: false, wenigerBewegung: false, vorstellung: false };
  it.each([
    ['ohne Hindernis', {}, true],
    ['abgeschaltet', { an: false }, false],
    ['mit geteiltem Link, Szene oder Ereignis', { mitLink: true }, false],
    ['im iframe', { eingebettet: true }, false],
    ['mit ausgeblendeter Oberfläche', { versteckt: true }, false],
    ['bei gewünschter Bewegungsarmut', { wenigerBewegung: true }, false],
    ['im Kino oder in einem Ereignis', { vorstellung: true }, false],
  ])('%s: %o → %s', (_, teil, soll) => {
    expect(sollDemoStarten({ ...frei, ...teil })).toBe(soll);
  });
});

describe('Vorhang', () => {
  it('hält die Fahrt an, bis die Erde da ist', () => {
    let da = false;
    demoVerbinden(() => da);
    demoStarten({ merken: false });
    expect(useDemo.getState()).toEqual({ laeuft: true, vorhang: 'zu' });
    const { fly } = useStore.getState().camera;
    expect(fly.refId).toBe('earth');
    bilder(1);
    expect(useDemo.getState().vorhang).toBe('zu');
    expect(useDemoHinweis.getState().an).toBe(false);
    da = true;
    bilder(R);
    expect(useDemo.getState().vorhang).toBe('auf');
    expect(useDemoHinweis.getState()).toMatchObject({ art: 'demo', an: true });
  });

  it('öffnet sich spätestens nach 6 s', () => {
    demoVerbinden(() => false);
    demoStarten({ merken: false });
    vi.advanceTimersByTime(VORHANG_MAX_MS - 1);
    bilder(R);
    expect(useDemo.getState().vorhang).toBe('zu');
    vi.advanceTimersByTime(1);
    bilder(R);
    expect(useDemo.getState().vorhang).toBe('auf');
  });

  it('wartet beim Start ohne Demo auf den gezeigten Körper', () => {
    const geladen = new Set<string>();
    demoVerbinden((id) => geladen.has(id));
    useStore.getState().setCamera({ targetId: 'saturn' });
    vorhangSchliessen();
    geladen.add('earth');
    bilder(R);
    expect(useDemo.getState()).toEqual({ laeuft: false, vorhang: 'zu' });
    geladen.add('saturn');
    bilder(R);
    expect(useDemo.getState()).toEqual({ laeuft: false, vorhang: 'auf' });
    expect(useDemoHinweis.getState().an).toBe(false);
  });

  it('gehört nur zum Laden der Seite', () => {
    bilder(R);
    demoStarten({ merken: true });
    expect(useDemo.getState().vorhang).toBeNull();
  });
});

describe('Verwerfen', () => {
  it('beendet die Fahrt, ohne den Zustand davor herzustellen; danach gilt der neue auch für die Sicherung', () => {
    bilder(R);
    demoStarten({ merken: true });
    bilder(1);
    demoVerwerfen();
    expect(demoLaeuft()).toBe(false);
    expect(useDemoHinweis.getState().an).toBe(false);
    useStore.getState().setCamera({ mode: 'attached', targetId: 'saturn' });
    bilder(1);
    expect(useStore.getState().camera.targetId).toBe('saturn');
    expect(zuSichern(useStore.getState())).toBe(useStore.getState());
  });
});

describe('Aufwachen', () => {
  it('läuft bis zum Dunkel weiter und stellt dort in einem Zug den Zustand davor her', () => {
    const davor = setze(marsAnsicht);
    bilder(R);
    demoStarten({ merken: true });
    bilder(40);
    expect(daten(useStore.getState())).not.toEqual(davor);
    expect(useStore.getState().display).toMatchObject({ labels: false, markers: false });
    demoWecken();
    expect(useBlende.getState().phase).toBe('zu');
    const { jd } = useStore.getState().time;
    bilder(0.4);
    expect(demoLaeuft()).toBe(true);
    expect(useStore.getState().time.jd).toBeGreaterThan(jd);
    demoWecken();
    const zuege = vi.fn();
    const ab = useStore.subscribe(zuege);
    blendeGeschlossen();
    ab();
    expect(zuege).toHaveBeenCalledTimes(1);
    expect(useDemo.getState()).toEqual({ laeuft: false, vorhang: null });
    expect(useBlende.getState().phase).toBe('dunkel');
    expect(daten(useStore.getState())).toEqual(davor);
    bilder(R);
    expect(daten(useStore.getState())).toEqual(davor);
    // Die Kamera steht im ersten Bild genau dort, ohne Gleiten.
    const soll = targetFor(useStore.getState(), davor.time.jd, davor.scale).positionKm;
    const ist = letztePose()!.positionKm;
    expect(Math.hypot(ist.x - soll.x, ist.y - soll.y, ist.z - soll.z) / davor.camera.distance).toBeLessThan(1e-6);
  });

  it.each(['attached', 'follow', 'geozentrisch', 'fly', 'free'] as const)('stellt den Modus %s wieder her', (mode) => {
    const davor = setze((s) => {
      s.camera = { ...s.camera, mode, targetId: 'jupiter', freezeJd: 2461000 };
      s.time.paused = true;
      s.ui.info.thema = SYSTEM_THEMA;
    });
    bilder(R);
    demoStarten({ merken: true });
    // Aus dem Himmel beginnt sie über eine Blende.
    blendeSofort();
    expect(demoLaeuft()).toBe(true);
    bilder(5);
    aufwachen();
    expect(demoLaeuft()).toBe(false);
    expect(daten(useStore.getState())).toEqual(davor);
  });

  it('bleibt ohne Sitzung am gezeigten Körper, wie er zu sehen war; das Datum springt zurück', () => {
    const davor = setze((s) => { s.time.jd = 2461397; s.ui.info.thema = SYSTEM_THEMA; });
    demoStarten({ merken: false });
    bilder(20);
    expect(useStore.getState().time.jd).toBeGreaterThan(2461397.05);
    const { fly } = useStore.getState().camera;
    aufwachen();
    const s = useStore.getState();
    expect(s.camera).toMatchObject({ mode: 'attached', targetId: 'earth' });
    expect(s.camera.distance / Math.hypot(fly.x, fly.y, fly.z)).toBeCloseTo(1, 3);
    expect(s.camera.elevation).toBeCloseTo(Math.asin(fly.z / Math.hypot(fly.x, fly.y, fly.z)), 3);
    expect(Math.abs(s.camera.azimuth - Math.atan2(fly.y, fly.x))).toBeLessThan(0.02);
    expect(s.ui.info.thema).toBeNull();
    expect(s.time).toEqual({ ...davor.time, rateDaysPerSec: DEMO_STATIONEN[0]!.tageProSek });
  });

  it('bleibt ohne Sitzung mitten im Flug am näheren Körper, mit dessen Tempo', () => {
    demoStarten({ merken: false });
    const [erde, mars] = DEMO_STATIONEN;
    bilder(erde!.dauerSek + 0.3);
    aufwachen();
    expect(useStore.getState()).toMatchObject({
      camera: { mode: 'attached', targetId: 'earth' }, time: { rateDaysPerSec: erde!.tageProSek },
    });
    demoStarten({ merken: false });
    while (useStore.getState().camera.fly.refId === 'earth') bilder(0.1);
    aufwachen();
    expect(useStore.getState()).toMatchObject({
      camera: { mode: 'attached', targetId: 'mars' }, time: { rateDaysPerSec: mars!.tageProSek },
    });
  });

  it('behält ohne Sitzung am ganzen System dessen Tempo', () => {
    const system = DEMO_STATIONEN.find((d) => d.system)!;
    demoStarten({ merken: false });
    const amSystem = (): boolean => {
      const { camera, time } = useStore.getState();
      return camera.targetId === 'sun' && time.rateDaysPerSec === system.tageProSek;
    };
    for (let i = 0; i < 3000 && !amSystem(); i++) bilder(0.1, 0.1);
    bilder(1);
    aufwachen();
    expect(useStore.getState()).toMatchObject({
      camera: { mode: 'attached', targetId: 'sun' }, time: { rateDaysPerSec: system.tageProSek },
    });
  });

  it('läuft mit Sitzung ab heute und kehrt zu deren Datum und Tempo zurück', () => {
    const davor = setze(marsAnsicht);
    const heute = 2461500;
    demoStarten({ merken: true, abJd: heute });
    expect(useStore.getState().time.jd).toBe(heute);
    expect(zuSichern(useStore.getState()).time).toEqual(davor.time);
    bilder(5);
    expect(useStore.getState().time.jd).toBeCloseTo(heute + 5 * DEMO_STATIONEN[0]!.tageProSek, 3);
    aufwachen();
    expect(daten(useStore.getState())).toEqual(davor);
  });

  it('beginnt aus der Ereignisansicht neu an der Erde statt an einer Lage im echten Maßstab', () => {
    starteEreignis('sofi-2027-08-02');
    bilder(R);
    demoStarten({ merken: true });
    expect(demoLaeuft()).toBe(false);
    expect(useStore.getState().ui.ereignis).not.toBeNull();
    blendeGeschlossen();
    expect(useDemo.getState()).toEqual({ laeuft: true, vorhang: null });
    expect(useStore.getState().ui.ereignis).toBeNull();
    const { fly } = useStore.getState().camera;
    expect(Math.hypot(fly.x, fly.y, fly.z)).toBeGreaterThan(scaledRadius(bodyIndex.earth!, useStore.getState().scale));
  });

  it('ein Vorhang, der noch zu ist, blendet auf, ohne weitere Blende', () => {
    demoVerbinden(() => false);
    demoStarten({ merken: false });
    demoWecken();
    expect(useDemo.getState()).toEqual({ laeuft: false, vorhang: 'auf' });
    expect(useBlende.getState().phase).toBe('aus');
  });
});

describe('Fahrt', () => {
  it('läuft drei Runden ohne ungültige Werte und kommt an jeder Station vorbei', () => {
    demoStarten({ merken: false });
    const ziele = new Set<string>();
    const pruefe = (): void => {
      const { camera: { fly, targetId }, time } = useStore.getState();
      for (const w of [fly.x, fly.y, fly.z, fly.yaw, fly.pitch, time.jd, demoBahnen()]) expect(Number.isFinite(w)).toBe(true);
      ziele.add(targetId);
    };
    for (let i = 0; i < 3 * 170 * 10; i++) { bilder(0.1, 0.1); pruefe(); }
    expect([...ziele].sort()).toEqual(DEMO_STATIONEN.map((s) => s.id).sort());
  });

  it('springt nach verborgenem Tab nicht', () => {
    demoStarten({ merken: false });
    bilder(5);
    const { fly } = useStore.getState().camera;
    demoTakt(3600);
    const neu = useStore.getState().camera.fly;
    expect(neu.refId).toBe('earth');
    expect(Math.hypot(neu.x - fly.x, neu.y - fly.y, neu.z - fly.z) / Math.hypot(fly.x, fly.y, fly.z)).toBeLessThan(0.02);
    demoTakt(Number.NaN);
    expect(useStore.getState().camera.fly).toEqual(neu);
  });

  it('beginnt aus der Ruhe an der gezeigten Lage', () => {
    bilder(1);
    const vorher = letztePose()!.positionKm;
    demoStarten({ merken: true });
    bilder(R);
    const p = letztePose()!.positionKm;
    expect(Math.hypot(p.x - vorher.x, p.y - vorher.y, p.z - vorher.z) / Math.hypot(vorher.x, vorher.y, vorher.z)).toBeLessThan(0.01);
  });

  it('beendet Kino, Karte und die Verschiebung des Bildes', () => {
    bilder(R);
    bildmitteMelden('rechts', { x: -200, y: 0 });
    startCinema();
    useInfoKarte.setState({ offen: true });
    demoStarten({ merken: true });
    expect(cinemaAktiv()).toBe(false);
    expect(useInfoKarte.getState().offen).toBe(false);
    expect(bildmitteZiel()).toEqual({ x: 0, y: 0 });
    aufwachen();
    expect(bildmitteZiel()).toEqual({ x: -200, y: 0 });
  });

  it('blendet die Bahnlinien aus und zeigt sie nach dem Aufwachen wieder ganz', () => {
    demoStarten({ merken: false });
    bilder(3);
    expect(demoBahnen()).toBe(0);
    aufwachen();
    expect(demoBahnen()).toBe(1);
  });
});

describe('Hinweise', () => {
  it('nennt nach dem ersten Aufwachen einmal die Steuerung', () => {
    render(createElement(DemoHinweis));
    demoStarten({ merken: true });
    bilder(R);
    vi.advanceTimersByTime(HINWEIS_START_MS);
    expect(useDemoHinweis.getState()).toMatchObject({ an: false, ansage: null });
    aufwachen();
    expect(localStorage.getItem(SCHLUESSEL_INFOKARTE)).toBeNull();
    act(() => { vi.advanceTimersByTime(HINWEIS_STEUERN_NACH_MS); });
    expect(useDemoHinweis.getState()).toMatchObject({ art: 'steuern', an: true, ansage: 'steuern' });
    expect(localStorage.getItem(SCHLUESSEL_INFOKARTE)).toBeNull();
    act(() => { vi.advanceTimersByTime(HINWEIS_GESEHEN_MS); });
    expect(localStorage.getItem(SCHLUESSEL_INFOKARTE)).toBe('1');
    vi.advanceTimersByTime(HINWEIS_STEUERN_MS);
    expect(useDemoHinweis.getState().an).toBe(false);
    demoStarten({ merken: true });
    aufwachen();
    vi.advanceTimersByTime(HINWEIS_STEUERN_NACH_MS);
    expect(useDemoHinweis.getState().an).toBe(false);
  });
});

describe('Der Hinweis zur Steuerung weicht sofort', () => {
  const hinweis = (): string => document.querySelector('.demo-hinweis')!.className;
  const steht = (): boolean => hinweis().split(' ').includes('an');
  beforeEach(() => {
    useInfoWahl.setState({ gewaehlt: false });
    useWerkzeug.getState().schliessen();
    render(createElement(DemoHinweis));
    demoStarten({ merken: true });
    aufwachen();
  });
  afterEach(() => {
    useInfoWahl.setState({ gewaehlt: false });
    useWerkzeug.getState().schliessen();
  });
  const wege: [string, () => void][] = [
    ['einem Werkzeug', () => { useWerkzeug.getState().oeffnen('koerper'); }],
    ['dem Infotext', () => { useInfoWahl.setState({ gewaehlt: true }); }],
    ['einer Karte', () => { useInfoKarte.setState({ offen: true }); }],
  ];
  it.each(wege)('%s', (_, oeffnen) => {
    act(() => { vi.advanceTimersByTime(HINWEIS_STEUERN_NACH_MS); });
    expect(steht()).toBe(true);
    act(oeffnen);
    expect(steht()).toBe(false);
    expect(hinweis()).toContain('sofort');
    expect(useDemoHinweis.getState().an).toBe(false);
  });
  it.each(wege)('und bleibt aus, wenn er noch ausstand: %s', (_, oeffnen) => {
    act(oeffnen);
    act(() => { vi.advanceTimersByTime(HINWEIS_STEUERN_NACH_MS + 100); });
    expect(steht()).toBe(false);
  });
});

it('merkt den Hinweis nicht, solange ihn eine Karte verdeckt', () => {
  render(createElement(DemoHinweis));
  demoStarten({ merken: true });
  aufwachen();
  act(() => { useInfoKarte.setState({ offen: true }); });
  act(() => { vi.advanceTimersByTime(HINWEIS_STEUERN_NACH_MS); });
  act(() => { vi.advanceTimersByTime(HINWEIS_STEUERN_MS); });
  expect(localStorage.getItem(SCHLUESSEL_INFOKARTE)).toBeNull();
});

it('lässt das Kameraziel stehen, bis die Oberfläche weg ist', () => {
  setze(marsAnsicht);
  bilder(R);
  demoStarten({ merken: true });
  bilder(0.5);
  expect(useStore.getState().camera.targetId).toBe('mars');
  expect(useStore.getState().ui.info.thema).toBe('modell');
  oberflaecheWegMelden();
  bilder(R);
  expect(useStore.getState().camera.targetId).toBe('earth');
});

describe('Sicherung', () => {
  it('schreibt in der Demo eines Starts ohne Sitzung nichts, nach dem Aufwachen wieder', () => {
    localStorage.setItem(SCHLUESSEL_MERKEN, '1');
    const stop = sicherungStarten(useStore, { ablage: localStorage, ziel: window });
    demoStarten({ merken: false });
    bilder(5);
    vi.advanceTimersByTime(3000);
    window.dispatchEvent(new Event('pagehide'));
    expect(localStorage.getItem(SCHLUESSEL_SITZUNG)).toBeNull();
    demoWecken();
    vi.advanceTimersByTime(100);
    window.dispatchEvent(new Event('pagehide'));
    expect(localStorage.getItem(SCHLUESSEL_SITZUNG)).toBeNull();
    blendeSofort();
    vi.advanceTimersByTime(1500);
    expect(JSON.parse(localStorage.getItem(SCHLUESSEL_SITZUNG)!)).toMatchObject({ camera: { targetId: 'earth' } });
    stop();
  });

  it('sichert während Demo und Abblenden den Zustand davor, auch beim Schließen der Seite', () => {
    localStorage.setItem(SCHLUESSEL_MERKEN, '1');
    const davor = setze(marsAnsicht);
    const stop = sicherungStarten(useStore, { ablage: localStorage, ziel: window });
    const gesichert = (): unknown => JSON.parse(localStorage.getItem(SCHLUESSEL_SITZUNG) ?? 'null');
    window.dispatchEvent(new Event('pagehide'));
    const soll = gesichert();
    expect(soll).toMatchObject({ camera: { targetId: 'mars' } });
    demoStarten({ merken: true });
    bilder(30);
    vi.advanceTimersByTime(2000);
    expect(gesichert()).toEqual(soll);
    window.dispatchEvent(new Event('pagehide'));
    expect(gesichert()).toEqual(soll);
    expect(daten(zuSichern(useStore.getState()))).toEqual(davor);
    demoWecken();
    bilder(0.2);
    window.dispatchEvent(new Event('pagehide'));
    expect(gesichert()).toEqual(soll);
    blendeSofort();
    window.dispatchEvent(new Event('pagehide'));
    expect(gesichert()).toEqual(soll);
    stop();
  });

  it('behält Einstellungen, die nicht zur Demo gehören', () => {
    demoStarten({ merken: true });
    useStore.setState({ quality: { tier: 'high' } });
    expect(zuSichern(useStore.getState()).quality.tier).toBe('high');
  });
});
