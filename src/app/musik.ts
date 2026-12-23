import { pruefeListe } from './musikListe';
import { BLENDE_S, UEBERBLENDUNG_S, erzeugeFolge } from './musikFolge';
import { useStore } from '../store';
import { eigeneLaden, sollSpielen, useMusikStand, type MusikEintrag } from '../ui/musikStand';
import type { EigenerKlang } from '../ui/klangAblage';
import { useDemo } from '../ui/demo/ablauf';

/** Die Teile der Web-Audio-Schnittstelle, die der Spieler braucht — Tests setzen Attrappen ein. */
export interface Param {
  value: number;
  setValueAtTime(v: number, t: number): unknown;
  linearRampToValueAtTime(v: number, t: number): unknown;
  cancelScheduledValues(t: number): unknown;
}
export interface Knoten { connect(ziel: unknown): unknown }
export interface Verstaerker extends Knoten { readonly gain: Param }
export interface Tonkontext {
  readonly currentTime: number;
  readonly state: string;
  readonly destination: unknown;
  resume(): Promise<void>;
  addEventListener?(typ: 'statechange', hoerer: () => void): void;
  createGain(): Verstaerker;
  createMediaElementSource(el: HTMLAudioElement): Knoten;
}
export interface Tonumgebung {
  kontext(): Tonkontext;
  element(): HTMLAudioElement;
}

/** Momentaufnahme für Tests und Messungen (window.musik.stand() im DEV-Build). */
export interface SpielerStand {
  spielt: boolean;
  stueck: string | null;
  blende: number;
  kanaele: [number, number];
  lautstaerke: number;
  pausiert: [boolean, boolean];
  zeit: [number, number];
}

export interface MusikSpieler {
  /** Gleicht Soll und Lautstärke ab; mit unveränderten Werten geschieht nichts. */
  setze(spielen: boolean, lautstaerke: number): void;
  /** Tauscht die Stücke aus. Das laufende spielt weiter, solange es dazugehört. */
  setzeListe(liste: readonly MusikEintrag[]): void;
  /** Nach einer Nutzergeste: gesperrten Kontext fortsetzen, abgewiesenes Abspielen wiederholen. */
  entsperren(): void;
  stand(): SpielerStand;
  beenden(): void;
}

interface Kanal {
  el: HTMLAudioElement;
  verstaerker: Verstaerker;
  stueck: MusikEintrag | null;
}

/**
 * Spieler nach Entwurf Phase 5 §6.3: zwei Audio-Elemente (gestreamt,
 * `preload="none"`) über je einen Verstärker, eine gemeinsame Blende und die
 * Lautstärke. Nur über Web Audio greift die Lautstärke auch auf iOS.
 * Graph: Element → Kanalverstärker → Blende → Lautstärke → Ausgang.
 */
export function erzeugeSpieler(
  anfang: readonly MusikEintrag[],
  ordner: string,
  umgebung: Tonumgebung,
  beiStueck: (eintrag: MusikEintrag | null) => void,
  zufall: () => number = Math.random,
  beiSperre: (gesperrt: boolean) => void = () => {},
): MusikSpieler {
  let liste = anfang;
  const kontext = umgebung.kontext();
  const sperreMelden = (): void => { beiSperre(kontext.state !== 'running'); };
  kontext.addEventListener?.('statechange', sperreMelden);
  sperreMelden();
  const haupt = kontext.createGain();
  haupt.connect(kontext.destination);
  const blende = kontext.createGain();
  blende.gain.value = 0;
  blende.connect(haupt);
  let folge = erzeugeFolge(liste.length, zufall);
  const gescheitert = new Set<MusikEintrag>();
  // 0 | 1 statt number: so bleibt kanaele[aktiv] unter noUncheckedIndexedAccess ein Kanal.
  let aktiv: 0 | 1 = 0;
  let soll = false;
  let lautstaerke = Number.NaN;
  let ueberblendet = false;
  let pausenUhr: ReturnType<typeof setTimeout> | undefined;
  let beendet = false;

  const kanaele: [Kanal, Kanal] = [neuerKanal(), neuerKanal()];

  function neuerKanal(): Kanal {
    const el = umgebung.element();
    el.preload = 'none';
    // Ein einzelnes Stück läuft in Schleife statt in sich selbst überzublenden.
    el.loop = liste.length === 1;
    const verstaerker = kontext.createGain();
    kontext.createMediaElementSource(el).connect(verstaerker);
    verstaerker.connect(blende);
    const kanal: Kanal = { el, verstaerker, stueck: null };
    el.addEventListener('timeupdate', () => { beiZeit(kanal); });
    el.addEventListener('ended', () => { if (kanal === kanaele[aktiv] && soll) wechseln(0); });
    el.addEventListener('error', () => { beiFehler(kanal); });
    return kanal;
  }

  function sofort(param: Param, wert: number): void {
    const t = kontext.currentTime;
    param.cancelScheduledValues(t);
    param.setValueAtTime(wert, t);
  }

  /** Lineare Rampe vom aktuellen Wert aus — eine laufende Blende kehrt ohne Sprung um. */
  function rampe(param: Param, von: number, nach: number, dauer: number): void {
    const t = kontext.currentTime;
    param.cancelScheduledValues(t);
    param.setValueAtTime(von, t);
    param.linearRampToValueAtTime(nach, t + dauer);
  }

  function spiele(el: HTMLAudioElement): void {
    // Ein abgewiesenes Abspielen (Autoplay-Sperre) holt entsperren() nach.
    el.play().catch(() => {});
  }

  function erschoepft(): boolean {
    return liste.every((e) => gescheitert.has(e));
  }

  /** Nächstes Stück, das nicht gescheitert ist; null, wenn keines bleibt. */
  function naechstesStueck(): MusikEintrag | null {
    if (erschoepft()) return null;
    for (let i = 0; i < 2 * liste.length; i++) {
      const kandidat = liste[folge.naechstes()]!;
      if (!gescheitert.has(kandidat)) return kandidat;
    }
    return null;
  }

  function lade(kanal: Kanal, stueck: MusikEintrag): void {
    kanal.stueck = stueck;
    kanal.el.src = stueck.adresse ?? ordner + encodeURIComponent(stueck.datei);
    beiStueck(stueck);
  }

  function verstummen(): void {
    for (const k of kanaele) k.el.pause();
    beiStueck(null);
  }

  /** Nächstes Stück auf dem anderen Element; `dauer` 0 wechselt sofort. */
  function wechseln(dauer: number): void {
    const stueck = naechstesStueck();
    if (stueck === null) { verstummen(); return; }
    const alt = kanaele[aktiv];
    aktiv = aktiv === 0 ? 1 : 0;
    const neu = kanaele[aktiv];
    ueberblendet = false;
    lade(neu, stueck);
    if (dauer > 0) {
      rampe(neu.verstaerker.gain, 0, 1, dauer);
      rampe(alt.verstaerker.gain, alt.verstaerker.gain.value, 0, dauer);
      setTimeout(() => { if (kanaele[aktiv] !== alt) alt.el.pause(); }, dauer * 1000);
    } else {
      sofort(neu.verstaerker.gain, 1);
      sofort(alt.verstaerker.gain, 0);
      alt.el.pause();
    }
    spiele(neu.el);
  }

  function beiZeit(kanal: Kanal): void {
    if (kanal !== kanaele[aktiv] || ueberblendet || !soll || liste.length === 1) return;
    const rest = kanal.el.duration - kanal.el.currentTime;
    if (Number.isFinite(rest) && rest <= UEBERBLENDUNG_S) {
      ueberblendet = true;
      wechseln(UEBERBLENDUNG_S);
    }
  }

  function beiFehler(kanal: Kanal): void {
    // Nicht erneut versucht in dieser Sitzung (Entwurf Phase 5 §6.3).
    if (kanal.stueck !== null) gescheitert.add(kanal.stueck);
    if (kanal !== kanaele[aktiv]) return;
    if (erschoepft()) { verstummen(); return; }
    if (soll) wechseln(0);
  }

  /** Setzt das angehaltene Stück fort oder beginnt ein neues. */
  function beginnen(): void {
    const kanal = kanaele[aktiv];
    if (kanal.stueck === null || gescheitert.has(kanal.stueck)) {
      const stueck = naechstesStueck();
      if (stueck === null) { verstummen(); return; }
      sofort(kanal.verstaerker.gain, 1);
      lade(kanal, stueck);
    }
    spiele(kanal.el);
    rampe(blende.gain, blende.gain.value, 1, BLENDE_S);
  }

  return {
    setzeListe(neu) {
      if (beendet || (neu.length === liste.length && neu.every((e, i) => e === liste[i]))) return;
      liste = neu;
      folge = erzeugeFolge(neu.length, zufall);
      for (const k of kanaele) k.el.loop = neu.length === 1;
      const kanal = kanaele[aktiv];
      if (kanal.stueck !== null && neu.includes(kanal.stueck) && !gescheitert.has(kanal.stueck)) return;
      if (soll && kanal.stueck !== null && !erschoepft()) { wechseln(UEBERBLENDUNG_S); return; }
      kanal.stueck = null;
      if (soll) beginnen();
      else verstummen();
    },
    setze(spielen, neueLautstaerke) {
      if (beendet) return;
      if (neueLautstaerke !== lautstaerke) {
        lautstaerke = neueLautstaerke;
        sofort(haupt.gain, neueLautstaerke);
      }
      if (spielen === soll) return;
      soll = spielen;
      clearTimeout(pausenUhr);
      pausenUhr = undefined;
      if (spielen) {
        if (!erschoepft()) beginnen();
      } else {
        rampe(blende.gain, blende.gain.value, 0, BLENDE_S);
        // Angehalten, nicht beendet: Das Stück läuft beim nächsten Einblenden weiter.
        pausenUhr = setTimeout(() => { for (const k of kanaele) k.el.pause(); }, BLENDE_S * 1000);
      }
    },
    entsperren() {
      if (beendet) return;
      if (kontext.state !== 'running') void kontext.resume().then(sperreMelden, () => { /* weiter gesperrt */ });
      const el = kanaele[aktiv].el;
      if (soll && el.paused && !erschoepft()) spiele(el);
    },
    stand() {
      return {
        spielt: soll,
        stueck: kanaele[aktiv].stueck?.datei ?? null,
        blende: blende.gain.value,
        kanaele: [kanaele[0].verstaerker.gain.value, kanaele[1].verstaerker.gain.value],
        lautstaerke: haupt.gain.value,
        pausiert: [kanaele[0].el.paused, kanaele[1].el.paused],
        zeit: [kanaele[0].el.currentTime, kanaele[1].el.currentTime],
      };
    },
    beenden() {
      beendet = true;
      clearTimeout(pausenUhr);
      for (const k of kanaele) k.el.pause();
    },
  };
}

export interface MusikOptionen {
  /** Basis der Anwendung, z. B. `/Orrery/` (import.meta.env.BASE_URL). */
  basis: string;
  laden?: (url: string) => Promise<{ ok: boolean; json(): Promise<unknown> }>;
  umgebung?: Tonumgebung;
  dokument?: Pick<Document, 'visibilityState' | 'addEventListener' | 'removeEventListener'>;
  fenster?: Pick<Window, 'addEventListener' | 'removeEventListener'>;
}

const browserUmgebung: Tonumgebung = {
  kontext: () => new AudioContext() as unknown as Tonkontext,
  element: () => new Audio(),
};

async function listeLaden(ordner: string, laden: NonNullable<MusikOptionen['laden']>): Promise<MusikEintrag[]> {
  try {
    const antwort = await laden(`${ordner}stuecke.json`);
    return antwort.ok ? pruefeListe(await antwort.json()) : [];
  } catch {
    return [];
  }
}

/** So lange bleibt die Adresse eines entfernten Klangs gültig: Er blendet noch aus. */
const NACHLAUF_MS = (UEBERBLENDUNG_S + 1) * 1000;

/** Einträge zu den eigenen Klängen; derselbe Klang behält seinen Eintrag und damit seine Adresse. */
function eigeneEintraege(): (eigene: readonly EigenerKlang[]) => MusikEintrag[] {
  const bekannt = new Map<number, MusikEintrag & { adresse: string }>();
  return (eigene) => {
    for (const [id, eintrag] of bekannt) {
      if (eigene.some((k) => k.id === id)) continue;
      bekannt.delete(id);
      setTimeout(() => { URL.revokeObjectURL(eintrag.adresse); }, NACHLAUF_MS);
    }
    return eigene.map((k) => {
      let eintrag = bekannt.get(k.id);
      if (eintrag === undefined) {
        eintrag = { datei: k.name, titel: k.name.replace(/\.[^.]+$/, ''), adresse: URL.createObjectURL(k.blob) };
        bekannt.set(k.id, eintrag);
      }
      return eintrag;
    });
  };
}

/**
 * Lädt die Liste des Betreibers (Entwurf Phase 5 §6.1) und die eigenen Klänge
 * des Nutzers und verbindet den Spieler mit Store, Sichtbarkeit und
 * Nutzergesten. Ohne ein einziges Stück gibt es keinen Tonkontext und keine
 * Bedienung; eigene Klänge lassen sich dennoch hinzufügen. Läuft einmal
 * außerhalb von React (app/main.tsx), damit StrictMode nichts verdoppelt.
 */
export async function musikStarten(optionen: MusikOptionen): Promise<{ spieler(): MusikSpieler | null; beenden(): void }> {
  const ordner = `${optionen.basis}musik/`;
  const laden = optionen.laden ?? ((url: string) => fetch(url, { cache: 'no-cache' }));
  const [betreiber] = await Promise.all([listeLaden(ordner, laden), eigeneLaden()]);

  const dokument = optionen.dokument ?? document;
  const fenster = optionen.fenster ?? window;
  const eintraege = eigeneEintraege();
  let spieler: MusikSpieler | null = null;
  let ohneTon = false;

  const abgleichen = (): void => {
    const s = useStore.getState();
    spieler?.setze(sollSpielen(s.ton, s.cinema.running, dokument.visibilityState === 'visible'), s.ton.lautstaerke);
  };
  let zuletzt: { eigene: readonly EigenerKlang[]; nurEigene: boolean } | null = null;
  const listeAbgleichen = (): void => {
    const { eigene } = useMusikStand.getState();
    const { nurEigene } = useStore.getState().ton;
    if (ohneTon || (zuletzt?.eigene === eigene && zuletzt.nurEigene === nurEigene)) return;
    zuletzt = { eigene, nurEigene };
    const meine = eintraege(eigene);
    const liste = nurEigene && meine.length > 0 ? meine : [...betreiber, ...meine];
    if (spieler !== null) spieler.setzeListe(liste);
    else if (liste.length > 0) {
      try {
        spieler = erzeugeSpieler(
          liste, ordner, optionen.umgebung ?? browserUmgebung,
          (eintrag) => { useMusikStand.setState({ aktuell: eintrag }); },
          Math.random,
          (gesperrt) => { useMusikStand.setState({ gesperrt }); },
        );
      } catch {
        // Kein Web Audio (alter Browser, Sperre durch Richtlinien): Es bleibt still.
        ohneTon = true;
        useMusikStand.setState({ bereit: false, verfuegbar: false });
        return;
      }
    }
    useMusikStand.setState({ verfuegbar: liste.length > 0 });
    abgleichen();
  };
  const entsperren = (e?: Event): void => {
    // Der Musikknopf entscheidet erst beim Klick; gäbe schon der Druck den Ton
    // frei, schaltete der Klick ihn gleich wieder ab.
    const amKnopf = (e?.target as Partial<Element> | null | undefined)?.closest?.('[data-musikknopf]') != null;
    const loestKlickAus = e?.type === 'pointerdown' || (e?.type === 'keydown' && ['Enter', ' '].includes((e as KeyboardEvent).key));
    if (amKnopf && loestKlickAus) return;
    spieler?.entsperren();
  };
  // Der Store ändert sich jedes Bild (Zeit); beides ist dann ein Vergleich und sonst nichts.
  const abmelden = [
    useStore.subscribe(() => { listeAbgleichen(); abgleichen(); }),
    useMusikStand.subscribe(listeAbgleichen),
    // Die Eingabe, die die Demo beendet, schluckt ui/demo/ausloeser.ts; danach darf der Ton beginnen.
    useDemo.subscribe((neu, alt) => { if (alt.laeuft && !neu.laeuft) entsperren(); }),
  ];
  const gesten = ['pointerdown', 'click', 'keydown'] as const;
  dokument.addEventListener('visibilitychange', abgleichen);
  for (const typ of gesten) fenster.addEventListener(typ, entsperren);
  useMusikStand.setState({ bereit: true });
  listeAbgleichen();

  return {
    spieler: () => spieler,
    beenden() {
      for (const ab of abmelden) ab();
      dokument.removeEventListener('visibilitychange', abgleichen);
      for (const typ of gesten) fenster.removeEventListener(typ, entsperren);
      spieler?.beenden();
      useMusikStand.setState({ bereit: false, verfuegbar: false, gesperrt: false, aktuell: null });
    },
  };
}
