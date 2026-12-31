/**
 * Shorts zum Hauptvideo über die Wissensseiten (`drehbuch-wissen.ts`): je Frage einer
 * im Hochformat. Frage und Antwort stehen auf den Seiten; auch die Stimme kommt von
 * dort (`seitenton.ts`). Reine Daten, keine Importe aus src/.
 */
import type { Bildtext, Drehbuch, Einblendung, Einstellung, Kamerapunkt, Sprache } from './drehbuch.ts';
import { SPRECHDAUER, SPRECHDAUER_JE } from './fragen-dauern.ts';

type Text = Record<Sprache, string>;
type Lage = 'hoch' | 'quer';

/** Vor- und Nachlauf der Stimme. */
const RAND_SEK = 1;
/** So lange steht ein Bild mindestens, auch wenn die Stimme früher fertig ist. */
const MINDESTENS_SEK = 3.4;

export const dauerFuer = (id: string, ohneAufnahme: number): number =>
  Math.max(MINDESTENS_SEK, Math.ceil(((SPRECHDAUER[id] ?? ohneAufnahme) + RAND_SEK) * 10) / 10);

/** Themen-Videos: Die Pause zwischen zwei Stimmen ist rund `RAND_THEMEN_SEK` plus die Stille an den Dateirändern. */
const RAND_THEMEN_SEK = 0.65;
export const TON_THEMEN = { vorlauf: 0.3, nachlauf: 0.3 } as const;

/**
 * Dauer einer Einstellung der Themen-Videos: die Aufnahme der jeweiligen Sprache plus Rand. Ohne eigene
 * Messung gilt die längere der beiden Sprachen, ohne Aufnahme `ohneAufnahme`.
 */
export const dauerThema = (id: string, ohneAufnahme: number, sprache: Sprache): number => Math.max(MINDESTENS_SEK, Math.ceil(
  ((SPRECHDAUER_JE[id]?.[sprache] ?? SPRECHDAUER[id] ?? ohneAufnahme) + RAND_THEMEN_SEK) * 10 - 1e-6) / 10);

/** Vollmond am 22.01.2027, 12:14 UTC. */
const JD_VOLLMOND = 2461428.01;
/** Io steht vor dem voll beleuchteten Jupiter. */
const JD_IO = 2461428.9;
/** Sommer- und Wintersonnenwende 2027. */
const JD_JUNI = 2461578.0;
const JD_DEZEMBER = 2461761.6;
/** 24.05.2017: Saturns Ringe weit geöffnet. */
const JD_SATURN = 2457898.0;
const JD_HEUTE = 2461414.92;

const RUHIG = { labels: false, markers: false, orbits: false, spuren: false, ekliptik: false, belts: false } as const;

interface Blick { ziel: string; hoch: number; quer: number; az: number; el: number; km?: true; absolut?: true }

const punkt = (t: number, b: Blick, lage: Lage): Kamerapunkt => ({
  t, ziel: b.ziel, ...(b.km ? { distanzKm: b[lage] } : { radien: b[lage] }), azGrad: b.az, elGrad: b.el, bezug: b.absolut ? 'absolut' : 'sonne',
});

interface Bild {
  id: string; jd: number; rate: number; von: Blick; nach?: Partial<Blick>;
  /** `abschnitt` der Wissensseite, aus dem die Stimme kommt; ohne Angabe wird der Satz neu gesprochen. */
  text: Text; abschnitt?: 0 | 2; schlagwort?: Text; anzeige?: Einstellung['anzeige']; einblendung?: Einblendung; leinwand?: number;
  /** Statt einer Kamerafahrt eine Kinoszene ab dieser Sekunde. */
  szene?: { id: string; startSek: number };
}

interface Frage { id: string; seite: Text; titel: Text; bilder: Bild[] }

/** Großer Bildtext oben; im Querformat kleiner, damit er in eine Zeile passt. */
const oben = (dauer: number, text: Text, lage: Lage, gross: number): Bildtext =>
  ({ von: 0, bis: dauer, ort: 'oben', groesse: lage === 'hoch' ? gross : gross * 0.85, text });

const eineZeile = (t: Text): Text => ({ de: t.de.replace(/\n/g, ' '), en: t.en.replace(/\n/g, ' ') });

function einstellungen(f: Frage, lage: Lage): Einstellung[] {
  return f.bilder.map((b, i): Einstellung => {
    const id = `${f.id}-${b.id}`;
    const dauer = dauerFuer(id, 6);
    const text = i === 0 ? f.titel : b.schlagwort;
    return {
      id, dauer, art: b.szene ? 'szene' : 'kamera', jdStart: b.jd, tageJeSekunde: b.rate, preset: 'schaubild',
      anzeige: { ...RUHIG, ...b.anzeige }, quellen: [],
      ...(b.szene ? { szene: { ...b.szene, seed: 2 } } : { punkte: [punkt(0, b.von, lage), punkt(dauer, { ...b.von, ...b.nach }, lage)] }),
      ...(b.einblendung ? { einblendung: b.einblendung } : {}), ...(b.leinwand ? { leinwand: b.leinwand } : {}),
      uebergang: 'schnitt', sprechtext: b.text, ...(b.abschnitt === undefined ? {} : { seite: { name: f.seite, abschnitt: b.abschnitt } }),
      bildtexte: text ? [oben(dauer, lage === 'hoch' ? text : eineZeile(text), lage, i === 0 ? 1.5 : 1.35)] : [],
    };
  });
}

const FRAGEN: Frage[] = [
  {
    id: 'mond', seite: { de: 'gebundene-rotation', en: 'tidal-locking' },
    titel: { de: 'Warum sehen wir\nimmer dieselbe Seite\ndes Mondes?', en: 'Why do we always see\nthe same side\nof the Moon?' },
    bilder: [
      {
        id: 'frage', abschnitt: 0, jd: JD_VOLLMOND, rate: 0.01, von: { ziel: 'moon', hoch: 5.2, quer: 3.6, az: -6, el: 2 }, nach: { az: 4, hoch: 4.7, quer: 3.3 },
        text: { de: 'Warum sehen wir immer dieselbe Seite des Mondes?', en: 'Why do we always see the same side of the Moon?' },
      },
      {
        id: 'umlauf', abschnitt: 2, jd: JD_VOLLMOND, rate: 2.88, einblendung: 'mondseite', leinwand: 2, anzeige: { orbits: true },
        von: { ziel: 'earth', hoch: 280, quer: 165, az: 0, el: 88, absolut: true },
        schlagwort: { de: 'Ein Umlauf,\neine Drehung', en: 'One orbit,\none turn' },
        text: {
          de: 'Unser Mond zeigt der Erde immer dieselbe Seite. Er dreht sich zwar um sich selbst, aber genau einmal je Umlauf, so dass er der Erde nie den Rücken zukehrt.',
          en: 'Our Moon always shows the Earth the same side. It does spin, but exactly once per lap, so it never turns its back on the Earth.',
        },
      },
      {
        id: 'bremse', abschnitt: 2, jd: JD_HEUTE, rate: 0.01, von: { ziel: 'moon', hoch: 6, quer: 5, az: 0, el: 8 }, nach: { az: 12 },
        schlagwort: { de: 'Gebundene\nRotation', en: 'Tidal\nlocking' },
        text: {
          de: 'Das nennt man gebundene Rotation. Die Schwerkraft der Erde hat den Mond über Millionen Jahre langsam in diesen Takt gebremst.',
          en: 'This is called tidal locking. Over millions of years the Earth\'s gravity slowly braked the Moon into this rhythm.',
        },
      },
      {
        id: 'andere', abschnitt: 2, jd: JD_HEUTE, rate: 0.4, von: { ziel: 'pluto', hoch: 70, quer: 34, az: 20, el: 30 }, nach: { az: 40 }, leinwand: 2,
        anzeige: { orbits: true, labels: true },
        schlagwort: { de: 'Pluto und Charon', en: 'Pluto and Charon' },
        text: {
          de: 'Fast alle großen Monde im Sonnensystem laufen so um ihren Planeten, auch Io, Titan und Charon.',
          en: 'Almost all big moons in the solar system circle their planet this way, including Io, Titan and Charon.',
        },
      },
    ],
  },
  {
    id: 'io', seite: { de: 'io', en: 'io' },
    titel: { de: 'Warum hat der\nJupitermond Io\nso viele Vulkane?', en: 'Why does Jupiter\'s\nmoon Io have so\nmany volcanoes?' },
    bilder: [
      {
        id: 'frage', abschnitt: 0, jd: JD_IO, rate: 0.01, von: { ziel: 'io', hoch: 8, quer: 6, az: 24, el: 5 }, nach: { az: 12 },
        text: { de: 'Io: Warum hat der Jupitermond so viele Vulkane?', en: 'Io: why does Jupiter\'s moon have so many volcanoes?' },
      },
      {
        id: 'vulkane', abschnitt: 2, jd: JD_IO, rate: 0.02, von: { ziel: 'io', hoch: 4.6, quer: 3.4, az: 30, el: 10 }, nach: { az: -10, hoch: 3.6, quer: 2.8 },
        schlagwort: { de: 'Hunderte aktive\nVulkane', en: 'Hundreds of\nactive volcanoes' },
        text: {
          de: 'Io ist der Vulkanmond des Jupiter. Auf keinem anderen Körper im Sonnensystem gibt es so viele Vulkane, hunderte sind gleichzeitig aktiv und schleudern Schwefel kilometerhoch.',
          en: 'Io is the volcano moon of Jupiter. No other body in the solar system has so many volcanoes; hundreds are active at the same time and throw sulphur kilometres high.',
        },
      },
      {
        id: 'pizza', abschnitt: 2, jd: JD_IO, rate: 0.02, von: { ziel: 'io', hoch: 2.6, quer: 2.2, az: 20, el: -12 }, nach: { az: 34 },
        schlagwort: { de: 'Gefleckt\nwie eine Pizza', en: 'Spotted\nlike a pizza' },
        text: { de: 'Deshalb ist Io gelb, orange und schwarz gefleckt wie eine Pizza.', en: 'That is why Io is spotted yellow, orange and black like a pizza.' },
      },
      {
        id: 'jupiter', abschnitt: 2, jd: JD_IO - 0.6, rate: 0.12, leinwand: 2, anzeige: { orbits: true, labels: true },
        von: { ziel: 'jupiter', hoch: 30, quer: 18, az: 25, el: 24 }, nach: { az: 35 },
        schlagwort: { de: 'Durchgeknetet\nvon Jupiter', en: 'Kneaded\nby Jupiter' },
        text: {
          de: 'Jupiter zieht so stark an ihm, dass sein Inneres durchgeknetet wird und heiß bleibt. Io ist etwas größer als unser Mond.',
          en: 'Jupiter pulls on it so strongly that its inside is kneaded and stays hot. Io is slightly bigger than our Moon.',
        },
      },
    ],
  },
  {
    id: 'jahreszeiten', seite: { de: 'achsneigung', en: 'axial-tilt' },
    titel: { de: 'Warum gibt es\nJahreszeiten?', en: 'Why are there\nseasons?' },
    bilder: [
      {
        id: 'frage', abschnitt: 0, jd: JD_JUNI, rate: 0.02, von: { ziel: 'earth', hoch: 5.6, quer: 4.2, az: 40, el: 14 }, nach: { az: 60 },
        text: { de: 'Achsneigung: Warum gibt es Jahreszeiten?', en: 'Axial tilt: why are there seasons?' },
      },
      {
        id: 'achse', abschnitt: 2, jd: JD_JUNI, rate: 0.12, einblendung: 'erdachse', von: { ziel: 'earth', hoch: 5.6, quer: 4.4, az: 78, el: 3 }, nach: { az: 90 },
        schlagwort: { de: '23 Grad gekippt', en: 'Tilted by 23 degrees' },
        text: {
          de: 'Jeder Planet dreht sich um eine Achse, wie ein Kreisel. Bei der Erde steht sie nicht gerade, sondern ist um gut 23 Grad gekippt.',
          en: 'Every planet spins around an axis, like a top. On the Earth it is not upright but tilted by a good 23 degrees.',
        },
      },
      {
        id: 'juni', abschnitt: 2, jd: JD_JUNI, rate: 0.12, einblendung: 'erdachse', von: { ziel: 'earth', hoch: 5.6, quer: 4.4, az: 90, el: 3 },
        schlagwort: { de: 'Juni: Der Norden\nneigt sich zur Sonne', en: 'June: the north\nleans to the Sun' },
        text: {
          de: 'Deshalb gibt es Jahreszeiten: Ein halbes Jahr lang ist die Nordhälfte der Sonne zugeneigt,',
          en: 'That is why there are seasons: for half a year the northern half leans towards the Sun,',
        },
      },
      {
        id: 'dezember', abschnitt: 2, jd: JD_DEZEMBER, rate: 0.12, einblendung: 'erdachse', von: { ziel: 'earth', hoch: 5.6, quer: 4.4, az: -90, el: 3 },
        schlagwort: { de: 'Dezember: Der Süden\nneigt sich zur Sonne', en: 'December: the south\nleans to the Sun' },
        text: { de: 'dann die Südhälfte.', en: 'then the southern half.' },
      },
      {
        id: 'uranus', jd: JD_HEUTE, rate: 0.1, von: { ziel: 'uranus', hoch: 6.5, quer: 4.6, az: 30, el: 12 }, nach: { az: 48 },
        schlagwort: { de: 'Uranus rollt\num die Sonne', en: 'Uranus rolls\naround the Sun' },
        text: {
          de: 'Bei Uranus liegt die Achse fast flach, er rollt gewissermaßen um die Sonne.',
          en: 'On Uranus the axis lies almost flat, so it more or less rolls around the Sun.',
        },
      },
    ],
  },
  {
    id: 'ringe', seite: { de: 'planetenringe', en: 'planetary-rings' },
    titel: { de: 'Welche Planeten\nhaben Ringe?', en: 'Which planets\nhave rings?' },
    bilder: [
      {
        id: 'frage', abschnitt: 0, jd: JD_SATURN, rate: 0.05, von: { ziel: 'saturn', hoch: 10.5, quer: 6, az: -35, el: 18 }, nach: { az: -25 },
        text: { de: 'Welche Planeten haben Ringe und woraus bestehen sie?', en: 'Which planets have rings, and what are they made of?' },
      },
      {
        id: 'brocken', abschnitt: 2, jd: JD_SATURN, rate: 0.05, von: { ziel: 'saturn', hoch: 5, quer: 3.6, az: -40, el: 30 }, nach: { az: -22, hoch: 4, quer: 3 },
        schlagwort: { de: 'Milliarden\neinzelner Brocken', en: 'Billions of\nseparate chunks' },
        text: {
          de: 'Ringe sind keine festen Scheiben, sondern Milliarden einzelner Brocken, die alle für sich um den Planeten kreisen.',
          en: 'Rings are not solid discs but billions of separate chunks, each circling the planet on its own.',
        },
      },
      {
        id: 'saturn', abschnitt: 2, jd: JD_SATURN, rate: 0.05, von: { ziel: 'saturn', hoch: 10.5, quer: 6, az: -10, el: 48 }, nach: { el: 0.6, az: 14 },
        schlagwort: { de: 'Fast nur Eis', en: 'Almost entirely ice' },
        text: {
          de: 'Die Ringe des Saturn bestehen fast nur aus Eis und sind deshalb so hell. Von einem Rand zum anderen messen sie über 250 000 Kilometer, sind aber oft nur wenige Meter dick.',
          en: 'The rings of Saturn are made almost entirely of ice, which is why they are so bright. From one edge to the other they measure more than 250,000 kilometres, yet are often only a few metres thick.',
        },
      },
      {
        id: 'andere', abschnitt: 2, jd: JD_HEUTE, rate: 0.05, von: { ziel: 'uranus', hoch: 7, quer: 4.8, az: 20, el: 18 }, nach: { az: 34 },
        schlagwort: { de: 'Auch Uranus\nhat Ringe', en: 'Uranus has\nrings too' },
        text: {
          de: 'Auch Jupiter, Uranus und Neptun haben Ringe, nur dünn und dunkel.',
          en: 'Jupiter, Uranus and Neptune have rings too, only thin and dark.',
        },
      },
      {
        id: 'flug', abschnitt: 2, jd: JD_HEUTE, rate: 0.05, von: { ziel: 'saturn', hoch: 3, quer: 3, az: 0, el: 0 }, szene: { id: 'ringdurchflug', startSek: 11.5 },
        text: {
          de: 'In der Szene Durchflug durch Saturns Ringe fliegst du mitten hindurch.',
          en: 'In the scene Flying through Saturn\'s rings you fly right through them.',
        },
      },
    ],
  },
  {
    id: 'pluto', seite: { de: 'zwergplaneten', en: 'dwarf-planets' },
    titel: { de: 'Warum ist Pluto\nkein Planet mehr?', en: 'Why is Pluto\nno longer a planet?' },
    bilder: [
      {
        id: 'frage', abschnitt: 0, jd: JD_HEUTE, rate: 0.05, von: { ziel: 'pluto', hoch: 6, quer: 4.4, az: 40, el: 10 }, nach: { az: 28 },
        text: { de: 'Warum ist Pluto kein Planet mehr?', en: 'Why is Pluto no longer a planet?' },
      },
      {
        id: 'rund', abschnitt: 2, jd: JD_HEUTE, rate: 0.1, von: { ziel: 'pluto', hoch: 4.2, quer: 3, az: 28, el: 10 }, nach: { az: 5, hoch: 3.6, quer: 2.7 },
        schlagwort: { de: 'Rund\nwie ein Planet', en: 'Round\nlike a planet' },
        text: {
          de: 'Ein Zwergplanet ist rund wie ein Planet, weil seine Schwerkraft ihn zur Kugel geformt hat.',
          en: 'A dwarf planet is round like a planet, because its gravity has shaped it into a ball.',
        },
      },
      {
        id: 'brocken', abschnitt: 2, jd: JD_HEUTE, rate: 60, leinwand: 2, anzeige: { orbits: true, belts: true },
        von: { ziel: 'sun', km: true, hoch: 5.2e9, quer: 2.9e9, az: 227, el: 38 }, nach: { az: 239 },
        schlagwort: { de: 'Nicht allein\nauf seiner Bahn', en: 'Not alone\non its orbit' },
        text: {
          de: 'Aber er hat seine Bahn nicht für sich allein: In seiner Nähe kreisen noch viele andere Brocken.',
          en: 'But it does not have its orbit to itself: many other chunks circle nearby.',
        },
      },
      {
        id: 'fuenf', abschnitt: 2, jd: JD_HEUTE, rate: 60, leinwand: 2, anzeige: { orbits: true, labels: true, markers: true },
        // In diesem Winkel stehen Haumea und Makemake weit genug auseinander für beide Namen.
        von: { ziel: 'sun', km: true, hoch: 7.2e9, quer: 4.1e9, az: 239, el: 54 }, nach: { az: 248 },
        schlagwort: { de: 'Fünf Zwergplaneten', en: 'Five dwarf planets' },
        text: {
          de: 'Das gilt für Ceres im Asteroidengürtel und für Pluto, Eris, Haumea und Makemake weit draußen hinter Neptun.',
          en: 'This is true of Ceres in the asteroid belt and of Pluto, Eris, Haumea and Makemake far out beyond Neptune.',
        },
      },
      {
        id: 'seit', abschnitt: 2, jd: JD_HEUTE, rate: 0.1, von: { ziel: 'pluto', hoch: 5, quer: 3.6, az: 5, el: 10 }, nach: { az: -12, hoch: 8, quer: 6 },
        schlagwort: { de: 'Zwergplanet\nseit 2006', en: 'Dwarf planet\nsince 2006' },
        text: {
          de: 'Seit 2006 zählen die Astronomen Pluto nicht mehr zu den Planeten, sondern zu den Zwergplaneten.',
          en: 'Since 2006 astronomers no longer count Pluto as a planet but as a dwarf planet.',
        },
      },
    ],
  },
];

/** Neu gesprochen, für alle Shorts gleich. „Unten“: Dort zeigt YouTube das verknüpfte Video. */
const HINWEIS: Text = {
  de: 'Genauer erklärt, zum Lesen und Anhören, auf orrery3d.de. Das ganze Video ist unten verlinkt.',
  en: 'Explained in more detail, to read and listen to, at orrery3d.de. The full video is linked below.',
};
const HINWEIS_STIMME: Text = {
  de: 'Genauer erklärt, zum Lesen und Anhören, auf Orrerie drei De Punkt De Eh. Das ganze Video ist unten verlinkt.',
  en: 'Explained in more detail, to read and listen to, at Orrery three D dot D E. The full video is linked below.',
};

function short(f: Frage): Drehbuch {
  const dauer = dauerFuer('schluss', 7);
  return {
    id: `frage-${f.id}`, breite: 540, hoehe: 960, fps: 30,
    einstellungen: [...einstellungen(f, 'hoch'), {
      // Die passende Wissensseite wie auf dem Handy, mit laufendem Vorlesen.
      id: 'schluss', dauer, art: 'webseite', jdStart: JD_HEUTE, tageJeSekunde: 0, preset: 'schaubild', anzeige: {}, quellen: [],
      webseite: {
        pfad: { de: `de/${f.seite.de}/`, en: `en/${f.seite.en}/` }, breite: 412, vorab: ['.anhoeren-platz button'], vorlesenAb: 2, vorlaufSek: 3,
        // Oben, denn unten liegt die Bedienung von YouTube.
        schild: { text: 'orrery3d.de/wissen', hoehe: 0.16 },
        weg: [{ t: 0, sel: '', versatz: 0 }, { t: 1.2, sel: '', versatz: 0 }, { t: dauer - 2.5, sel: '#kurz', versatz: -290 }, { t: dauer, sel: '#kurz', versatz: -290 }],
      },
      uebergang: 'schnitt', sprechtext: HINWEIS, aussprache: HINWEIS_STIMME,
    }],
  };
}

/** Das Bild zur Frage im Querformat, für das Hauptvideo. */
export function frageBild(id: string): Einstellung {
  const f = FRAGEN.find((x) => x.id === id);
  if (!f) throw new Error(`Unbekannte Frage „${id}“.`);
  return einstellungen(f, 'quer')[0]!;
}

/** Die fünf Shorts nach Schlüssel. */
export const FRAGE_SHORTS: Record<string, Drehbuch> = Object.fromEntries(FRAGEN.map((f) => [`frage-${f.id}`, short(f)]));
