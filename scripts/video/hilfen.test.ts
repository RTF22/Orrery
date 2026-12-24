import { describe, expect, it } from 'vitest';
import { basisPfad, ausgabeName, mitSprache, pruefePlatz, pruefeProjektstamm, pruefeVideoLaenge, uebersetzeStartFehler, wurzelFuer } from './hilfen.ts';

describe('ausgabeName', () => {
  it('Deutsch ohne Bereich bleibt <name>.mp4', () => {
    expect(ausgabeName('schluss-b', 'de')).toBe('schluss-b.mp4');
  });
  it('andere Sprache bekommt ein Suffix', () => {
    expect(ausgabeName('schluss-b', 'en')).toBe('schluss-b-en.mp4');
  });
  it('Teillauf heißt -teil-<von>-<bis>', () => {
    expect(ausgabeName('schluss-b', 'de', 0, 4)).toBe('schluss-b-teil-0-4.mp4');
    expect(ausgabeName('schluss-b', 'en', 2, 9.5)).toBe('schluss-b-en-teil-2-9.5.mp4');
  });
  it('fehlende Grenzen werden Anfang und Ende', () => {
    expect(ausgabeName('x', 'de', undefined, 4)).toBe('x-teil-0-4.mp4');
    expect(ausgabeName('x', 'de', 3, undefined)).toBe('x-teil-3-ende.mp4');
  });
});

describe('mitSprache', () => {
  it('trennt die Zwischenordner der Sprachen', () => {
    expect(mitSprache('galilei', 'de')).toBe('galilei');
    expect(mitSprache('galilei', 'en')).toBe('galilei-en');
  });
});

describe('uebersetzeStartFehler', () => {
  it('übersetzt ENOENT in eine deutsche Meldung', () => {
    const f = Object.assign(new Error('spawn ffmpeg ENOENT'), { code: 'ENOENT' });
    expect(uebersetzeStartFehler(f, 'ffmpeg').message).toBe('ffmpeg nicht gefunden (PATH)');
  });
  it('lässt andere Fehler unverändert', () => {
    const f = new Error('anderes');
    expect(uebersetzeStartFehler(f, 'python')).toBe(f);
  });
});

describe('pruefeProjektstamm', () => {
  it('akzeptiert die package.json des Projekts', () => {
    expect(() => pruefeProjektstamm(() => '{"name":"orrery"}')).not.toThrow();
  });
  it('lehnt fehlende Datei ab', () => {
    expect(() => pruefeProjektstamm(() => { throw new Error('weg'); })).toThrow('Bitte aus dem Projektstamm starten.');
  });
  it('lehnt fremdes Projekt ab', () => {
    expect(() => pruefeProjektstamm(() => '{"name":"anders"}')).toThrow('Bitte aus dem Projektstamm starten.');
  });
});

describe('basisPfad', () => {
  it('leitet den Pfad aus der Adresse ab', () => {
    expect(basisPfad('http://localhost:5173/Orrery/')).toBe('/Orrery/');
  });
  it('ergänzt den Schrägstrich am Ende', () => {
    expect(basisPfad('http://localhost:5173/Orrery')).toBe('/Orrery/');
  });
});

describe('pruefePlatz', () => {
  it('genug Platz wirft nicht', () => {
    expect(() => pruefePlatz(30e9, 20e9)).not.toThrow();
  });
  it('zu wenig Platz nennt beide Werte in GB', () => {
    expect(() => pruefePlatz(10e9, 20e9)).toThrow(/10,0 GB.*20,0 GB/);
  });
});

describe('wurzelFuer', () => {
  it('Entwurf: .video/runde-<N>, Endfassung: .video/ende', () => {
    expect(wurzelFuer('entwurf', 5).split('\\').join('/')).toBe('.video/runde-5');
    expect(wurzelFuer('ende', 0).split('\\').join('/')).toBe('.video/ende');
  });
});

describe('pruefeVideoLaenge', () => {
  it('toleriert bis 0,05 s, wirft darüber', () => {
    expect(() => pruefeVideoLaenge(181.52, 181.5)).not.toThrow();
    expect(() => pruefeVideoLaenge(181.6, 181.5)).toThrow(/181.60/);
    expect(() => pruefeVideoLaenge(Number.NaN, 181.5)).toThrow();
  });
});
