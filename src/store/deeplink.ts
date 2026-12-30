import { bodyIndex } from '../data';
import { ereignisZuKennung } from '../data/ereignisse';
import { SCENES } from '../data/scenes';
import { geozentrischeRichtung, richtungZuWinkeln } from '../sim/geozentrisch';
import { positionAt } from '../sim/orbit';
import { fokusAbstand } from '../sim/scale';
import type { ScaleSettings } from '../sim/scale';
import type { Body } from '../sim/types';
import { dateToJd, jdToDate, imZeitbereich } from '../sim/time';
import { ankunftsWinkel } from './ankunft';
import { DEFAULT_STATE } from './index';
import { decodePatch, encodePatch, mergePatch } from './serialize';
import { istPlain } from './pruefer';
import type { Plain } from './pruefer';
import { patchFuer, startJd } from './persist';
import type { AppState } from './types';

/**
 * Ergebnis der Fragmentauswertung. `patch` ist der zusammengesetzte Zustand
 * aus `p`, `date`, `body` und `lang`; er ist nur dann `null`, wenn kein
 * einziger der bekannten Schlüssel einen gültigen Wert trug — dann verhält
 * sich das Fragment wie ein beschädigter Link und der Aufrufer fällt auf die
 * gemerkte Sitzung zurück. `szeneId` ist die Kennung aus `scene`, wenn sie im
 * Szenenkatalog vorkommt. `ereignisId` ist die Kennung aus `event`, wenn sie
 * im Ereigniskatalog vorkommt und kein gültiges `scene` Vorrang hat.
 */
export interface FragmentErgebnis {
  patch: Plain | null;
  szeneId: string | null;
  ereignisId: string | null;
}

/**
 * Zerlegt den Fragmentinhalt (ohne führendes „#") in Schlüssel-Wert-Paare.
 * Schlüssel und Wert werden einzeln URL-dekodiert; scheitert das (kaputte
 * Prozent-Folge), bleibt der rohe Text stehen — er fällt dann ohnehin bei der
 * Feldprüfung durch. Bei doppeltem Schlüssel zählt der erste Eintrag, ein
 * Paar ohne „=" gilt als Schlüssel mit leerem Wert. Was beim Kopieren aus
 * einem Text an den Wert geraten ist (Leerzeichen, Satz- und
 * Anführungszeichen am Ende), fällt weg; kein gültiger Wert endet so. Der
 * Rückblick im Ausdruck lässt die Suche nur am Anfang eines solchen Restes
 * beginnen, sonst wüchse die Laufzeit mit dem Quadrat der Länge.
 */
function paare(inhalt: string): Map<string, string> {
  const ergebnis = new Map<string, string>();
  if (inhalt === '') return ergebnis;
  for (const teil of inhalt.split('&')) {
    if (teil === '') continue;
    const trenner = teil.indexOf('=');
    const rohSchluessel = trenner === -1 ? teil : teil.slice(0, trenner);
    const rohWert = trenner === -1 ? '' : teil.slice(trenner + 1);
    const dekodieren = (roh: string): string => {
      try {
        return decodeURIComponent(roh);
      } catch {
        return roh;
      }
    };
    const schluessel = dekodieren(rohSchluessel);
    if (!ergebnis.has(schluessel)) ergebnis.set(schluessel, dekodieren(rohWert).trim().replace(/(?<![^\w-])[^\w-]+$/, ''));
  }
  return ergebnis;
}

const DATUM = /^\d{4}-\d\d-\d\d(T\d\d:\d\dZ)?$/;

/**
 * Julianisches Datum aus `date`, oder `null` bei ungültiger Schreibweise,
 * unmöglichem Kalenderdatum oder einem Zeitpunkt außerhalb des Zeitbereichs.
 * Ohne Uhrzeit gilt 12:00 UTC.
 *
 * Ein unmögliches Datum wie „2026-02-30" oder „24:00" schriebe JavaScript
 * sonst still auf den nächsten Kalenderteil um; der Vergleich des
 * zurückgeschriebenen Datums mit der Eingabe deckt jede solche Verschiebung auf.
 */
function datumZuJd(wert: string): number | null {
  const treffer = DATUM.exec(wert);
  if (treffer === null) return null;
  const voll = treffer[1] === undefined ? `${wert}T12:00Z` : wert;
  const probe = new Date(voll);
  if (Number.isNaN(probe.getTime())) return null;
  const jd = dateToJd(probe);
  if (formatDatum(jd) !== voll) return null;
  return imZeitbereich(jd) === jd ? jd : null;
}

/**
 * Gegenstück zu `datumZuJd`: `date`-Wert für den Knopf. Sekunden und
 * Millisekunden werden **abgeschnitten, nicht gerundet** (58,9 s bleiben in
 * ihrer Minute). Auch der Minutenvergleich in `fragmentAuswerten` läuft über
 * diese Funktion, damit Schreiben und Vergleichen nie auseinanderlaufen.
 */
function formatDatum(jd: number): string {
  return `${jdToDate(jd).toISOString().slice(0, 16)}Z`;
}

/** Wirksame Maßstabseinstellung: `p` überschreibt einzelne Felder des Standards. */
function wirksamerMassstab(grundlage: Plain): ScaleSettings {
  const basis = DEFAULT_STATE.scale;
  const roh = grundlage.scale;
  return istPlain(roh) ? { ...basis, ...roh } as ScaleSettings : basis;
}

/**
 * Kamerapatch für `body`: Ziel und Modus wie beim Klick in der Körperliste
 * (ui/kamerafahrt.ts, `fahreZu`) — geheftet, kein eingefrorener Zeitpunkt,
 * Abstand nach `fokusAbstand` (sim/scale.ts, derselbe Weg wie beim Klick).
 * Ohne eigenen Blickwinkel in der Grundlage zeigt der Link wie der Klick die
 * beleuchtete Seite zum wirksamen Zeitpunkt; ein Winkel aus `p` bleibt. Ein
 * gewähltes Thema verfällt wie beim Klick.
 */
function koerperPatch(koerper: Body, massstab: ScaleSettings, jd: number, winkelVorhanden: boolean): Plain {
  const winkel = winkelVorhanden || koerper.id === 'sun'
    ? {} : ankunftsWinkel(koerper.id, jd, massstab, DEFAULT_STATE.camera.elevation);
  return {
    camera: {
      targetId: koerper.id, mode: 'attached', freezeJd: null,
      distance: fokusAbstand(koerper, massstab), ...winkel,
    },
    ui: { info: { thema: null } },
  };
}

/** Zeitpunkt eines Patches, oder `null`, wenn er keinen führt. */
function jdAus(patch: Plain): number | null {
  const zeit = patch.time;
  return istPlain(zeit) && typeof zeit.jd === 'number' ? zeit.jd : null;
}

/** Zeitpunkt, der nach dem Einlesen gilt: aus dem Patch, sonst der Standard. */
function wirksamesJd(patch: Plain): number {
  return jdAus(patch) ?? DEFAULT_STATE.time.jd;
}

/**
 * Kamerapatch für `body` im Blick von der Erde (Entwurf geozentrische Sicht
 * §4.4): der Körper wird Ziel, der Blick zeigt zu ihm; die Erde selbst ist
 * von innen nicht zu sehen, dort bleibt der Blick. Ein Thema verfällt wie
 * beim Klick.
 */
function himmelsKoerperPatch(koerper: Body, jd: number): Plain {
  const blick = koerper.id === 'earth'
    ? {}
    : { geo: richtungZuWinkeln(geozentrischeRichtung(koerper.id, bodyIndex, jd)) };
  return { camera: { targetId: koerper.id, ...blick }, ui: { info: { thema: null } } };
}

/**
 * Wertet ein URL-Fragment mit lesbaren Parametern aus (`p`, `date`, `body`,
 * `scene`, `event`, `lang`, `ui`, `view`, Reihenfolge beliebig, unbekannte Schlüssel werden
 * ignoriert). `p` ist die Grundlage; `date` und `body` überschreiben ihre
 * Felder nur, wenn sie vom Zeitpunkt bzw. Körper aus `p` abweichen — stimmen
 * sie überein, bleibt `p` maßgeblich (Kamera, Abstand, Winkel, Uhrstand samt
 * Pause), weil der Knopf (`lesbarerLink`) `date`/`body` immer als lesbares
 * Abbild desselben Zustands daneben legt. `lang` überschreibt immer. Bei
 * gültigem `scene` zählen `date` und `body` nicht, das Kino startet
 * stattdessen mit dieser Szene. Ein gültiges `event` (Kennung aus dem
 * Ereigniskatalog) startet die Ereignisansicht und verdrängt `date`, `body`
 * und `view`; ein gültiges `scene` hat vor `event` Vorrang, eine unbekannte
 * Kennung zählt nicht. `ui=off` (Präsentationsmodus, Feature
 * Einbettung Schritt 1 — nur dieser eine Wert zählt, wie bei jedem anderen
 * Schlüssel mit ungültigem Wert) setzt `ui.hidden: true` und überschreibt
 * damit ein `p`, das die Oberfläche zeigen wollte; es gilt wie `lang`
 * unabhängig von `scene` und unabhängig davon, ob die Seite in einem iframe
 * läuft. `view=geo` (nur dieser Wert zählt) öffnet den Blick von der Erde
 * (`camera.mode: 'geozentrisch'`); wie `date` und `body` zählt es nur ohne
 * gültiges `scene`, und mit einem von `p` abweichenden `body` zeigt der Blick
 * zu diesem Körper, ohne `body` und ohne Blick in `p` zur Gegensonne.
 * Liefert `null`, wenn `hash` gar kein Fragment enthält (kein „#");
 * enthält es eines, ist `patch` nur dann `null`, wenn kein einziger
 * Schlüssel einen gültigen Wert ergab. Wirft die Auswertung, gilt das
 * Fragment ebenso als ungültig: Ein Link darf den Start nie verhindern.
 *
 * `jetztJd` ist der Zeitpunkt für Fragmente ohne gültiges `p`: Er gilt, soweit
 * kein `date` ihn ersetzt, mit laufender Uhr, und macht für sich allein kein
 * Fragment gültig. Ein `p` ohne `time.jd` meint dagegen J2000, weil der Link
 * nur Abweichungen vom Standard führt. Ohne `jetztJd` bleibt es beim Standard.
 */
export function fragmentAuswerten(hash: string, jetztJd?: number): FragmentErgebnis | null {
  if (!hash.startsWith('#')) return null;
  try {
    return fragmentLesen(hash, jetztJd);
  } catch {
    return { patch: null, szeneId: null, ereignisId: null };
  }
}

function fragmentLesen(hash: string, jetztJd: number | undefined): FragmentErgebnis {
  const eintraege = paare(hash.slice(1));
  let gueltig = false;

  const pWert = eintraege.get('p');
  const patchGrundlage = pWert === undefined ? null : decodePatch(pWert);
  if (patchGrundlage !== null) gueltig = true;
  const grundlage = patchGrundlage ?? {};
  const kamera: Plain = istPlain(grundlage.camera) ? grundlage.camera : {};

  const szeneWert = eintraege.get('scene');
  const szeneId = szeneWert !== undefined && SCENES.some((s) => s.id === szeneWert) ? szeneWert : null;
  if (szeneId !== null) gueltig = true;

  const ereignisRoh = szeneId === null ? eintraege.get('event') : undefined;
  const ereignisId = ereignisRoh !== undefined && ereignisZuKennung(ereignisRoh) ? ereignisRoh : null;
  if (ereignisId !== null) gueltig = true;

  // Steht vor der Auswertung von view und body, damit die Blickrichtung zum
  // eingesetzten Zeitpunkt gehört.
  let overlay: Plain = patchGrundlage === null && jetztJd !== undefined
    ? { time: { jd: startJd(jetztJd) } }
    : {};

  if (szeneId === null && ereignisId === null) {
    // Blick von der Erde (Entwurf geozentrische Sicht §4.4): nur dieser eine Wert zählt.
    const himmel = eintraege.get('view') === 'geo';
    if (himmel) {
      overlay = mergePatch(overlay, { camera: { mode: 'geozentrisch' } });
      gueltig = true;
    }

    const datumWert = eintraege.get('date');
    const jd = datumWert === undefined ? null : datumZuJd(datumWert);
    if (jd !== null) {
      gueltig = true;
      // Der Knopf (lesbarerLink) legt date immer als auf die Minute
      // abgeschnittenen Zeitpunkt von p daneben, damit der Link auch ohne p
      // lesbar bleibt. Fällt date auf dieselbe Minute wie der Zeitpunkt aus
      // der Grundlage, bleibt p maßgeblich — auch für „paused" —, sonst
      // schnitte das abgeschnittene date die Sekunden aus dem gerade erst
      // geteilten, eigenen Link heraus.
      const basisJd = jdAus(grundlage);
      if (basisJd === null || formatDatum(basisJd) !== formatDatum(jd)) {
        overlay = mergePatch(overlay, { time: { jd, paused: true } });
      }
    }

    const koerperWert = eintraege.get('body');
    // Nur eigene Schlüssel: bodyIndex erbt von Object.prototype, sonst lieferte
    // etwa body=constructor eine Funktion statt „unbekannt".
    const koerper = koerperWert !== undefined && Object.hasOwn(bodyIndex, koerperWert)
      ? bodyIndex[koerperWert] : undefined;
    if (koerper !== undefined) {
      gueltig = true;
      // Der Knopf (lesbarerLink) nimmt body immer vom selben Zustand wie p:
      // Ist es derselbe Körper, bleiben Kamera, Abstand und Winkel
      // unangetastet aus p — sonst schnitte ein frisch berechneter
      // Fokusabstand den genauen, gerade erst geteilten Kamerastand ab
      // (dieselbe Überlegung wie bei date). Ohne einen Körper in der
      // Grundlage (kein p, oder p ohne eigenes Ziel) gilt weiter die
      // Fokus-Regel: Kamera frisch auf den Körper ausrichten.
      if (kamera.targetId !== koerper.id) {
        const jdWirksam = wirksamesJd(mergePatch(grundlage, overlay));
        const winkelVorhanden = kamera.azimuth !== undefined || kamera.elevation !== undefined;
        overlay = mergePatch(overlay, himmel
          ? himmelsKoerperPatch(koerper, jdWirksam)
          : koerperPatch(koerper, wirksamerMassstab(grundlage), jdWirksam, winkelVorhanden));
      }
    } else if (himmel) {
      // Weder body noch Blick in p: der Blick zeigt wie beim Knopf zur
      // Gegensonne (Richtung Sonne → Erde) des wirksamen Zeitpunkts.
      if (kamera.geo === undefined) {
        const jdWirksam = wirksamesJd(mergePatch(grundlage, overlay));
        overlay = mergePatch(overlay, {
          camera: { geo: richtungZuWinkeln(positionAt('earth', bodyIndex, jdWirksam)) },
        });
      }
    }
  }

  const spracheWert = eintraege.get('lang');
  if (spracheWert === 'de' || spracheWert === 'en') {
    overlay = mergePatch(overlay, { ui: { language: spracheWert } });
    gueltig = true;
  }

  // Präsentationsmodus (Feature Einbettung, Schritt 1): wie lang unabhängig
  // von scene, und wirkt auch außerhalb eines iframes (Präsentation auf
  // orrery3d.de). Der Knopf „Link kopieren" (lesbarerLink) erzeugt dieses
  // ui=off nicht — nur ein von Hand gebauter oder geteilter Link setzt es.
  const uiWert = eintraege.get('ui');
  if (uiWert === 'off') {
    overlay = mergePatch(overlay, { ui: { hidden: true } });
    gueltig = true;
  }

  if (!gueltig) return { patch: null, szeneId: null, ereignisId: null };
  return { patch: mergePatch(grundlage, overlay), szeneId, ereignisId };
}

/**
 * Lesbarer Link für den Knopf „Link kopieren": `date` (aktueller Zeitpunkt,
 * auf die Minute abgeschnitten), `view=geo` (nur im Blick von der Erde), `body` (nur, wenn ein Körper
 * ausgewählt ist — dasselbe Feld, das `fragmentAuswerten` beim Einlesen setzt:
 * `camera.mode === 'attached'` oder `'geozentrisch'`, Kennung aus `camera.targetId`) und `p`
 * (bisheriger Link-Patch, Profil `link`, unverändert). Die Reihenfolge macht
 * den Link von vorn nach hinten lesbar (Zeitpunkt, Körper, genauer Zustand);
 * beim Einlesen ist sie gleichgültig.
 */
export function lesbarerLink(state: AppState, ort: { origin: string; pathname: string }): string {
  const teile = [`date=${formatDatum(state.time.jd)}`];
  if (state.camera.mode === 'geozentrisch') teile.push('view=geo');
  if (state.camera.mode === 'attached' || state.camera.mode === 'geozentrisch') {
    teile.push(`body=${state.camera.targetId}`);
  }
  teile.push(`p=${encodePatch(patchFuer(state, 'link'))}`);
  return `${ort.origin}${ort.pathname}#${teile.join('&')}`;
}

/**
 * Feste Adresse für den Knopf „Einbetten" (Feature Einbettung, Schritt 4) —
 * dieselbe Zieladresse wie ZIEL in ui/Minileiste.tsx (Knopf zurück), hier mit
 * vollem Schema, weil sie als `src` in fremdes HTML eingesetzt wird.
 */
const EINBETT_ORT = { origin: 'https://orrery3d.de', pathname: '/' };

/**
 * Maskiert die vier Zeichen, die in einem HTML-Attributwert nicht roh stehen
 * dürfen. `&` zuerst, sonst maskierte diese Funktion ihre eigene Ausgabe der
 * anderen drei Ersetzungen ein zweites Mal.
 */
function htmlAttributMaskieren(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/**
 * Fertiger iframe-Code der aktuellen Ansicht für den Knopf „Einbetten"
 * (Feature Einbettung, Schritt 4): `SRC` entsteht wie beim Knopf zurück
 * (`lesbarerLink`, feste Adresse orrery3d.de, Pfad „/"); `titel` liefert der
 * Aufrufer bereits in der aktuellen App-Sprache übersetzt — diese Funktion
 * bleibt wie der Rest von `store/` sprachfrei. Beide Werte werden für den
 * Attributwert maskiert (`&`, `"`, `<`, `>`).
 */
export function einbettCode(state: AppState, titel: string): string {
  const src = htmlAttributMaskieren(lesbarerLink(state, EINBETT_ORT));
  const titelMaskiert = htmlAttributMaskieren(titel);
  return `<iframe src="${src}" width="800" height="450" style="max-width:100%;border:0" `
    + `allow="fullscreen" loading="lazy" title="${titelMaskiert}"></iframe>`;
}
