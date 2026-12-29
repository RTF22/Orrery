/**
 * Nimmt die Bilder der Wissensseiten in der App auf (Kennungen und Einstellungen in
 * wissen-bilder-daten.ts) und legt sie als WebP unter public/wissen/bilder/ ab.
 *
 *   npm run dev                                   (Entwicklungsserver muss laufen)
 *   npm run wissensbilder                         alle Bilder
 *   npm run wissensbilder -- --nur saturn,korona  nur diese
 *   npm run wissensbilder -- --lage               druckt BAHNLAGEN für wissen-bilder-daten.ts, ohne Bilder
 *
 * Chrome läuft unsichtbar mit Grafikkarte. Die Milchstraße bleibt aus: Ihre Karte steht unter
 * CC BY-NC, die Bilder sollen wie die Texte unter CC BY-SA 4.0 stehen (Texturen: ASSETS.md).
 * Freistellen, Verkleinern und Kodieren übernimmt die Seite selbst per Canvas.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import type { Browser, Page } from 'playwright-core';
import {
  ANSICHTEN, ANSICHT_BREITEN, BILDORDNER, JD_KUGELN, KUGELN, KUGEL_ANTEIL, KUGEL_BREITEN,
} from './wissen-bilder-daten.ts';

const BASIS = process.env['ORRERY_URL'] ?? 'http://localhost:5173/Orrery/';
const GLEICHZEITIG = 3;

/** Aufnahmehilfen im Fenster der Seite. */
interface Hilfen {
  kugel(id: string, lage: number, anteil: number, hell: number, hoehe: number): void;
  ansicht(name: string): void;
  lagen(): string;
  texturen(): string;
  webp(png: string, breiten: readonly number[], anteil: number | null, sonne: boolean): Promise<string[]>;
}
type Fenster = { bilder: Hilfen };

/** Läuft in der Seite: stellt die App still und legt `window.bilder` an. */
async function einrichten({ basis, jdKugeln }: { basis: string; jdKugeln: number }): Promise<void> {
  /* eslint-disable @typescript-eslint/no-explicit-any */
  const w = window as any;
  const lade = (pfad: string): Promise<any> => import(/* @vite-ignore */ `${basis}${pfad}`);
  const [skala, daten, regie, szenen, kamera, bilddaten] = await Promise.all([
    lade('src/sim/scale.ts'), lade('src/data/index.ts'), lade('scripts/video/regie.ts'),
    lade('src/data/scenes.ts'), lade('src/render/camera/controller.ts'), lade('scripts/wissen-bilder-daten.ts'),
  ]);
  const st = w.store;
  st.setState({ quality: { tier: 'high' } });
  const s = st.getState();
  s.setUi({ hidden: true, demoBeiRuhe: false });
  s.setCinema({ running: false, pauseOnInput: false });
  s.setTime({ paused: true });
  const GRAD = Math.PI / 180;
  const ABSTAND = 5;
  const RUHIG = { orbits: false, labels: false, markers: false, belts: false, milchstrasse: false };
  const zoom = (z: number): void => { w.kamera.zoom = z; w.kamera.updateProjectionMatrix(); };

  w.bilder = {
    kugel(id: string, lage: number, anteil: number, hell: number, hoehe: number) {
      const p = skala.SCALE_PRESETS.realistisch;
      const koerper = daten.bodyIndex[id];
      const jd = jdKugeln + lage * Math.abs(koerper.physical.rotationPeriodH) / 24 / 8;
      const g = st.getState();
      g.setTime({ jd, paused: true, rateDaysPerSec: 0 });
      g.setScale({ ...p, preset: 'realistisch' });
      g.setDisplay({ ...RUHIG, wolken: true, nightFill: 0.05, lightCompensation: 1, brightness: hell, bloom: id === 'sun' });
      st.setState({ visible: Object.fromEntries(daten.bodies.filter((b: any) => b.id !== id).map((b: any) => [b.id, false])) });
      const ort = skala.scaledPositionAt(id, daten.bodyIndex, jd, p);
      g.setCamera({
        mode: 'attached', targetId: id, distance: ABSTAND * skala.scaledRadius(koerper, p),
        // Die Sonne steht links hinter der Kamera: helle Seite zum Text, Schattengrenze rechts.
        azimuth: Math.atan2(-ort.y, -ort.x) + 58 * GRAD, elevation: hoehe * GRAD, freezeJd: null,
      });
      zoom(anteil * Math.tan(25 * GRAD) / Math.tan(Math.asin(1 / ABSTAND)));
      kamera.kameraSchnittMelden();
      // Ohne Sterne: Der Hintergrund wird durchsichtig.
      w.scene.traverse((o: any) => {
        if (o.isPoints && o.geometry.attributes.position?.count > 4000) o.geometry.setDrawRange(0, 0);
      });
    },
    ansicht(name: string) {
      const a = bilddaten.ANSICHTEN[name];
      const e: any = { id: name, dauer: 1, jdStart: a.jd ?? jdKugeln, tageJeSekunde: 0, preset: 'schaubild', anzeige: { ...RUHIG, ...a.anzeige } };
      if (a.szene) {
        const dauer = szenen.SCENES.find((x: any) => x.id === a.szene.id).durationSec;
        Object.assign(e, { art: 'szene', szene: { id: a.szene.id, seed: 1, startSek: dauer * a.szene.anteil, zoom: [a.szene.zoom ?? 1, a.szene.zoom ?? 1] } });
      } else if (a.kamera) {
        const { ziel, radien, azGrad, elGrad } = a.kamera;
        Object.assign(e, { art: 'kamera', punkte: [{ t: 0, ziel, radien, azGrad, elGrad, bezug: ziel === 'sun' ? 'fest' : 'sonne' }] });
      } else {
        Object.assign(e, { art: 'boden', boden: w.sofi(a.boden.fovGrad) });
      }
      const z = regie.zustandFuer(e, 0);
      z.guertelFaktor = 1;
      st.setState({ visible: a.nur ? Object.fromEntries(daten.bodies.filter((b: any) => !a.nur.includes(b.id)).map((b: any) => [b.id, false])) : {} });
      regie.wendeAn(z);
      kamera.kameraSchnittMelden();
    },
    lagen() {
      const p = skala.SCALE_PRESETS.realistisch;
      type V = [number, number, number];
      const ort = (id: string, jd: number): V => { const q = skala.scaledPositionAt(id, daten.bodyIndex, jd, p); return [q.x, q.y, q.z]; };
      const minus = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
      const mal = (a: V, b: V): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
      const kreuz = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
      const norm = (a: V): V => { const l = Math.hypot(...a); return [a[0] / l, a[1] / l, a[2] / l]; };
      return daten.bodies.filter((b: any) => b.parent !== null).map((b: any) => {
        // Blick wie in kugel() auf den Mutterkörper.
        const k = bilddaten.KUGELN[b.parent];
        const jd = jdKugeln + k.lage * Math.abs(daten.bodyIndex[b.parent].physical.rotationPeriodH) / 24 / 8;
        const m = ort(b.parent, jd);
        const az = Math.atan2(-m[1], -m[0]) + 58 * GRAD;
        const el = (k.hoehe ?? 10) * GRAD;
        const v: V = [Math.cos(el) * Math.cos(az), Math.cos(el) * Math.sin(az), Math.sin(el)];
        const rechts = norm(kreuz([0, 0, 1], v));
        const hoch = kreuz(v, rechts);
        const tage = Math.abs((36525 * 360) / b.orbit.LDot);
        const spaeter = jd + tage / 5;
        const pol = norm(kreuz(minus(ort(b.id, jd), m), minus(ort(b.id, spaeter), ort(b.parent, spaeter))));
        const grad = Math.atan2(mal(pol, rechts), mal(pol, hoch)) / GRAD;
        return `  ${b.id}: { um: '${b.parent}', verhaeltnis: ${Math.abs(mal(pol, v)).toFixed(3)}, polGrad: ${grad.toFixed(1)}, vonOben: ${mal(pol, v) > 0}, tage: ${+tage.toFixed(4)} },`;
      }).join('\n');
    },
    texturen: () => JSON.stringify([w.texturStand(), w.erdkartenStand()]),
    async webp(png: string, breiten: readonly number[], anteil: number | null, sonne: boolean) {
      const bild = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob());
      const flaeche = new OffscreenCanvas(bild.width, bild.height);
      const c = flaeche.getContext('2d', { willReadFrequently: true })!;
      c.drawImage(bild, 0, 0);
      if (anteil !== null) {
        // Innerhalb der Scheibe deckend; außen (Ringe, Lufthülle, Sonnenschein) trägt die Helligkeit die Deckung.
        const d = c.getImageData(0, 0, bild.width, bild.height);
        const mitte = bild.width / 2;
        const r = mitte * anteil;
        for (let i = 0; i < d.data.length; i += 4) {
          const x = (i / 4) % bild.width + 0.5 - mitte;
          const y = Math.floor(i / 4 / bild.width) + 0.5 - mitte;
          const ab = Math.hypot(x, y);
          const scheibe = Math.min(1, Math.max(0, r - ab + 0.5));
          const licht = Math.max(d.data[i]!, d.data[i + 1]!, d.data[i + 2]!) / 255;
          const rand = sonne ? Math.max(0, 1 - Math.max(0, ab - r) / (mitte - r)) ** 2 : Math.min(1, (mitte - Math.max(Math.abs(x), Math.abs(y))) / 12);
          const deckung = Math.max(scheibe, licht);
          for (let k = 0; k < 3; k++) d.data[i + k] = deckung === 0 ? 0 : Math.min(255, d.data[i + k]! / deckung);
          d.data[i + 3] = 255 * (scheibe + (1 - scheibe) * licht * rand);
        }
        c.putImageData(d, 0, 0);
      }
      const ergebnis: string[] = [];
      for (const breite of breiten) {
        const klein = new OffscreenCanvas(breite, Math.round((breite * bild.height) / bild.width));
        const k = klein.getContext('2d')!;
        k.imageSmoothingQuality = 'high';
        k.drawImage(flaeche, 0, 0, klein.width, klein.height);
        const bytes = new Uint8Array(await (await klein.convertToBlob({ type: 'image/webp', quality: anteil === null ? 0.8 : 0.84 })).arrayBuffer());
        let text = '';
        for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));
        ergebnis.push(btoa(text));
      }
      return ergebnis;
    },
  };
  // Mitte der Totalität am besten Ort (render/boden/regie.ts); leicht unter der Bildmitte.
  const { bodenPlan } = await lade('src/render/boden/regie.ts');
  w.sofi = (fovGrad: number) => {
    const kennung = 'sofi-2027-08-02';
    const plan = bodenPlan(kennung);
    return { kennung, ort: plan.ort, zeit: [{ t: 0, jd: plan.kontakte.max }], blick: [{ t: 0, fovGrad, sonneY: 0, filter: 0 }] };
  };
  /* eslint-enable @typescript-eslint/no-explicit-any */
}

async function oeffne(browser: Browser, breite: number, hoehe: number, faktor = 2): Promise<Page> {
  const seite = await (await browser.newContext({ viewport: { width: breite, height: hoehe }, deviceScaleFactor: faktor })).newPage();
  seite.on('pageerror', (f) => console.error(`Seite: ${String(f).slice(0, 300)}`));
  await seite.goto(`${BASIS}#ui=off&lang=de`);
  await seite.waitForFunction(() => 'store' in window && 'texturStand' in window, undefined, { timeout: 60_000 });
  await seite.addStyleTag({
    content: '.ui-ebene,.minileiste,.ereignis-hinweis,.vorhang,.blende,.label-overlay,[role=dialog],[role=status],[aria-live]{display:none!important}',
  });
  await seite.evaluate(einrichten, { basis: new URL(BASIS).pathname, jdKugeln: JD_KUGELN });
  return seite;
}

/** Wartet, bis eine Sekunde lang keine Textur mehr nachlädt. */
async function warteAufTexturen(seite: Page): Promise<void> {
  let letzte = '';
  for (let gleich = 0, n = 0; gleich < 5; n++) {
    if (n > 100) throw new Error('Texturen werden nicht fertig');
    await seite.waitForTimeout(200);
    const stand = await seite.evaluate(() => (window as unknown as Fenster).bilder.texturen());
    gleich = stand === letzte ? gleich + 1 : 0;
    letzte = stand;
  }
}

async function nimmAuf(seite: Page, name: string, breiten: readonly number[], anteil: number | null): Promise<void> {
  await warteAufTexturen(seite);
  const png = (await seite.screenshot()).toString('base64');
  const bilder = await seite.evaluate(
    ([p, b, a, s]) => (window as unknown as Fenster).bilder.webp(p, b, a, s),
    [png, breiten, anteil, name === 'kugel-sun'] as const,
  );
  bilder.forEach((b, i) => writeFileSync(`${BILDORDNER}/${name}-${breiten[i]}.webp`, Buffer.from(b, 'base64')));
  console.log(`${name}: ${bilder.map((b) => `${Math.round((b.length * 3) / 4 / 1024)} KB`).join(' · ')}`);
}

const nurStelle = process.argv.indexOf('--nur');
const nur = nurStelle < 0 ? null : new Set((process.argv[nurStelle + 1] ?? '').split(','));
const kugeln = Object.keys(KUGELN).filter((k) => nur === null || nur.has(k));
const gewaehlt = Object.keys(ANSICHTEN).filter((k) => nur === null || nur.has(k));
const mitBahnen = (k: string): boolean => ANSICHTEN[k]!.anzeige?.['orbits'] === true;
/** Bahnlinien sind einen Leinwandpixel breit und verblassen beim Verkleinern: Diese Ansichten entstehen ohne Überabtastung. */
const ansichten = [{ faktor: 2, namen: gewaehlt.filter((k) => !mitBahnen(k)) }, { faktor: 1, namen: gewaehlt.filter(mitBahnen) }];

mkdirSync(BILDORDNER, { recursive: true });
const browser = await chromium.launch({
  channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'],
});
try {
  if (process.argv.includes('--lage')) {
    const seite = await oeffne(browser, 400, 400);
    console.log(await seite.evaluate(() => (window as unknown as Fenster).bilder.lagen()));
    kugeln.length = 0;
    ansichten.length = 0;
  }
  await Promise.all(Array.from({ length: GLEICHZEITIG }, async (_, n) => {
    if (kugeln.length > n) {
      const seite = await oeffne(browser, 800, 800);
      for (let id = kugeln.shift(); id !== undefined; id = kugeln.shift()) {
        const k = KUGELN[id]!;
        const anteil = k.anteil ?? KUGEL_ANTEIL;
        await seite.evaluate(
          (a) => (window as unknown as Fenster).bilder.kugel(...a),
          [id, k.lage, anteil, k.hell ?? 1, k.hoehe ?? 10] as [string, number, number, number, number],
        );
        await nimmAuf(seite, `kugel-${id}`, KUGEL_BREITEN, anteil);
      }
      await seite.context().close();
    }
    for (const { faktor, namen } of ansichten) {
      if (namen.length <= n) continue;
      const seite = await oeffne(browser, 960, 540, faktor);
      for (let name = namen.shift(); name !== undefined; name = namen.shift()) {
        await seite.evaluate((a) => (window as unknown as Fenster).bilder.ansicht(a), name);
        await nimmAuf(seite, `ansicht-${name}`, ANSICHT_BREITEN, null);
      }
      await seite.context().close();
    }
  }));
} finally {
  await browser.close();
}
