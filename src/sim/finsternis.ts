import type { BodyIndex } from './types';
import { positionAt } from './orbit';
import { lichtlaufzeitTage } from './time';
import { bisektion, goldenerSchnitt } from './suche';
import { laenge, minus, punkt } from './vektor';

/**
 * Suche der nächsten Mondfinsternis, rein geozentrisch aus `positionAt`
 * (Design-Dokument docs/superpowers/specs/2026-09-13-schatten-design.md,
 * §3 „Finsternis-Suche"). Ohne Renderer, ohne `three`/React/DOM — importiert
 * absichtlich auch nichts aus `src/data/**`, der Aufrufer übergibt den
 * `BodyIndex` (wie bei `positionAt` selbst).
 *
 * Geometrie: Mondvektor `m = positionAt('moon') − positionAt('earth')`
 * (geozentrisch), Sonnenvektor `s = −positionAt('earth')`. Die Achse des
 * Erdschattens zeigt von der Sonne weg, also in Richtung `−s/|s| =
 * erde/|erde|`. Winkelabstand `θ` zwischen `m` und dieser Achse;
 * `abstandKm = θ·|m|` ist die (für kleine θ nahezu exakte) lineare
 * Querablage der Mondmitte von der Schattenachse in Mondentfernung.
 * Kernschattenradius dort: `r_u = 1,02·(R⊕ − |m|·tan(asin((R☉−R⊕)/|s|)))`
 * — die 2 % sind Chauvenets Vergrößerung für die Erdatmosphäre (auch bei
 * Meeus, Astronomical Algorithms, Kap. 54). Partiell, wenn
 * `abstandKm < r_u + R☾`; total, wenn `abstandKm < r_u − R☾`.
 *
 * Suche: ab `jdStart` in Schritten von 0,25 d nach lokalen Minima von θ
 * (jedes Minimum ist ein Vollmond, `θ₋₁ > θ₀ ≤ θ₊₁`); Verfeinerung des
 * Minimums durch goldenen Schnitt über dem festen Fenster [jd₀ − 0,5;
 * jd₀ + 0,5] bis das Intervall unter 1e-4 d liegt (≈ 9 s). Erfüllt das
 * Maximum die Partiell-Bedingung, folgen Eintritt und Austritt durch
 * Bisektion auf `abstandKm = r_u + R☾` links bzw. rechts vom Maximum, sonst
 * weiter zum nächsten Vollmond. Nach `SUCHE_MAX_TAGE` ohne Treffer: `null`
 * (kommt in der Praxis nicht vor — Mondfinsternisse folgen im Abstand von
 * höchstens einem Jahr).
 *
 * Lichtlaufzeit: Das Licht, das zur Zeit jd am Mond ankommt, passierte die
 * Erde rund 1,3 s früher. Heliozentrisch bewegt sich die Erde dabei rund
 * 38 km, das verschiebt den Zeitpunkt um rund 40 s. Die Erde (und mit ihr die
 * Schattenachse) steht deshalb zur Zeit jd − |Mond − Erde|/c, der Mond zur
 * Zeit jd.
 *
 * Genauigkeit: Der Mond rechnet nach Meeus Kap. 47 (sim/mond.ts), die Erde
 * nach VSOP87 im Mittelpunkt, die Bahnen laufen in TT, die Lichtlaufzeit
 * Erde–Mond ist eingerechnet. Der Zeitpunkt stimmt mit dem
 * NASA-Kanon (Espenak und Meeus, 2000–2030) auf 0,5 min überein (gemessen
 * höchstens 0,23 min, im Mittel 0,01 min), die Art exakt. Alle Zeiten der Schnittstelle sind Uhrzeit (UTC).
 */

/** 2 % Vergrößerung des Erdschattens für die Erdatmosphäre (Chauvenet/Meeus). */
export const KERNSCHATTEN_VERGROESSERUNG = 1.02;

/** Obere Schranke der Suche in Tagen — wird in der Praxis nie erreicht. */
export const SUCHE_MAX_TAGE = 3 * 365.25;

/** Abstand der Mondmitte von der Kernschattenachse in Mondentfernung, Kernschattenradius dort, Mondradius — alles km. */
export interface KernschattenLage {
  abstandKm: number;
  kernschattenKm: number;
  mondRadiusKm: number;
}

export interface Mondfinsternis {
  eintrittJd: number;
  maximumJd: number;
  austrittJd: number;
  art: 'total' | 'partiell';
}

/** Schrittweite der Grobsuche über die Vollmonde, in Tagen. */
const SCHRITT_TAGE = 0.25;

/** Halbe Breite des Verfeinerungsfensters um ein gefundenes Minimum/Maximum, in Tagen. */
const FENSTER_HALBE_TAGE = 0.5;

/** Zielgenauigkeit von goldenem Schnitt und Bisektion, in Tagen (≈ 9 s). */
const GENAUIGKEIT_TAGE = 1e-4;

function clamp(wert: number, min: number, max: number): number {
  return Math.min(Math.max(wert, min), max);
}

/** Rohgeometrie eines Zeitpunkts — je Aufruf genau eine Erd- und eine Mondposition. */
interface Geometrie {
  /** Winkelabstand θ zwischen Mondrichtung und Schattenachse, in rad. */
  theta: number;
  /** Erde-Mond-Abstand |m|, in km. */
  mondAbstand: number;
  /** Kernschattenradius in Mondentfernung, in km. */
  kernschattenKm: number;
}

function geometrieAt(index: BodyIndex, jd: number): Geometrie {
  const mondPos = positionAt('moon', index, jd);
  // Erst mit der unverzögerten Erde den Abstand bestimmen, dann die Erde zur
  // Zeit des Durchgangs des Lichts neu holen.
  const erdeJetzt = positionAt('earth', index, jd);
  const abstandKm = laenge(minus(mondPos, erdeJetzt));
  const erde = positionAt('earth', index, jd - lichtlaufzeitTage(abstandKm));
  const mond = minus(mondPos, erde);

  const sonne = index['sun'];
  if (!sonne) throw new Error("Sonnenradius nicht verfügbar: 'sun' fehlt im BodyIndex");
  const erdkoerper = index['earth'];
  if (!erdkoerper) throw new Error("Erdradius nicht verfügbar: 'earth' fehlt im BodyIndex");

  const rSonne = sonne.physical.radiusKm;
  const rErde = erdkoerper.physical.radiusKm;

  // |s| = |−erde| = |erde|: die Sonne steht (geozentrisch) genau gegenüber
  // der heliozentrischen Erdposition.
  const dSonne = laenge(erde);
  const dMond = laenge(mond);

  // θ = acos(dot(m, −s) / (|m|·|s|)), mit −s = erde (Achse zeigt von der
  // Sonne weg, also in Richtung der heliozentrischen Erdposition selbst).
  const cosTheta = punkt(mond, erde) / (dMond * dSonne);
  const theta = Math.acos(clamp(cosTheta, -1, 1));

  const kegel = Math.asin((rSonne - rErde) / dSonne);
  const kernschattenKm = KERNSCHATTEN_VERGROESSERUNG * (rErde - dMond * Math.tan(kegel));

  return { theta, mondAbstand: dMond, kernschattenKm };
}

/** Abstand der Mondmitte von der Kernschattenachse in Mondentfernung, Kernschattenradius dort, Mondradius — alles km. */
export function kernschattenLage(index: BodyIndex, jd: number): KernschattenLage {
  const g = geometrieAt(index, jd);
  const mond = index['moon'];
  if (!mond) throw new Error("Mondradius nicht verfügbar: 'moon' fehlt im BodyIndex");

  return {
    abstandKm: g.theta * g.mondAbstand,
    kernschattenKm: g.kernschattenKm,
    mondRadiusKm: mond.physical.radiusKm,
  };
}

/** abstand < kern + mond — der Mond berührt zumindest den Kernschatten. */
export function istPartiell(l: KernschattenLage): boolean {
  return l.abstandKm < l.kernschattenKm + l.mondRadiusKm;
}

/** abstand < kern − mond — der Mond steht vollständig im Kernschatten. */
export function istTotal(l: KernschattenLage): boolean {
  return l.abstandKm < l.kernschattenKm - l.mondRadiusKm;
}

/**
 * Sucht ab `jdStart` die nächste Mondfinsternis (partiell oder total), deren
 * Austritt nicht vor `jdStart` liegt — eine gerade laufende zählt also mit.
 * `null`, wenn innerhalb von `SUCHE_MAX_TAGE` keine gefunden wird.
 */
export function naechsteMondfinsternis(index: BodyIndex, jdStart: number): Mondfinsternis | null {
  const jdEnde = jdStart + SUCHE_MAX_TAGE;

  // Ein Minimum wird erst am mittleren von drei Stützpunkten erkannt. Die
  // Abtastung beginnt deshalb einen Schritt vor jdStart, sonst entginge ein
  // Maximum, das weniger als einen Schritt nach jdStart liegt.
  let thetaVorher = geometrieAt(index, jdStart - SCHRITT_TAGE).theta;
  let jdAktuell = jdStart;
  let thetaAktuell = geometrieAt(index, jdAktuell).theta;

  for (let jdNaechster = jdAktuell + SCHRITT_TAGE; jdNaechster <= jdEnde; jdNaechster += SCHRITT_TAGE) {
    const thetaNaechster = geometrieAt(index, jdNaechster).theta;

    if (thetaVorher > thetaAktuell && thetaAktuell <= thetaNaechster) {
      // Verfeinert das Minimum von θ auf dem festen Fenster um den Stützpunkt.
      const maximumJd = goldenerSchnitt(
        (jd) => geometrieAt(index, jd).theta,
        jdAktuell - FENSTER_HALBE_TAGE, jdAktuell + FENSTER_HALBE_TAGE, GENAUIGKEIT_TAGE,
      );
      const lageMax = kernschattenLage(index, maximumJd);

      if (istPartiell(lageMax)) {
        // Eintritt und Austritt: Grenze von istPartiell links und rechts vom Maximum.
        const grenze = (aussen: number): number => bisektion(
          (jd) => istPartiell(kernschattenLage(index, jd)), maximumJd, aussen, GENAUIGKEIT_TAGE,
        );
        const eintrittJd = grenze(maximumJd - FENSTER_HALBE_TAGE);
        const austrittJd = grenze(maximumJd + FENSTER_HALBE_TAGE);
        if (austrittJd >= jdStart) {
          return {
            eintrittJd,
            maximumJd,
            austrittJd,
            art: istTotal(lageMax) ? 'total' : 'partiell',
          };
        }
      }
    }

    thetaVorher = thetaAktuell;
    jdAktuell = jdNaechster;
    thetaAktuell = thetaNaechster;
  }

  return null;
}
