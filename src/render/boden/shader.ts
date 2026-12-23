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
uniform vec3 uDiamant;      // Ort und Stärke des letzten Lichtpunkts
uniform float uFrei;        // unbedeckter Anteil der Sonne
uniform float uTag;         // Tageslicht
uniform float uNacht;       // Himmel der Totalität
uniform float uStrahler;    // davon äußere Korona mit den Strahlern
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
  vec3 nacht = mix(vec3(0.0010, 0.0050, 0.0190), vec3(0.0018, 0.0120, 0.0400), exp(-e / 26.0));
  nacht += seite * (exp(-e / 2.8) * vec3(1.15, 0.36, 0.035)
    + exp(-e / 5.2) * vec3(0.28, 0.090, 0.040) + exp(-e / 13.0) * vec3(0.004, 0.010, 0.022));
  return tag * uTag + nacht * uNacht;
}

/**
 * Korona bei q; pixel ist die Größe eines Pixels in Sonnenradien. Weiches
 * inneres Leuchten, wenige Helmstrahler, die zur Spitze zulaufen, kurze Büschel
 * an den Polen; Fasern liegen nur als leichte Zeichnung darin.
 */
vec3 korona(vec2 q, float pixel) {
  float r = length(q);
  if (r < 0.95 || r > 12.0) return vec3(0.0);
  float h = max(r - 1.0, 0.0);
  float w = atan(q.y, q.x) - uSonneDrehung; // 0 und Pi: Sonnenäquator
  float s = sin(w);
  float pol = smoothstep(0.62, 0.97, abs(s));

  // Fasern: Winkel folgt den Feldlinien, nach außen zum Äquator und leicht gewellt.
  float wf = w + 0.42 * h / (1.0 + 0.8 * h) * sin(2.0 * w)
    + 0.035 * (rauschen(vec3(q * 0.7, 3.0)) - 0.5) * h;
  vec2 f = vec2(cos(wf), sin(wf));
  float fein = 1.0 - smoothstep(0.02, 0.10, pixel);
  float faser = 0.6 * (rauschen(vec3(f * 11.0, 0.9 * h)) - 0.5)
    + fein * (0.5 * (rauschen(vec3(f * 27.0, 5.0 + 1.1 * h)) - 0.5) + 0.32 * (rauschen(vec3(f * 62.0, 9.0 + 1.4 * h)) - 0.5));

  float innen = 1.9 * exp(-4.6 * h) + mix(0.08, 0.46, uStrahler) * exp(-1.7 * h);
  innen *= mix(1.0, 0.62, pol) * (0.80 + 0.40 * rauschen(vec3(cos(w) * 1.7, s * 1.7, 0.5 * h + 2.0)));

  float helm = 0.0;
  for (int i = 0; i < 7; i++) {
    float k = float(i);
    float ort = i == 0 ? 0.16 : i == 1 ? -0.42 : i == 2 ? 0.74 : i == 3 ? 2.72 : i == 4 ? 3.30 : i == 5 ? 3.86 : -1.02;
    float breite = i == 0 ? 0.30 : i == 1 ? 0.36 : i == 2 ? 0.20 : i == 3 ? 0.27 : i == 4 ? 0.24 : i == 5 ? 0.38 : 0.17;
    float lang = i == 0 ? 3.1 : i == 1 ? 5.4 : i == 2 ? 2.0 : i == 3 ? 4.6 : i == 4 ? 2.5 : i == 5 ? 3.9 : 1.7;
    float staerke = i == 0 ? 0.70 : i == 1 ? 0.95 : i == 2 ? 0.60 : i == 3 ? 0.90 : i == 4 ? 0.60 : i == 5 ? 0.85 : 0.50;
    float bogen = 0.16 * sin(2.3 * k + 0.7);
    float x = mod(w - ort - bogen * h / (1.0 + 0.35 * h) + 3.14159265, 6.2831853) - 3.14159265;
    float t = h / lang;
    // Bauchiger Fuß, dann zusammenlaufend, zuletzt ein dünner Stiel; Maß quer zum Strahl.
    float quer = breite * (1.0 + 0.7 * h) * exp(-1.9 * t) + 0.05 + 0.035 * h;
    float y = x * r / quer;
    float profil = exp(-y * y) * (1.0 + 0.22 * smoothstep(0.3, 0.9, abs(y)));
    helm += staerke * profil * exp(-2.3 * t) / (1.0 + 0.9 * h);
  }

  float bueschel = pol * exp(-2.4 * h) * (0.10 + 0.9 * smoothstep(0.42, 0.72, rauschen(vec3(f * 17.0, 13.0 + 0.3 * h))) * mix(0.7, 1.0, fein));
  float hof = 0.022 * exp(-r / 2.4);
  float zeichnung = 1.0 + faser * smoothstep(0.02, 0.5, h);
  float licht = innen * (1.0 + 0.35 * faser) + mix(0.10, 1.0, uStrahler) * (0.80 * helm * zeichnung + 0.42 * bueschel + hof);
  return vec3(0.95, 0.975, 1.0) * licht * (1.0 - smoothstep(6.0, 12.0, r));
}

/** Chromosphäre und Protuberanzen am Sonnenrand. */
float saum(vec2 q) {
  float r = length(q);
  float h = r - 1.0;
  if (h < -0.05 || h > 0.14) return 0.0;
  float w = atan(q.y, q.x) - uSonneDrehung;
  vec2 d = vec2(cos(w), sin(w));
  float s = 1.0 - smoothstep(0.010, 0.024 + 0.010 * rauschen(vec3(d * 60.0, 5.0)), h);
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

/** Hügel vor dem Himmel; verdeckt ist danach der Anteil des Pixels, den sie einnehmen. */
vec3 landschaft(vec3 farbe, float hoehe, float azimut, float pixelGrad, out float verdeckt) {
  verdeckt = 0.0;
  if (hoehe > 7.0 * uHuegel) return farbe;
  // In der Totalität stehen die Hügel fast schwarz vor dem Dämmerring.
  vec3 dunst = himmel(0.6, azimut) * mix(1.0, 0.022, uNacht);
  vec3 licht = uTag * mix(vec3(1.0), uTiefrot, 0.5) + uNacht * vec3(0.010, 0.012, 0.020);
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
    verdeckt = max(verdeckt, deckt);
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

  float verdeckt;
  farbe = landschaft(farbe, hoehe, azimut, uPixel * GRAD, verdeckt);

  // Überstrahlung: ein scharfer Kern, ein weicher Hof, dazu Streulicht der Luft.
  // Vor der Mondscheibe liegt davon nur der Hof des letzten Lichts, sonst wäre
  // sie heller als der Himmel ringsum.
  float summe = 0.0;
  float weit = 0.0;
  float kern = 0.031 + 0.055 * smoothstep(0.002, 0.08, uFrei);
  for (int i = 0; i < ${LICHTQUELLEN}; i++) {
    float s = uLicht[i].z;
    if (s <= 0.0) continue;
    float g = length(q - uLicht[i].xy) * uSonnenradius * GRAD;
    float x = g / kern;
    summe += s * (pow(1.0 + x * x, -1.9) + 0.09 * exp(-g / 0.055));
    weit += s * exp(-g / 0.8);
  }
  vec2 d = q - uDiamant.xy;
  float g = length(d) * uSonnenradius * GRAD;
  if (uDiamant.z > 0.0 && g < 1.0) {
    // Feine kurze Strahlen, wie sie Auge und Blende an einem grellen Punkt zeigen.
    vec2 n = d / max(length(d), 1e-5);
    float zacken = pow(rauschen(vec3(n * 7.0, 4.0)), 3.0) + 0.7 * pow(rauschen(vec3(n * 19.0, 8.0)), 5.0);
    summe += uDiamant.z * mix(2.4, 0.5, mond) * zacken * exp(-g / 0.045);
  }
  // Hinter den Hügeln ist die Sonne weg: Ihr Umriss darf nicht als Schein durch sie hindurchtreten.
  summe *= 1.0 - verdeckt;
  weit *= 1.0 - 0.75 * verdeckt;
  float vorMond = mix(1.0, smoothstep(0.02, 0.12, uFrei), mond);
  float schein = 0.35 * uTag * exp(-gradAb / 7.0);
  farbe += (70.0 * summe * vec3(1.0, 0.985, 0.95) + vorMond * (0.07 * weit * vec3(0.72, 0.88, 1.15) + schein))
    * uTiefrot * smoothstep(-6.0, 0.5, hoehe);

  if (uFilter > 0.0) {
    // Wie durch eine Finsternisbrille: nur die Scheibe, zum Rand hin dunkler.
    float mu = sqrt(max(0.0, 1.0 - r * r));
    float rand = 1.0 - 0.62 * (1.0 - mu);
    vec3 glas = frei * rand * vec3(2.3, 0.86, 0.13) * uTiefrot.g / max(uTiefrot.r, 0.01);
    glas *= 1.0 - verdeckt;
    glas += vec3(0.0045, 0.0030, 0.0022) + vec3(0.055, 0.017, 0.002) * exp(-abs(r - 0.95) * 2.6) * smoothstep(0.0, 0.05, uFrei) * (1.0 - verdeckt);
    // Der Wechsel läuft über die Belichtung: Der Himmel taucht aus dem Dunkel auf, statt grau durchzuscheinen.
    farbe = farbe * exp(-7.5 * uFilter) * (1.0 - smoothstep(0.85, 1.0, uFilter)) + glas * uFilter * uFilter;
  }

  farbe = 1.0 - exp(-farbe);
  farbe = mix(farbe * 12.92, 1.055 * pow(max(farbe, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, farbe));
  float korn = streu(vec3(gl_FragCoord.xy, 1.0)) - streu(vec3(gl_FragCoord.yx, 9.0));
  gl_FragColor = vec4(farbe + 0.75 * korn / 255.0, 1.0);
}
`;
