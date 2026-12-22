// Erzeugt von scripts/erdkarten-bauen.ts (npm run erdkarten) — nicht von Hand ändern.
// Zusatzkarte der Erde, linear kodiert: Rot = Wolkendeckung, Grün = Stadtlicht,
// Blau = Wasser.

/** Stufen aufsteigend nach Breite; die Höhe ist die Hälfte, der Pfad relativ zur Basis. */
export const ERDKARTEN: readonly { readonly breite: number; readonly pfad: string }[] = [
  { breite: 1024, pfad: 'textures/earth/zusatz-1024.ktx2' },
  { breite: 2048, pfad: 'textures/earth/zusatz-2048.ktx2' },
  { breite: 4096, pfad: 'textures/earth/zusatz-4096.ktx2' },
];

/** Lineare Reflexion einer geschlossenen Wolkendecke; Begründung in scripts/erdkarten.py. */
export const WOLKEN_REFLEXION = 0.8;

/**
 * Flächengewichtete lineare Mittel: `mitWolken` der Tageskarte unter den Wolken
 * (mit WOLKEN_REFLEXION), `wolkenAnteil` der Deckung.
 */
export const ERD_MITTEL: { readonly mitWolken: number; readonly wolkenAnteil: number } = {
  mitWolken: 0.2845,
  wolkenAnteil: 0.2312,
};
