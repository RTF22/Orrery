/**
 * Kleine reine Hilfen der Videowerkzeuge (testbar ohne Browser).
 * Importiert nichts aus `src/`.
 */

import { join } from 'node:path';

/** Standardadresse des Entwicklungsservers. */
export const STANDARD_BASIS_URL = 'http://localhost:5173/Orrery/';

/**
 * Dateiname der Ausgabe: Deutsch bleibt `<name>.mp4`, andere Sprachen bekommen
 * `-<sprache>`, ein Teillauf (`--von`/`--bis`) zusätzlich `-teil-<von>-<bis>`,
 * damit er das volle Video nie überschreibt.
 */
export function ausgabeName(name: string, sprache: string, von?: number, bis?: number): string {
  let s = name;
  if (sprache !== 'de') s += `-${sprache}`;
  if (von !== undefined || bis !== undefined) s += `-teil-${von ?? 0}-${bis ?? 'ende'}`;
  return `${s}.mp4`;
}

/** Übersetzt „Programm nicht startbar“ (`ENOENT`) in eine deutsche Meldung. */
export function uebersetzeStartFehler(f: unknown, programm: string): Error {
  if (f instanceof Error && (f as NodeJS.ErrnoException).code === 'ENOENT') {
    return new Error(`${programm} nicht gefunden (PATH)`);
  }
  return f instanceof Error ? f : new Error(String(f));
}

/** Prüft anhand der `package.json`, dass der Lauf im Projektstamm startet. */
export function pruefeProjektstamm(liesPackageJson: () => string): void {
  const fehler = new Error('Bitte aus dem Projektstamm starten.');
  let name: unknown;
  try {
    name = (JSON.parse(liesPackageJson()) as { name?: unknown }).name;
  } catch {
    throw fehler;
  }
  if (name !== 'orrery') throw fehler;
}

/** Pfadteil der Basisadresse mit Schrägstrich am Ende, z. B. `/Orrery/`. */
export function basisPfad(basisUrl: string): string {
  const p = new URL(basisUrl).pathname;
  return p.endsWith('/') ? p : `${p}/`;
}

/** Wirft, wenn weniger Platz frei ist, als der Lauf braucht (beide Werte in GB im Text). */
export function pruefePlatz(freiBytes: number, noetigBytes: number): void {
  if (freiBytes >= noetigBytes) return;
  const gb = (b: number): string => `${(b / 1e9).toFixed(1).replace('.', ',')} GB`;
  throw new Error(`Zu wenig Platz auf dem Laufwerk: frei ${gb(freiBytes)}, nötig ${gb(noetigBytes)}.`);
}

/**
 * Name einer Zwischendatei oder eines Zwischenordners je Sprache. Ohne die Trennung überschreiben sich
 * zwei Läufe desselben Drehbuchs in verschiedenen Sprachen gegenseitig die Einzelbilder.
 */
export function mitSprache(name: string, sprache: string): string {
  return sprache === 'de' ? name : `${name}-${sprache}`;
}

/** Zielordner der Videos: Endfassung `.video/ende`, sonst `.video/runde-<N>`. */
export function wurzelFuer(fassung: 'entwurf' | 'ende', runde: number): string {
  return join('.video', fassung === 'ende' ? 'ende' : `runde-${runde}`);
}

/** Wirft, wenn die Videolänge um mehr als `toleranz` Sekunden von der Drehbuchdauer abweicht. */
export function pruefeVideoLaenge(ist: number, soll: number, toleranz = 0.05): void {
  if (!Number.isFinite(ist) || Math.abs(ist - soll) > toleranz) {
    throw new Error(`Videolänge ${ist.toFixed(2)} s weicht von der Drehbuchdauer ${soll.toFixed(2)} s ab (Toleranz ${toleranz} s); neu rendern.`);
  }
}
