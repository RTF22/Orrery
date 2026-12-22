import {
  useEffect, useId, useMemo, useRef, useState,
} from 'react';
import type { CSSProperties, KeyboardEvent } from 'react';
import { useStore } from '../../store';
import { remPx, useQuer, useSchmal } from '../fenster';
import { INFO_BREITE_MIN_REM } from '../../store/types';
import { bodyIndex } from '../../data';
import { SCENES } from '../../data/scenes';
import { NIVEAUS } from '../../data/themen';
import type { Niveau } from '../../data/themen';
import { ladeMitAusweich, textVorhanden } from '../../data/texte';
import type { GeladenerText } from '../../data/texte';
import type { Verweis } from '../../data/verweise';
import { t } from '../i18n';
import { wahlKnopf, WAHL } from '../stil';
import { Symbol } from '../Symbol';
import { useBildmitte } from '../bildmitte';
import { aktuellerText, ausweichTitel, textSchluessel } from './aktuellerText';
import { parseMarkdown, titelVon } from './markdownParser';
import { Markdown } from './Markdown';
import { Datenblock, VERWEIS_KNOPF } from './Datenblock';
import { Quellenkarten } from './Quellenkarten';
import { Literaturkarten } from './Literaturkarten';
import { quellenFuer } from '../../data/quellen';
import { zitierteArbeiten } from './zitate';
import { Griff } from './Griff';
import { verweisAusfuehren } from './verweisAusfuehren';
import { kennungAus } from './kennung';
import { infoSchliessen } from './infoWahl';
import { useFokusWunsch } from './useFokusWunsch';
import { useInfoSpalte } from './spalte';

/** So lange bleibt eine Quellenkarte nach einem Verweis hervorgehoben. */
const HERVORHEBUNG_MS = 1500;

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
    <dl className="m-0 grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-1">
      <dt className="text-[12.5px] text-leise">{t('info.szene.ziel')}</dt>
      <dd className="m-0">{knopf(szene.targetId)}</dd>
      {szene.lookAtId !== undefined ? (
        <>
          <dt className="text-[12.5px] text-leise">{t('info.szene.blick')}</dt>
          <dd className="m-0">{knopf(szene.lookAtId)}</dd>
        </>
      ) : null}
    </dl>
  );
}

/**
 * Infotext: rechte Spalte mit Breitengriff, im Kompaktmodus ein Bogen. Kopf
 * mit Farbstreifen des Körpers und Titel, darunter Kennzahlen, drei Stufen,
 * Text und zugeklappt Quellen und Literatur. Ob er offen ist, sagt
 * useInfoSpalte (./spalte); solange er steht, rückt das Bild in die freie
 * Fläche (ui/bildmitte.ts).
 * Der Text wird beim Wechsel von Kennung, Niveau oder Sprache faul geladen;
 * bis dahin bleibt der vorige stehen, damit nichts flackert.
 */
export function InfoPanel(): React.JSX.Element | null {
  const language = useStore((s) => s.ui.language);
  const info = useStore((s) => s.ui.info);
  const setInfo = useStore((s) => s.setInfo);
  const schmal = useSchmal();
  const quer = useQuer();
  const { offen, breite, obergrenze } = useInfoSpalte();
  const schluessel = useStore((s) => textSchluessel(aktuellerText(s)));
  const kennung = useMemo(() => kennungAus(schluessel), [schluessel]);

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

  const panel = useRef<HTMLElement>(null);
  useFokusWunsch('text', panel, offen);
  // Im Kino bleibt das Bild, wie die Szene es rahmt; die Oberfläche kommt und
  // geht dort mit jeder Eingabe.
  const kino = useStore((s) => s.cinema.running || s.camera.mode === 'cinema');
  useBildmitte(panel, !offen || kino ? null : !schmal ? 'rechts' : quer ? 'links' : 'unten');

  const oben = useRef<HTMLDivElement | null>(null);
  const quellen = useMemo(() => quellenFuer(schluessel, language).length, [schluessel, language]);
  const [aufgeklappt, setAufgeklappt] = useState({ quelle: false, literatur: false });
  // Nur bei neuem Text: Nach der Demo laufen die Effekte erneut (App.tsx).
  const letzterSchluessel = useRef<string | null>(null);
  useEffect(() => {
    if (letzterSchluessel.current === schluessel) return;
    letzterSchluessel.current = schluessel;
    oben.current?.scrollTo?.(0, 0);
    setAufgeklappt({ quelle: false, literatur: false });
  }, [schluessel]);

  const [hervorgehoben, setHervorgehoben] = useState<string | null>(null);
  const hervorhebung = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (hervorhebung.current !== null) clearTimeout(hervorhebung.current);
    // In der Demo bleibt das Panel erhalten; ohne Uhr endete die Hervorhebung nie.
    setHervorgehoben(null);
  }, []);
  const hebeHervor = (kartenSchluessel: string): void => {
    // Im selben Durchlauf: Die Karte scrollt erst ins Bild, wenn sie aufgeklappt ist.
    const art = kartenSchluessel.startsWith('literatur:') ? 'literatur' : 'quelle';
    setAufgeklappt((a) => ({ ...a, [art]: true }));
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

  if (!offen) return null;

  const klappe = (art: 'quelle' | 'literatur', titelKey: string, anzahl: number, inhalt: React.JSX.Element): React.JSX.Element => (
    <details open={aufgeklappt[art]} onToggle={(e) => { const auf = e.currentTarget.open; setAufgeklappt((a) => (a[art] === auf ? a : { ...a, [art]: auf })); }}>
      <summary>{`${t(titelKey)} (${anzahl})`}</summary>
      <div className="pb-3">{inhalt}</div>
    </details>
  );

  return (
    <aside
      ref={panel}
      tabIndex={-1}
      aria-label={t('info.text')}
      className={`info-panel glas pointer-events-auto relative text-schrift ${schmal ? 'bogen' : ''}`}
      style={{ width: `${breite}rem`, '--koerperfarbe': body?.appearance.color ?? 'var(--color-sonne)' } as CSSProperties}
    >
      {schmal ? null : (
        <Griff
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
      {/* Eigene Hülle: Sie schneidet den Streifen an den runden Ecken ab, aber nicht den Griff. */}
      <div className="flex h-full flex-col overflow-hidden rounded-[inherit]">
        <div aria-hidden="true" className="info-streifen" />
        <header className="flex items-start justify-between gap-2 pt-2.5 pr-2 pb-1.5 pl-5">
          <h2 className={`m-0 min-w-0 pt-0.5 leading-tight font-light wrap-break-word hyphens-auto ${schmal ? 'text-xl' : 'text-[23px]'}`}>{titel}</h2>
          <button
            type="button"
            aria-label={t('info.schliessen')}
            title={`${t('info.schliessen')} (I)`}
            onClick={infoSchliessen}
            className="grid size-9 flex-none place-items-center rounded-lg text-leise hover:bg-white/10 hover:text-schrift"
          >
            <Symbol name="schliessen" />
          </button>
        </header>
        {/* Mit dem Klick hinein erhält der Rollbereich selbst den Fokus; so wirken die Pfeiltasten. */}
        <div ref={oben} tabIndex={-1} className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 pt-1 pb-5">
          {body !== undefined ? (
            <Datenblock body={body} niveau={info.niveau} onModell={() => { onVerweis({ art: 'thema', kennung: 'modell' }); }} />
          ) : null}
          {kennung.art === 'szene' ? <Szenenkopf kennung={kennung.kennung} onVerweis={onVerweis} /> : null}
          <div ref={reiterListe} role="tablist" aria-label={t('info.niveau')} onKeyDown={tabTasten} className={WAHL}>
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
                className={wahlKnopf(n === info.niveau)}
              >
                {t(`info.tab.${n}`)}
              </button>
            ))}
          </div>
          <div id={tabpanelId} role="tabpanel" aria-labelledby={reiterId(info.niveau)}>
            {hinweise.map((h) => <p key={h} className="m-0 mb-2 text-[13px] text-amber-300">{t(h)}</p>)}
            {text !== null ? <Markdown text={text} onVerweis={onVerweis} titelAusblenden /> : null}
          </div>
          <div>
            {klappe('quelle', 'info.quellen', quellen, <Quellenkarten kennung={schluessel} hervorgehoben={hervorgehoben} />)}
            {arbeiten.length === 0 ? null
              : klappe('literatur', 'quelle.art.literatur', arbeiten.length, <Literaturkarten arbeiten={arbeiten} hervorgehoben={hervorgehoben} />)}
          </div>
        </div>
      </div>
    </aside>
  );
}
