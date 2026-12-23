import { describe, it, expect } from 'vitest';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Drehbuch, Einstellung } from './drehbuch';
import { SRT_MAX_ZEICHEN } from './untertitel';
import { TON_VORLAUF, alsMessung, anfrageFuer, ausrichtungAusWoertern, argsMusik, argsMux, argsTonspur, argsTonspurMessung, loudnormJson, cacheSchluessel, satzZeiten, schreibeTonlaengen, sprechIntervall, srtAusTon, tonplan, vertone } from './ton';
import type { Ausrichtung, TonEintrag, Vertonung } from './ton';

const SCHLUESSEL = 'test-schluessel-123';

/** Ausrichtung mit 0,1 s je Zeichen ab `start`. */
function ausrichtungFuer(text: string, start = 0): Ausrichtung {
  const zeichen = [...text];
  return { zeichen, von: zeichen.map((_, i) => start + i * 0.1), bis: zeichen.map((_, i) => start + (i + 1) * 0.1) };
}

function einstellung(id: string, de: string, aussprache?: string, dauer = 20): Einstellung {
  return {
    id, dauer, art: 'kamera', jdStart: 0, tageJeSekunde: 0, preset: 'schaubild', anzeige: {},
    sprechtext: { de, en: de }, ...(aussprache !== undefined ? { aussprache: { de: aussprache } } : {}), quellen: [],
  };
}

const buch = (...e: Einstellung[]): Drehbuch => ({ id: 'probe', breite: 100, hoehe: 100, fps: 30, einstellungen: e });

function antwortFuer(text: string, status = 200, kosten = '17'): Response {
  const a = ausrichtungFuer(text);
  const rumpf = status === 200
    ? JSON.stringify({
      audio_base64: Buffer.from('ton').toString('base64'),
      alignment: { characters: a.zeichen, character_start_times_seconds: a.von, character_end_times_seconds: a.bis },
    })
    : `Ungültiger Schlüssel ${SCHLUESSEL}`;
  return new Response(rumpf, { status, headers: { 'character-cost': kosten } });
}

function aufbau(maxZeichen = 10000, status = 200): { v: Vertonung; aufrufe: string[]; zeilen: string[]; schluesselAufrufe: number[] } {
  const aufrufe: string[] = [];
  const zeilen: string[] = [];
  const schluesselAufrufe: number[] = [];
  const v: Vertonung = {
    holen: (_url, init) => {
      const text = (JSON.parse(String(init.body)) as { text: string }).text;
      aufrufe.push(text);
      return Promise.resolve(antwortFuer(text, status));
    },
    schluessel: () => { schluesselAufrufe.push(1); return SCHLUESSEL; },
    ordner: mkdtempSync(join(tmpdir(), 'ton-')),
    maxZeichen,
    protokoll: (z) => zeilen.push(z),
  };
  return { v, aufrufe, zeilen, schluesselAufrufe };
}

describe('anfrageFuer und cacheSchluessel', () => {
  it('Christian für Deutsch, v4 und Stabilität 0,5', () => {
    const a = anfrageFuer('Hallo', 'de');
    expect(a.url).toContain('NBqeXKdZHweef6y0B67V');
    expect(a.url).toContain('with-timestamps');
    expect(a.url).toContain('output_format=mp3_44100_128');
    expect(JSON.parse(a.body)).toEqual({ text: 'Hallo', model_id: 'eleven_v4', voice_settings: { stability: 0.5 } });
  });
  it('Nicholas für Englisch', () => {
    expect(anfrageFuer('Hello', 'en').url).toContain('me4hfvMdsVIdVDhOoFHJ');
  });
  it('Schlüssel ändert sich mit Text oder Sprache, sonst gleich', () => {
    expect(cacheSchluessel('a', 'de')).toBe(cacheSchluessel('a', 'de'));
    expect(cacheSchluessel('a', 'de')).not.toBe(cacheSchluessel('b', 'de'));
    expect(cacheSchluessel('a', 'de')).not.toBe(cacheSchluessel('a', 'en'));
    expect(cacheSchluessel('a', 'de')).toMatch(/^[0-9a-f]{16}$/);
  });
});

describe('Zeichenzeiten', () => {
  it('sprechIntervall überspringt Leerzeichen am Rand', () => {
    const a = ausrichtungFuer(' Hi ');
    const i = sprechIntervall(a);
    expect(i.von).toBeCloseTo(0.1);
    expect(i.bis).toBeCloseTo(0.3);
  });
  it('satzZeiten: „Eins. Zwei.“ ergibt zwei Intervalle in Satzgrenzen', () => {
    const z = satzZeiten(ausrichtungFuer('Eins. Zwei.'), ['Eins.', 'Zwei.']);
    expect(z).toHaveLength(2);
    expect(z[0]!.von).toBeCloseTo(0);
    expect(z[0]!.bis).toBeCloseTo(0.5);
    expect(z[1]!.von).toBeCloseTo(0.6);
    expect(z[1]!.bis).toBeCloseTo(1.1);
  });
  it('satzZeiten wirft bei fehlendem Satz', () => {
    expect(() => satzZeiten(ausrichtungFuer('Eins.'), ['Zwei.'])).toThrow(/Satz nicht/);
  });
});

describe('ausrichtungAusWoertern', () => {
  const woerter = [{ text: 'Eins.', start: 0.1, end: 0.6 }, { text: 'Zwei', start: 1, end: 1.4 }];
  it('verteilt Wortzeiten auf Zeichen, Leerraum füllt die Lücke', () => {
    const a = ausrichtungAusWoertern('Eins. Zwei', woerter);
    expect(a.zeichen.join('')).toBe('Eins. Zwei');
    expect(sprechIntervall(a)).toEqual({ von: 0.1, bis: 1.4 });
    expect(a.von[5]).toBeCloseTo(0.6);
    expect(a.bis[5]).toBeCloseTo(1);
    expect(satzZeiten(a, ['Eins.', 'Zwei'])).toEqual([{ von: 0.1, bis: 0.6 }, { von: 1, bis: 1.4 }]);
  });
  it('wirft bei anderem, fehlendem und überzähligem Wort', () => {
    expect(() => ausrichtungAusWoertern('Eins. Drei', woerter)).toThrow(/Drei/);
    expect(() => ausrichtungAusWoertern('Eins. Zwei Drei', woerter)).toThrow(/Drei/);
    expect(() => ausrichtungAusWoertern('Eins.', woerter)).toThrow(/1 Wörter zu viel/);
  });
});

describe('srtAusTon', () => {
  const text = 'Es sind fünf Monde. Zwei.';
  const d = buch(einstellung('a', 'Es sind 5 Monde. Zwei.', text), einstellung('b', ''));
  it('Zeiten = Tonstart + Satzzeiten, Anzeige mit Ziffern, keine Überlappung', () => {
    const srt = srtAusTon(d, 'de', (i) => (i === 0 ? 10 : 99), () => ausrichtungFuer(text));
    const bloecke = srt.split('\n\n');
    expect(bloecke).toHaveLength(2);
    expect(bloecke[0]).toBe('1\n00:00:10,000 --> 00:00:11,900\nEs sind 5 Monde.');
    expect(bloecke[1]!.startsWith('2\n00:00:12,000 --> 00:00:12,500\nZwei.')).toBe(true);
  });
  it('jeder Eintrag höchstens 84 Zeichen, lange Sätze teilen die Zeit zeichenanteilig', () => {
    const lang = 'Dieser Satz ist sehr lang, sehr lang, und er enthält ziemlich viele Wörter, damit er geteilt werden muss.';
    const dl = buch(einstellung('a', lang));
    const srt = srtAusTon(dl, 'de', () => 0, () => ausrichtungFuer(lang));
    const bloecke = srt.split('\n\n').map((b) => b.split('\n'));
    expect(bloecke.length).toBeGreaterThan(1);
    for (const b of bloecke) {
      expect(b.slice(2).join(' ').length).toBeLessThanOrEqual(SRT_MAX_ZEICHEN);
      const [von, bis] = b[1]!.split(' --> ');
      expect(von! < bis!).toBe(true);
    }
    // lückenlos: Ende eines Häppchens = Anfang des nächsten, Ende des Satzes = Zeichenende
    for (let i = 1; i < bloecke.length; i++) {
      expect(bloecke[i]![1]!.split(' --> ')[0]).toBe(bloecke[i - 1]![1]!.split(' --> ')[1]);
    }
    expect(bloecke[0]![1]!.startsWith('00:00:00,000')).toBe(true);
    expect(bloecke.at(-1)![1]!.endsWith('00:00:10,500')).toBe(true);
  });
  it('wirft mit Kennung, wenn die Ausrichtung fehlt', () => {
    expect(() => srtAusTon(d, 'de', () => 0, () => undefined)).toThrow(/„a“/);
  });
});

describe('vertone', () => {
  const d = buch(einstellung('a', 'Eins.'), einstellung('b', ''), einstellung('c', 'Zwei 2.', 'Zwei zwei.'));

  it('zweimal derselbe Lauf: beim zweiten Mal keine Aufrufe', async () => {
    const { v, aufrufe, zeilen } = aufbau();
    const r1 = await vertone(d, 'de', v);
    expect(aufrufe).toEqual(['Eins.', 'Zwei zwei.']);
    expect(r1.zeichen).toBe(15);
    expect([...r1.aufnahmen.keys()]).toEqual(['a', 'c']);
    const r2 = await vertone(d, 'de', v);
    expect(aufrufe).toHaveLength(2);
    expect(r2.zeichen).toBe(0);
    expect(r2.aufnahmen.get('c')!.ausrichtung.zeichen.join('')).toBe('Zwei zwei.');
    expect(zeilen).toHaveLength(2);
    expect(zeilen.every((z) => z.includes('character-cost 17'))).toBe(true);
    expect(readFileSync(join(v.ordner, 'verbrauch.csv'), 'utf8').trim().split('\n')).toHaveLength(2);
    expect(existsSync(r1.aufnahmen.get('a')!.datei)).toBe(true);
  });

  it('nur: eine Einstellung', async () => {
    const { v, aufrufe } = aufbau();
    await vertone(d, 'de', v, 'c');
    expect(aufrufe).toEqual(['Zwei zwei.']);
  });

  it('Kostendeckel wirft vor dem ersten Aufruf und fragt den Schlüssel nicht ab', async () => {
    const { v, aufrufe, schluesselAufrufe } = aufbau(10);
    await expect(vertone(d, 'de', v)).rejects.toThrow(/Kostendeckel/);
    expect(aufrufe).toHaveLength(0);
    expect(schluesselAufrufe).toHaveLength(0);
  });

  it('Antwort 401 mit Schlüssel im Text: Meldung ohne Schlüssel, mit Status; nichts durchgesickert', async () => {
    const { v } = aufbau(10000, 401);
    let meldung = '';
    try { await vertone(d, 'de', v); } catch (f) { meldung = (f as Error).message; }
    expect(meldung).toContain('401');
    expect(meldung).not.toContain(SCHLUESSEL);
    expect(existsSync(join(v.ordner, 'verbrauch.csv'))).toBe(false);
    const dateien = existsSync(join(v.ordner, 'de', 'probe')) ? readdirSync(join(v.ordner, 'de', 'probe')) : [];
    expect(dateien).toHaveLength(0);
  });

  it('Zwischenspeicher und Verbrauch enthalten den Schlüssel nicht', async () => {
    const { v } = aufbau();
    await vertone(d, 'de', v);
    const alle = [join(v.ordner, 'verbrauch.csv'), ...readdirSync(join(v.ordner, 'de', 'probe')).map((n) => join(v.ordner, 'de', 'probe', n))];
    for (const p of alle) expect(readFileSync(p, 'latin1')).not.toContain(SCHLUESSEL);
  });
});

describe('schreibeTonlaengen', () => {
  it('schreibt Dauern auf 0,01 s und behält vorhandene Einträge', async () => {
    const { v } = aufbau();
    const d = buch(einstellung('a', 'Eins.'));
    const { aufnahmen } = await vertone(d, 'de', v);
    const pfad = join(mkdtempSync(join(tmpdir(), 'laengen-')), 'tonlaengen.json');
    writeFileSync(pfad, JSON.stringify({ 'probe/a': { en: 9.9 }, 'x/y': { de: 1 } }));
    schreibeTonlaengen(pfad, d, 'de', aufnahmen);
    const j = JSON.parse(readFileSync(pfad, 'utf8')) as Record<string, Record<string, number>>;
    expect(j['probe/a']).toEqual({ en: 9.9, de: 0.5 });
    expect(j['x/y']).toEqual({ de: 1 });
  });
});

describe('vertone: Zwischenspeicher und Zeitgrenze', () => {
  const d = buch(einstellung('a', 'Eins.'), einstellung('b', 'Zwei.'), einstellung('c', 'Drei.'));
  const basisVon = (v: Vertonung, id: string): string => {
    const n = readdirSync(join(v.ordner, 'de', 'probe')).find((x) => x.startsWith(`${id}-`) && x.endsWith('.json'))!;
    return join(v.ordner, 'de', 'probe', n.replace(/\.json$/, ''));
  };

  it('.mp3 fehlt: neu angefragt', async () => {
    const { v, aufrufe } = aufbau();
    await vertone(d, 'de', v);
    rmSync(`${basisVon(v, 'b')}.mp3`);
    aufrufe.length = 0;
    await vertone(d, 'de', v);
    expect(aufrufe).toEqual(['Zwei.']);
  });

  it('kaputte .json: neu angefragt, der Deckel zählt sie mit', async () => {
    const { v, aufrufe } = aufbau();
    await vertone(d, 'de', v);
    writeFileSync(`${basisVon(v, 'a')}.json`, '{kaputt');
    aufrufe.length = 0;
    v.maxZeichen = 4;
    await expect(vertone(d, 'de', v)).rejects.toThrow(/Kostendeckel/);
    v.maxZeichen = 5;
    await vertone(d, 'de', v);
    expect(aufrufe).toEqual(['Eins.']);
  });

  it('.json ohne Ausrichtung gilt nicht als Treffer', async () => {
    const { v, aufrufe } = aufbau();
    await vertone(d, 'de', v);
    writeFileSync(`${basisVon(v, 'c')}.json`, JSON.stringify({ text: 'Drei.' }));
    aufrufe.length = 0;
    await vertone(d, 'de', v);
    expect(aufrufe).toEqual(['Drei.']);
  });

  it('Abbruch beim zweiten von drei Aufrufen: der zweite Lauf fragt nur die beiden offenen an', async () => {
    const { v, aufrufe } = aufbau();
    const normal = v.holen;
    let n = 0;
    v.holen = (url, init) => (++n === 2 ? Promise.resolve(new Response('Fehler', { status: 500 })) : normal(url, init));
    await expect(vertone(d, 'de', v)).rejects.toThrow(/500/);
    expect(aufrufe).toEqual(['Eins.']);
    v.holen = normal;
    aufrufe.length = 0;
    await vertone(d, 'de', v);
    expect(aufrufe).toEqual(['Zwei.', 'Drei.']);
    expect(readdirSync(join(v.ordner, 'de', 'probe')).some((x) => x.endsWith('.tmp'))).toBe(false);
  });

  it('Zeitüberschreitung: klare Meldung, keine Wiederholung, Signal wird übergeben', async () => {
    const { v } = aufbau();
    let aufrufe = 0;
    let signal: AbortSignal | null | undefined;
    v.holen = (_u, init) => {
      aufrufe++;
      signal = init.signal;
      return Promise.reject(new DOMException('zu lang', 'TimeoutError'));
    };
    await expect(vertone(d, 'de', v)).rejects.toThrow(/Zeitüberschreitung/);
    expect(aufrufe).toBe(1);
    expect(signal).toBeInstanceOf(AbortSignal);
  });
});

describe('tonplan', () => {
  const mitBlende = (): Drehbuch => buch(
    einstellung('a', 'Eins', undefined, 10),
    { ...einstellung('b', 'Zwei', undefined, 10), uebergang: 'blende' },
    { ...einstellung('c', 'Drei', undefined, 10), uebergang: 'blende' },
  );
  const datei = (id: string): string => `${id}.mp3`;

  it('start = Einstellungsbeginn + Vorlauf; Einstellungen ohne Länge fehlen', () => {
    const plan = tonplan(mitBlende(), (id) => (id === 'b' ? undefined : 5), datei);
    expect(plan.map((p) => p.einstellung)).toEqual(['a', 'c']);
    expect(plan[0]).toEqual({ einstellung: 'a', datei: 'a.mp3', start: TON_VORLAUF, laenge: 5 });
    // c beginnt bei 9 + 9 = 18 (zwei Blenden von je 1 s)
    expect(plan[1]!.start).toBe(18 + TON_VORLAUF);
  });

  it('wirft mit der Kennung, wenn die Stimme nicht in ihre Einstellung passt', () => {
    // a hat wegen der Blende nach ihr 9 s Sprechzeit: 0,5 + 8,1 > 9 − 0,5
    expect(() => tonplan(mitBlende(), (id) => (id === 'a' ? 8.1 : 1), datei)).toThrow(/a/);
    expect(() => tonplan(mitBlende(), (id) => (id === 'a' ? 8 : 1), datei)).not.toThrow();
  });

  it('die letzte Einstellung hat keine Blende am Ende: volle Dauer abzüglich Nachlauf', () => {
    expect(() => tonplan(mitBlende(), (id) => (id === 'c' ? 9 : undefined), datei)).not.toThrow();
    expect(() => tonplan(mitBlende(), (id) => (id === 'c' ? 9.1 : undefined), datei)).toThrow(/c/);
  });
});

describe('argsTonspur und argsMux', () => {
  const plan: TonEintrag[] = [
    { einstellung: 'a', datei: 'a.mp3', start: 0.5, laenge: 5 },
    { einstellung: 'b', datei: 'b.mp3', start: 12.345, laenge: 3 },
  ];

  it('Tonspur: Verzögerung je Eintrag, Mischung ohne Normalisierung, Zuschnitt, Lautheit, 48 kHz', () => {
    const a = argsTonspur(plan, 20, 'aus.wav');
    const s = a.join(' ');
    expect(s).toContain('adelay=500|500');
    expect(s).toContain('adelay=12345|12345');
    expect(s).toContain('amix=inputs=2:normalize=0');
    expect(s).toContain('atrim=0:20');
    expect(s).toContain('loudnorm=I=-14:TP=-1.5');
    expect(s).toContain('-ar 48000');
    expect(a.filter((x) => x === '-i')).toHaveLength(2);
    expect(a.at(-1)).toBe('aus.wav');
  });

  it('Tonspur ohne Einträge wirft', () => {
    expect(() => argsTonspur([], 20, 'aus.wav')).toThrow();
    expect(() => argsTonspurMessung([], 20)).toThrow();
  });

  it('Messdurchgang: dieselbe Kette mit JSON-Ausgabe, Ausgabe ins Nichts', () => {
    const a = argsTonspurMessung(plan, 20);
    const s = a.join(' ');
    expect(s).toContain('loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json');
    expect(s).toContain('adelay=500|500');
    expect(s).toContain('amix=inputs=2:normalize=0');
    expect(a.slice(-3)).toEqual(['-f', 'null', '-']);
    expect(s).not.toContain('measured_I');
  });

  it('zweiter Durchgang: gemessene Werte, linear', () => {
    const m = { input_i: '-20.10', input_tp: '-3.20', input_lra: '5.00', input_thresh: '-30.50', target_offset: '0.40' };
    const s = argsTonspur(plan, 20, 'aus.wav', m).join(' ');
    expect(s).toContain('loudnorm=I=-14:TP=-1.5:LRA=11:measured_I=-20.10:measured_TP=-3.20:measured_LRA=5.00:measured_thresh=-30.50:offset=0.40:linear=true:print_format=json');
    expect(s).toContain('-ar 48000');
  });

  it('Mux: Bild kopiert, Ton AAC 320k 48 kHz, faststart', () => {
    const s = argsMux('v.mp4', 't.wav', 'o.mp4').join(' ');
    for (const teil of ['-c:v copy', '-map 0:v', '-map 1:a', '-c:a aac', '-b:a 320k', '-ar 48000', '+faststart']) expect(s).toContain(teil);
    expect(s.endsWith('o.mp4')).toBe(true);
  });
});

describe('loudnormJson', () => {
  const block = JSON.stringify({ input_i: '-20.10', input_tp: '-3.20', input_lra: '5.00', input_thresh: '-30.50', output_i: '-14.2', normalization_type: 'dynamic', target_offset: '0.40' }, null, 2);

  it('zieht den JSON-Block aus dem Fehlertext', () => {
    const j = loudnormJson(`Input #0, mp3...
[Parsed_loudnorm_0 @ 0x1] 
${block}
frame=1`);
    expect(j['input_i']).toBe('-20.10');
    expect(j['normalization_type']).toBe('dynamic');
    expect(alsMessung(j)).toEqual({ input_i: '-20.10', input_tp: '-3.20', input_lra: '5.00', input_thresh: '-30.50', target_offset: '0.40' });
  });

  it('nimmt den letzten Block', () => {
    expect(loudnormJson(`${block}
${block.replace('-20.10', '-18.00')}`)['input_i']).toBe('-18.00');
  });

  it('wirft ohne Block oder ohne Felder', () => {
    expect(() => loudnormJson('nichts')).toThrow();
    expect(() => loudnormJson('{ "a": "b" }')).toThrow();
    expect(() => alsMessung({ input_i: '1' })).toThrow(/input_tp/);
  });
});

describe('Lautheitsziel', () => {
  it('lufs verschiebt das Ziel im zweiten Durchgang', () => {
    const m = { input_i: '-20', input_tp: '-3', input_lra: '5', input_thresh: '-30', target_offset: '0' };
    expect(argsTonspur([{ einstellung: 'a', datei: 'a.mp3', start: 0, laenge: 1 }], 5, 'x.wav', m, -13.4).join(' ')).toContain('loudnorm=I=-13.4:TP=-1.5');
  });
});

describe('argsMusik', () => {
  it('Musik mit festem Pegel, geschnitten und geblendet; Stimme ohne Pegeländerung', () => {
    const a = argsMusik('stimme.wav', 'musik.mp3', 20, 'aus.wav');
    const s = a.join(' ');
    expect(s).toContain('[1:a]atrim=0:20,loudnorm=I=-32');
    expect(s).toContain('afade=t=in:d=2,afade=t=out:st=17:d=3');
    expect(s).toContain('[0:a]aformat=channel_layouts=stereo[s]');
    expect(s).toContain('duration=first:normalize=0');
    expect(a.at(-1)).toBe('aus.wav');
  });
});
