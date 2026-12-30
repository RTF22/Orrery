import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { onTestFinished } from 'vitest';

/** Legt für den laufenden Test einen Ordner im Temp-Verzeichnis an und löscht ihn nach dem Test. */
export function tempOrdner(vorsilbe: string): string {
  const ordner = mkdtempSync(join(tmpdir(), vorsilbe));
  onTestFinished(() => rmSync(ordner, { recursive: true, force: true }));
  return ordner;
}
