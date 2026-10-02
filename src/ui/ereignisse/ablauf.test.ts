import { describe, it, expect, beforeEach } from 'vitest';
import { planeEreignis, starteEreignis, beendeEreignis, ABLAUF_SEKUNDEN, RAND_MINUTEN } from './ablauf';
import { ereignisZuKennung, EREIGNISSE } from '../../data/ereignisse';
import { useStore } from '../../store';
import { DEFAULT_STATE } from '../../store/index';
import { bodyIndex } from '../../data/index';
import { halbschattenFenster, groessteFinsternis, zentralpunkt } from '../../sim/sonnenfinsternis';
import { naechsteMondfinsternis } from '../../sim/finsternis';
import { erdAchsenEkliptik } from '../../sim/erde';
import { fokusAbstand } from '../../sim/scale';
import { startCinema, cinemaAktiv } from '../cinemaControl';

beforeEach(() => useStore.getState().replaceAll(structuredClone(DEFAULT_STATE)));

describe('planeEreignis', () => {
  it('Sonnenfinsternis 2027-08-02: Fenster ±5 min, 60 s Ablauf, Kamera auf die Erde zum Ort der größten Finsternis', () => {
    const p = planeEreignis(ereignisZuKennung('sofi-2027-08-02')!);
    const g = groessteFinsternis(bodyIndex, p.startJd + 0.1);
    const f = halbschattenFenster(bodyIndex, g.jd)!;
    // Fünf Stellen (rund 1 s): Die Bisektion startet hier von anderer Näherung als in planeEreignis.
    expect(p.startJd).toBeCloseTo(f.beginn - RAND_MINUTEN / 1440, 5);
    expect(p.stopJd).toBeCloseTo(f.ende + RAND_MINUTEN / 1440, 5);
    expect(p.rateDaysPerSec * ABLAUF_SEKUNDEN).toBeCloseTo(p.stopJd - p.startJd, 9);
    expect(p.targetId).toBe('earth');
    expect(p.zentrallinie).toBe(true);
    expect(p.distance).toBeCloseTo(3.5 * 6371, -1);
    // Die Blickrichtung zeigt am Maximum auf den Zentralpunkt (±5°).
    const z = zentralpunkt(bodyIndex, g.jd)!;
    expect(z).not.toBeNull();
    const a = erdAchsenEkliptik(g.jd);
    const b = z.breiteDeg * Math.PI / 180;
    const l = z.laengeDeg * Math.PI / 180;
    const ziel = {
      x: Math.cos(b) * Math.cos(l) * a.nullmeridian.x + Math.cos(b) * Math.sin(l) * a.osten.x + Math.sin(b) * a.nordpol.x,
      y: Math.cos(b) * Math.cos(l) * a.nullmeridian.y + Math.cos(b) * Math.sin(l) * a.osten.y + Math.sin(b) * a.nordpol.y,
      z: Math.cos(b) * Math.cos(l) * a.nullmeridian.z + Math.cos(b) * Math.sin(l) * a.osten.z + Math.sin(b) * a.nordpol.z,
    };
    const blick = {
      x: Math.cos(p.elevation) * Math.cos(p.azimuth),
      y: Math.cos(p.elevation) * Math.sin(p.azimuth),
      z: Math.sin(p.elevation),
    };
    const winkel = Math.acos(Math.min(1, blick.x * ziel.x + blick.y * ziel.y + blick.z * ziel.z)) * 180 / Math.PI;
    expect(winkel).toBeLessThan(5);
  });
  it('Mondfinsternis: Fenster um den Kernschatten, Kamera auf den Mond, keine Zentrallinie', () => {
    const e = EREIGNISSE.find((x) => x.kennung.startsWith('mofi-'))!;
    const p = planeEreignis(e);
    const f = naechsteMondfinsternis(bodyIndex, p.startJd)!;
    expect(p.startJd).toBeCloseTo(f.eintrittJd - RAND_MINUTEN / 1440, 5);
    expect(p.stopJd).toBeCloseTo(f.austrittJd + RAND_MINUTEN / 1440, 5);
    expect(p.targetId).toBe('moon');
    expect(p.distance).toBeCloseTo(4 * 1737.4, -1);
    expect(p.zentrallinie).toBe(false);
  });
  it('alle Ereignisse sind planbar, die Elevation bleibt unter der Grenze', () => {
    for (const e of EREIGNISSE) {
      const p = planeEreignis(e);
      expect(p.stopJd).toBeGreaterThan(p.startJd);
      expect(Number.isFinite(p.azimuth)).toBe(true);
      expect(Number.isFinite(p.elevation)).toBe(true);
      expect(Math.abs(p.elevation)).toBeLessThan(Math.PI / 2);
    }
  });
});

describe('starteEreignis', () => {
  it('setzt Zeit, Kamera und Ereigniszustand und liefert true', () => {
    expect(starteEreignis('sofi-2027-08-02')).toBe(true);
    const p = planeEreignis(ereignisZuKennung('sofi-2027-08-02')!);
    const s = useStore.getState();
    expect(s.time).toEqual({ jd: p.startJd, rateDaysPerSec: p.rateDaysPerSec, paused: false });
    expect(s.camera.mode).toBe('attached');
    expect(s.camera.targetId).toBe('earth');
    expect(s.camera.distance).toBe(p.distance);
    expect(s.camera.azimuth).toBe(p.azimuth);
    expect(s.camera.elevation).toBe(p.elevation);
    expect(s.camera.freezeJd).toBeNull();
    expect(s.ui.ereignis).toEqual({ kennung: 'sofi-2027-08-02', stopJd: p.stopJd });
    expect(s.ui.zentrallinie).toBe(true);
  });
  it('unbekannte Kennung: false, Zustand unverändert', () => {
    const { time, camera, ui } = structuredClone({ time: useStore.getState().time, camera: useStore.getState().camera, ui: useStore.getState().ui });
    const vorher = { time, camera, ui };
    expect(starteEreignis('gibt-es-nicht')).toBe(false);
    expect(useStore.getState().time).toEqual(vorher.time);
    expect(useStore.getState().camera).toEqual(vorher.camera);
    expect(useStore.getState().ui).toEqual(vorher.ui);
  });
  it('beendet ein laufendes Kino', () => {
    startCinema();
    expect(cinemaAktiv()).toBe(true);
    starteEreignis('sofi-2027-08-02');
    expect(cinemaAktiv()).toBe(false);
    expect(useStore.getState().camera.mode).toBe('attached');
    expect(useStore.getState().ui.ereignis).not.toBeNull();
  });
  it('wechselt aus dem Himmelsmodus in die geheftete Ansicht', () => {
    useStore.getState().setCamera({ mode: 'geozentrisch' });
    starteEreignis('mofi-2026-03-03');
    expect(useStore.getState().camera.mode).toBe('attached');
    expect(useStore.getState().camera.targetId).toBe('moon');
    expect(useStore.getState().ui.ereignis).not.toBeNull();
    expect(useStore.getState().ui.zentrallinie).toBe(false);
  });
});

describe('beendeEreignis', () => {
  it('löscht Ereignis und Zentrallinie und setzt den Abstand nach dem eigenen Maßstab', () => {
    starteEreignis('sofi-2027-08-02');
    beendeEreignis();
    const s = useStore.getState();
    expect(s.ui.ereignis).toBeNull();
    expect(s.ui.zentrallinie).toBe(false);
    expect(s.camera.distance).toBe(fokusAbstand(bodyIndex['earth']!, s.scale));
  });
  it('ohne aktives Ereignis keine Änderung', () => {
    const vorher = structuredClone(useStore.getState().camera);
    beendeEreignis();
    expect(useStore.getState().camera).toEqual(vorher);
  });
});
