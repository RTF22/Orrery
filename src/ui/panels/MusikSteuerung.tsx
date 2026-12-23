import { useId, useRef, useState } from 'react';
import { useStore } from '../../store';
import type { TonModus } from '../../store/types';
import { eigenenEntfernen, eigeneHinzufuegen, useMusikStand, type MusikEintrag } from '../musikStand';
import { t } from '../i18n';
import { Regler } from '../Regler';
import { Schalter } from '../Schalter';
import { Symbol } from '../Symbol';
import { ABSCHNITT_TITEL, KNOPF, WAHL, wahlKnopf } from '../stil';

const MODI: readonly [TonModus, 'musik.aus' | 'musik.kino' | 'musik.immer'][] = [
  ['aus', 'musik.aus'],
  ['kino', 'musik.kino'],
  ['immer', 'musik.immer'],
];

/** „♪ Titel — Urheber“; ohne Titel steht der Dateiname (Entwurf Phase 5 §6.4). */
function beschriftung(eintrag: MusikEintrag): string {
  const titel = eintrag.titel ?? eintrag.datei;
  return eintrag.urheber === undefined ? titel : `${titel} — ${eintrag.urheber}`;
}

/** Dateien vom eigenen Gerät: hinzufügen, auflisten, entfernen (ui/klangAblage.ts). */
function EigeneKlaenge(): React.JSX.Element {
  const eigene = useMusikStand((s) => s.eigene);
  const nurEigene = useStore((s) => s.ton.nurEigene);
  const setTon = useStore((s) => s.setTon);
  const wahl = useRef<HTMLInputElement>(null);
  const [laeuft, setLaeuft] = useState(false);
  const [meldungen, setMeldungen] = useState<string[]>([]);

  const hinzufuegen = async (dateien: File[]): Promise<void> => {
    setLaeuft(true);
    const { unlesbar, ungespeichert } = await eigeneHinzufuegen(dateien);
    setMeldungen([
      ...(unlesbar.length > 0 ? [t('musik.unlesbar').replace('{namen}', () => unlesbar.join(', '))] : []),
      ...(ungespeichert.length > 0 ? [t('musik.ungespeichert').replace('{namen}', () => ungespeichert.join(', '))] : []),
    ]);
    setLaeuft(false);
  };

  return (
    <div className="flex flex-col gap-1 px-2">
      <h4 className="m-0 text-[13px] font-normal text-leise">{t('musik.eigene')}</h4>
      {eigene.length === 0 ? null : (
        <ul className="m-0 flex list-none flex-col p-0">
          {eigene.map((k) => (
            <li key={k.id} className="flex items-center justify-between gap-2">
              <span className="min-w-0 truncate" title={k.name}>{k.name}</span>
              <button
                type="button"
                aria-label={t('musik.entfernen').replace('{name}', () => k.name)}
                title={t('musik.entfernen').replace('{name}', () => k.name)}
                onClick={() => { void eigenenEntfernen(k.id); }}
                className="grid min-h-8 min-w-8 flex-none place-items-center rounded-full text-leise hover:bg-white/10 hover:text-schrift pointer-coarse:min-h-11 pointer-coarse:min-w-11"
              >
                <Symbol name="schliessen" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <input
        ref={wahl}
        type="file"
        accept="audio/*"
        multiple
        hidden
        data-testid="klangwahl"
        onChange={(e) => {
          const dateien = [...(e.target.files ?? [])];
          // Dieselbe Datei soll sich nach dem Entfernen wieder wählen lassen.
          e.target.value = '';
          if (dateien.length > 0) void hinzufuegen(dateien);
        }}
      />
      <button type="button" className={KNOPF} disabled={laeuft} onClick={() => { wahl.current?.click(); }}>
        {t('musik.hinzufuegen')}
      </button>
      <p className="m-0 text-xs text-leise">{t('musik.eigeneHinweis')}</p>
      <div role="status" className="text-xs">{meldungen.map((m) => <p key={m} className="m-0">{m}</p>)}</div>
      {eigene.length === 0 ? null : (
        <div className="-mx-2">
          <Schalter an={nurEigene} onAendern={(an) => { setTon({ nurEigene: an }); }}>{t('musik.nurEigene')}</Schalter>
        </div>
      )}
    </div>
  );
}

/**
 * Musik aus Dateien des Betreibers (Entwurf Phase 5 §6.4) und vom eigenen
 * Gerät. Ohne ein Stück bleibt nur das Hinzufügen, eingebettet gar nichts.
 */
export function MusikSteuerung(): React.JSX.Element | null {
  const verfuegbar = useMusikStand((s) => s.verfuegbar);
  const aktuell = useMusikStand((s) => s.aktuell);
  const ton = useStore((s) => s.ton);
  const setTon = useStore((s) => s.setTon);
  const reglerId = useId();
  const bereit = useMusikStand((s) => s.bereit);
  if (!verfuegbar && !bereit) return null;
  const titel = <h3 className={`${ABSCHNITT_TITEL} mb-0 px-2`}>{t('musik.titel')}</h3>;
  if (!verfuegbar) return <div data-testid="musik" className="flex flex-col gap-2">{titel}<EigeneKlaenge /></div>;

  return (
    <div data-testid="musik" className="flex flex-col gap-2">
      {titel}
      <div className={WAHL} role="group" aria-label={t('musik.titel')}>
        {MODI.map(([modus, schluessel]) => (
          <button
            key={modus}
            type="button"
            aria-pressed={ton.modus === modus}
            onClick={() => { setTon({ modus }); }}
            className={wahlKnopf(ton.modus === modus)}
          >
            {t(schluessel)}
          </button>
        ))}
      </div>
      <label htmlFor={reglerId} className="flex items-center justify-between gap-2 px-2">
        <span>{t('musik.lautstaerke')}</span>
        {/* Zwilling der Grenzen 0 bis 1 in store/pruefer.ts (ton.lautstaerke). */}
        <Regler
          id={reglerId}
          min={0}
          max={1}
          step={0.05}
          value={ton.lautstaerke}
          onChange={(wert) => { setTon({ lautstaerke: wert }); }}
        />
      </label>
      <Schalter an={ton.stumm} onAendern={(stumm) => { setTon({ stumm }); }}>{t('musik.stumm')}</Schalter>
      {aktuell === null ? null : (
        <p className="m-0 px-2 text-xs text-leise">
          <span aria-hidden="true">♪ </span>
          {aktuell.link === undefined ? beschriftung(aktuell) : (
            <a href={aktuell.link} target="_blank" rel="noopener noreferrer" className="underline">
              {beschriftung(aktuell)}
            </a>
          )}
        </p>
      )}
      {bereit ? <EigeneKlaenge /> : null}
    </div>
  );
}
