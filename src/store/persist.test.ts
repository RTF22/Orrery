import { J2000, JD_MIN, JD_MAX } from '../sim/time';
import { describe, it, expect } from 'vitest';
import { DEFAULT_STATE } from './index';
import type { AppState } from './types';
import { fromShareable, toShareable } from './serialize';
import {
  filtereProfil, patchFuer, zurueckgesetzt,
  sitzungLesen, sitzungSchreiben, sitzungLoeschen, sitzungMerkenLesen, sitzungMerkenSchreiben,
  SCHLUESSEL_SITZUNG, SCHLUESSEL_MERKEN,
  ansichtErstellen, ansichtAnwenden, ansichtenLesen, ansichtenSchreiben,
  ansichtenExportieren, ansichtenImportieren, freierName, nameBereinigen,
  SCHLUESSEL_ANSICHTEN, EXPORT_FORMAT, NAME_MAX,
} from './persist';
import type { Ablage, Ansicht } from './persist';
import { ablageFake } from '../test/ablageFake';

/** Ein Zustand, der in jedem Zweig vom Standard abweicht. */
const abgewandelt = (): AppState => {
  const s = structuredClone(DEFAULT_STATE);
  s.time.jd = 2461294.5;
  s.time.rateDaysPerSec = -30;
  s.time.paused = true;
  s.scale.sizeScale = 7;
  s.scale.preset = null;
  s.display.orbits = false;
  s.camera.targetId = 'saturn';
  s.camera.mode = 'attached';
  s.cinema.nummer = 3;
  s.cinema.elapsedSec = 12.5;
  s.visible.mercury = false;
  s.quality.tier = 'high';
  s.ui.hidden = true;
  s.ui.panels.display = false;
  s.ui.language = 'en';
  return s;
};

const werfend: Ablage = {
  getItem: () => { throw new Error('gesperrt'); },
  setItem: () => { throw new DOMException('voll', 'QuotaExceededError'); },
  removeItem: () => { throw new Error('gesperrt'); },
};

const HEUTE = 2461396.5;

describe('filtereProfil', () => {
  const patch = toShareable(abgewandelt());

  it('link streicht Qualität und Bedienzustand, behält die Sprache', () => {
    const p = filtereProfil(patch, 'link');
    expect(p.quality).toBeUndefined();
    expect(p.ui).toEqual({ language: 'en' });
    expect(p.time).toEqual(patch.time);
    expect(p.cinema).toEqual(patch.cinema);
  });

  it('link lässt einen leer gewordenen ui-Zweig ganz weg', () => {
    expect(filtereProfil({ ui: { hidden: true, panels: { display: false } } }, 'link')).toEqual({});
  });

  it('sitzung streicht nichts', () => {
    expect(filtereProfil(patch, 'sitzung')).toEqual(patch);
  });

  it('ansicht streicht Zeitpunkt, Pause, Kino, Qualität und Oberfläche, behält die Zeitrate', () => {
    const p = filtereProfil(patch, 'ansicht');
    expect(p.time).toEqual({ rateDaysPerSec: -30 });
    expect(p.cinema).toBeUndefined();
    expect(p.quality).toBeUndefined();
    expect(p.ui).toBeUndefined();
    expect(p.scale).toEqual(patch.scale);
    expect(p.display).toEqual(patch.display);
    expect(p.camera).toEqual(patch.camera);
    expect(p.visible).toEqual(patch.visible);
  });

  it('lässt einen fehlenden Pfad unberührt', () => {
    expect(filtereProfil({ time: { paused: true } }, 'link')).toEqual({ time: { paused: true } });
  });
});

describe('Round-Trip je Profil', () => {
  it('link: alles außer Qualität und Bedienzustand kommt zurück', () => {
    const s = abgewandelt();
    const zurueck = fromShareable(patchFuer(s, 'link'));
    const erwartet = structuredClone(s);
    erwartet.quality = structuredClone(DEFAULT_STATE.quality);
    erwartet.ui.hidden = DEFAULT_STATE.ui.hidden;
    erwartet.ui.panels = structuredClone(DEFAULT_STATE.ui.panels);
    expect(zurueck).toEqual(erwartet);
  });

  it('sitzung: alles kommt zurück', () => {
    const s = abgewandelt();
    expect(fromShareable(patchFuer(s, 'sitzung'))).toEqual(s);
  });
});

describe('zurueckgesetzt', () => {
  it('liefert den Standard mit Sprache und Qualitätsstufe des aktuellen Zustands', () => {
    const z = zurueckgesetzt(abgewandelt(), J2000);
    expect(z.ui.language).toBe('en');
    expect(z.quality.tier).toBe('high');
    expect(z.scale).toEqual(DEFAULT_STATE.scale);
    expect(z.ui.hidden).toBe(false);
    expect(z.visible).toEqual({});
  });

  it('setzt die übergebene Zeit als laufende Uhr', () => {
    const z = zurueckgesetzt(abgewandelt(), HEUTE);
    expect(z.time).toEqual({ ...DEFAULT_STATE.time, jd: HEUTE });
    expect(z.time.paused).toBe(false);
  });

  it('nimmt J2000, wenn die Zeit außerhalb des Zeitbereichs liegt', () => {
    for (const jd of [Number.NaN, JD_MIN - 1, JD_MAX + 1]) {
      expect(zurueckgesetzt(abgewandelt(), jd).time.jd).toBe(J2000);
    }
  });

  it('schaltet die Zentrallinie aus', () => {
    const a = abgewandelt();
    a.ui.zentrallinie = true;
    expect(zurueckgesetzt(a, J2000).ui.zentrallinie).toBe(false);
  });

  it('beendet die Ereignisansicht', () => {
    const a = abgewandelt();
    a.ui.ereignis = { kennung: 'sofi-2027-08-02', stopJd: 5, ansicht: 'all', blick: null, tempoDavor: 1 };
    expect(zurueckgesetzt(a, J2000).ui.ereignis).toBeNull();
  });
});

describe('Sitzung in der Ablage', () => {
  it('schreibt und liest den Patch zurück', () => {
    const a = ablageFake();
    expect(sitzungSchreiben(a, abgewandelt())).toBe(true);
    expect(sitzungLesen(a)).toEqual(toShareable(abgewandelt()));
  });

  it('schreibt die Sprache auch dann, wenn sie dem Standard entspricht', () => {
    // F1: patchFuer bildet nur Abweichungen ab, DEFAULT_STATE.ui.language ist
    // 'de' — ohne den Zusatz in sitzungSchreiben stünde hier gar kein
    // ui.language, und ein englischsprachiger Browser läse beim nächsten
    // Start wieder Englisch.
    const a = ablageFake();
    sitzungSchreiben(a, structuredClone(DEFAULT_STATE));
    const gespeichert = JSON.parse(a.daten.get(SCHLUESSEL_SITZUNG) ?? '{}') as { ui?: { language?: string } };
    expect(gespeichert.ui?.language).toBe('de');
  });

  it('liefert null ohne Eintrag und ohne Ablage', () => {
    expect(sitzungLesen(ablageFake())).toBeNull();
    expect(sitzungLesen(null)).toBeNull();
    expect(sitzungSchreiben(null, abgewandelt())).toBe(false);
  });

  it('ignoriert beschädigtes JSON, ohne es zu löschen', () => {
    const a = ablageFake();
    a.daten.set(SCHLUESSEL_SITZUNG, '{kaputt');
    expect(sitzungLesen(a)).toBeNull();
    expect(a.daten.get(SCHLUESSEL_SITZUNG)).toBe('{kaputt');
  });

  it('prüft gelesene Felder', () => {
    const a = ablageFake();
    a.daten.set(SCHLUESSEL_SITZUNG, '{"ui":{"language":"fr"},"time":{"paused":true}}');
    expect(sitzungLesen(a)).toEqual({ time: { paused: true } });
  });

  it('löscht den Eintrag', () => {
    const a = ablageFake();
    sitzungSchreiben(a, abgewandelt());
    sitzungLoeschen(a);
    expect(a.daten.has(SCHLUESSEL_SITZUNG)).toBe(false);
  });

  it('wirft bei gesperrter oder voller Ablage nicht', () => {
    expect(sitzungLesen(werfend)).toBeNull();
    expect(sitzungSchreiben(werfend, abgewandelt())).toBe(false);
    expect(() => { sitzungLoeschen(werfend); }).not.toThrow();
    expect(sitzungMerkenLesen(werfend)).toBe(true);
    expect(() => { sitzungMerkenSchreiben(werfend, false); }).not.toThrow();
  });
});

describe('Präferenz „Sitzung merken"', () => {
  it('ist ohne Eintrag und ohne Ablage an', () => {
    expect(sitzungMerkenLesen(ablageFake())).toBe(true);
    expect(sitzungMerkenLesen(null)).toBe(true);
  });

  it('aus schreibt „0", an entfernt den Eintrag', () => {
    const a = ablageFake();
    sitzungMerkenSchreiben(a, false);
    expect(a.daten.get(SCHLUESSEL_MERKEN)).toBe('0');
    expect(sitzungMerkenLesen(a)).toBe(false);
    sitzungMerkenSchreiben(a, true);
    expect(a.daten.has(SCHLUESSEL_MERKEN)).toBe(false);
    expect(sitzungMerkenLesen(a)).toBe(true);
  });
});

describe('Ansichten: erstellen und anwenden', () => {
  it('ansichtErstellen nimmt nur das Profil ansicht mit', () => {
    expect(ansichtErstellen('Alles', abgewandelt())).toEqual({
      name: 'Alles',
      state: {
        time: { rateDaysPerSec: -30 },
        scale: { sizeScale: 7, preset: null },
        display: { orbits: false },
        camera: { targetId: 'saturn', mode: 'attached' },
        visible: { mercury: false },
      },
    });
  });

  it('ansichtAnwenden ersetzt die Einstellungen und behält Zeitpunkt, Pause, Kino, Qualität und Oberfläche', () => {
    const aktuell = abgewandelt();
    const ansicht: Ansicht = {
      name: 'Erde',
      state: { scale: { sizeScale: 3, preset: null }, display: { labels: false } },
    };
    const s = ansichtAnwenden(aktuell, ansicht);
    // Aus der Ansicht:
    expect(s.scale.sizeScale).toBe(3);
    expect(s.scale.preset).toBeNull();
    expect(s.display.labels).toBe(false);
    // Nicht in der Ansicht, also Standard — eine Ansicht ersetzt die Einstellungen:
    expect(s.display.orbits).toBe(true);
    expect(s.camera.targetId).toBe('sun');
    expect(s.camera.mode).toBe('free');
    expect(s.visible).toEqual({});
    expect(s.time.rateDaysPerSec).toBe(1);
    // Bleibt vom aktuellen Zustand:
    expect(s.time.jd).toBe(aktuell.time.jd);
    expect(s.time.paused).toBe(true);
    expect(s.cinema).toEqual(aktuell.cinema);
    expect(s.quality.tier).toBe('high');
    expect(s.ui).toEqual(aktuell.ui);
  });

  /** Weicht auch in allem ab, was eine Ansicht nicht mitnimmt. */
  const imBetrieb = (): AppState => {
    const s = abgewandelt();
    s.cinema.running = true;
    s.ton = { modus: 'kino', lautstaerke: 0.3, stumm: true, nurEigene: true };
    s.ui.demoBeiRuhe = false;
    s.ui.info = { niveau: 'hochschule', breiteRem: 40, teilung: 0.3, thema: 'modell' };
    return s;
  };

  it('ansichtAnwenden behält genau Zeitpunkt, Pause, Kino, Qualität, Oberfläche und Ton, alles andere steht auf dem Standard', () => {
    const aktuell = imBetrieb();
    const erwartet = structuredClone(DEFAULT_STATE);
    erwartet.scale.sizeScale = 7;
    erwartet.time.jd = aktuell.time.jd;
    erwartet.time.paused = aktuell.time.paused;
    erwartet.cinema = aktuell.cinema;
    erwartet.quality = aktuell.quality;
    erwartet.ui = aktuell.ui;
    erwartet.ton = aktuell.ton;
    expect(ansichtAnwenden(aktuell, { name: 'Groß', state: { scale: { sizeScale: 7 } } })).toEqual(erwartet);
  });

  it('ansichtAnwenden nimmt aus der Ereignisansicht weder Tempo noch Abstand mit', () => {
    const aktuell = imBetrieb();
    aktuell.ui.zentrallinie = true;
    aktuell.ui.ereignis = { kennung: 'sofi-2027-08-02', stopJd: 2461000.5, ansicht: 'all', blick: null, tempoDavor: 3 };
    aktuell.time.rateDaysPerSec = 0.001;
    aktuell.camera.distance = 12345;
    const ohne = ansichtAnwenden(aktuell, { name: 'Leer', state: {} });
    expect(ohne.ui.ereignis).toBeNull();
    expect(ohne.ui.zentrallinie).toBe(false);
    expect(ohne.time.rateDaysPerSec).toBe(DEFAULT_STATE.time.rateDaysPerSec);
    expect(ohne.camera).toEqual(DEFAULT_STATE.camera);
    const mit = ansichtAnwenden(aktuell, {
      name: 'Eigene', state: { time: { rateDaysPerSec: -5 }, camera: { distance: 4e6 } },
    });
    expect(mit.time.rateDaysPerSec).toBe(-5);
    expect(mit.camera.distance).toBe(4e6);
  });

  it('was das Profil ansicht streicht, kommt beim Anwenden aus dem aktuellen Zustand zurück', () => {
    const aktuell = imBetrieb();
    // Ein neu gestrichener Zweig fällt nur auf, wenn er hier vom Standard abweicht.
    for (const zweig of Object.keys(DEFAULT_STATE) as (keyof AppState)[]) {
      expect(aktuell[zweig], zweig).not.toEqual(DEFAULT_STATE[zweig]);
    }
    expect(aktuell.time.rateDaysPerSec).not.toBe(DEFAULT_STATE.time.rateDaysPerSec);
    expect(ansichtAnwenden(aktuell, ansichtErstellen('x', aktuell))).toEqual(fromShareable(toShareable(aktuell)));
  });

  it('patchFuer für eine Ansicht nennt weder Zeitpunkt, Pause, Kino, Qualität, Oberfläche noch Ton', () => {
    const p = patchFuer(imBetrieb(), 'ansicht');
    for (const zweig of ['cinema', 'quality', 'ui', 'ton']) expect(p).not.toHaveProperty(zweig);
    expect(p.time).toEqual({ rateDaysPerSec: -30 });
  });

  it('ansichtAnwenden beendet die Ereignisansicht und schaltet ui.zentrallinie aus', () => {
    const aktuell = abgewandelt();
    aktuell.ui.zentrallinie = true;
    aktuell.ui.ereignis = { kennung: 'sofi-2027-08-02', stopJd: 2461000.5, ansicht: 'all', blick: null, tempoDavor: 1 };
    const s = ansichtAnwenden(aktuell, { name: 'Erde', state: { display: { labels: false } } });
    expect(s.ui.ereignis).toBeNull();
    expect(s.ui.zentrallinie).toBe(false);
  });

  it('übernimmt den Kameramodus „Kino" aus einer Ansicht als „frei", andere Modi bleiben (Entscheidung Jens 3, 25.09.2026)', () => {
    const aktuell = abgewandelt();
    const kino: Ansicht = { name: 'Kino', state: { camera: { mode: 'cinema', targetId: 'jupiter' } } };
    expect(ansichtAnwenden(aktuell, kino).camera.mode).toBe('free');
    const angeheftet: Ansicht = { name: 'Fix', state: { camera: { mode: 'attached', targetId: 'mars' } } };
    expect(ansichtAnwenden(aktuell, angeheftet).camera.mode).toBe('attached');
    const ohneKamera: Ansicht = { name: 'Ohne', state: { scale: { sizeScale: 2 } } };
    expect(ansichtAnwenden(aktuell, ohneKamera).camera.mode).toBe('free');
  });

  it('übernimmt eine Ansicht im Modus geozentrisch samt Blick unverändert', () => {
    const aktuell = structuredClone(DEFAULT_STATE);
    const himmel: Ansicht = {
      name: 'Himmel', state: { camera: { mode: 'geozentrisch', geo: { yaw: 1, pitch: 0.1, fovDeg: 20 } } },
    };
    const neu = ansichtAnwenden(aktuell, himmel);
    expect(neu.camera.mode).toBe('geozentrisch');
    expect(neu.camera.geo).toEqual({ yaw: 1, pitch: 0.1, fovDeg: 20, lupe: 1 });
    expect(neu.scale).toEqual(DEFAULT_STATE.scale);
  });

  it('ansichtAnwenden mit leerer Ansicht liefert die Standard-Einstellungen zum aktuellen Moment', () => {
    const s = ansichtAnwenden(abgewandelt(), { name: 'Leer', state: {} });
    expect(s.scale).toEqual(DEFAULT_STATE.scale);
    expect(s.time.jd).toBe(2461294.5);
    expect(s.ui.language).toBe('en');
  });
});

describe('Ansichten in der Ablage', () => {
  const mars: Ansicht = { name: 'Mars', state: { camera: { targetId: 'mars' } } };

  it('schreibt und liest die Liste zurück', () => {
    const ablage = ablageFake();
    expect(ansichtenSchreiben(ablage, [mars])).toBe(true);
    expect(JSON.parse(ablage.daten.get(SCHLUESSEL_ANSICHTEN) ?? '')).toEqual([mars]);
    expect(ansichtenLesen(ablage)).toEqual([mars]);
  });

  it('liefert [] ohne Eintrag, ohne Ablage und bei beschädigtem JSON, ohne zu löschen', () => {
    expect(ansichtenLesen(ablageFake())).toEqual([]);
    expect(ansichtenLesen(null)).toEqual([]);
    const ablage = ablageFake();
    ablage.daten.set(SCHLUESSEL_ANSICHTEN, '[{');
    expect(ansichtenLesen(ablage)).toEqual([]);
    expect(ablage.daten.get(SCHLUESSEL_ANSICHTEN)).toBe('[{');
  });

  it('prüft Namen und Zustände beim Lesen, streicht Profilfremdes und Dubletten', () => {
    const ablage = ablageFake();
    ablage.daten.set(SCHLUESSEL_ANSICHTEN, JSON.stringify([
      { name: ' Gut ', state: { scale: { sizeScale: 3 }, time: { jd: 5, rateDaysPerSec: 2 }, ui: { language: 'fr' } } },
      { name: '', state: {} },
      { name: 'OhneZustand' },
      { name: 'Gut', state: {} },
      7,
    ]));
    expect(ansichtenLesen(ablage)).toEqual([
      { name: 'Gut', state: { scale: { sizeScale: 3 }, time: { rateDaysPerSec: 2 } } },
    ]);
  });

  it('wirft bei gesperrter oder voller Ablage nicht', () => {
    expect(ansichtenLesen(werfend)).toEqual([]);
    expect(ansichtenSchreiben(werfend, [mars])).toBe(false);
    expect(ansichtenSchreiben(null, [mars])).toBe(false);
  });
});

describe('Ansichten: Export und Import', () => {
  const mars: Ansicht = { name: 'Mars', state: { camera: { targetId: 'mars' } } };

  it('der Export trägt den Umschlag, der Import liest ihn zurück', () => {
    const text = ansichtenExportieren([mars]);
    expect(JSON.parse(text)).toEqual({ format: EXPORT_FORMAT, version: 1, ansichten: [mars] });
    expect(ansichtenImportieren(text, [])).toEqual({ liste: [mars], fehler: null, verworfen: 0 });
  });

  it('lehnt fremde Dateien ab und lässt Vorhandenes stehen', () => {
    const fremd = [
      'kein json',
      '{}',
      '[]',
      JSON.stringify({ format: 'x', version: 1, ansichten: [] }),
      JSON.stringify({ format: EXPORT_FORMAT, version: 2, ansichten: [] }),
      JSON.stringify({ format: EXPORT_FORMAT, version: 1, ansichten: {} }),
    ];
    for (const text of fremd) {
      expect(ansichtenImportieren(text, [mars]), text).toEqual({ liste: [mars], fehler: 'umschlag', verworfen: 0 });
    }
  });

  it('meldet „leer", wenn kein Eintrag gültig ist', () => {
    const text = JSON.stringify({ format: EXPORT_FORMAT, version: 1, ansichten: [{ name: '', state: {} }, 'x'] });
    expect(ansichtenImportieren(text, [mars])).toEqual({ liste: [mars], fehler: 'leer', verworfen: 2 });
  });

  it('übernimmt Gültiges, zählt Verworfenes und vergibt Suffixe bei Namenskonflikten', () => {
    const text = JSON.stringify({
      format: EXPORT_FORMAT, version: 1,
      ansichten: [
        { name: 'Mars', state: { scale: { sizeScale: 2 } } },
        { name: 'Mars', state: {} },
        { name: 'Erde', state: { time: { jd: 1 } } },
        { name: 5, state: {} },
      ],
    });
    expect(ansichtenImportieren(text, [mars])).toEqual({
      liste: [
        mars,
        { name: 'Mars (2)', state: { scale: { sizeScale: 2 } } },
        { name: 'Mars (3)', state: {} },
        { name: 'Erde', state: {} },
      ],
      fehler: null,
      verworfen: 1,
    });
  });
});

describe('freierName und nameBereinigen', () => {
  it('zählt hoch, bis der Name frei ist', () => {
    expect(freierName('Mars', new Set())).toBe('Mars');
    expect(freierName('Mars', new Set(['Mars', 'Mars (2)']))).toBe('Mars (3)');
  });

  it('trimmt und lehnt leere, fremde und überlange Namen ab', () => {
    expect(nameBereinigen('  Mars ')).toBe('Mars');
    expect(nameBereinigen('   ')).toBeNull();
    expect(nameBereinigen(7)).toBeNull();
    expect(nameBereinigen('x'.repeat(81))).toBeNull();
    expect(nameBereinigen('x'.repeat(80))).toBe('x'.repeat(80));
  });

  it('hält den Suffix innerhalb von NAME_MAX', () => {
    const lang = 'x'.repeat(NAME_MAX);
    const frei = freierName(lang, new Set([lang]));
    expect(frei.length).toBeLessThanOrEqual(NAME_MAX);
    expect(frei.endsWith(' (2)')).toBe(true);
    expect(nameBereinigen(frei)).toBe(frei);
  });
});

describe('ui.info in den Profilen', () => {
  it('link behält das Niveau, streicht Breite, Teilung und Thema', () => {
    expect(filtereProfil({
      ui: { info: { niveau: 'grundschule', breiteRem: 30, teilung: 0.4, thema: 'modell' } },
    }, 'link')).toEqual({ ui: { info: { niveau: 'grundschule' } } });
    expect(filtereProfil({ ui: { info: { breiteRem: 30 } } }, 'link')).toEqual({});
  });

  it('zurueckgesetzt behält Niveau, Breite und Teilung und zeigt das Thema Sonnensystem', () => {
    const aktuell = structuredClone(DEFAULT_STATE);
    aktuell.ui.info = { niveau: 'hochschule', breiteRem: 40, teilung: 0.3, thema: 'modell' };
    aktuell.scale.sizeScale = 3;
    const s = zurueckgesetzt(aktuell, J2000);
    expect(s.ui.info).toEqual({ niveau: 'hochschule', breiteRem: 40, teilung: 0.3, thema: 'sonnensystem' });
    expect(s.scale.sizeScale).toBe(DEFAULT_STATE.scale.sizeScale);
  });
});

describe('ui.leiste in den Profilen', () => {
  it('Sitzung behält die Breite der Seitenleiste, Link und Ansicht streichen sie', () => {
    const patch = { ui: { leiste: { breiteRem: 24 } } };
    expect(filtereProfil(patch, 'sitzung')).toEqual(patch);
    expect(filtereProfil(patch, 'link')).toEqual({});
    expect(filtereProfil(patch, 'ansicht')).toEqual({});
  });

  it('zurueckgesetzt behält die Breite der Seitenleiste', () => {
    const aktuell = structuredClone(DEFAULT_STATE);
    aktuell.ui.leiste = { breiteRem: 26 };
    expect(zurueckgesetzt(aktuell, J2000).ui.leiste).toEqual({ breiteRem: 26 });
  });
});

describe('ton in den Profilen', () => {
  it('reist mit der Sitzung, nicht im Link und nicht in Ansichten', () => {
    const state = structuredClone(DEFAULT_STATE);
    state.ton = { modus: 'kino', lautstaerke: 0.3, stumm: true, nurEigene: true };
    expect(patchFuer(state, 'sitzung')).toHaveProperty('ton');
    expect(patchFuer(state, 'link')).not.toHaveProperty('ton');
    expect(patchFuer(state, 'ansicht')).not.toHaveProperty('ton');
  });

  it('bleibt beim Zurücksetzen erhalten', () => {
    const state = structuredClone(DEFAULT_STATE);
    state.ton = { modus: 'aus', lautstaerke: 0.2, stumm: true, nurEigene: true };
    expect(zurueckgesetzt(state, J2000).ton).toEqual({ modus: 'aus', lautstaerke: 0.2, stumm: true, nurEigene: true });
  });
});

describe('ui.eingebettet: Laufzeittatsache, nie gemerkt oder geteilt (Feature Einbettung, Schritt 1)', () => {
  it('reist in keinem Profil mit, auch nicht neben anderen Abweichungen', () => {
    const state = structuredClone(DEFAULT_STATE);
    state.ui.eingebettet = true;
    state.ui.language = 'en';
    for (const profil of ['sitzung', 'link', 'ansicht'] as const) {
      const patch = patchFuer(state, profil);
      expect((patch.ui as Record<string, unknown> | undefined)?.eingebettet).toBeUndefined();
    }
    expect(patchFuer(state, 'sitzung').ui).toEqual({ language: 'en' });
  });

  it('eine gemerkte Sitzung mit (manipuliertem) ui.eingebettet darf es nicht setzen', () => {
    const a = ablageFake();
    a.daten.set(SCHLUESSEL_SITZUNG, '{"ui":{"eingebettet":true}}');
    expect(sitzungLesen(a)).toEqual({});
  });

  it('zurueckgesetzt und ansichtAnwenden behalten die tatsächliche Einbettung bei', () => {
    const state = structuredClone(DEFAULT_STATE);
    state.ui.eingebettet = true;
    expect(zurueckgesetzt(state, J2000).ui.eingebettet).toBe(true);
    expect(ansichtAnwenden(state, { name: 'Leer', state: {} }).ui.eingebettet).toBe(true);
  });

  it('zurueckgesetzt erzwingt ui.hidden bei eingebettet — die schlanke Form ist der Standard der Einbettung (Fix-Runde 1)', () => {
    const state = structuredClone(DEFAULT_STATE);
    state.ui.eingebettet = true;
    // Taste H hatte die Oberfläche zuvor eingeblendet — zulässig, siehe Brief
    // der Fix-Runde: Zurücksetzen kehrt dennoch zur schlanken Form zurück.
    state.ui.hidden = false;
    expect(zurueckgesetzt(state, J2000).ui.hidden).toBe(true);
  });

  it('lässt ui.hidden beim Standard, wenn nicht eingebettet', () => {
    const state = structuredClone(DEFAULT_STATE);
    state.ui.hidden = true;
    expect(zurueckgesetzt(state, J2000).ui.hidden).toBe(false);
  });
});

describe('ui.demoBeiRuhe in den Profilen', () => {
  const aus = (): AppState => { const s = structuredClone(DEFAULT_STATE); s.ui.demoBeiRuhe = false; return s; };
  it('ist an und reist nur mit der Sitzung', () => {
    expect(DEFAULT_STATE.ui.demoBeiRuhe).toBe(true);
    expect(patchFuer(aus(), 'sitzung')).toEqual({ ui: { demoBeiRuhe: false } });
    expect(patchFuer(aus(), 'link')).toEqual({});
    expect(patchFuer(aus(), 'ansicht')).toEqual({});
  });
  it('bleibt beim Zurücksetzen erhalten', () => {
    expect(zurueckgesetzt(aus(), J2000).ui.demoBeiRuhe).toBe(false);
  });
});
