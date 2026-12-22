import { existsSync, readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  abweichungFehler, BREITEN, datenlisteText, groesseFehler, HOECHSTGROESSE, zusatzPfad,
} from './erdkarten-bauen.ts';
import { ERD_MITTEL, ERDKARTEN, WOLKEN_REFLEXION } from '../src/data/erdkarten';

describe('zusatzPfad', () => {
  it('legt jede Stufe neben die Albedokarten der Erde', () => {
    expect(zusatzPfad(1024)).toBe('textures/earth/zusatz-1024.ktx2');
    expect(zusatzPfad(4096)).toBe('textures/earth/zusatz-4096.ktx2');
  });
});

describe('abweichungFehler', () => {
  it('lässt bis 4 von 255 je Kanal durch', () => {
    expect(abweichungFehler(1024, [4, 0, 1.2])).toEqual([]);
  });

  it('meldet jeden Kanal darüber mit Namen und Breite', () => {
    const fehler = abweichungFehler(2048, [4.1, 1, 9]);
    expect(fehler).toHaveLength(2);
    expect(fehler[0]).toMatch(/2048.*Wolken.*4\.1/);
    expect(fehler[1]).toMatch(/Wasser/);
  });
});

describe('groesseFehler', () => {
  it('begrenzt alle Stufen zusammen auf 14 MB', () => {
    expect(groesseFehler(HOECHSTGROESSE)).toBeNull();
    expect(groesseFehler(HOECHSTGROESSE + 1)).toMatch(/14000001/);
    expect(HOECHSTGROESSE).toBe(14_000_000);
  });
});

describe('datenlisteText', () => {
  it('schreibt die Stufen aufsteigend und die Mittelwerte', () => {
    const text = datenlisteText(
      [{ breite: 2048, pfad: zusatzPfad(2048) }, { breite: 1024, pfad: zusatzPfad(1024) }],
      { mitWolken: 0.4321, wolkenAnteil: 0.3456, wolkenReflexion: 0.75 },
    );
    expect(text).toContain('Erzeugt von scripts/erdkarten-bauen.ts');
    expect(text.indexOf('zusatz-1024')).toBeLessThan(text.indexOf('zusatz-2048'));
    expect(text).toContain("{ breite: 1024, pfad: 'textures/earth/zusatz-1024.ktx2' },");
    expect(text).toContain('mitWolken: 0.4321,');
    expect(text).toContain('wolkenAnteil: 0.3456,');
    expect(text).toContain('export const WOLKEN_REFLEXION = 0.75;');
    expect(text.endsWith('};\n')).toBe(true);
  });
});

describe('erzeugte Datenliste und Dateien', () => {
  it('führt genau die gebauten Stufen, aufsteigend, und jede Datei gibt es', () => {
    expect(ERDKARTEN.map((s) => s.breite)).toEqual([...BREITEN]);
    expect([...BREITEN]).toEqual([...BREITEN].sort((a, b) => a - b));
    for (const s of ERDKARTEN) {
      expect(s.pfad).toBe(zusatzPfad(s.breite));
      expect(existsSync(`public/${s.pfad}`), s.pfad).toBe(true);
    }
  });

  it('bleibt mit allen Stufen unter der Größengrenze', () => {
    const summe = ERDKARTEN.reduce((s, e) => s + statSync(`public/${e.pfad}`).size, 0);
    expect(groesseFehler(summe)).toBeNull();
  });

  it('hat ein Mittel zwischen Tageskarte und Wolkenreflexion', () => {
    const tag = (JSON.parse(readFileSync('src/render/__fixtures__/textur-mittel.json', 'utf8')) as {
      mittel: Record<string, number>;
    }).mittel['textures/earth/albedo.jpg']!;
    const { mitWolken, wolkenAnteil } = ERD_MITTEL;
    expect(wolkenAnteil).toBeGreaterThan(0.1);
    expect(wolkenAnteil).toBeLessThan(0.7);
    expect(mitWolken).toBeGreaterThan(tag);
    expect(mitWolken).toBeLessThan(WOLKEN_REFLEXION);
  });

  it('führt je Quelle Adresse und SHA-256', () => {
    const quellen = JSON.parse(readFileSync('scripts/erdkarten-quellen.json', 'utf8')) as Record<
      string, { url: string; sha256: string }
    >;
    expect(Object.keys(quellen)).toEqual(['wolken', 'nacht', 'wasser']);
    for (const q of Object.values(quellen)) {
      expect(q.url).toMatch(/^https:\/\/www\.solarsystemscope\.com\/textures\/download\/8k_earth_/);
      expect(q.sha256).toMatch(/^[0-9a-f]{64}$/);
    }
  });
});
