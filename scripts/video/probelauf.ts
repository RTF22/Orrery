/**
 * Probelauf: rendert die Kino-Szene saturn-streiflicht zweimal in 960×540 und
 * misst Bildzahl, doppelte Bilder, Zeit je Bild und die Übereinstimmung beider
 * Läufe (PSNR). Aufruf: node scripts/video/probelauf.ts
 * Voraussetzung: Entwicklungsserver auf Port 5173 läuft.
 */
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { pruefeProjektstamm } from './hilfen.ts';
import { oeffneSitzung } from './sitzung.ts';

// Fehler als eine Meldungszeile statt als Stapelspur ausgeben.
process.on('unhandledRejection', (f: unknown) => {
  console.error(f instanceof Error ? f.message : f);
  process.exit(1);
});

const BILDER = 300;
const VORLAUF = 60;
const BILDMS = 1000 / 30;
const ZIEL = 'saturn';
const SZENE = 'saturn-streiflicht';
const WURZEL = '.video/probelauf';

interface Ergebnis { dateien: string[]; msJeBild: number }

async function lauf(n: number): Promise<Ergebnis> {
  const ordner = join(WURZEL, `lauf-${n}`);
  rmSync(ordner, { recursive: true, force: true });
  mkdirSync(ordner, { recursive: true });
  const sitzung = await oeffneSitzung({ breite: 960, hoehe: 540 });
  try {
    const nummer = await sitzung.seite.evaluate(async ([basis, id]) => {
      const m = await import(/* @vite-ignore */ `${basis}src/data/scenes.ts`) as { SCENES: { id: string }[] };
      return m.SCENES.findIndex((s) => s.id === id);
    }, [sitzung.basis, SZENE] as const);
    if (nummer < 0) throw new Error(`Szene „${SZENE}“ nicht gefunden.`);
    const setze = (sek: number): Promise<void> => sitzung.seite.evaluate(([num, t]) => {
      const s = (window as unknown as { store: { getState(): { setCinema(p: unknown): void; setCamera(p: unknown): void } } }).store.getState();
      s.setCinema({ running: false, shuffle: false, seed: 1, nummer: num, elapsedSec: t });
      s.setCamera({ mode: 'cinema' });
    }, [nummer, sek] as const);

    await setze(0);
    const breite = await sitzung.warteAufTexturen(ZIEL);
    console.log(`Lauf ${n}: Texturbreite ${ZIEL} = ${breite}`);
    for (let i = 0; i < VORLAUF; i++) { await setze(0); await sitzung.schritt(BILDMS); }
    await sitzung.pruefeOberflaeche(false);

    const dateien: string[] = [];
    const start = Date.now();
    for (let i = 0; i < BILDER; i++) {
      await setze(i / 30);
      await sitzung.schritt(BILDMS);
      const pfad = join(ordner, `${String(i + 1).padStart(5, '0')}.png`);
      await sitzung.bild(pfad);
      dateien.push(pfad);
    }
    await sitzung.pruefeOberflaeche(false);
    return { dateien, msJeBild: (Date.now() - start) / BILDER };
  } finally {
    await sitzung.schliessen();
  }
}

function sha(pfad: string): string {
  return createHash('sha256').update(readFileSync(pfad)).digest('hex');
}

pruefeProjektstamm(() => readFileSync('package.json', 'utf8'));
const lauf1 = await lauf(1);
const lauf2 = await lauf(2);

const hashes = lauf1.dateien.map(sha);
let doppelt = 0;
for (let i = 1; i < hashes.length; i++) if (hashes[i] === hashes[i - 1]) doppelt++;

console.log(`Bilder je Lauf: ${readdirSync(join(WURZEL, 'lauf-1')).length}`);
console.log(`Doppelte Bilder (gleicher SHA-256 aufeinanderfolgend): ${doppelt}`);
console.log(`ms je Bild: ${((lauf1.msJeBild + lauf2.msJeBild) / 2).toFixed(1)}`);

const psnr = spawnSync('ffmpeg', ['-hide_banner', '-i', join(WURZEL, 'lauf-1/%05d.png'), '-i', join(WURZEL, 'lauf-2/%05d.png'),
  '-lavfi', 'psnr', '-f', 'null', '-'], { encoding: 'utf8' });
const treffer = /average:(\S+)/.exec(psnr.stderr);
console.log(`PSNR Lauf 1 gegen Lauf 2: ${treffer?.[1] ?? '?'} dB`);

const mp4 = spawnSync('ffmpeg', ['-hide_banner', '-y', '-framerate', '30', '-i', join(WURZEL, 'lauf-1/%05d.png'),
  '-c:v', 'libx264', '-crf', '23', '-pix_fmt', 'yuv420p', join(WURZEL, 'probelauf.mp4')], { encoding: 'utf8' });
console.log(mp4.status === 0 ? `Video: ${join(WURZEL, 'probelauf.mp4')}` : `ffmpeg-Fehler: ${mp4.stderr.slice(-300)}`);
