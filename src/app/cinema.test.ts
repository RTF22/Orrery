import { describe, it, expect } from 'vitest';
import { advanceCinema, tickCinema, szenenBeginn, sprungZiel } from './cinema';
import { DEFAULT_STATE, useStore } from '../store';
import { naechsteMondfinsternis } from '../sim/finsternis';
import { bodyIndex } from '../data/index';
import { J2000, JD_MAX, dateToJd, jdToDate } from '../sim/time';
import { SCENES, type Scene } from '../data/scenes';
import { plannedSceneAt } from '../sim/director';

const basis = { ...DEFAULT_STATE.cinema, running: true };

describe('advanceCinema', () => {
  it('zählt die verstrichene Zeit hoch', () => {
    const nachher = advanceCinema(basis, 0.5);
    expect(nachher.elapsedSec).toBeCloseTo(0.5, 9);
    expect(nachher.nummer).toBe(0);
  });

  it('schaltet nach Ablauf der Szenendauer weiter', () => {
    const dauer = plannedSceneAt(0, SCENES, basis.seed, basis.shuffle).scene.durationSec;
    const nachher = advanceCinema({ ...basis, elapsedSec: dauer - 0.01 }, 0.02);
    expect(nachher.nummer).toBe(1);
    // Der Überhang geht nicht verloren, sonst driftete der Film.
    expect(nachher.elapsedSec).toBeCloseTo(0.01, 6);
  });

  it('überspringt bei einem sehr großen Zeitschritt höchstens eine Szene', () => {
    // Nach einem Tabwechsel kommt ein Riesenschritt an; er darf nicht durch
    // zwanzig Szenen springen.
    const nachher = advanceCinema(basis, 3600);
    expect(nachher.nummer).toBe(1);
  });

  it('rührt nichts an, solange der Kino-Modus aus ist', () => {
    const aus = { ...basis, running: false };
    expect(advanceCinema(aus, 5)).toEqual(aus);
  });

  it('schreibt beim Wechsel die normalisierte Nummer zurück, nicht die alte plus eins', () => {
    // 2,5 normalisiert auf die Szene 2 (plannedSceneAt rundet ab); ohne den
    // Fix liefe 2,5 + 1 = 3,5 unnormalisiert weiter.
    const dauerZwei = plannedSceneAt(2, SCENES, basis.seed, basis.shuffle).scene.durationSec;
    const ausBruch = advanceCinema({ ...basis, nummer: 2.5, elapsedSec: dauerZwei - 0.01 }, 0.02);
    expect(ausBruch.nummer).toBe(3);

    // −3 normalisiert auf die Szene 0 (Math.max(0, …)); ohne den Fix bliebe
    // die Nummer negativ (−3 + 1 = −2).
    const dauerNull = plannedSceneAt(0, SCENES, basis.seed, basis.shuffle).scene.durationSec;
    const ausNegativ = advanceCinema({ ...basis, nummer: -3, elapsedSec: dauerNull - 0.01 }, 0.02);
    expect(ausNegativ.nummer).toBe(1);
  });
});

describe('tickCinema — Zeitraffer', () => {
  const stelle = (id: string, tempo: number, rateDaysPerSec: number): void => {
    useStore.setState({
      cinema: { ...basis, nummer: SCENES.findIndex((s) => s.id === id), elapsedSec: 0, shuffle: false, tempo },
      time: { ...DEFAULT_STATE.time, rateDaysPerSec },
    });
  };

  it.each([1, 365.25, -100])('gibt vom ersten Bild an das Tempo der Szene vor, gleich was vorher lief (%s Tage/s)', (vorher) => {
    stelle('systemblick', 1, vorher);
    tickCinema(0.016);
    expect(useStore.getState().time.rateDaysPerSec).toBe(30);
  });

  it('nimmt beim Wechsel nichts vom Tempo der vorigen Szene mit', () => {
    stelle('systemblick', 1, 30);
    useStore.getState().setCinema({ elapsedSec: 59.99 });
    tickCinema(0.02);
    expect(useStore.getState().time.rateDaysPerSec).toBe(SCENES.find((s) => s.id === 'merkurjagd')!.timeRateDaysPerSec);
  });

  it('rechnet den eingestellten Faktor ein', () => {
    stelle('systemblick', 0.5, 1);
    tickCinema(0.016);
    expect(useStore.getState().time.rateDaysPerSec).toBe(15);
  });

  it('zeigt die Finsternis auch nach einem Start mit einem Jahr je Sekunde ganz', () => {
    stelle('mondfinsternis', 1, 365.25);
    const f = naechsteMondfinsternis(bodyIndex, J2000)!;
    // Wie in der Schleife: erst die Uhr, dann das Kino; das erste Bild stellt den Sprung.
    tickCinema(0.05);
    for (let i = 0; i < 40; i++) {
      const { time } = useStore.getState();
      useStore.getState().setTime({ jd: time.jd + time.rateDaysPerSec * 0.05 });
      tickCinema(0.05);
    }
    expect(useStore.getState().time.jd).toBeLessThan(f.eintrittJd);
  });
});

describe('szenenBeginn', () => {
  const basis = { ...DEFAULT_STATE.cinema, running: true, nummer: 3, elapsedSec: 12 };

  it('erkennt den Nummernwechsel', () => {
    expect(szenenBeginn(basis, { ...basis, nummer: 4, elapsedSec: 0.2 })).toBe(true);
  });

  it('erkennt den frischen Start: elapsedSec war 0', () => {
    // startCinema und nextScene setzen elapsedSec auf 0 — auch ohne
    // Nummernwechsel beginnt damit eine Szene.
    expect(szenenBeginn({ ...basis, elapsedSec: 0 }, { ...basis, elapsedSec: 0.016 })).toBe(true);
  });

  it('zählt einen laufenden Tick und den Wiederanlauf nach Ruhe nicht als Beginn', () => {
    // resumeIfIdle lässt elapsedSec stehen: kein zweiter Sprung mitten in der Szene.
    expect(szenenBeginn(basis, { ...basis, elapsedSec: 12.016 })).toBe(false);
  });
});

describe('tickCinema — Zeitsprung auf die nächste Mondfinsternis', () => {
  const indexMondfinsternis = SCENES.findIndex((s) => s.id === 'mondfinsternis');

  /** Stellt das Kino so, dass der nächste Tick auf die Szene `nummer` wechselt. */
  function kinoVorSzene(nummer: number, jd: number): void {
    const vorige = SCENES[nummer - 1]!;
    useStore.setState({
      cinema: {
        ...DEFAULT_STATE.cinema,
        running: true, nummer: nummer - 1,
        elapsedSec: vorige.durationSec + 1, seed: 1, shuffle: false,
      },
      time: { ...DEFAULT_STATE.time, jd },
    });
  }

  it('setzt die Zeit beim Wechsel auf die Szene kurz vor den Eintritt', () => {
    kinoVorSzene(indexMondfinsternis, J2000);
    tickCinema(0.016);

    const f = naechsteMondfinsternis(bodyIndex, J2000)!;
    expect(f).not.toBeNull();
    const erwartet = f.eintrittJd - 0.1 * (f.austrittJd - f.eintrittJd);

    const nachher = useStore.getState();
    expect(nachher.cinema.nummer).toBe(indexMondfinsternis);
    expect(nachher.time.jd).toBeCloseTo(erwartet, 9);
    // Die Finsternis vom 21.01.2000 — die Zeit landet also im Januar 2000,
    // nicht beim Startwert J2000 (jd 2451545).
    expect(nachher.time.jd).toBeGreaterThan(2451560);
    expect(nachher.time.jd).toBeLessThan(2451570);
  });

  it('lässt die Zeit beim Wechsel auf eine Szene ohne zeitpunkt stehen', () => {
    // Gegenprobe: Nur Szenen mit `zeitpunkt` springen. Der Zeitraffer selbst
    // läuft nicht in tickCinema, `time.jd` bleibt hier also exakt stehen.
    const ohne = SCENES.findIndex((s, i) => i > 0 && s.zeitpunkt === undefined);
    kinoVorSzene(ohne, J2000);
    tickCinema(0.016);

    const nachher = useStore.getState();
    expect(nachher.cinema.nummer).toBe(ohne);
    expect(nachher.time.jd).toBe(J2000);
  });

  it('lässt die Zeit innerhalb der Szene stehen, springt nur beim Wechsel', () => {
    kinoVorSzene(indexMondfinsternis, J2000);
    tickCinema(0.016);
    const gesprungen = useStore.getState().time.jd;

    tickCinema(0.016);
    expect(useStore.getState().cinema.nummer).toBe(indexMondfinsternis);
    expect(useStore.getState().time.jd).toBe(gesprungen);
  });

  it('springt auch, wenn das Kino direkt auf der Finsternis-Szene startet', () => {
    // Playlist-Position 0 oder Neustart auf der Szene: keine Nummernänderung,
    // aber elapsedSec 0 wie nach startCinema.
    useStore.setState({
      cinema: {
        ...DEFAULT_STATE.cinema,
        running: true, nummer: indexMondfinsternis, elapsedSec: 0, seed: 1, shuffle: false,
      },
      time: { ...DEFAULT_STATE.time, jd: J2000 },
    });
    tickCinema(0.016);

    const f = naechsteMondfinsternis(bodyIndex, J2000)!;
    const erwartet = f.eintrittJd - 0.1 * (f.austrittJd - f.eintrittJd);
    expect(useStore.getState().cinema.nummer).toBe(indexMondfinsternis);
    expect(useStore.getState().time.jd).toBeCloseTo(erwartet, 9);
  });

  it('springt nach dem Start nur einmal', () => {
    useStore.setState({
      cinema: {
        ...DEFAULT_STATE.cinema,
        running: true, nummer: indexMondfinsternis, elapsedSec: 0, seed: 1, shuffle: false,
      },
      time: { ...DEFAULT_STATE.time, jd: J2000 },
    });
    tickCinema(0.016);

    // Die Zeit mitten in die Finsternis verstellen: Spränge der zweite Tick
    // erneut, landete er wieder vor dem Eintritt — der Test fiele. Ohne
    // diese Verstellung schriebe ein zweiter Sprung denselben Wert und
    // bliebe unsichtbar.
    const f = naechsteMondfinsternis(bodyIndex, J2000)!;
    const mitten = f.eintrittJd + 0.5 * (f.austrittJd - f.eintrittJd);
    useStore.setState({ time: { ...useStore.getState().time, jd: mitten } });
    tickCinema(0.016);
    expect(useStore.getState().time.jd).toBe(mitten);
  });

  it('bleibt beim Sprung nahe JD_MAX im Zeitbereich', () => {
    // Startwert 60 Tage vor JD_MAX: Die gefundene Finsternis liegt hier
    // nachweislich jenseits von JD_MAX (jdNeu wäre ohne Klemmung größer),
    // die Suche selbst darf über den Zeitbereich hinausreichen. (Mit der
    // Mondreihe nach Meeus liegt die letzte Finsternis vor JD_MAX bei
    // JD 5373408,7; ab 100 Tagen davor trifft die Suche noch sie.)
    const start = JD_MAX - 60;
    kinoVorSzene(indexMondfinsternis, start);

    const f = naechsteMondfinsternis(bodyIndex, start)!;
    expect(f).not.toBeNull();
    const jdNeu = f.eintrittJd - 0.1 * (f.austrittJd - f.eintrittJd);
    expect(jdNeu).toBeGreaterThan(JD_MAX);

    tickCinema(0.016);
    const nachher = useStore.getState();
    expect(nachher.cinema.nummer).toBe(indexMondfinsternis);
    expect(nachher.time.jd).toBe(JD_MAX);
  });
});

describe('sprungZiel', () => {
  const himmel: Scene = {
    id: 'probe-himmel', titleKey: 'scene.probe', targetId: 'mars', path: 'himmel',
    distanceBasis: 'bodyRadius',
    params: { distanceInRadii: 1, elevationDeg: 0, azimuthDeg: 0, azimuthRateDegPerSec: 0 },
    durationSec: 60, timeRateDaysPerSec: 2.7, himmel: { fovDeg: 30, querDeg: 36 }, zeitpunkt: 'naechste-opposition',
    variation: { azimuthDeg: [0, 0], elevationDeg: [0, 0], distanceFactor: [1, 1] },
  };

  it('legt die nächste Opposition in die Mitte der Szene', () => {
    const ziel = sprungZiel(himmel, 2461314.5)!;
    // Opposition 19.02.2027 (JD 2461456,0) minus 30 s · 2,7 Tage/s.
    expect(Math.abs(ziel - (2461456.0 - 81))).toBeLessThan(1);
    // Doppelt so schnell beginnt die Szene doppelt so früh.
    expect(Math.abs(sprungZiel(himmel, 2461114.5, 2)! - (2461456.0 - 162))).toBeLessThan(1);
  });

  it('springt für die Mondfinsternis wie bisher vor den Eintritt', () => {
    const mond = SCENES.find((s) => s.zeitpunkt === 'naechste-mondfinsternis')!;
    const f = naechsteMondfinsternis(bodyIndex, J2000)!;
    expect(sprungZiel(mond, J2000)).toBeCloseTo(f.eintrittJd - 0.1 * (f.austrittJd - f.eintrittJd), 9);
  });

  it('springt bei der Szene Mondfinsternis auf die nächste totale Finsternis', () => {
    const szene = SCENES.find((s) => s.zeitpunkt === 'naechste-mondfinsternis')!;
    // 03.10.2026: Die nächste Mondfinsternis ist partiell (12.01.2028), die nächste totale folgt am 31.12.2028.
    const jd = dateToJd(new Date(Date.UTC(2026, 9, 3)));
    const t0 = performance.now();
    const ziel = sprungZiel(szene, jd)!;
    const dauerMs = performance.now() - t0;
    const f = naechsteMondfinsternis(bodyIndex, ziel)!;
    expect(f.art).toBe('total');
    expect(jdToDate(f.maximumJd).toISOString().slice(0, 10)).toBe('2028-12-31');
    expect(dauerMs).toBeLessThan(1000);
  });

  it('sucht nahe dem Ende des Zeitbereichs begrenzt und ohne Hängen', () => {
    const szene = SCENES.find((s) => s.zeitpunkt === 'naechste-mondfinsternis')!;
    const t0 = performance.now();
    const ziel = sprungZiel(szene, JD_MAX - 5);
    expect(performance.now() - t0).toBeLessThan(2000);
    // Entweder kein Sprung oder ein Ziel (das tickCinema auf JD_MAX klemmt).
    expect(ziel === null || ziel > JD_MAX - 5).toBe(true);
  });

  it('gibt ohne zeitpunkt und ohne Opposition null', () => {
    expect(sprungZiel({ ...himmel, zeitpunkt: undefined }, 2461314.5)).toBeNull();
    expect(sprungZiel({ ...himmel, targetId: 'venus' }, 2461314.5)).toBeNull();
  });
});

describe('Szenen mit festem Termin', () => {
  it('legen ihren Termin aus jeder Zeit und mit jedem Tempo in die Mitte der Szene', () => {
    const saturn = SCENES.find((s) => s.id === 'saturn-2027')!;
    const termin = dateToJd(new Date('2027-10-18T02:12Z'));
    for (const jd of [J2000, termin + 5000]) {
      for (const tempo of [1, 4]) {
        expect(sprungZiel(saturn, jd, tempo)).toBeCloseTo(termin - 22.5 * 0.25 * tempo, 6);
      }
    }
  });
});
