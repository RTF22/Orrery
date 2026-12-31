/**
 * Rendert ein Drehbuch Bild für Bild aus der laufenden App und setzt es zu
 * einem Entwurfsvideo mit eingebrannten Bildtexten zusammen.
 * Aufruf: node scripts/video/rendern.ts <name> --runde <N> [--von <sek>] [--bis <sek>] [--sprache de|en]
 *      oder node scripts/video/rendern.ts <name> --fassung ende --sprache de|en [--von <sek>] [--bis <sek>]
 * Die Endfassung (1440p, 60 Bilder/s, doppelte Auflösung heruntergemittelt, App in der Videosprache)
 * schreibt nach .video/ende/ und braucht kein --runde; sie löscht die Bilder nach jedem Clip.
 * Ausgabe: .video/runde-<N>/<name>.mp4 (andere Sprache: <name>-<sprache>.mp4; Teillauf: <name>[-<sprache>]-teil-<von>-<bis>.mp4), Bilder unter .video/runde-<N>/<name>/<einstellung>/%05d.png,
 * der Sprechtext als Untertiteldatei .video/runde-<N>/<name>-untertitel-<sprache>.srt (nicht im Bild).
 * Sonderfall `short-b`: rendert `short-b-oben` und `short-b-unten`, stapelt sie
 * (540×960) und hängt den Schluss aus `short-a` an; `--von`/`--bis` entfallen dort.
 * Voraussetzung: Entwicklungsserver auf Port 5173 läuft, für Einstellungen der Art `webseite` die Vorschau auf Port 4173.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, statfsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from 'playwright-core';
import type { Drehbuch, Einblendung, Einstellung, Sprache } from './drehbuch.ts';
import { bilderZahl, oberflaecheImLetztenBild, startzeiten } from './drehbuch.ts';
import { drehbuchFuer, drehbuecherFuer, shortBGesamt } from './drehbuecher.ts';
import { formatFuer } from './format.ts';
import type { Fassung, Format } from './format.ts';
import { ausgabeName, mitSprache, pruefePlatz, pruefeProjektstamm, uebersetzeStartFehler, wurzelFuer as wurzelNach } from './hilfen.ts';
import { oeffneSeite } from './seitenaufnahme.ts';
import { argsClip, argsGeteilt, argsSchluss, argsStapeln, argsVerbinden, fuehreFfmpegAus } from './schnitt.ts';
import type { ClipInfo, Rechteck } from './schnitt.ts';
import { oeffneSitzung } from './sitzung.ts';
import type { Sitzung } from './sitzung.ts';
import { assAus, srtAus } from './untertitel.ts';

interface Optionen { name: string; runde: number; von?: number; bis?: number; sprache: Sprache; fassung: Fassung }

/** Freier Platz, den ein Endlauf mindestens braucht (Bilder einer Einstellung, Clips). */
const PLATZ_ENDE_BYTES = 20e9;

function liesArgumente(argv: string[]): Optionen {
  const [name, ...rest] = argv;
  if (!name || name.startsWith('--')) throw new Error('Aufruf: node scripts/video/rendern.ts <name> --runde <N> [--von <sek>] [--bis <sek>] [--sprache de|en]');
  const wert = (flag: string): number | undefined => {
    const i = rest.indexOf(flag);
    if (i < 0) return undefined;
    const z = Number(rest[i + 1]);
    if (!Number.isFinite(z)) throw new Error(`${flag} braucht eine Zahl.`);
    return z;
  };
  const fi = rest.indexOf('--fassung');
  const fassung = fi < 0 ? 'entwurf' : rest[fi + 1];
  if (fassung !== 'entwurf' && fassung !== 'ende') throw new Error('--fassung braucht entwurf oder ende.');
  const runde = wert('--runde');
  if (runde === undefined && fassung === 'entwurf') throw new Error('--runde <N> fehlt.');
  const i = rest.indexOf('--sprache');
  const sprache = i < 0 ? 'de' : rest[i + 1];
  if (sprache !== 'de' && sprache !== 'en') throw new Error('--sprache braucht de oder en.');
  return { name, runde: runde ?? 0, von: wert('--von'), bis: wert('--bis'), sprache, fassung };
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

/** Lädt Regie, Einblendungen, Drehbücher und Szenen einmal in die Seite. */
async function ladeModule(sitzung: Sitzung, sprache: Sprache): Promise<void> {
  await sitzung.seite.evaluate(async ([basis, s]) => {
    const w = window as unknown as Record<string, unknown>;
    w['__regie'] = await import(/* @vite-ignore */ `${basis}scripts/video/regie.ts`);
    w['__einblend'] = await import(/* @vite-ignore */ `${basis}scripts/video/einblendungen.ts`);
    await (w['__einblend'] as { ladeBilder(): Promise<void> }).ladeBilder();
    w['__buecher'] = (await import(/* @vite-ignore */ `${basis}scripts/video/drehbuecher.ts`)).drehbuecherFuer(s);
    w['__szenen'] = (await import(/* @vite-ignore */ `${basis}src/data/scenes.ts`)).SCENES;
  }, [sitzung.basis, sprache] as const);
}

/** Wendet den Zustand der Einstellung `index` des Drehbuchs `schluessel` zur lokalen Zeit an. */
function setzeZustand(seite: Page, schluessel: string, index: number, lokal: number, unten = false): Promise<void> {
  return seite.evaluate(([s, i, t, u]) => {
    const w = window as unknown as {
      __regie: { zustandFuer(e: unknown, t: number): unknown; unterHaelfte(e: unknown): unknown; wendeAn(z: unknown): void };
      __buecher: Record<string, { einstellungen: unknown[] }>;
    };
    const e = w.__buecher[s as string]!.einstellungen[i as number];
    w.__regie.wendeAn(w.__regie.zustandFuer(u ? w.__regie.unterHaelfte(e) : e, t as number));
  }, [schluessel, index, lokal, unten] as const);
}

/** Ohne eigene Angabe landet das Ziel aus der Bildmitte in jeder Hälfte bei 270 von 480 Zeilen. */
const TEILUNG = { oben: 210 / 960, unten: 210 / 960, linie: true };

/** Fenstergröße der Monitor-Sitzung im Schlussbild; das Bild wird ins Monitorrechteck verkleinert. */
const MONITOR_FENSTER = { breite: 1920, hoehe: 1080 } as const;

interface Hintergrund { monitor: Rechteck; handy: Rechteck; qr: Rechteck; qrInhalt: string }

const endung = (f: Format): string => (f.aufnahme === 'jpeg' ? 'jpg' : 'png');

/** Zielordner: Endfassung `.video/ende`, sonst `.video/runde-<N>`. */
const wurzelFuer = (o: Optionen): string => wurzelNach(o.fassung, o.runde);

/** Drehbuch mit den Maßen der Ausgabe (für Bildtexte, Untertitel und Schlussbild). */
const ausgabeBuch = (buch: Drehbuch, f: Format): Drehbuch =>
  ({ ...buch, breite: f.ausgabe.breite, hoehe: f.ausgabe.hoehe, fps: f.fps });

/** Ruft den Hintergrund-Erzeuger auf und liest die Rechtecke aus seiner JSON-Ausgabe. */
function erzeugeHintergrund(variante: 'A' | 'B', b: { breite: number; hoehe: number }, sprache: Sprache, aus: string): Hintergrund {
  let ausgabe: string;
  try {
    ausgabe = execFileSync('python', ['-I', 'scripts/video/schlussbild.py', '--variante', variante,
      '--breite', String(b.breite), '--hoehe', String(b.hoehe), '--sprache', sprache, '--aus', aus], { encoding: 'utf8' });
  } catch (f) {
    throw uebersetzeStartFehler(f, 'python');
  }
  return JSON.parse(ausgabe) as Hintergrund;
}

interface SchlussParameter {
  schluessel: string; index: number; e: Einstellung; buch: Drehbuch; bilder: number;
  bilderDir: string; dateiClip: string; wurzel: string; ordner: string; sprache: Sprache; warnungen: string[];
  fmt: Format;
}

/**
 * Schlussbild: Eine eigene Monitor-Sitzung (`MONITOR_FENSTER`) und eine Handy-Sitzung
 * bekommen je Bild denselben Zustand und denselben Schritt; beide Bildfolgen werden
 * auf den Hintergrund gelegt.
 * Bilder unter `bilderDir/desktop` und `bilderDir/handy`; liefert die Renderzeit in ms.
 */
async function rendereSchluss(p: SchlussParameter): Promise<number> {
  const { schluessel, index, e, buch, bilder, bilderDir, fmt } = p;
  const fps = fmt.fps;
  const ext = endung(fmt);
  const lupe = (e.himmel?.lupe ?? 1) > 1;
  const desktop = await oeffneSitzung({
    breite: MONITOR_FENSTER.breite, hoehe: MONITOR_FENSTER.hoehe, sprache: p.sprache, aufnahme: fmt.aufnahme,
  });
  let handy: Sitzung | undefined;
  try {
    handy = await oeffneSitzung({ breite: buch.breite, hoehe: buch.hoehe, geraet: 'a55', sprache: p.sprache, aufnahme: fmt.aufnahme });
    const handySitzung = handy;
    await ladeModule(desktop, p.sprache);
    await ladeModule(handySitzung, p.sprache);
    const verzDesktop = join(bilderDir, 'desktop');
    const verzHandy = join(bilderDir, 'handy');
    mkdirSync(verzDesktop, { recursive: true });
    mkdirSync(verzHandy, { recursive: true });
    const beide = async (f: (s: Sitzung) => Promise<unknown>): Promise<void> => { await f(desktop); await f(handySitzung); };

    // Zuerst: fehlendes Python oder `qrcode` soll vor der langen Bildschleife auffallen.
    const r = erzeugeHintergrund(e.schluss?.variante ?? 'A', fmt.ausgabe, p.sprache, join(bilderDir, 'hintergrund.png'));
    writeFileSync(join(bilderDir, 'hintergrund.json'), JSON.stringify(r, null, 2), 'utf8');
    console.log(`Schlussbild: QR „${r.qrInhalt}“, ${r.qr.w} px breit`);

    await beide((s) => setzeZustand(s.seite, schluessel, index, 0));
    const ziel = e.punkte?.[0]?.ziel;
    if (ziel) {
      for (const s of [desktop, handySitzung]) {
        try {
          await s.warteAufTexturen(ziel);
        } catch (f) {
          const text = `Einstellung ${e.id}: ${(f as Error).message} Weiter ohne stabile Textur.`;
          p.warnungen.push(text);
          console.warn(`WARNUNG ${text}`);
        }
      }
    }
    // Vorlauf gegen das Nachgleiten der Kamera (2 s virtuell).
    for (let i = 0; i < 2 * fps; i++) {
      await beide((s) => setzeZustand(s.seite, schluessel, index, 0));
      await beide((s) => s.schritt(1000 / fps));
    }
    await beide((s) => s.pruefeOberflaeche(e.oberflaeche !== undefined, lupe));

    const t0 = Date.now();
    for (let i = 0; i < bilder; i++) {
      await beide((s) => setzeZustand(s.seite, schluessel, index, i / fps));
      await beide((s) => s.schritt(1000 / fps));
      await desktop.bild(join(verzDesktop, `${pad(i + 1)}.${ext}`));
      await handySitzung.bild(join(verzHandy, `${pad(i + 1)}.${ext}`));
    }
    const ms = Date.now() - t0;
    await beide((s) => s.pruefeOberflaeche(oberflaecheImLetztenBild(e, bilder, fps), lupe));

    await fuehreFfmpegAus(argsSchluss({
      hintergrund: join(p.ordner, e.id, 'hintergrund.png'),
      desktop: join(p.ordner, e.id, 'desktop', `%05d.${ext}`),
      handy: join(p.ordner, e.id, 'handy', `%05d.${ext}`),
      rechtecke: { monitor: r.monitor, handy: r.handy },
      fps, dauer: bilder / fps, aus: p.dateiClip, fassung: fmt.fassung,
    }), p.wurzel);
    if (fmt.fassung === 'ende') {
      rmSync(verzDesktop, { recursive: true, force: true });
      rmSync(verzHandy, { recursive: true, force: true });
    }
    return ms;
  } finally {
    await handy?.schliessen();
    await desktop.schliessen();
  }
}

interface Ergebnis { clips: ClipInfo[]; bilder: number; renderMs: number; warnungen: string[] }

/**
 * Rendert die Einstellungen von `buch` (Ausschnitt des Drehbuchs `schluessel` aus
 * `drehbuchFuer`) in einer eigenen Browsersitzung zu Clips unter `wurzel/<ordnerName>[-<sprache>]/`.
 */
async function rendereEinstellungen(
  schluessel: string, ordnerName: string, buch: Drehbuch, versatz: number, bis: number | undefined, wurzel: string,
  fmt: Format, sprache: Sprache = 'de',
): Promise<Ergebnis> {
  const original = drehbuchFuer(schluessel, sprache);
  const starts = startzeiten(buch);
  const ordner = mitSprache(ordnerName, sprache);
  const bilderOrdner = join(wurzel, ordner);
  rmSync(bilderOrdner, { recursive: true, force: true });
  mkdirSync(join(bilderOrdner, 'clips'), { recursive: true });

  const warnungen: string[] = [];
  const clips: ClipInfo[] = [];
  let bilderGesamt = 0;
  let renderMs = 0;

  const fps = fmt.fps;
  const ext = endung(fmt);
  const sitzung = await oeffneSitzung({
    breite: fmt.fenster.breite, hoehe: fmt.fenster.hoehe, geraetefaktor: fmt.geraetefaktor, sprache, aufnahme: fmt.aufnahme,
  });
  try {
    await ladeModule(sitzung, sprache);
    const setze = (index: number, lokal: number): Promise<void> => setzeZustand(sitzung.seite, schluessel, index, lokal);

    // Einblendung nach `schritt`, vor `bild`; ohne Einblendung wird die Ebene geleert.
    const blendeEin = (art: Einblendung | null): Promise<void> => sitzung.seite.evaluate((a) => {
      (window as unknown as { __einblend: { aktualisiereEinblendung(x: Einblendung | null): void } }).__einblend.aktualisiereEinblendung(a);
    }, art);

    const zielFuer = (e: Einstellung): Promise<string | undefined> => sitzung.seite.evaluate((ein) => {
      const szenen = (window as unknown as { __szenen: { id: string; targetId: string }[] }).__szenen;
      const x = ein as { art: string; szene?: { id: string }; himmel?: { ziel: string }; punkte?: { ziel: string }[] };
      if (x.art === 'szene') return szenen.find((s) => s.id === x.szene?.id)?.targetId;
      if (x.art === 'himmel') return x.himmel?.ziel;
      return x.punkte?.[0]?.ziel;
    }, e);

    for (const [n, e] of buch.einstellungen.entries()) {
      const anzahl = bilderZahl(e, fps);
      const dateiClip = join(ordner, 'clips', `${e.id}.mp4`);
      // Bei --bis nur so viele Bilder, wie das Ergebnis braucht.
      const bilder = bis !== undefined
        ? Math.max(1, Math.min(anzahl, Math.ceil((bis - versatz - (starts[n] ?? 0)) * fps)))
        : anzahl;
      const bilderDir = join(bilderOrdner, e.id);
      mkdirSync(bilderDir, { recursive: true });

      const index = original.einstellungen.findIndex((x) => x.id === e.id);
      if (e.art === 'schluss') {
        renderMs += await rendereSchluss({ schluessel, index, e, buch, bilder, bilderDir, dateiClip, wurzel, ordner, sprache, warnungen, fmt });
        bilderGesamt += bilder;
        clips.push({ datei: dateiClip, dauer: bilder / fps, uebergang: e.uebergang ?? 'schnitt' });
        console.log(`Einstellung ${n + 1}/${buch.einstellungen.length} ${e.id}: ${bilder} Bilder (Schlussbild)`);
        continue;
      }
      if (e.art === 'webseite') {
        // Die Seite passt mit ihrer eigenen Fensterbreite ins Bild; Schrift ist ohne Überabtastung scharf.
        const breite = e.webseite!.breite;
        const s = await oeffneSeite(e, sprache, Math.round(breite * fmt.ausgabe.hoehe / fmt.ausgabe.breite), fmt.ausgabe.breite / breite, fmt.aufnahme);
        const t0 = Date.now();
        try {
          for (let i = 0; i < bilder; i++) await s.bild(i / fps, 1000 / fps, join(bilderDir, `${pad(i + 1)}.${ext}`));
        } finally {
          await s.schliessen();
        }
        renderMs += Date.now() - t0;
        bilderGesamt += bilder;
        await fuehreFfmpegAus(argsClip({ bilder: join(ordner, e.id, `%05d.${ext}`), fps, aus: dateiClip, ausgabe: fmt.ausgabe }), wurzel);
        if (fmt.fassung === 'ende') rmSync(bilderDir, { recursive: true, force: true });
        clips.push({ datei: dateiClip, dauer: bilder / fps, uebergang: e.uebergang ?? 'schnitt' });
        console.log(`Einstellung ${n + 1}/${buch.einstellungen.length} ${e.id}: ${bilder} Bilder (Wissensseite)`);
        continue;
      }
      await sitzung.setzeLeinwand(e.leinwand);
      if (e.unten) {
        // Zweigeteiltes Bild: beide Hälften nacheinander als volle Bildfolge, dann stapeln.
        const t0 = Date.now();
        for (const unten of [false, true]) {
          const teil = join(bilderDir, unten ? 'unten' : 'oben');
          mkdirSync(teil, { recursive: true });
          const setzeTeil = (t: number): Promise<void> => setzeZustand(sitzung.seite, schluessel, index, t, unten);
          await setzeTeil(0);
          await blendeEin(null);
          await sitzung.warteAufTexturen(unten ? e.unten.ziel : e.himmel!.ziel);
          for (let i = 0; i < 2 * fps; i++) { await setzeTeil(0); await sitzung.schritt(1000 / fps); }
          for (let i = 0; i < bilder; i++) {
            await setzeTeil(i / fps);
            await sitzung.schritt(1000 / fps);
            await sitzung.bild(join(teil, `${pad(i + 1)}.${ext}`));
          }
          await sitzung.pruefeOberflaeche(false);
        }
        renderMs += Date.now() - t0;
        bilderGesamt += bilder;
        await fuehreFfmpegAus(argsGeteilt({
          oben: join(ordner, e.id, 'oben', `%05d.${ext}`), unten: join(ordner, e.id, 'unten', `%05d.${ext}`),
          fps, teilung: e.teilung ?? TEILUNG, aus: dateiClip, ausgabe: fmt.fassung === 'ende' ? fmt.ausgabe : undefined,
        }), wurzel);
        if (fmt.fassung === 'ende') rmSync(bilderDir, { recursive: true, force: true });
        clips.push({ datei: dateiClip, dauer: bilder / fps, uebergang: e.uebergang ?? 'schnitt' });
        console.log(`Einstellung ${n + 1}/${buch.einstellungen.length} ${e.id}: ${bilder} Bilder (zweigeteilt)`);
        continue;
      }
      // Beim Zoom zuerst den Endausschnitt laden, damit mitten in der Fahrt keine Textur nachspringt.
      await setze(index, e.himmel?.fovBis === undefined ? 0 : e.dauer);
      await blendeEin(null);
      // Der Shader der Bodenansicht wird in echter Zeit übersetzt.
      if (e.art === 'boden') for (let i = 0; i < 20; i++) { await sitzung.schritt(1000 / fps); await sitzung.seite.waitForTimeout(100); }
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
      // Als Schnitt melden, sonst gleitet die Kamera aus der vorigen Lage heran und steht beim ersten Bild noch nicht.
      await sitzung.seite.evaluate(() => (window as unknown as { __regie: { kameraSchnittMelden(): void } }).__regie.kameraSchnittMelden());
      // Vorlauf gegen das Nachgleiten der Kamera am Schnitt (2 s virtuell).
      for (let i = 0; i < 2 * fps; i++) { await setze(index, 0); await sitzung.schritt(1000 / fps); }
      await sitzung.pruefeOberflaeche(e.oberflaeche !== undefined, (e.himmel?.lupe ?? 1) > 1);

      const t0 = Date.now();
      for (let i = 0; i < bilder; i++) {
        await setze(index, i / fps);
        await sitzung.schritt(1000 / fps);
        await blendeEin(e.einblendung ?? null);
        await sitzung.bild(join(bilderDir, `${pad(i + 1)}.${ext}`));
      }
      renderMs += Date.now() - t0;
      await sitzung.pruefeOberflaeche(oberflaecheImLetztenBild(e, bilder, fps), (e.himmel?.lupe ?? 1) > 1);
      bilderGesamt += bilder;
      await fuehreFfmpegAus(argsClip({
        bilder: join(ordner, e.id, `%05d.${ext}`), fps, aus: dateiClip,
        ausgabe: fmt.fassung === 'ende' ? fmt.ausgabe : undefined,
      }), wurzel);
      // Die Endfassung braucht die Bilder nicht mehr (JPEG in doppelter Auflösung, viele GB).
      if (fmt.fassung === 'ende') rmSync(bilderDir, { recursive: true, force: true });
      clips.push({ datei: dateiClip, dauer: bilder / fps, uebergang: e.uebergang ?? 'schnitt' });
      console.log(`Einstellung ${n + 1}/${buch.einstellungen.length} ${e.id}: ${bilder} Bilder`);
    }
  } finally {
    await sitzung.schliessen();
  }
  return { clips, bilder: bilderGesamt, renderMs, warnungen };
}

/**
 * Schreibt die Bildtexte als ASS (wird eingebrannt) und den Sprechtext als SRT
 * (Untertiteldatei für YouTube, nicht im Bild); liefert den ASS-Dateinamen.
 */
function schreibeTexte(wurzel: string, name: string, buch: Drehbuch, sprache: Sprache, f: Format): string {
  buch = ausgabeBuch(buch, f);
  const assDatei = `${name}-bildtexte-${sprache}.ass`;
  writeFileSync(join(wurzel, assDatei), assAus(buch, sprache), 'utf8');
  const srtDatei = `${name}-untertitel-${sprache}.srt`;
  writeFileSync(join(wurzel, srtDatei), srtAus(buch, sprache), 'utf8');
  console.log(`Untertitel: ${join(wurzel, srtDatei)}`);
  return assDatei;
}

function melde(wurzel: string, datei: string, start: number, bilder: number, renderMs: number, warnungen: string[]): void {
  console.log(`Fertig: ${join(wurzel, datei)}`);
  console.log(`Bilder: ${bilder}, ms je Bild: ${bilder > 0 ? (renderMs / bilder).toFixed(1) : '-'}, Gesamtzeit: ${((Date.now() - start) / 1000).toFixed(1)} s`);
  if (warnungen.length > 0) console.log(`Warnungen (${warnungen.length}):\n${warnungen.join('\n')}`);
}

/** Zweigeteilter Short: Himmel oben, Draufsicht unten, gestapelt, dazu der Schluss aus `short-a`. */
async function rendereGestapelt(o: Optionen): Promise<void> {
  if (o.von !== undefined || o.bis !== undefined) throw new Error('--von/--bis gelten für short-b nicht.');
  const oben = drehbuecherFuer(o.sprache)['short-b-oben'];
  const unten = drehbuecherFuer(o.sprache)['short-b-unten'];
  const a = drehbuecherFuer(o.sprache)['short-a'];
  const schluss = a?.einstellungen.find((e) => e.id === 'schluss');
  if (!oben || !unten || !a || !schluss) throw new Error('short-b braucht short-b-oben, short-b-unten und short-a mit Schluss.');

  const wurzel = wurzelFuer(o);
  mkdirSync(wurzel, { recursive: true });
  const fOben = formatFuer(oben, o.fassung);
  const fUnten = formatFuer(unten, o.fassung);
  const fSchluss = formatFuer(a, o.fassung);
  const fGesamt: Format = {
    ...fSchluss, fenster: { breite: 540, hoehe: 960 }, ausgabe: { breite: fOben.ausgabe.breite, hoehe: fOben.ausgabe.hoehe + fUnten.ausgabe.hoehe },
  };
  const startGesamt = Date.now();
  const warnungen: string[] = [];
  let bilder = 0;
  let renderMs = 0;

  const teil = async (schluessel: string, buch: Drehbuch, f: Format): Promise<string> => {
    const r = await rendereEinstellungen(schluessel, schluessel, { ...buch, einstellungen: buch.einstellungen.map((e, i) => (i === 0 ? { ...e, uebergang: 'schnitt' as const } : e)) }, 0, undefined, wurzel, f, o.sprache);
    bilder += r.bilder; renderMs += r.renderMs; warnungen.push(...r.warnungen);
    const datei = `${mitSprache(schluessel, o.sprache)}.mp4`;
    await fuehreFfmpegAus(argsVerbinden({ clips: r.clips, aus: datei, fps: f.fps, fassung: o.fassung === 'ende' ? 'ende' : undefined }), wurzel);
    return datei;
  };
  const dateiGestapelt = `${mitSprache('short-b-gestapelt', o.sprache)}.mp4`;
  const dateiOben = await teil('short-b-oben', oben, fOben);
  const dateiUnten = await teil('short-b-unten', unten, fUnten);
  await fuehreFfmpegAus(argsStapeln(dateiOben, dateiUnten, dateiGestapelt, o.fassung), wurzel);

  // Schluss in 540×960 aus der Einstellung von short-a (eigene Sitzung in voller Höhe).
  const rs = await rendereEinstellungen('short-a', 'short-b-schluss', { ...a, einstellungen: [{ ...schluss, uebergang: 'schnitt' }] }, 0, undefined, wurzel, fSchluss, o.sprache);
  bilder += rs.bilder; renderMs += rs.renderMs; warnungen.push(...rs.warnungen);

  // Texte aus dem zusammengesetzten Drehbuch (Sprechtext von oben, dann Schluss).
  const gesamt = shortBGesamt();
  const assDatei = schreibeTexte(wurzel, 'short-b', gesamt, o.sprache, fGesamt);
  const ausDatei = ausgabeName('short-b', o.sprache);
  const clips: ClipInfo[] = [
    { datei: dateiGestapelt, dauer: oben.einstellungen.reduce((s, e) => s + e.dauer, 0), uebergang: 'schnitt' },
    ...rs.clips,
  ];
  await fuehreFfmpegAus(argsVerbinden({ clips, ass: assDatei, aus: ausDatei, fps: fGesamt.fps, fassung: o.fassung }), wurzel);
  melde(wurzel, ausDatei, startGesamt, bilder, renderMs, warnungen);
}

async function main(): Promise<void> {
  pruefeProjektstamm(() => readFileSync('package.json', 'utf8'));
  const o = liesArgumente(process.argv.slice(2));
  if (o.fassung === 'ende') {
    const fs = statfsSync('.');
    pruefePlatz(Number(fs.bavail) * Number(fs.bsize), PLATZ_ENDE_BYTES);
  }
  if (o.name === 'short-b') { await rendereGestapelt(o); return; }
  const original = drehbuchFuer(o.name, o.sprache);
  const { buch, versatz } = schneideZu(original, o.von, o.bis);
  const starts = startzeiten(buch);
  const gesamt = starts.reduce((m, s, i) => Math.max(m, s + buch.einstellungen[i]!.dauer), 0);
  const laenge = o.bis !== undefined ? Math.min(gesamt, o.bis - versatz) : gesamt;

  const wurzel = wurzelFuer(o);
  mkdirSync(wurzel, { recursive: true });
  const fmt = formatFuer(buch, o.fassung);
  const startGesamt = Date.now();
  const r = await rendereEinstellungen(o.name, o.name, buch, versatz, o.bis, wurzel, fmt, o.sprache);

  const assDatei = schreibeTexte(wurzel, o.name, buch, o.sprache, fmt);
  const ausDatei = ausgabeName(o.name, o.sprache, o.von, o.bis);
  await fuehreFfmpegAus(argsVerbinden({ clips: r.clips, ass: assDatei, aus: ausDatei, fps: fmt.fps, laenge, fassung: o.fassung }), wurzel);
  melde(wurzel, ausDatei, startGesamt, r.bilder, r.renderMs, r.warnungen);
}

main().catch((f: unknown) => {
  console.error(f instanceof Error ? f.message : f);
  process.exit(1);
});
