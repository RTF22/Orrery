// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { QUER_ABFRAGE, SCHMAL_ABFRAGE } from './info/konstanten';
import { useWerkzeug } from './werkzeug';
import { blendeSofort, useBlende } from './blende';
import { starteEreignis } from './ereignisse/ablauf';
import { useInfoWahl } from './info/infoWahl';
import {
  fahreZu, fahreZuSystem, fahrtAbbrechen, fahrtLaeuft, fokusAbstand, systemAbstand, FAHRT_MS,
  SYSTEM_RAND, DRAUFSICHT_ELEVATION,
} from './kamerafahrt';
import { ankunftsWinkel } from '../store/ankunft';
import { useStore, DEFAULT_STATE } from '../store';
import { bodyIndex } from '../data';
import { systemRadiusKm } from '../render/camera/cinema';
import { KAMERA_FOV_GRAD } from '../render/renderer';
import { noteUserInput, resumeIfIdle, startCinema, stopCinema } from './cinemaControl';
import { SCALE_PRESETS, scaledPositionAt } from '../sim/scale';
import { laenge, minus, plus } from '../render/camera/flug';
import { createCameraController, letztePose } from '../render/camera/controller';
import { PerspectiveCamera } from 'three';
import type { GezeigtePose } from '../render/camera/flug';

/** Handgesteuerte Uhr und Bildplanung, damit die Fahrt ohne Timer prüfbar ist. */
function planer(): { optionen: Parameters<typeof fahreZu>[1]; vor(ms: number): void } {
  let ms = 0;
  let naechster: (() => void) | null = null;
  return {
    optionen: {
      jetzt: () => ms,
      anfordern: (schritt) => { naechster = schritt; return 1; },
      abbrechen: () => { naechster = null; },
    },
    vor(delta) {
      ms += delta;
      const s = naechster;
      naechster = null;
      s?.();
    },
  };
}

beforeEach(() => {
  fahrtAbbrechen();
  useStore.getState().replaceAll(structuredClone(DEFAULT_STATE));
});

describe('fahreZu', () => {
  it('setzt das Ziel sofort und gleitet den Abstand in 1,5 s logarithmisch ans Ziel', () => {
    const p = planer();
    useStore.getState().setCamera({ distance: 1e9 });
    fahreZu('saturn', p.optionen);
    const s = useStore.getState();
    expect(s.camera.targetId).toBe('saturn');
    expect(s.camera.mode).toBe('attached');
    expect(s.camera.freezeJd).toBeNull();
    expect(fahrtLaeuft()).toBe(true);
    const ziel = fokusAbstand(bodyIndex.saturn!, s.scale);
    const werte: number[] = [];
    for (let i = 0; i < 6; i += 1) {
      p.vor(FAHRT_MS / 5);
      werte.push(useStore.getState().camera.distance);
    }
    for (let i = 1; i < werte.length; i += 1) expect(werte[i]!).toBeLessThanOrEqual(werte[i - 1]!);
    expect(useStore.getState().camera.distance).toBeCloseTo(ziel, 6);
    expect(fahrtLaeuft()).toBe(false);
  });

  it('bricht bei einer Nutzereingabe ab und bleibt stehen', () => {
    const p = planer();
    useStore.getState().setCamera({ distance: 1e9 });
    fahreZu('earth', p.optionen);
    p.vor(FAHRT_MS / 3);
    const mitte = useStore.getState().camera.distance;
    window.dispatchEvent(new Event('wheel'));
    expect(fahrtLaeuft()).toBe(false);
    p.vor(FAHRT_MS);
    expect(useStore.getState().camera.distance).toBe(mitte);
  });

  it('ersetzt eine laufende Fahrt und beendet ein laufendes Kino', () => {
    const p = planer();
    useStore.getState().setCinema({ running: true });
    useStore.getState().setCamera({ mode: 'cinema' });
    fahreZu('earth', p.optionen);
    expect(useStore.getState().cinema.running).toBe(false);
    expect(useStore.getState().camera.mode).toBe('attached');
    fahreZu('moon', p.optionen);
    expect(useStore.getState().camera.targetId).toBe('moon');
    p.vor(FAHRT_MS + 1);
    expect(useStore.getState().camera.distance).toBeCloseTo(fokusAbstand(bodyIndex.moon!, useStore.getState().scale), 6);
  });

  it('ignoriert unbekannte Körper', () => {
    const vorher = useStore.getState().camera;
    fahreZu('vulcan', planer().optionen);
    expect(useStore.getState().camera).toEqual(vorher);
    expect(fahrtLaeuft()).toBe(false);
  });

  it.each([['zur Sonne', 'sun', 'earth'], ['zum schon gewählten Ziel', 'mars', 'mars']])(
    'lässt Azimut und Elevation auf der Fahrt %s stehen', (_, id, vorher) => {
      const p = planer();
      useStore.getState().setCamera({ mode: 'attached', targetId: vorher, azimuth: 1.1, elevation: 1.3 });
      fahreZu(id, p.optionen);
      p.vor(FAHRT_MS / 2);
      p.vor(FAHRT_MS);
      expect(useStore.getState().camera.azimuth).toBe(1.1);
      expect(useStore.getState().camera.elevation).toBe(1.3);
    },
  );

  it('heftet auch aus der Verfolgung an', () => {
    useStore.getState().setCamera({ mode: 'follow', freezeJd: 2451000 });
    fahreZu('mars', planer().optionen);
    const { camera } = useStore.getState();
    expect(camera.mode).toBe('attached');
    expect(camera.freezeJd).toBeNull();
  });

  it('beendet ein durch Eingabe angehaltenes Kino, das danach nicht wieder anläuft', () => {
    useStore.getState().setCinema({ running: true, pauseOnInput: true });
    useStore.getState().setCamera({ mode: 'cinema' });
    noteUserInput();
    expect(useStore.getState().cinema.running).toBe(false);
    fahreZu('mars', planer().optionen);
    expect(useStore.getState().camera.mode).toBe('attached');
    expect(useStore.getState().camera.targetId).toBe('mars');
    resumeIfIdle(Date.now() + 1e9);
    expect(useStore.getState().cinema.running).toBe(false);
  });

  it('verwirft ein gewähltes Thema, auch wenn das Ziel gleich bleibt', () => {
    useStore.getState().setInfo({ thema: 'sonnensystem' });
    fahreZu('sun', planer().optionen);
    expect(useStore.getState().camera.targetId).toBe('sun');
    expect(useStore.getState().ui.info.thema).toBeNull();
  });
});

describe('Ankunft auf der beleuchteten Seite', () => {
  const ohneUmlauf = (w: number): number => Math.atan2(Math.sin(w), Math.cos(w));

  it.each(Object.entries(SCALE_PRESETS))('ankunftsWinkel steht 0,7 rad neben der Sonnenrichtung (%s)', (_, scale) => {
    const jd = 2461397.25;
    for (const id of ['earth', 'saturn', 'titan', 'pluto']) {
      const p = scaledPositionAt(id, bodyIndex, jd, scale);
      const l = Math.hypot(p.x, p.y);
      const { azimuth } = ankunftsWinkel(id, jd, scale, 0.2);
      // Skalar- und Kreuzprodukt mit der Richtung zur Sonne (−p) in der Ebene.
      const skalar = (-p.x * Math.cos(azimuth) - p.y * Math.sin(azimuth)) / l;
      const quer = (-p.x * Math.sin(azimuth) + p.y * Math.cos(azimuth)) / l;
      expect(Math.abs(skalar - Math.cos(0.7))).toBeLessThan(1e-9);
      expect(Math.abs(quer - Math.sin(0.7))).toBeLessThan(1e-9);
    }
  });

  it('begrenzt die Elevation auf 0,12 bis 0,4', () => {
    const { time, scale } = useStore.getState();
    const e = (elevation: number) => ankunftsWinkel('mars', time.jd, scale, elevation).elevation;
    expect([e(-1), e(0.3), e(Math.PI / 2)]).toEqual([0.12, 0.3, 0.4]);
  });

  it('beginnt am alten Blickwinkel und dreht sich auf dem kürzeren Weg stetig hinein', () => {
    const { time, scale } = useStore.getState();
    const ziel = ankunftsWinkel('saturn', time.jd, scale, 1.2);
    // Drei Umdrehungen weiter und 170° daneben: Der kurze Weg führt zurück.
    const von = ziel.azimuth + 6 * Math.PI + 2.967;
    useStore.getState().setCamera({ azimuth: von, elevation: 1.2 });
    const p = planer();
    fahreZu('saturn', p.optionen);
    expect(useStore.getState().camera).toMatchObject({ azimuth: von, elevation: 1.2 });
    let vorher = von;
    for (let i = 0; i < 100; i += 1) {
      p.vor(FAHRT_MS / 99);
      const { azimuth } = useStore.getState().camera;
      expect(azimuth).toBeLessThanOrEqual(vorher);
      expect(vorher - azimuth).toBeLessThan(0.1);
      vorher = azimuth;
    }
    expect(von - vorher).toBeCloseTo(2.967, 9);
    expect(ohneUmlauf(vorher - ziel.azimuth)).toBeCloseTo(0, 9);
    expect(useStore.getState().camera.elevation).toBeCloseTo(0.4, 9);
  });

  it('eine Eingabe bricht auch das Hineindrehen ab', () => {
    const p = planer();
    fahreZu('jupiter', p.optionen);
    p.vor(FAHRT_MS / 2);
    const { azimuth, elevation } = useStore.getState().camera;
    window.dispatchEvent(new Event('pointerdown'));
    p.vor(FAHRT_MS);
    expect(useStore.getState().camera).toMatchObject({ azimuth, elevation });
  });

  const aufTagseite = (id: string): void => {
    const { camera, scale, time } = useStore.getState();
    const ziel = ankunftsWinkel(id, time.jd, scale, camera.elevation);
    expect(camera.targetId).toBe(id);
    expect(ohneUmlauf(camera.azimuth - ziel.azimuth)).toBeCloseTo(0, 9);
    expect(camera.elevation).toBeCloseTo(ziel.elevation, 9);
  };
  const druck = () => { window.dispatchEvent(new Event('pointerdown')); };

  it('ein zweiter Klick während der Fahrt führt weiter auf die Tagseite', () => {
    const p = planer();
    fahreZu('mars', p.optionen);
    p.vor(200);
    druck();
    fahreZu('mars', p.optionen);
    // Und noch einer, bevor das erste Bild kommt.
    druck();
    fahreZu('mars', p.optionen);
    p.vor(FAHRT_MS + 1);
    aufTagseite('mars');
  });

  it('nach eigener Drehung behält der zweite Klick den Blickwinkel', () => {
    const p = planer();
    fahreZu('mars', p.optionen);
    p.vor(200);
    druck();
    const { camera, setCamera } = useStore.getState();
    setCamera({ azimuth: camera.azimuth + 0.01 });
    fahreZu('mars', p.optionen);
    p.vor(FAHRT_MS + 1);
    expect(useStore.getState().camera.azimuth).toBe(camera.azimuth + 0.01);
    // Eine beendete Fahrt hinterlässt nichts zum Fortsetzen.
    fahreZu('mars', p.optionen);
    p.vor(FAHRT_MS + 1);
    expect(useStore.getState().camera.azimuth).toBe(camera.azimuth + 0.01);
  });

  it('setzt auch nach Kino und Rückkehr fort', () => {
    const p = planer();
    fahreZu('mars', p.optionen);
    p.vor(200);
    window.dispatchEvent(new Event('keydown'));
    startCinema();
    stopCinema();
    expect(useStore.getState().camera).toMatchObject({ targetId: 'mars', mode: 'attached' });
    fahreZu('mars', p.optionen);
    p.vor(FAHRT_MS + 1);
    aufTagseite('mars');
  });

  it('führt aus dem Kino auch zum vorher gewählten Ziel auf die Tagseite', () => {
    const p = planer();
    useStore.getState().setCamera({ mode: 'attached', targetId: 'mars', azimuth: 1.1, elevation: 0.2 });
    startCinema();
    fahreZu('mars', p.optionen);
    p.vor(FAHRT_MS + 1);
    aufTagseite('mars');
  });

  it.each(['free', 'follow'] as const)('ebenso aus dem Modus %s', (mode) => {
    const p = planer();
    useStore.getState().setCamera({ mode, targetId: 'mars', azimuth: 1.1, elevation: 0.2 });
    fahreZu('mars', p.optionen);
    p.vor(FAHRT_MS + 1);
    aufTagseite('mars');
  });

  it('aus dem Flug beginnt die Drehung zum gleichen Ziel an der gezeigten Lage', () => {
    const p = planer();
    const { time, scale } = useStore.getState();
    const mars = scaledPositionAt('mars', bodyIndex, time.jd, scale);
    const pose: GezeigtePose = { positionKm: plus(mars, { x: 0, y: 3e6, z: 0 }), blick: { x: 0, y: -1, z: 0 }, jd: time.jd };
    useStore.getState().setCamera({ mode: 'fly', targetId: 'mars', azimuth: 1.1 });
    fahreZu('mars', { ...p.optionen, pose: () => pose });
    expect(useStore.getState().camera.azimuth).toBeCloseTo(Math.PI / 2, 9);
    p.vor(FAHRT_MS + 1);
    aufTagseite('mars');
  });

  it('aus dem Himmel zur Erde, die schon Ziel ist', () => {
    const p = planer();
    useStore.getState().setCamera({ mode: 'geozentrisch', targetId: 'earth', azimuth: 1.1, elevation: 0.2 });
    fahreZu('earth', p.optionen);
    p.vor(FAHRT_MS + 1);
    aufTagseite('earth');
  });

  it('behält den beim Losfahren bestimmten Winkel, auch wenn die Zeit rast', () => {
    const p = planer();
    const { time, scale } = useStore.getState();
    const ziel = ankunftsWinkel('mercury', time.jd, scale, 0.3);
    fahreZu('mercury', p.optionen);
    useStore.getState().setTime({ jd: time.jd + 20 });
    p.vor(FAHRT_MS + 1);
    expect(ohneUmlauf(useStore.getState().camera.azimuth - ziel.azimuth)).toBeCloseTo(0, 9);
  });

  it('die gezeigte Kamera springt auch bei halber Drehung nicht und bleibt außerhalb des Körpers', () => {
    const p = planer();
    const { time, scale } = useStore.getState();
    const ende = ankunftsWinkel('jupiter', time.jd, scale, 0.2);
    const nah = fokusAbstand(bodyIndex.jupiter!, scale);
    useStore.getState().setCamera({ targetId: 'io', mode: 'attached', distance: nah, azimuth: ende.azimuth + 3.1, elevation: 0.2 });
    const regler = createCameraController(new PerspectiveCamera());
    const bild = () => {
      const s = useStore.getState();
      return regler.update(s, s.time.jd, 1 / 60, s.scale);
    };
    // 10 s an der Ausgangslage, dann ist die Dämpfung abgeklungen.
    for (let i = 0; i < 600; i += 1) bild();
    let vorher = letztePose()!.positionKm;
    fahreZu('jupiter', p.optionen);
    const mitte = scaledPositionAt('jupiter', bodyIndex, time.jd, scale);
    const schritte: number[] = [];
    let naechster = Infinity;
    for (let i = 0; i < 240; i += 1) {
      p.vor(1000 / 60);
      const lage = bild();
      schritte.push(laenge(minus(lage, vorher)));
      naechster = Math.min(naechster, laenge(minus(lage, mitte)));
      vorher = lage;
    }
    const spruenge = schritte.map((s, i) => Math.abs(s - (schritte[i - 1] ?? 0)));
    // Je Bild ändert sich der Schritt höchstens um 2 % des Endabstands.
    expect(Math.max(...spruenge) / nah).toBeLessThan(0.02);
    expect(naechster / nah).toBeGreaterThan(1.5 / 8);
  });
});

describe('systemAbstand', () => {
  const halbesSichtfeld = Math.tan((KAMERA_FOV_GRAD * Math.PI) / 360);

  it('passt im Querformat die Bahn des äußersten Planeten mit Rand in die halbe Bildhöhe', () => {
    const { time, scale } = useStore.getState();
    const halbeHoehe = systemAbstand(time.jd, scale, 16 / 9) * halbesSichtfeld;
    expect(halbeHoehe / systemRadiusKm(time.jd, scale)).toBeCloseTo(SYSTEM_RAND, 9);
  });

  it('rückt im Hochformat weiter weg, damit die Breite reicht', () => {
    const { time, scale } = useStore.getState();
    expect(systemAbstand(time.jd, scale, 0.5) / systemAbstand(time.jd, scale, 1)).toBeCloseTo(2, 9);
  });

  it('behandelt ein unbrauchbares Seitenverhältnis wie Querformat', () => {
    const { time, scale } = useStore.getState();
    expect(systemAbstand(time.jd, scale, 0)).toBe(systemAbstand(time.jd, scale, 1));
    expect(systemAbstand(time.jd, scale, Number.NaN)).toBe(systemAbstand(time.jd, scale, 1));
  });
});

describe('fahreZuSystem', () => {
  it('fährt zur Sonne und gleitet in die Draufsicht mit dem Abstand der Systemschau', () => {
    const p = planer();
    useStore.getState().setCamera({ targetId: 'saturn', distance: 1e6, azimuth: 1.1, elevation: 0.3 });
    fahreZuSystem(p.optionen);
    const s = useStore.getState();
    expect(s.camera.targetId).toBe('sun');
    expect(s.camera.mode).toBe('attached');
    expect(s.camera.freezeJd).toBeNull();

    p.vor(FAHRT_MS / 2);
    const mitte = useStore.getState().camera.elevation;
    expect(mitte).toBeGreaterThan(0.3);
    expect(mitte).toBeLessThan(DRAUFSICHT_ELEVATION);

    p.vor(FAHRT_MS);
    const { camera, scale, time } = useStore.getState();
    expect(camera.elevation).toBeCloseTo(DRAUFSICHT_ELEVATION, 9);
    expect(camera.azimuth).toBe(1.1);
    const seiten = window.innerWidth / window.innerHeight;
    expect(camera.distance / systemAbstand(time.jd, scale, seiten)).toBeCloseTo(1, 9);
    expect(fahrtLaeuft()).toBe(false);
  });

  describe('mit offen gehaltenem Infotext', () => {
    const abstandZu = (breite: number, hoehe: number): number => {
      const { camera, scale, time } = useStore.getState();
      return camera.distance / systemAbstand(time.jd, scale, Math.min(breite, hoehe) / window.innerHeight);
    };
    beforeEach(() => { useStore.getState().setUi({ panels: { info: true }, info: { ...DEFAULT_STATE.ui.info, breiteRem: 24 } }); });
    afterEach(() => { vi.unstubAllGlobals(); useWerkzeug.getState().schliessen(); });
    // 24 rem und der Rand von 18 px sind belegt.
    const frei = window.innerWidth - 24 * 16 - 18;

    it('passt das System in die freie Fläche', () => {
      const p = planer();
      fahreZuSystem(p.optionen);
      p.vor(FAHRT_MS);
      expect(frei).toBeLessThan(window.innerHeight);
      expect(abstandZu(frei, window.innerHeight)).toBeCloseTo(1, 9);
    });

    it('auch aus dem Kino, das das Bild noch nicht verschiebt', () => {
      const p = planer();
      startCinema();
      fahreZuSystem(p.optionen);
      p.vor(FAHRT_MS);
      expect(abstandZu(frei, window.innerHeight)).toBeCloseTo(1, 9);
    });

    it('bei ausgeblendeter Oberfläche ins ganze Fenster', () => {
      const p = planer();
      useStore.getState().setUi({ hidden: true });
      fahreZuSystem(p.optionen);
      p.vor(FAHRT_MS);
      expect(abstandZu(window.innerWidth, window.innerHeight)).toBeCloseTo(1, 9);
    });

    it.each([
      ['unten', false, () => [window.innerWidth, window.innerHeight * 0.54 - 62]],
      ['links', true, () => [window.innerWidth - 384, window.innerHeight]],
    ] as const)('neben dem Bogen %s', (_lage, quer, flaeche) => {
      vi.stubGlobal('matchMedia', (a: string) => ({ matches: a === SCHMAL_ABFRAGE || (quer && a === QUER_ABFRAGE) }));
      useWerkzeug.getState().kippenInfo();
      const p = planer();
      fahreZuSystem(p.optionen);
      p.vor(FAHRT_MS);
      const [b, h] = flaeche() as [number, number];
      expect(abstandZu(b, h)).toBeCloseTo(1, 9);
    });
  });

  it('beendet ein laufendes Kino', () => {
    useStore.getState().setCinema({ running: true });
    useStore.getState().setCamera({ mode: 'cinema' });
    fahreZuSystem(planer().optionen);
    expect(useStore.getState().cinema.running).toBe(false);
    expect(useStore.getState().camera.targetId).toBe('sun');
  });

  it('setzt das Thema Sonnensystem im selben Zug wie das Ziel', () => {
    useStore.getState().setCamera({ targetId: 'saturn' });
    useStore.getState().setInfo({ thema: 'ringe' });
    const zuege: Array<[string, string | null]> = [];
    const abbestellen = useStore.subscribe((s) => { zuege.push([s.camera.targetId, s.ui.info.thema]); });
    fahreZuSystem(planer().optionen);
    abbestellen();
    expect(useStore.getState().ui.info.thema).toBe('sonnensystem');
    // Kein Zwischenstand, in dem das Ziel schon Sonne ist, das Thema aber noch fehlt.
    expect(zuege.filter(([ziel, thema]) => ziel === 'sun' && thema !== 'sonnensystem')).toEqual([]);
  });
});

describe('Fahrt aus dem Flug', () => {
  it('beginnt an der gezeigten Lage statt beim Kugelabstand von vor dem Flug', () => {
    const p = planer();
    const { time, scale } = useStore.getState();
    const mars = scaledPositionAt('mars', bodyIndex, time.jd, scale);
    const pose: GezeigtePose = { positionKm: plus(mars, { x: 0, y: 3e6, z: 0 }), blick: { x: 0, y: -1, z: 0 }, jd: time.jd };
    useStore.getState().setCamera({ mode: 'fly', distance: 1e9 });
    fahreZu('mars', { ...p.optionen, pose: () => pose });
    const { camera } = useStore.getState();
    expect(camera.mode).toBe('attached');
    expect(camera.distance).toBeCloseTo(3e6, 3);
    expect(camera.azimuth).toBeCloseTo(Math.PI / 2, 9);
    expect(camera.elevation).toBeCloseTo(0, 9);
    for (let i = 0; i < 6; i += 1) p.vor(FAHRT_MS / 5);
    expect(useStore.getState().camera.distance).toBeCloseTo(fokusAbstand(bodyIndex.mars!, scale), 6);
  });

  it('beginnt auch die Draufsicht aus dem Flug an der gezeigten Lage', () => {
    const p = planer();
    const pose: GezeigtePose = { positionKm: { x: 2e8, y: 0, z: 0 }, blick: { x: -1, y: 0, z: 0 }, jd: useStore.getState().time.jd };
    useStore.getState().setCamera({ mode: 'fly', distance: 1e12 });
    fahreZuSystem({ ...p.optionen, pose: () => pose });
    expect(useStore.getState().camera.targetId).toBe('sun');
    expect(useStore.getState().camera.distance).toBeCloseTo(2e8, 0);
  });
});

describe('fahreZu und die Ereignisansicht', () => {
  it.each<[string, () => void, string]>([
    ['neuer Körper', () => { fahreZu('mars'); }, 'mars'],
    ['ganzes System', () => { fahreZuSystem(); }, 'sun'],
  ])('%s: beendet sie im Dunkeln samt Zentrallinie, die Kamera ist schon da', (_, tu, ziel) => {
    starteEreignis('sofi-2027-08-02');
    const vorher = useStore.getState();
    useInfoWahl.setState({ gewaehlt: false });
    tu();
    expect(useStore.getState()).toBe(vorher);
    expect(useInfoWahl.getState().gewaehlt).toBe(false);
    blendeSofort();
    const { camera, ui, scale, time } = useStore.getState();
    expect(ui).toMatchObject({ ereignis: null, zentrallinie: false });
    expect(camera).toMatchObject({ mode: 'attached', targetId: ziel });
    expect(useInfoWahl.getState().gewaehlt).toBe(ziel === 'mars');
    if (ziel === 'mars') {
      expect(camera.distance).toBeCloseTo(fokusAbstand(bodyIndex.mars!, scale), 0);
      const { azimuth, elevation } = ankunftsWinkel('mars', time.jd, scale, vorher.camera.elevation);
      const quer = Math.cos(camera.azimuth - azimuth);
      expect(quer).toBeCloseTo(1, 9);
      if (elevation !== undefined) expect(camera.elevation).toBeCloseTo(elevation, 9);
    }
  });

  it.each([['sofi-2026-08-12', 'earth'], ['mofi-2026-03-03', 'moon']])('%s: Der Zielkörper %s bewegt aus dem All nichts und öffnet später keinen Text', (kennung, id) => {
    starteEreignis(kennung);
    const { camera, time, ui, setUi } = useStore.getState();
    setUi({ ereignis: { ...ui.ereignis!, ansicht: 'all' } });
    expect(camera.targetId).toBe(id);
    useInfoWahl.setState({ gewaehlt: false });
    fahreZu(id);
    expect(useBlende.getState().phase).toBe('aus');
    expect(useStore.getState().camera).toBe(camera);
    expect(useStore.getState().time).toBe(time);
    expect(useStore.getState().ui.ereignis?.kennung).toBe(kennung);
    expect(useInfoWahl.getState().gewaehlt).toBe(false);
  });

  it('lässt sie bei gleichem Ziel und Modus stehen', () => {
    useStore.getState().setCamera({ mode: 'attached', targetId: 'mars' });
    useStore.getState().setUi({ ereignis: { kennung: 'sofi-2027-08-02', stopJd: null, ansicht: 'all', blick: null, tempoDavor: 1 }, zentrallinie: true });
    fahreZu('mars', planer().optionen);
    expect(useStore.getState().ui.ereignis).not.toBeNull();
    expect(useStore.getState().ui.zentrallinie).toBe(true);
    fahrtAbbrechen();
  });
});

describe('fahreZu im Himmelsmodus', () => {
  it('richtet den Blick aus, statt zu fahren', () => {
    useStore.getState().setCamera({ mode: 'geozentrisch' });
    fahreZu('saturn');
    const { camera } = useStore.getState();
    expect(camera.mode).toBe('geozentrisch');
    expect(camera.targetId).toBe('saturn');
    expect(fahrtLaeuft()).toBe(false);
  });

  it('verlässt ihn beim Klick auf die Erde', () => {
    useStore.getState().setCamera({ mode: 'geozentrisch' });
    fahreZu('earth');
    expect(useStore.getState().camera.mode).toBe('attached');
    fahrtAbbrechen();
  });

  it('verlässt ihn mit der Systemfahrt (Pad-B, Wurzelzeile)', () => {
    useStore.getState().setCamera({ mode: 'geozentrisch' });
    fahreZuSystem();
    expect(useStore.getState().camera.mode).toBe('attached');
    fahrtAbbrechen();
  });
});
