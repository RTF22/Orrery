/**
 * Tastenbedienung einer Reiterleiste: Pos1, Ende, ←/→ im Kreis, mit
 * `senkrecht` auch ↑/↓. `null` für jede andere Taste — der Aufrufer
 * unterdrückt die Vorgabe des Browsers nur bei einem Treffer.
 */
export function reiterZiel<T>(taste: string, ids: readonly T[], aktiv: T, senkrecht = false): T | null {
  if (taste === 'Home') return ids[0] ?? null;
  if (taste === 'End') return ids[ids.length - 1] ?? null;
  const vor = taste === 'ArrowRight' || (senkrecht && taste === 'ArrowDown');
  const zurueck = taste === 'ArrowLeft' || (senkrecht && taste === 'ArrowUp');
  if (!vor && !zurueck) return null;
  return ids[(ids.indexOf(aktiv) + (vor ? 1 : -1) + ids.length) % ids.length] ?? null;
}
