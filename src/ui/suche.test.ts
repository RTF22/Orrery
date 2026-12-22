import { describe, it, expect, afterEach } from 'vitest';
import { sucheKoerper } from './suche';
import { setSprache } from './i18n';

afterEach(() => { setSprache('de'); });

describe('sucheKoerper', () => {
  it('findet mit „tit“ Titan und Titania', () => {
    expect(sucheKoerper('tit')).toEqual(['titan', 'titania']);
  });

  it('sucht im Namen der aktuellen Sprache', () => {
    expect(sucheKoerper('erde')).toEqual(['earth']);
    expect(sucheKoerper('earth')).toEqual([]);
    setSprache('en');
    expect(sucheKoerper('earth')).toEqual(['earth']);
    expect(sucheKoerper('erde')).toEqual([]);
  });

  it('findet Ganymed in beiden Sprachen', () => {
    expect(sucheKoerper('ganymed')).toEqual(['ganymede']);
    setSprache('en');
    expect(sucheKoerper('ganymed')).toEqual(['ganymede']);
  });

  it('übergeht Groß- und Kleinschreibung, Akzente und Leerzeichen am Rand', () => {
    expect(sucheKoerper('  JÚPÏTER ')).toEqual(['jupiter']);
  });

  it('stellt Treffer am Wortanfang vor die übrigen', () => {
    // Dione steht im Katalog vor Oberon, enthält „o“ aber nur in der Mitte.
    const treffer = sucheKoerper('o');
    expect(treffer[0]).toBe('oberon');
    expect(treffer).toContain('dione');
  });

  it('findet ohne Eingabe und ohne passenden Namen nichts', () => {
    expect(sucheKoerper('')).toEqual([]);
    expect(sucheKoerper('   ')).toEqual([]);
    expect(sucheKoerper('vulcan')).toEqual([]);
  });
});
