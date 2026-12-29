/** Fügt die Aufnahmen der Abschnitte zu einer Seite zusammen: Pausen, Zeiten, WAV. */
import type { Art, Teil } from './texte.ts';

export interface Ton {
  rate: number;
  /** Mono, 16 Bit. */
  werte: Int16Array;
}

export interface Zeit { von: number; bis: number }

interface Stelle { art: Art; teil: Teil }

/** Pause zwischen zwei aufeinanderfolgenden Abschnitten in Sekunden. */
export function pause(davor: Stelle, danach: Stelle): number {
  if (davor.art === 'titel') return 0.9;
  // Länger vor „Genauer erklärt“, damit sich „Kurz erklärt“ sauber beenden lässt.
  if (davor.teil === 'kurz' && danach.teil === 'genauer') return 1.2;
  if (davor.art === 'zwischen' || danach.art === 'zwischen') return 0.8;
  if (davor.art === 'punkt' && danach.art === 'punkt') return 0.35;
  return 0.6;
}

export function fuegeZusammen(teile: readonly (Stelle & { ton: Ton })[]): { ton: Ton; zeiten: Zeit[] } {
  if (teile.length === 0) throw new Error('Seite ohne Abschnitte');
  const rate = teile[0]!.ton.rate;
  const luecken = teile.map((t, i) => (i === 0 ? 0 : Math.round(pause(teile[i - 1]!, t) * rate)));
  const laenge = teile.reduce((summe, t, i) => summe + luecken[i]! + t.ton.werte.length, 0);
  const werte = new Int16Array(laenge);
  const runde = (s: number): number => Math.round((s / rate) * 1000) / 1000;
  let stelle = 0;
  const zeiten = teile.map((t, i) => {
    if (t.ton.rate !== rate) throw new Error('Abschnitte mit verschiedenen Abtastraten');
    stelle += luecken[i]!;
    werte.set(t.ton.werte, stelle);
    const von = runde(stelle);
    stelle += t.ton.werte.length;
    return { von, bis: runde(stelle) };
  });
  return { ton: { rate, werte }, zeiten };
}

/** Liest ein WAV mit 16 Bit, mono. */
export function leseWav(datei: Buffer): Ton {
  if (datei.toString('ascii', 0, 4) !== 'RIFF' || datei.toString('ascii', 8, 12) !== 'WAVE') throw new Error('Keine WAV-Datei');
  let rate = 0;
  for (let i = 12; i + 8 <= datei.length;) {
    const name = datei.toString('ascii', i, i + 4);
    const groesse = datei.readUInt32LE(i + 4);
    if (name === 'fmt ') {
      if (datei.readUInt16LE(i + 8) !== 1 || datei.readUInt16LE(i + 10) !== 1 || datei.readUInt16LE(i + 22) !== 16) {
        throw new Error('Erwartet wird WAV mit 16 Bit, mono');
      }
      rate = datei.readUInt32LE(i + 12);
    } else if (name === 'data') {
      const werte = new Int16Array(Math.floor(groesse / 2));
      for (let k = 0; k < werte.length; k += 1) werte[k] = datei.readInt16LE(i + 8 + 2 * k);
      return { rate, werte };
    }
    i += 8 + groesse + (groesse % 2);
  }
  throw new Error('WAV ohne Daten');
}

export function schreibeWav({ rate, werte }: Ton): Buffer {
  const b = Buffer.alloc(44 + werte.length * 2);
  b.write('RIFF', 0);
  b.writeUInt32LE(36 + werte.length * 2, 4);
  b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24);
  b.writeUInt32LE(rate * 2, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36);
  b.writeUInt32LE(werte.length * 2, 40);
  werte.forEach((w, i) => b.writeInt16LE(w, 44 + 2 * i));
  return b;
}
