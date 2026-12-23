import type { Niveau } from '../data/themen';

export type CameraMode = 'free' | 'attached' | 'follow' | 'cinema' | 'fly' | 'geozentrisch';

/**
 * Grenzen des Bildwinkels in der Himmelsansicht (Entwurf geozentrische Sicht
 * §4.2), in Grad vertikal. Zwillinge der Bereiche in store/pruefer.ts und des
 * Reglers in ui/panels/CameraPanel.tsx.
 */
export const HIMMEL_FOV_MIN_GRAD = 1;
export const HIMMEL_FOV_MAX_GRAD = 90;

/** Grenzen des Reglers „Scheiben vergrößern“ (Entwurf geozentrische Sicht §11.4). */
export const HIMMEL_LUPE_MIN = 1;
export const HIMMEL_LUPE_MAX = 50;
export type QualityTier = 'auto' | 'low' | 'medium' | 'high';
export type TonModus = 'aus' | 'kino' | 'immer';

/**
 * Grenzen des Infopanels (Entwurf 4c §3.2, §4.6). Zwillinge der Griffe in
 * ui/info/Griff.tsx und der Bereiche in store/pruefer.ts. Die Obergrenze
 * der Breite ist absichtlich weit; die wirksame Obergrenze (60 % der
 * Fensterbreite) rechnet das Panel selbst aus.
 */
export const INFO_BREITE_MIN_REM = 18;
export const INFO_BREITE_MAX_REM = 200;
export const INFO_TEILUNG_MIN = 0.2;
export const INFO_TEILUNG_MAX = 0.9;

/**
 * Grenzen der Breite der früheren linken Seitenleiste; der Prüfer
 * (store/pruefer.ts) nimmt den Wert aus alten Sitzungen weiter an.
 */
export const LEISTE_BREITE_MIN_REM = 14;
export const LEISTE_BREITE_MAX_REM = 32;

/**
 * Eigener Blick in der Bodenansicht: Ablage der Bildmitte von der Sonne in
 * Azimut (nach rechts) und Höhe, damit er im Zeitraffer mit ihr zieht; dazu der
 * vertikale Bildwinkel.
 */
export interface BodenBlick {
  seitDeg: number; hochDeg: number; fovDeg: number;
  /** Fester Sonnenfilter, 0 aus bis 1 voll; ohne Angabe folgt er Bildwinkel und Uhrzeit. */
  filter?: number;
}

export interface EreignisZustand {
  kennung: string;
  stopJd: number | null;
  /** Vom Ort der Finsternis auf der Erde oder aus dem All; Mondfinsternisse kennen nur `all`. */
  ansicht: 'boden' | 'all';
  /** Eigener Blick in der Bodenansicht; `null`: Die Kamera folgt der Regie (render/boden/regie.ts). */
  blick: BodenBlick | null;
  /** Tempo von vor dem Ereignis, zu dem das Verlassen zurückkehrt; `null`: Echtzeit. */
  tempoDavor: number | null;
}

/**
 * Der gesamte einstellbare Zustand der Anwendung — eine einzige serialisierbare
 * Wahrheitsquelle. Presets, geteilte URLs und die Sitzungswiederherstellung sind
 * deshalb keine drei Funktionen, sondern dreimal dieselbe Serialisierung.
 */
export interface AppState {
  time: { jd: number; rateDaysPerSec: number; paused: boolean };
  scale: { sizeScale: number; distanceExponent: number; sunDamping: number; preset: string | null };
  display: {
    orbits: boolean; labels: boolean; markers: boolean;
    /** Asteroiden- und Kuipergürtel als Punktwolken (render/belts.ts). */
    belts: boolean;
    /** Band der Milchstraße als Himmelshintergrund (render/milchstrasse.ts). */
    milchstrasse: boolean;
    /** Wolken auf der Erde, ein Musterbild (render/erdoberflaeche.ts). */
    wolken: boolean;
    /**
     * Nur in der Himmelsansicht (Entwurf geozentrische Sicht §5): Spuren der
     * Planeten über 365 Tage, Ekliptik und Himmelsäquator (render/himmelslinien.ts).
     */
    spuren: boolean; ekliptik: boolean; aequator: boolean;
    /** Analytische Kugel-/Ring-Okkluder und Kernschattenfarbe (render/shadows.ts). */
    shadows: boolean;
    bloom: boolean; brightness: number; lightFalloff: number;
    /**
     * Fülllicht der Nachtseite als Bruchteil des Tagniveaus desselben
     * Körpers, und der Ausgleich des Abstandsabfalls (0 = physikalisch,
     * 1 = alle Körper gleich hell) — siehe render/lighting.ts.
     */
    nightFill: number; lightCompensation: number;
  };
  camera: {
    mode: CameraMode; targetId: string;
    distance: number; azimuth: number; elevation: number;
    /**
     * Nur für den freien Modus: der Zeitpunkt, zu dem der Bezugspunkt
     * eingefroren wurde. Gespeichert wird der Zeitpunkt und nicht die
     * Koordinate, damit der Punkt bei einem Maßstabswechsel mitskaliert.
     * `null` bedeutet „aktuelle Position" — beim Standardziel Sonne, die im
     * Ursprung ruht, ist das ohnehin derselbe Punkt.
     */
    freezeJd: number | null;
    /**
     * Nur für den Modus Flug (Entwurf Flug und Controller §3.2): Bezugskörper,
     * Lage der Kamera relativ zu ihm in dargestellten km und Blickrichtung,
     * gezählt wie azimuth/elevation. targetId bleibt davon unberührt; es
     * bestimmt weiter Infopanel und Objektbaum.
     */
    fly: { refId: string; x: number; y: number; z: number; yaw: number; pitch: number };
    /**
     * Nur für den Modus geozentrisch (Entwurf geozentrische Sicht §4.2):
     * Blickrichtung aus dem Erdmittelpunkt, gezählt wie `fly.yaw`/`fly.pitch`,
     * und vertikaler Bildwinkel in Grad als Zoom. `lupe` vergrößert in der
     * Himmelsansicht nur die Winkelgrößen (§11.4), 1 = echt.
     */
    geo: { yaw: number; pitch: number; fovDeg: number; lupe: number };
  };
  /**
   * Der Kino-Modus. `nummer` und `elapsedSec` beschreiben die Stelle im
   * endlosen Film; zusammen mit `seed` und `shuffle` ist der Film dadurch
   * vollständig reproduzierbar, ohne dass eine Playlist gespeichert wird.
   */
  cinema: {
    running: boolean;
    nummer: number;
    elapsedSec: number;
    seed: number;
    shuffle: boolean;
    /** Hält der Kino-Modus bei einer Nutzereingabe an? */
    pauseOnInput: boolean;
    /** Nach so vielen Sekunden ohne Eingabe läuft er wieder an. */
    idleResumeSec: number;
    /** Faktor auf den voreingestellten Zeitraffer jeder Szene; 1 nach jedem Ende des Films. */
    tempo: number;
  };
  /** Nur Abweichungen vom Standard „sichtbar" — siehe toggleVisible in index.ts. */
  visible: Record<string, boolean>;
  quality: { tier: QualityTier };
  /**
   * Musik aus Dateien des Betreibers (Entwurf Phase 5 §6.2). `stumm` trägt die
   * Taste M, damit der gewählte Modus erhalten bleibt. `nurEigene` lässt die Stücke des
   * Betreibers aus, solange es eigene Klänge gibt (ui/klangAblage.ts).
   */
  ton: { modus: TonModus; lautstaerke: number; stumm: boolean; nurEigene: boolean };
  ui: {
    hidden: boolean;
    /** Läuft die Demo nach dem Start und bei Ruhe von selbst an (ui/demo/)? */
    demoBeiRuhe: boolean;
    /**
     * Läuft Orrery in einem fremden iframe (Feature Einbettung und
     * Präsentationsmodus)? Eine Laufzeittatsache, einmal beim Start aus
     * `window.self !== window.top` gesetzt (app/einbettung.ts,
     * app/main.tsx) — kein Bedienzustand: `store/serialize.ts` (`diff`)
     * lässt sie aus jedem Patch weg, `store/pruefer.ts` verwirft sie aus
     * jedem externen Zustand, unabhängig vom Wert. Weder eine gemerkte
     * Sitzung noch ein Link noch eine Ansicht kann sie darum setzen.
     */
    eingebettet: boolean;
    /**
     * Zentrallinie der Sonnenfinsternis auf der Erde (Entwurf Finsternisse
     * §14 Nr. 6). Flüchtig wie `eingebettet`: steht in `FLUECHTIGE_PFADE`
     * und gelangt nie in Sitzung, Ansicht oder Link.
     */
    zentrallinie: boolean;
    /**
     * Ereignisansicht (Entwurf finsternisse §7.3, §15): Kennung aus
     * data/ereignisse.ts, Haltepunkt des Zeitraffers und Ansicht. Solange
     * `stopJd` gesetzt ist, läuft die Vorstellung von selbst. Flüchtig wie
     * `zentrallinie`: nie in Sitzung, Ansicht oder Link (FLUECHTIGE_PFADE).
     */
    ereignis: EreignisZustand | null;
    panels: Record<string, boolean>;
    /** Muss mit `Sprache` in ui/i18n/index.ts übereinstimmen; i18n.test.ts prüft die Tabellen. */
    language: 'de' | 'en';
    /**
     * Infopanel (Entwurf 4c §4.6): Niveaustufe der Texte, Breite der
     * rechten Spalte in rem und
     * ein per Verweis gewähltes Thema, das bis zum nächsten Ziel- oder
     * Szenenwechsel den Text stellt. `teilung` ist ohne Wirkung und bleibt
     * für alte Sitzungen und Ansichten lesbar.
     */
    info: { niveau: Niveau; breiteRem: number; teilung: number; thema: string | null };
    /** Breite der früheren linken Seitenleiste in rem; ohne Wirkung, bleibt für alte Sitzungen lesbar. */
    leiste: { breiteRem: number };
  };
}
