import { LICHTQUELLEN, RAND_HOEHE, RANDPROFIL_GLSL } from './mondrand';

/**
 * Bildfüllender Shader der Sonnenfinsternis vom Boden. Er rechnet je Pixel
 * zweierlei: die Lage am Himmel des Orts (Höhe, Azimut) für Himmel und Hügel,
 * und die Lage relativ zur Sonnenmitte in der Tangentialebene, in Sonnenradien.
 * Letztere entsteht aus den Achsen der Himmelsebene in Kamerakoordinaten, also
 * aus kleinen Zahlen; ein Kosinus nahe 1 hätte bei float zu wenige Stellen.
 *
 * Helligkeiten sind linear und schon auf das Auge angepasst: Himmel und Korona
 * liegen in Wirklichkeit um Größenordnungen auseinander. Tonwertkurve, sRGB und
 * Rauschen gegen Farbstreifen stehen am Ende, der Renderer fügt nichts hinzu.
 */

export const PLANETEN_MAX = 5;

export const VERTEX = `
void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

export const FRAGMENT = `
uniform vec2 uMitte;        // Bildmitte in Gerätepixeln von links unten
uniform float uPixel;       // Tangens je Gerätepixel
uniform vec2 uNeigung;      // Sinus und Kosinus der Blickhöhe
uniform float uAzimut;      // Azimut der Bildmitte, Grad
uniform vec3 uSonneRechts, uSonneOben, uSonneHin;
uniform float uSonnenradius; // Tangens
uniform vec3 uMond;         // Mitte und glatter Radius
uniform float uMondDrehung, uSonneDrehung;
uniform vec3 uLicht[${LICHTQUELLEN}]; // Ort und Stärke der Lichtquellen am Sonnenrand
uniform float uFrei;        // unbedeckter Anteil der Sonne
uniform float uTag;         // Tageslicht
uniform float uNacht;       // Himmel der Totalität
uniform float uKorona;      // Sichtbarkeit von Korona und Saum
uniform float uFilter;
uniform vec3 uTiefrot;      // Durchlass der Luft zur Sonne
uniform vec2 uSchatten;     // Azimut der helleren Seite in Grad, Stärke
uniform float uHuegel;
uniform vec4 uPlanet[${PLANETEN_MAX}]; // Gerätepixel, Radius in Gerätepixeln, Helligkeit
uniform vec3 uPlanetFarbe[${PLANETEN_MAX}];

const float GRAD = 57.29577951;
${RANDPROFIL_GLSL}
float streu(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.x + p.y) * p.z);
}
float rauschen(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(
    mix(mix(streu(i), streu(i + vec3(1, 0, 0)), f.x), mix(streu(i + vec3(0, 1, 0)), streu(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(streu(i + vec3(0, 0, 1)), streu(i + vec3(1, 0, 1)), f.x), mix(streu(i + vec3(0, 1, 1)), streu(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}
/** Rauschen um den ganzen Horizont: n Zellen auf 360 Grad, ohne Naht. */
float kamm(float azimut, float n, float reihe) {
  float x = azimut / 360.0 * n;
  float i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(streu(vec3(mod(i, n), reihe, 7.0)), streu(vec3(mod(i + 1.0, n), reihe, 7.0)), f);
}

vec3 himmel(float hoehe, float azimut) {
  float e = max(hoehe, 0.0);
  float tief = exp(-e / 5.0);
  vec3 tag = mix(vec3(0.075, 0.21, 0.60), vec3(0.42, 0.68, 1.10), exp(-e / 22.0));
  tag = mix(tag, vec3(1.05, 1.15, 1.22), 0.7 * tief);
  tag *= mix(vec3(1.0), uTiefrot, 0.25 + 0.6 * tief);
  // Das Restlicht der schmalen Sichel wirkt stahlblau.
  float grau = dot(tag, vec3(0.25, 0.6, 0.15));
  tag = mix(tag, grau * vec3(0.72, 0.92, 1.25), 0.55 * (1.0 - uTag));

  float seite = 1.0 + uSchatten.y * cos((azimut - uSchatten.x) / GRAD);
  vec3 nacht = mix(vec3(0.0035, 0.010, 0.040), vec3(0.008, 0.024, 0.078), exp(-e / 28.0));
  nacht += seite * (exp(-e / 2.8) * vec3(1.15, 0.36, 0.035)
    + exp(-e / 7.0) * vec3(0.30, 0.095, 0.045) + exp(-e / 15.0) * vec3(0.012, 0.012, 0.022));
  return tag * uTag + nacht * uNacht;
}

/** Korona bei q; pixel ist die Größe eines Pixels in Sonnenradien. */
vec3 korona(vec2 q, float pixel) {
  float r = length(q);
  if (r < 0.95 || r > 14.0) return vec3(0.0);
  float l = log(max(r, 1.0));
  // Winkel vom Sonnenäquator; nach außen biegen sich die Strahlen zu ihm hin.
  float w = atan(q.y, q.x) - uSonneDrehung;
  w += 0.55 * l / (1.0 + l) * sin(2.0 * w);
  vec2 d = vec2(cos(w), sin(w));
  float pol = smoothstep(0.45, 0.98, abs(d.y));

  float a1 = rauschen(vec3(d * 2.1, 3.0 + 0.25 * l));
  float a2 = rauschen(vec3(d * 5.5, 11.0 + 0.4 * l));
  float a3 = rauschen(vec3(d * 15.0, 23.0 + 0.7 * l));
  float a4 = rauschen(vec3(d * 37.0, 31.0 + 0.9 * l));
  float a5 = rauschen(vec3(d * 88.0, 47.0 + 1.2 * l));
  float fein = 1.0 - smoothstep(0.02, 0.12, pixel);

  // Reichweite: lange Helmstrahlen am Äquator, kurze feine Büschel an den Polen.
  float weit = mix(0.62 + 1.15 * smoothstep(0.30, 0.75, 0.62 * a1 + 0.38 * a2), 0.50 + 0.25 * a2, pol);
  float hell = pow(max(r, 1.0), -2.35 / weit - 0.35);
  float strahl = 1.0 + smoothstep(0.0, 0.35, l) * (0.85 * (a3 - 0.5) + fein * (0.85 * (a4 - 0.5) + 0.55 * (a5 - 0.5)));
  strahl += pol * fein * 0.9 * (a4 - 0.45);
  float innen = 1.25 * exp(-(max(r, 1.0) - 1.0) * 6.5);
  float hof = 0.030 * exp(-r / 4.0) * smoothstep(14.0, 7.0, r);
  // Nach außen verlieren sich die Strahlen weich, am Äquator später.
  float aus = exp(-pow(r / (3.2 + 2.6 * weit), 2.0));
  return vec3(0.93, 0.965, 1.0) * (0.95 * hell * aus * max(strahl, 0.12) + innen * (0.75 + 0.5 * a3) + hof);
}

/** Chromosphäre und Protuberanzen am Sonnenrand. */
float saum(vec2 q) {
  float r = length(q);
  float h = r - 1.0;
  if (h < -0.05 || h > 0.14) return 0.0;
  float w = atan(q.y, q.x) - uSonneDrehung;
  vec2 d = vec2(cos(w), sin(w));
  float s = smoothstep(0.024 + 0.010 * rauschen(vec3(d * 60.0, 5.0)), 0.010, h);
  float bogen = 0.0;
  for (int i = 0; i < 6; i++) {
    float k = float(i);
    float ort = -2.9 + 1.07 * k + 0.5 * sin(k * 5.1);
    float breite = 0.035 + 0.035 * fract(k * 0.618);
    float hoch = 0.050 + 0.055 * fract(k * 0.377 + 0.2);
    float x = (mod(w - ort + 3.14159265, 6.2831853) - 3.14159265) / breite;
    float flamme = rauschen(vec3(x * 2.6 + k * 9.0, h * 85.0, k));
    bogen = max(bogen, smoothstep(0.0, 0.35, (1.0 - x * x) - h / hoch) * smoothstep(0.28, 0.62, flamme + 0.25 * (1.0 - h / hoch)));
  }
  return max(s, bogen);
}

vec3 landschaft(vec3 farbe, float hoehe, float azimut, float pixelGrad) {
  if (hoehe > 7.0 * uHuegel) return farbe;
  // In der Totalität stehen die Hügel fast schwarz vor dem Dämmerring.
  vec3 dunst = himmel(0.6, azimut) * mix(1.0, 0.16, uNacht);
  vec3 licht = uTag * mix(vec3(1.0), uTiefrot, 0.5) + uNacht * vec3(0.045, 0.050, 0.075);
  for (int i = 0; i < 6; i++) {
    float k = float(i);
    // Von den fernen Bergen bis zum Wiesenhang vor den Füßen.
    float fuss = i == 0 ? 0.35 : i == 1 ? 0.15 : i == 2 ? -0.9 : i == 3 ? -3.6 : i == 4 ? -9.0 : -19.0;
    float hub = i == 0 ? 1.9 * uHuegel : i == 1 ? 1.1 * uHuegel : 1.0 + 0.9 * k;
    float n = i == 0 ? 26.0 : i == 1 ? 34.0 : 30.0 - 3.0 * k;
    float berg = 0.62 * kamm(azimut, n, k) + 0.24 * kamm(azimut, n * 3.0, k + 10.0)
      + 0.10 * kamm(azimut, n * 9.0, k + 20.0) + 0.04 * kamm(azimut, n * 31.0, k + 30.0);
    float kante = fuss + hub * berg;
    float deckt = smoothstep(-0.7 * pixelGrad, 0.7 * pixelGrad, kante - hoehe);
    if (deckt <= 0.0) continue;
    float nah = k / 5.0;
    vec3 boden = mix(vec3(0.055, 0.085, 0.10), vec3(0.040, 0.066, 0.022), nah) * licht;
    boden *= 0.75 + 0.5 * rauschen(vec3(azimut * 1.3, hoehe * (9.0 - k), k + 40.0));
    // Dunst zwischen den Ketten, am Fuß dichter.
    float schleier = mix(0.52, 0.02, sqrt(nah)) + 0.20 * (1.0 - nah) * smoothstep(0.0, 1.0 + 2.0 * k, kante - hoehe);
    farbe = mix(farbe, mix(boden, dunst, schleier), deckt);
  }
  return farbe;
}

void main() {
  vec2 b = (gl_FragCoord.xy - uMitte) * uPixel;
  vec3 blick = vec3(b, 1.0);
  float hin = b.x * b.x;
  float auf = b.y * uNeigung.y + uNeigung.x;
  float vor = uNeigung.y - b.y * uNeigung.x;
  float hoehe = atan(auf, sqrt(hin + vor * vor)) * GRAD;
  float azimut = uAzimut + atan(b.x, vor) * GRAD;
  float tiefe = dot(blick, uSonneHin);
  vec2 q = tiefe > 0.05
    ? vec2(dot(blick, uSonneRechts), dot(blick, uSonneOben)) / (tiefe * uSonnenradius) : vec2(1e4);
  float pixel = uPixel / uSonnenradius;
  float r = length(q);
  float gradAb = r * uSonnenradius * GRAD;

  // Unbedeckte Sonnenscheibe: Anteil des Pixels zwischen Mond- und Sonnenrand,
  // auch dort richtig, wo der Spalt schmaler als ein Pixel ist.
  vec2 vomMond = q - uMond.xy;
  float mondRand = uMond.z;
  float rm = length(vomMond);
  if (abs(rm - mondRand) < 0.02) mondRand *= 1.0 + ${RAND_HOEHE} * randprofil(atan(vomMond.y, vomMond.x) - uMondDrehung);
  float innen = (1.0 - r) / pixel;
  float aussen = (rm - mondRand) / pixel;
  float frei = clamp(min(innen, 0.5) + min(aussen, 0.5), 0.0, 1.0);
  float mond = clamp(0.5 - aussen, 0.0, 1.0);

  vec3 luft = himmel(hoehe, azimut);
  vec3 farbe = luft;
  for (int i = 0; i < ${PLANETEN_MAX}; i++) {
    vec4 p = uPlanet[i];
    float d = length(gl_FragCoord.xy - p.xy) / max(p.z, 0.5);
    if (p.w > 0.0 && d < 9.0) farbe += p.w * uPlanetFarbe[i] * (2.2 * exp(-d * d) + 0.10 / (1.0 + d * d * d));
  }
  if (uKorona > 0.0005 && r < 14.0) {
    vec3 k = korona(q, pixel) * 1.25;
    k = mix(k, vec3(2.6, 0.22, 0.48), saum(q));
    farbe += uKorona * uTiefrot * k * (1.0 - mond);
  }
  // Vor hellem Himmel ist der Mond nicht zu sehen; dunkel ist er erst vor der Korona.
  vec3 scheibe = luft * mix(1.0, 0.16, uKorona)
    + uKorona * vec3(0.0022, 0.0028, 0.0042) * (0.7 + 0.6 * rauschen(vec3(vomMond * 3.0, 2.0)));
  farbe = mix(farbe, scheibe, mond);
  farbe += frei * 60.0 * uTiefrot;

  farbe = landschaft(farbe, hoehe, azimut, uPixel * GRAD);

  // Überstrahlung: ein scharfer Kern, ein weicher Hof, dazu Streulicht der Luft.
  float summe = 0.0;
  float weit = 0.0;
  float kern = 0.045 + 0.09 * smoothstep(0.004, 0.08, uFrei);
  for (int i = 0; i < ${LICHTQUELLEN}; i++) {
    float s = uLicht[i].z;
    if (s <= 0.0) continue;
    float g = length(q - uLicht[i].xy) * uSonnenradius * GRAD;
    float x = g / kern;
    summe += s * pow(1.0 + x * x, -1.45);
    weit += s * exp(-g / 0.8);
  }
  float schein = 0.35 * uTag * exp(-gradAb / 7.0);
  farbe += (34.0 * summe * vec3(1.0, 0.985, 0.95) + 0.17 * weit * vec3(0.72, 0.88, 1.15) + schein) * uTiefrot * smoothstep(-6.0, 0.5, hoehe);

  if (uFilter > 0.0) {
    // Wie durch eine Finsternisbrille: nur die Scheibe, zum Rand hin dunkler.
    float mu = sqrt(max(0.0, 1.0 - r * r));
    float rand = 1.0 - 0.62 * (1.0 - mu);
    vec3 glas = frei * rand * vec3(2.3, 0.86, 0.13) * uTiefrot.g / max(uTiefrot.r, 0.01);
    glas += vec3(0.0045, 0.0030, 0.0022) + vec3(0.055, 0.017, 0.002) * exp(-abs(r - 0.95) * 2.6) * smoothstep(0.0, 0.05, uFrei);
    // Beim Wechsel hellt erst spät der Himmel auf, sonst wirkte er trüb.
    farbe = mix(farbe, glas, 1.0 - pow(1.0 - uFilter, 2.5));
  }

  farbe = 1.0 - exp(-farbe);
  farbe = mix(farbe * 12.92, 1.055 * pow(max(farbe, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, farbe));
  float korn = streu(vec3(gl_FragCoord.xy, 1.0)) - streu(vec3(gl_FragCoord.yx, 9.0));
  gl_FragColor = vec4(farbe + 0.75 * korn / 255.0, 1.0);
}
`;
