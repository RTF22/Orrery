import { describe, expect, it } from 'vitest';
import { basisPfad, ausgabeName, pruefeProjektstamm, uebersetzeStartFehler } from './hilfen.ts';

describe('ausgabeName', () => {
  it('Deutsch ohne Bereich bleibt <name>.mp4', () => {
    expect(ausgabeName('auftakt-b', 'de')).toBe('auftakt-b.mp4');
  });
  it('andere Sprache bekommt ein Suffix', () => {
    expect(ausgabeName('auftakt-b', 'en')).toBe('auftakt-b-en.mp4');
  });
  it('Teillauf heißt -teil-<von>-<bis>', () => {
    expect(ausgabeName('auftakt-b', 'de', 0, 4)).toBe('auftakt-b-teil-0-4.mp4');
    expect(ausgabeName('auftakt-b', 'en', 2, 9.5)).toBe('auftakt-b-en-teil-2-9.5.mp4');
  });
  it('fehlende Grenzen werden Anfang und Ende', () => {
    expect(ausgabeName('x', 'de', undefined, 4)).toBe('x-teil-0-4.mp4');
    expect(ausgabeName('x', 'de', 3, undefined)).toBe('x-teil-3-ende.mp4');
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
