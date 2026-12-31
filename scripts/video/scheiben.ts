/**
 * Rendert die Scheiben der Mars-Woche aus der App: den fast vollen Mond, wie man ihn von der Erde sieht,
 * den Mars von der Sonnenseite, so wie er in Opposition erscheint, und die Erdsichel vom Mars aus. Alle
 * werden auf ihren Rand beschnitten und unter `.video/standbilder/` abgelegt; `einblendungen-groesse.ts`
 * lädt sie.
 *
 * Aufruf (Entwicklungsserver auf Port 5173 läuft): node scripts/video/scheiben.ts [mond] [mars] [erde] [merkur] [venus] …
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Einstellung } from './drehbuch.ts';
import { JD_ERDBLICK } from './drehbuch-mars.ts';
import { pruefeProjektstamm } from './hilfen.ts';
import { oeffneSitzung } from './sitzung.ts';

const ORDNER = '.video/standbilder';
const KANTE = 1200;
const GRUND = { labels: false, markers: false, orbits: false, spuren: false, ekliptik: false, belts: false, milchstrasse: false };
const basis = { id: 'x', dauer: 1, tageJeSekunde: 0, preset: 'realistisch' as const, anzeige: GRUND, sprechtext: { de: '', en: '' }, quellen: [] };

/** Planet oder Erde von der Sonnenseite, ganz beleuchtet (Mond-Woche, Planetenreihe; Saturn ohne Ringe). */
const voll = (ziel: string): { ziel: string; radien: number; e: Einstellung } => ({
  ziel, radien: 40,
  e: {
    ...basis, art: 'kamera', jdStart: 2461413.0, sichtbar: ['sun', ziel], anzeige: { ...GRUND, shadows: false },
    punkte: [{ t: 0, ziel, radien: 40, azGrad: 0, elGrad: 0, bezug: 'sonne' }],
  },
});

const AUFNAHMEN: Record<string, { ziel: string; radien?: number; e: Einstellung }> = {
  merkur: voll('mercury'), venus: voll('venus'), erdevoll: voll('earth'), jupiter: voll('jupiter'),
  saturn: voll('saturn'), uranus: voll('uranus'), neptun: voll('neptune'), 
  // Von der Sonne aus, aber von unten: Den Norden Tritons hat Voyager nicht aufgenommen, er bliebe schwarz.
  triton: {
    ...voll('triton'),
    e: { ...voll('triton').e, punkte: [{ t: 0, ziel: 'triton', radien: 40, azGrad: 0, elGrad: -40, bezug: 'sonne' }] },
  },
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
  // 15.01.2027, Blick aus der Richtung des Mars (unten eingesetzt), Norden der Ekliptik oben: die Sichel.
  // Aus 40 Radien, damit die Perspektive die Phase nicht verfälscht; ein Zoom holt die Scheibe groß heran.
  erde: {
    ziel: 'earth', radien: 40,
    e: {
      ...basis, art: 'kamera', jdStart: JD_ERDBLICK, sichtbar: ['sun', 'earth'], anzeige: { ...GRUND, nightFill: 0.02 },
      punkte: [{ t: 0, ziel: 'earth', radien: 40, azGrad: 0, elGrad: 0, bezug: 'absolut' }],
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
  // Ohne Angabe alle Aufnahmen, sonst nur die genannten.
  const gewaehlt = process.argv.slice(2);
  for (const [name, { ziel, radien, e }] of Object.entries(AUFNAHMEN)) {
    if (gewaehlt.length > 0 && !gewaehlt.includes(name)) continue;
    if (name === 'erde') {
      const r = await sitzung.seite.evaluate(async (b) => {
        const m = await import(/* @vite-ignore */ `${b}scripts/video/einblendungen-erdblick.ts`);
        return (m as { richtungZumMars(): { azGrad: number; elGrad: number } }).richtungZumMars();
      }, sitzung.basis);
      Object.assign(e.punkte![0]!, r);
    }
    const setze = (): Promise<void> => sitzung.seite.evaluate(([x, n]) => {
      const w = window as unknown as {
        __regie: { zustandFuer(e: unknown, t: number): { zoom: number }; wendeAn(z: unknown): void; kameraSchnittMelden(): void };
        kamera: { fov: number };
      };
      const z = w.__regie.zustandFuer(x, 0);
      // Die Scheibe füllt 84 % der Bildhöhe.
      if (n !== null) z.zoom = 0.84 * Math.tan((w.kamera.fov * Math.PI) / 360) / Math.tan(Math.asin(1 / (n as number)));
      w.__regie.wendeAn(z);
      w.__regie.kameraSchnittMelden();
      // Ringscheiben ausblenden: Sie zählen nicht zur Breite des Planeten.
      (window as unknown as { scene: { traverse(f: (o: unknown) => void): void } }).scene.traverse((o) => {
        const m = o as { material?: { uniforms?: Record<string, unknown> }; geometry?: { setDrawRange(a: number, b: number): void } };
        if (m.material?.uniforms?.['tRing'] && m.material.uniforms['uSonnenWinkel']) m.geometry?.setDrawRange(0, 0);
      });
    }, [e, radien ?? null] as const);
    await setze();
    await sitzung.warteAufTexturen(ziel).catch((f: Error) => console.warn(f.message));
    for (let i = 0; i < 60; i++) { await setze(); await sitzung.schritt(1000 / 30); }
    const roh = join(ORDNER, `scheibe-${name}.png`);
    await sitzung.bild(roh);
    // Auf die Scheibe beschneiden: Rahmen der hellen Pixel, außerhalb des Kreises durchsichtig.
    const daten = await sitzung.seite.evaluate(async ([url, mittig]) => {
      const bild = new Image();
      bild.src = url as string;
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
      const d = mittig ? Math.round(c.height * 0.84) : Math.max(rechts - links, unten - oben) + 1;
      const aus = document.createElement('canvas');
      aus.width = aus.height = d;
      const a = aus.getContext('2d')!;
      a.beginPath();
      a.arc(d / 2, d / 2, d / 2, 0, 2 * Math.PI);
      a.clip();
      const [x, y] = mittig ? [(c.width - d) / 2, (c.height - d) / 2] : [(links + rechts + 1 - d) / 2, (oben + unten + 1 - d) / 2];
      a.drawImage(c, x, y, d, d, 0, 0, d, d);
      return aus.toDataURL('image/png');
    }, [`data:image/png;base64,${readFileSync(roh).toString('base64')}`, radien !== undefined] as const);
    writeFileSync(roh, Buffer.from(daten.split(',')[1]!, 'base64'));
    console.log(roh);
  }
} finally {
  await sitzung.schliessen();
}
