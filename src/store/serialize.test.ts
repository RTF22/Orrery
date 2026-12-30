import { describe, it, expect } from 'vitest';
import { DEFAULT_STATE, useStore } from './index';
import { toShareable, fromShareable, encodePatch, decodePatch } from './serialize';
import type { AppState } from './types';
import { bodyIndex } from '../data';
import { fokusAbstand } from '../sim/scale';

const abgewandelt = (): AppState => {
  const s = structuredClone(DEFAULT_STATE);
  s.time.jd = 2461294.5;
  s.time.rateDaysPerSec = -30;
  s.scale.distanceExponent = 0.42;
  s.camera.targetId = 'saturn';
  s.camera.mode = 'attached';
  s.visible.mercury = false;
  return s;
};

describe('toShareable', () => {
  it('liefert für den Standardzustand ein leeres Objekt', () => {
    expect(toShareable(structuredClone(DEFAULT_STATE))).toEqual({});
  });

  it('nimmt ausschließlich Abweichungen auf', () => {
    const patch = toShareable(abgewandelt());
    const text = JSON.stringify(patch);
    expect(text).toContain('saturn');
    expect(text).not.toContain('brightness');
    expect(text.length).toBeLessThan(300);
  });

  it('nimmt eine Abweichung von display.shadows auf, der Standardzustand bleibt leer', () => {
    // Task 2: display.shadows ist ein gewöhnliches Feld unter display —
    // diff ist generisch, aber dieser Test belegt es konkret statt es nur
    // anzunehmen.
    const state = structuredClone(DEFAULT_STATE);
    state.display.shadows = false;
    expect(toShareable(state)).toEqual({ display: { shadows: false } });
    expect(toShareable(structuredClone(DEFAULT_STATE))).toEqual({});
  });

  it('nimmt display.milchstrasse nur als Abweichung auf, Standard ist an', () => {
    expect(DEFAULT_STATE.display.milchstrasse).toBe(true);
    const state = structuredClone(DEFAULT_STATE);
    state.display.milchstrasse = false;
    expect(toShareable(state)).toEqual({ display: { milchstrasse: false } });
  });
});

describe('toShareable: ui.eingebettet ist nie Teil eines Patches (Feature Einbettung, Schritt 1)', () => {
  it('lässt ui.eingebettet auch bei „true" weg — Laufzeittatsache, kein Zustand zum Teilen', () => {
    const state = structuredClone(DEFAULT_STATE);
    state.ui.eingebettet = true;
    expect(toShareable(state)).toEqual({});
  });

  it('lässt es auch neben anderen Abweichungen weg', () => {
    const state = structuredClone(DEFAULT_STATE);
    state.ui.eingebettet = true;
    state.camera.targetId = 'mars';
    state.camera.mode = 'attached';
    const patch = toShareable(state);
    expect((patch.ui as Record<string, unknown> | undefined)?.eingebettet).toBeUndefined();
    expect((patch.camera as { targetId: string }).targetId).toBe('mars');
  });
});

describe('toShareable: ui.zentrallinie ist nie Teil eines Patches', () => {
  it('lässt ui.zentrallinie auch bei „true" weg', () => {
    const state = structuredClone(DEFAULT_STATE);
    state.ui.zentrallinie = true;
    expect(toShareable(state)).toEqual({});
  });
});

describe('toShareable: ui.ereignis ist nie Teil eines Patches', () => {
  it('lässt ui.ereignis samt Haltepunkt weg', () => {
    const state = structuredClone(DEFAULT_STATE);
    state.ui.ereignis = { kennung: 'sofi-2027-08-02', stopJd: 2461000.5, ansicht: 'all', blick: null, tempoDavor: 1 };
    // Der Abstand zählt als eigener Fokusabstand (kameraOhneEreignis); hier
    // steht er schon darauf, damit nur das Ereignisfeld geprüft wird.
    state.camera.distance = fokusAbstand(bodyIndex[state.camera.targetId]!, state.scale);
    expect(toShareable(state)).toEqual({ camera: { distance: state.camera.distance } });
  });
});

describe('Round-Trip', () => {
  it('stellt den Zustand über toShareable und fromShareable exakt wieder her', () => {
    const original = abgewandelt();
    expect(fromShareable(toShareable(original))).toEqual(original);
  });

  it('stellt den Zustand über die URL-Kodierung exakt wieder her', () => {
    const original = abgewandelt();
    expect(gelesen(encodePatch(toShareable(original)))).toEqual(original);
  });

  it('kodiert URL-sicher', () => {
    const fragment = encodePatch(toShareable(abgewandelt()));
    expect(fragment).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it('fällt bei beschädigtem Fragment auf den Standardzustand zurück', () => {
    expect(gelesen('kein-gueltiges-base64!!')).toEqual(DEFAULT_STATE);
    expect(gelesen('')).toEqual(DEFAULT_STATE);
  });

  // Ruling 2: Der Base64-Pfad läuft über TextEncoder/TextDecoder statt über
  // das veraltete escape/unescape-Idiom. Ein Zeichen außerhalb von ASCII
  // deckt genau diesen Pfad ab — mit escape/unescape wäre das Ergebnis
  // beschädigt oder der Aufruf hätte eine Deprecation-Warnung ausgelöst.
  it('behält ein Nicht-ASCII-Zeichen beim Kodieren und Dekodieren exakt bei', () => {
    const original = structuredClone(DEFAULT_STATE);
    // camera.targetId wird inzwischen gegen bodyIndex geprüft (pruefer.ts) und
    // ließe ein frei erfundenes Nicht-ASCII-Ziel gar nicht mehr durch; visible
    // erlaubt dagegen freie Schlüssel und trägt das Zeichen hier stellvertretend.
    original.visible['körper-über'] = true;
    expect(gelesen(encodePatch(toShareable(original)))).toEqual(original);
  });
});

/** Zustand aus einem Fragment; ein beschädigtes ergibt den Standardzustand. */
const gelesen = (fragment: string): AppState => fromShareable(decodePatch(fragment) ?? {});

/** Base64URL-Kodierung von rohem Text, unabhängig von encodePatch — baut
 * Fragmente, die encodePatch so nie erzeugen würde (etwa mit einem
 * __proto__-Schlüssel oder ungültigem JSON), um das Lesen direkt gegen
 * beliebige Fragmente zu prüfen. */
function zuFragment(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binaer = '';
  for (const b of bytes) binaer += String.fromCharCode(b);
  return btoa(binaer).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

describe('gelesenes Fragment — Robustheit gegen manipulierte Fragmente', () => {
  it('lässt sich nicht per __proto__-Schlüssel im Fragment auf den Prototyp durchgreifen', () => {
    // Objektliteral-Syntax würde __proto__ selbst als Prototyp interpretieren
    // statt als Eigenschaft — deshalb hier ein wörtlicher JSON-Text, genauso
    // wie ein Angreifer ihn im URL-Fragment platzieren würde.
    const fragment = zuFragment('{"__proto__":{"polluted":true}}');
    const ergebnis = gelesen(fragment);

    expect(Object.getPrototypeOf(ergebnis)).toBe(Object.prototype);
    expect(Object.prototype.hasOwnProperty.call(ergebnis, 'polluted')).toBe(false);
    expect((ergebnis as unknown as Record<string, unknown>).polluted).toBeUndefined();
  });

  it('fällt bei gültigem Base64, das kein gültiges JSON ergibt, auf den Standardzustand zurück', () => {
    // Unterscheidet sich vom Test oben mit ungültigen Base64-Zeichen: hier
    // ist die Base64-Dekodierung selbst erfolgreich, erst JSON.parse scheitert.
    const fragment = zuFragment('das ist kein JSON {');
    expect(gelesen(fragment)).toEqual(DEFAULT_STATE);
  });
});

describe('diff-Grenze: nur Hinzufügungen und Änderungen', () => {
  // diff bildet ausschließlich vom Standard abweichende Schlüssel ab, niemals
  // aus dem aktuellen Zustand gelöschte. Das ist nur deshalb unschädlich, weil
  // visible im Standardzustand leer ist — es kann also nie unter seinen
  // Standard "schrumpfen". Bekäme visible künftig nicht-leere Standardeinträge,
  // müsste diff zuerst lernen, Löschungen darzustellen; dieser Test macht eine
  // solche Änderung sichtbar, statt sie als stillen Datenverlust in einem
  // geteilten Link enden zu lassen.
  it('geht davon aus, dass DEFAULT_STATE.visible leer ist', () => {
    expect(DEFAULT_STATE.visible).toEqual({});
  });
});

describe('toggleVisible', () => {
  // Ruling 1: Erneutes Anzeigen muss den Schlüssel aus `visible` entfernen,
  // nicht auf `true` setzen — sonst wächst das geteilte Fragment mit jedem
  // Aus- und wieder Einblenden eines Körpers unbegrenzt weiter.
  it('kehrt nach Ausblenden und erneutem Anzeigen zu einem leeren visible-Objekt zurück', () => {
    useStore.getState().replaceAll(structuredClone(DEFAULT_STATE));

    useStore.getState().toggleVisible('mercury');
    expect(useStore.getState().visible).toEqual({ mercury: false });

    useStore.getState().toggleVisible('mercury');
    expect(useStore.getState().visible).toEqual({});
  });
});

describe('decodePatch', () => {
  it('null bei beschädigtem Fragment, leeres Objekt bei leerem Fragment', () => {
    // F4: die beiden Fälle müssen unterscheidbar bleiben, damit startZustand
    // bei einem defekten Link auf die Sitzung zurückfallen kann (Ruling 5)
    // statt ihn wie ein gültig-leeres Fragment zu behandeln.
    expect(decodePatch('!!!')).toBeNull();
    expect(decodePatch('')).toEqual({});
    expect(decodePatch(encodePatch({ time: { paused: true } }))).toEqual({ time: { paused: true } });
  });
});

describe('gelesenes Fragment — Prüfung (Pflichtpunkt 4b)', () => {
  it('fällt bei unbekannter Sprache auf Deutsch zurück und behält den Rest', () => {
    const s = gelesen(encodePatch({ ui: { language: 'fr' }, time: { paused: true } }));
    expect(s.ui.language).toBe('de');
    expect(s.time.paused).toBe(true);
  });

  it('verwirft ein Feld mit falschem Typ, nicht das Fragment', () => {
    const s = gelesen(encodePatch({ time: { jd: 'x', rateDaysPerSec: 7 } }));
    expect(s.time.jd).toBe(DEFAULT_STATE.time.jd);
    expect(s.time.rateDaysPerSec).toBe(7);
  });

  it('hat eine dunkle Nachtseite als Standard; alte Stände ohne eigenen Wert übernehmen ihn', () => {
    expect(DEFAULT_STATE.display.nightFill).toBe(0.12);
    expect(gelesen(encodePatch({ display: { belts: false } })).display.nightFill).toBe(0.12);
    for (const eigener of [0, 0.25, 0.4]) {
      expect(gelesen(encodePatch({ display: { nightFill: eigener } })).display.nightFill).toBe(eigener);
    }
  });

  it('ergänzt display.wolken bei alten Ständen als an und behält ein gespeichertes Aus', () => {
    expect(gelesen(encodePatch({ display: { belts: false } })).display.wolken).toBe(true);
    expect(gelesen(encodePatch({ display: { wolken: 1 } })).display.wolken).toBe(true);
    expect(gelesen(encodePatch({ display: { wolken: false } })).display.wolken).toBe(false);
  });

  it('ergänzt display.milchstrasse bei alten Links und verwirft einen falschen Typ', () => {
    expect(gelesen(encodePatch({ display: { belts: false } })).display.milchstrasse).toBe(true);
    const s = gelesen(encodePatch({ display: { milchstrasse: 'ja', orbits: false } }));
    expect(s.display.milchstrasse).toBe(true);
    expect(s.display.orbits).toBe(false);
    expect(gelesen(encodePatch({ display: { milchstrasse: false } })).display.milchstrasse).toBe(false);
  });

  it('lässt Funktionen im Zustand nicht in den Patch', () => {
    const mitAktion = { ...structuredClone(DEFAULT_STATE), setTime: () => undefined } as unknown as AppState;
    expect(toShareable(mitAktion)).toEqual({});
  });
});

it('ergänzt eine fehlende Lupe aus dem Standard (Zustand von gestern)', () => {
  const s = fromShareable({ camera: { mode: 'geozentrisch', geo: { yaw: 1, pitch: 0.1, fovDeg: 30 } } });
  expect(s.camera.geo).toEqual({ yaw: 1, pitch: 0.1, fovDeg: 30, lupe: 1 });
});
