import { useRef } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';

interface Props {
  wert: number;
  min: number;
  max: number;
  schritt: number;
  label: string;
  /** Neuer Wert aus dem Wert beim Anfassen und dem Zeigerversatz in Pixeln. */
  ausVersatz: (startwert: number, deltaPx: number) => number;
  onWert: (wert: number) => void;
  className?: string;
}

/**
 * Breitengriff (Entwurf 4c §3.2): role="separator" mit Wert und
 * Grenzen, Ziehen per Pointer-Capture, Pfeiltasten in Schritten, Pos1/Ende
 * an die Grenzen. Pfeil links vergrößert: Die Kante des Infotexts wandert
 * nach außen. Pointer-Ereignisse kommen im Browser ohnehin höchstens einmal
 * je Bild, deshalb keine eigene Drosselung.
 */
export function Griff(p: Props): React.JSX.Element {
  const start = useRef<{ pos: number; wert: number } | null>(null);
  const begrenze = (w: number): number => Math.min(Math.max(w, p.min), p.max);
  const runde = (w: number): number => Number(w.toFixed(4));

  const onPointerDown = (e: PointerEvent<HTMLDivElement>): void => {
    if (e.button !== 0) return;
    // jsdom kennt kein Pointer-Capture; im Browser hält es den Griff auch
    // dann, wenn der Zeiger über die Canvas wandert.
    e.currentTarget.setPointerCapture?.(e.pointerId);
    start.current = { pos: e.clientX, wert: p.wert };
    // preventDefault unterdrückt auch die Standard-Fokussierung eines
    // <div tabIndex={0}> durch den Klick (sonst würde hier die
    // Textauswahl starten) — deshalb den Fokus von Hand setzen, damit
    // Pfeiltasten sofort nach dem Anfassen wirken, ohne extra Tab.
    e.preventDefault();
    e.currentTarget.focus();
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>): void => {
    if (start.current === null) return;
    p.onWert(runde(begrenze(p.ausVersatz(start.current.wert, e.clientX - start.current.pos))));
  };
  const onPointerUp = (e: PointerEvent<HTMLDivElement>): void => {
    if (start.current === null) return;
    start.current = null;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>): void => {
    let neu: number | null = null;
    if (e.key === 'ArrowLeft') neu = p.wert + p.schritt;
    else if (e.key === 'ArrowRight') neu = p.wert - p.schritt;
    else if (e.key === 'Home') neu = p.min;
    else if (e.key === 'End') neu = p.max;
    if (neu === null) return;
    // Vor den globalen Kürzeln (Pfeile ändern sonst die Zeitraffung).
    e.preventDefault();
    p.onWert(runde(begrenze(neu)));
  };

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-valuenow={p.wert}
      aria-valuemin={p.min}
      aria-valuemax={p.max}
      aria-label={p.label}
      tabIndex={0}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onKeyDown={onKeyDown}
      className={`cursor-col-resize touch-none select-none outline-none focus-visible:ring-2 focus-visible:ring-sonne/70 ${p.className ?? ''}`}
    />
  );
}
