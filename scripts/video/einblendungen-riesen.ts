/**
 * Verteiler der Zeichnungen zur Woche der Riesen und zur Februar-Vorschau (`einblendungen-riesen-*.ts`).
 * `einblendungen.ts` ruft `zeichneRiesen`.
 */
import { ENCKE_EINBLENDUNGEN } from './einblendungen-riesen-encke';
import { FEBRUAR_EINBLENDUNGEN } from './einblendungen-riesen-februar';
import { GALILEI_EINBLENDUNGEN } from './einblendungen-riesen-gal';
import { NACHT_EINBLENDUNGEN } from './einblendungen-riesen-nacht';
import { PLUTO_EINBLENDUNGEN } from './einblendungen-riesen-pluto';
import { TRITON_EINBLENDUNGEN } from './einblendungen-riesen-triton';
import { VOYAGER_EINBLENDUNGEN } from './einblendungen-riesen-voyager';

/** Zeichnet die Einblendung `art` der Riesen-Woche, falls es eine ist. */
export function zeichneRiesen(art: string | null, ctx: CanvasRenderingContext2D): void {
  if (art === null) return;
  const alle: Record<string, ((ctx: CanvasRenderingContext2D) => void) | undefined> = {
    ...ENCKE_EINBLENDUNGEN, ...NACHT_EINBLENDUNGEN, ...GALILEI_EINBLENDUNGEN, ...TRITON_EINBLENDUNGEN, ...PLUTO_EINBLENDUNGEN,
    ...VOYAGER_EINBLENDUNGEN, ...FEBRUAR_EINBLENDUNGEN,
  };
  if (Object.hasOwn(alle, art)) alle[art]!(ctx);
}
