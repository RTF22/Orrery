import { useRef } from 'react';
import { useStore } from '../store';
import { lesbarerLink } from '../store/deeplink';
import { t } from './i18n';
import { vollbildUmschalten } from './shortcuts/useShortcuts';
import { stopCinema } from './cinemaControl';
import { zeitlaufUmschalten } from './ereignisse/ablauf';
import { Ansichtswahl } from './Bodenzeile';
import { useInfoKarte } from './infokarte/zustand';
import { useSteuerKarte } from './steuerkarte/zustand';

/** Wie „DE"/„EN" in Ecke.tsx: ein Domain-Name ist kein übersetzbarer Text. */
const ZIEL = 'orrery3d.de';

const KNOPF = 'pointer-events-auto rounded border border-transparent px-2 py-1 opacity-80 hover:opacity-100 hover:bg-white/10';

/** Karte (Info oder Steuerung) offen: beide Elemente hier sperren dann wie die übrige Oberfläche. */
function useKarteOffen(): boolean {
  const infoOffen = useInfoKarte((s) => s.offen);
  const steuerOffen = useSteuerKarte((s) => s.offen);
  return infoOffen || steuerOffen;
}

/**
 * Schmale Leiste unten mittig (Feature Einbettung, Schritt 2): erscheint,
 * solange die Oberfläche ausgeblendet ist (`ui.hidden` — Präsentationsmodus
 * wie iframe gleichermaßen), und blendet zusätzlich nach kurzer Ruhe aus,
 * genau wie der Mauszeiger im Kino. `untaetig` kommt dafür von außen
 * (App.tsx, `useIdleHide`) herein: Der Ruhewächter hat Nebenwirkungen
 * (`zeigerAus`, `resumeIfIdle`, `noteUserInput`) und darf nur einmal laufen —
 * ein zweiter `useIdleHide`-Aufruf hier verdoppelte sie.
 */
export function Minileiste({ untaetig }: { untaetig: boolean }): React.JSX.Element | null {
  const versteckt = useStore((s) => s.ui.hidden);
  const paused = useStore((s) => s.time.paused);
  const setUi = useStore((s) => s.setUi);
  // Wie in CinemaPanel.tsx (dort als `aktiv`): läuft der Film oder steht er
  // nur durch eine Eingabe still (camera.mode noch 'cinema')? In beiden
  // Fällen setzt tickCinema (app/cinema.ts) `time.paused` jedes Bild auf
  // `false` zurück, solange cinema.running true ist — ein reines
  // `setTime({ paused: true })` wäre dann wirkungslos (Fix-Runde 1, C1).
  const kinoAktiv = useStore((s) => s.cinema.running || s.camera.mode === 'cinema');
  const karteOffen = useKarteOffen();
  const eingebettet = useStore((s) => s.ui.eingebettet);
  const ereignis = useStore((s) => s.ui.ereignis !== null);
  // In einem schmalen iframe steht die Leiste über dem Knopf zurück, statt unter ihm zu liegen.
  const ausweichen = !eingebettet ? '' : ereignis ? 'max-[54rem]:bottom-15' : 'max-[35rem]:bottom-15';

  if (!versteckt || untaetig) return null;

  return (
    <div
      className={`minileiste pointer-events-none fixed inset-x-0 bottom-3 ${ausweichen} flex justify-center`}
      inert={karteOffen}
    >
      <div className="pointer-events-auto flex max-w-[calc(100vw-1.5rem)] flex-wrap items-center justify-center gap-1 glas px-2 py-1 text-xs text-schrift">
        <button
          type="button"
          className={KNOPF}
          onClick={() => {
            // Bei laufendem oder angehaltenem Kino derselbe Weg wie der
            // Start/Stopp-Knopf des Kino-Panels (ui/cinemaControl.ts):
            // stopCinema beendet den Film und stellt Kamera und Zeitraffer
            // von vor dem Start wieder her. Ohne Kino bleibt es beim reinen
            // Umschalten von time.paused.
            if (kinoAktiv) stopCinema();
            else zeitlaufUmschalten();
          }}
        >
          {kinoAktiv ? t('cinema.stop') : (paused ? t('leiste.zeitStart') : t('leiste.zeitStopp'))}
        </button>
        {kinoAktiv ? null : <Ansichtswahl />}
        <button type="button" className={KNOPF} onClick={() => { void vollbildUmschalten(); }}>
          {t('shortcuts.fullscreen')}
        </button>
        <button type="button" className={KNOPF} onClick={() => { setUi({ hidden: false }); }}>
          {t('leiste.einblenden')}
        </button>
      </div>
    </div>
  );
}

/**
 * Knopf zurück zu orrery3d.de (nur im iframe, Feature Einbettung): dauerhaft
 * sichtbar unten rechts — anders als die Minileiste blendet er weder nach
 * Ruhe noch bei eingeblendeter voller Oberfläche aus. `href` entsteht am
 * DOM-Knoten selbst aus dem dann aktuellen Zustand (nicht beim Rendern): So
 * bleibt das Ziel exakt die im Augenblick der Bedienung gezeigte Ansicht,
 * ohne bei jeder Zustandsänderung neu gerechnet werden zu müssen. Fokus und
 * Klick reichen für Linksklick bzw. Tastatur; Mittelklick, Rechtsklick
 * („Link in neuem Tab öffnen") und langes Drücken auf Touch lösen aber
 * weder `click` noch `focus` aus (Fix-Runde 1, C2) — deshalb zusätzlich
 * `pointerenter` (Maus über dem Knopf, noch vor einem Klick), `pointerdown`
 * (jede Maustaste, auch Mittel-/Rechtsklick, sowie ein Touch-Antippen vor
 * dem Kontextmenü) und `contextmenu` (Rechtsklick- bzw. Halten-Menü selbst).
 *
 * `ueberLeiste`: Im Kompaktmodus bei eingeblendeter Oberfläche liegt die
 * Werkzeugleiste am unteren Rand (`.werkzeugleiste` in index.css). Der Knopf
 * zurück steht dann darüber, statt sie zu verdecken.
 */
export function KnopfZurueck({ ueberLeiste }: { ueberLeiste: boolean }): React.JSX.Element | null {
  const eingebettet = useStore((s) => s.ui.eingebettet);
  const karteOffen = useKarteOffen();
  const ref = useRef<HTMLAnchorElement>(null);

  const aktualisieren = (): void => {
    if (ref.current === null) return;
    ref.current.href = lesbarerLink(useStore.getState(), { origin: `https://${ZIEL}`, pathname: '/' });
  };

  if (!eingebettet) return null;

  return (
    <a
      ref={ref}
      href={`https://${ZIEL}/`}
      target="_blank"
      rel="noopener"
      onFocus={aktualisieren}
      onClick={aktualisieren}
      onPointerEnter={aktualisieren}
      onPointerDown={aktualisieren}
      onContextMenu={aktualisieren}
      inert={karteOffen}
      aria-label={t('leiste.zurueck')}
      className={`pointer-events-auto fixed right-3 ${ueberLeiste ? 'ueber-leiste' : 'bottom-3'} glas flex items-center gap-1 px-2 py-1 text-xs text-schrift opacity-80 pointer-coarse:min-h-11 hover:opacity-100`}
    >
      {ZIEL}{' '}
      <span aria-hidden="true">↗</span>
    </a>
  );
}
