/**
 * ffmpeg-Aufrufe für Clips und das Verbinden samt eingebrannter Bildtexte (ASS).
 * Importiert nichts aus `src/`.
 */
import { spawn } from 'node:child_process';
import { BLENDE_SEK } from './drehbuch.ts';
import { uebersetzeStartFehler } from './hilfen.ts';

export function argsClip(o: { bilder: string; fps: number; aus: string }): string[] {
  return ['-y', '-framerate', String(o.fps), '-i', o.bilder, '-c:v', 'libx264', '-preset', 'fast', '-crf', '23',
    '-pix_fmt', 'yuv420p', o.aus];
}

export interface ClipInfo { datei: string; dauer: number; uebergang: 'schnitt' | 'blende' }

/**
 * Verbindet Clips der Reihe nach: Blenden per `xfade`, Schnitte per `concat`.
 * `ass` ist ein Dateiname relativ zum Arbeitsordner (kein Laufwerkspfad im Filter).
 * `laenge` kürzt das Ergebnis auf diese Sekunden.
 */
export function argsVerbinden(
  o: { clips: ClipInfo[]; ass?: string; aus: string; fps?: number; laenge?: number },
): string[] {
  const fps = o.fps ?? 30;
  const args: string[] = ['-y'];
  for (const c of o.clips) args.push('-i', c.datei);
  const schritte: string[] = [];
  let kette = '[0:v]';
  let lang = o.clips[0]?.dauer ?? 0;
  for (let i = 1; i < o.clips.length; i++) {
    const c = o.clips[i]!;
    const aus = `[v${i}]`;
    if (c.uebergang === 'blende') {
      schritte.push(`${kette}[${i}:v]xfade=transition=fade:duration=${BLENDE_SEK}:offset=${lang - BLENDE_SEK}${aus}`);
      lang += c.dauer - BLENDE_SEK;
    } else {
      schritte.push(`${kette}[${i}:v]concat=n=2:v=1:a=0${aus}`);
      lang += c.dauer;
    }
    kette = aus;
  }
  const ende = `fps=${fps},format=yuv420p${o.ass ? `,ass=${o.ass}` : ''}`;
  schritte.push(`${kette}${ende}[v]`);
  args.push('-filter_complex', schritte.join(';'), '-map', '[v]');
  if (o.laenge !== undefined) args.push('-t', String(o.laenge));
  args.push('-c:v', 'libx264', '-preset', 'fast', '-crf', '20', '-pix_fmt', 'yuv420p', o.aus);
  return args;
}

export interface Rechteck { x: number; y: number; w: number; h: number }

/**
 * Legt die Bildfolgen von Monitor (`desktop`) und Handy (`handy`) auf das
 * Hintergrundbild; beide werden per `scale` auf ihr Rechteck gebracht.
 */
export function argsSchluss(
  o: { hintergrund: string; desktop: string; handy: string; rechtecke: { monitor: Rechteck; handy: Rechteck };
    fps: number; dauer: number; aus: string },
): string[] {
  const { monitor: m, handy: h } = o.rechtecke;
  const filter = [
    `[1:v]scale=${m.w}:${m.h}[m]`,
    `[2:v]scale=${h.w}:${h.h}[h]`,
    `[0:v][m]overlay=${m.x}:${m.y}[a]`,
    `[a][h]overlay=${h.x}:${h.y},format=yuv420p[v]`,
  ].join(';');
  return ['-y', '-loop', '1', '-framerate', String(o.fps), '-i', o.hintergrund,
    '-framerate', String(o.fps), '-i', o.desktop, '-framerate', String(o.fps), '-i', o.handy,
    '-filter_complex', filter, '-map', '[v]', '-t', String(o.dauer),
    '-c:v', 'libx264', '-preset', 'fast', '-crf', '23', '-pix_fmt', 'yuv420p', o.aus];
}

/** Stapelt zwei gleich breite Videos senkrecht: `oben` über `unten`. */
export function argsStapeln(oben: string, unten: string, aus: string): string[] {
  return ['-y', '-i', oben, '-i', unten, '-filter_complex', '[0:v][1:v]vstack=inputs=2[v]', '-map', '[v]',
    '-c:v', 'libx264', '-preset', 'fast', '-crf', '20', '-pix_fmt', 'yuv420p', aus];
}

/** Führt ffmpeg mit `cwd` aus (relative Dateinamen); wirft bei Fehlern mit dem Ende der Fehlerausgabe. */
export function fuehreFfmpegAus(args: string[], cwd: string): Promise<void> {
  return new Promise((ok, fehler) => {
    const p = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', ...args], { cwd });
    let err = '';
    p.stderr.on('data', (d: Buffer) => { err += d.toString(); });
    p.on('error', (f) => { fehler(uebersetzeStartFehler(f, 'ffmpeg')); });
    p.on('close', (code) => {
      if (code === 0) ok();
      else fehler(new Error(`ffmpeg endete mit ${code}: ${err.slice(-600)}`));
    });
  });
}
