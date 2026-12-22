import * as THREE from 'three';
import { bodyIndex } from '../../data/index';
import { beobachte, richtungAmOrt, winkelAnDerSonne } from '../../sim/beobachter';
import type { Himmelsrichtung, Ort } from '../../sim/beobachter';
import { poleVector } from '../../sim/frames';
import { scheinbareHelligkeit } from '../../sim/helligkeit';
import type { BodyIndex, Vec3 } from '../../sim/types';
import type { AppState } from '../../store/types';
import { bildMerken } from './blick';
import { bildBei, bildMitBlick, bodenPlan } from './regie';
import type { BodenBild, BodenPlan } from './regie';
import { LICHTQUELLEN, randAusgleich, restlicht } from './mondrand';
import type { Mondlage } from './mondrand';
import { FRAGMENT, PLANETEN_MAX, VERTEX } from './shader';

/**
 * Die Sonnenfinsternis, wie sie am Ort zu sehen ist: Dieses Bild ersetzt in der
 * Bodenansicht die 3D-Szene. Alles steht in einem bildfüllenden Shader; hier
 * entstehen seine Werte aus Ort, Uhrzeit und Blick.
 */

const GRAD = Math.PI / 180;
const PLANETEN = ['mercury', 'venus', 'mars', 'jupiter', 'saturn'] as const;

/** Mond vor der Sonne in Sonnenradien, x nach rechts, y zum Zenit. */
export function mondlage(index: BodyIndex, ort: Ort, jd: number): Mondlage {
  const { sonne, mond, abstandDeg, positionswinkelDeg } = beobachte(index, ort, jd);
  const w = positionswinkelDeg * GRAD;
  const d = abstandDeg / sonne.radiusDeg;
  return {
    x: -d * Math.sin(w), y: d * Math.cos(w), radius: mond.radiusDeg / sonne.radiusDeg,
    drehung: winkelAnDerSonne(index, ort, jd, polVon(index, 'moon')) * GRAD,
  };
}

const ausgleiche = new Map<string, readonly [c2: number, c3: number]>();

/** Mondlage des Plans; bei totalen so nachgerückt, dass das letzte Licht am Kontakt erlischt. */
export function mondBei(plan: BodenPlan, jd: number): Mondlage {
  const m = mondlage(bodyIndex, plan.ort, jd);
  const { c2, c3 } = plan.kontakte;
  if (plan.art !== 'total' || c2 === null || c3 === null) return m;
  let a = ausgleiche.get(plan.kennung);
  if (a === undefined) {
    a = [randAusgleich(mondlage(bodyIndex, plan.ort, c2)), randAusgleich(mondlage(bodyIndex, plan.ort, c3))];
    ausgleiche.set(plan.kennung, a);
  }
  const t = Math.min(1, Math.max(0, (jd - c2) / (c3 - c2)));
  return { ...m, radius: m.radius * (1 - a[0] * (1 - t) - a[1] * t) };
}

function polVon(index: BodyIndex, id: string): Vec3 {
  const { raDeg, decDeg } = index[id]!.physical.pole;
  return poleVector(raDeg, decDeg);
}

/** Himmelslicht aus dem freien Anteil der Sonne, angepasst an ein Auge, das sich mit gewöhnt. */
export interface Himmelslicht {
  /** Tageslicht: bis rund 80 % Bedeckung kaum schwächer, dann rasch. */
  tag: number;
  /** Himmel der Totalität mit Dämmerring. */
  nacht: number;
  /** Korona und Saum; sie treten Sekunden vor der Totalität hervor. */
  korona: number;
  /** Äußere Korona mit den Strahlern; solange der Diamant blendet, steht nur der helle innere Ring. */
  strahler: number;
  /** Stärke der Überstrahlung je Anteil Restlicht. */
  blendung: number;
}

export function himmelslicht(frei: number, sonneDeg = 90): Himmelslicht {
  // Unter dem Horizont endet der Tag; bis −12° bleibt ein Dämmerschein, danach ein Rest Nachtblau.
  const t = Math.min(1, Math.max(0, (sonneDeg + 12) / 12));
  const oben = t * t * (3 - 2 * t);
  const daemmerung = (1 - oben) * (0.05 + 0.3 * oben);
  return {
    tag: ((1.05 * frei) / (frei + 0.05)) * oben,
    nacht: Math.max(oben / (1 + frei / 0.005), daemmerung),
    korona: 1 / (1 + frei / 0.0006),
    strahler: 1 / (1 + frei / 9e-6),
    // Insgesamt frei^0,2: Auch das letzte Stück Sonne blendet noch, sein Hof wird dabei kleiner.
    blendung: Math.max(frei, 1e-9) ** -0.8 * (frei / (frei + 1e-6)),
  };
}

/** Durchlass der Luft bis zur Sonne, bezogen auf hochstehende Sonne: tief wird sie gelb, dann rot. */
function tiefrot(hoeheDeg: number): [number, number, number] {
  const h = Math.max(hoeheDeg, 0);
  const luft = 1 / (Math.sin(h * GRAD) + 0.15 * (h + 3.885) ** -1.253) - 1;
  return [Math.exp(-0.010 * luft), Math.exp(-0.048 * luft), Math.exp(-0.120 * luft)];
}

interface Feld { x0: number; x1: number; y0: number; y1: number }
const schneiden = (a: Feld, b: Feld): boolean => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

/** Richtung in Kamerakoordinaten: rechts, oben, voraus. */
function zurKamera(azimutDeg: number, hoeheDeg: number, bild: BodenBild): THREE.Vector3 {
  const a = (azimutDeg - bild.azimutDeg) * GRAD;
  const h = hoeheDeg * GRAD;
  const p = bild.hoeheDeg * GRAD;
  const vor = Math.cos(h) * Math.cos(a);
  return new THREE.Vector3(
    Math.cos(h) * Math.sin(a),
    Math.sin(h) * Math.cos(p) - vor * Math.sin(p),
    Math.sin(h) * Math.sin(p) + vor * Math.cos(p),
  );
}

/** Das Bild, das Regie oder eigener Blick jetzt zeigen; null außerhalb der Bodenansicht. */
export function gezeigtesBild(
  s: Pick<AppState, 'time' | 'ui'>, seitenverhaeltnis: number, ohneFahrt: boolean,
): { plan: BodenPlan; bild: BodenBild } | null {
  const { ereignis } = s.ui;
  const plan = ereignis?.ansicht === 'boden' ? bodenPlan(ereignis.kennung) : null;
  if (ereignis === null || plan === null) return null;
  const { jd } = s.time;
  return {
    plan,
    bild: ereignis.blick === null
      ? bildBei(plan, jd, seitenverhaeltnis, { ohneFahrt })
      : bildMitBlick(plan, jd, ereignis.blick),
  };
}

export interface BodenBildschirm {
  /** Zeichnet das Bild statt der Szene; `mitte`: Versatz der Bildmitte in CSS-Pixeln. */
  zeichne: (s: AppState, mitte: { x: number; y: number }, ohneFahrt: boolean) => void;
  /** Ist der Shader übersetzt und ein Bild damit gezeichnet? */
  bereit: () => boolean;
  /** Läuft der Shader auf diesem Gerät nicht? */
  gescheitert: () => boolean;
  /** Räumt die Namen weg, wenn wieder die Szene gilt. */
  verbergen: () => void;
  dispose: () => void;
}

export function erzeugeBodenBild(
  renderer: THREE.WebGLRenderer, overlay: HTMLElement, name: (key: string) => string,
): BodenBildschirm {
  const uniforms = {
    uMitte: { value: new THREE.Vector2() },
    uPixel: { value: 1 },
    uNeigung: { value: new THREE.Vector2(0, 1) },
    uAzimut: { value: 0 },
    uSonneRechts: { value: new THREE.Vector3(1, 0, 0) },
    uSonneOben: { value: new THREE.Vector3(0, 1, 0) },
    uSonneHin: { value: new THREE.Vector3(0, 0, 1) },
    uSonnenradius: { value: 0.0046 },
    uMond: { value: new THREE.Vector3(3, 0, 1) },
    uMondDrehung: { value: 0 },
    uSonneDrehung: { value: 0 },
    uLicht: { value: new Float32Array(3 * LICHTQUELLEN) },
    uFrei: { value: 1 },
    uDiamant: { value: new THREE.Vector3() },
    uTag: { value: 1 },
    uNacht: { value: 0 },
    uKorona: { value: 0 },
    uStrahler: { value: 0 },
    uFilter: { value: 0 },
    uTiefrot: { value: new THREE.Vector3(1, 1, 1) },
    uSchatten: { value: new THREE.Vector2() },
    uHuegel: { value: 1 },
    uPlanet: { value: new Float32Array(4 * PLANETEN_MAX) },
    uPlanetFarbe: { value: PLANETEN.map((id) => new THREE.Color(bodyIndex[id]!.appearance.color).lerp(new THREE.Color(1, 1, 1), 0.65)) },
  };
  const material = new THREE.ShaderMaterial({
    uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, depthTest: false, depthWrite: false,
  });
  // Ein Dreieck über das ganze Bild.
  const geometrie = new THREE.BufferGeometry();
  geometrie.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const netz = new THREE.Mesh(geometrie, material);
  netz.frustumCulled = false;
  const szene = new THREE.Scene();
  szene.add(netz);
  const kamera = new THREE.Camera();

  const wurzel = document.createElement('div');
  wurzel.className = 'planetennamen';
  wurzel.hidden = true;
  overlay.after(wurzel);
  const namen = PLANETEN.map((id) => {
    const el = document.createElement('span');
    el.className = 'koerper-label planetenname';
    wurzel.append(el);
    return { el, key: bodyIndex[id]!.info.nameKey };
  });

  let uebersetzt = false;
  let gezeichnet = false;
  let gescheitert = false;
  let weg = false;
  // Ohne Stocken: Bis der Shader übersetzt ist, bleibt das Bild hinter Vorhang oder Blende dunkel.
  void renderer.compileAsync(szene, kamera).catch(() => { gescheitert = true; }).then(() => { uebersetzt = true; });

  const puffer = new THREE.Vector2();
  const sonnenpol = polVon(bodyIndex, 'sun');

  const stelleSonne = (plan: BodenPlan, jd: number, bild: BodenBild): Himmelslicht => {
    const { sonne } = beobachte(bodyIndex, plan.ort, jd);
    const hin = zurKamera(sonne.azimutDeg, sonne.hoeheDeg, bild);
    // Rechts liegt immer waagerecht; oben steht senkrecht auf beiden.
    const rechts = zurKamera(sonne.azimutDeg + 90, 0, bild);
    uniforms.uSonneHin.value.copy(hin);
    uniforms.uSonneRechts.value.copy(rechts);
    uniforms.uSonneOben.value.copy(zurKamera(sonne.azimutDeg, sonne.hoeheDeg + 90, bild));
    uniforms.uSonnenradius.value = Math.tan(sonne.radiusDeg * GRAD);

    const mond = mondBei(plan, jd);
    // Positionswinkel zählen vom Zenit, die Winkel im Bild von rechts.
    uniforms.uMond.value.set(mond.x, mond.y, mond.radius);
    uniforms.uMondDrehung.value = mond.drehung;
    uniforms.uSonneDrehung.value = winkelAnDerSonne(bodyIndex, plan.ort, jd, sonnenpol) * GRAD;
    const quellen = uniforms.uLicht.value;
    const frei = restlicht(mond, quellen);
    const licht = himmelslicht(frei, sonne.hoeheDeg);
    uniforms.uFrei.value = frei;
    // Strahlen gehen nur vom Diamanten aus: letztes Licht, auf eine Stelle vereint.
    let x = 0;
    let y = 0;
    let q = 0;
    for (let i = 0; i < quellen.length; i += 3) {
      const s = quellen[i + 2]!;
      x += s * quellen[i]!;
      y += s * quellen[i + 1]!;
      q += s;
      quellen[i + 2] = s * licht.blendung;
    }
    if (q > 0 && plan.art === 'total') uniforms.uDiamant.value.set(x / q, y / q, (q * licht.blendung) / (1 + (q / 4e-4) ** 2));
    else uniforms.uDiamant.value.set(0, 0, 0);
    uniforms.uTag.value = licht.tag;
    uniforms.uNacht.value = licht.nacht;
    uniforms.uKorona.value = licht.korona;
    uniforms.uStrahler.value = licht.strahler;
    uniforms.uTiefrot.value.set(...tiefrot(sonne.hoeheDeg));

    // Beim zweiten Kontakt liegt der Schattenrand in Zugrichtung nahe, beim dritten hinten.
    const { c2, c3 } = plan.kontakte;
    if (plan.schattenzugDeg !== null && c2 !== null && c3 !== null) {
      const stand = Math.min(1, Math.max(-1, (2 * jd - c2 - c3) / (c3 - c2)));
      uniforms.uSchatten.value.set(plan.schattenzugDeg, -0.6 * stand);
    } else uniforms.uSchatten.value.set(0, 0);
    uniforms.uHuegel.value = 1 + 1.6 * Math.min(1, Math.max(0, (plan.sonneMinDeg - 6) / 12));
    return licht;
  };

  /** Lage im Bild in CSS-Pixeln von links oben; null hinter der Kamera. */
  const imBild = (h: Himmelsrichtung, bild: BodenBild, breite: number, hoehe: number, mitte: { x: number; y: number }): { x: number; y: number } | null => {
    const v = zurKamera(h.azimutDeg, h.hoeheDeg, bild);
    if (v.z <= 0.05) return null;
    const f = hoehe / 2 / Math.tan((bild.fovDeg / 2) * GRAD);
    return { x: breite / 2 + mitte.x + (v.x / v.z) * f, y: hoehe / 2 + mitte.y - (v.y / v.z) * f };
  };

  /** Rechteck eines Namens neben dem Planeten, in CSS-Pixeln. */
  const namensfeld = (ort: { x: number; y: number }, text: string, links: boolean): Feld => {
    const breite = 7.2 * text.length;
    const x = links ? ort.x - 10 - breite : ort.x + 10;
    return { x0: x, x1: x + breite, y0: ort.y - 9, y1: ort.y + 9 };
  };

  const stellePlaneten = (
    plan: BodenPlan, s: AppState, bild: BodenBild, nacht: number, dichte: number, breite: number, hoehe: number,
    mitte: { x: number; y: number },
  ): void => {
    const werte = uniforms.uPlanet.value;
    const gezeigt: { i: number; ort: { x: number; y: number }; hell: number; m: number }[] = [];
    PLANETEN.forEach((id, i) => {
      werte[4 * i + 3] = 0;
      if (nacht <= 0.02 || bild.filter >= 1 || s.visible[id] === false) return;
      const richtung = richtungAmOrt(bodyIndex, plan.ort, s.time.jd, id);
      const m = scheinbareHelligkeit(id, bodyIndex, s.time.jd) ?? 99;
      // Mit dem Dunkel steigt die Grenzgröße; tief am Horizont schluckt der Dunst.
      const grenze = -5 + 8.5 * nacht;
      const hell = Math.min(1, Math.max(0, (grenze - m) / 3)) * Math.min(1, Math.max(0, (richtung.hoeheDeg - 1) / 5)) * (1 - bild.filter);
      const ort = hell > 0 ? imBild(richtung, bild, breite, hoehe, mitte) : null;
      if (ort === null || ort.x < -20 || ort.x > breite + 20 || ort.y < -20 || ort.y > hoehe + 20) return;
      werte.set([ort.x * dichte, (hoehe - ort.y) * dichte, dichte * Math.min(2.4, Math.max(0.9, 1.5 - 0.22 * m)), hell], 4 * i);
      gezeigt.push({ i, ort, hell, m });
    });
    // Die helleren zuerst: rechts, sonst links vom Punkt; passt keines von beiden, bleibt der Name weg.
    const belegt: Feld[] = gezeigt.map(({ ort }) => ({ x0: ort.x - 4, x1: ort.x + 4, y0: ort.y - 4, y1: ort.y + 4 }));
    const sichtbar = new Set<number>();
    for (const { i, ort, hell } of s.display.labels ? gezeigt.sort((a, b) => a.m - b.m) : []) {
      const { el, key } = namen[i]!;
      const text = name(key);
      const links = [false, true].find((l) => {
        const f = namensfeld(ort, text, l);
        return f.x0 > 4 && f.x1 < breite - 4 && f.y0 > 4 && f.y1 < hoehe - 4 && !belegt.some((b) => schneiden(f, b));
      });
      if (links === undefined) continue;
      belegt.push(namensfeld(ort, text, links));
      sichtbar.add(i);
      if (el.textContent !== text) el.textContent = text;
      el.style.transform = `translate(${ort.x.toFixed(1)}px, ${ort.y.toFixed(1)}px)${links ? ' translateX(calc(-100% - 1.2rem))' : ''}`;
      el.style.opacity = String(Math.round(hell * 65) / 100);
    }
    // `visibility` nimmt den Namen auch Vorleseprogrammen.
    namen.forEach(({ el }, i) => { el.style.visibility = sichtbar.has(i) ? '' : 'hidden'; });
  };

  return {
    zeichne(s, mitte, ohneFahrt) {
      renderer.setRenderTarget(null);
      if (!uebersetzt) { renderer.clear(); return; }
      renderer.getDrawingBufferSize(puffer);
      const dichte = renderer.getPixelRatio();
      const breite = puffer.x / dichte;
      const hoehe = puffer.y / dichte;
      const jetzt = gezeigtesBild(s, breite / hoehe, ohneFahrt);
      if (jetzt === null) return;
      const { plan, bild } = jetzt;
      const { jd } = s.time;
      bildMerken(bild, jd);
      const p = bild.hoeheDeg * GRAD;
      uniforms.uMitte.value.set(puffer.x / 2 + mitte.x * dichte, puffer.y / 2 - mitte.y * dichte);
      uniforms.uPixel.value = (2 * Math.tan((bild.fovDeg / 2) * GRAD)) / puffer.y;
      uniforms.uNeigung.value.set(Math.sin(p), Math.cos(p));
      uniforms.uAzimut.value = bild.azimutDeg;
      uniforms.uFilter.value = bild.filter;
      const licht = stelleSonne(plan, jd, bild);
      stellePlaneten(plan, s, bild, licht.nacht, dichte, breite, hoehe, mitte);
      wurzel.hidden = false;
      renderer.render(szene, kamera);
      if (!gezeichnet) {
        // three meldet einen gescheiterten Shader nur in der Konsole und hier.
        const { currentProgram } = renderer.properties.get(material) as { currentProgram?: { diagnostics?: { runnable: boolean } } };
        if (currentProgram?.diagnostics?.runnable === false && !renderer.getContext().isContextLost()) gescheitert = true;
      }
      gezeichnet = true;
    },
    bereit: () => gezeichnet && !gescheitert,
    gescheitert: () => gescheitert,
    verbergen: () => { wurzel.hidden = true; },
    dispose() {
      if (weg) return;
      weg = true;
      wurzel.remove();
      geometrie.dispose();
      material.dispose();
    },
  };
}
