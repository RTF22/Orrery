import * as THREE from 'three';
import type { RenderContext } from './renderer';
import type { AppState } from '../store/types';
import { createBodyViews } from './bodies';
import { createAtmosphaeren } from './atmosphaeren';
import { createRingViews } from './rings';
import { createBeltViews } from './belts';
import { createOrbitLines } from './orbits';
import { erzeugeSystemradien, fremdFaktor, FREMD_TREFFER_AB } from './bahnverlauf';
import type { Systemradien } from './bahnverlauf';
import { createStarfield, sternfeldPixeldichte } from './starfield';
import { msaaProbenFuer } from './postfx';
import { createHimmelsLinien } from './himmelslinien';
import { createLichtpunkte, fernrohrGewinn, zeigtLichtpunkt } from './lichtpunkte';
import { createSonnenschein } from './sonnenschein';
import { scheinbareHelligkeit } from '../sim/helligkeit';
import { szeneFreigeben } from './freigeben';
import { createLabelOverlay, apparentRadiusPixels } from './labels';
import type { LabelEintrag } from './labels';
import { createCameraController } from './camera/controller';
import { HIMMEL_FOV_MIN_GRAD } from '../store/types';
import { himmelsansicht, dargestellterMassstab } from '../store/himmelsansicht';
import { createExposureMeter } from './exposure';
import type { LightingSettings } from './lighting';
import { scaledPositionAt } from '../sim/scale';
import { bodies, bodyIndex } from '../data/index';
import { erzeugeZentrallinie } from './zentrallinie';
import { erzeugeFinsternisgebiet } from './finsternisgebiet';
import { erzeugeErdoberflaeche } from './erdoberflaeche';
import { AU_KM } from '../sim/orbit';
import { kmToUnits, worldToRender } from './units';
import { findeTreffer, projiziereZug, FANG_PX } from './treffer';
import type { Bahnzug, Kandidaten, Zeigerart } from './treffer';
import { TEXTUREN } from '../data/texturen';
import { erzeugeKtx2Lader, erzeugeTexturSteuerung, obergrenzeFuer, type TexturBedarf } from './texturen';
import { createMilchstrasse } from './milchstrasse';
import { MILCHSTRASSE_STUFEN } from '../data/milchstrasse';

/**
 * Abstand der Erde von der Sonne in Render-Einheiten — der Fixpunkt der
 * Abstandskompression (siehe compressDistance in sim/scale.ts), also bei
 * jedem Maßstabs-Preset identisch.
 */
const AU_EINHEITEN = kmToUnits(AU_KM);

/**
 * Zielsignatur — sie bleibt bis Task 15 unverändert. Die Szene holt sich
 * Maßstab, Sichtbarkeiten und Kameramodus selbst aus dem übergebenen
 * Zustand, statt mit jedem Task einen weiteren Parameter zu bekommen.
 */
export interface SceneHandle {
  update: (jd: number, dt: number, state: AppState) => void;
  dispose: () => void;
  /** Zeigerposition für die Hover-Hervorhebung; flüchtig, nicht im Store (Entwurf Klickflächen §3.3). */
  setZeiger: (zeiger: { x: number; y: number; art: Zeigerart } | null) => void;
  /** Körper unter dem Zeiger aus dem zuletzt berechneten Bild, oder null. */
  hervorgehoben: () => string | null;
  /** Trefferprüfung gegen die Kandidaten des zuletzt berechneten Bildes, für Tippen/Klick. */
  trefferBei: (x: number, y: number, art: Zeigerart) => string | null;
  /** Faktor 0 bis 1 auf die Deckkraft der Bahnlinien; flüchtig, nicht im Store. Bei 0 sind sie weder zu sehen noch zu treffen. */
  setBahnstaerke: (faktor: number) => void;
  /** Geladene Texturbreite je Körper, für Messungen (window.texturStand im DEV-Build). */
  texturStand: () => Record<string, number>;
  /** Geladene Breite der Himmelskarte, 0 = noch keine (window.himmelStand im DEV-Build). */
  himmelStand: () => number;
  /** Geladene Breite der Zusatzkarte der Erde, 0 = noch keine (window.erdkartenStand im DEV-Build). */
  erdkartenStand: () => number;
}

/**
 * Baut die Szene auf: die Körper-Meshes (Task 10) sowie ein Punktlicht an
 * der Sonnenposition, das die Planeten beleuchtet.
 */
export function buildScene(
  ctx: RenderContext,
  overlay: HTMLElement,
  name: (key: string) => string,
): SceneHandle {
  // Die Ringe zuerst: Der Körper-Shader sampelt für den Ringschatten die
  // Textur, die die Ringscheibe selbst zeichnet, und bekommt sie hier als
  // Abfrage gereicht (siehe RingViews.ringTextur).
  const ringe = createRingViews(ctx.scene);
  const finsternisgebiet = erzeugeFinsternisgebiet(bodyIndex);
  // Der Lader bleibt in einer eigenen Konstante, damit dispose() ihn (und
  // seinen Worker-Pool) beim Szenenabbau freigeben kann.
  const texturLader = erzeugeKtx2Lader(ctx.renderer);
  const erdoberflaeche = erzeugeErdoberflaeche(texturLader);
  const koerper = createBodyViews(
    ctx.scene, (id) => ringe.ringTextur(id), finsternisgebiet.uniforms, erdoberflaeche.uniforms,
  );
  // Eigene Netze neben den Körpern: Beschriftung, Trefferscheiben und
  // Texturbedarf rechnen weiter nur mit den Körpern selbst.
  const atmosphaeren = createAtmosphaeren(ctx.scene, (id) => koerper.schattenUniforms(id));

  // Texturstufen (Entwurf Phase 5 §5.4): Start mit der ersten Stufe jedes
  // Körpers, danach Nachladen nach dargestelltem Durchmesser.
  const texturen = erzeugeTexturSteuerung(
    texturLader, TEXTUREN,
    (id, textur, breite) => koerper.setzeTextur(id, textur, breite),
  );
  texturen.start();
  /** Bildhöhe in Gerätepixeln. */
  const geraeteHoehe = (): number => overlay.clientHeight * ctx.renderer.getPixelRatio();
  const texturBedarf = (): TexturBedarf[] => {
    const hoehePx = geraeteHoehe();
    const bedarf: TexturBedarf[] = [];
    for (const [id, mesh] of koerper.meshes) {
      if (!mesh.visible) continue;
      bedarf.push({
        id,
        durchmesserPx: 2 * apparentRadiusPixels(mesh.scale.x, mesh.position.length(), ctx.camera.fov, hoehePx),
      });
    }
    return bedarf;
  };

  const guertel = createBeltViews(ctx.scene);
  const bahnen = createOrbitLines(ctx.scene);
  // Himmelshintergrund (Entwurf Phase 6 §4): derselbe Lader wie die Körper,
  // geladen erst, wenn deren Stufen ruhen.
  const milchstrasse = createMilchstrasse(ctx.scene, texturLader, MILCHSTRASSE_STUFEN);
  // Einmalig aufgebaut: Sterne stehen fest auf einer sehr großen Kugel um den
  // Ursprung und werden — anders als Körper und Bahnen — nie pro Frame neu
  // positioniert (siehe Kommentar in starfield.ts).
  const sternfeld = createStarfield(ctx.scene);
  // Linien der Himmelsansicht; außerhalb unsichtbar, szeneFreigeben räumt sie mit ab.
  const himmelsLinien = createHimmelsLinien(ctx.scene);
  const lichtpunkte = createLichtpunkte(ctx.scene);
  const sonnenschein = createSonnenschein(ctx.scene);
  const zentrallinie = erzeugeZentrallinie(bodyIndex);

  // Beschriftungen und Ersatzglyphen liegen als HTML über der Canvas.
  const labels = createLabelOverlay(overlay, name);

  const licht = new THREE.PointLight(0xffffff, 1, 0, 2);
  ctx.scene.add(licht);

  // Kameramodi, Dämpfung und Blickrichtung liegen vollständig im Controller;
  // die Szene braucht davon nur die Position (siehe camera/controller.ts).
  const kamera = createCameraController(ctx.camera);

  // Die Kamera belichtet auf das Ziel (exposure.ts): Der Faktor geht auf die
  // Bestrahlungsstärke — Punktlicht, Körper, Ringe — und bewusst nicht auf
  // das Tonemapping. Sonne, Sterne, Bahnlinien und Bloom hängen nicht an
  // brightness und bleiben deshalb unverändert.
  const belichtung = createExposureMeter();

  // Hover (Entwurf Klickflächen §3.3): flüchtig, nicht im Store.
  let zeiger: { x: number; y: number; art: Zeigerart } | null = null;
  let hover: string | null = null;
  const blick = new THREE.Matrix4();
  const bahnPuffer = new Map<string, Float64Array>();

  /** Radien, nach denen die Bahnen zuletzt zurücktraten; null in der Himmelsansicht (alle voll). */
  let bahnradien: Systemradien | null = null;

  /**
   * Kandidaten des zuletzt berechneten Bildes; Bahnen aus den gezeichneten
   * Puffern, ohne die vor einem großen Körper weit zurückgetretenen.
   */
  const kandidaten = (): Kandidaten => {
    blick.multiplyMatrices(ctx.camera.projectionMatrix, ctx.camera.matrixWorldInverse);
    const zuege: Bahnzug[] = [];
    for (const [id, linie] of bahnen.lines) {
      if (!linie.visible) continue;
      if (bahnradien !== null && fremdFaktor(bahnradien.fremdRadius(id)) < FREMD_TREFFER_AB) continue;
      const attr = linie.geometry.getAttribute('position');
      let ziel = bahnPuffer.get(id);
      if (ziel === undefined) {
        ziel = new Float64Array(attr.count * 2);
        bahnPuffer.set(id, ziel);
      }
      projiziereZug(attr.array, attr.count, blick, overlay.clientWidth, overlay.clientHeight, ziel);
      zuege.push({ id, punkte: ziel });
    }
    return { scheiben: labels.trefferScheiben(), namen: labels.namensRechtecke(), bahnen: zuege };
  };

  const systemradien = erzeugeSystemradien();
  /** Scheinbare Radien der sichtbaren Körper in diesem Bild, unabhängig von der Blickrichtung. */
  const messeSystemradien = (): void => {
    const hoehePx = overlay.clientHeight;
    systemradien.leeren();
    for (const [id, mesh] of koerper.meshes) {
      if (!mesh.visible) continue;
      systemradien.melde(
        id, apparentRadiusPixels(mesh.scale.x, mesh.position.length(), ctx.camera.fov, hoehePx),
      );
    }
  };

  return {
    update(jd, dt, state) {
      // Himmelsansicht (Entwurf geozentrische Sicht §3, §10): gezeichnet wird
      // nie direkt mit dem eingestellten Maßstab, sondern mit dem
      // dargestellten (Test render/massstab.test.ts); die Erde bleibt
      // ungezeichnet, Bahnlinien bis auf die Mondbahn aus.
      const himmel = himmelsansicht(state);
      const massstab = dargestellterMassstab(state);

      // Die Kamera selbst bleibt konstruktionsbedingt im Ursprung (siehe
      // renderer.ts) — bewegt wird die Welt relativ zu dieser gedachten
      // Kameraposition in Kilometern.
      const { x, y, z } = kamera.update(state, jd, dt, massstab);
      const cameraKm = new THREE.Vector3(x, y, z);
      // Im Fernrohr (enger, als sich der Himmel von Hand zoomen lässt) lägen
      // Hilfslinien und Namen quer über der Planetenscheibe.
      const fernrohr = himmel && ctx.camera.fov < HIMMEL_FOV_MIN_GRAD;

      // lookAt setzt nur die Quaternion; die Blickmatrix erneuert sonst erst der
      // Renderer. Overlay und Trefferprüfung projizieren aber schon hier.
      ctx.camera.updateMatrixWorld();

      const exposure = belichtung.update(state, jd, dt);
      const belichtet: LightingSettings = {
        ...state.display, brightness: state.display.brightness * exposure,
      };

      himmelsLinien.update(himmel && !fernrohr, jd, state.display);

      // Vor den Körpern, damit Wolkenblende und Albedofaktor im selben Bild
      // zusammenpassen; die Größe der Erde stammt aus dem vorigen Bild.
      const obergrenze = obergrenzeFuer(state.quality.tier, ctx.renderer.capabilities.maxTextureSize);
      const erde = koerper.meshes.get('earth');
      erdoberflaeche.update({
        durchmesserPx: erde === undefined || !erde.visible || erde.position.lengthSq() === 0 ? 0
          : 2 * apparentRadiusPixels(erde.scale.x, erde.position.length(), ctx.camera.fov, geraeteHoehe()),
        obergrenze, startFertig: texturen.startFertig(), wolken: state.display.wolken, dt,
      });

      koerper.update(jd, massstab, cameraKm, state.visible, belichtet, state.display.shadows, himmel ? 'earth' : null, himmel);
      koerper.passeFeinheitAn(ctx.camera.fov, geraeteHoehe());
      atmosphaeren.update(
        jd, massstab, koerper.meshes, belichtet, ctx.camera.fov, overlay.clientHeight,
      );

      // Die momentane Bahnellipse je Bild — ohne Kepler-Löser, siehe orbits.ts.
      // In der Himmelsansicht bleibt nur die Mondbahn: Vom Erdmittelpunkt aus
      // ist sie der Weg des Mondes am Himmel, ein Großkreis nahe der Ekliptik
      // (Entwurf §11.1). Die Planetenbahnen lägen quer über den Himmel.
      // Erst nach den Körpern: Wie weit fremde Bahnen zurücktreten, hängt an der
      // Größe der Körper in diesem Bild, nicht am gewählten Ziel — so bleibt die
      // Stärke bei Zielwechsel und Flugbeginn stetig.
      messeSystemradien();
      bahnradien = himmel ? null : systemradien;
      bahnen.update(
        cameraKm, state.visible, state.display.orbits && !fernrohr, jd, massstab, hover, himmel ? 'moon' : null,
        bahnradien,
      );
      sonnenschein.update(himmel, koerper.meshes.get('sun'));
      zentrallinie.update(jd, state.ui.zentrallinie, koerper.meshes.get('earth'));
      finsternisgebiet.update(jd, state.ui.zentrallinie);

      texturen.pruefe(performance.now(), texturBedarf, state.camera.targetId, obergrenze);
      milchstrasse.update(state.display.milchstrasse, obergrenze, texturen.ruhig());

      // Das Licht sitzt an der (kamerarelativen) Sonnenposition.
      const sonnenpositionKm = scaledPositionAt('sun', bodyIndex, jd, massstab);
      const lichtRender = worldToRender(sonnenpositionKm, cameraKm);
      licht.position.set(lichtRender.x, lichtRender.y, lichtRender.z);

      // Ringe bekommen dieselben Argumente wie die Körper, dazu die
      // kamerarelative Sonnenposition für die Vorwärtsstreuung (siehe
      // rings.ts) — dasselbe Punktlicht, das gerade eben positioniert wurde.
      ringe.update(
        jd, massstab, cameraKm, state.visible, belichtet,
        new THREE.Vector3(lichtRender.x, lichtRender.y, lichtRender.z),
        state.display.shadows,
      );

      // Die Gürtel rechnen ihre Bahnen im Vertex-Shader (belts.ts) und
      // brauchen deshalb nur den Kompressionsexponenten, nicht den ganzen
      // Maßstab: Größen gibt es bei Punkten keine. Die Pixeldichte kommt
      // vom Renderer, damit ein Teilchen auf jedem Bildschirm gleich groß
      // erscheint.
      const dichte = ctx.renderer.getPixelRatio();
      const proben = msaaProbenFuer(state.quality.tier);
      guertel.update(
        jd, massstab.distanceExponent, cameraKm, state.quality.tier,
        state.display.belts, belichtet, dichte, proben,
      );
      sternfeldPixeldichte(sternfeld, dichte, proben);

      // Kalibrierung: Bei 1 AE Abstand vom Licht soll die Bestrahlungsstärke
      // exakt die belichtete Helligkeit betragen — `brightness` mal
      // Zielbelichtung, siehe exposure.ts — unabhängig vom gewählten
      // Abfallexponenten. Ohne diesen Faktor wäre „Helligkeit 1" von der
      // Render-Einheit (1 Einheit = 1000 km) abhängig: bei physikalisch
      // korrektem quadratischem Abfall und Planetenabständen in der
      // Größenordnung 10^5 Render-Einheiten bliebe jeder Körper mit
      // Helligkeit 1 vollständig unbeleuchtet.
      licht.intensity = belichtet.brightness * AU_EINHEITEN ** belichtet.lightFalloff;
      licht.decay = belichtet.lightFalloff;

      // Die Meshes tragen die fertige kamerarelative Position und den
      // skalierten Radius bereits — das Overlay rechnet nichts doppelt.
      const eintraege: LabelEintrag[] = bodies.flatMap((body) => {
        const mesh = koerper.meshes.get(body.id);
        if (mesh === undefined) return [];
        return [{
          id: body.id,
          nameKey: body.info.nameKey,
          farbe: body.appearance.color,
          renderPos: { x: mesh.position.x, y: mesh.position.y, z: mesh.position.z },
          radiusUnits: mesh.scale.x,
          sichtbar: mesh.visible,
          istMond: body.kind === 'moon',
          istStern: body.kind === 'star',
        }];
      });
      // Lichtpunkte der Himmelsansicht (Entwurf §11.2): Größe nach scheinbarer
      // Helligkeit; das Kästchen „Markierungen“ schaltet sie wie die Glyphen.
      const hoehe = overlay.clientHeight;
      const punkte = lichtpunkte.update(state.display.markers && himmel, himmel
        ? bodies.flatMap((body) => {
          const mesh = koerper.meshes.get(body.id);
          if (mesh === undefined) return [];
          const p = mesh.position;
          return [{
            id: body.id, kind: body.kind, renderPos: { x: p.x, y: p.y, z: p.z },
            farbe: body.appearance.color,
            radiusPixel: apparentRadiusPixels(mesh.scale.x, p.length(), ctx.camera.fov, hoehe),
            m: zeigtLichtpunkt(body.id, body.kind, 0) ? scheinbareHelligkeit(body.id, bodyIndex, jd) : null,
            sichtbar: mesh.visible,
          }];
        })
        : [], fernrohrGewinn(ctx.camera.fov));
      for (const e of eintraege) {
        const px = punkte.get(e.id);
        if (px !== undefined) e.lichtpunktPx = px;
      }
      // Die Kennung kommt aus dem Store, die Namen aus dem Auflöser (t() in
      // app/main.tsx, gespiegelt durch useSprache). Beide folgen demselben
      // Store-Schreibvorgang; Reacts Commit läuft als Microtask und damit
      // vor dem nächsten Animationsframe, sodass Kennung und Tabelle hier
      // nie auseinanderlaufen.
      labels.update(
        eintraege, ctx.camera, state.display.labels && !fernrohr, state.display.markers, state.ui.language, hover, himmel,
      );

      // Treffer erst nach dem Projizieren; die Hervorhebung folgt im nächsten
      // Bild — ein Bild Versatz ist nicht zu sehen.
      hover = zeiger === null ? null : findeTreffer(zeiger, kandidaten(), FANG_PX[zeiger.art]);
    },
    dispose() {
      // Spät eintreffende Ladungen dürfen die verwaiste Szene danach nicht
      // mehr anfassen (koerper.setzeTextur) — beenden() greift, bevor der
      // Lader selbst seinen Worker-Pool schließt.
      texturen.beenden();
      milchstrasse.dispose();
      erdoberflaeche.dispose();
      texturLader.freigeben();
      labels.dispose();
      ringe.dispose();
      guertel.dispose();
      zentrallinie.dispose();
      finsternisgebiet.dispose();
      koerper.dispose();
      // Bahnlinien, Sternfeld und Licht haben kein eigenes dispose, die Körper
      // geben selbst nur ihre Kugeln frei:
      // Ohne diesen Schritt bliebe bei jedem Hot Reload und unter StrictMode
      // eine Kopie samt Texturen bis 8192 px im Grafikspeicher.
      szeneFreigeben(ctx.scene);
    },
    setZeiger(neu) {
      zeiger = neu;
      if (neu === null) hover = null;
    },
    hervorgehoben: () => hover,
    trefferBei: (x, y, art) => findeTreffer({ x, y }, kandidaten(), FANG_PX[art]),
    setBahnstaerke: (faktor) => bahnen.setStaerke(faktor),
    texturStand: () => texturen.stand(),
    himmelStand: () => milchstrasse.stand(),
    erdkartenStand: () => erdoberflaeche.stand(),
  };
}
