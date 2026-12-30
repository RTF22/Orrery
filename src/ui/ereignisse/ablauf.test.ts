// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { planeEreignis, starteEreignis, ansichtWechseln, beendeEreignis, ABLAUF_SEKUNDEN, RAND_MINUTEN } from './ablauf';
import { ereignisZuKennung, EREIGNISSE } from '../../data/ereignisse';
import { useStore } from '../../store';
import { DEFAULT_STATE } from '../../store/index';
import { bodyIndex } from '../../data/index';
import { bodenPlan, sekundeZu, tempoZu } from '../../render/boden/regie';
import { blendeSofort } from '../blende';
import { fahreZu } from '../kamerafahrt';
import { handleShortcut } from '../shortcuts/useShortcuts';
import { zeitSchritt } from '../../app/loop';
import { halbschattenFenster, groessteFinsternis, zentralpunkt } from '../../sim/sonnenfinsternis';
import { naechsteMondfinsternis } from '../../sim/finsternis';
import { erdAchsenEkliptik } from '../../sim/erde';
import { fokusAbstand } from '../../sim/scale';
import { startCinema, stopCinema, cinemaAktiv } from '../cinemaControl';
import { toShareable, encodePatch } from '../../store/serialize';
import { lesbarerLink } from '../../store/deeplink';
import { kameraOhneEreignis, zeitOhneEreignis } from '../../store';
import { scaledRadius } from '../../sim/scale';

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
    const b = bodenPlan('sofi-2027-08-02')!;
    expect(s.time).toEqual({ jd: b.startJd, rateDaysPerSec: tempoZu(b, 0), paused: false });
    expect(s.camera.mode).toBe('attached');
    expect(s.camera.targetId).toBe('earth');
    expect(s.camera.distance).toBe(p.distance);
    expect(s.camera.azimuth).toBe(p.azimuth);
    expect(s.camera.elevation).toBe(p.elevation);
    expect(s.camera.freezeJd).toBeNull();
    expect(s.ui.ereignis).toEqual({ kennung: 'sofi-2027-08-02', stopJd: b.stopJd, ansicht: 'boden', blick: null, tempoDavor: 1 });
    expect(s.ui.zentrallinie).toBe(false);
  });
  it('Mondfinsternis beginnt aus dem All mit ihrem Plan', () => {
    starteEreignis('mofi-2026-03-03');
    const p = planeEreignis(ereignisZuKennung('mofi-2026-03-03')!);
    const s = useStore.getState();
    expect(s.time).toEqual({ jd: p.startJd, rateDaysPerSec: p.rateDaysPerSec, paused: false });
    expect(s.ui.ereignis).toEqual({ kennung: 'mofi-2026-03-03', stopJd: p.stopJd, ansicht: 'all', blick: null, tempoDavor: 1 });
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

describe('ansichtWechseln', () => {
  const kennung = 'sofi-2027-08-02';
  const all = planeEreignis(ereignisZuKennung(kennung)!);
  const boden = bodenPlan(kennung)!;
  const zeit = () => useStore.getState().time;
  const ereignis = () => useStore.getState().ui.ereignis!;
  const wechsle = (): void => { ansichtWechseln(); blendeSofort(); };
  /** Setzt die Uhr, ohne den Ablauf zu lösen. */
  const uhr = (patch: Partial<ReturnType<typeof zeit>>): void => { useStore.setState((s) => ({ time: { ...s.time, ...patch } })); };

  it('ins All: Uhrzeit bleibt, Tempo, Haltepunkt und Zentrallinie nach dem Plan', () => {
    starteEreignis(kennung);
    uhr({ jd: boden.kontakte.max });
    wechsle();
    expect(zeit()).toEqual({ jd: boden.kontakte.max, rateDaysPerSec: all.rateDaysPerSec, paused: false });
    expect(ereignis()).toEqual({ kennung, stopJd: all.stopJd, ansicht: 'all', blick: null, tempoDavor: 1 });
    expect(useStore.getState().ui.zentrallinie).toBe(true);
  });

  it('und zurück: Uhrzeit und Pause bleiben, die Zeitachse am Ort gilt wieder', () => {
    starteEreignis(kennung);
    wechsle();
    uhr({ jd: boden.kontakte.max, paused: true });
    wechsle();
    expect(zeit().jd).toBe(boden.kontakte.max);
    expect(zeit().paused).toBe(true);
    expect(ereignis()).toEqual({ kennung, stopJd: boden.stopJd, ansicht: 'boden', blick: null, tempoDavor: 1 });
    expect(useStore.getState().ui.zentrallinie).toBe(false);
  });

  it('beginnt am Boden vorn, wenn die Uhrzeit außerhalb des Fensters am Ort liegt', () => {
    for (const jd of [all.startJd, boden.stopJd + 0.01]) {
      starteEreignis(kennung);
      wechsle();
      uhr({ jd });
      wechsle();
      expect(zeit()).toEqual({ jd: boden.startJd, rateDaysPerSec: tempoZu(boden, 0), paused: false });
      expect(ereignis().stopJd).toBe(boden.stopJd);
    }
  });

  it('läuft auch nach dem Ende aus dem All wieder an', () => {
    starteEreignis(kennung);
    wechsle();
    useStore.getState().setTime({ jd: all.stopJd, paused: true });
    wechsle();
    expect(zeit()).toMatchObject({ jd: boden.startJd, paused: false });
    expect(ereignis().stopJd).toBe(boden.stopJd);
  });

  it('lässt ein selbst gewähltes Tempo in beide Richtungen stehen', () => {
    starteEreignis(kennung);
    useStore.getState().setTime({ jd: boden.kontakte.max, rateDaysPerSec: -0.001 });
    for (const ansicht of ['all', 'boden']) {
      wechsle();
      expect(zeit()).toEqual({ jd: boden.kontakte.max, rateDaysPerSec: -0.001, paused: false });
      expect(ereignis()).toMatchObject({ ansicht, stopJd: null });
    }
  });

  /** Lässt die Bildschleife bis zum Haltepunkt laufen. */
  const bisEnde = (): void => {
    for (let i = 0; i < 1000 && !zeit().paused; i++) {
      const s = useStore.getState();
      const r = zeitSchritt(s, 0.1);
      useStore.setState({ time: r.time, ui: { ...s.ui, ereignis: r.ereignis ?? s.ui.ereignis } });
    }
  };

  it('nach dem Ende vom Boden beginnt die Ansicht aus dem All vorn, mit ihrem Tempo und Haltepunkt', () => {
    starteEreignis(kennung);
    bisEnde();
    expect(zeit()).toMatchObject({ jd: boden.stopJd, paused: true });
    wechsle();
    expect(zeit()).toEqual({ jd: all.startJd, rateDaysPerSec: all.rateDaysPerSec, paused: false });
    expect(ereignis()).toMatchObject({ ansicht: 'all', stopJd: all.stopJd });
  });

  it('„Abspielen“ am Ende beginnt den Ablauf dieser Ansicht von vorn', () => {
    for (const [ansicht, plan, tempo] of [['boden', boden, tempoZu(boden, 0)], ['all', all, all.rateDaysPerSec]] as const) {
      starteEreignis(kennung);
      if (ansicht === 'all') wechsle();
      bisEnde();
      expect(zeit()).toMatchObject({ jd: plan.stopJd, paused: true });
      handleShortcut(' ');
      blendeSofort();
      expect(zeit()).toEqual({ jd: plan.startJd, rateDaysPerSec: tempo, paused: false });
      expect(ereignis()).toMatchObject({ ansicht, stopJd: plan.stopJd, blick: null });
    }
  });

  it('nach R am Ende spult „Abspielen“ zurück, statt von vorn zu beginnen', () => {
    starteEreignis(kennung);
    bisEnde();
    handleShortcut('r');
    handleShortcut(' ');
    blendeSofort();
    expect(zeit()).toMatchObject({ jd: boden.stopJd, paused: false });
    expect(zeit().rateDaysPerSec).toBeLessThan(0);
  });

  it('auch am Ende einer Mondfinsternis; eine Pause mittendrin läuft nur weiter', () => {
    starteEreignis('mofi-2026-03-03');
    const start = zeit().jd;
    handleShortcut(' ');
    handleShortcut(' ');
    expect(zeit()).toMatchObject({ jd: start, paused: false });
    bisEnde();
    handleShortcut(' ');
    blendeSofort();
    expect(zeit()).toMatchObject({ jd: start, paused: false });
    expect(ereignis().stopJd).not.toBeNull();
  });

  it('R spult zurück, noch einmal R lässt die Regie von der aktuellen Uhrzeit weiterlaufen', () => {
    starteEreignis(kennung);
    uhr({ jd: boden.kontakte.max });
    handleShortcut('r');
    expect(zeit().rateDaysPerSec).toBeLessThan(0);
    uhr({ jd: boden.kontakte.c2! });
    handleShortcut('r');
    expect(ereignis().stopJd).toBe(boden.stopJd);
    expect(zeit().jd).toBe(boden.kontakte.c2);
    expect(zeit().rateDaysPerSec).toBeCloseTo(tempoZu(boden, sekundeZu(boden, boden.kontakte.c2!)), 9);
  });

  it('die Erde als Ziel führt vom Boden ins All', () => {
    starteEreignis(kennung);
    fahreZu('earth');
    blendeSofort();
    expect(ereignis()?.ansicht).toBe('all');
    fahreZu('earth');
    blendeSofort();
    expect(ereignis()?.ansicht).toBe('all');
  });

  it('ohne Bodenbild fällt die Ansicht auf „aus dem All“ zurück und bietet den Boden nicht mehr an', async () => {
    vi.resetModules();
    const a = await import('./ablauf');
    const { useStore: store } = await import('../../store');
    a.starteEreignis(kennung);
    a.bodenRueckfall();
    expect(store.getState().ui.ereignis).toMatchObject({ ansicht: 'all', stopJd: expect.any(Number) as number });
    a.ansichtWechseln();
    expect(store.getState().ui.ereignis?.ansicht).toBe('all');
    a.starteEreignis(kennung);
    expect(store.getState().ui.ereignis?.ansicht).toBe('all');
  });

  it('zwei Klicks vor dem Dunkel wechseln einmal; ein beendetes Ereignis kehrt nicht zurück', () => {
    starteEreignis(kennung);
    ansichtWechseln();
    ansichtWechseln();
    blendeSofort();
    expect(ereignis().ansicht).toBe('all');
    ansichtWechseln();
    beendeEreignis();
    blendeSofort();
    expect(useStore.getState().ui.ereignis).toBeNull();
  });

  it('ohne Ereignis und bei einer Mondfinsternis geschieht nichts', () => {
    wechsle();
    expect(useStore.getState().ui.ereignis).toBeNull();
    starteEreignis('mofi-2026-03-03');
    const vorher = useStore.getState().ui;
    wechsle();
    expect(useStore.getState().ui).toBe(vorher);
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

describe('Abstand beim Verlassen der Ereignisansicht auf anderen Wegen', () => {
  const eigen = (): number => fokusAbstand(bodyIndex['earth']!, useStore.getState().scale);
  const radiusImSchaubild = (): number => scaledRadius(bodyIndex['earth']!, useStore.getState().scale);

  it('Ausgangslage: der Echtabstand läge im Schaubild in der Erdkugel', () => {
    starteEreignis('sofi-2027-08-02');
    expect(useStore.getState().camera.distance).toBeLessThan(radiusImSchaubild());
  });
  it('Kinostart und Kinoende stellen den Abstand des eigenen Maßstabs her', () => {
    starteEreignis('sofi-2027-08-02');
    startCinema();
    expect(useStore.getState().ui.ereignis).toBeNull();
    stopCinema();
    const s = useStore.getState();
    expect(s.camera.mode).toBe('attached');
    expect(s.camera.targetId).toBe('earth');
    expect(s.camera.distance).toBe(eigen());
    expect(s.camera.distance).toBeGreaterThan(radiusImSchaubild());
  });
  it('setCamera mit Moduswechsel und ohne Abstand setzt den Abstand des eigenen Maßstabs', () => {
    starteEreignis('sofi-2027-08-02');
    useStore.getState().setCamera({ mode: 'free', freezeJd: 0 });
    const s = useStore.getState();
    expect(s.ui.ereignis).toBeNull();
    expect(s.camera.distance).toBe(eigen());
  });
  it('setCamera mit eigenem Abstand behält diesen', () => {
    starteEreignis('sofi-2027-08-02');
    useStore.getState().setCamera({ mode: 'follow', distance: 12345 });
    expect(useStore.getState().camera.distance).toBe(12345);
  });
  it('setCamera, das die Ansicht nicht beendet (Winkel), lässt den Echtabstand stehen', () => {
    starteEreignis('sofi-2027-08-02');
    const d = useStore.getState().camera.distance;
    useStore.getState().setCamera({ azimuth: 1 });
    expect(useStore.getState().ui.ereignis).not.toBeNull();
    expect(useStore.getState().camera.distance).toBe(d);
  });
  it('toShareable und lesbarer Link tragen den Abstand des eigenen Maßstabs', () => {
    starteEreignis('sofi-2027-08-02');
    const s = useStore.getState();
    const distanz = (toShareable(s).camera as { distance?: number } | undefined)?.distance;
    // Der Abstand des Fokus weicht vom Standard (8e8) ab, steht also im Patch.
    expect(distanz).toBe(eigen());
    expect(kameraOhneEreignis(s).distance).toBe(eigen());
    expect(encodePatch(toShareable(s))).toBe(encodePatch(toShareable({ ...s, ui: { ...s.ui, ereignis: null }, time: zeitOhneEreignis(s), camera: { ...s.camera, distance: eigen() } })));
    const link = lesbarerLink(s, { origin: 'https://orrery3d.de', pathname: '/' });
    const p = link.split('p=')[1]!;
    const json = JSON.parse(atob(p.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (p.length % 4)) % 4))) as { camera?: { distance?: number } };
    expect(json.camera?.distance).toBe(eigen());
    // Zustand selbst bleibt unverändert (Ansicht läuft weiter).
    expect(useStore.getState().ui.ereignis).not.toBeNull();
    expect(useStore.getState().camera.distance).toBeLessThan(radiusImSchaubild());
  });
});

describe('Tempo beim Verlassen der Ereignisansicht', () => {
  const tempo = (): number => useStore.getState().time.rateDaysPerSec;
  it('kehrt zu dem von davor zurück, auch nach einem zweiten Ereignis', () => {
    useStore.getState().setTime({ rateDaysPerSec: 3 });
    starteEreignis('sofi-2027-08-02');
    starteEreignis('mofi-2026-03-03');
    expect(tempo()).not.toBe(3);
    beendeEreignis();
    expect(tempo()).toBe(3);
  });
  it('gilt auch, wenn ein anderes Ziel die Ansicht beendet', () => {
    useStore.getState().setTime({ rateDaysPerSec: 3 });
    starteEreignis('sofi-2027-08-02');
    useStore.getState().setCamera({ targetId: 'mars' });
    expect(tempo()).toBe(3);
  });
  it('ist nach einem Link Echtzeit', () => {
    starteEreignis('sofi-2027-08-02', { ausLink: true });
    beendeEreignis();
    expect(tempo()).toBeCloseTo(1 / 86400, 12);
  });
});
