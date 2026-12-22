import * as THREE from 'three';
import { bodyIndex } from '../data/index';
import { ERD_MITTEL, ERDKARTEN, WOLKEN_REFLEXION } from '../data/erdkarten';
import { TEXTUREN } from '../data/texturen';
import { albedoFaktor } from './albedo';
import { benoetigteStufe, type TexturLader } from './texturen';

/**
 * Wolken, Stadtlichter und Meeresglanz der Erde (Entwurf Gestaltung §5 Nr. 3
 * bis 5). Alles sitzt im Oberflächen-Shader und liest eine gemeinsame
 * Zusatzkarte (data/erdkarten.ts): Rot = Wolkendeckung, Grün = Stadtlicht,
 * Blau = Wasser. Sie wird erst geladen, wenn die Erde groß genug im Bild steht.
 *
 * Die Wolken sind ein Musterbild, nicht das Wetter des gezeigten Tages; sie
 * drehen sich starr mit der Erde.
 */

/** Unter diesem dargestellten Durchmesser (Gerätepixel) wird die Zusatzkarte nicht angefordert. */
export const ZUSATZ_AB_PX = 40;
/** Dauer der Überblendung nach dem Laden und beim Schalten, in Sekunden. */
const BLENDE_SEKUNDEN = 1;

/** Kosinus zwischen Flächennormale und Sonne, ab dem die Lichter ganz aus bzw. ganz an sind. */
const LICHT_AUS = 0.02;
const LICHT_VOLL = -0.15;

/** Farbe der Stadtlichter: warmes Gelborange, wie Natriumdampflampen. */
const STADT_FARBE = '#ffc67a';
/**
 * Leuchtdichte bei vollem Kanalwert, in denselben linearen Einheiten wie das
 * fertige Bild vor dem Tonemapping. Gestaltungswert, an Pixeln eingestellt.
 */
const STADT_STAERKE = 0.45;
/** So viel des Stadtlichts hält eine geschlossene Wolkendecke zurück. */
const STADT_WOLKEN = 0.85;

/** Rauheit freien Wassers; 1 ist die matte Oberfläche des Landes und der Wolken. */
const WASSER_RAUHEIT = 0.35;
/** Verstärkung des Glanzes gegenüber der Reflexion einer glatten Fläche; Gestaltungswert. */
const GLANZ_STAERKE = 1.5;
/**
 * Obergrenze für Wasser samt Glanz, linear vor dem Tonemapping. Der Glanz nähert
 * sich ihr weich, statt hart abzuschneiden, und bleibt unter 235 von 255.
 */
const GLANZ_GRENZE = 0.8;

/**
 * Belichtungsausgleich bei voller Wolkenblende. Gleiche lineare Mittel sehen
 * nach dem Tonemapping nicht gleich hell aus: Die Kurve staucht die hellen
 * Wüsten der wolkenlosen Karte stärker, als sie die über die Scheibe verteilten
 * Wolken staucht; ohne Ausgleich stünde die Erde mit Wolken rund ein Fünftel
 * heller da und spränge beim Schalten. An Pixeln eingestellt.
 */
const WOLKEN_AUSGLEICH = 0.72;

/**
 * Anteil der Erde am Fülllicht der Nachtseite. Ihre Karte wird stark
 * aufgehellt; mit dem vollen Fülllicht aller Körper lägen die Meere nachts bei
 * 20 von 255 und die Stadtlichter gingen im hellen Boden unter. Umgekehrt
 * bräuchten dunkle Monde für ihren Umriss mehr Fülllicht, als der Erde guttut.
 * An Pixeln eingestellt: Ozean ohne Wolken 11 bis 12 (Leuchtdichte der Pixelwerte).
 */
export const ERD_FUELLUNG = 0.55;

function smoothstep(a: number, b: number, x: number): number {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
}

/**
 * Anteil der Stadtlichter: 0 auf der Tagseite, 1 in der Nacht, weich über den
 * Terminator. `sonne` ist der Kosinus zwischen Flächennormale und Sonne.
 * Zwilling in ERD_GLSL.
 */
export function stadtlichtAnteil(sonne: number): number {
  return 1 - smoothstep(LICHT_VOLL, LICHT_AUS, sonne);
}

/**
 * Albedofaktor der Erde bei teilweise eingeblendeten Wolken (`anteil` 0 bis 1).
 * Die Mischung im Shader ist linear, das Kartenmittel wandert also linear von
 * der Tageskarte zum Mittel mit Wolken; der Faktor hält das Produkt auf der
 * Katalog-Albedo.
 */
export function erdFaktor(anteil: number): number {
  const ohne = TEXTUREN['earth']![0]!.mittel;
  return albedoFaktor(
    bodyIndex['earth']!.physical.albedo, ohne + (ERD_MITTEL.mitWolken - ohne) * anteil,
  );
}

/** Faktor auf Materialfarbe und Fülllicht der Erde: erdFaktor samt Belichtungsausgleich der Wolken. */
export function erdMaterialfaktor(anteil: number): number {
  return erdFaktor(anteil) * (1 + (WOLKEN_AUSGLEICH - 1) * anteil);
}

/** GLSL-Zwilling von stadtlichtAnteil; die Gleichheit prüft erdoberflaeche.test.ts. */
export const ERD_GLSL = `
float stadtlichtAnteil(float sonne) {
  return 1.0 - smoothstep(${LICHT_VOLL.toFixed(3)}, ${LICHT_AUS.toFixed(3)}, sonne);
}`;

export interface ErdUniforms {
  tErdZusatz: { value: THREE.Texture };
  /** Blende der Wolken 0 bis 1; bodies.ts leitet daraus auch den Albedofaktor ab. */
  uWolken: { value: number };
  /** Blende von Stadtlichtern und Glanz 0 bis 1, unabhängig vom Wolkenschalter. */
  uErdZusatz: { value: number };
  uStadtlicht: { value: THREE.Color };
}

const GLSL_PARS = `
uniform sampler2D tErdZusatz;
uniform float uWolken;
uniform float uErdZusatz;
uniform vec3 uStadtlicht;
${ERD_GLSL}`;

// Die Zusatzkarte liegt deckungsgleich zur Tageskarte und nutzt deren
// Koordinaten. Die Wolken ersetzen die Oberflächenfarbe vor der Beleuchtung:
// Licht, Schatten und Finsternisse gelten für sie ohne weiteres Zutun.
const GLSL_WOLKEN = `
vec3 erdZusatz = vec3(0.0);
#ifdef USE_MAP
  erdZusatz = texture2D(tErdZusatz, vMapUv).rgb;
#endif
float erdDeckung = erdZusatz.r * uWolken;
diffuseColor.rgb = mix(diffuseColor.rgb, diffuse * ${WOLKEN_REFLEXION.toFixed(3)}, erdDeckung);`;

const GLSL_RAUHEIT = `
float erdWasser = erdZusatz.b * (1.0 - erdDeckung) * uErdZusatz;
roughnessFactor = mix(roughnessFactor, ${WASSER_RAUHEIT.toFixed(3)}, erdWasser);`;

// Das Fülllicht der Nachtseite bekommt dieselbe Mischung wie die Tagseite.
const GLSL_FUELLLICHT = `
totalEmissiveRadiance = mix(totalEmissiveRadiance, emissive * ${WOLKEN_REFLEXION.toFixed(3)}, erdDeckung);`;

// Vor dem Schattenbaustein: Er dunkelt den schon begrenzten Glanz ab.
const GLSL_GLANZ = `
vec3 erdRaum = max(vec3(${GLANZ_GRENZE.toFixed(3)}) - reflectedLight.directDiffuse, vec3(1e-3));
reflectedLight.directSpecular = mix(reflectedLight.directSpecular,
  erdRaum * (1.0 - exp(-${GLANZ_STAERKE.toFixed(1)} * reflectedLight.directSpecular / erdRaum)), erdWasser);`;

const GLSL_STADTLICHT = `
float erdSonne = dot(transformDirectionByInverseViewMatrix(normal, viewMatrix), uSonnenRichtung);
outgoingLight += uStadtlicht * (erdZusatz.g * uErdZusatz * stadtlichtAnteil(erdSonne)
  * (1.0 - ${STADT_WOLKEN.toFixed(3)} * erdDeckung));`;

/**
 * Näht Wolken, Glanz und Stadtlichter in Threes Standard-Shader ein. Setzt den
 * Schattenbaustein (`uSonnenRichtung`) voraus; bodies.ts ruft vor dem Einbau
 * des Finsternisgebiets auf, damit dessen Randlinie über den Lichtern liegt.
 */
export function baueErdoberflaecheEin(
  shader: { uniforms: Record<string, THREE.IUniform>; fragmentShader: string }, uniforms: ErdUniforms,
): void {
  Object.assign(shader.uniforms, uniforms);
  const nach = (baustein: string, glsl: string): void => {
    shader.fragmentShader = shader.fragmentShader
      .replace(`#include <${baustein}>`, `#include <${baustein}>\n${glsl}`);
  };
  nach('common', GLSL_PARS);
  nach('map_fragment', GLSL_WOLKEN);
  nach('roughnessmap_fragment', GLSL_RAUHEIT);
  nach('emissivemap_fragment', GLSL_FUELLLICHT);
  nach('lights_fragment_end', GLSL_GLANZ);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <opaque_fragment>', `${GLSL_STADTLICHT}\n#include <opaque_fragment>`);
}

/** Was die Erdoberfläche je Bild wissen muss. */
export interface ErdBild {
  /** Dargestellter Durchmesser der Erde in Gerätepixeln, 0 wenn sie nicht gezeichnet wird. */
  durchmesserPx: number;
  /** Obergrenze der Texturbreite (obergrenzeFuer). */
  obergrenze: number;
  /** Alle Startladungen beendet; vorher nähme die Karte dem ersten Bild Bandbreite. */
  startFertig: boolean;
  /** Schalter `display.wolken`. */
  wolken: boolean;
  /** Sekunden seit dem letzten Bild. */
  dt: number;
}

export interface Erdoberflaeche {
  readonly uniforms: ErdUniforms;
  update(bild: ErdBild): void;
  /** Geladene Breite der Zusatzkarte, 0 = noch keine (window.erdkartenStand im DEV-Build). */
  stand(): number;
  dispose(): void;
}

function wenigerBewegung(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Lädt die Zusatzkarte nach Bedarf und führt die Überblendungen: zuerst immer
 * die kleinste Stufe, damit die Wolken bald stehen, danach die nötige. Wie bei den
 * Körpertexturen gibt es kein Herunterstufen, und eine gescheiterte Stufe wird
 * nicht erneut versucht; die sitzende bleibt dann stehen.
 */
export function erzeugeErdoberflaeche(lader: TexturLader): Erdoberflaeche {
  const leer = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1, THREE.RGBAFormat);
  leer.needsUpdate = true;
  const uniforms: ErdUniforms = {
    tErdZusatz: { value: leer },
    uWolken: { value: 0 },
    uErdZusatz: { value: 0 },
    uStadtlicht: { value: new THREE.Color(STADT_FARBE).multiplyScalar(STADT_STAERKE) },
  };
  const breiten = ERDKARTEN.map((k) => k.breite);
  let geladen = 0;
  let angefordert = 0;
  let laeuft = false;
  let beendet = false;

  const fordereAn = (breite: number): void => {
    angefordert = breite;
    laeuft = true;
    lader.lade(ERDKARTEN.find((k) => k.breite === breite)!.pfad, true).then(
      (textur) => {
        if (beendet) { textur.dispose(); return; }
        uniforms.tErdZusatz.value.dispose();
        uniforms.tErdZusatz.value = textur;
        geladen = breite;
      },
      () => { /* bisherige Stufe bleibt; kein zweiter Versuch, keine Meldung */ },
    ).finally(() => { laeuft = false; });
  };

  return {
    uniforms,
    update({ durchmesserPx, obergrenze, startFertig, wolken, dt }) {
      if (!beendet && !laeuft && startFertig && durchmesserPx >= ZUSATZ_AB_PX) {
        const breite = angefordert === 0
          ? breiten[0]! : benoetigteStufe(durchmesserPx, breiten, obergrenze);
        if (breite > angefordert) fordereAn(breite);
      }
      const blende = (u: { value: number }, ziel: number): void => {
        if (u.value === ziel) return;
        const schritt = wenigerBewegung() ? 1 : dt / BLENDE_SEKUNDEN;
        u.value += Math.min(Math.max(ziel - u.value, -schritt), schritt);
      };
      blende(uniforms.uErdZusatz, geladen > 0 ? 1 : 0);
      blende(uniforms.uWolken, geladen > 0 && wolken ? 1 : 0);
    },
    stand: () => geladen,
    dispose() {
      beendet = true;
      uniforms.tErdZusatz.value.dispose();
    },
  };
}
