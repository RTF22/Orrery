import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { drehbuchFuer, drehbuecherFuer, shortBGesamt } from './drehbuecher';
import { gesamtdauer, sprechdauer, sprechzeit, sprechfassung, startzeiten } from './drehbuch';
import { tonplan } from './ton';
import type { Drehbuch, Einstellung, Sprache } from './drehbuch';
import { SCENES } from '../../src/data/scenes';
import { bodyIndex } from '../../src/data/index';
import { SCALE_PRESETS, scaledPositionAt } from '../../src/sim/scale';
import { naechsteOpposition } from '../../src/sim/geozentrisch';
import { sonnenaufgangVersatzGrad } from './regie';
import { jdToDate } from '../../src/sim/time';
import { teileInSaetze } from './untertitel';

const DREHBUECHER = drehbuecherFuer('de');
const TEXTE = 'src/data/texte';
const SPRACHEN: Sprache[] = ['de', 'en'];
/** 09.01.2027, 10:05 UTC (Datum der Stationen): Zeitpunkt der Standbilder des Auftakts. */
const JD_AUFTAKT = 2461414.92;
/** Beginn der Suche nach der Opposition: 22.10.2026, 12:00 UTC. */
const JD_SUCHE_OPPOSITION = 2461336.0;

/** Bildtexte, die Daten der Einstellung selbst nennen und keine Quelle brauchen. */
const BILDTEXT_AUSNAHMEN = ['2017-05-24', '19.02.2027', '19 Feb 2027', 'orrery3d.de'];

/** Videos zu den Wissensseiten: Texte und Dauern prüft drehbuch-fragen.test.ts an den Wissensseiten und Aufnahmen. */
const FRAGEN = ['frage-mond', 'frage-io', 'frage-jahreszeiten', 'frage-ringe', 'frage-pluto'];
/** Themen-Shorts: Zahlen prüft drehbuch-themen.test.ts; die Stimme der Wissensseiten spricht schneller als hier geschätzt. */
const THEMEN = ['thema-venus', 'thema-ceres', 'thema-doppelschatten', 'thema-mondschatten'];
/** Mars-Woche: wie die Themen-Shorts, dazu eine Langfassung im Querformat mit Kapiteln; Zahlen prüft drehbuch-mars.test.ts. */
const MARS_QUER = 'thema-mars-lang';
const MARS_HOCH = ['thema-mars-teaser', 'thema-muster', 'thema-marsgroesse', 'thema-phobos', 'thema-startfenster', 'thema-erdblick'];
const MARS = [MARS_QUER, ...MARS_HOCH];
/** Mond-Woche: Aufbau wie die Mars-Woche; Zahlen prüft drehbuch-mond.test.ts. */
const MOND_QUER = 'thema-mond-lang';
const MOND_HOCH = ['thema-mond-teaser', 'thema-planetenreihe', 'thema-vollmond', 'thema-supermond', 'thema-erdnaehe', 'thema-wintermond', 'thema-mondjupiter'];
const MOND = [MOND_QUER, ...MOND_HOCH];
/** Woche der Riesen und Februar-Vorschau; Zahlen prüft drehbuch-riesen.test.ts. */
const RIESEN_QUER = ['thema-riesen-lang', 'thema-februar-lang'];
const RIESEN = [...RIESEN_QUER, 'thema-riesen-teaser', 'thema-encke', 'thema-uranusnacht', 'thema-neptun1613', 'thema-triton', 'thema-plutoneptun', 'thema-februar-teaser'];
/** Aufnahmen liegen vor und sprechen schneller als geschätzt: Hier zählt allein „Dauern nach der Tonspur“. */
const NACH_TONSPUR = ['jupiter-mars'];
/** Hochformat-Shorts, deren Zahlen die Tests drehbuch-sofi, -januar und -jupiter-mars mit der Simulation nachrechnen. */
const EIGENE_PRUEFUNG = ['sofi-ring', 'sofi-total', 'galilei', 'sonnennaehe', 'jupiter-mars', ...FRAGEN, ...THEMEN, ...MARS, ...MOND, ...RIESEN];

const REIHENFOLGE = ['sun', 'mercury', 'venus', 'earth', 'moon', 'mars', 'ceres', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto'];
const VERBOTEN = [/umkreisen einander/i, /orbit each other/i, /Harald/i, /Lesch/i];

function alle(): [string, Drehbuch][] { return Object.entries(DREHBUECHER); }

function woerter(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

/** Tausendertrenner (Leerzeichen, geschützte Leerzeichen, Komma vor drei Ziffern) entfernen. */
function normalisiere(text: string): string {
  return text.replace(/(\d)[ \u00a0\u202f,](\d{3})(?!\d)/g, '$1$2');
}

/** Ziffernfolgen; die Adresse orrery3d.de zählt nicht. */
function zahlen(text: string): string[] {
  return normalisiere(text.replace(/orrery3d\.de/g, '')).match(/\d+(?:[.,]\d+)*/g) ?? [];
}

function kommtVor(zahl: string, quelle: string): boolean {
  const esc = zahl.replace(/[.,]/g, (c) => `\\${c}`);
  return new RegExp(`(?<!\\d[.,]?)${esc}(?![.,]?\\d)`).test(quelle);
}

function quelltext(e: Einstellung, sprache: Sprache): string {
  return e.quellen.map((q) => normalisiere(readFileSync(`${TEXTE}/${sprache}/${q}`, 'utf8'))).join('\n');
}

/** Ziel einer Station; ein Mond zählt als sein Mutterkörper, außer `moon`. */
function ziel(e: Einstellung): string {
  let id: string | undefined;
  if (e.art === 'szene') id = SCENES.find((s) => s.id === e.szene?.id)?.targetId;
  else if (e.art === 'himmel') id = e.himmel?.ziel;
  else id = e.punkte?.[0]?.ziel;
  if (!id) throw new Error(`Kein Ziel: ${e.id}`);
  const parent = bodyIndex[id]?.parent;
  return id !== 'moon' && parent && parent !== 'sun' ? parent : id;
}

describe('Drehbücher: Schlüssel', () => {
  it('enthält alle Drehbücher', () => {
    expect(Object.keys(DREHBUECHER).sort()).toEqual([...FRAGEN, ...THEMEN, ...MARS, ...MOND, ...RIESEN, 'wissen', 'jupiter-mars', 'galilei', 'lang', 'schluss-b', 'short-a', 'short-b-oben', 'short-b-unten', 'sofi-ring', 'sofi-total', 'sonnennaehe'].sort());
  });
  it('Schlussbild: eine Einstellung mit Oberfläche, Variante B, Versatz wandert um 10°', () => {
    const e = DREHBUECHER['schluss-b']!.einstellungen;
    expect(e).toHaveLength(1);
    expect(e[0]).toMatchObject({ art: 'schluss', dauer: 10.5, oberflaeche: true, schluss: { variante: 'B' } });
    const p = e[0]!.punkte!;
    expect(p[0]).toMatchObject({ ziel: 'saturn', radien: 6, azGrad: -35, elGrad: 18 });
    expect(p[p.length - 1]!.azGrad - p[0]!.azGrad).toBe(10);
    expect(e[0]!.sprechtext).toEqual(DREHBUECHER['lang']!.einstellungen.at(-1)!.sprechtext);
  });
  it('Auflösung und Bildrate', () => {
    for (const [id, d] of alle()) {
      expect(d.fps).toBe(30);
      const soll = id !== MARS_QUER && id !== MOND_QUER && !RIESEN_QUER.includes(id) && (id === 'short-a' || EIGENE_PRUEFUNG.includes(id)) ? [540, 960] : id.startsWith('short-b') ? [540, 480] : [960, 540];
      expect([d.breite, d.hoehe], id).toEqual(soll);
    }
  });
});

describe('Drehbücher: Sprechtext', () => {
  for (const sprache of SPRACHEN) {
    it(`Zahlen (${sprache}) stehen in den Quellen`, () => {
      const fehler: string[] = [];
      for (const [id, d] of alle()) {
        if (EIGENE_PRUEFUNG.includes(id) || id === 'wissen') continue;
        for (const e of d.einstellungen) {
          const quelle = quelltext(e, sprache);
          for (const z of zahlen(e.sprechtext[sprache])) if (!kommtVor(z, quelle)) fehler.push(`${id}/${e.id}: ${z}`);
          for (const b of e.bildtexte ?? []) {
            if (BILDTEXT_AUSNAHMEN.includes(b.text[sprache])) continue;
            for (const z of zahlen(b.text[sprache])) if (!kommtVor(z, quelle)) fehler.push(`${id}/${e.id} Bildtext: ${z}`);
          }
        }
      }
      expect(fehler).toEqual([]);
    });
  }

  it('verbotene Wendungen fehlen', () => {
    for (const [, d] of alle()) {
      for (const e of d.einstellungen) {
        const alles = [
          ...SPRACHEN.map((s) => e.sprechtext[s]),
          ...(e.bildtexte ?? []).flatMap((b) => SPRACHEN.map((s) => b.text[s])),
        ].join('\n');
        for (const v of VERBOTEN) expect(alles, `${e.id}: ${v}`).not.toMatch(v);
      }
    }
  });

  it('Dauer reicht für den Sprechtext', () => {
    for (const [id, d] of alle()) {
      if (FRAGEN.includes(id) || THEMEN.includes(id) || MARS.includes(id) || MOND.includes(id) || RIESEN.includes(id) || NACH_TONSPUR.includes(id) || id === 'wissen') continue;
      for (const [i, e] of d.einstellungen.entries()) {
        for (const s of SPRACHEN) expect(sprechzeit(d, i), `${id}/${e.id} ${s}`).toBeGreaterThanOrEqual(sprechdauer(e.sprechtext[s]));
      }
    }
  });

  it('Dauer reicht auch beim gemessenen Sprechtempo der Stimmen (Deutsch 124, Englisch 113 Wörter je Minute)', () => {
    for (const [id, d] of alle()) {
      if (FRAGEN.includes(id) || THEMEN.includes(id) || MARS.includes(id) || MOND.includes(id) || RIESEN.includes(id) || NACH_TONSPUR.includes(id) || id === 'wissen') continue;
      for (const [i, e] of d.einstellungen.entries()) {
        expect(sprechzeit(d, i), `${id}/${e.id} de`).toBeGreaterThanOrEqual(sprechdauer(e.sprechtext.de, 124));
        expect(sprechzeit(d, i), `${id}/${e.id} en`).toBeGreaterThanOrEqual(sprechdauer(e.sprechtext.en, 113));
      }
    }
  });

  it('Langfassung: 250 bis 340 Wörter Deutsch', () => {
    const n = DREHBUECHER['lang']!.einstellungen.map((e) => woerter(e.sprechtext.de)).reduce((a, b) => a + b, 0);
    expect(n).toBeGreaterThanOrEqual(250);
    expect(n).toBeLessThanOrEqual(340);
  });

  it('Langfassung: Station höchstens 28 Wörter Deutsch und 26 Englisch, Leitsatz 18 und 16', () => {
    for (const e of DREHBUECHER['lang']!.einstellungen) {
      const grenze = e.id.startsWith('station-') ? [28, 26] : e.id === 'leitsatz' ? [18, 16] : undefined;
      if (!grenze) continue;
      expect(woerter(e.sprechtext.de), `${e.id} de`).toBeLessThanOrEqual(grenze[0]!);
      expect(woerter(e.sprechtext.en), `${e.id} en`).toBeLessThanOrEqual(grenze[1]!);
    }
  });

  it('Shorts: höchstens 70 Wörter Deutsch und 65 Englisch', () => {
    const zaehle = (d: Drehbuch, s: Sprache): number => d.einstellungen.map((e) => woerter(e.sprechtext[s])).reduce((a, b) => a + b, 0);
    for (const id of ['short-a', 'short-b-oben']) {
      expect(zaehle(DREHBUECHER[id]!, 'de'), id).toBeLessThanOrEqual(70);
      expect(zaehle(DREHBUECHER[id]!, 'en'), id).toBeLessThanOrEqual(65);
    }
  });
});

describe('Drehbücher: Aufbau', () => {
  it('Quellen existieren, Szenen kommen in SCENES vor', () => {
    for (const [, d] of alle()) {
      for (const e of d.einstellungen) {
        for (const q of e.quellen) for (const s of SPRACHEN) expect(existsSync(`${TEXTE}/${s}/${q}`), `${s}/${q}`).toBe(true);
        if (e.szene) expect(SCENES.some((s) => s.id === e.szene!.id), e.szene.id).toBe(true);
      }
    }
  });

  it('Stationen der Langfassung folgen der Reihenfolge Sonne bis Pluto', () => {
    const stationen = DREHBUECHER['lang']!.einstellungen.filter((e) => e.id.startsWith('station-'));
    expect(stationen).toHaveLength(10);
    const idx = stationen.map((e) => REIHENFOLGE.indexOf(ziel(e)));
    expect(idx.every((i) => i >= 0)).toBe(true);
    for (let i = 1; i < idx.length; i++) expect(idx[i]!, stationen[i]!.id).toBeGreaterThanOrEqual(idx[i - 1]!);
    expect(stationen.some((e) => e.szene?.id === 'mondfinsternis')).toBe(false);
  });

  it('Takt: Auftakt 3 × 4 s, Leitsatz 10 s, zehn Stationen mit mindestens 15 s, Schluss 10,5 s, Blende ab der zweiten Einstellung', () => {
    const e = DREHBUECHER['lang']!.einstellungen;
    expect(e.slice(0, 3).map((x) => x.dauer)).toEqual([4, 4, 4]);
    expect(e[3]).toMatchObject({ id: 'leitsatz', dauer: 10 });
    const stationen = e.filter((x) => x.id.startsWith('station-'));
    expect(stationen).toHaveLength(10);
    expect(stationen.some((x) => x.id === 'station-neptun-realistisch')).toBe(false);
    expect(stationen.every((x) => x.dauer >= 15)).toBe(true);
    expect(e.at(-1)).toMatchObject({ art: 'schluss', dauer: 10.5, schluss: { variante: 'B' } });
    expect(e.slice(1).every((x) => x.uebergang === 'blende')).toBe(true);
  });

  it('Kennungen, Schluss, Bedienmomente', () => {
    const e = DREHBUECHER['lang']!.einstellungen;
    const ids = e.map((x) => x.id);
    expect(ids.slice(0, 4)).toEqual(['auftakt-1', 'auftakt-2', 'auftakt-3', 'leitsatz']);
    expect(ids[ids.length - 1]).toBe('schluss');
    expect(e[e.length - 1]).toMatchObject({ art: 'schluss', dauer: 10.5 });
    expect(e.filter((x) => x.oberflaeche && x.art !== 'schluss').map((x) => x.id).sort()).toEqual(
      ['station-ceres', 'station-erde-mond', 'station-saturn'],
    );
    for (const x of e.filter((y) => y.oberflaeche && y.art !== 'schluss')) expect(x.oberflaeche, x.id).toEqual({ bis: 4 });
    expect(e.at(-1)!.oberflaeche).toBe(true);
    for (const x of e) expect(x.preset, x.id).toBe('schaubild');
  });

  it('Längen und gleiche Zeitsteuerung der Hälften', () => {
    expect(gesamtdauer(DREHBUECHER['lang']!)).toBeGreaterThanOrEqual(160);
    expect(gesamtdauer(DREHBUECHER['lang']!)).toBeLessThanOrEqual(240);
    expect(gesamtdauer(DREHBUECHER['short-a']!)).toBeLessThanOrEqual(40);
    expect(gesamtdauer(DREHBUECHER['short-b-oben']!)).toBe(gesamtdauer(DREHBUECHER['short-b-unten']!));
    const o = DREHBUECHER['short-b-oben']!.einstellungen[0]!;
    const u = DREHBUECHER['short-b-unten']!.einstellungen[0]!;
    expect(o.jdStart).toBe(u.jdStart);
    expect(o.tageJeSekunde).toBe(u.tageJeSekunde);
  });
});

describe('Drehbücher: Auftakt', () => {
  const lang = DREHBUECHER['lang']!;
  it('Sonnenaufgang: der Versatz 157,3° liegt in der Bewegung', () => {
    const p = lang.einstellungen[0]!.punkte!;
    const soll = sonnenaufgangVersatzGrad(JD_AUFTAKT, 2.6, 6);
    expect(soll).toBeCloseTo(157.3, 1);
    const [a, b] = [p[0]!.azGrad, p[p.length - 1]!.azGrad].sort((x, y) => x - y);
    expect(soll).toBeGreaterThan(a!);
    expect(soll).toBeLessThan(b!);
    expect(p[0]).toMatchObject({ ziel: 'earth', radien: 2.6, elGrad: 6 });
  });
  it('System: 2,4 × Neptunabstand, Versatz 200°, Elevation 45°, 30 Tage je Sekunde', () => {
    const e = lang.einstellungen[1]!;
    const p = e.punkte![0]!;
    const n = scaledPositionAt('neptune', bodyIndex, JD_AUFTAKT, SCALE_PRESETS.schaubild);
    const soll = 2.4 * Math.hypot(n.x, n.y, n.z);
    expect(Math.abs(p.distanzKm! / soll - 1)).toBeLessThan(1e-6);
    expect(p).toMatchObject({ ziel: 'sun', azGrad: 200, elGrad: 45 });
    expect(e.tageJeSekunde).toBe(30);
  });
  it('Saturn: 6 Radien, −35°, 18°, JD 2457898,0, Bildtext 2017-05-24', () => {
    const e = lang.einstellungen[2]!;
    expect(e.jdStart).toBe(2457898.0);
    expect(e.punkte![0]).toMatchObject({ ziel: 'saturn', radien: 6, azGrad: -35, elGrad: 18 });
    expect(e.bildtexte?.[0]?.text.de).toBe('2017-05-24');
  });
  it('Drei Bilder zu je 4 s, die zweite und dritte mit Blende', () => {
    const b = lang.einstellungen.slice(0, 3);
    expect(b.map((e) => e.id)).toEqual(['auftakt-1', 'auftakt-2', 'auftakt-3']);
    expect(b.every((e) => e.dauer === 4)).toBe(true);
    expect(b.slice(1).every((e) => e.uebergang === 'blende')).toBe(true);
  });
});

describe('Drehbücher: Datum, Kameras und Anzeige der zweiten Runde', () => {
  const lang = DREHBUECHER['lang']!;
  const nachId = (id: string): Einstellung => lang.einstellungen.find((e) => e.id === id)!;
  it('Datum der Stationen 09.01.2027, 10:05 UTC; kein alter Auftakt-JD mehr', () => {
    const diff = Math.abs(jdToDate(2461414.92).getTime() - Date.parse('2027-01-09T10:05:00Z'));
    expect(diff).toBeLessThanOrEqual(60_000);
    expect(lang.einstellungen.some((e) => e.jdStart === 2461619.92)).toBe(false);
    for (const id of ['auftakt-2', 'leitsatz', 'station-venus', 'station-ceres', 'station-saturn']) expect(nachId(id).jdStart, id).toBe(2461414.92);
  });
  it('Sonnenaufgang: V liegt zwischen Start- und Endazimut (V + 2,7° nach V − 3,3°)', () => {
    const p = nachId('auftakt-1').punkte!;
    const v = sonnenaufgangVersatzGrad(2461414.92, 2.6, 6);
    expect(p[0]!.azGrad).toBeCloseTo(v + 2.7, 1);
    expect(p[p.length - 1]!.azGrad).toBeCloseTo(v - 3.3, 1);
    const [a, b] = [p[0]!.azGrad, p[p.length - 1]!.azGrad].sort((x, y) => x - y);
    expect(v).toBeGreaterThan(a!);
    expect(v).toBeLessThan(b!);
  });
  it('System: Abstand 2,4 × dargestellter Neptunabstand am neuen Datum (relativ 1e-6)', () => {
    const n = scaledPositionAt('neptune', bodyIndex, 2461414.92, SCALE_PRESETS.schaubild);
    const soll = 2.4 * Math.hypot(n.x, n.y, n.z);
    expect(Math.abs(nachId('auftakt-2').punkte![0]!.distanzKm! / soll - 1)).toBeLessThan(1e-6);
  });
  it('Leitsatz: 0,01 Tage je Sekunde', () => {
    expect(nachId('leitsatz').tageJeSekunde).toBe(0.01);
  });
  it('Kamerastationen mit Ziel Erde und höchstens 20 Radien: höchstens 0,01 Tage je Sekunde', () => {
    for (const e of lang.einstellungen.filter((x) => x.art === 'kamera' && x.punkte?.[0]?.ziel === 'earth' && (x.punkte[0].radien ?? 99) <= 20)) {
      expect(e.tageJeSekunde, e.id).toBeLessThanOrEqual(0.01);
    }
  });
  it('Erde und Mond: Kamera hinter dem Mond, Richtung Erde→Mond um 8° bis 15° versetzt', () => {
    const sk = SCALE_PRESETS.schaubild;
    const e = scaledPositionAt('earth', bodyIndex, 2461414.92, sk);
    const m = scaledPositionAt('moon', bodyIndex, 2461414.92, sk);
    const d = { x: m.x - e.x, y: m.y - e.y, z: m.z - e.z };
    const az = Math.atan2(d.y, d.x) * 180 / Math.PI;
    const el = Math.atan2(d.z, Math.hypot(d.x, d.y)) * 180 / Math.PI;
    for (const p of nachId('station-erde-mond').punkte!) {
      const abw = Math.hypot(p.azGrad - az, p.elGrad - el);
      expect(abw, `t=${p.t}`).toBeGreaterThanOrEqual(8);
      expect(abw, `t=${p.t}`).toBeLessThanOrEqual(15);
    }
  });
  it('Stationen Erde und Mond, Neptun, Pluto als Kamera', () => {
    const em = nachId('station-erde-mond');
    expect(em).toMatchObject({ art: 'kamera', tageJeSekunde: 0.01, quellen: ['gymnasium/szene-mondtanz.md'], oberflaeche: { bis: 4 } });
    expect(em.anzeige['labels']).toBe(false);
    expect(em.punkte).toMatchObject([
      { t: 0, ziel: 'moon', radien: 6, bezug: 'absolut' },
      { t: 18, ziel: 'moon', radien: 6, bezug: 'absolut' },
    ]);
    expect(Math.abs(em.punkte![1]!.elGrad - em.punkte![0]!.elGrad)).toBeLessThanOrEqual(3);
    expect(nachId('station-neptun')).toMatchObject({ art: 'kamera', tageJeSekunde: 0.5 });
    expect(nachId('station-neptun').punkte).toMatchObject([
      { ziel: 'neptune', radien: 8, azGrad: 40, elGrad: 55 }, { ziel: 'neptune', radien: 8, azGrad: 60, elGrad: 55 },
    ]);
    expect(nachId('station-pluto')).toMatchObject({ art: 'kamera', tageJeSekunde: 0.3 });
    expect(nachId('station-pluto').punkte).toMatchObject([
      { ziel: 'pluto', radien: 30, azGrad: 30, elGrad: 35 }, { ziel: 'pluto', radien: 30, azGrad: 45, elGrad: 35 },
    ]);
  });
  it('Anzeige: kein nightFill; belts in jedem Patch false; ruhig sonst', () => {
    for (const e of lang.einstellungen) {
      expect('nightFill' in e.anzeige, `${e.id} nightFill`).toBe(false);
      expect(e.anzeige['belts'], `${e.id} belts`).toBe(false);
      for (const k of ['labels', 'markers', 'spuren', 'ekliptik', 'orbits']) {
        const soll = k === 'orbits' && e.id === 'auftakt-2';
        expect(e.anzeige[k], `${e.id} ${k}`).toBe(soll);
      }
    }
  });
  it('Himmelseinstellungen der Shorts: Lupe 50', () => {
    for (const id of ['short-a', 'short-b-oben']) {
      const h = DREHBUECHER[id]!.einstellungen.find((e) => e.art === 'himmel')!;
      expect(h.himmel!.lupe, id).toBe(50);
    }
  });
});

describe('Drehbücher: Shorts', () => {
  const a = DREHBUECHER['short-a']!;
  const opposition = naechsteOpposition('mars', bodyIndex, JD_SUCHE_OPPOSITION)!;
  it('Die Opposition liegt am 19.02.2027 (JD 2461456,0)', () => {
    expect(Math.abs(opposition - 2461456)).toBeLessThan(1);
  });
  it('Himmel: Mars, 55°, 162 Tage, Opposition in der Mitte', () => {
    const h = a.einstellungen[0]!;
    expect(h).toMatchObject({ art: 'himmel', dauer: 24, tageJeSekunde: 6.75 });
    expect(h.himmel).toEqual({ ziel: 'mars', fovGrad: 55, lupe: 50 });
    expect(Math.abs(h.jdStart + h.tageJeSekunde * h.dauer / 2 - opposition)).toBeLessThan(0.5);
  });
  it('Die zweigeteilte Fassung trifft die Opposition ebenfalls in der Mitte', () => {
    for (const id of ['short-b-oben', 'short-b-unten']) {
      const e = DREHBUECHER[id]!.einstellungen[0]!;
      expect(Math.abs(e.jdStart + e.tageJeSekunde * e.dauer / 2 - opposition), id).toBeLessThan(0.5);
    }
  });
  it('Draufsicht: realistisch, Markierungen und Beschriftungen, Sichtlinie', () => {
    for (const d of [a.einstellungen[1]!, DREHBUECHER['short-b-unten']!.einstellungen[0]!]) {
      expect(d.preset).toBe('realistisch');
      expect(d.anzeige['markers']).toBe(true);
      expect(d.anzeige['labels']).toBe(true);
      expect(d.einblendung).toBe('sichtlinie');
    }
  });
  it('Schlussbild zeigt den Tag, der darübersteht: die Opposition, mit stehender Uhr', () => {
    const s = a.einstellungen.at(-1)!;
    expect(s.tageJeSekunde).toBe(0);
    expect(Math.abs(s.jdStart - opposition)).toBeLessThan(1);
  });
  it('Schlussbild: 4 s mit Datum und Adresse', () => {
    const s = a.einstellungen[2]!;
    expect(s.dauer).toBe(4);
    expect(s.bildtexte!.map((b) => b.text.de)).toEqual(['19.02.2027', 'orrery3d.de']);
  });
});

describe('Drehbücher: Sprechfassung für die Stimme', () => {
  for (const [schluessel, buch] of alle()) {
    for (const sprache of SPRACHEN) {
      for (const e of buch.einstellungen.filter((x) => x.sprechtext[sprache] !== '')) {
        const name = `${schluessel}/${e.id}/${sprache}`;
        // Die Stimme von den Wissensseiten schreibt Zahlen selbst aus (scripts/vorlesen/sprechfassung.ts).
        if (!e.seite) it(`${name}: Zahlen und Einheiten ausgeschrieben`, () => {
          const t = sprechfassung(e, sprache);
          expect(t).not.toMatch(/\d/);
          expect(t).not.toMatch(/[°/]/);
          expect(t).not.toMatch(/km/);
          expect(t).not.toMatch(/\b(AE|AU)\b/);
          expect(t).not.toContain('orrery3d.de');
        });
        it(`${name}: gleiche Satzzahl wie der Sprechtext`, () => {
          expect(teileInSaetze(sprechfassung(e, sprache)).length).toBe(teileInSaetze(e.sprechtext[sprache]).length);
        });
      }
    }
  }

  it('Langfassung: Kapitel an auftakt-1 (0 s), jeder Station und am Schluss', () => {
    const lang = DREHBUECHER['lang']!;
    const starts = startzeiten(lang);
    const mit = lang.einstellungen.map((e, i) => ({ e, start: starts[i]! })).filter((x) => x.e.kapitel !== undefined);
    const erwartet = lang.einstellungen.filter((e) => e.id === 'auftakt-1' || e.id.startsWith('station-') || e.id === 'schluss').map((e) => e.id);
    expect(mit.map((x) => x.e.id)).toEqual(erwartet);
    expect(mit[0]!.e.id).toBe('auftakt-1');
    expect(mit[0]!.start).toBe(0);
    for (const x of mit) {
      for (const sprache of SPRACHEN) expect(x.e.kapitel![sprache].length).toBeGreaterThan(0);
    }
    expect(lang.einstellungen.find((e) => e.id === 'leitsatz')!.kapitel).toBeUndefined();
  });

  it('nur die Langfassungen und das Hauptvideo zu den Wissensseiten haben Kapitel', () => {
    for (const [schluessel, buch] of alle()) {
      if (schluessel === 'lang' || schluessel === 'wissen' || schluessel === MOND_QUER || schluessel === MARS_QUER || RIESEN_QUER.includes(schluessel)) continue;
      expect(buch.einstellungen.every((e) => e.kapitel === undefined)).toBe(true);
    }
  });
});

describe('shortBGesamt', () => {
  it('Einstellungen von short-b-oben, zuletzt der Schluss aus short-a, 540×960', () => {
    const g = shortBGesamt();
    const oben = DREHBUECHER['short-b-oben']!;
    const schluss = DREHBUECHER['short-a']!.einstellungen.find((e) => e.id === 'schluss')!;
    expect(g.id).toBe('short-b');
    expect(g.breite).toBe(540);
    expect(g.hoehe).toBe(960);
    expect(g.fps).toBe(oben.fps);
    expect(g.einstellungen).toEqual([...oben.einstellungen, schluss]);
    expect(g.einstellungen.at(-1)!.id).toBe('schluss');
  });
});

describe('Dauern nach der Tonspur', () => {
  const laengen = JSON.parse(readFileSync(new URL('./tonlaengen.json', import.meta.url), 'utf8')) as Record<string, Partial<Record<Sprache, number>>>;
  const buecher: [string, Drehbuch][] = [['lang', DREHBUECHER['lang']!], ['short-b', shortBGesamt()], ['sofi-ring', DREHBUECHER['sofi-ring']!], ['sofi-total', DREHBUECHER['sofi-total']!], ['sonnennaehe', DREHBUECHER['sonnennaehe']!], ['galilei', DREHBUECHER['galilei']!], ['jupiter-mars', DREHBUECHER['jupiter-mars']!], ...MARS.map((n): [string, Drehbuch] => [n, DREHBUECHER[n]!])];

  for (const [name, d] of buecher) {
    for (const s of ['de', 'en'] as const) {
      it(`${name}: jede Stimme (${s}) passt in ihre Einstellung`, () => {
        // Die Themen-Videos haben je Sprache eigene Dauern.
        const d = name === 'short-b' ? shortBGesamt() : drehbuchFuer(name, s);
        expect(() => tonplan(d, (id) => laengen[`${d.id}/${id}`]?.[s], (id) => `${id}.mp3`)).not.toThrow();
      });
    }
    it(`${name}: Längen für alle Einstellungen mit Sprechtext vorhanden`, () => {
      for (const e of d.einstellungen) {
        if (e.sprechtext.de.trim() === '') continue;
        expect(laengen[`${d.id}/${e.id}`], e.id).toMatchObject({ de: expect.any(Number), en: expect.any(Number) });
      }
    });
  }

  it('Langfassung höchstens 240 s, keine Station unter 15 s', () => {
    const lang = DREHBUECHER['lang']!;
    expect(gesamtdauer(lang)).toBeLessThanOrEqual(240);
    for (const e of lang.einstellungen.filter((x) => x.id.startsWith('station-'))) expect(e.dauer, e.id).toBeGreaterThanOrEqual(15);
  });

  it('Short B höchstens 40 s', () => {
    expect(gesamtdauer(shortBGesamt())).toBeLessThanOrEqual(40);
  });

  it('der letzte Kamerapunkt jeder Kamera-Einstellung liegt bei t = dauer', () => {
    for (const [id, d] of alle()) {
      for (const e of d.einstellungen) {
        if (!e.punkte) continue;
        expect(e.punkte.at(-1)!.t, `${id}/${e.id}`).toBe(e.dauer);
      }
    }
  });
});

describe('Dauern je Sprache', () => {
  const laengen = JSON.parse(readFileSync(new URL('./tonlaengen.json', import.meta.url), 'utf8')) as Record<string, Partial<Record<Sprache, number>>>;

  /** Die übrigen Videos sind veröffentlicht: Ihre Dauern bleiben, wie sie sind, in beiden Sprachen. */
  const VEROEFFENTLICHT: Record<string, number> = {
    'frage-mond': 36.8, 'frage-io': 38.7, 'frage-jahreszeiten': 36.8, 'frage-ringe': 41.3, 'frage-pluto': 38.6,
    galilei: 54, 'jupiter-mars': 44.8, lang: 184.5, 'schluss-b': 10.5, 'short-a': 36, 'short-b-oben': 33.5,
    'short-b-unten': 33.5, 'sofi-ring': 47, 'sofi-total': 53.5, sonnennaehe: 44, wissen: 59.8,
  };

  it.each(SPRACHEN)('veröffentlichte Bücher behalten ihre Gesamtdauer (%s)', (s) => {
    for (const [name, dauer] of Object.entries(VEROEFFENTLICHT)) expect(gesamtdauer(drehbuchFuer(name, s)), name).toBeCloseTo(dauer, 6);
  });

  describe.each(SPRACHEN)('Themen-Videos (%s)', (s) => {
    const buecher = [...THEMEN, ...MARS].map((n) => drehbuchFuer(n, s));

    it('jede Stimme passt, zwischen zwei Stimmen liegen 0,6 bis 0,8 s (außer bei der Mindestdauer)', () => {
      for (const d of buecher) {
        const plan = tonplan(d, (id) => laengen[`${d.id}/${id}`]?.[s], (id) => `${id}.mp3`);
        expect(plan.length, d.id).toBe(d.einstellungen.length);
        for (let i = 1; i < plan.length; i++) {
          if (d.einstellungen[i - 1]!.dauer <= 3.4) continue;
          const pause = plan[i]!.start - plan[i - 1]!.start - plan[i - 1]!.laenge;
          expect(pause, `${d.id}/${plan[i]!.einstellung}`).toBeGreaterThanOrEqual(0.6);
          expect(pause, `${d.id}/${plan[i]!.einstellung}`).toBeLessThanOrEqual(0.8);
        }
      }
    });

    it('Uhr, Kamera, Bildtexte und Zoom bleiben innerhalb der Einstellung', () => {
      for (const d of buecher) for (const e of d.einstellungen) {
        const ort = `${d.id}/${e.id}`;
        for (const liste of [e.zeit, e.punkte]) {
          if (!liste) continue;
          const t = liste.map((p) => p.t);
          expect(t, ort).toEqual([...t].sort((a, b) => a - b));
          expect(new Set(t).size, ort).toBe(t.length);
          expect(t[0], ort).toBe(0);
          expect(t.at(-1), ort).toBeCloseTo(e.dauer, 9);
        }
        for (const b of e.bildtexte ?? []) expect(b.bis, ort).toBeLessThanOrEqual(e.dauer);
        const zoom = e.himmel?.zoomSek;
        if (zoom) expect(zoom[0] < zoom[1] && zoom[1] <= e.dauer, ort).toBe(true);
      }
    });
  });
});
