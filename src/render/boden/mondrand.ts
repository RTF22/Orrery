/**
 * Unebener Mondrand und das Sonnenlicht, das an ihm vorbeikommt. Einheit ist
 * überall der scheinbare Sonnenradius, Ursprung die Sonnenmitte, x nach rechts
 * und y zum Zenit; Winkel zählen von +x gegen den Uhrzeigersinn.
 *
 * Der glatte Kreis der Rechnung (sim/beobachter.ts) berührt die tiefsten Täler,
 * die Berge ragen darüber hinaus; Perlschnur und Diamantring entstehen so von
 * selbst. `randAusgleich` rückt den Kreis um Bruchteile einer Bogensekunde
 * nach, damit das letzte Licht genau beim Kontakt erlischt, auch wenn dort
 * gerade kein Tal liegt.
 */

/** Höhe der Berge über den tiefsten Tälern in Mondradien, rund 2″. */
export const RAND_HOEHE = 0.0021;

/** Wellen des Profils: Zahl um den ganzen Rand, Anteil, Phase. Kein echtes Mondprofil. */
const WELLEN = [
  [13, 0.7, 6.0], [23, 1, 2.9], [37, 0.9, 4.7], [53, 0.5, 1.4], [79, 0.25, 2.7], [131, 0.1, 5.4],
] as const;
const SUMME = WELLEN.reduce((s, [, a]) => s + a, 0);

/** Randhöhe 0 bis 1 beim Winkel w in Mondkoordinaten; Zwilling: RANDPROFIL_GLSL. */
export function randprofil(w: number): number {
  let s = 0;
  for (const [n, a, p] of WELLEN) s += a * Math.sin(n * w + p);
  return Math.min(1, Math.max(0, 0.5 + (0.8 * s) / SUMME));
}

const zahl = (x: number): string => (Number.isInteger(x) ? `${x}.0` : String(x));

/** Aus denselben Wellen gebaut wie `randprofil`. */
export const RANDPROFIL_GLSL = `
float randprofil(float w) {
  float s = ${WELLEN.map(([n, a, p]) => `${zahl(a)} * sin(${zahl(n)} * w + ${zahl(p)})`).join(' + ')};
  return clamp(0.5 + 0.8 * s / ${zahl(SUMME)}, 0.0, 1.0);
}
`;

export interface Mondlage {
  /** Mondmitte. */
  x: number;
  y: number;
  /** Glatter Mondradius. */
  radius: number;
  /** Richtung des Mondnordpols; dreht das Profil mit. */
  drehung: number;
}

/** Grenzen der Lichtquellen beiderseits der Stelle, an der zuletzt Licht steht, in rad. */
const GRENZEN = [0, 1.5, 3.5, 6, 9, 13, 18, 25, 34, 45, 58, 72, 88, 105, 124, 145, 180].map((g) => (g * Math.PI) / 180);
export const LICHTQUELLEN = 2 * (GRENZEN.length - 1);
const PROBEN = 24;

/** Sonnenlicht beim Winkel w vom Mond aus: Strecke [innen, aussen] entlang des Strahls, oder null. */
function spalt(m: Mondlage, w: number): [number, number] | null {
  const b = m.x * Math.cos(w) + m.y * Math.sin(w);
  const q = 1 - m.x * m.x - m.y * m.y + b * b;
  if (q <= 0) return null;
  const aussen = -b + Math.sqrt(q);
  const innen = Math.max(m.radius * (1 + RAND_HOEHE * randprofil(w - m.drehung)), -b - Math.sqrt(q));
  return aussen > innen ? [innen, aussen] : null;
}

/** Richtung vom Mond zu der Stelle, an der sein Rand dem Sonnenrand am nächsten ist. */
const lichtseite = (m: Mondlage): number => Math.atan2(-m.y, -m.x);

/**
 * Unbedeckte Sonnenfläche als Anteil der ganzen, dazu Schwerpunkte und Anteile
 * in festen Abschnitten des Mondrands: die Lichtquellen der Überstrahlung.
 * `ziel` nimmt je Quelle x, y und Anteil auf.
 */
export function restlicht(m: Mondlage, ziel: Float32Array): number {
  const mitte = lichtseite(m);
  let gesamt = 0;
  let k = 0;
  for (const seite of [-1, 1]) {
    for (let g = 1; g < GRENZEN.length; g++) {
      const von = GRENZEN[g - 1]!;
      const dw = (GRENZEN[g]! - von) / PROBEN;
      let summe = 0;
      let sx = 0;
      let sy = 0;
      for (let i = 0; i < PROBEN; i++) {
        const w = mitte + seite * (von + (i + 0.5) * dw);
        const s = spalt(m, w);
        if (s === null) continue;
        const flaeche = ((s[1] * s[1] - s[0] * s[0]) / 2) * dw;
        const r = (s[0] + s[1]) / 2;
        summe += flaeche;
        sx += flaeche * (m.x + r * Math.cos(w));
        sy += flaeche * (m.y + r * Math.sin(w));
      }
      ziel[k++] = summe > 0 ? sx / summe : 0;
      ziel[k++] = summe > 0 ? sy / summe : 0;
      ziel[k++] = summe / Math.PI;
      gesamt += summe / Math.PI;
    }
  }
  return Math.min(1, gesamt);
}

/** Anteil des Mondradius, um den er bei dieser Lage kleiner sein muss, damit gerade noch kein Licht vorbeikommt. */
export function randAusgleich(m: Mondlage): number {
  const mitte = lichtseite(m);
  let frei = -Infinity;
  for (let i = -3000; i <= 3000; i++) {
    const w = mitte + i * 0.0001;
    const b = m.x * Math.cos(w) + m.y * Math.sin(w);
    const aussen = -b + Math.sqrt(Math.max(0, 1 - m.x * m.x - m.y * m.y + b * b));
    frei = Math.max(frei, aussen - m.radius * (1 + RAND_HOEHE * randprofil(w - m.drehung)));
  }
  return Math.max(0, -frei / m.radius);
}

/** Zahl der getrennten hellen Stücke am Rand (Perlen); für die Prüfung des Profils. */
export function perlen(m: Mondlage): number {
  const N = 7200;
  let n = 0;
  let hell = spalt(m, -Math.PI) !== null;
  for (let i = 1; i <= N; i++) {
    const jetzt = spalt(m, -Math.PI + (2 * Math.PI * i) / N) !== null;
    if (jetzt && !hell) n++;
    hell = jetzt;
  }
  return n;
}
