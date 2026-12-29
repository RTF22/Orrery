import { beforeAll, describe, expect, it } from 'vitest';
import { satzTeile, sprechfassung } from './sprechfassung.ts';
import { abschnitte, seitenHtml, seitenNamen } from './texte.ts';
import type { Abschnitt } from './texte.ts';
import { jahreszahl, zahlwort } from './zahlwort.ts';

describe('Zahlwörter', () => {
  it.each([
    [0, 'null'], [1, 'eins'], [17, 'siebzehn'], [21, 'einundzwanzig'], [100, 'hundert'], [101, 'hunderteins'],
    [1000, 'tausend'], [2100, 'zweitausendeinhundert'], [41000, 'einundvierzigtausend'],
    [101000, 'hunderteintausend'], [384400, 'dreihundertvierundachtzigtausendvierhundert'],
  ])('%i', (n, wort) => expect(zahlwort(n)).toBe(wort));

  it.each([
    [1676, 'sechzehnhundertsechsundsiebzig'], [1801, 'achtzehnhunderteins'], [2006, 'zweitausendsechs'],
    [2257, 'zweitausendzweihundertsiebenundfünfzig'],
  ])('Jahr %i', (n, wort) => expect(jahreszahl(n)).toBe(wort));
});

/** Stellen aus den Texten der Wissensseiten samt erwarteter Sprechweise. */
const FAELLE: readonly (readonly [string, string])[] = [
  ['die Sonne in rund 9,5 AE und', 'die Sonne in rund neun Komma fünf Astronomischen Einheiten und.'],
  ['nie näher als rund 17 AE.', 'nie näher als rund siebzehn Astronomische Einheiten.'],
  ['zwischen etwa 38 und 98 AE;', 'zwischen etwa achtunddreißig und achtundneunzig Astronomischen Einheiten;'],
  ['Dichte von 0,69 g/cm³ ist er', 'Dichte von null Komma sechs neun Gramm pro Kubikzentimeter ist er.'],
  ['mit einer Dichte von knapp 1 g/cm³.', 'mit einer Dichte von knapp einem Gramm pro Kubikzentimeter.'],
  ['von etwa 7 000 bis 80 000 km über den Wolken.', 'von etwa siebentausend bis achtzigtausend Kilometer über den Wolken.'],
  ['Mit 4 879 km Durchmesser ist er', 'Mit viertausendachthundertneunundsiebzig Kilometern Durchmesser ist er.'],
  ['ist etwa 4 000 km lang.', 'ist etwa viertausend Kilometer lang.'],
  ['unter einer 20 bis 30 km dicken Eiskruste.', 'unter einer zwanzig bis dreißig Kilometer dicken Eiskruste.'],
  ['zwischen 46 und 70 Millionen km.', 'zwischen sechsundvierzig und siebzig Millionen Kilometern.'],
  ['etwa 27 × 22 × 18 km.', 'etwa siebenundzwanzig mal zweiundzwanzig mal achtzehn Kilometer.'],
  ['wie in 900 m Meerestiefe.', 'wie in neunhundert Metern Meerestiefe.'],
  ['sich um 3,8 cm im Jahr entfernt.', 'sich um drei Komma acht Zentimeter im Jahr entfernt.'],
  ['rund 2 000 km/h.', 'rund zweitausend Kilometer pro Stunde.'],
  ['zwischen etwa 430 °C am Tag und −180 °C in der Nacht.',
    'zwischen etwa vierhundertdreißig Grad Celsius am Tag und minus hundertachtzig Grad Celsius in der Nacht.'],
  ['beträgt sie 23,4°.', 'beträgt sie dreiundzwanzig Komma vier Grad.'],
  ['99,86 % davon', 'Neunundneunzig Komma acht sechs Prozent davon.'],
  ['nur etwa 5 800 K heiß.', 'nur etwa fünftausendachthundert Kelvin heiß.'],
  ['dauert 24 h 37 min,', 'dauert vierundzwanzig Stunden siebenunddreißig Minuten,'],
  ['rund 69 s, das Modell', 'rund neunundsechzig Sekunden, das Modell.'],
  ['(1674–1731).', '(Sechzehnhundertvierundsiebzig bis siebzehnhunderteinunddreißig).'],
  ['Finsternisse 2026–2035;', 'Finsternisse zweitausendsechsundzwanzig bis zweitausendfünfunddreißig;'],
  ['gut 1000 Kilometer groß', 'gut tausend Kilometer groß.'],
  ['Am 14. Januar 2005 und am 1. Januar 1801.', 'Am vierzehnten Januar zweitausendfünf und am ersten Januar achtzehnhunderteins.'],
  ['Die 2:1-Resonanz', 'Die Zwei-zu-eins-Resonanz.'],
  ['Bahnresonanz von 1:2:4: Während', 'Bahnresonanz von eins zu zwei zu vier: Während.'],
  ['3:1 bei 2,50 AE', 'drei zu eins bei zwei Komma fünf null Astronomischen Einheiten.'],
  ['400-mal so groß, 84-jährigen, das 2,6-Fache', 'vierhundertmal so groß, vierundachtzigjährigen, das zwei Komma sechsfache.'],
  ['nur 1/81 ihrer Masse.', 'nur ein Einundachtzigstel ihrer Masse.'],
  ['den 2030er Jahren', 'den zweitausenddreißiger Jahren.'],
  ['L4 und L5, Epoche J2000, Klasse G2), Voyager-2-Bildern', 'El vier und El fünf, Epoche Jott zweitausend, Klasse Geh zwei), Voyager-Zwei-Bildern.'],
  ['(VSOP87, Meeus, Kapitel 47);', '(V S O P siebenundachtzig, Meeus, Kapitel siebenundvierzig);'],
  ['nach E = mc² in Strahlung', 'nach Eh gleich em zeh Quadrat in Strahlung.'],
  ['T² ∝ a³,', 'Te Quadrat ist proportional zu Ah hoch drei,'],
  ['M = E − e · sin E mit e ≈ 0,21', 'Em gleich groß Eh minus die Exzentrizität mal Sinus von groß Eh mit Exzentrizität ungefähr null Komma zwei eins.'],
  ['M = L − ϖ und Ω', 'Em gleich El minus die Länge des Perihels und Omega.'],
  ['(IAU), JPL, NSSDC, UTC, TT, NASA, ESA', '(Ih Ah Uh), J P L, N S S D C, Uh Te Zeh, Te Te, NASA, ESA.'],
  ['z. B. bzw. d. h. ca.', 'zum Beispiel beziehungsweise das heißt circa.'],
  ['als der Poldurchmesser.', 'als der Pol-Durchmesser.'],
  ['Ole Rømer, Hiʻiaka, die Sonde MESSENGER', 'Ole Römer, Hiiaka, die Sonde Messenger.'],
  ['aus genaueren Reihen (Grenzen des Modells).', 'aus genaueren Reihen.'],
  ['in London (Sammlungsobjekt). Er heißt Tellurium (Wikipedia).', 'in London. Er heißt Tellurium.'],
  ['eine Achsneigung von 0° (Grenzen des Modells). Überblick', 'eine Achsneigung von null Grad. Überblick.'],
  ['Länge des Perihels ϖ: die Richtung', 'Länge des Perihels, geschwungenes Pi: die Richtung.'],
  ['nach der exzentrischen Anomalie E auf.', 'nach der exzentrischen Anomalie groß Eh auf.'],
  ['Exzentrizität e: wie, Inklination i: die, Halbachse a: die, Länge L: wo',
    'Exzentrizität Eh: wie, Inklination Ih: die, Halbachse Ah: die, Länge El: wo.'],
  ['Pluto mit i ≈ 17°.', 'Pluto mit Neigung ungefähr siebzehn Grad.'],
  ['Unterschied 2026 rund 69 s,', 'Unterschied im Jahr zweitausendsechsundzwanzig rund neunundsechzig Sekunden,'],
  ['Zu Ende. 2005 entdeckte Cassini', 'Zu Ende. Zweitausendfünf entdeckte Cassini.'],
  ['1676 schloss er', 'Sechzehnhundertsechsundsiebzig schloss er.'],
  ['Wie genau ist Orrery? Rowleys Orrery, der Earl of Orrery.',
    'Wie genau ist Orrerie? Rowleys Orrerie, der Earl of Orrery.'],
  ['Urbain Le Verrier und Le Verrier, die Polrichtung',
    'Ürbän Lö Werrjeh und Lö Werrjeh, die Pol-Richtung.'],
  ['„Ereignisse“ (Taste K) oder Taste G.', '„Ereignisse“ (Taste Ka) oder Taste Geh.'],
  ['Rand des B-Rings, der F-Ring und der E-Ring.', 'Rand des Be-Rings, der Eff-Ring und der Eh-Ring.'],
];

/** Was die Sprechfassung als Verweis weglässt; alles andere bleibt hörbar. */
const WEGGELASSEN = ['(Grenzen des Modells)', '(Sammlungsobjekt)', '(Wikipedia)'];

describe('Sprechfassung', () => {
  it.each(FAELLE)('%s', (text, gesprochen) => expect(sprechfassung(text)).toBe(gesprochen));

  it('gibt es bisher nur deutsch', () => {
    expect(() => sprechfassung('One moon.', 'en')).toThrow('englische Sprechfassung');
  });

  it('zerlegt lange Texte nur an Satzgrenzen', () => {
    const text = 'Erster Satz. Zweiter Satz? Dritter Satz! Vierter.';
    expect(satzTeile(text, 30)).toEqual(['Erster Satz. Zweiter Satz?', 'Dritter Satz! Vierter.']);
    expect(satzTeile(text, 5).join(' ')).toBe(text);
  });
});

describe('alle deutschen Wissensseiten', () => {
  const seiten: { name: string; bloecke: Abschnitt[] }[] = [];
  beforeAll(() => {
    for (const name of seitenNamen('de')) seiten.push({ name, bloecke: abschnitte(seitenHtml(name, 'de')) });
  }, 60_000);

  it('behält im Sprechtext keine Ziffer und kein Sonderzeichen', () => {
    for (const { name, bloecke } of seiten) {
      for (const { text } of bloecke) {
        expect(sprechfassung(text).replace(/[\p{L} .,;:!?()„“”-]/gu, ''), `${name}: ${text}`).toBe('');
      }
    }
  });

  it('behält jedes Wort, das keine Regel berührt, in seiner Reihenfolge', () => {
    // Wörter, die eine Regel ersetzt oder umschreibt.
    const beruehrt = /^(km|cm|m|h|min|s|K|g|AE|IAU|JPL|NSSDC|PDS|UTC|TT|VSOP|MESSENGER|Rømer|Hiʻiaka|sin|mc|a|e|i|E|M|L|T|B|F|C|Orrery|Urbain|Le|Verrier|mal|Ω|ϖ|jährigen|Fache|er|J|G|L|[Pp]ol\p{L}+)$/u;
    for (const { name, bloecke } of seiten) {
      for (const { text } of bloecke) {
        const gesprochen = sprechfassung(text).toLowerCase().match(/\p{L}+/gu)!;
        const zuHoeren = WEGGELASSEN.reduce((rest, verweis) => rest.replaceAll(verweis, ''), text);
        let stelle = 0;
        for (const wort of zuHoeren.match(/\p{L}+/gu) ?? []) {
          if (beruehrt.test(wort)) continue;
          stelle = gesprochen.indexOf(wort.toLowerCase(), stelle) + 1;
          expect(stelle, `${name}: „${wort}“ in ${text}`).toBeGreaterThan(0);
        }
      }
    }
  });
});
