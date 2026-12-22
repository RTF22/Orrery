import { Activity, useLayoutEffect } from 'react';
import { useStore } from '../store';
import { useSprache } from './i18n/useSprache';
import { t } from './i18n';
import { Werkzeugleiste } from './Werkzeugleiste';
import { Werkzeugfenster } from './Werkzeugfenster';
import { Suchfeld } from './Suchfeld';
import { Ecke } from './Ecke';
import { useWerkzeug } from './werkzeug';
import { useQuer, useSchmal } from './fenster';
import { Zeitleiste } from './Zeitleiste';
import { InfoPanel } from './info/InfoPanel';
import { bildmitteGeladen } from './bildmitte';
import { useInfoSpalte } from './info/spalte';
import { useShortcuts } from './shortcuts/useShortcuts';
import { oberflaecheSichtbar, useIdleHide } from './idle';
import { Minileiste, KnopfZurueck } from './Minileiste';
import { LupenHinweis } from './LupenHinweis';
import { EreignisHinweis } from './EreignisHinweis';
import { useWakeLock } from './wakeLock';
import { InfoKarte } from './infokarte/InfoKarte';
import { useInfoKarte } from './infokarte/zustand';
import { SteuerKarte } from './steuerkarte/SteuerKarte';
import { useSteuerKarte } from './steuerkarte/zustand';
import { Blende } from './BlendeFlaeche';
import { DemoHinweis, DemoVorhang } from './demo/DemoHinweis';
import { useDemoBlende } from './demo/useDemoBlende';

/**
 * Die Bedienoberfläche liegt als eigene Ebene über der Canvas. Sie lässt
 * Zeigereignisse durch (`pointer-events-none`); nur Leiste, Fenster und Panels fangen
 * sie wieder ein, damit das Ziehen der Kamera überall sonst funktioniert.
 */
export function App(): React.JSX.Element {
  // Muss vor allem anderen stehen, damit t() in diesem Durchlauf schon die
  // neue Tabelle sieht.
  useSprache();
  useShortcuts();
  const untaetig = useIdleHide();
  const schmal = useSchmal();
  const quer = useQuer();
  const versteckt = useStore((s) => s.ui.hidden);
  const eingebettet = useStore((s) => s.ui.eingebettet);
  const laeuftKino = useStore((s) => s.cinema.running);
  const infoOffen = useInfoKarte((s) => s.offen);
  const steuerOffen = useSteuerKarte((s) => s.offen);
  const karteOffen = infoOffen || steuerOffen;
  const demo = useDemoBlende();
  const bogenOffen = useWerkzeug((s) => s.infoBogen || (s.offen !== null && s.offen !== 'teilen'));
  const teilenOffen = useWerkzeug((s) => s.offen === 'teilen');
  const infoVerdecktPx = useInfoSpalte().verdecktPx;
  // Läuft nach dem Effekt des Infotexts: Seine erste Meldung gilt ohne Übergang.
  useLayoutEffect(bildmitteGeladen, []);
  // Solange der Film läuft, darf der Bildschirm nicht abschalten.
  useWakeLock(laeuftKino);

  // Im Kino-Modus verschwindet die Oberfläche nach kurzer Ruhe von selbst;
  // außerhalb bleibt sie stehen, bis H gedrückt wird. Die Info-Karte steht
  // immer an derselben Stelle im Baum (zweites Kind des Fragments), auch
  // wenn die Ebene selbst verschwindet: Sonst hängt React `InfoKarte` beim
  // Wechsel neu ein, und die Fokusrückgabe beim Schließen (InfoKarte.tsx)
  // verliert ihr Ziel, weil `ausloeser` dann aus `document.body` gelesen wird.
  const sichtbar = oberflaecheSichtbar(versteckt, laeuftKino, untaetig);
  // Im Kompaktmodus läge der Lupenhinweis auf dem Teilen-Menü, im
  // Querformat auch auf dem Bogen links, und verdeckte dessen „Schließen“.
  const hinweisVerdeckt = sichtbar && schmal && (teilenOffen || (quer && bogenOffen));

  return (
    <>
      <DemoVorhang />
      <Blende />
      {sichtbar ? (
        // In der Demo bleibt die Oberfläche eingehängt, aber versteckt: Fenster
        // und Eingaben überdauern sie, ihre Abonnements ruhen. Rollstände sichert
        // useDemoBlende. Beim Wiederzeigen laufen alle Effekte darin erneut.
        <Activity mode={demo === 'weg' ? 'hidden' : 'visible'}>
        <div
          className={`ui-ebene pointer-events-none fixed inset-0 text-schrift ${eingebettet ? 'eingebettet' : ''} ${demo === 'geht' || demo === 'kommt' ? demo : ''}`}
          inert={karteOffen || demo === 'geht'}
        >
          <div className="kopf">
            <span aria-hidden="true" className="marke">{t('app.title')}</span>
            {schmal ? null : <Suchfeld />}
          </div>
          <Werkzeugleiste />
          <div className="infospalte pointer-events-none">
            <InfoPanel />
          </div>
          <Zeitleiste />
          <Ecke />
          <Werkzeugfenster />
        </div>
        </Activity>
      ) : null}
      {/* Außerhalb der ausblendbaren UI-Ebene: Die Minileiste tritt bei
          ui.hidden gerade an deren Stelle, der Knopf zurück bleibt davon
          unabhängig immer da (Feature Einbettung, Schritt 2). Der Ruhewächter
          läuft nur einmal (siehe useIdleHide oben); die Minileiste bekommt
          seinen Rückgabewert durchgereicht statt ihn ein zweites Mal
          aufzurufen. Im Kompaktmodus liegt am unteren Rand die
          Werkzeugleiste — der Knopf zurück rückt dann darüber. */}
      <Minileiste untaetig={untaetig || demo === 'geht' || demo === 'weg'} />
      <LupenHinweis verdeckt={hinweisVerdeckt} verdecktPx={sichtbar ? infoVerdecktPx : 0} />
      {/* Mit Oberfläche nennt die Zeitleiste das Ereignis. */}
      {sichtbar ? null : <EreignisHinweis />}
      <KnopfZurueck ueberLeiste={sichtbar && schmal} />
      <DemoHinweis />
      <InfoKarte />
      <SteuerKarte />
      {/* Unsichtbar, aber für Suchmaschinen und Screenreader die Überschrift
          der Seite; index.html führt denselben Text vor dem Start. */}
      <h1 className="sr-only">{t('app.dokumenttitel')}</h1>
      <p className="sr-only">{t('app.beschreibung')}</p>
    </>
  );
}
