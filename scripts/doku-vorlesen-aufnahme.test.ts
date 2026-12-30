import { describe, expect, it, vi } from 'vitest';
import { JSDOM } from 'jsdom';
import { einspaltigeSeite } from './doku-vorlage.ts';
import { abschnitte } from './vorlesen/abschnitte.ts';

const INHALT = `<h1>Titel</h1>
<div class="teil-kopf"><h2 id="kurz">Kurz erklärt</h2></div>
<p>Kurzer Text.</p>
<p data-stumm>Hinweis, der nicht gelesen wird.</p>
<div class="teil-kopf"><h2 id="genauer">Genauer erklärt</h2></div>
<p>Erster genauer Absatz.</p>
<p>Zweiter genauer Absatz.</p>`;

/** Titel 0–2, „Kurz erklärt“ 3–4, Text 5–20, „Genauer erklärt“ 21–22, Absätze 23–50 und 51–75. */
const ZEITEN = [[0, 2], [3, 4], [5, 20], [21, 22], [23, 50], [51, 75]];
const SPEICHER = 'orrery.vorlesen.v1';

function html(inhalt: string, zeiten: number[][] | null, bild?: string): string {
  const seite = einspaltigeSeite({
    sprache: 'de',
    kopf: { titelSeite: 'T', beschreibung: 'B', adresseEigen: 'x', adresseDe: 'x', adresseEn: 'x', wurzel: '../', stylesheet: 'x.css' },
    kopfTitel: 'Wissen',
    sprachwahl: '',
    inhalt,
    vorlesenBild: bild,
  });
  return zeiten === null ? seite : seite.replace('</main>', `</main>\n<script type="application/json" id="vorlesen-aufnahme">${
    JSON.stringify({ datei: '../ton/de/x-12345678.mp3', zeiten })}</script>`);
}

interface Wahl {
  inhalt?: string;
  bild?: string;
  zeiten?: number[][] | null;
  stimme?: boolean;
  gespeichert?: string;
  gesperrt?: boolean;
  lautstaerkeFest?: boolean;
  abspielFehler?: string;
}

function laden(wahl: Wahl = {}) {
  const gesprochen: { text: string; volume?: number; rate?: number; onend: (() => void) | null }[] = [];
  const aufrufe: string[] = [];
  const zustand = { t: 0, paused: true, volume: 1, muted: false, rate: 1, ende: false };
  class Aeusserung {
    onend: (() => void) | null = null;
    constructor(public text: string) {}
  }
  const stimmen = wahl.stimme === false ? [] : [{ lang: 'de-DE', localService: true, default: true }];
  const fenster = new JSDOM(html(wahl.inhalt ?? INHALT, wahl.zeiten === undefined ? ZEITEN : wahl.zeiten, wahl.bild), {
    runScripts: 'dangerously',
    url: 'https://orrery3d.de/wissen/de/x/',
    beforeParse(w) {
      Object.assign(w, {
        speechSynthesis: { getVoices: () => stimmen, speak: (u: never) => gesprochen.push(u), cancel: () => undefined },
        SpeechSynthesisUtterance: Aeusserung,
      });
      const element = w.HTMLMediaElement.prototype;
      const angabe = (name: string, get: () => unknown, set?: (v: never) => void) =>
        Object.defineProperty(element, name, { configurable: true, get, set: set ?? (() => undefined) });
      angabe('currentTime', () => zustand.t, (v: number) => { zustand.t = v; });
      angabe('paused', () => zustand.paused);
      angabe('ended', () => zustand.ende);
      angabe('error', () => null);
      angabe('volume', () => (wahl.lautstaerkeFest ? 1 : zustand.volume), (v: number) => { zustand.volume = v; });
      angabe('muted', () => zustand.muted, (v: boolean) => { zustand.muted = v; });
      angabe('playbackRate', () => zustand.rate, (v: number) => { zustand.rate = v; });
      element.play = function play(this: HTMLMediaElement) {
        aufrufe.push('play');
        if (wahl.abspielFehler) return Promise.reject(Object.assign(new Error('x'), { name: wahl.abspielFehler }));
        zustand.paused = false;
        return Promise.resolve();
      };
      element.pause = () => { aufrufe.push('pause'); zustand.paused = true; };
      element.load = () => { aufrufe.push('load'); };
      if (wahl.gespeichert !== undefined) w.localStorage.setItem(SPEICHER, wahl.gespeichert);
      if (wahl.gesperrt) {
        Object.defineProperty(w, 'localStorage', { get() { throw new Error('gesperrt'); } });
      }
    },
  }).window;
  const d = fenster.document;
  const el = (s: string) => d.querySelector(s) as HTMLElement;
  const audio = () => d.querySelector('audio') as HTMLAudioElement | null;
  /** Wie im Browser: Die Aufnahme ist an einer Stelle und meldet sie. */
  const bei = (t: number) => {
    zustand.t = t;
    audio()!.dispatchEvent(new fenster.Event('timeupdate'));
  };
  const anhoeren = (teil: 'kurz' | 'genauer') => el(`#${teil}`).parentElement!.querySelector('button') as HTMLButtonElement;
  const markiert = () => d.querySelector('.vorlesen-aktiv')?.textContent ?? null;
  const regler = () => el('input[type="range"]') as HTMLInputElement;
  const stellen = (wert: number, los = false) => {
    regler().value = String(wert);
    regler().dispatchEvent(new fenster.Event(los ? 'change' : 'input'));
  };
  const gespeichert = () => (wahl.gesperrt ? null : fenster.localStorage.getItem(SPEICHER));
  const gedrueckt = () => [...d.querySelectorAll('[data-teil]')].map((b) => b.getAttribute('aria-pressed'));
  /** „wird vorgelesen“ liegt an der Stelle des Knopfs der Überschrift. */
  const liest = (teil: 'kurz' | 'genauer') => anhoeren(teil).parentElement!.classList.contains('laeuft');
  const kapitel = (teil: 'kurz' | 'genauer') => el(`[data-teil="${teil}"]`);
  const fuellung = () => ['kurz', 'genauer'].map((t) => Number(kapitel(t as 'kurz').style.getPropertyValue('--stand')));
  return { fenster, d, el, audio, bei, anhoeren, markiert, regler, stellen, gespeichert, gedrueckt, gesprochen, aufrufe, zustand, liest, kapitel, fuellung };
}
const warten = () => new Promise((fertig) => setTimeout(fertig, 20));

describe('Aufnahme: Angebot', () => {
  it('dieselben Abschnitte wie beim Aufnehmen', () => {
    expect(abschnitte(html(INHALT, null))).toHaveLength(ZEITEN.length);
  });
  it('Knöpfe an beiden Überschriften mit Dauer; nichts wird vor dem Klick geladen oder gespeichert', () => {
    const s = laden();
    expect(s.anhoeren('kurz').textContent).toBe('Anhören · 0:17');
    expect(s.anhoeren('genauer').textContent).toBe('Anhören · 0:54');
    expect(s.anhoeren('kurz').getAttribute('aria-label')).toBe('Anhören · 0:17: Kurz erklärt');
    expect((s.anhoeren('kurz').parentElement as HTMLElement).hidden).toBe(false);
    expect([s.audio(), s.aufrufe, s.gespeichert(), s.el('#vorlesen-leiste').hidden]).toEqual([null, [], null, true]);
  });
  it('auch ohne Browserstimme angeboten', () => {
    const s = laden({ stimme: false });
    expect([s.el('#vorlesen-knopf').hidden, s.anhoeren('kurz').parentElement!.hidden]).toEqual([false, false]);
  });
  it('ohne Aufnahme und ohne Stimme bleibt alles verborgen', () => {
    const s = laden({ stimme: false, zeiten: null });
    expect([s.el('#vorlesen-knopf').hidden, s.anhoeren('kurz').parentElement!.hidden]).toEqual([true, true]);
  });
  it('passt die Zahl der Zeiten nicht, liest die Browserstimme ohne Dauer', async () => {
    const s = laden({ zeiten: ZEITEN.slice(1) });
    expect(s.anhoeren('kurz').textContent).toBe('Anhören');
    s.anhoeren('kurz').click();
    await warten();
    expect([s.gesprochen[0]!.text, s.audio()]).toEqual(['Kurz erklärt', null]);
  });
  it('Seite ohne die beiden Teile: keine Knöpfe, eine einzelne Rille ohne Umschalter, kein Halt', () => {
    const s = laden({ inhalt: '<h1>Übersicht</h1><p>Text.</p>', zeiten: [[0, 1], [2, 3]] });
    expect(s.d.querySelector('.anhoeren')).toBeNull();
    s.el('#vorlesen-knopf').click();
    expect([s.kapitel('kurz').hidden, s.kapitel('genauer').hidden, s.el('.vl-einzeln').hidden]).toEqual([true, true, false]);
    expect(s.el('.vl-einzeln small').textContent).toBe('0:03');
    s.bei(2.5);
    expect(Number(s.el('.vl-einzeln').style.getPropertyValue('--stand'))).toBeCloseTo(2.5 / 3, 3);
    expect(s.markiert()).toBe('Text.');
  });
});

describe('Aufnahme: Ablauf', () => {
  it('Start je Teil setzt an der Überschrift an und nennt die Computerstimme', () => {
    const s = laden();
    s.anhoeren('genauer').click();
    expect(s.audio()!.getAttribute('src')).toBe('../ton/de/x-12345678.mp3');
    expect(s.audio()!.preload).toBe('none');
    expect([s.zustand.t, s.markiert(), s.el('.vl-kennung').hidden]).toEqual([20.9, 'Genauer erklärt', false]);
    expect(s.gedrueckt()).toEqual(['false', 'true']);
    expect([s.liest('genauer'), s.liest('kurz')]).toEqual([true, false]);
    expect(s.anhoeren('genauer').parentElement!.textContent).toBe('Anhören · 0:54wird vorgelesen');
    expect(s.anhoeren('kurz').textContent).toBe('Anhören · 0:17');
    expect(s.d.activeElement).toBe(s.el('[data-aktion="pause"]'));
  });
  it('Kopfknopf beginnt oben beim Titel, weiter unten bei „Genauer erklärt“', () => {
    const oben = laden();
    oben.el('#vorlesen-knopf').click();
    expect([oben.zustand.t, oben.markiert()]).toEqual([0, 'Titel']);
    expect(oben.d.activeElement).toBe(oben.el('[data-aktion="pause"]'));
    const unten = laden();
    Object.defineProperty(unten.fenster, 'pageYOffset', { value: 900 });
    unten.el('#genauer').getBoundingClientRect = () => ({ top: 100, bottom: 140, height: 40 }) as DOMRect;
    unten.el('#vorlesen-knopf').click();
    expect(unten.markiert()).toBe('Genauer erklärt');
  });
  it('die Hervorhebung folgt den Zeiten', () => {
    const s = laden();
    s.anhoeren('kurz').click();
    s.bei(4.8);
    expect(s.markiert()).toBe('Kurz erklärt');
    s.bei(4.95);
    expect(s.markiert()).toBe('Kurzer Text.');
  });
  it('hält nach „Kurz erklärt“ hinter dem letzten Wort an und bietet das Weiterlesen an', () => {
    const s = laden();
    s.anhoeren('kurz').click();
    s.bei(20.1);
    expect(s.zustand.paused).toBe(false);
    s.el('[data-aktion="pause"]').focus();
    s.bei(20.25);
    expect([s.zustand.paused, s.el('.vl-weiter').hidden, s.el('#vorlesen-leiste').hidden]).toEqual([true, false, false]);
    expect(s.el('.vl-weiter').textContent).toBe('Weiter mit ‚Genauer erklärt‘ 0:54');
    expect([s.gedrueckt(), s.fuellung(), s.liest('kurz')]).toEqual([['true', 'false'], [1, 0], false]);
    expect(s.d.activeElement).toBe(s.el('.vl-weiter'));
    // Im Haltezustand tritt Start/Pause hinter „Weiter mit …“ zurück.
    expect(s.el('#vorlesen-leiste').classList.contains('vl-halt')).toBe(true);
    expect(s.markiert()).toBeNull();
    s.el('.vl-weiter').click();
    expect([s.zustand.paused, s.zustand.t, s.markiert(), s.el('.vl-weiter').hidden]).toEqual([false, 20.9, 'Genauer erklärt', true]);
  });
  it('ein verspätetes Zeitsignal hält ebenfalls vor „Genauer erklärt“ an', () => {
    const s = laden();
    s.anhoeren('kurz').click();
    s.bei(22);
    expect([s.zustand.paused, s.el('.vl-weiter').hidden]).toEqual([true, false]);
  });
  it('im Halt führen Pause-Knopf und „Absatz vor“ in „Genauer erklärt“, „zurück“ wiederholt', () => {
    for (const [aktion, ziel] of [['pause', 'Genauer erklärt'], ['vor', 'Genauer erklärt'], ['zurueck', 'Kurzer Text.']]) {
      const s = laden();
      s.anhoeren('kurz').click();
      s.bei(20.3);
      s.el(`[data-aktion="${aktion}"]`).click();
      expect([s.zustand.paused, s.markiert()]).toEqual([false, ziel]);
    }
  });
  it('am Ende der Aufnahme schließt die Leiste', () => {
    const s = laden();
    s.anhoeren('genauer').click();
    s.zustand.ende = true;
    s.audio()!.dispatchEvent(new s.fenster.Event('ended'));
    expect([s.el('#vorlesen-leiste').hidden, s.markiert()]).toEqual([true, null]);
  });
  it('an der Überschrift steht beim Lesen und in der Pause nur der Hinweis, kein Pause- oder Weiter-Knopf', () => {
    const s = laden();
    s.anhoeren('kurz').click();
    s.bei(9);
    const platz = s.anhoeren('kurz').parentElement!;
    for (const pausiert of [false, true]) {
      if (pausiert) s.el('[data-aktion="pause"]').click();
      expect([s.liest('kurz'), platz.classList.contains('spielt'), s.zustand.paused]).toEqual([true, !pausiert, pausiert]);
      expect(platz.querySelector('button')!.textContent).toBe('Anhören · 0:17');
      expect(platz.querySelector('.liest')!.textContent).toBe('wird vorgelesen');
      expect(platz.textContent).not.toMatch(/Pause|Weiter/);
    }
    // Der verdeckte Knopf bricht nichts ab.
    s.anhoeren('kurz').click();
    expect([s.zustand.paused, s.zustand.t]).toEqual([true, 9]);
    s.el('[data-aktion="pause"]').click();
    expect([s.zustand.paused, s.zustand.t]).toEqual([false, 9]);
  });
  it('Kapitel: Breite nach Dauer, Füllung zeigt den Stand', () => {
    const s = laden();
    s.anhoeren('kurz').click();
    expect(['kurz', 'genauer'].map((t) => s.kapitel(t as 'kurz').textContent!.trim())).toEqual(['Kurz 0:17', 'Genauer 0:54']);
    expect(['kurz', 'genauer'].map((t) => Number(s.kapitel(t as 'kurz').style.flexGrow))).toEqual([17, 54]);
    expect(s.kapitel('genauer').getAttribute('aria-label')).toBe('Genauer erklärt, 0:54');
    s.bei(11.5);
    expect(s.fuellung()).toEqual([0.5, 0]);
    s.kapitel('genauer').click();
    s.bei(48);
    expect(s.fuellung()[0]).toBe(1);
    expect(s.fuellung()[1]).toBeCloseTo(0.5, 3);
  });
  it('mit Browserstimme: Breite und Stand nach Textlänge, ohne Zeitangabe', async () => {
    const s = laden({ zeiten: null });
    s.anhoeren('kurz').click();
    await warten();
    expect(['kurz', 'genauer'].map((t) => s.kapitel(t as 'kurz').textContent!.trim())).toEqual(['Kurz', 'Genauer']);
    expect(Number(s.kapitel('genauer').style.flexGrow)).toBeGreaterThan(Number(s.kapitel('kurz').style.flexGrow));
    s.gesprochen.at(-1)!.onend!();
    expect(s.fuellung()[0]).toBeCloseTo('Kurz erklärt'.length / ('Kurz erklärt'.length + 'Kurzer Text.'.length), 3);
  });
  it('im Halt führt ein Klick auf das Kapitel „Kurz“ an dessen Anfang', () => {
    const s = laden();
    s.anhoeren('kurz').click();
    s.bei(20.3);
    s.kapitel('kurz').click();
    expect([s.zustand.paused, s.zustand.t, s.el('.vl-weiter').hidden]).toEqual([false, 2.9, true]);
  });
  it('links stehen Name und Bild: bei Körperseiten das Kugelbild, sonst das gezeichnete Zeichen', () => {
    const ohne = laden({ inhalt: '<p class="brotkrumen"><span aria-current="page">Mars</span></p>' + INHALT, zeiten: null });
    expect([ohne.el('.vl-titel').textContent, ohne.el('.vl-bild').tagName.toLowerCase()]).toEqual(['Mars', 'svg']);
    const mit = laden({ bild: '../../bilder/kugel-mars-160.webp' });
    expect([mit.el('.vl-titel').textContent, mit.el('img.vl-bild').getAttribute('src')]).toEqual(['Wissen', '../../bilder/kugel-mars-160.webp']);
  });
  it('Wechsel über die Leiste und über den anderen Überschriftenknopf', () => {
    const s = laden();
    s.anhoeren('kurz').click();
    s.el('[data-teil="genauer"]').click();
    expect([s.zustand.t, s.markiert()]).toEqual([20.9, 'Genauer erklärt']);
    s.bei(30);
    s.el('[data-teil="genauer"]').click();
    expect(s.zustand.t).toBe(30);
    s.anhoeren('kurz').click();
    expect([s.zustand.t, s.markiert()]).toEqual([2.9, 'Kurz erklärt']);
  });
  it('Absatzsprung über die Zeiten', () => {
    const s = laden();
    s.anhoeren('genauer').click();
    s.el('[data-aktion="vor"]').click();
    expect([s.zustand.t, s.markiert()]).toEqual([22.9, 'Erster genauer Absatz.']);
    s.el('[data-aktion="zurueck"]').click();
    expect(s.zustand.t).toBe(20.9);
  });
  it('Escape beendet und gibt den Fokus an den Auslöser zurück', () => {
    const s = laden();
    s.anhoeren('kurz').click();
    (s.el('[data-aktion="pause"]') as HTMLButtonElement).focus();
    s.fenster.dispatchEvent(new s.fenster.KeyboardEvent('keydown', { key: 'Escape' }));
    expect([s.el('#vorlesen-leiste').hidden, s.zustand.paused]).toEqual([true, true]);
    expect(s.d.activeElement).toBe(s.anhoeren('kurz'));
  });
  it('hält das System die Aufnahme an, folgt die Leiste', () => {
    const s = laden();
    s.anhoeren('kurz').click();
    s.zustand.paused = true;
    s.audio()!.dispatchEvent(new s.fenster.Event('pause'));
    expect(s.el('[data-aktion="pause"]').getAttribute('aria-label')).toBe('Weiter');
  });
});

describe('Aufnahme: Tempo, Lautstärke, Merken', () => {
  it('Tempo ändert die Abspielgeschwindigkeit und wird gemerkt', () => {
    const s = laden();
    s.anhoeren('kurz').click();
    s.el('[data-aktion="tempo"]').click();
    expect(s.zustand.rate).toBe(1.25);
    expect(JSON.parse(s.gespeichert()!)).toEqual({ lautstaerke: 1, tempo: 1.25 });
  });
  it('Regler wirkt sofort und wird gemerkt; Lautsprecher schaltet stumm und wieder laut', () => {
    const s = laden();
    s.anhoeren('kurz').click();
    s.stellen(40);
    expect([s.zustand.volume, s.regler().getAttribute('aria-valuetext')]).toEqual([0.4, '40 %']);
    expect(JSON.parse(s.gespeichert()!)).toEqual({ lautstaerke: 0.4, tempo: 1 });
    const stumm = s.el('[data-aktion="stumm"]');
    stumm.click();
    expect([s.zustand.muted, s.regler().value, stumm.getAttribute('aria-label')]).toEqual([true, '0', 'Ton an']);
    stumm.click();
    expect([s.zustand.muted, s.regler().value, stumm.getAttribute('aria-label')]).toEqual([false, '40', 'Ton aus']);
  });
  it('gemerkte Werte gelten beim nächsten Besuch', () => {
    const s = laden({ gespeichert: '{"lautstaerke":0.25,"tempo":0.8}' });
    s.anhoeren('kurz').click();
    expect([s.zustand.volume, s.zustand.rate, s.regler().value]).toEqual([0.25, 0.8, '25']);
  });
  it.each(['kaputt{', 'null', '{"lautstaerke":7,"tempo":3}'])('unbrauchbarer Speicher %s ergibt Vorgaben', (gespeichert) => {
    const s = laden({ gespeichert });
    s.anhoeren('kurz').click();
    expect([s.zustand.volume, s.zustand.rate]).toEqual([1, 1]);
  });
  it('gesperrter Speicher stört nicht', () => {
    const s = laden({ gesperrt: true });
    s.anhoeren('kurz').click();
    s.stellen(10);
    s.el('[data-aktion="tempo"]').click();
    expect([s.zustand.volume, s.zustand.rate]).toEqual([0.1, 1.25]);
  });
  it('lässt sich die Lautstärke nicht setzen, fehlt der Regler', () => {
    expect(laden({ lautstaerkeFest: true }).el('.vl-laut').hidden).toBe(true);
    expect(laden().el('.vl-laut').hidden).toBe(false);
  });
});

describe('Browserstimme mit Teilen und Lautstärke', () => {
  it('überspringt Stummes, hält nach „Kurz erklärt“ an und liest auf Wunsch weiter', async () => {
    const s = laden({ zeiten: null });
    s.anhoeren('kurz').click();
    await warten();
    for (let i = 0; i < 10 && s.el('.vl-weiter').hidden; i += 1) s.gesprochen.at(-1)!.onend!();
    expect(s.gesprochen.map((u) => u.text)).toEqual(['Kurz erklärt', 'Kurzer Text.']);
    expect([s.el('.vl-weiter').textContent, s.el('.vl-kennung').hidden]).toEqual(['Weiter mit ‚Genauer erklärt‘', true]);
    s.el('.vl-weiter').click();
    await warten();
    expect(s.gesprochen.at(-1)!.text).toBe('Genauer erklärt');
  });
  it('neue Lautstärke: erst nach dem Loslassen setzt der laufende Satz neu an', async () => {
    const s = laden({ zeiten: null });
    s.anhoeren('kurz').click();
    await warten();
    s.stellen(50);
    await warten();
    expect(s.gesprochen).toHaveLength(1);
    s.stellen(50, true);
    await warten();
    expect([s.gesprochen.length, s.gesprochen.at(-1)!.volume]).toEqual([2, 0.5]);
  });
});

describe('Aufnahme: Ladefehler', () => {
  it('die Browserstimme übernimmt beim selben Abschnitt', async () => {
    const s = laden();
    s.anhoeren('genauer').click();
    s.bei(30);
    s.audio()!.dispatchEvent(new s.fenster.Event('error'));
    await warten();
    expect([s.gesprochen.at(-1)!.text, s.markiert(), s.el('.vl-kennung').hidden]).toEqual([
      'Erster genauer Absatz.', 'Erster genauer Absatz.', true,
    ]);
  });
  it('auch wenn der Abspielversuch abgelehnt wird; ein Abbruch zählt nicht', async () => {
    const s = laden({ abspielFehler: 'NotSupportedError' });
    s.anhoeren('kurz').click();
    // Die Ablehnung wird erst nach dem Klick verarbeitet; unter Last reicht eine feste Wartezeit nicht.
    await vi.waitFor(() => expect(s.gesprochen.at(-1)?.text).toBe('Kurz erklärt'));
    const abbruch = laden({ abspielFehler: 'AbortError' });
    abbruch.anhoeren('kurz').click();
    await warten();
    expect(abbruch.gesprochen).toHaveLength(0);
  });
  it('ohne Browserstimme erscheint eine Meldung, „Weiter“ versucht es erneut', () => {
    const s = laden({ stimme: false });
    s.anhoeren('kurz').click();
    s.audio()!.dispatchEvent(new s.fenster.Event('error'));
    expect(s.el('.vl-meldung').textContent).toBe('Die Aufnahme lässt sich gerade nicht laden.');
    expect(s.el('#vorlesen-leiste').hidden).toBe(false);
    s.el('[data-aktion="pause"]').click();
    expect([s.el('.vl-meldung').textContent, s.aufrufe.filter((a) => a === 'play').length]).toEqual(['', 2]);
  });
});
