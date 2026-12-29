/**
 * Hauptvideo zu den Wissensseiten: zwei Fragen, dann die Seiten selbst (Übersicht, kurze und
 * genaue Antwort, Vorlesen, Sprung in die Simulation). Querformat, Endfassung 2560×1440.
 * Reine Daten, keine Importe aus src/.
 */
import type { Drehbuch, Einstellung, Sprache, WebseitenAngaben } from './drehbuch.ts';
import { dauerFuer, frageBild } from './drehbuch-fragen.ts';

type Text = Record<Sprache, string>;

const MOND: Text = { de: 'de/gebundene-rotation/', en: 'en/tidal-locking/' };
const RINGE: Text = { de: 'de/planetenringe/', en: 'en/planetary-rings/' };
const HOEREN = '.anhoeren-platz button';
const ADRESSE: Text = { de: 'orrery3d.de/wissen', en: 'orrery3d.de/wissen' };

interface Angaben {
  id: string; text: Text; stimme?: Text; seite?: Einstellung['seite'];
  kapitel?: Text; bildtext?: Text; schaetzung: number;
  /** Bekommt die Dauer der Einstellung. */
  web: (dauer: number) => Omit<WebseitenAngaben, 'breite'>;
}

function webseite({ id, text, stimme, seite, kapitel, bildtext, schaetzung, web }: Angaben): Einstellung {
  const dauer = dauerFuer(id, schaetzung);
  return {
    id, dauer, art: 'webseite', jdStart: 2461414.92, tageJeSekunde: 0, preset: 'schaubild', anzeige: {}, quellen: [],
    webseite: { breite: 1280, ...web(dauer) }, uebergang: 'schnitt', sprechtext: text,
    ...(stimme ? { aussprache: stimme } : {}), ...(seite ? { seite } : {}), ...(kapitel ? { kapitel } : {}),
    ...(bildtext ? { bildtexte: [{ von: 0.4, bis: dauer, ort: 'unten' as const, groesse: 1.5, text: bildtext }] } : {}),
  };
}

export const WISSEN: Drehbuch = {
  id: 'wissen', breite: 960, hoehe: 540, fps: 30,
  einstellungen: [
    { ...frageBild('mond'), kapitel: { de: 'Fragen und die neuen Wissensseiten', en: 'Questions and the new knowledge pages' } },
    frageBild('pluto'),
    webseite({
      id: 'uebersicht', schaetzung: 9,
      text: {
        de: 'Die Antworten gibt es jetzt auf orrery3d.de. Jeder Planet, viele Monde und die großen Fragen haben dort eine eigene Seite.',
        en: 'The answers are now on orrery3d.de. Every planet, many moons and the big questions have a page of their own there.',
      },
      stimme: {
        de: 'Die Antworten gibt es jetzt auf Orrerie drei De Punkt De Eh. Jeder Planet, viele Monde und die großen Fragen haben dort eine eigene Seite.',
        en: 'The answers are now on Orrery three D dot D E. Every planet, many moons and the big questions have a page of their own there.',
      },
      web: (d) => ({
        pfad: { de: 'de/', en: 'en/' },
        weg: [{ t: 0, sel: '', versatz: 0 }, { t: 3, sel: '', versatz: 0 }, { t: d, sel: '#gruppe-5', versatz: -300 }],
      }),
    }),
    webseite({
      id: 'antwort', schaetzung: 7, kapitel: { de: 'Kurz, genauer und zum Anhören', en: 'Short, detailed and read aloud' },
      text: {
        de: 'Oben steht eine kurze Antwort, leicht verständlich. Darunter wird es genauer, mit Zahlen und Quellen.',
        en: 'At the top there is a short answer, easy to understand. Below it goes into more detail, with figures and sources.',
      },
      web: (d) => ({
        pfad: MOND,
        weg: [{ t: 0, sel: '', versatz: 0 }, { t: 2.6, sel: '', versatz: 0 }, { t: 4.4, sel: '#genauer', versatz: -140 }, { t: 5, sel: '#genauer', versatz: -140 }, { t: d, sel: '#quellen', versatz: -420 }],
      }),
    }),
    webseite({
      id: 'anhoeren', schaetzung: 3.5,
      text: { de: 'Und wer lieber zuhört, lässt sich die Seite vorlesen.', en: 'And if you would rather listen, have the page read to you.' },
      web: (d) => ({
        pfad: MOND, vorlaufSek: 3, weg: [{ t: 0, sel: '', versatz: 0 }],
        zeiger: [{ t: 0, sel: '', dx: 0.78, dy: 0.82 }, { t: 0.6, sel: '', dx: 0.78, dy: 0.82 }, { t: d - 1.5, sel: HOEREN, dx: 0.5, dy: 0.6 }],
        klicks: [{ t: d - 1.2, sel: HOEREN }],
      }),
    }),
    webseite({
      id: 'vorlesen', schaetzung: 8.5, seite: { name: { de: 'gebundene-rotation', en: 'tidal-locking' }, abschnitt: 2 },
      text: {
        de: 'Unser Mond zeigt der Erde immer dieselbe Seite. Er dreht sich zwar um sich selbst, aber genau einmal je Umlauf, so dass er der Erde nie den Rücken zukehrt.',
        en: 'Our Moon always shows the Earth the same side. It does spin, but exactly once per lap, so it never turns its back on the Earth.',
      },
      web: () => ({ pfad: MOND, vorab: [HOEREN], vorlesenAb: 2, vorlaufSek: 2, weg: [{ t: 0, sel: '', versatz: 0 }, { t: 1.6, sel: '', versatz: 150 }] }),
    }),
    webseite({
      id: 'sprung', schaetzung: 4, kapitel: { de: 'In die Simulation', en: 'Into the simulation' },
      text: { de: 'Von jeder Seite führt ein Klick direkt in die Simulation.', en: 'From every page, one click takes you straight into the simulation.' },
      web: (d) => ({
        pfad: RINGE, vorlaufSek: 2, weg: [{ t: 0, sel: '', versatz: 0 }],
        zeiger: [{ t: 0, sel: '', dx: 0.7, dy: 0.85 }, { t: 0.8, sel: '', dx: 0.7, dy: 0.85 }, { t: d - 1.2, sel: '.ansehen-knopf', dx: 0.6, dy: 0.6 }],
        klicks: [{ t: d - 0.7, sel: '.ansehen-knopf' }],
      }),
    }),
    {
      id: 'flug', dauer: Math.max(5, dauerFuer('flug', 3.5)), art: 'szene', jdStart: 2461414.92, tageJeSekunde: 0.05, preset: 'schaubild', quellen: [],
      anzeige: { labels: false, markers: false, orbits: false, spuren: false, ekliptik: false, belts: false }, szene: { id: 'ringdurchflug', seed: 1, startSek: 12 },
      uebergang: 'schnitt', sprechtext: { de: 'Hier zum Beispiel mitten durch die Ringe des Saturn.', en: 'Here, for example, right through the rings of Saturn.' },
    },
    webseite({
      id: 'sprachen', schaetzung: 5.5,
      text: {
        de: 'Auf Deutsch und Englisch, am Rechner und am Handy, kostenlos und ohne Anmeldung.',
        en: 'In German and English, on your computer and your phone, free and with no sign-up.',
      },
      // Absichtlich die jeweils andere Sprache.
      web: (d) => ({ pfad: { de: 'en/saturn/', en: 'de/saturn/' }, vorlaufSek: 1, weg: [{ t: 0, sel: '', versatz: 0 }, { t: 2, sel: '', versatz: 0 }, { t: d, sel: '#genauer', versatz: -200 }] }),
    }),
    webseite({
      id: 'einladung', schaetzung: 5.5, bildtext: ADRESSE,
      text: { de: 'Schauen Sie rein: orrery3d.de. Der Link steht in der Beschreibung.', en: 'Take a look: orrery3d.de. The link is in the description.' },
      stimme: {
        de: 'Schauen Sie rein: Orrerie drei De Punkt De Eh. Der Link steht in der Beschreibung.', en: 'Take a look: Orrery three D dot D E. The link is in the description.',
      },
      web: () => ({ pfad: { de: 'de/', en: 'en/' }, vorlaufSek: 4, weg: [{ t: 0, sel: '', versatz: 0 }] }),
    }),
  ],
};
