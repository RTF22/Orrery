import * as THREE from 'three';
import type { ScaleSettings } from '../sim/scale';
import { scaledPositionAt } from '../sim/scale';
import { bodies, bodyIndex } from '../data/index';
import type { SchattenUniforms } from './bodies';
import { apparentRadiusPixels } from './labels';
import { bodyLighting } from './lighting';
import type { LightingSettings } from './lighting';
import { SCHATTEN_GLSL_KOERPER_ANWENDUNG, SCHATTEN_GLSL_KOERPER_PARS, sonnenGeometrie } from './shadows';

/**
 * Atmosphärenschimmer (Entwurf Gestaltung §5 Nr. 2): eine etwas größere Kugel
 * um den Körper, additiv gezeichnet. Der Shader rechnet je Bildpunkt, wie dicht
 * der Sehstrahl am Körper vorbeiläuft: Außerhalb der Scheibe klingt der
 * Schimmer bis zur Hüllenkante ab, auf der Scheibe läuft er als Saum vom Rand
 * zur Mitte hin aus. Beide Teile treffen sich am Rand mit demselben Wert.
 *
 * Gezeichnet wird nur die Vorderseite der Hülle. Sie deckt Scheibe und Umgebung
 * in einem Zug ab; mit der Rückseite bräuchte der Saum einen zweiten Durchgang.
 * Dass sie fehlt, sobald die Kamera in der Hülle steht, fällt nicht auf: Bis
 * dahin ist der Schimmer ausgeblendet (kameraBlende).
 */

/** Unter diesem Scheibenradius (CSS-Pixel) entfällt die Hülle; der Schimmer wäre schmaler als ein Bildpunkt. */
export const HUELLE_AB_PX = 6;
/** Ab diesem Scheibenradius steht der Schimmer in voller Stärke. */
const HUELLE_VOLL_PX = 14;

/**
 * Helligkeit am Planetenrand bei Stärke 1, als Bruchteil einer weißen, voll
 * besonnten Fläche. An Pixeln eingestellt.
 */
const SCHIMMER_HELLIGKEIT = 0.2;

/**
 * Die grobe Körperkugel hat 64 Ecken am Umfang (bodies.ts); zwischen ihnen liegt
 * ihr Rand bis auf diesen Anteil des Radius innen. Der Saum beginnt erst dort,
 * sonst stünde ein dunkler Streifen zwischen Kante und Schimmer. Ab 150 px Radius
 * hat die Kugel 256 Ecken und füllt den Kreis fast ganz; der Wert gilt für beide.
 */
const RAND_INNEN = Math.cos(Math.PI / 64);

/**
 * Schwächerer Schimmer ist im Bild nicht zu sehen. Der Shader gibt dann Schwarz
 * aus und spart die Schattenrechnung, die dort nichts mehr ändert.
 */
const SCHIMMER_UNSICHTBAR = 0.002;

/**
 * GLSL-Zwillinge von schimmer(), saum() und gegenlicht(). Die Gleichheit prüft
 * atmosphaeren.test.ts durch mechanische Übersetzung.
 */
export const SCHIMMER_GLSL = `
float schimmer(float rand, float sonne) {
  float dichte = pow(clamp(rand, 0.0, 1.0), 2.0);
  return dichte * smoothstep(-0.25, 0.3, sonne);
}
float saum(float steilheit) {
  return pow(1.0 - clamp(steilheit, 0.0, 1.0), 4.0);
}
float gegenlicht(float richtung) {
  return 1.0 + 2.0 * pow(max(richtung, 0.0), 4.0);
}
`;

function smoothstep(a: number, b: number, x: number): number {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
}

/**
 * Schimmer 0 bis 1. `rand` läuft von 0 (Außenkante der Hülle) bis 1
 * (Planetenrand), `sonne` ist der Kosinus zwischen Flächennormale und Sonne.
 * Er reicht etwas über den Terminator hinaus: Die hohe Luft liegt dort noch in
 * der Sonne, wenn der Boden schon dunkel ist. Zwilling in SCHIMMER_GLSL.
 */
export function schimmer(rand: number, sonne: number): number {
  const dichte = Math.pow(Math.min(Math.max(rand, 0), 1), 2);
  return dichte * smoothstep(-0.25, 0.3, sonne);
}

/**
 * Abfall des Saums auf der Scheibe. `steilheit` ist der Kosinus zwischen
 * Sehstrahl und Flächennormale: 0 am Rand, 1 in der Mitte. Zwilling in SCHIMMER_GLSL.
 */
export function saum(steilheit: number): number {
  return Math.pow(1 - Math.min(Math.max(steilheit, 0), 1), 4);
}

/**
 * Verstärkung im Gegenlicht: Luft und Dunst streuen vor allem nach vorn, der
 * Rand vor der Sonne leuchtet deshalb heller. `richtung` ist der Kosinus
 * zwischen Blickrichtung und Sonnenrichtung; mit der Sonne im Rücken bleibt der
 * Faktor 1. Der Höchstwert 3 ist ein Gestaltungswert. Zwilling in SCHIMMER_GLSL.
 */
export function gegenlicht(richtung: number): number {
  return 1 + 2 * Math.pow(Math.max(richtung, 0), 4);
}

/**
 * 0 an und in der Hülle, 1 ab der doppelten Hüllenhöhe über dem Boden.
 * `abstand` in Körperradien ab der Körpermitte.
 */
export function kameraBlende(abstand: number, hoehe: number): number {
  return smoothstep(1 + hoehe, 1 + 2 * hoehe, abstand);
}

const VERTEX_SHADER = `
  #include <common>
  #include <logdepthbuf_pars_vertex>
  uniform float uHoehe;
  varying vec3 vPunkt;
  void main() {
    // Ort auf der Hülle in Körperradien ab der Körpermitte, Achsen der Welt
    // (die Hülle selbst wird nie gedreht).
    vPunkt = position * (1.0 + uHoehe);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    #include <logdepthbuf_vertex>
  }
`;

// Alles rechnet in Körperradien ab der Körpermitte: Aus der Ferne bliebe von
// Differenzen kamerarelativer Koordinaten in einfacher Genauigkeit zu wenig übrig.
//
// Der Schattenbaustein der Körper (shadows.ts) wird unverändert eingebunden.
// Er liest seinen Ort aus vSchattenPos; hier ist das der Punkt, an dem der
// Sehstrahl die Luft trifft, nicht die Hüllenkugel davor. Die Größen, die er
// aus dem Standardmaterial kennt, stehen als lokale Variablen bereit; gebraucht
// wird nur schattenFaktor.
const FRAGMENT_SHADER = `
  #include <common>
  ${SCHATTEN_GLSL_KOERPER_PARS}
  #define vSchattenPos schattenPunkt
  uniform float uHoehe;
  uniform vec3 uLicht;
  uniform vec3 uSonne;
  uniform vec3 uKamera;
  uniform vec4 uKoerper;
  varying vec3 vPunkt;
  #include <logdepthbuf_pars_fragment>
  ${SCHIMMER_GLSL}
  void main() {
    #include <logdepthbuf_fragment>
    vec3 blick = normalize(vPunkt - uKamera);
    // Punkt des Sehstrahls, der der Körpermitte am nächsten liegt.
    vec3 lot = vPunkt - blick * dot(vPunkt, blick);
    float b = length(lot);
    float steilheit = sqrt(max(${(RAND_INNEN ** 2).toFixed(6)} - b * b, 0.0));
    // Auf der Scheibe der sichtbare Oberflächenpunkt, daneben das Lot selbst.
    vec3 ort = lot - blick * steilheit;
    float rand = b < 1.0 ? 1.0 : 1.0 - (b - 1.0) / uHoehe;
    float wert = schimmer(rand, dot(normalize(ort), uSonne)) * saum(steilheit)
      * gegenlicht(dot(blick, uSonne));
    // Die logarithmische Tiefe ist oben schon geschrieben und bleibt gültig.
    if (wert < ${SCHIMMER_UNSICHTBAR.toFixed(4)}) {
      gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
      return;
    }

    vec3 schattenPunkt = uKoerper.xyz + ort * uKoerper.w;
    vec3 normal = normalize(ort);
    ReflectedLight reflectedLight = ReflectedLight(vec3(0.0), vec3(0.0), vec3(0.0), vec3(0.0));
    vec3 totalEmissiveRadiance = vec3(0.0);
    ${SCHATTEN_GLSL_KOERPER_ANWENDUNG}
    gl_FragColor = vec4(uLicht * wert * schattenFaktor, 1.0);
  }
`;

export interface Atmosphaeren {
  /**
   * Nach koerper.update aufrufen: Lage, Radius und Sichtbarkeit kommen aus den
   * Körpernetzen dieses Bildes, `licht` ist die belichtete Beleuchtung wie dort.
   */
  update(
    jd: number, s: ScaleSettings, koerper: ReadonlyMap<string, THREE.Mesh>, licht: LightingSettings,
    fovGrad: number, hoehePx: number,
  ): void;
  huellen: Map<string, THREE.Mesh>;
}

/**
 * @param schatten Schatten-Uniforms des Körpers (BodyViews.schattenUniforms).
 *   Die Hülle teilt die Objekte; Finsternisse, Ringschatten und der Schalter
 *   `display.shadows` gelten damit ohne eigenes Zutun.
 */
export function createAtmosphaeren(
  scene: THREE.Scene, schatten: (id: string) => Partial<SchattenUniforms> | undefined,
): Atmosphaeren {
  const huellen = new Map<string, THREE.Mesh>();
  const eintraege: {
    id: string; hoehe: number; farbe: THREE.Color; mesh: THREE.Mesh;
    uLicht: THREE.Color; uSonne: THREE.Vector3; uKamera: THREE.Vector3; uKoerper: THREE.Vector4;
  }[] = [];
  const kugel = new THREE.SphereGeometry(1, 96, 48);

  for (const body of bodies) {
    const a = body.appearance.atmosphaere;
    if (a === undefined) continue;
    const uLicht = new THREE.Color(0, 0, 0);
    const uSonne = new THREE.Vector3(1, 0, 0);
    const uKamera = new THREE.Vector3();
    const uKoerper = new THREE.Vector4();
    const mesh = new THREE.Mesh(kugel, new THREE.ShaderMaterial({
      uniforms: {
        ...schatten(body.id),
        uHoehe: { value: a.hoehe }, uLicht: { value: uLicht }, uSonne: { value: uSonne },
        uKamera: { value: uKamera }, uKoerper: { value: uKoerper },
      },
      vertexShader: VERTEX_SHADER, fragmentShader: FRAGMENT_SHADER,
      transparent: true, depthTest: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    mesh.name = `atmosphaere-${body.id}`;
    // Nach Sternen, Gürteln und Bahnlinien: Sie liegen für die Sortierung im
    // Ursprung, also vor allem anderen, und stanzten sonst Löcher in den Schimmer.
    mesh.renderOrder = 1;
    mesh.visible = false;
    scene.add(mesh);
    huellen.set(body.id, mesh);
    eintraege.push({
      id: body.id, hoehe: a.hoehe, mesh, uLicht, uSonne, uKamera, uKoerper,
      farbe: new THREE.Color(a.farbe).multiplyScalar(a.staerke * SCHIMMER_HELLIGKEIT),
    });
  }

  return {
    huellen,
    update(jd, s, koerper, licht, fovGrad, hoehePx) {
      for (const e of eintraege) {
        const netz = koerper.get(e.id);
        e.mesh.visible = false;
        if (netz === undefined || !netz.visible) continue;
        const radius = netz.scale.x;
        const abstand = netz.position.length();
        const radiusPx = apparentRadiusPixels(radius, abstand, fovGrad, hoehePx);
        const blende = smoothstep(HUELLE_AB_PX, HUELLE_VOLL_PX, radiusPx)
          * kameraBlende(abstand / radius, e.hoehe);
        if (!(radiusPx >= HUELLE_AB_PX) || blende <= 0) continue;

        e.mesh.visible = true;
        e.mesh.position.copy(netz.position);
        e.mesh.scale.setScalar(radius * (1 + e.hoehe));
        // Die Kamera steht im Ursprung (renderer.ts).
        e.uKamera.copy(netz.position).divideScalar(-radius);
        e.uKoerper.set(netz.position.x, netz.position.y, netz.position.z, radius);
        // Echte Geometrie wie beim Schatten, nicht die dargestellte Sonne.
        const sonne = sonnenGeometrie(e.id, bodyIndex, jd).richtung;
        e.uSonne.set(sonne.x, sonne.y, sonne.z);
        const weltKm = scaledPositionAt(e.id, bodyIndex, jd, s);
        const { dayLevel } = bodyLighting(Math.hypot(weltKm.x, weltKm.y, weltKm.z), licht);
        // 1/π wie bei der Lambert-Fläche der Körper (lighting.ts).
        e.uLicht.copy(e.farbe).multiplyScalar((dayLevel / Math.PI) * blende);
      }
    },
  };
}
