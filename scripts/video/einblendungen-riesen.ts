/**
 * Verteiler der Zeichnungen zur Woche der Riesen (`einblendungen-riesen-*.ts`) und der Platzhalter für die
 * noch fehlenden Bilder. `einblendungen.ts` ruft `zeichneRiesen`.
 */
import { nachthimmel } from './einblendungen-groesse';
import { GOLD, jeSprache, schrift } from './einblendungen-helfer';
import { ENCKE_EINBLENDUNGEN } from './einblendungen-riesen-encke';
import { GALILEI_EINBLENDUNGEN } from './einblendungen-riesen-gal';
import { NACHT_EINBLENDUNGEN } from './einblendungen-riesen-nacht';
import { PLUTO_EINBLENDUNGEN } from './einblendungen-riesen-pluto';
import { TRITON_EINBLENDUNGEN } from './einblendungen-riesen-triton';
import { VOYAGER_EINBLENDUNGEN } from './einblendungen-riesen-voyager';

/** Deutlich als vorläufig erkennbar, damit kein Platzhalter in eine Endfassung gerät. */
function zeichnePlatzhalter(ctx: CanvasRenderingContext2D): void {
  const { innerWidth: b, innerHeight: h } = window;
  nachthimmel(ctx);
  ctx.save();
  ctx.setLineDash([12, 10]);
  ctx.strokeStyle = '#ff4d8d';
  ctx.lineWidth = 4;
  ctx.strokeRect(40, h * 0.3, b - 80, h * 0.4);
  ctx.restore();
  schrift(ctx, jeSprache('PLATZHALTER', 'PLACEHOLDER'), b / 2, h * 0.47, { groesse: 46, farbe: '#ff4d8d', lage: 'center' });
  schrift(ctx, jeSprache('Bild folgt', 'picture to come'), b / 2, h * 0.47 + 54, { groesse: 30, farbe: `rgb(${GOLD})`, lage: 'center' });
}

/** Zeichnet die Einblendung `art` der Riesen-Woche, falls es eine ist. */
export function zeichneRiesen(art: string | null, ctx: CanvasRenderingContext2D): void {
  if (art === null) return;
  const alle: Record<string, ((ctx: CanvasRenderingContext2D) => void) | undefined> = {
    ...ENCKE_EINBLENDUNGEN, ...NACHT_EINBLENDUNGEN, ...GALILEI_EINBLENDUNGEN, ...TRITON_EINBLENDUNGEN, ...PLUTO_EINBLENDUNGEN,
    ...VOYAGER_EINBLENDUNGEN, riesenplatzhalter: zeichnePlatzhalter,
  };
  if (Object.hasOwn(alle, art)) alle[art]!(ctx);
}
