// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { bodyIndex } from '../data/index';
import { EREIGNISSE, maximumUtcMs } from '../data/ereignisse';
import { dateToJd } from '../sim/time';
import { groessteFinsternis, halbschattenFenster } from '../sim/sonnenfinsternis';
import { GEBIET_BREITE, GEBIET_HOEHE, markiereHalbschatten } from '../sim/halbschattengebiet';
import { erzeugeFinsternisgebiet } from './finsternisgebiet';

const maximumJd = (kennung: string): number => {
  const e = EREIGNISSE.find((x) => x.kennung === kennung)!;
  return groessteFinsternis(bodyIndex, dateToJd(new Date(maximumUtcMs(e)))).jd;
};

/** Direktrechnung: alle Minuten von beginn bis (höchstens) min(jd, ende). */
const direkt = (kennung: string, jd: number): Uint8Array => {
  const f = halbschattenFenster(bodyIndex, maximumJd(kennung))!;
  const maske = new Uint8Array(GEBIET_BREITE * GEBIET_HOEHE);
  const ziel = Math.floor(Math.min(jd, f.ende) * 1440);
  for (let m = Math.ceil(f.beginn * 1440); m <= ziel; m++) markiereHalbschatten(bodyIndex, m / 1440, maske);
  return maske;
};

const gleich = (a: Uint8Array, b: Uint8Array): boolean => a.length === b.length && a.every((v, i) => v === b[i]);
const summe = (m: Uint8Array): number => m.reduce((s, v) => s + v, 0);
/** Uhr ohne Zeitverbrauch: jeder Aufruf rechnet alle offenen Minuten. */
const schnell = (): number => 0;

describe('Finsternisgebiet', () => {
  it('unsichtbar: nichts aktiv, Maske leer', () => {
    const g = erzeugeFinsternisgebiet(bodyIndex, schnell);
    g.update(maximumJd('sofi-2027-08-02'), false);
    expect(g.uniforms.uGebietAktiv.value).toBe(0);
    expect(summe(g.maske)).toBe(0);
    g.dispose();
  });

  it('Ablauf 02.08.2027: Maske gleich der Direktrechnung, Textur aktualisiert', () => {
    const kennung = 'sofi-2027-08-02';
    const max = maximumJd(kennung);
    const f = halbschattenFenster(bodyIndex, max)!;
    const g = erzeugeFinsternisgebiet(bodyIndex, schnell);
    const v0 = g.uniforms.tFinsternisGebiet.value.version;
    for (let jd = f.beginn; jd < max; jd += 10 / 1440) g.update(jd, true);
    g.update(max, true);
    expect(g.uniforms.uGebietAktiv.value).toBe(1);
    expect(gleich(g.maske, direkt(kennung, max))).toBe(true);
    expect(summe(g.maske)).toBeGreaterThan(1000);
    expect(g.uniforms.tFinsternisGebiet.value.version).toBeGreaterThan(v0);
    // Die Texturdaten halten 255 genau dort, wo die Maske 1 hält.
    const daten = g.uniforms.tFinsternisGebiet.value.image.data as Uint8Array;
    expect(daten.every((v, i) => v === (g.maske[i] ? 255 : 0))).toBe(true);
    g.dispose();
  });

  it('Rücksprung: Maske wird bis zur früheren Uhrzeit neu aufgebaut', () => {
    const kennung = 'sofi-2027-08-02';
    const max = maximumJd(kennung);
    const g = erzeugeFinsternisgebiet(bodyIndex, schnell);
    g.update(max, true);
    const vorher = summe(g.maske);
    g.update(max - 1 / 24, true);
    expect(gleich(g.maske, direkt(kennung, max - 1 / 24))).toBe(true);
    expect(summe(g.maske)).toBeLessThan(vorher);
    const daten = g.uniforms.tFinsternisGebiet.value.image.data as Uint8Array;
    expect(daten.every((v, i) => v === (g.maske[i] ? 255 : 0))).toBe(true);
    g.dispose();
  });

  it('Budget: ein Aufruf rechnet höchstens 4 Minuten, weitere holen nach', () => {
    const kennung = 'sofi-2027-08-02';
    const f = halbschattenFenster(bodyIndex, maximumJd(kennung))!;
    let t = 0;
    const g = erzeugeFinsternisgebiet(bodyIndex, () => (t += 1));
    // Erster Aufruf am Fensterbeginn legt das Fenster fest (eine Minute genügt dafür).
    g.update(f.beginn, true);
    // Sprung ans Fensterende: ein Aufruf liest die Uhr einmal zum Start und einmal je Minute.
    const ziel = direkt(kennung, f.ende);
    const vorher = t;
    g.update(f.ende, true);
    expect(t - vorher).toBeLessThanOrEqual(1 + 4);
    expect(gleich(g.maske, ziel)).toBe(false);
    let aufrufe = 1;
    while (!gleich(g.maske, ziel) && aufrufe < 5000) { g.update(f.ende, true); aufrufe++; }
    expect(gleich(g.maske, ziel)).toBe(true);
    g.dispose();
  });

  it('Fensterwechsel: nur Zellen der neuen Finsternis', () => {
    const g = erzeugeFinsternisgebiet(bodyIndex, schnell);
    g.update(maximumJd('sofi-2027-08-02'), true);
    const neu = maximumJd('sofi-2028-07-22');
    g.update(neu, true);
    expect(gleich(g.maske, direkt('sofi-2028-07-22', neu))).toBe(true);
    g.dispose();
  });

  it('kein Neumond: nicht aktiv, Maske leer', () => {
    const g = erzeugeFinsternisgebiet(bodyIndex, schnell);
    const max = maximumJd('sofi-2027-08-02');
    g.update(max, true);
    g.update(max + 14, true);
    expect(g.uniforms.uGebietAktiv.value).toBe(0);
    expect(summe(g.maske)).toBe(0);
    g.dispose();
  });
});
