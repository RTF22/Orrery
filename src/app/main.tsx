import { useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import '../index.css';
import { createRenderer } from '../render/renderer';
import type { RenderContext } from '../render/renderer';
import { buildScene } from '../render/scene';
import { createPostFx } from '../render/postfx';
import { bodenGilt } from '../render/boden/blick';
import { erzeugeBodenBild } from '../render/boden/bild';
import type { BodenBildschirm } from '../render/boden/bild';
import { attachCameraInput } from '../render/camera/input';
import { startLoop } from './loop';
import { tickCinema } from './cinema';
import { useStore } from '../store';
import { t } from '../ui/i18n';
import { App as Bedienoberflaeche } from '../ui/App';
import type { QualityTier } from '../store/types';
import { QUALITY_SETTINGS } from './quality';
import { ablageHolen, nenntZiel, sitzungLesen, sitzungMerkenLesen, startJd } from '../store/persist';
import { fragmentAuswerten } from '../store/deeplink';
import { dateToJd } from '../sim/time';
import { gemerkterLink, linkMerken, linkWechselAnhaengen, nenntLink } from './linkwechsel';
import { sicherungStarten, startZustand } from './persistenz';
import { eingebettetErkennen } from './einbettung';
import { SCENES } from '../data/scenes';
import { cinemaAktiv, starteSzene, stopCinema } from '../ui/cinemaControl';
import { bodenRueckfall, starteEreignis } from '../ui/ereignisse/ablauf';
import {
  demoBahnen, demoStarten, demoLaeuft, demoTakt, demoVerbinden, demoVerwerfen, sollDemoStarten,
  vorhangSchliessen,
} from '../ui/demo/ablauf';
import { ausloeserAnhaengen } from '../ui/demo/ausloeser';
import { wenigerBewegung } from '../ui/bewegung';
import { blendeBild, blenden } from '../ui/blende';
import { fahreZu } from '../ui/kamerafahrt';
import { erstelleTippZiel } from '../ui/tippZiel';
import { eingabeVermerken, zeigerAusgeblendet } from '../ui/idle';
import { bildmitteBei } from '../ui/bildmitte';
import { useInfoKarte } from '../ui/infokarte/zustand';
import { useSteuerKarte } from '../ui/steuerkarte/zustand';
import { useInfoWahl, vorstellungLaeuft } from '../ui/info/infoWahl';
import { themaVerfallStarten } from '../ui/info/themaVerfall';
import { musikStarten } from './musik';
import { useGrafik } from '../ui/ohneGrafik';
import { ohneGrafikAbfangen } from '../ui/ohneGrafikAbbruch';
import { OhneGrafikHinweis } from '../ui/OhneGrafikHinweis';
import { steuerungTakt, tempoAendern } from '../ui/steuerung/anwenden';
import type { SteuerungUmgebung } from '../ui/steuerung/anwenden';
import { padLeserErstellen } from '../ui/steuerung/gamepad';
import { kreuzSichtbar, zeigerVonMaus } from '../ui/steuerung/kreuz';
import { Fadenkreuz } from '../ui/steuerung/Fadenkreuz';
import { tastaturAnhaengen } from '../ui/steuerung/tastatur';
import { kameraSchnittMelden, letztePose } from '../render/camera/controller';
import { TempoHinweis } from '../ui/steuerung/TempoHinweis';
import { installationAbfangen } from '../ui/infokarte/installation';
import { GestenHinweis } from '../ui/GestenHinweis';
import { gesteHinweisMelden } from '../ui/gesteMeldung';

// Chrome und Edge melden die Installierbarkeit nur einmal kurz nach dem Laden.
installationAbfangen(window);

/**
 * Einstiegspunkt der Anwendung.
 *
 * Montiert eine vollflächige Canvas für Three.js sowie ein leeres
 * Overlay-Div, das erst eine spätere Aufgabe mit der Bedienoberfläche
 * füllt. Renderer, Szene und Schleife werden hier verdrahtet. Die Kamera
 * bleibt am Ursprung (siehe renderer.ts) — ihre Blickrichtung setzt die
 * Szene pro Frame aus dem Store, siehe render/scene.ts und render/camera.ts.
 */
function App(): React.JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const overlay = overlayRef.current;
    if (canvas === null || overlay === null) return;

    let ctx: RenderContext;
    try {
      ctx = createRenderer(canvas);
    } catch (fehler) {
      // Ohne WebGL weder Szene noch Schleife; Oberfläche und Links bleiben stehen.
      console.warn('Keine 3D-Grafik:', fehler);
      ohneGrafikAbfangen();
      return;
    }
    // Nur zur Messung im Entwicklungslauf: Über window.renderer lassen sich
    // Geometrie- und Texturzahlen im Dauerlauf ablesen. Im Build fällt der
    // Zweig weg, weil import.meta.env.DEV dort konstant false ist.
    if (import.meta.env.DEV) {
      const w = window as unknown as { renderer: unknown; store: unknown; scene: unknown };
      w.renderer = ctx.renderer;
      // Und die Szene selbst: Damit lassen sich Material-Uniforms (etwa
      // uTag eines Rings) im laufenden Bild ablesen, statt sie nachzurechnen.
      w.scene = ctx.scene;
      // Ebenfalls nur zur Messung: Über window.store lässt sich jeder
      // Blickwinkel ohne Klickweg einstellen — etwa die Nachtseite eines
      // Planeten für die Prüfung der Beleuchtung.
      w.store = useStore;
    }
    const szene = buildScene(ctx, overlay, (key) => t(key));
    if (import.meta.env.DEV) {
      // Für die Abnahme der Klickflächen: Kamera und Szene ohne Klickweg
      // abfragen, dazu den Stand der Texturstufen für die Ladezeitmessung.
      Object.assign(
        window as unknown as Record<string, unknown>,
        {
          kamera: ctx.camera, szene, letztePose,
          texturStand: () => szene.texturStand(), himmelStand: () => szene.himmelStand(),
          erdkartenStand: () => szene.erdkartenStand(),
        },
      );
    }
    // Vom Boden aus gesehen ersetzt ein eigenes Bild die Szene; es entsteht beim ersten Bedarf.
    let boden: BodenBildschirm | null = null;
    let szeneAusSek = 0;
    // Der Vorhang öffnet sich erst mit geladenem Körper, bei der Erde samt ihrer
    // kleinsten Zusatzkarte. Körper ohne Karte fehlen im Stand und sind gleich bereit.
    // Vom Boden aus zählt nur das eigene Bild, die Erdkarten braucht es nicht.
    demoVerbinden((id) => (bodenGilt() ? boden?.bereit() === true : (szene.texturStand()[id] ?? 1) > 0 && (id !== 'earth' || szene.erdkartenStand() > 0)));
    // Das erste Bild zeigt gleich die Lage aus dem Store, statt aus der Ferne heranzufahren.
    kameraSchnittMelden();
    const postfx = createPostFx(ctx);
    // Ziehen dreht, Rad und Zwei-Finger-Geste zoomen; Tippen fährt zum
    // getroffenen Körper, Hover hebt ihn hervor (Entwurf Klickflächen §3.3).
    const tippZiel = erstelleTippZiel(szene.trefferBei);
    const stopInput = attachCameraInput(canvas, {
      onTipp: (x, y, art) => {
        const id = bodenGilt() ? null : tippZiel(x, y, art);
        if (id !== null) fahreZu(id);
      },
      onZeiger: (zeiger) => { zeigerVonMaus(); szene.setZeiger(zeiger); },
      // Im Flug regelt das Rad das Tempo (Entwurf Flug und Controller §4.3).
      onTempo: (faktor) => { tempoAendern(faktor); },
      // Einbettung Schritt 3: Rad oder Ein-Finger-Ziehen bewegten im iframe
      // die Seite statt der Kamera; hier wird nur der Hinweis gemeldet.
      onGestenHinweis: (art) => { gesteHinweisMelden(art); },
    });

    // Flugtasten (Entwurf Flug und Controller §4): gehalten, je Bild ausgewertet.
    const tastatur = tastaturAnhaengen(window);

    // Tastatur, Controller und Fadenkreuz je Bild (Entwurf Flug und Controller
    // §5, §6.2). Ohne sicheren Kontext oder Gamepad-API schaltet sich der Leser
    // still ab. Die Canvas füllt das Fenster; innerWidth/innerHeight erzwingen
    // anders als clientWidth keinen Layoutdurchgang je Bild.
    const steuerung: SteuerungUmgebung = {
      tasten: tastatur.stand,
      letztePose,
      pad: padLeserErstellen({ isSecureContext: window.isSecureContext, navigator }),
      leinwand: () => {
        const breite = window.innerWidth;
        const hoehe = window.innerHeight;
        const v = bildmitteBei(performance.now());
        return { breite, hoehe, mitte: { x: breite / 2 + v.x, y: hoehe / 2 + v.y } };
      },
      zeiger: (zeiger) => { szene.setZeiger(zeiger); },
      trefferBei: (x, y) => (bodenGilt() ? null : szene.trefferBei(x, y, 'pad')),
    };

    // Der Renderer meldet jede Größen- und Pixeldichteänderung; die
    // Composer-Ziele hängen sich hier an, damit sie nie hinterherhinken.
    ctx.afterResize = () => { postfx.resize(); };

    let bloomAn: boolean | null = null;
    let stufe: QualityTier | null = null;

    const stopLoop = startLoop((jd, dt) => {
      // Vor dem Kino-Takt: Ein Flug beendet das Kino im selben Bild (Entwurf
      // Flug und Controller §6.2). Die Lage ist die des zuletzt gezeigten Bildes.
      steuerungTakt(jd, dt, steuerung);
      // Vor dem Lesen des Zustands: Szene und Kamera sollen im selben Bild
      // denselben Stand sehen.
      tickCinema(dt);
      demoTakt(dt);
      szene.setBahnstaerke(demoBahnen());
      const state = useStore.getState();
      // Unter dem ausgeblendeten Mauszeiger ruht der Hover (Entwurf Klickflächen
      // §7): Sonst höben im Kino vorbeiziehende Bahnen und Monde sich hervor. Die
      // nächste Mausbewegung meldet den Zeiger über onZeiger neu.
      const amBoden = bodenGilt();
      if (zeigerAusgeblendet() || demoLaeuft() || amBoden) szene.setZeiger(null);
      const versatz = bildmitteBei(performance.now());
      ctx.setBildmitte(versatz.x, versatz.y);
      // Vom Boden aus ruht die Szene; ab und zu fragt sie nach fehlenden Texturen,
      // damit der Wechsel ins All eine fertige Erde zeigt.
      szeneAusSek = amBoden ? szeneAusSek + dt : 0;
      // Kino und Demo können das Datum dieses Bildes gerade gesetzt haben.
      if (!amBoden || szeneAusSek > 1) {
        szeneAusSek = 0;
        szene.update(state.time.jd, dt, state);
      }
      const schrift = amBoden ? 'hidden' : '';
      if (overlay.style.visibility !== schrift) overlay.style.visibility = schrift;

      // Hebt das Fadenkreuz etwas hervor, bleibt die Form des Mauszeigers, wie sie ist.
      const zeigerForm = amBoden || szene.hervorgehoben() === null || kreuzSichtbar() ? '' : 'pointer';
      if (canvas.style.cursor !== zeigerForm) canvas.style.cursor = zeigerForm;

      if (state.display.bloom !== bloomAn || state.quality.tier !== stufe) {
        bloomAn = state.display.bloom;
        stufe = state.quality.tier;
        postfx.setBloom(bloomAn, stufe);

        // Die Pixeldichte ist der wirksamste Hebel gegen eine zu niedrige
        // Bildrate — sie kostet quadratisch Füllrate. Der Renderer hält den
        // Deckel fortan auch über Monitorwechsel hinweg ein.
        ctx.setPixelRatioCap(
          QUALITY_SETTINGS[stufe === 'auto' ? 'medium' : stufe].pixelRatioCap,
        );
      }
      if (amBoden) {
        boden ??= erzeugeBodenBild(ctx.renderer, overlay, (key) => t(key));
        boden.zeichne(state, versatz, wenigerBewegung());
        if (boden.gescheitert()) bodenRueckfall();
        else if (boden.bereit()) blendeBild();
      } else {
        boden?.verbergen();
        postfx.render();
        blendeBild();
      }
    });

    return () => {
      stopLoop();
      stopInput();
      tastatur.loesen();
      boden?.dispose();
      szene.dispose();
      postfx.dispose();
      ctx.dispose();
    };
  }, []);

  return (
    <>
      <canvas
        ref={canvasRef}
        style={{ position: 'fixed', inset: 0, width: '100%', height: '100%', display: 'block' }}
      />
      <div ref={overlayRef} style={{ position: 'fixed', inset: 0, pointerEvents: 'none' }} />
      <OhneGrafikHinweis />
      <Bedienoberflaeche />
      {/* Außerhalb der Bedienoberfläche: bleibt sichtbar, wenn H sie ausblendet. */}
      <TempoHinweis />
      {/* Einbettung Schritt 3: mittig über dem Bild, unabhängig von H. */}
      <GestenHinweis />
      {/* Über der Bedienoberfläche; bleibt sichtbar, wenn H sie ausblendet. */}
      <Fadenkreuz />
    </>
  );
}

const wurzelElement = document.getElementById('root');
if (wurzelElement === null) {
  throw new Error('Wurzelelement "#root" wurde nicht gefunden.');
}

// Startzustand: Fragment vor gesicherter Sitzung vor Standard, Sprache aus
// dem Zustand oder vom Browser (app/persistenz.ts). Danach läuft die
// gedrosselte Sicherung bis zum Schließen der Seite. Der Themenverfall startet
// erst nach dem Startzustand, damit dessen Thema Sonnensystem stehen bleibt.
const ablage = ablageHolen();
// Ohne Fragment, aber mit gemerktem Link wurde ein Tab neu geladen, den ein Link
// geöffnet hat (app/linkwechsel.ts). Dann gilt die Sitzung, die seinen Stand
// trägt, sonst noch einmal der Link; eine laufende Vorstellung beginnt neu.
const gemerkt = window.location.hash === '' ? gemerkterLink(window.history) : null;
const sitzungDa = sitzungMerkenLesen(ablage) && sitzungLesen(ablage) !== null;
const hashBeimStart = gemerkt === null || (sitzungDa && !gemerkt.vorstellung) ? window.location.hash : gemerkt.hash;
// Einmal gelesen, damit beide Auswertungen denselben Zeitpunkt sehen.
const jetztJd = dateToJd(new Date());
// Dieselbe Auswertung wie in startZustand, vor dem Entfernen des Fragments
// gelesen. Ein geteilter Link zeigt sofort seinen Inhalt, ohne Demo; das gilt
// für jeden bekannten Schlüssel, auch mit ungültigem Wert.
const fragmentErgebnis = fragmentAuswerten(hashBeimStart, jetztJd);
const mitLink = nenntLink(hashBeimStart) || gemerkt !== null;
// Gültige Szenen-Kennung aus dem Fragment (Parameter `scene`).
const szeneId = fragmentErgebnis?.szeneId ?? null;
// Gültige Ereignis-Kennung (Parameter `event`); ein gültiges `scene` geht vor.
const ereignisId = fragmentErgebnis?.ereignisId ?? null;

// Einbettung (Feature Einbettung und Präsentationsmodus, Schritt 1):
// Erkennung einmal beim Start (app/einbettung.ts). Im iframe bleibt die
// gemerkte Sitzung unberührt (weder gelesen — startZustand bekommt dafür
// ablage: null — noch geschrieben — sicherungStarten entfällt ganz), die
// Oberfläche startet ausgeblendet, die Demo läuft nicht an und es spielt
// keine Musik. `p`, `date`, `body`, `scene`, `lang` und
// der Fragment-Parameter `ui=off` gelten unverändert wie außerhalb des
// iframes.
const eingebettet = eingebettetErkennen(window);
const startzustand = startZustand({
  hash: hashBeimStart,
  fragmentEntfernen: () => {
    linkMerken(
      window.history, { hash: hashBeimStart, vorstellung: szeneId !== null || ereignisId !== null },
      window.location.pathname + window.location.search,
    );
  },
  ablage: eingebettet ? null : ablage,
  navigatorLanguage: navigator.language,
  jetztJd,
});
startzustand.ui.eingebettet = eingebettet;
// Vor dem Beginn der Sicherung gelesen, die selbst eine Sitzung anlegt.
const mitSitzung = !eingebettet && sitzungMerkenLesen(ablage) && sitzungLesen(ablage) !== null;
if (eingebettet) startzustand.ui.hidden = true;
useStore.getState().replaceAll(startzustand);
if (!eingebettet) sicherungStarten(useStore, { ablage, ziel: window });
themaVerfallStarten();

let linkVergessen = (): void => undefined;
/** Nach dem Zustand eines Links: Infotext zum genannten Ziel, Szene oder Ereignis starten. */
function linkZeigen(hash: string, ergebnis: ReturnType<typeof fragmentAuswerten>): void {
  useInfoWahl.setState({ gewaehlt: nenntZiel(ergebnis?.patch ?? null) });
  // Ohne Bildschleife läuft keine Vorstellung (ein späterer Link im offenen Tab).
  if (useGrafik.getState().fehlt) return;
  if (ergebnis === null || (ergebnis.szeneId === null && ergebnis.ereignisId === null)) return;
  if (ergebnis.szeneId !== null) {
    const index = SCENES.findIndex((s) => s.id === ergebnis.szeneId);
    if (index !== -1) starteSzene(index);
  } else if (ergebnis.ereignisId !== null) {
    starteEreignis(ergebnis.ereignisId, { ausLink: true });
  }
  // Ist die Vorstellung des Links vorbei, führt ein Neuladen nicht mehr zu ihr.
  linkVergessen = useStore.subscribe((s) => {
    if (vorstellungLaeuft(s)) return;
    linkVergessen();
    linkMerken(window.history, { hash, vorstellung: false });
  });
}
linkZeigen(hashBeimStart, fragmentErgebnis);

// Ein Link im offenen Tab wirkt ohne Neuladen: Im Dunkeln der Blende gilt der
// Zustand, mit dem er auch die Seite öffnete. Sprache, Bildqualität und „Demo
// bei Ruhe“ bleiben, soweit er sie nicht nennt.
linkWechselAnhaengen(window, jetztJd, (hash) => {
  const jd = dateToJd(new Date());
  const ergebnis = fragmentAuswerten(hash, jd);
  linkVergessen();
  linkMerken(
    window.history,
    { hash, vorstellung: ergebnis !== null && (ergebnis.szeneId !== null || ergebnis.ereignisId !== null) },
    window.location.pathname + window.location.search,
  );
  eingabeVermerken();
  blenden(() => {
    const { ui, quality } = useStore.getState();
    demoVerwerfen();
    if (cinemaAktiv()) stopCinema();
    useInfoKarte.setState({ offen: false });
    useSteuerKarte.setState({ offen: false });
    const neu = startZustand({
      hash, fragmentEntfernen: () => undefined, ablage: null, navigatorLanguage: ui.language, jetztJd: jd,
    });
    neu.ui.eingebettet = eingebettet;
    neu.ui.demoBeiRuhe = ui.demoBeiRuhe;
    if (eingebettet) neu.ui.hidden = true;
    if (ergebnis?.patch?.quality === undefined) neu.quality = quality;
    useStore.getState().replaceAll(neu);
    linkZeigen(hash, ergebnis);
  });
});

// Demo nach dem Start. Mit gemerkter Sitzung führt das Aufwachen zu deren
// Ansicht zurück, sonst übernimmt der Nutzer am gezeigten Körper. Die Hörer
// hängen vor allen anderen am Fenster, damit die weckende Eingabe nichts auslöst.
ausloeserAnhaengen(window);
if (sollDemoStarten({
  an: startzustand.ui.demoBeiRuhe,
  mitLink,
  eingebettet,
  versteckt: startzustand.ui.hidden,
  wenigerBewegung: wenigerBewegung(),
  vorstellung: vorstellungLaeuft(useStore.getState()),
})) {
  // Auch mit gemerkter Sitzung zeigt die Fahrt den heutigen Himmel.
  demoStarten({ merken: mitSitzung, abJd: startJd(jetztJd) });
} else if (!wenigerBewegung()) {
  vorhangSchliessen();
}

// Musik des Betreibers (Entwurf Phase 5 §6) und eigene Klänge: ohne ein Stück
// bleibt es still. Eingebettet spielt grundsätzlich keine Musik (Feature Einbettung,
// Schritt 1). Im Entwicklungslauf liegt der Spieler für Messungen unter
// window.musik.
if (!eingebettet) {
  void musikStarten({ basis: import.meta.env.BASE_URL }).then((musik) => {
    if (import.meta.env.DEV) {
      (window as unknown as { musik: unknown }).musik = musik;
    }
  }).catch(() => { /* Ohne Musik läuft die Anwendung unverändert weiter. */ });
}

createRoot(wurzelElement).render(
  // Ohne StrictMode: Es baute die Szene im Entwicklungslauf zweimal auf, sichtbar
  // als doppeltes Laden, und Sichtprüfungen sähen anderes als der Build.
  <App />,
);
