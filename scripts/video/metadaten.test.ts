import { describe, it, expect } from 'vitest';
import type { Einstellung, Sprache } from './drehbuch';
import { gesamtdauer, startzeiten } from './drehbuch';
import { LANG } from './drehbuch-lang';
import { deeplinkFuer, jdZuIso, kapitelAus } from './metadaten';
import { fragmentAuswerten } from '../../src/store/deeplink';

const SPRACHEN: Sprache[] = ['de', 'en'];

function fragment(link: string): ReturnType<typeof fragmentAuswerten> {
  return fragmentAuswerten(link.slice(link.indexOf('#')));
}

function eins(id: string): Einstellung {
  const e = LANG.einstellungen.find((x) => x.id === id);
  if (!e) throw new Error(`Einstellung ${id} fehlt`);
  return e;
}

describe('jdZuIso', () => {
  it('rundet auf die Minute', () => {
    expect(jdZuIso(2461345.92)).toBe('2026-11-01T10:05Z');
  });
  it('kennt den Mittag', () => {
    expect(jdZuIso(2457898.0)).toBe('2017-05-24T12:00Z');
  });
});

describe('kapitelAus', () => {
  for (const sprache of SPRACHEN) {
    const zeilen = kapitelAus(LANG, sprache).split('\n');
    const sekunden = zeilen.map((z) => {
      const m = /^(\d+):(\d{2}) /.exec(z);
      if (!m) throw new Error(`Zeile ohne Zeitmarke: ${z}`);
      return Number(m[1]) * 60 + Number(m[2]);
    });
    it(`${sprache}: beginnt mit 0:00 und hat mindestens drei Zeilen`, () => {
      expect(zeilen[0]!.startsWith('0:00 ')).toBe(true);
      expect(zeilen.length).toBeGreaterThanOrEqual(3);
    });
    it(`${sprache}: Abstände mindestens 10 s, letztes Kapitel vor dem Ende`, () => {
      for (let i = 1; i < sekunden.length; i++) expect(sekunden[i]! - sekunden[i - 1]!).toBeGreaterThanOrEqual(10);
      expect(gesamtdauer(LANG) - sekunden[sekunden.length - 1]!).toBeGreaterThanOrEqual(10);
    });
    it(`${sprache}: eine Zeile je Kapitel mit Titel`, () => {
      const mitKapitel = LANG.einstellungen.filter((e) => e.kapitel);
      expect(zeilen).toHaveLength(mitKapitel.length);
      mitKapitel.forEach((e, i) => expect(zeilen[i]!.endsWith(` ${e.kapitel![sprache]}`)).toBe(true));
    });
  }
  it('Zeitmarke folgt dem Start der Einstellung', () => {
    const i = LANG.einstellungen.findIndex((e) => e.id === 'station-saturn');
    const t = Math.floor(startzeiten(LANG)[i]!);
    const erwartet = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')} Saturn`;
    expect(kapitelAus(LANG, 'de').split('\n')).toContain(erwartet);
  });
});

describe('deeplinkFuer', () => {
  it('Kamera: Datum, Körper und Sprache werden von der App gelesen', () => {
    const e = eins('station-venus');
    const link = deeplinkFuer(e, 'en')!;
    expect(link.startsWith('https://orrery3d.de/#date=')).toBe(true);
    const r = fragment(link)!;
    const patch = r.patch as { time: { jd: number }; camera: { targetId: string }; ui: { language: string } };
    expect(Math.abs(patch.time.jd - e.jdStart)).toBeLessThanOrEqual(1 / 1440);
    expect(patch.camera.targetId).toBe(e.punkte![0]!.ziel);
    expect(patch.ui.language).toBe('en');
    expect(r.szeneId).toBeNull();
  });
  it('Szene: die App erkennt die Kennung', () => {
    const e = LANG.einstellungen.find((x) => x.art === 'szene')!;
    const link = deeplinkFuer(e, 'de')!;
    expect(link).toBe(`https://orrery3d.de/#scene=${e.szene!.id}&lang=de`);
    expect(fragment(link)!.szeneId).toBe(e.szene!.id);
  });
  it('Webseite: Adresse der Wissensseite', () => {
    const e: Einstellung = { ...eins('station-venus'), art: 'webseite', webseite: { pfad: { de: 'de/mond/', en: 'en/moon/' }, breite: 1280, weg: [] } };
    expect(deeplinkFuer(e, 'en')).toBe('https://orrery3d.de/wissen/en/moon/');
  });
  it('Schluss: kein Link', () => {
    expect(deeplinkFuer(eins('schluss'), 'de')).toBeNull();
  });
  it('Himmel: Ziel aus der Himmelsangabe', () => {
    const e: Einstellung = { ...eins('station-venus'), art: 'himmel', punkte: undefined, himmel: { ziel: 'sun', fovGrad: 30 } };
    expect(deeplinkFuer(e, 'de')).toContain('&body=sun&');
  });
  it('jeder Link der Langfassung wird angenommen', () => {
    for (const sprache of SPRACHEN) {
      for (const e of LANG.einstellungen) {
        const link = deeplinkFuer(e, sprache);
        if (link === null) continue;
        const r = fragment(link);
        expect(r?.patch, `${e.id} ${sprache}`).not.toBeNull();
        if (e.art === 'szene') expect(r?.szeneId, e.id).toBe(e.szene!.id);
        else expect((r!.patch as { camera: { targetId: string } }).camera.targetId, e.id).toBe(e.punkte?.[0]?.ziel ?? e.himmel?.ziel);
      }
    }
  });
});
