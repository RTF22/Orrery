/**
 * Rendert die beiden Scheiben des Kapitels „Größe“ aus der App: den fast vollen Mond, wie man ihn von der
 * Erde sieht, und den Mars von der Sonnenseite, so wie er in Opposition erscheint. Beide werden auf ihren
 * Rand beschnitten und unter `.video/standbilder/` abgelegt; `einblendungen-groesse.ts` lädt sie.
 *
 * Aufruf (Entwicklungsserver auf Port 5173 läuft): node scripts/video/scheiben.ts
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Einstellung } from './drehbuch.ts';
import { pruefeProjektstamm } from './hilfen.ts';
import { oeffneSitzung } from './sitzung.ts';

const ORDNER = '.video/standbilder';
const KANTE = 1200;
const GRUND = { labels: false, markers: false, orbits: false, spuren: false, ekliptik: false, belts: false, milchstrasse: false };
const basis = { id: 'x', dauer: 1, tageJeSekunde: 0, preset: 'realistisch' as const, anzeige: GRUND, sprechtext: { de: '', en: '' }, quellen: [] };

const AUFNAHMEN: Record<string, { ziel: string; e: Einstellung }> = {
  // 20.02.2027, 08:00 UTC: fast voll, noch vor der Halbschattenfinsternis am Abend.
  mond: {
    ziel: 'moon',
    e: { ...basis, art: 'himmel', jdStart: 2461456.833, sichtbar: ['sun', 'earth', 'moon'], himmel: { ziel: 'moon', fovGrad: 0.62, nachfuehren: true } },
  },
  // 19.02.2027 (Opposition), Blick aus der Richtung der Sonne: voll beleuchtet.
  mars: {
    ziel: 'mars',
    e: {
      ...basis, art: 'kamera', jdStart: 2461456.154, sichtbar: ['sun', 'mars'],
      punkte: [{ t: 0, ziel: 'mars', radien: 4, azGrad: 0, elGrad: 0, bezug: 'sonne' }],
    },
  },
};

pruefeProjektstamm(() => readFileSync('package.json', 'utf8'));
mkdirSync(ORDNER, { recursive: true });
const sitzung = await oeffneSitzung({ breite: KANTE, hoehe: KANTE });
try {
  await sitzung.seite.evaluate(async (b) => {
    const w = window as unknown as Record<string, unknown>;
    w['__regie'] = await import(/* @vite-ignore */ `${b}scripts/video/regie.ts`);
  }, sitzung.basis);
  for (const [name, { ziel, e }] of Object.entries(AUFNAHMEN)) {
    const setze = (): Promise<void> => sitzung.seite.evaluate((x) => {
      const w = window as unknown as { __regie: { zustandFuer(e: unknown, t: number): unknown; wendeAn(z: unknown): void; kameraSchnittMelden(): void } };
      w.__regie.wendeAn(w.__regie.zustandFuer(x, 0));
      w.__regie.kameraSchnittMelden();
    }, e);
    await setze();
    await sitzung.warteAufTexturen(ziel).catch((f: Error) => console.warn(f.message));
    for (let i = 0; i < 60; i++) { await setze(); await sitzung.schritt(1000 / 30); }
    const roh = join(ORDNER, `scheibe-${name}.png`);
    await sitzung.bild(roh);
    // Auf die Scheibe beschneiden: Rahmen der hellen Pixel, außerhalb des Kreises durchsichtig.
    const daten = await sitzung.seite.evaluate(async (url) => {
      const bild = new Image();
      bild.src = url;
      await bild.decode();
      const c = document.createElement('canvas');
      c.width = bild.width;
      c.height = bild.height;
      const ctx = c.getContext('2d', { willReadFrequently: true })!;
      ctx.drawImage(bild, 0, 0);
      const { data } = ctx.getImageData(0, 0, c.width, c.height);
      // Sterne sind nur wenige Pixel groß: Eine Zeile oder Spalte zählt erst ab 12 hellen Pixeln.
      const spalten = new Array<number>(c.width).fill(0);
      const zeilen = new Array<number>(c.height).fill(0);
      for (let y = 0; y < c.height; y++) {
        for (let x = 0; x < c.width; x++) {
          const i = (y * c.width + x) * 4;
          if (Math.max(data[i]!, data[i + 1]!, data[i + 2]!) < 40) continue;
          spalten[x]!++;
          zeilen[y]!++;
        }
      }
      const rand = (n: number[]): [number, number] => [n.findIndex((z) => z >= 12), n.findLastIndex((z) => z >= 12)];
      const [links, rechts] = rand(spalten);
      const [oben, unten] = rand(zeilen);
      const d = Math.max(rechts - links, unten - oben) + 1;
      const aus = document.createElement('canvas');
      aus.width = aus.height = d;
      const a = aus.getContext('2d')!;
      a.beginPath();
      a.arc(d / 2, d / 2, d / 2, 0, 2 * Math.PI);
      a.clip();
      a.drawImage(c, (links + rechts + 1 - d) / 2, (oben + unten + 1 - d) / 2, d, d, 0, 0, d, d);
      return aus.toDataURL('image/png');
    }, `data:image/png;base64,${readFileSync(roh).toString('base64')}`);
    writeFileSync(roh, Buffer.from(daten.split(',')[1]!, 'base64'));
    console.log(roh);
  }
} finally {
  await sitzung.schliessen();
}
