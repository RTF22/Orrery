/**
 * Rendert ein Drehbuch Bild für Bild aus der laufenden App und setzt es zu
 * einem Entwurfsvideo mit Untertiteln zusammen.
 * Aufruf: node scripts/video/rendern.ts <name> --runde <N> [--von <sek>] [--bis <sek>]
 * Ausgabe: .video/runde-<N>/<name>.mp4, Bilder unter .video/runde-<N>/<name>/<einstellung>/%05d.png
 * Voraussetzung: Entwicklungsserver auf Port 5173 läuft.
 */
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Drehbuch, Einstellung } from './drehbuch.ts';
import { bilderZahl, startzeiten } from './drehbuch.ts';
import { DREHBUECHER } from './drehbuecher.ts';
import { argsClip, argsVerbinden, fuehreFfmpegAus } from './schnitt.ts';
import type { ClipInfo } from './schnitt.ts';
import { oeffneSitzung } from './sitzung.ts';
import { assAus } from './untertitel.ts';

interface Optionen { name: string; runde: number; von?: number; bis?: number }

function liesArgumente(argv: string[]): Optionen {
  const [name, ...rest] = argv;
  if (!name || name.startsWith('--')) throw new Error('Aufruf: node scripts/video/rendern.ts <name> --runde <N> [--von <sek>] [--bis <sek>]');
  const wert = (flag: string): number | undefined => {
    const i = rest.indexOf(flag);
    if (i < 0) return undefined;
    const z = Number(rest[i + 1]);
    if (!Number.isFinite(z)) throw new Error(`${flag} braucht eine Zahl.`);
    return z;
  };
  const runde = wert('--runde');
  if (runde === undefined) throw new Error('--runde <N> fehlt.');
  return { name, runde, von: wert('--von'), bis: wert('--bis') };
}

/** Schneidet auf die Einstellungen zu, die den Bereich [von, bis] berühren. */
function schneideZu(d: Drehbuch, von: number | undefined, bis: number | undefined): { buch: Drehbuch; versatz: number } {
  const starts = startzeiten(d);
  const lo = von ?? 0;
  const hi = bis ?? Infinity;
  const idx = d.einstellungen.map((_, i) => i).filter((i) => {
    const s = starts[i] ?? 0;
    return s + d.einstellungen[i]!.dauer > lo && s < hi;
  });
  if (idx.length === 0) throw new Error('Kein Teil des Drehbuchs im gewählten Bereich.');
  const einstellungen = idx.map((i, n): Einstellung => {
    const e = d.einstellungen[i]!;
    return n === 0 ? { ...e, uebergang: 'schnitt' } : e;
  });
  return { buch: { ...d, einstellungen }, versatz: starts[idx[0]!] ?? 0 };
}

const pad = (n: number): string => String(n).padStart(5, '0');

async function main(): Promise<void> {
  const o = liesArgumente(process.argv.slice(2));
  const original = DREHBUECHER[o.name];
  if (!original) throw new Error(`Unbekanntes Drehbuch „${o.name}“. Vorhanden: ${Object.keys(DREHBUECHER).join(', ')}`);
  const { buch, versatz } = schneideZu(original, o.von, o.bis);
  const starts = startzeiten(buch);
  const gesamt = starts.reduce((m, s, i) => Math.max(m, s + buch.einstellungen[i]!.dauer), 0);
  const laenge = o.bis !== undefined ? Math.min(gesamt, o.bis - versatz) : gesamt;

  const wurzel = join('.video', `runde-${o.runde}`);
  const bilderOrdner = join(wurzel, o.name);
  rmSync(bilderOrdner, { recursive: true, force: true });
  mkdirSync(join(bilderOrdner, 'clips'), { recursive: true });

  const warnungen: string[] = [];
  const clips: ClipInfo[] = [];
  const startGesamt = Date.now();
  let bilderGesamt = 0;
  let renderMs = 0;

  const sitzung = await oeffneSitzung({ breite: buch.breite, hoehe: buch.hoehe });
  try {
    // Regie, Drehbücher und Szenen einmal in der Seite laden.
    await sitzung.seite.evaluate(async () => {
      const w = window as unknown as Record<string, unknown>;
      w['__regie'] = await import('/Orrery/scripts/video/regie.ts');
      w['__buecher'] = (await import('/Orrery/scripts/video/drehbuecher.ts')).DREHBUECHER;
      w['__szenen'] = (await import('/Orrery/src/data/scenes.ts')).SCENES;
    });
    const setze = (schluessel: string, index: number, lokal: number): Promise<void> => sitzung.seite.evaluate(([s, i, t]) => {
      const w = window as unknown as {
        __regie: { zustandFuer(e: unknown, t: number): unknown; wendeAn(z: unknown): void };
        __buecher: Record<string, { einstellungen: unknown[] }>;
      };
      w.__regie.wendeAn(w.__regie.zustandFuer(w.__buecher[s as string]!.einstellungen[i as number], t as number));
    }, [schluessel, index, lokal] as const);

    const zielFuer = (e: Einstellung): Promise<string | undefined> => sitzung.seite.evaluate((ein) => {
      const szenen = (window as unknown as { __szenen: { id: string; targetId: string }[] }).__szenen;
      const x = ein as { art: string; szene?: { id: string }; himmel?: { ziel: string }; punkte?: { ziel: string }[] };
      if (x.art === 'szene') return szenen.find((s) => s.id === x.szene?.id)?.targetId;
      if (x.art === 'himmel') return x.himmel?.ziel;
      return x.punkte?.[0]?.ziel;
    }, e);

    for (const [n, e] of buch.einstellungen.entries()) {
      const anzahl = bilderZahl(e, buch.fps);
      const dateiClip = join(o.name, 'clips', `${e.id}.mp4`);
      if (e.art === 'schluss') {
        // Bis zum Schlussbild (Task 6): schwarzer Clip der Einstellungsdauer.
        await fuehreFfmpegAus(['-y', '-f', 'lavfi', '-i', `color=c=black:s=${buch.breite}x${buch.hoehe}:r=${buch.fps}`,
          '-t', String(e.dauer), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', dateiClip], wurzel);
        clips.push({ datei: dateiClip, dauer: e.dauer, uebergang: e.uebergang ?? 'schnitt' });
        console.log(`Einstellung ${n + 1}/${buch.einstellungen.length} ${e.id}: schwarzer Clip (${e.dauer} s)`);
        continue;
      }
      // Bei --bis nur so viele Bilder, wie das Ergebnis braucht.
      const bilder = o.bis !== undefined
        ? Math.max(1, Math.min(anzahl, Math.ceil((o.bis - versatz - (starts[n] ?? 0)) * buch.fps)))
        : anzahl;
      const ordner = join(bilderOrdner, e.id);
      mkdirSync(ordner, { recursive: true });

      const index = original.einstellungen.findIndex((x) => x.id === e.id);
      await setze(o.name, index, 0);
      const ziel = await zielFuer(e);
      if (ziel) {
        try {
          await sitzung.warteAufTexturen(ziel);
        } catch (f) {
          const text = `Einstellung ${e.id}: ${(f as Error).message} Weiter ohne stabile Textur.`;
          warnungen.push(text);
          console.warn(`WARNUNG ${text}`);
        }
      }
      // Vorlauf gegen das Nachgleiten der Kamera am Schnitt (2 s virtuell).
      for (let i = 0; i < 60; i++) { await setze(o.name, index, 0); await sitzung.schritt(1000 / buch.fps); }
      await sitzung.pruefeOberflaeche(e.oberflaeche ?? false);

      const t0 = Date.now();
      for (let i = 0; i < bilder; i++) {
        await setze(o.name, index, i / buch.fps);
        await sitzung.schritt(1000 / buch.fps);
        await sitzung.bild(join(ordner, `${pad(i + 1)}.png`));
      }
      renderMs += Date.now() - t0;
      bilderGesamt += bilder;
      await fuehreFfmpegAus(argsClip({ bilder: join(o.name, e.id, '%05d.png'), fps: buch.fps, aus: dateiClip }), wurzel);
      clips.push({ datei: dateiClip, dauer: bilder / buch.fps, uebergang: e.uebergang ?? 'schnitt' });
      console.log(`Einstellung ${n + 1}/${buch.einstellungen.length} ${e.id}: ${bilder} Bilder`);
    }
  } finally {
    await sitzung.schliessen();
  }

  const assDatei = `${o.name}-untertitel-de.ass`;
  writeFileSync(join(wurzel, assDatei), assAus(buch, 'de'), 'utf8');
  await fuehreFfmpegAus(argsVerbinden({ clips, ass: assDatei, aus: `${o.name}.mp4`, fps: buch.fps, laenge }), wurzel);

  console.log(`Fertig: ${join(wurzel, `${o.name}.mp4`)}`);
  console.log(`Bilder: ${bilderGesamt}, ms je Bild: ${bilderGesamt > 0 ? (renderMs / bilderGesamt).toFixed(1) : '-'}, Gesamtzeit: ${((Date.now() - startGesamt) / 1000).toFixed(1)} s`);
  if (warnungen.length > 0) console.log(`Warnungen (${warnungen.length}):\n${warnungen.join('\n')}`);
}

main().catch((f: unknown) => {
  console.error(f instanceof Error ? f.message : f);
  process.exit(1);
});
