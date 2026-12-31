/**
 * Mars-Woche: eine Langfassung im Querformat, ein Teaser und fünf Shorts im Hochformat aus gemeinsamen
 * Einstellungen. Jede Einstellung ist eine Funktion der Lage; Kennung und Text sind in beiden Lagen gleich,
 * also genügt eine Aufnahme. Reine Daten, keine Importe aus src/. Die Zeichnungen stehen in
 * `einblendungen-mars.ts`, die Zahlen prüft drehbuch-mars.test.ts.
 *
 * Kapitel (je eine Funktion `(lage, sprache) => Einstellung[]`, ohne `selbst`): `muster`, `groesse`, `phobos`,
 * `startfenster`, `erdblick`. Short und Langfassung setzen sich allein daraus zusammen.
 */
import type { Bildtext, Drehbuch, Einblendung, Einstellung, Kamerapunkt, Sprache } from './drehbuch.ts';
import { TON_THEMEN, dauerThema } from './drehbuch-fragen.ts';
import { selbst } from './drehbuch-themen.ts';

export type Lage = 'hoch' | 'quer';
type Text = Record<Sprache, string>;

/** 01.10.2026: Hier beginnt die gezeichnete Spur des Mars. */
export const JD_SPUR = 2461314.5;
/** 10.01.2027, 12:00 UTC: Stillstand, danach läuft der Mars rückwärts. */
export const JD_STILLSTAND = 2461416.0;
/** 01.04.2027, 12:00 UTC: Ende der Rückläufigkeit. */
export const JD_WIEDER_VOR = 2461497.0;
/** 19.02.2027, 15:41 UTC: Opposition. */
export const JD_OPPOSITION_MARS = 2461456.154;
/** 01.11.2026 und 01.06.2027: Anfang und Ende des Zeitraffers. */
export const JD_NOVEMBER = 2461345.5;
export const JD_JUNI_2027 = 2461557.5;
/** Fünfzehn Jahre mit genau sieben Schleifen: 01.05.2012 bis 01.05.2027. */
export const JD_MUSTER_VON = 2456048.5;
export const JD_MUSTER_BIS = 2461526.5;
/** Die eine, jetzige Schleife samt Anflug und Abzug: 01.06.2026 bis 01.10.2027. */
export const JD_SCHLEIFE_VON = 2461192.5;
export const JD_SCHLEIFE_BIS = 2461679.5;
/** Ab hier leuchtet der neue Bogen auf: 01.09.2026. */
export const JD_NEUER_BOGEN = 2461284.5;

/** Uhr der gezeichneten Kapitel „Größe“ und „Phobos“: 20.02.2027, 08:00 UTC; je Sekunde läuft sie um `KAPITEL_RATE` Tage. */
export const JD_KAPITEL = 2461456.833;
export const KAPITEL_RATE = 0.001;
/** 19.02.2027, 15:30 UTC: Phobos steht zwischen Sonne und Mars, hinter ihm liegt die helle Marsscheibe. */
export const JD_PHOBOS = 2461456.1458;

/** Mitte des Himmelsbilds (ekliptikal, Grad) und senkrechter Bildwinkel je Lage. */
export const HIMMEL_MITTE = { laengeDeg: 148.5, breiteDeg: 3 } as const;
export const HIMMEL_FOV: Record<Lage, number> = { hoch: 48, quer: 24 };

/** Himmelsbild mit Mars und Sirius: Uhr, Blickmitte und senkrechter Bildwinkel. */
export const JD_HELL = 2461445.5;
export const HELL_MITTE: Record<Lage, { laengeDeg: number; breiteDeg: number }> = {
  hoch: { laengeDeg: 132, breiteDeg: -19 }, quer: { laengeDeg: 133, breiteDeg: -16.5 },
};
export const HELL_FOV: Record<Lage, number> = { hoch: 95, quer: 84 };

/** Kapitel „Startfenster“: Start 05.11.2026 und Ankunft 28.07.2027 der energiearmen Beispielbahn (12:00 UTC). */
export const JD_START = 2461350.0;
export const JD_ANKUNFT = 2461615.0;
/** Das nächste Startfenster derselben Art: 05.12.2028. */
export const JD_FENSTER_2028 = 2462111.0;
/** Vorlauf der Uhr in „fenster-bahn“: Bis zum Start zählt sie einen Tag je Sekunde, so kennt die Zeichnung die Zeit. */
export const BAHN_VORLAUF = 3.4;
/** Kapitel „Erdblick“: 15.01.2027, 00:00 UTC. */
export const JD_ERDBLICK = 2461420.5;

/** Eine Drehung des Mars in Tagen (24 h 37 min). */
const MARSTAG = 24.6229 / 24;

const RUHIG = { labels: false, markers: false, orbits: false, spuren: false, ekliptik: false, belts: false } as const;
const GRUND = { ...RUHIG, milchstrasse: false } as const;

/**
 * Titel im oberen Streifen. `y` ist die Mitte als Anteil der Höhe im Hochformat; das Querformat rückt ihn
 * höher und setzt ihn etwas kleiner, damit er in eine Zeile passt und die Zeichnung nicht berührt.
 */
const titel = (lage: Lage, bis: number, text: Text, groesse = 1.6, y = 0.14): Bildtext => (lage === 'hoch'
  ? { von: 0, bis, ort: 'oben', y, groesse, text }
  : {
    von: 0, bis, ort: 'oben', y: y > 0.15 ? 0.17 : 0.085, groesse: groesse * 0.82,
    text: { de: text.de.replace(/\n/g, ' '), en: text.en.replace(/\n/g, ' ') },
  });

const adresse = (lage: Lage, bis: number): Bildtext =>
  ({ von: 0, bis, ort: 'unten', y: lage === 'hoch' ? 0.76 : 0.82, groesse: 1.3, text: { de: 'orrery3d.de', en: 'orrery3d.de' } });

/** Draufsicht: Die Zeichnung bedeckt das Bild, dahinter stehen nur Sterne. */
function draufsicht(dauer: number): Pick<Einstellung, 'art' | 'preset' | 'anzeige' | 'sichtbar' | 'punkte' | 'tageJeSekunde' | 'quellen'> {
  return {
    art: 'kamera', preset: 'realistisch', anzeige: GRUND, sichtbar: [], tageJeSekunde: 0, quellen: [],
    punkte: [0, dauer].map((t) => ({ t, ziel: 'sun', distanzKm: 3e9, azGrad: 0, elGrad: 89, bezug: 'absolut' as const })),
  };
}

interface Kamera {
  ziel: string; jd: number; rate?: number; radien: Record<Lage, number>; az: number; dreh: number; el?: number;
  anzeige?: Einstellung['anzeige']; sichtbar?: readonly string[];
}

/** Ruhige Fahrt an einem Körper; im Hochformat rutscht er etwas unter den Titel. */
function nah(lage: Lage, dauer: number, k: Kamera): Pick<Einstellung, 'art' | 'preset' | 'anzeige' | 'sichtbar' | 'punkte' | 'jdStart' | 'tageJeSekunde' | 'versatzY' | 'quellen'> {
  const punkt = (t: number, az: number): Kamerapunkt =>
    ({ t, ziel: k.ziel, radien: k.radien[lage], azGrad: az, elGrad: k.el ?? 8, bezug: 'sonne' });
  return {
    art: 'kamera', preset: 'realistisch', anzeige: { ...GRUND, ...k.anzeige }, quellen: [],
    ...(k.sichtbar ? { sichtbar: k.sichtbar } : {}),
    jdStart: k.jd, tageJeSekunde: k.rate ?? 0.01, versatzY: lage === 'hoch' ? [0.05, 0.05] : [0.04, 0.04],
    punkte: [punkt(0, k.az), punkt(dauer, k.az + k.dreh)],
  };
}

/** Blick an den Himmel, auf die Gegend des Mars; die Uhr läuft nach `zeit`. */
function himmel(
  lage: Lage, dauer: number, zeit: NonNullable<Einstellung['zeit']>, einblendung: Einblendung,
): Pick<Einstellung, 'art' | 'preset' | 'anzeige' | 'sichtbar' | 'himmel' | 'jdStart' | 'tageJeSekunde' | 'zeit' | 'einblendung' | 'dauer' | 'quellen'> {
  return {
    art: 'himmel', dauer, preset: 'realistisch', anzeige: GRUND, sichtbar: [], quellen: [],
    jdStart: zeit[0]!.jd, tageJeSekunde: 0, zeit, einblendung,
    himmel: { ziel: 'mars', fovGrad: HIMMEL_FOV[lage], richtung: HIMMEL_MITTE },
  };
}

/* ---------- Anfang und Schluss ---------- */

function heute(lage: Lage, sprache: Sprache): Einstellung {
  const dauer = dauerThema('mars-heute', 7.5, sprache);
  return {
    id: 'mars-heute',
    ...himmel(lage, dauer, [
      { t: 0, jd: JD_NOVEMBER + 14 }, { t: dauer * 0.66, jd: JD_STILLSTAND }, { t: dauer, jd: JD_STILLSTAND + 0.3 },
    ], 'marsspur'),
    sprechtext: {
      de: 'Heute, am 10. Januar 2027, bleibt der Mars am Himmel stehen. Und dann läuft er rückwärts.',
      en: 'Today, on 10 January 2027, Mars stands still in the sky. And then it moves backwards.',
    },
    aussprache: {
      de: 'Heute, am zehnten Januar zweitausendsiebenundzwanzig, bleibt der Mars am Himmel stehen. Und dann läuft er rückwärts.',
      en: 'Today, on the tenth of January twenty twenty-seven, Mars stands still in the sky. And then it moves backwards.',
    },
    bildtexte: [
      titel(lage, dauer, { de: 'Heute bleibt\nder Mars stehen', en: 'Today,\nMars stands still' }, 1.75, 0.13),
      titel(lage, dauer, { de: '10. Januar 2027', en: '10 January 2027' }, 1.2, 0.22),
    ],
  };
}

function schleife(lage: Lage, sprache: Sprache): Einstellung {
  const dauer = dauerThema('mars-schleife', 11, sprache);
  return {
    id: 'mars-schleife',
    ...himmel(lage, dauer, [
      { t: 0, jd: JD_NOVEMBER }, { t: dauer * 0.34, jd: JD_STILLSTAND }, { t: dauer * 0.74, jd: JD_WIEDER_VOR },
      { t: dauer - 0.8, jd: JD_JUNI_2027 }, { t: dauer, jd: JD_JUNI_2027 },
    ], 'marsspur'),
    sprechtext: {
      de: 'Monatelang ist er vor den Sternen nach Osten gewandert. Jetzt geht es zurück nach Westen, bis Anfang April. Dann kehrt er wieder um.',
      en: 'For months, it has drifted east among the stars. Now it heads back west, until early April. Then it turns around again.',
    },
    bildtexte: [titel(lage, dauer, { de: 'Die Mars-Schleife', en: 'The loop of Mars' }, 1.6, 0.13)],
  };
}

/** Erde überholt Mars: Draufsicht mit Sichtlinie und dem Ort, an dem wir ihn am Himmel sehen. */
function ueberholen(lage: Lage, id: string, dauer: number, sprechtext: Text): Einstellung {
  return {
    id, dauer, ...draufsicht(dauer), jdStart: JD_NOVEMBER,
    zeit: [{ t: 0, jd: JD_NOVEMBER }, { t: dauer - 0.6, jd: JD_JUNI_2027 }, { t: dauer, jd: JD_JUNI_2027 }],
    einblendung: 'marsueberholt', sprechtext,
    bildtexte: [titel(lage, dauer, { de: 'Die Erde überholt', en: 'Earth overtakes' }, 1.6, 0.11)],
  };
}

function warum(lage: Lage, sprache: Sprache): Einstellung {
  return ueberholen(lage, 'mars-warum', dauerThema('mars-warum', 13, sprache), {
    de: 'In Wirklichkeit dreht der Mars nie um. Die Erde läuft auf der Innenbahn, sie ist schneller und überholt ihn. Wie ein Auto, an dem man vorbeifährt: Es scheint zurückzurutschen.',
    en: 'In reality, Mars never turns around. Earth is on the inside lane, it is faster, and it passes Mars. Like a car you overtake: it seems to slip backwards.',
  });
}

function kurz(lage: Lage, sprache: Sprache): Einstellung {
  return ueberholen(lage, 'mars-kurz', dauerThema('mars-kurz', 5, sprache), {
    de: 'Er dreht aber nicht wirklich um: Die Erde überholt ihn auf der Innenbahn.',
    en: 'But it does not really turn around: Earth is overtaking it on the inside lane.',
  });
}

function mehr(lage: Lage, sprache: Sprache): Einstellung {
  const dauer = dauerThema('mars-mehr', 3.5, sprache);
  return {
    id: 'mars-mehr', dauer,
    ...nah(lage, dauer, { ziel: 'mars', jd: JD_OPPOSITION_MARS, radien: { hoch: 6.2, quer: 4.6 }, az: 26, dreh: -14 }),
    sprechtext: {
      de: 'Was der Mars sonst noch anstellt, zeigt das ganze Video.',
      en: 'The full video shows what else Mars is up to.',
    },
    bildtexte: [titel(lage, dauer, { de: 'Das ganze Video', en: 'The full video' }, 1.75, 0.15)],
  };
}

function schluss(lage: Lage, sprache: Sprache): Einstellung {
  const dauer = dauerThema('mars-schluss', 11, sprache);
  return {
    id: 'mars-schluss', dauer,
    ...nah(lage, dauer, { ziel: 'mars', jd: JD_OPPOSITION_MARS, rate: 0.02, radien: { hoch: 6.4, quer: 4.8 }, az: 30, dreh: -24 }),
    sprechtext: {
      de: 'Am 19. Februar steht der Mars in Opposition: die ganze Nacht am Himmel und so hell wie seit zwei Jahren nicht. Sehen Sie selbst, auf orrery3d.de.',
      en: 'On 19 February, Mars reaches opposition: visible all night and brighter than at any time in two years. See for yourself, at orrery3d.de.',
    },
    aussprache: {
      de: 'Am neunzehnten Februar steht der Mars in Opposition: die ganze Nacht am Himmel und so hell wie seit zwei Jahren nicht. Sehen Sie selbst, auf Orrerie drei Deh, Punkt, Deh, Eh.',
      en: 'On the nineteenth of February, Mars reaches opposition: visible all night and brighter than at any time in two years. See for yourself, at Orrery three D dot D E.',
    },
    bildtexte: [
      titel(lage, dauer, { de: '19. Februar 2027', en: '19 February 2027' }, 1.75, 0.13),
      titel(lage, dauer, { de: 'Mars in Opposition', en: 'Mars at opposition' }, 1.2, 0.2),
      adresse(lage, dauer),
    ],
  };
}

/* ---------- Kapitel „Muster“ ---------- */

export function muster(lage: Lage, sprache: Sprache): Einstellung[] {
  const frage = dauerThema('muster-frage', 4, sprache);
  const fest = dauerThema('muster-fest', 8, sprache);
  const jahre = dauerThema('muster-jahre', 8, sprache);
  const wahr = dauerThema('muster-wahr', 6.5, sprache);
  const jetzt = dauerThema('muster-jetzt', 6, sprache);
  return [
    {
      id: 'muster-frage', dauer: frage, ...draufsicht(frage), jdStart: JD_MUSTER_BIS - 900,
      zeit: [{ t: 0, jd: JD_MUSTER_BIS - 900 }, { t: frage, jd: JD_MUSTER_BIS }],
      einblendung: 'musterfrage',
      sprechtext: {
        de: 'Dieses Muster zeichnet der Mars um die Erde.',
        en: 'This is the pattern Mars draws around Earth.',
      },
      bildtexte: [titel(lage, frage, { de: 'Dieses Muster zeichnet\nder Mars um die Erde', en: 'This is the pattern\nMars draws around Earth' }, 1.5, 0.135)],
    },
    {
      id: 'muster-fest', dauer: fest, ...draufsicht(fest), jdStart: JD_SCHLEIFE_VON,
      zeit: [{ t: 0, jd: JD_SCHLEIFE_VON }, { t: fest - 0.6, jd: JD_SCHLEIFE_BIS }, { t: fest, jd: JD_SCHLEIFE_BIS }],
      einblendung: 'musterfest',
      sprechtext: {
        de: 'Wir halten die Erde fest und schauen von oben zu. Der Mars kommt näher, macht eine Schleife und entfernt sich wieder.',
        en: 'We hold Earth still and watch from above. Mars comes closer, makes a loop and moves away again.',
      },
      bildtexte: [titel(lage, fest, { de: 'Die Erde steht still', en: 'Earth held still' }, 1.6, 0.11)],
    },
    {
      id: 'muster-jahre', dauer: jahre, ...draufsicht(jahre), jdStart: JD_MUSTER_VON,
      zeit: [{ t: 0, jd: JD_MUSTER_VON }, { t: jahre - 1.2, jd: JD_MUSTER_BIS }, { t: jahre, jd: JD_MUSTER_BIS }],
      einblendung: 'musterjahre',
      sprechtext: {
        de: 'Alle 26 Monate folgt die nächste Schleife. Nach 15 Jahren sind es sieben, und das Muster schließt sich fast.',
        en: 'Every 26 months, another loop follows. After 15 years there are seven, and the pattern almost closes.',
      },
      aussprache: {
        de: 'Alle sechsundzwanzig Monate folgt die nächste Schleife. Nach fünfzehn Jahren sind es sieben, und das Muster schließt sich fast.',
        en: 'Every twenty-six months, another loop follows. After fifteen years there are seven, and the pattern almost closes.',
      },
      bildtexte: [titel(lage, jahre, { de: 'Alle 26 Monate', en: 'Every 26 months' }, 1.6, 0.11)],
    },
    {
      id: 'muster-wahr', dauer: wahr, ...draufsicht(wahr), jdStart: JD_NOVEMBER,
      zeit: [{ t: 0, jd: JD_NOVEMBER - 120 }, { t: wahr, jd: JD_NOVEMBER + 420 }],
      einblendung: 'musterwahr',
      sprechtext: {
        de: 'In Wahrheit kreisen beide um die Sonne. Die Schleifen sehen wir nur, weil wir selbst mitfahren.',
        en: 'In truth, both circle the Sun. We only see the loops because we are moving, too.',
      },
      bildtexte: [titel(lage, wahr, { de: 'Beide um die Sonne', en: 'Both circle the Sun' }, 1.6, 0.11)],
    },
    {
      id: 'muster-jetzt', dauer: jetzt, ...draufsicht(jetzt), jdStart: JD_NEUER_BOGEN,
      zeit: [{ t: 0, jd: JD_NEUER_BOGEN }, { t: jetzt - 1.6, jd: JD_OPPOSITION_MARS }, { t: jetzt, jd: JD_OPPOSITION_MARS }],
      einblendung: 'musterjetzt',
      sprechtext: {
        de: 'Gerade beginnt eine neue: Im Februar kommt uns der Mars am nächsten.',
        en: 'A new one is starting right now: in February, Mars is at its closest.',
      },
      bildtexte: [titel(lage, jetzt, { de: 'Die nächste Schleife', en: 'The next loop' }, 1.6, 0.11)],
    },
  ];
}

/** Gezeichnetes Bild: Die Einblendung deckt alles, die Uhr gibt ihr die Zeit seit Beginn. */
function gezeichnet(dauer: number): Pick<Einstellung, 'art' | 'preset' | 'anzeige' | 'sichtbar' | 'punkte' | 'jdStart' | 'tageJeSekunde' | 'quellen'> {
  return { ...draufsicht(dauer), jdStart: JD_KAPITEL, tageJeSekunde: KAPITEL_RATE };
}

export function groesse(lage: Lage, sprache: Sprache): Einstellung[] {
  const frage = dauerThema('groesse-frage', 4.5, sprache);
  const nein = dauerThema('groesse-nein', 6, sprache);
  const vergleich = dauerThema('groesse-vergleich', 7, sprache);
  const fernrohr = dauerThema('groesse-fernrohr', 7.5, sprache);
  const hell = dauerThema('groesse-hell', 5.5, sprache);
  return [
    {
      id: 'groesse-frage', dauer: frage, ...gezeichnet(frage), einblendung: 'groessefrage',
      sprechtext: {
        de: 'Wird der Mars im Februar so groß wie der Vollmond?',
        en: 'Will Mars look as big as the full Moon this February?',
      },
      bildtexte: [titel(lage, frage, { de: 'So groß wie\nder Vollmond?', en: 'As big as\nthe full Moon?' }, 1.6, 0.135)],
    },
    {
      id: 'groesse-nein', dauer: nein, ...gezeichnet(nein), einblendung: 'groessenein',
      sprechtext: {
        de: 'Nein. Diese Geschichte macht seit 2003 immer wieder die Runde, und sie stimmt nie.',
        en: 'No. This story has been going around since 2003, and it is never true.',
      },
      aussprache: {
        de: 'Nein. Diese Geschichte macht seit zweitausenddrei immer wieder die Runde, und sie stimmt nie.',
        en: 'No. This story has been going around since two thousand and three, and it is never true.',
      },
      bildtexte: [titel(lage, nein, { de: 'Nein!', en: 'No!' }, 2.4, 0.11),
        titel(lage, nein, { de: 'Ein Gerücht seit 2003', en: 'A rumour since 2003' }, 1.15, 0.2)],
    },
    {
      id: 'groesse-vergleich', dauer: vergleich, ...gezeichnet(vergleich), einblendung: 'groessevergleich',
      sprechtext: {
        de: 'So sieht es wirklich aus. Erst 140 Marsscheiben nebeneinander sind so breit wie der Vollmond.',
        en: 'This is what it really looks like. It takes 140 Mars discs side by side to span the full Moon.',
      },
      aussprache: {
        de: 'So sieht es wirklich aus. Erst hundertvierzig Marsscheiben nebeneinander sind so breit wie der Vollmond.',
        en: 'This is what it really looks like. It takes one hundred and forty Mars discs side by side to span the full Moon.',
      },
      bildtexte: [titel(lage, vergleich, { de: 'So ist es wirklich', en: 'The real sizes' }, 1.6, 0.11)],
    },
    {
      id: 'groesse-fernrohr', dauer: fernrohr, ...gezeichnet(fernrohr), einblendung: 'groessefernrohr',
      sprechtext: {
        de: 'Im Fernrohr, bei 140-facher Vergrößerung, wirkt der Mars dann so groß wie der Mond mit bloßem Auge.',
        en: 'Through a telescope, at 140 times magnification, Mars looks as big as the Moon does to the naked eye.',
      },
      aussprache: {
        de: 'Im Fernrohr, bei hundertvierzigfacher Vergrößerung, wirkt der Mars dann so groß wie der Mond mit bloßem Auge.',
        en: 'Through a telescope, at one hundred and forty times magnification, Mars looks as big as the Moon does to the naked eye.',
      },
      bildtexte: [titel(lage, fernrohr, { de: '140-fach vergrößert', en: 'Magnified 140 times' }, 1.45, 0.11)],
    },
    {
      id: 'groesse-hell', art: 'himmel', dauer: hell, preset: 'realistisch', anzeige: GRUND, sichtbar: [], quellen: [],
      jdStart: JD_HELL, tageJeSekunde: 0.2, einblendung: 'groessehell',
      himmel: { ziel: 'mars', fovGrad: HELL_FOV[lage], richtung: HELL_MITTE[lage] },
      sprechtext: {
        de: 'Hell wird er trotzdem: Im Februar überstrahlt er alle Sterne außer Sirius.',
        en: 'It will be bright, though: in February, it outshines every star except Sirius.',
      },
      bildtexte: [titel(lage, hell, { de: 'Heller als alle\nSterne außer Sirius', en: 'Brighter than every\nstar but Sirius' }, 1.45, 0.135)],
    },
  ];
}

/** Mehr Licht für Phobos, sonst wirkt der dunkle Mond auf dem Handy flau. */
const PHOBOS_LICHT = { brightness: 2, nightFill: 0.35 };

/** Ruhige Fahrt an Phobos in der 3D-Szene. */
function beiPhobos(
  lage: Lage, dauer: number, k: { radien: Record<Lage, number>; az: number; dreh: number; el: number; bezug: 'sonne' | 'absolut' },
): Pick<Einstellung, 'art' | 'preset' | 'anzeige' | 'punkte' | 'jdStart' | 'tageJeSekunde' | 'versatzY' | 'quellen'> {
  const punkt = (t: number, az: number): Kamerapunkt =>
    ({ t, ziel: 'phobos', radien: k.radien[lage], azGrad: az, elGrad: k.el, bezug: k.bezug });
  return {
    art: 'kamera', preset: 'realistisch', anzeige: GRUND, quellen: [], jdStart: JD_PHOBOS, tageJeSekunde: 0.0003,
    versatzY: lage === 'hoch' ? [0.03, 0.03] : [0.05, 0.05], punkte: [punkt(0, k.az), punkt(dauer, k.az + k.dreh)],
  };
}

export function phobos(lage: Lage, sprache: Sprache): Einstellung[] {
  const frage = dauerThema('phobos-frage', 6.5, sprache);
  const warum = dauerThema('phobos-warum', 10.5, sprache);
  const nahe = dauerThema('phobos-nah', 9, sprache);
  const mmx = dauerThema('phobos-mmx', 7.5, sprache);
  return [
    {
      id: 'phobos-frage', dauer: frage,
      ...beiPhobos(lage, frage, { radien: { hoch: 9, quer: 8 }, az: -44, dreh: 18, el: -22, bezug: 'absolut' }),
      sprechtext: {
        de: 'Dieser Mond geht im Westen auf und im Osten unter: Phobos, ein Mond des Mars.',
        en: 'This moon rises in the west and sets in the east: Phobos, a moon of Mars.',
      },
      bildtexte: [
        titel(lage, frage, { de: 'Aufgang im Westen', en: 'Rising in the west' }, 1.6, 0.12),
        titel(lage, frage, { de: 'Phobos, ein Marsmond', en: 'Phobos, a moon of Mars' }, 1.15, 0.2),
      ],
    },
    {
      id: 'phobos-warum', dauer: warum, ...draufsicht(warum), jdStart: JD_PHOBOS,
      // Ein voller Marstag.
      zeit: [{ t: 0, jd: JD_PHOBOS }, { t: warum - 0.8, jd: JD_PHOBOS + MARSTAG }, { t: warum, jd: JD_PHOBOS + MARSTAG }],
      einblendung: 'phobosuhr',
      sprechtext: {
        de: 'Er umrundet den Mars in weniger als acht Stunden. Der Mars selbst braucht für eine Drehung mehr als vierundzwanzig. Der Mond ist schneller als der Boden unter ihm.',
        en: 'It circles Mars in less than eight hours. Mars itself takes more than 24 to turn once. The moon is faster than the ground below it.',
      },
      aussprache: {
        de: 'Er umrundet den Mars in weniger als acht Stunden. Der Mars selbst braucht für eine Drehung mehr als vierundzwanzig. Der Mond ist schneller als der Boden unter ihm.',
        en: 'It circles Mars in less than eight hours. Mars itself takes more than twenty-four to turn once. The moon is faster than the ground below it.',
      },
      bildtexte: [titel(lage, warum, { de: 'Schneller als der Boden', en: 'Faster than the ground' }, 1.4, 0.11)],
    },
    {
      id: 'phobos-nah', dauer: nahe, ...gezeichnet(nahe), einblendung: 'phobosnah',
      sprechtext: {
        de: 'Phobos fliegt nur 6000 Kilometer über dem Boden und kommt langsam näher. In rund 50 Millionen Jahren stürzt er ab oder zerbricht.',
        en: 'Phobos flies just 6,000 kilometres above the ground and is slowly getting closer. In about 50 million years, it will crash or break apart.',
      },
      aussprache: {
        de: 'Phobos fliegt nur sechstausend Kilometer über dem Boden und kommt langsam näher. In rund fünfzig Millionen Jahren stürzt er ab oder zerbricht.',
        en: 'Phobos flies just six thousand kilometres above the ground and is slowly getting closer. In about fifty million years, it will crash or break apart.',
      },
      bildtexte: [titel(lage, nahe, { de: 'Ganz dicht am Mars', en: 'Very close to Mars' }, 1.5, 0.11)],
    },
    {
      id: 'phobos-mmx', dauer: mmx,
      ...beiPhobos(lage, mmx, { radien: { hoch: 6, quer: 4.6 }, az: 30, dreh: 26, el: 10, bezug: 'sonne' }),
      anzeige: { ...GRUND, ...PHOBOS_LICHT },
      sprechtext: {
        de: 'Vorher bekommt er Besuch: Die japanische Sonde MMX ist unterwegs und soll Proben von ihm zur Erde bringen.',
        en: 'Before that, it gets a visitor: Japan’s MMX probe is on its way to bring samples back to Earth.',
      },
      aussprache: {
        de: 'Vorher bekommt er Besuch: Die japanische Sonde Em Em Ix ist unterwegs und soll Proben von ihm zur Erde bringen.',
        en: 'Before that, it gets a visitor: Japan’s Em Em Ex probe is on its way to bring samples back to Earth.',
      },
      bildtexte: [
        titel(lage, mmx, { de: 'Besuch: MMX', en: 'A visitor: MMX' }, 1.75, 0.12),
        titel(lage, mmx, { de: 'Japans Sonde, unterwegs\nseit Oktober 2026', en: 'Japan’s probe, en route\nsince October 2026' }, 1.1, 0.205),
        {
          von: 0, bis: mmx, ort: 'unten', y: lage === 'hoch' ? 0.74 : 0.82, groesse: 1.15,
          text: { de: 'Ziel: Proben zur Erde', en: 'Goal: samples to Earth' },
        },
      ],
    },
  ];
}

export function startfenster(lage: Lage, sprache: Sprache): Einstellung[] {
  const frage = dauerThema('fenster-frage', 4, sprache);
  const bahn = dauerThema('fenster-bahn', 8.5, sprache);
  const ziel = dauerThema('fenster-ziel', 5.5, sprache);
  const takt = dauerThema('fenster-takt', 8.5, sprache);
  /** Bis hierhin fliegt die Sonde in „fenster-bahn“, dort macht „fenster-ziel“ weiter. */
  const unterwegs = JD_START + 110;
  return [
    {
      id: 'fenster-frage', dauer: frage, ...draufsicht(frage), jdStart: JD_START - 130,
      zeit: [{ t: 0, jd: JD_START - 130 }, { t: frage, jd: JD_START - BAHN_VORLAUF }],
      einblendung: 'fensterfrage',
      sprechtext: {
        de: 'Warum fliegt man nur alle 26 Monate zum Mars?',
        en: 'Why can we only fly to Mars every 26 months?',
      },
      aussprache: {
        de: 'Warum fliegt man nur alle sechsundzwanzig Monate zum Mars?',
        en: 'Why can we only fly to Mars every twenty-six months?',
      },
      bildtexte: [titel(lage, frage, { de: 'Nur alle\n26 Monate?', en: 'Only every\n26 months?' }, 1.6, 0.135)],
    },
    {
      id: 'fenster-bahn', dauer: bahn, ...draufsicht(bahn), jdStart: JD_START - BAHN_VORLAUF,
      zeit: [{ t: 0, jd: JD_START - BAHN_VORLAUF }, { t: BAHN_VORLAUF, jd: JD_START }, { t: bahn, jd: unterwegs }],
      einblendung: 'fensterbahn',
      sprechtext: {
        de: 'Eine Sonde fliegt nicht geradeaus. Sie folgt rund einer halben Bahn um die Sonne, von der Erdbahn hinaus zur Marsbahn.',
        en: 'A probe does not fly straight. It coasts about halfway round the Sun, from Earth’s orbit out to that of Mars.',
      },
      bildtexte: [titel(lage, bahn, { de: 'Eine halbe Bahn', en: 'Half an orbit' }, 1.6, 0.11)],
    },
    {
      id: 'fenster-ziel', dauer: ziel, ...draufsicht(ziel), jdStart: unterwegs,
      zeit: [{ t: 0, jd: unterwegs }, { t: ziel - 1.8, jd: JD_ANKUNFT }, { t: ziel, jd: JD_ANKUNFT }],
      einblendung: 'fensterziel',
      sprechtext: {
        de: 'Das dauert gut acht Monate. Und genau dann muss auch der Mars dort ankommen.',
        en: 'That takes more than eight months. And Mars has to arrive there at exactly the same time.',
      },
      bildtexte: [titel(lage, ziel, { de: 'Gut 8 Monate', en: 'Over 8 months' }, 1.6, 0.11)],
    },
    {
      id: 'fenster-takt', dauer: takt, ...draufsicht(takt), jdStart: JD_START,
      // Bis eine halbe Bahn wieder beim Mars endet (05.12.2028).
      zeit: [{ t: 0, jd: JD_START }, { t: 0.8, jd: JD_START + 5 }, { t: takt - 2.2, jd: JD_FENSTER_2028 }, { t: takt, jd: JD_FENSTER_2028 }],
      einblendung: 'fenstertakt',
      sprechtext: {
        de: 'So stehen die beiden nur alle 26 Monate. Das letzte Startfenster war Ende 2026, das nächste kommt Ende 2028.',
        en: 'The two line up like this only every 26 months. The last launch window was in late 2026, the next one comes in late 2028.',
      },
      aussprache: {
        de: 'So stehen die beiden nur alle sechsundzwanzig Monate. Das letzte Startfenster war Ende zweitausendsechsundzwanzig, das nächste kommt Ende zweitausendachtundzwanzig.',
        en: 'The two line up like this only every twenty-six months. The last launch window was in late twenty twenty-six, the next one comes in late twenty twenty-eight.',
      },
      bildtexte: [titel(lage, takt, { de: 'Nächstes Fenster\nEnde 2028', en: 'Next window\nlate 2028' }, 1.45, 0.12)],
    },
  ];
}

export function erdblick(lage: Lage, sprache: Sprache): Einstellung[] {
  const frage = dauerThema('erdblick-frage', 3, sprache);
  const stern = dauerThema('erdblick-abend', 3.5, sprache);
  const mond = dauerThema('erdblick-mond', 4, sprache);
  const sichel = dauerThema('erdblick-sichel', 6.5, sprache);
  const alle = dauerThema('erdblick-alle', 4.5, sprache);
  const abend = (dauer: number): ReturnType<typeof gezeichnet> => ({ ...gezeichnet(dauer), jdStart: JD_ERDBLICK });
  return [
    {
      id: 'erdblick-frage', dauer: frage, ...abend(frage), einblendung: 'erdblickfrage',
      sprechtext: { de: 'So sieht die Erde vom Mars aus.', en: 'This is what Earth looks like from Mars.' },
      bildtexte: [titel(lage, frage, { de: 'Die Erde\nvom Mars aus', en: 'Earth\nfrom Mars' }, 1.6, 0.135)],
    },
    {
      id: 'erdblick-abend', dauer: stern, ...abend(stern), einblendung: 'erdblickabend',
      sprechtext: { de: 'Ein Abendstern, so wie bei uns die Venus.', en: 'An evening star, just like Venus is for us.' },
      bildtexte: [titel(lage, stern, { de: 'Ein Abendstern', en: 'An evening star' }, 1.6, 0.11)],
    },
    {
      id: 'erdblick-mond', dauer: mond, ...abend(mond), einblendung: 'erdblickmond',
      sprechtext: { de: 'Dicht daneben steht ein zweiter, schwacher Punkt: unser Mond.', en: 'Right beside it is a second, faint dot: our Moon.' },
      bildtexte: [titel(lage, mond, { de: 'Und unser Mond', en: 'And our Moon' }, 1.6, 0.11)],
    },
    {
      id: 'erdblick-sichel', dauer: sichel, ...abend(sichel), einblendung: 'erdblicksichel',
      sprechtext: {
        de: 'Im Fernrohr wäre die Erde gerade eine Sichel, denn bald stehen wir zwischen Sonne und Mars.',
        en: 'Through a telescope, Earth would now be a crescent, because we will soon be between the Sun and Mars.',
      },
      bildtexte: [titel(lage, sichel, { de: 'Eine Sichel', en: 'A crescent' }, 1.75, 0.11)],
    },
    {
      id: 'erdblick-alle', dauer: alle, ...abend(alle), einblendung: 'erdblickalle',
      sprechtext: {
        de: 'Alle Menschen, alle Meere, alle Berge: ein Lichtpunkt.',
        en: 'All the people, all the seas, all the mountains: one point of light.',
      },
      bildtexte: [titel(lage, alle, { de: 'Ein Lichtpunkt', en: 'One point of light' }, 1.6, 0.11)],
    },
  ];
}

/* ---------- Bücher ---------- */

const hochfassung = (id: string, einstellungen: Einstellung[]): Drehbuch =>
  ({ id, breite: 540, hoehe: 960, fps: 30, ton: TON_THEMEN, einstellungen });

/** Short: das Kapitel und der gemeinsame Schluss „Sehen Sie selbst“. */
const short = (
  sprache: Sprache, id: string, kapitel: Einstellung[], ziel = 'mars', jd = JD_OPPOSITION_MARS, anzeige: Einstellung['anzeige'] = {},
): Drehbuch => hochfassung(id, [...kapitel, selbst(sprache, ziel, jd, anzeige, 30)]);

const kapitel = (einstellungen: Einstellung[], de: string, en: string): Einstellung[] =>
  einstellungen.map((e, i) => (i === 0 ? { ...e, kapitel: { de, en } } : e));

/** Die Bücher der Mars-Woche in einer Sprache (Dauern wie bei `themenShorts`). */
export const marsBuecher = (sprache: Sprache): Record<string, Drehbuch> => ({
  'thema-mars-lang': {
    id: 'thema-mars-lang', breite: 960, hoehe: 540, fps: 30, ton: TON_THEMEN,
    einstellungen: [
      ...kapitel([heute('quer', sprache), schleife('quer', sprache), warum('quer', sprache)], 'Der Mars bleibt stehen', 'Mars stands still'),
      ...kapitel(muster('quer', sprache), 'Das Muster um die Erde', 'The pattern around Earth'),
      ...kapitel(groesse('quer', sprache), 'So groß wie der Vollmond?', 'As big as the full Moon?'),
      ...kapitel(phobos('quer', sprache), 'Der Mond Phobos', 'The moon Phobos'),
      ...kapitel(startfenster('quer', sprache), 'Das Startfenster', 'The launch window'),
      ...kapitel(erdblick('quer', sprache), 'Die Erde vom Mars', 'Earth from Mars'),
      ...kapitel([schluss('quer', sprache)], 'Opposition am 19. Februar', 'Opposition on 19 February'),
    ],
  },
  'thema-mars-teaser': hochfassung('thema-mars-teaser', [heute('hoch', sprache), kurz('hoch', sprache), mehr('hoch', sprache)]),
  'thema-muster': short(sprache, 'thema-muster', muster('hoch', sprache)),
  'thema-marsgroesse': short(sprache, 'thema-marsgroesse', groesse('hoch', sprache)),
  'thema-phobos': short(sprache, 'thema-phobos', phobos('hoch', sprache), 'phobos', JD_PHOBOS, PHOBOS_LICHT),
  'thema-startfenster': short(sprache, 'thema-startfenster', startfenster('hoch', sprache)),
  'thema-erdblick': short(sprache, 'thema-erdblick', erdblick('hoch', sprache), 'earth', JD_ERDBLICK),
});
