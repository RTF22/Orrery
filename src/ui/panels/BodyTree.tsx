import { useState } from 'react';
import { useStore } from '../../store';
import { bodies } from '../../data/index';
import type { Body } from '../../sim/types';
import { t } from '../i18n';
import { fahreZu, fahreZuSystem } from '../kamerafahrt';
import { istSchmal } from '../info/konstanten';
import { useWerkzeug } from '../werkzeug';
import { sucheKoerper } from '../suche';
import { Symbol } from '../Symbol';

/** Kennung der Sammelzeile „Zwergplaneten" — kein Körper des Katalogs. */
export const ZWERGPLANETEN_ZWEIG = 'dwarfs';

/**
 * Eine Zeile des Objektbaums. `body` ist `null` bei einer Sammelzeile ohne
 * eigenen Körper (derzeit nur der Zweig „Zwergplaneten").
 */
export interface TreeNode { id: string; nameKey: string; body: Body | null; children: TreeNode[] }

/**
 * Baut die Ebene unter der Wurzel „Sonnensystem": Sonne, Planeten in
 * Katalogreihenfolge, danach der Zweig mit den Zwergplaneten. In den Daten
 * hängen Planeten und Zwergplaneten an der Sonne (`parent: 'sun'`); der Baum
 * stellt sie bewusst neben die Sonne. Monde bleiben unter ihrem Körper.
 */
export function buildTree(liste: Body[]): TreeNode[] {
  const knoten = new Map<string, TreeNode>(
    liste.map((body) => [body.id, { id: body.id, nameKey: body.info.nameKey, body, children: [] }]),
  );
  const ebene: TreeNode[] = [];
  const zwerge: TreeNode[] = [];
  for (const body of liste) {
    const k = knoten.get(body.id);
    if (k === undefined) continue;
    if (body.parent === null) {
      ebene.push(k);
      continue;
    }
    const eltern = knoten.get(body.parent);
    // Kinder des Zentralgestirns rücken auf dessen Ebene.
    if (eltern?.body?.parent === null) (body.kind === 'dwarf' ? zwerge : ebene).push(k);
    else eltern?.children.push(k);
  }
  if (zwerge.length > 0) {
    ebene.push({ id: ZWERGPLANETEN_ZWEIG, nameKey: 'tree.dwarfs', body: null, children: zwerge });
  }
  return ebene;
}

/** Kennungen aller Körper einer Zeile und der Zeilen darunter. */
export function koerperImZweig(knoten: TreeNode): string[] {
  const ergebnis: string[] = [];
  const sammeln = (k: TreeNode): void => {
    if (k.body !== null) ergebnis.push(k.body.id);
    k.children.forEach(sammeln);
  };
  sammeln(knoten);
  return ergebnis;
}

/** Die Zeile einer Kennung samt den Zeilen darunter. */
function zeileVon(id: string, liste: TreeNode[] = buildTree(bodies)): TreeNode | undefined {
  for (const k of liste) {
    const treffer = k.id === id ? k : zeileVon(id, k.children);
    if (treffer !== undefined) return treffer;
  }
  return undefined;
}

/**
 * Sammelt die Körper, deren Sichtbarkeit eine Zeile mit umschaltet — entlang
 * des angezeigten Baums, nicht entlang `parent`: Die Sonne umfasst nur sich
 * selbst, der Zweig „Zwergplaneten" alle Zwergplaneten samt Monden. Der Store
 * kennt nur einzelne Körper, die Kaskade ist reine Baumlogik und lebt
 * deshalb hier statt im Store.
 */
export function kaskadierendeSichtbarkeit(id: string): string[] {
  const start = zeileVon(id);
  return start === undefined ? [] : koerperImZweig(start);
}

/** Im Kompaktmodus gibt die Wahl eines Ziels das Bild frei. */
function bildFreigeben(): void {
  if (istSchmal()) useWerkzeug.getState().schliessen();
}

const NEBENKNOPF = 'grid h-9 w-8 flex-none place-items-center rounded-lg text-leise hover:bg-white/5 hover:text-schrift pointer-coarse:size-11';
const NAMENSKNOPF = 'flex min-h-9 min-w-0 flex-1 items-center gap-2.5 rounded-lg py-1 pr-2 text-left pointer-coarse:min-h-11';

function KlappKnopf({ name, aufgeklappt, umschalten }: {
  name: string; aufgeklappt: boolean; umschalten: () => void;
}): React.JSX.Element {
  return (
    <button
      type="button"
      aria-expanded={aufgeklappt}
      aria-label={`${name} ${aufgeklappt ? t('tree.collapse') : t('tree.expand')}`}
      onClick={umschalten}
      className={NEBENKNOPF}
    >
      <span aria-hidden="true">{aufgeklappt ? '▾' : '▸'}</span>
    </button>
  );
}

/** `allein`: Treffer der Suche, ohne die Zeilen darunter. */
function Zeile({ knoten, tiefe, allein = false }: { knoten: TreeNode; tiefe: number; allein?: boolean }): React.JSX.Element {
  const ziel = useStore((s) => s.camera.targetId);
  const ids = koerperImZweig(knoten);
  // Eine Körperzeile folgt ihrem eigenen Zustand, eine Sammelzeile gilt als
  // ausgeblendet, sobald alle Körper darin ausgeblendet sind.
  const versteckt = useStore((s) => (knoten.body === null
    ? ids.every((id) => s.visible[id] === false)
    : s.visible[knoten.body.id] === false));
  const toggleVisible = useStore((s) => s.toggleVisible);
  // Der Klappzustand lebt bewusst in useState statt im Store: Anders als
  // `visible` würde er sonst das geteilte URL-Fragment bei jedem Auf- und
  // Zuklappen vergrößern (siehe die Begründung bei `toggleVisible` in
  // store/index.ts), obwohl er rein lokale Darstellung ist. Alle Zeilen
  // starten zugeklappt.
  const [aufgeklappt, setAufgeklappt] = useState(false);
  const hatKinder = !allein && knoten.children.length > 0;
  const umschalten = (): void => { setAufgeklappt((v) => !v); };

  const name = t(knoten.nameKey);

  // Blendet mit der Zeile auch alle Körper darunter aus bzw. wieder ein.
  // Zielzustand ist das Gegenteil des aktuellen Zustands dieser Zeile — jeder
  // Körper wird nur dann umgeschaltet, wenn er davon abweicht. So kippt
  // nicht die Hälfte der Monde in die falsche Richtung, falls einzelne zuvor
  // schon individuell aus- oder eingeblendet worden waren.
  //
  // Bewusste Einschränkung: Das gilt nur für die Ausblend-Richtung. Beim
  // Wiedereinblenden werden ausnahmslos alle Körper darunter sichtbar — auch
  // einer, der vorher einzeln ausgeblendet war, verliert dabei seine
  // Einzelauswahl. Beispiel: Europa wird für sich ausgeblendet, danach
  // Jupiter aus- und wieder eingeblendet — Europa ist danach wieder da.
  // Akzeptiert, weil eine Kaskade, die pro Körper den vorherigen Einzelzustand
  // merkt, einen zusätzlichen Zustand bräuchte, den `visible` (siehe
  // store/index.ts) gerade bewusst nicht führt.
  const sichtbarkeitKaskadieren = (): void => {
    const zielVersteckt = !versteckt;
    const aktuelleSichtbarkeit = useStore.getState().visible;
    ids.forEach((id) => {
      const istVersteckt = aktuelleSichtbarkeit[id] === false;
      if (istVersteckt !== zielVersteckt) toggleVisible(id);
    });
  };

  const { body } = knoten;
  const gewaehlt = body !== null && ziel === body.id;
  const einzug = { paddingLeft: `${8 + tiefe * 25}px` };
  const farbe = versteckt && !gewaehlt ? 'text-leise' : '';

  return (
    <>
      <li className="flex items-center">
        {body === null ? (
          // Eine Sammelzeile hat kein Kameraziel; ihr Name klappt sie auf und zu.
          <button
            type="button"
            aria-expanded={aufgeklappt}
            onClick={umschalten}
            style={einzug}
            className={`${NAMENSKNOPF} hover:bg-white/5 ${farbe}`}
          >
            {name}
          </button>
        ) : (
          <button
            type="button"
            title={t('tree.focus')}
            aria-pressed={gewaehlt}
            onClick={() => { bildFreigeben(); fahreZu(body.id); }}
            style={einzug}
            className={`${NAMENSKNOPF} ${gewaehlt ? 'bg-sonne-matt text-sonne' : `hover:bg-white/5 ${farbe}`}`}
          >
            <span
              aria-hidden="true"
              className={`flex-none rounded-full shadow-[inset_-3px_-2px_4px_rgb(0_0_0/.5)] ${tiefe > 0 ? 'size-[7px]' : 'size-[11px]'}`}
              style={{ backgroundColor: body.appearance.color }}
            />
            <span className="min-w-0">{name}</span>
          </button>
        )}
        {hatKinder ? <KlappKnopf name={name} aufgeklappt={aufgeklappt} umschalten={umschalten} /> : null}
        <button
          type="button"
          role="switch"
          aria-checked={!versteckt}
          aria-label={`${name} ${t('tree.show')}`}
          title={`${name} ${t('tree.show')}`}
          onClick={sichtbarkeitKaskadieren}
          className={NEBENKNOPF}
        >
          <Symbol name={versteckt ? 'augeZu' : 'auge'} />
        </button>
      </li>
      {hatKinder && aufgeklappt ? knoten.children.map((kind) => (
        <Zeile key={kind.id} knoten={kind} tiefe={tiefe + 1} />
      )) : null}
    </>
  );
}

/** Liste der Körper; mit einer Eingabe im Suchfeld nur die Treffer. */
export function BodyTree(): React.JSX.Element {
  const suche = useWerkzeug((s) => s.suche);
  const gefiltert = suche.trim() !== '';
  const treffer = sucheKoerper(suche).map((id) => zeileVon(id)).filter((k) => k !== undefined);
  return (
    <div>
      {/* Steht immer da, damit Vorlesehilfen den späteren Inhalt melden. */}
      <p role="status" className="m-0 px-2 text-leise">
        {gefiltert && treffer.length === 0 ? t('suche.keinTreffer') : null}
        {gefiltert && treffer.length > 0 ? (
          <span className="sr-only">{`${treffer.length} ${t(treffer.length === 1 ? 'suche.treffer1' : 'suche.treffer')}`}</span>
        ) : null}
      </p>
      {gefiltert ? (
        <ul className="m-0 flex list-none flex-col p-0">
          {treffer.map((k) => <Zeile key={k.id} knoten={k} tiefe={0} allein />)}
        </ul>
      ) : null}
      {/* Nur verborgen, nicht entfernt: Aufgeklapptes übersteht die Suche. */}
      <ul hidden={gefiltert} className={gefiltert ? undefined : 'm-0 flex list-none flex-col p-0'}>
        {/* Ohne Auge: Alles auf einmal auszublenden ergibt keine brauchbare Ansicht. */}
        <li className="flex">
          <button
            type="button"
            title={t('tree.focusSystem')}
            onClick={() => { bildFreigeben(); fahreZuSystem(); }}
            style={{ paddingLeft: 8 }}
            className={`${NAMENSKNOPF} hover:bg-white/5`}
          >
            <span aria-hidden="true" className="size-[11px] flex-none rounded-full bg-[conic-gradient(#ffc36b,#5d7fd6,#ffc36b)]" />
            <span>{t('tree.solarSystem')}</span>
          </button>
        </li>
        {buildTree(bodies).map((knoten) => <Zeile key={knoten.id} knoten={knoten} tiefe={0} />)}
      </ul>
    </div>
  );
}
