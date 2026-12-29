import { describe, expect, it } from 'vitest';
import { unterschiede } from './hoerseite.ts';
import { fuegeZusammen, leseWav, pause, schreibeWav } from './montage.ts';

const ton = (n: number): { rate: number; werte: Int16Array } => ({ rate: 1000, werte: new Int16Array(n).fill(7) });

describe('Zusammenfügen', () => {
  it('setzt die Pausen nach Art der Abschnitte', () => {
    const titel = { art: 'titel', teil: 'titel' } as const;
    const zwischen = { art: 'zwischen', teil: 'kurz' } as const;
    const absatz = { art: 'absatz', teil: 'kurz' } as const;
    const punkt = { art: 'punkt', teil: 'kurz' } as const;
    const genauer = { art: 'zwischen', teil: 'genauer' } as const;
    expect([pause(titel, zwischen), pause(zwischen, absatz), pause(absatz, absatz), pause(punkt, punkt),
      pause(absatz, genauer)]).toEqual([0.9, 0.8, 0.6, 0.35, 1.2]);
  });

  it('gibt Anfang und Ende jedes Abschnitts an', () => {
    const { ton: ganz, zeiten } = fuegeZusammen([{ art: 'titel', teil: 'titel', ton: ton(500) }, { art: 'absatz', teil: 'kurz', ton: ton(1000) }]);
    expect(zeiten).toEqual([{ von: 0, bis: 0.5 }, { von: 1.4, bis: 2.4 }]);
    expect(ganz.werte).toHaveLength(2400);
    expect(ganz.werte[700]).toBe(0);
  });

  it('liest das eigene WAV wieder', () => {
    const zurueck = leseWav(schreibeWav(ton(3)));
    expect(zurueck.rate).toBe(1000);
    expect([...zurueck.werte]).toEqual([7, 7, 7]);
  });

  it('markiert auf der Hörseite nur, was abweicht', () => {
    expect(unterschiede('in 30 AE Abstand', 'in dreißig Einheiten Abstand')).toEqual([
      'in <mark>30</mark> <mark>AE</mark> Abstand', 'in <mark>dreißig</mark> <mark>Einheiten</mark> Abstand',
    ]);
  });
});
