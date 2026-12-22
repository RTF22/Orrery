import {
  useEffect, useId, useMemo, useRef, useState,
} from 'react';
import type { KeyboardEvent } from 'react';
import { useStore } from '../../store';
import { remPx, spaltenBreite, useFensterbreite, useSchmal } from '../fenster';
import {
  INFO_BREITE_MAX_REM, INFO_BREITE_MIN_REM, INFO_TEILUNG_MAX, INFO_TEILUNG_MIN,
} from '../../store/types';
import { bodyIndex } from '../../data';
import { SCENES } from '../../data/scenes';
import { NIVEAUS } from '../../data/themen';
import type { Niveau } from '../../data/themen';
import { ladeMitAusweich, textVorhanden } from '../../data/texte';
import type { GeladenerText, TextKennung } from '../../data/texte';
import type { Verweis } from '../../data/verweise';
import { t } from '../i18n';
import { aktuellerText, ausweichTitel, textSchluessel } from './aktuellerText';
import { parseMarkdown, titelVon } from './markdownParser';
import { Markdown } from './Markdown';
import { Datenblock, VERWEIS_KNOPF } from './Datenblock';
import { Quellenkarten } from './Quellenkarten';
import { Literaturkarten } from './Literaturkarten';
import { zitierteArbeiten } from './zitate';
import { Griff } from './Griff';
import { verweisAusfuehren } from './verweisAusfuehren';
import { INFO_PANEL, SCHMAL_ABFRAGE, infoOffen } from './konstanten';
import { useWerkzeug } from '../werkzeug';
import { UEBERSCHRIFT_STREIFEN, UEBERSCHRIFT_TEXT } from '../ueberschrift';

// Re-Export: Bestehende Importstellen (u. a. Tests) holen die beiden
// Konstanten weiterhin von hier; die eigentliche Definition liegt aber
// importfrei in ./konstanten, damit ui/shortcuts sie nutzen kann, ohne
// diese Komponente zu importieren.
export { INFO_PANEL, SCHMAL_ABFRAGE };

/** So lange bleibt eine Quellenkarte nach einem Verweis hervorgehoben. */
const HERVORHEBUNG_MS = 1500;
/** Höchstbreite als Anteil der Fensterbreite. */
const BREITE_MAX_ANTEIL = 0.6;

interface Anzeige { schluessel: string; niveau: Niveau; sprache: 'de' | 'en'; geladen: GeladenerText | null }

/** Standort und Blickziel einer Szene als Objektverweise (Entwurf 4c §5.1). */
function Szenenkopf({ kennung, onVerweis }: { kennung: string; onVerweis: (v: Verweis) => void }): React.JSX.Element | null {
  const szene = SCENES.find((s) => s.id === kennung);
  if (szene === undefined) return null;
  const knopf = (id: string): React.JSX.Element | null => {
    const body = bodyIndex[id];
    if (body === undefined) return null;
    return (
      <button type="button" className={VERWEIS_KNOPF} data-verweis={`objekt:${id}`} onClick={() => { onVerweis({ art: 'objekt', kennung: id }); }}>
        {t(body.info.nameKey)}
      </button>
    );
  };
  return (
    <dl className="mb-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs">
      <dt className="opacity-70">{t('info.szene.ziel')}</dt>
      <dd className="m-0">{knopf(szene.targetId)}</dd>
      {szene.lookAtId !== undefined ? (
        <>
          <dt className="opacity-70">{t('info.szene.blick')}</dt>
          <dd className="m-0">{knopf(szene.lookAtId)}</dd>
        </>
      ) : null}
    </dl>
  );
}

const TAB = 'rounded-t border-b-2 px-2 py-1 text-xs';
const TAB_AKTIV = `${TAB} border-sonne font-semibold`;
const TAB_RUHIG = `${TAB} border-transparent opacity-70 hover:opacity-100`;

/**
 * Rechte Spalte (Entwurf 4c §3): Kopf mit Titel, drei Niveau-Tabs, oben
 * Datenblock und Text, unten Quellenkarten; Breiten- und Teilungsgriff.
 * Der Text wird beim Wechsel von Kennung, Niveau oder Sprache faul geladen;
 * bis dahin bleibt der vorige stehen, damit nichts flackert.
 */
export function InfoPanel(): React.JSX.Element | null {
  const language = useStore((s) => s.ui.language);
  const info = useStore((s) => s.ui.info);
  const setInfo = useStore((s) => s.setInfo);
  const setUi = useStore((s) => s.setUi);
  const panels = useStore((s) => s.ui.panels);
  const schmal = useSchmal();
  const infoBogen = useWerkzeug((s) => s.infoBogen);
  const werkzeugOffen = useWerkzeug((s) => s.offen !== null);
  const kippenInfo = useWerkzeug((s) => s.kippenInfo);
  // Kompaktmodus: offen genau dann, wenn der Infobogen gewählt ist (ui/werkzeug.ts);
  // sonst die gespeicherte Wahl mit „offen“ als Standard.
  const offen = schmal ? infoBogen : infoOffen(panels, false);
  const schluessel = useStore((s) => textSchluessel(aktuellerText(s)));
  const kennung = useMemo<TextKennung>(() => {
    const [art, rest] = schluessel.split(/:(.*)/s);
    return { art: art as TextKennung['art'], kennung: rest ?? '' };
  }, [schluessel]);

  // Ein gewähltes Thema verfällt nicht hier, sondern im Store-Abonnement
  // aus ./themaVerfall: Das Panel hängt mit der Oberfläche aus und sähe
  // Wechsel von Ziel oder Szene dann nicht.

  const [anzeige, setAnzeige] = useState<Anzeige | null>(null);
  useEffect(() => {
    let aktuell = true;
    void ladeMitAusweich(language, info.niveau, kennung)
      .then((geladen) => {
        if (aktuell) setAnzeige({ schluessel, niveau: info.niveau, sprache: language, geladen });
      })
      .catch(() => {
        // Der faule Import (import.meta.glob-Ladefunktion) kann ablehnen —
        // etwa wenn der Chunk nach einem Redeploy nicht mehr existiert oder
        // das Netz mitten im Laden abbricht. Dann gilt „kein Text" wie bei
        // einer fehlenden Datei, statt einer unbehandelten Ablehnung.
        if (aktuell) setAnzeige({ schluessel, niveau: info.niveau, sprache: language, geladen: null });
      });
    return () => { aktuell = false; };
  }, [schluessel, kennung, info.niveau, language]);

  const oben = useRef<HTMLDivElement | null>(null);
  const segmente = useRef<HTMLDivElement | null>(null);
  useEffect(() => { oben.current?.scrollTo?.(0, 0); }, [schluessel]);

  const [hervorgehoben, setHervorgehoben] = useState<string | null>(null);
  const hervorhebung = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (hervorhebung.current !== null) clearTimeout(hervorhebung.current); }, []);
  const hebeHervor = (kartenSchluessel: string): void => {
    setHervorgehoben(kartenSchluessel);
    if (hervorhebung.current !== null) clearTimeout(hervorhebung.current);
    hervorhebung.current = setTimeout(() => { setHervorgehoben(null); hervorhebung.current = null; }, HERVORHEBUNG_MS);
  };
  const onVerweis = (v: Verweis): void => { verweisAusfuehren(v, { hebeHervor }); };

  const geladen = anzeige?.geladen ?? null;
  const text = geladen?.text ?? null;
  // Literaturkarten nur zu einem echten Hochschultext, nicht zum
  // Gymnasialtext als Ersatz (Entwurf 4d §4.3). Wie der Textkörper bleiben
  // sie bis zum frischen Stand stehen.
  const arbeiten = useMemo(
    () => (geladen !== null && geladen.niveau === 'hochschule' ? zitierteArbeiten(parseMarkdown(geladen.text)) : []),
    [geladen],
  );
  /**
   * Ist der zuletzt fertig geladene Anzeigestand tatsächlich der aktuell
   * gewünschte (Kennung, Niveau und Sprache)? Solange nicht, zeigt der Kopf
   * den Ausweichtitel der NEUEN Kennung statt der (noch) geladenen
   * Überschrift der ALTEN — deterministisch und sofort, statt kurz die
   * überholte Überschrift stehen zu lassen. Der Text darunter bleibt bis
   * zum frischen Stand trotzdem unverändert (kein Flackern im Textkörper).
   */
  const frisch = anzeige !== null && anzeige.schluessel === schluessel
    && anzeige.niveau === info.niveau && anzeige.sprache === language;
  const titel = useMemo(
    () => (frisch && text !== null ? titelVon(parseMarkdown(text)) : null) ?? ausweichTitel(kennung),
    [frisch, text, kennung, language],
  );
  const body = kennung.art === 'objekt' ? bodyIndex[kennung.kennung] : undefined;
  const hinweise: string[] = [];
  // Alle drei Hinweise nur für den frischen Stand: Während eines Wechsels
  // (neue Kennung, neues Niveau oder neue Sprache) beschreibt der alte
  // Anzeigestand sonst fälschlich den neuen — etwa kurz „nicht übersetzt"
  // direkt nach einem Sprachwechsel.
  if (frisch && geladen === null) {
    // Gibt es den Text nur auf Hochschulniveau (Fachthemen, Entwurf 4d §5.4),
    // wäre „kein Text" irreführend — außer man ist selbst schon auf dem
    // Hochschul-Tab: Dort meldet ein fehlgeschlagener fauler Import sonst
    // fälschlich „nur Hochschule" (Schlussprüfung 4d-1, Befund M3). Der
    // zweite Aufruf für „de" entfällt, wenn die Sprache schon Deutsch ist.
    const nurHochschule = info.niveau !== 'hochschule'
      && (textVorhanden(language, 'hochschule', kennung) || (language !== 'de' && textVorhanden('de', 'hochschule', kennung)));
    hinweise.push(nurHochschule ? 'info.nurHochschule' : 'info.keinText');
  }
  if (frisch && geladen !== null && info.niveau === 'hochschule' && geladen.niveau !== 'hochschule') hinweise.push('info.hochschuleFolgt');
  if (frisch && geladen !== null && geladen.sprache !== language) hinweise.push('info.nichtUebersetzt');

  // Basis für die Reiter-IDs (aria-controls/aria-labelledby); die Reiter
  // selbst sind immer alle drei gerendert, daher liefert die Suche nach der
  // ID des neuen Reiters direkt nach setInfo ein vorhandenes Element (wie in
  // Kartendialog.tsx) — kein Warten auf den nächsten Render nötig.
  const reiterBasis = useId();
  const reiterId = (n: Niveau): string => `${reiterBasis}-${n}`;
  const tabpanelId = `${reiterBasis}-panel`;
  const reiterListe = useRef<HTMLDivElement | null>(null);

  const waehleNiveau = (neu: Niveau): void => {
    setInfo({ niveau: neu });
    reiterListe.current?.querySelector<HTMLElement>(`#${CSS.escape(reiterId(neu))}`)?.focus();
  };

  const tabTasten = (e: KeyboardEvent<HTMLDivElement>): void => {
    if (e.key === 'Home') {
      e.preventDefault();
      waehleNiveau(NIVEAUS[0]!);
      return;
    }
    if (e.key === 'End') {
      e.preventDefault();
      waehleNiveau(NIVEAUS[NIVEAUS.length - 1]!);
      return;
    }
    const i = NIVEAUS.indexOf(info.niveau);
    const richtung = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (richtung === 0) return;
    e.preventDefault();
    const neu = NIVEAUS[(i + richtung + NIVEAUS.length) % NIVEAUS.length];
    if (neu !== undefined) waehleNiveau(neu);
  };

  const fensterbreite = useFensterbreite();
  // Klemmung: siehe spaltenBreite in ../fenster.
  const { breite, obergrenze } = spaltenBreite(
    info.breiteRem, INFO_BREITE_MIN_REM, INFO_BREITE_MAX_REM, BREITE_MAX_ANTEIL, fensterbreite,
  );

  if (!offen) {
    // Ein offener Bogen braucht den Platz des Reiters.
    if (schmal && werkzeugOffen) return null;
    return (
      <button
        type="button"
        aria-expanded={false}
        aria-label={t('info.oeffnen')}
        onClick={() => { if (schmal) kippenInfo(); else setUi({ panels: { ...panels, [INFO_PANEL]: true } }); }}
        className="info-reiter pointer-events-auto self-start rounded-lg border border-linie bg-flaeche px-1 py-2 text-xs font-semibold text-schrift backdrop-blur-md hover:bg-white/10"
      >
        {t('panel.info')}
      </button>
    );
  }

  return (
    <aside
      aria-label={t('panel.info')}
      className={`info-panel pointer-events-auto relative flex h-full max-h-full flex-col rounded-lg border border-linie bg-flaeche text-schrift backdrop-blur-md ${schmal ? 'bogen' : ''}`}
      style={{ width: `${breite}rem` }}
    >
      {schmal ? null : (
        <Griff
          richtung="senkrecht"
          wert={breite}
          min={INFO_BREITE_MIN_REM}
          max={obergrenze}
          schritt={1}
          label={t('info.griff.breite')}
          ausVersatz={(start, dx) => start - dx / remPx()}
          onWert={(breiteRem) => { setInfo({ breiteRem }); }}
          className="absolute top-0 left-0 z-10 h-full w-2 -translate-x-1/2 rounded hover:bg-sonne/30"
        />
      )}
      <header className={`flex items-center justify-between gap-2 rounded-t-lg border-b border-linie px-3 py-2 ${UEBERSCHRIFT_STREIFEN}`}>
        <h2 className={`m-0 truncate text-sm font-semibold ${UEBERSCHRIFT_TEXT}`}>{titel}</h2>
        <button
          type="button"
          aria-expanded
          aria-label={t('info.schliessen')}
          onClick={() => { if (schmal) { kippenInfo(); } else { setUi({ panels: { ...panels, [INFO_PANEL]: false } }); } }}
          className="text-xs opacity-70 hover:opacity-100"
        >
          ▾
        </button>
      </header>
      <div ref={reiterListe} role="tablist" aria-label={t('info.niveau')} onKeyDown={tabTasten} className="flex gap-1 border-b border-linie px-3 pt-1">
        {NIVEAUS.map((n) => (
          <button
            key={n}
            id={reiterId(n)}
            type="button"
            role="tab"
            aria-selected={n === info.niveau}
            aria-controls={tabpanelId}
            tabIndex={n === info.niveau ? 0 : -1}
            onClick={() => { setInfo({ niveau: n }); }}
            className={n === info.niveau ? TAB_AKTIV : TAB_RUHIG}
          >
            {t(`info.tab.${n}`)}
          </button>
        ))}
      </div>
      <div ref={segmente} className="flex min-h-0 flex-1 flex-col">
        <div
          ref={oben}
          id={tabpanelId}
          role="tabpanel"
          aria-labelledby={reiterId(info.niveau)}
          className="min-h-0 overflow-y-auto px-3 py-2"
          style={{ flex: `${info.teilung} 1 0px` }}
        >
          {hinweise.map((h) => <p key={h} className="m-0 mb-2 text-xs text-amber-300">{t(h)}</p>)}
          {body !== undefined ? (
            <Datenblock body={body} niveau={info.niveau} onModell={() => { setInfo({ thema: 'modell' }); }} />
          ) : null}
          {kennung.art === 'szene' ? <Szenenkopf kennung={kennung.kennung} onVerweis={onVerweis} /> : null}
          {text !== null ? <Markdown text={text} onVerweis={onVerweis} titelAusblenden /> : null}
        </div>
        <Griff
          richtung="waagerecht"
          wert={info.teilung}
          min={INFO_TEILUNG_MIN}
          max={INFO_TEILUNG_MAX}
          schritt={0.05}
          label={t('info.griff.teilung')}
          ausVersatz={(start, dy) => start + dy / Math.max(segmente.current?.clientHeight ?? 600, 1)}
          onWert={(teilung) => { setInfo({ teilung }); }}
          className="h-2 shrink-0 border-y border-linie hover:bg-sonne/30"
        />
        <div className="min-h-24 overflow-y-auto px-3 py-2" style={{ flex: `${1 - info.teilung} 1 0px` }}>
          <h3 className="m-0 mb-1 text-xs font-semibold opacity-70">{t('info.quellen')}</h3>
          <Quellenkarten kennung={schluessel} hervorgehoben={hervorgehoben} />
          <Literaturkarten arbeiten={arbeiten} hervorgehoben={hervorgehoben} />
        </div>
      </div>
    </aside>
  );
}
