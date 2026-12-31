/**
 * Regie: berechnet je Zeitpunkt einer Einstellung den App-Zustand und
 * schreibt ihn in den Store. Läuft nur in der Seite (per Vite) und in
 * Vitest. Das Kino bleibt immer angehalten (`cinema.running === false`),
 * Szenen laufen über `elapsedSec`, die Uhr steht still und wird je Bild
 * gesetzt.
 */
import { SCALE_PRESETS, scaledPositionAt, scaledRadius } from '../../src/sim/scale';
import { bodyIndex } from '../../src/data/index';
import { SCENES } from '../../src/data/scenes';
import { geozentrischeRichtung, richtungZuWinkeln } from '../../src/sim/geozentrisch';
import { kameraSchnittMelden } from '../../src/render/camera/controller';
import { useStore, DEFAULT_STATE } from '../../src/store/index';
import { kontakte, richtungAmOrt } from '../../src/sim/beobachter';
import { bodenPlan } from '../../src/render/boden/regie';
import type { EreignisZustand } from '../../src/store/types';
import { jdBei, oberflaecheSichtbar } from './drehbuch';
import type { BodenAngaben, Blickpunkt, Einstellung, Kamerapunkt } from './drehbuch';

/** `rendern.ts` meldet damit den Beginn jeder Einstellung als Schnitt. */
export { kameraSchnittMelden };

export interface BildZustand {
  camera: Record<string, unknown>;
  time: { jd: number; paused: true; rateDaysPerSec: 0 };
  scale: Record<string, unknown>;
  display: Record<string, unknown>;
  ui: { hidden: boolean };
  cinema: Record<string, unknown>;
  /** Faktor für die Albedo der Gürtelpunkte (nur im Video gedämpft). */
  guertelFaktor: number;
  /** Vergrößerung des Kamerabilds (Art `szene`), sonst 1. */
  zoom: number;
  /** Bildversatz nach unten als Anteil der Höhe. */
  versatzY: number;
  /** Ausgeblendete Körper. */
  visible: Record<string, boolean>;
  /** Himmel: Der Blick springt ohne Dämpfung auf die Lage dieses Bildes. */
  nachfuehren: boolean;
  /** Art `boden`: Bodenansicht der Sonnenfinsternis samt Ort. */
  boden?: { ort: BodenAngaben['ort']; ereignis: EreignisZustand; glut: number };
}

/**
 * Dämpfung der Gürtel im Video (Faktor auf die Albedo). Das Differenzbild Gürtel an/aus taugt vor der hellen
 * Milchstraße nicht als Maß: gedämpfte, deckende Punkte werden dort zu dunklen Flecken (auftakt-2: 152 % der
 * Differenz bei Faktor 1). An station-neptun liegt es bei 19,6 %. 0,35 bleibt; beurteilt wird am Bild.
 */
export const GUERTEL_FAKTOR = 0.35;

/** Das Nötige einer Szene, damit `setzeGuertelFaktor` auch ohne Three.js testbar ist. */
export interface GuertelSzene { traverse(cb: (o: unknown) => void): void }

interface MitMaterial {
  material?: { uniforms?: Record<string, { value: number } | undefined>; userData?: Record<string, unknown> };
}

/**
 * Setzt die Albedo aller Gürtelmaterialien auf `Basis · faktor`. Gürtelmaterialien
 * erkennt man an den Uniforms `uAlbedo` und `uPunkt` (nur `render/belts.ts` hat
 * beide). Die Ausgangsalbedo merkt sich `material.userData.guertelBasis`, damit
 * wiederholte Aufrufe nicht mehrfach dämpfen. Rückgabe: Anzahl der Materialien.
 */
export function setzeGuertelFaktor(szene: GuertelSzene, faktor: number): number {
  let anzahl = 0;
  szene.traverse((o) => {
    const m = (o as MitMaterial).material;
    const alb = m?.uniforms?.['uAlbedo'];
    if (!m || !alb || !m.uniforms?.['uPunkt']) return;
    m.userData ??= {};
    const basis = typeof m.userData['guertelBasis'] === 'number' ? m.userData['guertelBasis'] : alb.value;
    m.userData['guertelBasis'] = basis;
    alb.value = basis * faktor;
    anzahl++;
  });
  return anzahl;
}

type Preset = 'schaubild' | 'realistisch';

const GRAD = Math.PI / 180;

/** Azimut (Grad) von der Position des Ziels zur Sonne im Ursprung. */
export function azimutZurSonneGrad(ziel: string, jd: number, preset: Preset): number {
  const p = scaledPositionAt(ziel, bodyIndex, jd, SCALE_PRESETS[preset]);
  return Math.atan2(-p.y, -p.x) / GRAD;
}

/**
 * Versatz (Grad, nahe 180°) des Kameraazimuts gegenüber der Richtung zur
 * Sonne, bei dem die Sonne um `anteil` ihres Winkelradius hinter dem
 * Erdrand hervorschaut: Winkel zwischen Blick (Kamera → Erde) und
 * Sonnenrichtung gleich ρE + anteil·ρS. Erde im Maßstab „Schaubild“.
 */
export function sonnenaufgangVersatzGrad(jd: number, radien: number, elGrad: number, anteil = 0.15): number {
  const s = SCALE_PRESETS.schaubild;
  const erde = bodyIndex['earth']!;
  const sonne = bodyIndex['sun']!;
  const p = scaledPositionAt('earth', bodyIndex, jd, s);
  const azSonne = Math.atan2(-p.y, -p.x);
  const rE = scaledRadius(erde, s);
  const rS = scaledRadius(sonne, s);
  const d = radien * rE;
  const el = elGrad * GRAD;
  /** Winkel zwischen Blick und Sonnenrichtung minus Sollwert, bei Versatz 180° − g. */
  const f = (gGrad: number): number => {
    const az = azSonne + (180 - gGrad) * GRAD;
    const c = {
      x: p.x + d * Math.cos(el) * Math.cos(az),
      y: p.y + d * Math.cos(el) * Math.sin(az),
      z: p.z + d * Math.sin(el),
    };
    const blick = { x: p.x - c.x, y: p.y - c.y, z: p.z - c.z };
    const sun = { x: -c.x, y: -c.y, z: -c.z };
    const cos = (blick.x * sun.x + blick.y * sun.y + blick.z * sun.z)
      / (Math.hypot(blick.x, blick.y, blick.z) * Math.hypot(sun.x, sun.y, sun.z));
    const winkel = Math.acos(Math.min(1, Math.max(-1, cos)));
    const rhoE = Math.asin(Math.min(1, rE / d));
    const rhoS = Math.asin(Math.min(1, rS / Math.hypot(c.x, c.y, c.z)));
    return winkel - (rhoE + anteil * rhoS);
  };
  let lo = 0;
  let hi = 60;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if (f(mid) < 0) lo = mid; else hi = mid;
  }
  return 180 - (lo + hi) / 2;
}

function glatt(u: number): number {
  const x = Math.min(1, Math.max(0, u));
  return x * x * (3 - 2 * x);
}

/** Kurzer Weg zwischen zwei Winkeln in Grad. */
function winkelMischen(a: number, b: number, u: number): number {
  let diff = ((b - a) % 360 + 360) % 360;
  if (diff > 180) diff -= 360;
  return a + diff * u;
}

function geometrisch(a: number, b: number, u: number): number {
  return a * Math.pow(b / a, u);
}

/** Kamerapunkt zur Zeit `t`: Smoothstep zwischen den Stützpunkten, außerhalb Klemmung. */
export function interpoliere(punkte: Kamerapunkt[], t: number): Kamerapunkt {
  const erster = punkte[0];
  const letzter = punkte[punkte.length - 1];
  if (!erster || !letzter) throw new Error('Keine Kamerapunkte');
  if (t <= erster.t) return erster;
  if (t >= letzter.t) return letzter;
  let i = 0;
  while (i < punkte.length - 2 && t >= punkte[i + 1]!.t) i++;
  const a = punkte[i]!;
  const b = punkte[i + 1]!;
  const u = glatt((t - a.t) / (b.t - a.t));
  const r: Kamerapunkt = {
    t,
    ziel: a.ziel,
    azGrad: winkelMischen(a.azGrad, b.azGrad, u),
    elGrad: a.elGrad + (b.elGrad - a.elGrad) * u,
    bezug: a.bezug,
  };
  if (a.radien !== undefined && b.radien !== undefined) r.radien = geometrisch(a.radien, b.radien, u);
  else if (a.radien !== undefined) r.radien = a.radien;
  if (a.distanzKm !== undefined && b.distanzKm !== undefined) r.distanzKm = geometrisch(a.distanzKm, b.distanzKm, u);
  else if (a.distanzKm !== undefined) r.distanzKm = a.distanzKm;
  return r;
}

/** Blick zur Zeit `t`: Bildwinkel im Logarithmus, alles weich zwischen den Punkten. */
export function blickBei(punkte: Blickpunkt[], t: number): Blickpunkt {
  const erster = punkte[0];
  const letzter = punkte[punkte.length - 1];
  if (!erster || !letzter) throw new Error('Keine Blickpunkte');
  if (t <= erster.t) return erster;
  if (t >= letzter.t) return letzter;
  let i = 0;
  while (t >= punkte[i + 1]!.t) i++;
  const a = punkte[i]!;
  const b = punkte[i + 1]!;
  const u = glatt((t - a.t) / (b.t - a.t));
  return {
    t, fovGrad: geometrisch(a.fovGrad, b.fovGrad, u),
    sonneY: a.sonneY + (b.sonneY - a.sonneY) * u, filter: a.filter + (b.filter - a.filter) * u,
    glut: (a.glut ?? 0) + ((b.glut ?? 0) - (a.glut ?? 0)) * u,
  };
}

/** Uhrzeit und Bodenansicht zur Zeit `lokal`. */
function bodenZustand(b: BodenAngaben, lokal: number): { jd: number; ereignis: EreignisZustand; glut: number } {
  const jd = jdBei(b.zeit, lokal);
  const p = blickBei(b.blick, lokal);
  const sonne = richtungAmOrt(bodyIndex, b.ort, jd, 'sun');
  const hin = b.festJd === undefined ? sonne : richtungAmOrt(bodyIndex, b.ort, b.festJd, 'sun');
  const ablage = Math.atan(p.sonneY * Math.tan((p.fovGrad / 2) * GRAD)) / GRAD;
  return {
    jd,
    glut: p.glut ?? 0,
    ereignis: {
      kennung: b.kennung, stopJd: null, ansicht: 'boden', tempoDavor: null,
      // Die App zählt den Blick von der Sonne aus, unter dem Horizont von dort.
      blick: {
        seitDeg: ((hin.azimutDeg - sonne.azimutDeg + 540) % 360) - 180,
        hochDeg: hin.hoeheDeg - ablage - Math.max(0, sonne.hoeheDeg),
        fovDeg: p.fovGrad, filter: p.filter,
      },
    },
  };
}

/** Farbe der Sonnenuntergangsaufnahme als CSS-Filter: Mittlere Töne werden orange, die Sonne bleibt hell. */
export function glutFilter(g: number): string {
  if (g <= 0) return 'none';
  return `sepia(${g}) saturate(${1 + 3 * g}) hue-rotate(${-20 * g}deg) brightness(${1 + 0.9 * g}) contrast(${1 + 0.15 * g})`;
}

/** Verlegt den Ablauf der Finsternis an einen anderen Ort; dort gelten eigene Kontakte. */
function verlegePlan(kennung: string, ort: BodenAngaben['ort']): void {
  const plan = bodenPlan(kennung);
  if (!plan) throw new Error(`Keine Bodenansicht zu ${kennung}`);
  if (plan.ort.breiteDeg === ort.breiteDeg && plan.ort.laengeDeg === ort.laengeDeg) return;
  const k = kontakte(bodyIndex, ort, plan.kontakte.max);
  if (!k) throw new Error(`${kennung} ist am Ort nicht zu sehen`);
  const hoehe = (jd: number): number => richtungAmOrt(bodyIndex, ort, jd, 'sun').hoeheDeg;
  Object.assign(plan, { ort, kontakte: k, sonneMinDeg: Math.max(0, Math.min(hoehe(k.c1), hoehe(k.c4))) });
}

/** Die untere Hälfte einer zweigeteilten Einstellung als eigene Einstellung. */
export function unterHaelfte(e: Einstellung): Einstellung {
  if (!e.unten || !e.himmel) throw new Error(`Einstellung ${e.id}: keine untere Hälfte`);
  const { ziel, jdStart, fovGrad = e.himmel.fovGrad, fovBis = e.himmel.fovBis } = e.unten;
  return { ...e, jdStart, himmel: { ...e.himmel, ziel, fovGrad, ...(fovBis === undefined ? {} : { fovBis }) } };
}

/** Blickrichtung am Himmel: zum Ziel, mit `ziel2` zur Mitte zwischen beiden. */
function himmelsRichtung(h: NonNullable<Einstellung['himmel']>, jd: number): { x: number; y: number; z: number } {
  if (h.richtung) {
    const l = h.richtung.laengeDeg * GRAD;
    const b = h.richtung.breiteDeg * GRAD;
    return { x: Math.cos(b) * Math.cos(l), y: Math.cos(b) * Math.sin(l), z: Math.sin(b) };
  }
  const a = geozentrischeRichtung(h.ziel, bodyIndex, jd);
  if (h.ziel2 === undefined) return a;
  const b = geozentrischeRichtung(h.ziel2, bodyIndex, jd);
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

/** App-Zustand zur Zeit `lokal` (Sekunden seit Beginn) der Einstellung. */
export function zustandFuer(e: Einstellung, lokal: number): BildZustand {
  const jd = e.zeit ? jdBei(e.zeit, lokal) : e.jdStart + e.tageJeSekunde * lokal;
  /** Fortschritt von Zoom und Versatz. */
  const [ab, bis] = e.himmel?.zoomSek ?? [0, e.dauer];
  const fortschritt = glatt((lokal - ab) / (bis - ab));
  const preset: Preset = e.art === 'himmel' ? 'realistisch' : e.preset;
  const s = SCALE_PRESETS[preset];
  const z: BildZustand = {
    camera: {},
    time: { jd, paused: true, rateDaysPerSec: 0 },
    scale: { ...s, preset },
    display: { ...DEFAULT_STATE.display, ...e.anzeige },
    ui: { hidden: !oberflaecheSichtbar(e, lokal) },
    cinema: { running: false, shuffle: false },
    guertelFaktor: GUERTEL_FAKTOR,
    zoom: 1,
    versatzY: e.versatzY ? e.versatzY[0] + (e.versatzY[1] - e.versatzY[0]) * fortschritt : 0,
    visible: e.sichtbar ? Object.fromEntries(Object.keys(bodyIndex).filter((id) => !e.sichtbar!.includes(id)).map((id) => [id, false])) : {},
    nachfuehren: false,
  };

  if (e.art === 'boden') {
    if (!e.boden) throw new Error(`Einstellung ${e.id}: Bodenansicht fehlt`);
    const { jd: uhrzeit, ereignis, glut } = bodenZustand(e.boden, lokal);
    z.time.jd = uhrzeit;
    z.boden = { ort: e.boden.ort, ereignis, glut };
  } else if (e.art === 'szene') {
    if (!e.szene) throw new Error(`Einstellung ${e.id}: Szene fehlt`);
    const nummer = SCENES.findIndex((x) => x.id === e.szene!.id);
    if (nummer < 0) throw new Error(`Unbekannte Szene: ${e.szene.id}`);
    z.camera = { mode: 'cinema' };
    z.cinema = { running: false, shuffle: false, seed: e.szene.seed, nummer, elapsedSec: e.szene.startSek + lokal };
    if (e.szene.zoom) z.zoom = geometrisch(e.szene.zoom[0], e.szene.zoom[1], glatt(lokal / e.dauer));
  } else if (e.art === 'himmel') {
    if (!e.himmel) throw new Error(`Einstellung ${e.id}: Himmel fehlt`);
    const h = e.himmel;
    const mitte = e.jdStart + e.tageJeSekunde * e.dauer / 2;
    const w = richtungZuWinkeln(himmelsRichtung(h, h.nachfuehren ? jd : mitte));
    z.nachfuehren = h.nachfuehren ?? false;
    z.camera = {
      mode: 'geozentrisch',
      targetId: e.himmel.ziel,
      geo: {
        yaw: w.yaw, pitch: w.pitch, lupe: h.lupe ?? 1,
        fovDeg: h.fovBis === undefined ? h.fovGrad : geometrisch(h.fovGrad, h.fovBis, fortschritt),
      },
    };
    z.display = { ...z.display, spuren: true, ekliptik: true, ...e.anzeige };
  } else {
    if (!e.punkte) throw new Error(`Einstellung ${e.id}: Kamerapunkte fehlen`);
    const p = interpoliere(e.punkte, lokal);
    const az = (p.bezug === 'sonne' ? azimutZurSonneGrad(p.ziel, jd, preset) + p.azGrad : p.azGrad) * GRAD;
    const koerper = bodyIndex[p.ziel];
    if (!koerper) throw new Error(`Unbekanntes Ziel: ${p.ziel}`);
    const distance = p.radien !== undefined ? p.radien * scaledRadius(koerper, s) : (p.distanzKm ?? 0);
    z.camera = { mode: 'attached', targetId: p.ziel, distance, azimuth: az, elevation: p.elGrad * GRAD, freezeJd: null };
  }
  return z;
}

/** Schreibt den Bildzustand in den Store. */
export function wendeAn(z: BildZustand): void {
  const kamera = (globalThis as {
    kamera?: {
      zoom: number; updateProjectionMatrix(): void; clearViewOffset(): void;
      setViewOffset(fw: number, fh: number, x: number, y: number, w: number, h: number): void;
    };
  }).kamera;
  if (kamera) {
    kamera.zoom = z.zoom;
    if (z.versatzY === 0) kamera.clearViewOffset();
    else {
      const { innerWidth: b, innerHeight: h } = window;
      kamera.setViewOffset(b, h, 0, -z.versatzY * h, b, h);
    }
    kamera.updateProjectionMatrix();
  }
  const st = useStore.getState();
  st.setCinema(z.cinema as never);
  st.setTime(z.time);
  st.setScale(z.scale as never);
  st.setDisplay(z.display as never);
  st.setUi(z.ui);
  if (z.boden) {
    // In einem Zug: Die Setter für Zeit und Kamera verlassen sonst die Ereignisansicht.
    const { ort, ereignis, glut } = z.boden;
    const leinwand = document.querySelector('canvas');
    if (leinwand) leinwand.style.filter = glutFilter(glut);
    verlegePlan(ereignis.kennung, ort);
    useStore.setState((s) => ({ time: z.time, ui: { ...s.ui, ereignis, zentrallinie: false } }));
    return;
  }
  st.setCamera(z.camera as never);
  useStore.setState({ visible: z.visible });
  if (z.nachfuehren) kameraSchnittMelden();
  // Nur in der Seite (DEV-Build): im Test gibt es keine Szene.
  const szene = (globalThis as { scene?: GuertelSzene }).scene;
  if (szene) setzeGuertelFaktor(szene, z.guertelFaktor);
}
