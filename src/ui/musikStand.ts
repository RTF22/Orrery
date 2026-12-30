import { create } from 'zustand';
import { useStore } from '../store';
import type { AppState } from '../store/types';
import { istAbspielbar, klaengeLesen, klangAblegen, klangEntfernen } from './klangAblage';
import type { EigenerKlang } from './klangAblage';

/** Ein Eintrag aus `musik/stuecke.json` nach der Prüfung (app/musikListe.ts) oder ein eigener Klang. */
export interface MusikEintrag {
  readonly datei: string;
  readonly titel?: string;
  readonly urheber?: string;
  readonly link?: string;
  /** Nur eigene Klänge: Adresse der Datei im Speicher des Browsers. */
  readonly adresse?: string;
}

interface MusikStand {
  /** Läuft der Musikteil überhaupt (nicht eingebettet, Web Audio vorhanden)? Erst dann lassen sich eigene Klänge hinzufügen. */
  bereit: boolean;
  /** Gibt es mindestens ein Stück, vom Betreiber oder ein eigenes? Ohne eines keine Bedienung. */
  verfuegbar: boolean;
  /** Der Browser lässt Ton erst nach einer Eingabe zu; bis dahin ist nichts zu hören. */
  gesperrt: boolean;
  /** Das Stück, das gerade läuft oder beim nächsten Einblenden weiterläuft. */
  aktuell: MusikEintrag | null;
  eigene: readonly EigenerKlang[];
}

/**
 * Nicht gespeicherter Zustand für die Oberfläche (Entwurf Phase 5 §6.2). Die
 * Liste gehört nicht in die Sitzung: Sie liegt beim Betreiber auf dem
 * Webspace und wird bei jedem Start neu geladen (app/musik.ts schreibt hier).
 */
export const useMusikStand = create<MusikStand>(() => ({
  bereit: false, verfuegbar: false, gesperrt: false, aktuell: null, eigene: [],
}));

/**
 * Soll Musik zu hören sein? Nie stumm geschaltet oder bei verdeckter Seite;
 * sonst im Modus „immer", oder im Modus „kino" bei laufendem Kino.
 */
export function sollSpielen(ton: Pick<AppState['ton'], 'modus' | 'stumm'>, kinoLaeuft: boolean, sichtbar: boolean): boolean {
  if (ton.stumm || !sichtbar) return false;
  return ton.modus === 'immer' || (ton.modus === 'kino' && kinoLaeuft);
}

/**
 * Knopf neben der Sprache und Taste M: Ist gerade Musik zu hören, wird sie
 * stumm; sonst ist sie danach zu hören, auch wenn dafür „Nur Kino“ oder „Aus“
 * auf „Immer“ wechseln muss. Den gesperrten Ton gibt app/musik.ts mit
 * derselben Eingabe frei.
 */
export function musikKippen(): void {
  const { ton, cinema, setTon } = useStore.getState();
  if (sollSpielen(ton, cinema.running, true) && !useMusikStand.getState().gesperrt) {
    setTon({ stumm: true });
    return;
  }
  const an = { ...ton, stumm: false };
  setTon(sollSpielen(an, cinema.running, true) ? { stumm: false } : { stumm: false, modus: 'immer' });
}

export async function eigeneLaden(): Promise<void> {
  useMusikStand.setState({ eigene: await klaengeLesen() });
}

export interface Hinzugefuegt {
  /** Namen der Dateien, die der Browser nicht abspielen kann. */
  unlesbar: string[];
  /** Namen der Dateien, die sich nicht ablegen ließen (Platz, privates Fenster). */
  ungespeichert: string[];
}

export async function eigeneHinzufuegen(dateien: readonly File[]): Promise<Hinzugefuegt> {
  const ergebnis: Hinzugefuegt = { unlesbar: [], ungespeichert: [] };
  for (const datei of dateien) {
    if (!(await istAbspielbar(datei))) { ergebnis.unlesbar.push(datei.name); continue; }
    try {
      const klang = await klangAblegen(datei);
      useMusikStand.setState((s) => ({ eigene: [...s.eigene, klang] }));
    } catch {
      ergebnis.ungespeichert.push(datei.name);
    }
  }
  return ergebnis;
}

export async function eigenenEntfernen(id: number): Promise<void> {
  try {
    await klangEntfernen(id);
  } catch {
    // Die Datei liegt noch im Speicher, also bleibt sie auch in der Liste.
    return;
  }
  useMusikStand.setState((s) => ({ eigene: s.eigene.filter((k) => k.id !== id) }));
}
