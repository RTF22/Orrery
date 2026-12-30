import * as THREE from 'three';
import type { Vec3 } from '../sim/types';
import type { Rechteck, Scheibe } from './treffer';

/** Unterhalb dieser projizierten Größe braucht ein Körper eine Ersatzglyphe. */
export const MARKER_MIN_PIXEL = 3;

/**
 * Scheinbarer Radius in Bildschirmpixeln.
 * Die Bildhöhe entspricht 2 * tan(fov/2) * Abstand in Weltgrößen.
 */
export function apparentRadiusPixels(
  radiusUnits: number, abstandUnits: number, fovGrad: number, hoehePixel: number,
): number {
  const sichtbareHoehe = 2 * Math.tan((fovGrad * Math.PI / 180) / 2) * Math.max(abstandUnits, 1e-9);
  return (radiusUnits / sichtbareHoehe) * hoehePixel;
}

/** Scheibenradius eines Körpernetzes in Pixeln; die Kamera steht im Ursprung. */
export function scheibenRadiusPx(mesh: THREE.Mesh, fovGrad: number, hoehePx: number): number {
  return apparentRadiusPixels(mesh.scale.x, mesh.position.length(), fovGrad, hoehePx);
}

export const needsMarker = (radiusPixel: number): boolean => radiusPixel < MARKER_MIN_PIXEL;

/**
 * Zweite, höhere Schwelle nur für Monde (siehe zeigeLabel unten). Ab 35
 * Katalogkörpern reicht die Markerschwelle allein nicht mehr: Ein Mond wird
 * bei ihr schon als echte Kugel statt als Ersatzglyphe gezeichnet, ist dabei
 * aber noch viel zu klein, um seinen Namen von den Nachbarmonden im selben
 * System (Jupiter, Saturn) unterscheidbar zu machen.
 *
 * Herleitung von 8: Solange die Kamera nah am Mutterplaneten bleibt (der
 * Mondabstand vernachlässigbar gegen die Kameraentfernung ist), skaliert
 * sim/scale.ts Mondbahn UND Mondradius mit demselben sizeScale-Faktor — der
 * scheinbare Mondradius in Pixeln steht damit in einem von der Kamera-
 * entfernung UNABHÄNGIGEN Verhältnis zum scheinbaren Planetenradius, nämlich
 * schlicht (physischer Mondradius / physischer Planetenradius). Für Jupiters
 * kleinsten Galileischen Mond gilt Europa/Jupiter = 1560,8 km / 69911 km =
 * 0,02233 (radiusKm aus data/bodies/europa via jupiter-monde.ts bzw.
 * jupiter.ts). Bei Schwelle 8 bekommt Europa sein Label also erst, sobald
 * Jupiter selbst auf rund 8 / 0,02233 ≈ 358 Pixel angewachsen ist — eine
 * echte Nahaufnahme (bei 1080 Pixel Bildhöhe knapp ein Drittel davon), keine
 * Systemschau. Gegenprobe mit dem tatsächlichen Code (targetFor +
 * apparentRadiusPixels, DEFAULT_STATE, Epoche J2000): Bei der Standard-
 * Startkamera (camera.distance = 8e8 km, Ziel Sonne) misst Jupiter dort nur
 * rund 8,1 Pixel, jeder der vier Galileischen Monde 0,17 bis 0,30 Pixel —
 * zwei Größenordnungen unter dieser Schwelle und damit sicher ausgeblendet.
 * MARKER_MIN_PIXEL (3) allein wäre hier zu niedrig: Bei Jupiter ≈ 134 Pixel
 * wäre die Ersatzglyphe längst durch die echte Kugel ersetzt, während
 * Europas Name noch elf weitere Verdopplungen der Jupitergröße bräuchte.
 */
export const LABEL_MIN_PIXEL_MOND = 8;

/**
 * Textbeschriftung zeigen? Planeten, Zwergplaneten und die Sonne behalten
 * ihr Label unabhängig von ihrer Bildschirmgröße (siehe Spec-Abschnitt
 * „Beschriftungen"). Ein Mond bekommt seines erst ab LABEL_MIN_PIXEL_MOND —
 * sonst überfüllen bei 35 Katalogkörpern allein die Mondnamen des Jupiter-
 * und Saturnsystems die Systemschau.
 */
export function zeigeLabel(radiusPixel: number, istMond: boolean): boolean {
  if (!istMond) return true;
  return radiusPixel > LABEL_MIN_PIXEL_MOND;
}

/** Bildschirmkoordinaten; null, wenn der Punkt hinter der Kamera liegt. */
export function projectToScreen(
  renderPos: Vec3, camera: THREE.PerspectiveCamera, breite: number, hoehe: number,
): { x: number; y: number; tiefe: number } | null {
  const v = new THREE.Vector3(renderPos.x, renderPos.y, renderPos.z).project(camera);
  if (v.z > 1) return null;
  return { x: (v.x * 0.5 + 0.5) * breite, y: (-v.y * 0.5 + 0.5) * hoehe, tiefe: v.z };
}

/** Ab diesem Scheibenradius steht der Name nicht mehr neben, sondern unter dem Körper. */
export const NAME_UNTER_AB_PX = 14;
/** Luft zwischen Scheibenrand und Name. */
export const NAME_ABSTAND_PX = 6;
/** Für den Namen freigehaltene Höhe. */
export const NAME_HOEHE_PX = 20;

export interface NameLage { x: number; y: number; art: 'neben' | 'unter' | 'ueber' }

/**
 * Anker des Namens zur Scheibe um `p`. Bei „neben“ ist es der Körper selbst,
 * sonst die Oberkante des waagerecht zentrierten Namens: unter dem Rand, ohne
 * Platz dort darüber. Ohne Platz auf beiden Seiten entfällt der Name (null),
 * mit `immer` steht er am unteren Bildrand.
 */
export function nameLage(
  p: { x: number; y: number }, radiusPx: number, hoehe: number, immer: boolean,
): NameLage | null {
  if (radiusPx < NAME_UNTER_AB_PX) return { x: p.x, y: p.y, art: 'neben' };
  const unter = p.y + radiusPx + NAME_ABSTAND_PX;
  if (unter + NAME_HOEHE_PX <= hoehe) return { x: p.x, y: unter, art: 'unter' };
  const ueber = p.y - radiusPx - NAME_ABSTAND_PX - NAME_HOEHE_PX;
  if (ueber >= 0) return { x: p.x, y: ueber, art: 'ueber' };
  return immer ? { x: p.x, y: hoehe - NAME_ABSTAND_PX - NAME_HOEHE_PX, art: 'unter' } : null;
}

/** Kugel eines Körpers, kamerarelativ in Render-Einheiten. */
export interface Kugel { id: string; mitte: Vec3; radius: number }

/** Sinus des halben Öffnungswinkels, unter dem die Kugel erscheint; Maß ihrer Scheibe. */
const scheibenmass = (k: Kugel): number => k.radius / Math.hypot(k.mitte.x, k.mitte.y, k.mitte.z);

/**
 * Steht `p` von der Kamera (im Ursprung) aus hinter einer anderen Kugel als der
 * von `id`? Kugeln, in denen die Kamera steht, zählen nicht. Steht `id` selbst
 * in der Liste, verdeckt ihn nur eine Kugel mit größerer Scheibe: Ein kleiner
 * Mond vor der Planetenmitte nimmt dem Planeten nicht den Namen.
 */
export function istVerdeckt(p: Vec3, id: string, scheiben: readonly Kugel[]): boolean {
  const laenge = Math.hypot(p.x, p.y, p.z);
  const selbst = scheiben.find((k) => k.id === id);
  const eigenesMass = selbst === undefined ? 0 : scheibenmass(selbst);
  return scheiben.some((k) => {
    if (k.id === id || scheibenmass(k) <= eigenesMass) return false;
    const m = k.mitte;
    const abstand2 = m.x * m.x + m.y * m.y + m.z * m.z;
    const radius2 = k.radius * k.radius;
    if (abstand2 <= radius2) return false;
    // Länge entlang des Strahls bis zum Fußpunkt der Kugelmitte und Abstand² von ihm.
    const fuss = (m.x * p.x + m.y * p.y + m.z * p.z) / laenge;
    const quer2 = abstand2 - fuss * fuss;
    if (quer2 >= radius2) return false;
    const eintritt = fuss - Math.sqrt(radius2 - quer2);
    return eintritt > 0 && eintritt < laenge;
  });
}

/** Ein Körper, so wie ihn das Overlay braucht — ohne Three.js-Begriffe. */
export interface LabelEintrag {
  id: string;
  nameKey: string;
  farbe: string;
  /** Position relativ zur Kamera, in Render-Einheiten. */
  renderPos: Vec3;
  radiusUnits: number;
  sichtbar: boolean;
  /**
   * Für die Mond-Schwelle in zeigeLabel (LABEL_MIN_PIXEL_MOND) UND als
   * Rangkriterium in der Kollisionsauflösung von update() — Sonne, Planeten
   * und Zwergplaneten (istMond === false) vor Monden, die Sonne (istStern) zuerst. Kein eigenes
   * Rang-Feld: body.kind kennt zwar vier Klassen (star/planet/moon/dwarf),
   * aber die Schwelle braucht nur die binäre Unterscheidung
   * Mond/Nicht-Mond. Ein zusätzliches Feld würde exakt dieselbe Tatsache ein
   * zweites Mal tragen — zwei Quellen, die auseinanderlaufen könnten, für
   * eine Information, die dieses eine Flag bereits vollständig abbildet.
   */
  istMond: boolean;
  /** Die Sonne: steht im Rang vor den Planeten, sonst nähme ihr ein näherer Merkur Namen und Punkt. */
  istStern?: boolean;
  /**
   * Durchmesser des Lichtpunkts in Pixeln (Himmelsansicht, Entwurf §11.2). Ist
   * er gesetzt, entfällt die Ersatzglyphe; Treffer und Platz nehmen seinen
   * Radius.
   */
  lichtpunktPx?: number;
}

export interface LabelOverlay {
  update(
    eintraege: readonly LabelEintrag[],
    camera: THREE.PerspectiveCamera,
    zeigeLabels: boolean,
    zeigeMarker: boolean,
    /**
     * Kennung der Sprache, in der die Namen gerade gelten; ändert sie sich,
     * werden alle vorhandenen Einträge über den Auflöser neu beschriftet.
     */
    sprache: string,
    /** Körper unter dem Zeiger: wird zuerst gesetzt und zeigt seinen Namen immer. */
    hervorgehoben?: string | null,
    /** Himmelsansicht: Alle Namen bleiben neben ihrem Körper. */
    himmel?: boolean,
  ): void;
  /** Namensrechtecke des letzten update, CSS-Pixel relativ zum Overlay. */
  namensRechtecke(): readonly Rechteck[];
  /** Scheiben aller sichtbaren, unverdeckten Körper vor der Kamera aus dem letzten update. */
  trefferScheiben(): readonly Scheibe[];
  dispose(): void;
}

/** Halber Platzbedarf einer Beschriftung — grob, aber für die Kollision genug. */
const LABEL_HALB_BREITE = 44;
const LABEL_HALB_HOEHE = 9;

function ueberlappt(
  a: { x: number; y: number }, b: { x: number; y: number },
): boolean {
  return Math.abs(a.x - b.x) < LABEL_HALB_BREITE * 2
    && Math.abs(a.y - b.y) < LABEL_HALB_HOEHE * 2;
}

/**
 * Beschriftungen und Marker als HTML-Overlay statt als Textur: Die Schrift
 * bleibt bei jedem Zoom scharf, und die Größe folgt der Systemschrift des
 * Betrachters statt einer festen Pixelgröße.
 */
export function createLabelOverlay(
  container: HTMLElement,
  name: (key: string) => string,
): LabelOverlay {
  const wurzel = document.createElement('div');
  wurzel.className = 'label-overlay';
  container.appendChild(wurzel);

  const knoten = new Map<
    string,
    {
      wrapper: HTMLElement; glyphe: HTMLElement; text: HTMLElement; nameKey: string;
      versatz: { dx: number; dy: number; breite: number; hoehe: number } | null;
      messSchluessel: string;
    }
  >();
  /** Zuletzt beschriftete Sprache; null vor dem ersten update(). */
  let beschriftetIn: string | null = null;
  let rechtecke: Rechteck[] = [];
  let scheiben: Scheibe[] = [];

  const hole = (eintrag: LabelEintrag) => {
    const vorhanden = knoten.get(eintrag.id);
    if (vorhanden !== undefined) return vorhanden;

    const wrapper = document.createElement('div');
    wrapper.className = 'koerper-label';
    const glyphe = document.createElement('span');
    glyphe.className = 'koerper-glyphe';
    glyphe.style.backgroundColor = eintrag.farbe;
    const text = document.createElement('span');
    text.className = 'koerper-name';
    text.textContent = name(eintrag.nameKey);
    wrapper.append(glyphe, text);
    wurzel.appendChild(wrapper);

    const neu = {
      wrapper, glyphe, text, nameKey: eintrag.nameKey, versatz: null, messSchluessel: '',
    };
    knoten.set(eintrag.id, neu);
    return neu;
  };

  return {
    update(eintraege, camera, zeigeLabels, zeigeMarker, sprache, hervorgehoben = null, himmel = false) {
      // Sprachwechsel: Neu angelegte Einträge werden ohnehin über name()
      // beschriftet (siehe hole oben); hier geht es nur um bereits
      // vorhandene Knoten, deren textContent sonst in der alten Sprache
      // stehen bliebe.
      if (sprache !== beschriftetIn) {
        beschriftetIn = sprache;
        for (const k of knoten.values()) k.text.textContent = name(k.nameKey);
      }

      const breite = wurzel.clientWidth;
      const hoehe = wurzel.clientHeight;

      // Verdecken können nur Körper, deren Scheibe groß genug ist, dass der
      // Name unter ihnen steht. In der Himmelsansicht bleibt alles beschriftet.
      const verdecker: Kugel[] = himmel ? [] : eintraege.flatMap((e) => {
        if (!e.sichtbar) return [];
        const abstand = Math.hypot(e.renderPos.x, e.renderPos.y, e.renderPos.z);
        return apparentRadiusPixels(e.radiusUnits, abstand, camera.fov, hoehe) < NAME_UNTER_AB_PX
          ? []
          : [{ id: e.id, mitte: e.renderPos, radius: e.radiusUnits }];
      });

      // Erst alles projizieren, dann zweistufig sortiert platzieren: zuerst
      // nach Rang (Sonne vor Planeten und Zwergplaneten, diese vor Monden), erst
      // INNERHALB desselben Rangs weiter nach Tiefe. Reine Tiefensortierung
      // würde Planet und Mond gleichrangig behandeln — zieht ein Mond vor
      // seinem Planeten vorbei, ist er der vordere und verdrängt dessen
      // Beschriftung, zieht er dahinter, kommt sie zurück. Bei kurzen
      // Umlaufzeiten (Io, Phobos) mehrmals pro Sekunde im Zeitraffer — genau
      // das gemeldete Flackern. Mit dem Rang zuerst gewinnt die
      // Planetenbeschriftung unabhängig davon, wer gerade näher steht; „bei
      // Überlappung gewinnt der vordere Körper" gilt damit nur noch
      // INNERHALB derselben Rangstufe (Planet gegen Planet, Mond gegen Mond).
      const kandidaten = eintraege.flatMap((eintrag) => {
        if (!eintrag.sichtbar) return [];
        const p = projectToScreen(eintrag.renderPos, camera, breite, hoehe);
        if (p === null) return [];
        const abstand = Math.hypot(eintrag.renderPos.x, eintrag.renderPos.y, eintrag.renderPos.z);
        const radiusPixel = apparentRadiusPixels(eintrag.radiusUnits, abstand, camera.fov, hoehe);
        // Aus der Nähe reicht der Umriss einer Kugel weiter als die lineare
        // Näherung; der Name richtet sich nach dem Umriss.
        const sinus = Math.min(eintrag.radiusUnits / Math.max(abstand, 1e-9), 0.99);
        const randPixel = radiusPixel / Math.sqrt(1 - sinus * sinus);
        // Maßgeblich ist die Körpermitte: ein Wechsel je Durchgang. Ein
        // verdeckter Körper entfällt ganz, unter dem Zeiger bleibt sein Name.
        const verborgen = istVerdeckt(eintrag.renderPos, eintrag.id, verdecker);
        if (verborgen && eintrag.id !== hervorgehoben) return [];
        return [{ eintrag, p, radiusPixel, randPixel, verborgen }];
      });
      const rang = (e: LabelEintrag): 0 | 1 | 2 => (e.istStern ? 0 : e.istMond ? 2 : 1);
      kandidaten.sort((a, b) => {
        // Der Körper unter dem Zeiger wird zuerst gesetzt (Entwurf Klickflächen §7).
        if (a.eintrag.id === hervorgehoben) return -1;
        if (b.eintrag.id === hervorgehoben) return 1;
        const rangUnterschied = rang(a.eintrag) - rang(b.eintrag);
        if (rangUnterschied !== 0) return rangUnterschied;
        return a.p.tiefe - b.p.tiefe;
      });

      scheiben = kandidaten.filter((k) => !k.verborgen).map(({ eintrag, p, radiusPixel }) => {
        // Genau dann Glyphenscheibe, wenn die Ersatzglyphe den Radius anhebt.
        // In der Himmelsansicht übernimmt der Lichtpunkt (lichtpunkte.ts) die
        // Rolle der Glyphe.
        const punktPx = eintrag.lichtpunktPx ?? 0;
        const glyphe = punktPx === 0 && zeigeMarker && needsMarker(radiusPixel);
        return {
          id: eintrag.id, x: p.x, y: p.y, tiefe: p.tiefe, istMond: eintrag.istMond, glyphe,
          radiusPx: punktPx > 0
            ? Math.max(radiusPixel, punktPx / 2)
            : glyphe ? Math.max(radiusPixel, MARKER_MIN_PIXEL) : radiusPixel,
        };
      });
      rechtecke = [];

      // Jeder belegte Platz merkt sich zusätzlich, ob er eine Beschriftung
      // trägt oder nur eine Ersatzglyphe (Marker-Punkt für einen zu kleinen
      // Körper). Eine bloße Glyphe ist visuell ein kleiner Punkt — sie soll
      // keiner Beschriftung ihren Platz streitig machen können, sonst könnte
      // ein winziger Mondmarker weiterhin ein Planetenlabel verdecken, auch
      // wenn der Rang das jetzt eigentlich verhindert (z. B. zwei Monde
      // desselben Rangs). Zwei Glyphen weichen sich weiterhin gegenseitig
      // aus, und eine Beschriftung blockiert weiterhin auch eine bloße
      // Glyphe (ein Punkt mitten im Namen eines anderen Körpers wäre
      // ebenfalls unschön) — nur die eine Richtung „Glyphe verdrängt Text"
      // wird hier ausgeschlossen.
      const platziert: { x: number; y: number; hatText: boolean }[] = [];
      const gezeigt = new Set<string>();

      for (const { eintrag, p, radiusPixel, randPixel, verborgen } of kandidaten) {
        // Die Glyphe ersetzt den Körper erst, wenn er zu klein zum Treffen ist.
        const punktPx = eintrag.lichtpunktPx ?? 0;
        const brauchtGlyphe = !verborgen && punktPx === 0 && zeigeMarker && needsMarker(radiusPixel);
        // Die Mondschwelle greift VOR der Kollisionsauflösung: Ein zu kleiner
        // Mond belegt gar keinen Platz und tritt keinem anderen Label seinen
        // Platz ab. Der Körper unter dem Zeiger zeigt seinen Namen immer,
        // auch unterhalb der Schwelle und ohne eingeschaltete Beschriftungen.
        const istHervorgehoben = eintrag.id === hervorgehoben;
        const willText = istHervorgehoben || (zeigeLabels && zeigeLabel(radiusPixel, eintrag.istMond));
        const lage = willText && !himmel && punktPx === 0
          ? nameLage(p, randPixel, hoehe, istHervorgehoben)
          : { x: p.x, y: p.y, art: 'neben' as const };
        const zeigtText = willText && lage !== null;

        // Ohne Text oder neben dem Körper ist der Anker der Körper selbst;
        // eine Glyphe gibt es nur weit unter NAME_UNTER_AB_PX.
        const anker = lage ?? { x: p.x, y: p.y, art: 'neben' as const };
        // Verglichen wird die Lage des Textes: Zentriert steht er halb links vom
        // Anker und unter ihm, daneben beginnt er rechts vom Körper auf dessen Höhe.
        const ort = anker.art === 'neben'
          ? { x: p.x, y: p.y }
          : { x: anker.x - LABEL_HALB_BREITE, y: anker.y + NAME_HOEHE_PX / 2 };
        const belegt = zeigtText ? platziert.filter((q) => q.hatText) : platziert;
        const kollidiert = belegt.some((q) => ueberlappt(q, ort));
        // Steht der Name abseits oder entfällt er, bleibt die Scheibenmitte
        // trotzdem belegt: Glyphen und Mondnamen gehören nicht auf die Scheibe.
        if (lage === null || lage.art !== 'neben') platziert.push({ x: p.x, y: p.y, hatText: true });
        if (kollidiert || (!zeigtText && !brauchtGlyphe && punktPx === 0)) continue;

        const el = hole(eintrag);
        el.wrapper.style.transform = `translate(${anker.x}px, ${anker.y}px)`;
        el.wrapper.classList.toggle('zentriert', anker.art !== 'neben');
        el.wrapper.hidden = false;
        el.glyphe.hidden = !brauchtGlyphe;
        el.text.hidden = !zeigtText;
        el.wrapper.classList.toggle('hervorgehoben', istHervorgehoben);
        if (zeigtText) {
          // Gemessen wird nur bei geändertem Text, Glyphen- oder Hervorhebungszustand
          // und beim Wechsel der Lage; je Bild entsteht das Rechteck aus Ankerpunkt und abgelegtem Versatz.
          const schluessel = [el.text.textContent ?? '', brauchtGlyphe, istHervorgehoben, anker.art].join('|');
          if (el.messSchluessel !== schluessel || el.versatz === null) {
            const basis = wurzel.getBoundingClientRect();
            const r = el.text.getBoundingClientRect();
            el.versatz = { dx: r.left - basis.left - anker.x, dy: r.top - basis.top - anker.y, breite: r.width, hoehe: r.height };
            el.messSchluessel = schluessel;
          }
          const v = el.versatz;
          rechtecke.push({
            id: eintrag.id, links: anker.x + v.dx, oben: anker.y + v.dy,
            rechts: anker.x + v.dx + v.breite, unten: anker.y + v.dy + v.hoehe,
          });
        }
        platziert.push({ ...ort, hatText: zeigtText });
        gezeigt.add(eintrag.id);
      }

      for (const [id, el] of knoten) {
        if (!gezeigt.has(id)) el.wrapper.hidden = true;
      }
    },
    namensRechtecke: () => rechtecke,
    trefferScheiben: () => scheiben,
    dispose() {
      wurzel.remove();
      knoten.clear();
    },
  };
}
