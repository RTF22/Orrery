import { describe, it, expect } from 'vitest';
import { wissenAdresse, wissenKennung } from './wissen';
import { WISSEN_ERSATZ, WISSEN_SLUGS, type WissenKennung } from '../data/wissen';
import { SCENES } from '../data/scenes';
import { THEMEN } from '../data/themen';
import { bodyIndex } from '../data';
import { sceneIndexFor } from '../sim/director';
import { DEFAULT_STATE } from '../store';
import type { AppState } from '../store/types';

const zustand = (aendern: (s: AppState) => void = () => {}): AppState => {
  const s = structuredClone(DEFAULT_STATE);
  aendern(s);
  return s;
};

/** Angehaltene oder laufende Szene mit dieser Id. */
const inSzene = (id: string, thema: string | null = null): AppState => zustand((s) => {
  const nummer = SCENES.findIndex((_, i) => SCENES[sceneIndexFor(i, SCENES.length, s.cinema.seed, false)]?.id === id);
  expect(nummer).toBeGreaterThanOrEqual(0);
  s.cinema = { ...s.cinema, running: true, shuffle: false, nummer };
  s.ui.info.thema = thema;
});

const SZENEN: Readonly<Record<string, WissenKennung>> = {
  erdaufgang: 'objekt:earth',
  'saturn-streiflicht': 'objekt:saturn',
  mondtanz: 'objekt:moon',
  'ferne-sonne': 'objekt:neptune',
  systemblick: 'thema:sonnensystem',
  merkurjagd: 'objekt:mercury',
  'jupiter-vorbeiflug': 'objekt:jupiter',
  'galileisches-schattenspiel': 'objekt:jupiter',
  'phobos-tiefflug': 'objekt:phobos',
  'pluto-charon': 'objekt:pluto',
  'saturn-ringkante': 'thema:ringe',
  ringdurchflug: 'thema:ringe',
  'titan-dunst': 'objekt:titan',
  'enceladus-hell': 'objekt:enceladus',
  'triton-rueckwaerts': 'objekt:triton',
  'iapetus-schief': 'objekt:iapetus',
  'uranus-gekippt': 'objekt:uranus',
  'ceres-guertel': 'objekt:ceres',
  mondfinsternis: 'thema:finsternis',
  marsschleife: 'objekt:mars',
  'jupiter-mars-2027': 'objekt:mars',
  'saturn-2027': 'objekt:saturn',
  'venus-mars-2027': 'objekt:venus',
  'galilei-1610': 'objekt:jupiter',
};

describe('wissenKennung', () => {
  it('führt jede Kinoszene zu ihrer Seite', () => {
    expect(Object.keys(SZENEN).sort()).toEqual(SCENES.map((s) => s.id).sort());
    for (const [id, kennung] of Object.entries(SZENEN)) expect(wissenKennung(inSzene(id)), id).toBe(kennung);
  });

  it('führt jeden Körper auf seine eigene Seite', () => {
    for (const id of Object.keys(bodyIndex)) {
      expect(wissenKennung(zustand((s) => { s.camera.targetId = id; })), id).toBe(`objekt:${id}`);
    }
  });

  it('führt aus der Ereignisansicht zu den Finsternissen', () => {
    const s = zustand((z) => {
      z.ui.ereignis = { kennung: 'sofi-2027-08-02', stopJd: null, ansicht: 'boden', blick: null, tempoDavor: 1 };
    });
    expect(wissenKennung(s)).toBe('thema:finsternis');
  });

  it('gibt dem gewählten Thema Vorrang, sonst dessen Ersatz', () => {
    expect(wissenKennung(inSzene('pluto-charon', 'achsneigung'))).toBe('thema:achsneigung');
    expect(wissenKennung(inSzene('pluto-charon', 'gezeiten'))).toBe('thema:gebundene-rotation');
  });

  it('bleibt bei Themen ohne nähere Seite beim Körper', () => {
    for (const thema of ['innerer-aufbau', 'photometrie']) {
      expect(wissenKennung(zustand((s) => { s.camera.targetId = 'jupiter'; s.ui.info.thema = thema; }))).toBe('objekt:jupiter');
    }
  });

  it('folgt im freien Flug dem Körper, bei dem man ist', () => {
    const imFlug = (refId: string, targetId: string, thema: string | null = null): AppState => zustand((s) => {
      s.camera = { ...s.camera, mode: 'fly', targetId, fly: { ...s.camera.fly, refId } };
      s.ui.info.thema = thema;
    });
    expect(wissenKennung(imFlug('saturn', 'earth'))).toBe('objekt:saturn');
    expect(wissenKennung(imFlug('saturn', 'sun', 'sonnensystem'))).toBe('objekt:saturn');
    // Die Sonne als Bezug heißt meist nur „kein Körper in der Nähe“.
    expect(wissenKennung(imFlug('sun', 'earth'))).toBe('objekt:earth');
    expect(wissenKennung(imFlug('saturn', 'saturn', 'ringe'))).toBe('thema:ringe');
  });

  it('kennt nur Szenen und Themen, die es gibt', () => {
    const bekannt = [...SCENES.map((s) => `szene:${s.id}`), ...THEMEN.map((th) => `thema:${th.id}`)];
    for (const kennung of Object.keys(WISSEN_ERSATZ)) expect(bekannt).toContain(kennung);
    for (const th of THEMEN) {
      if (th.id === 'innerer-aufbau' || th.id === 'photometrie') continue;
      const kennung = `thema:${th.id}`;
      expect(kennung in WISSEN_SLUGS || kennung in WISSEN_ERSATZ, kennung).toBe(true);
    }
  });
});

describe('wissenAdresse', () => {
  const stamm = `${import.meta.env.BASE_URL}wissen/`;

  it('nennt die Seite in beiden Sprachen', () => {
    expect(wissenAdresse('de', 'objekt:neptune')).toBe(`${stamm}de/neptun/`);
    expect(wissenAdresse('en', 'thema:ringe')).toBe(`${stamm}en/planetary-rings/`);
  });

  it('führt ohne Kennung zur Übersicht', () => {
    expect(wissenAdresse('de')).toBe(`${stamm}de/`);
    expect(wissenAdresse('en', null)).toBe(`${stamm}en/`);
  });
});
