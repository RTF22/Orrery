import { beforeAll, describe, expect, it } from 'vitest';
import { lautschrift, satzTeile, sprechfassung } from './sprechfassung.ts';
import { abschnitte, seitenHtml, seitenNamen } from './texte.ts';
import type { Abschnitt } from './texte.ts';
import { cardinal, decade, ordinal, year } from './zahlwort-en.ts';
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
  ['Io kreist mit Enceladus, Tethys und Telesto. Io, Phoebe, Charons Pol, Ceres und Haumeas Masse wie bei Io.',
    'Ie-oh kreist mit Enzehladus, Teetüs und Te-lesto. Ie-oh, Fö-be, Scharons Pol, Zehres und Haume-as Masse wie bei Io.'],
  ['Makemake im Kuipergürtel: Methan und Ethan, Makemakes Masse', 'Mahke-Mahke im Käupergürtel: Methan und Etan, Mahke-Mahkes Masse.'],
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

  it('zerlegt lange Texte nur an Satzgrenzen', () => {
    const text = 'Erster Satz. Zweiter Satz? Dritter Satz! Vierter.';
    expect(satzTeile(text, 30)).toEqual(['Erster Satz. Zweiter Satz?', 'Dritter Satz! Vierter.']);
    expect(satzTeile(text, 5).join(' ')).toBe(text);
  });
});

describe('Lautschrift für die Prüfung', () => {
  it.each(['de', 'en'] as const)('%s: jedes Muster geht nach pruefen.py und trifft wie in der Sprechfassung', (sprache) => {
    const regeln = lautschrift(sprache);
    const anwenden = (text: string): string => regeln.reduce((t, [muster, ersatz]) =>
      t.replace(new RegExp(muster, 'g'), (treffer) => (ersatz === '$&' ? [...treffer].join(' ') : ersatz)), text);
    const text = 'IAU, JPL und UTC.';
    expect(anwenden(text)).toBe(sprechfassung(text, sprache));
    // pruefen.py setzt den Ersatz wörtlich ein: außer `$&` keine Rückbezüge.
    for (const [, ersatz] of regeln) if (ersatz !== '$&') expect(ersatz).not.toContain('$');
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
    const beruehrt = /^(km|cm|m|h|min|s|K|g|AE|IAU|JPL|NSSDC|PDS|UTC|TT|VSOP|MESSENGER|Rømer|Hiʻiaka|Makemakes?|Ethan|Kuipergürtels?|Enceladus|Tethys|Telesto|Phoebe|Charons?|Ceres|Haumeas|Io|sin|mc|a|e|i|E|M|L|T|B|F|C|Orrery|Urbain|Le|Verrier|mal|Ω|ϖ|jährigen|Fache|er|J|G|L|[Pp]ol\p{L}+)$/u;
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

describe('englische Zahlwörter', () => {
  it.each([
    [0, 'zero'], [21, 'twenty-one'], [100, 'one hundred'], [177, 'one hundred seventy-seven'],
    [5800, 'five thousand eight hundred'], [384400, 'three hundred eighty-four thousand four hundred'],
  ])('%i', (n, wort) => expect(cardinal(n)).toBe(wort));

  it.each([
    [1676, 'sixteen seventy-six'], [1800, 'eighteen hundred'], [1801, 'eighteen oh one'],
    [1979, 'nineteen seventy-nine'], [2000, 'two thousand'], [2006, 'two thousand six'],
    [2027, 'twenty twenty-seven'], [2257, 'twenty-two fifty-seven'],
  ])('Jahr %i', (n, wort) => expect(year(n)).toBe(wort));

  it.each([[1, 'first'], [12, 'twelfth'], [14, 'fourteenth'], [20, 'twentieth'], [81, 'eighty-first']])(
    'Ordnungszahl %i', (n, wort) => expect(ordinal(n)).toBe(wort));

  it('bildet Jahrzehnte', () => expect(decade(2030)).toBe('twenty thirties'));
});

/** Stellen aus den englischen Texten samt erwarteter Sprechweise. */
const FAELLE_EN: readonly (readonly [string, string])[] = [
  ["Makemake in the Kuiper Belt; Makemake's mass", "Mahkay-Mahkay in the Koyper Belt; Mahkay-Mahkay's mass."],
  ['about 4.6 billion years ago', 'about four point six billion years ago.'],
  ['today holds 99.86 % of it;', 'today holds ninety-nine point eight six percent of it;'],
  ['Neptune orbits the Sun at 30 AU;', 'Neptune orbits the Sun at thirty astronomical units;'],
  ['of 0.69 g/cm³ it is', 'of zero point six nine grams per cubic centimeter it is.'],
  ['just under 1 g/cm³ it consists', 'just under one gram per cubic centimeter it consists.'],
  ['more than 270,000 km across,', 'more than two hundred seventy thousand kilometers across,'],
  ['Jupiter at 1.07 million km in 7.15 days', 'Jupiter at one point zero seven million kilometers in seven point one five days.'],
  ['about 27 × 22 × 18 km.', 'about twenty-seven by twenty-two by eighteen kilometers.'],
  ['as much as 900 m deep', 'as much as nine hundred meters deep.'],
  ['by 3.8 cm a year.', 'by three point eight centimeters a year.'],
  ['about 2,000 km/h, the', 'about two thousand kilometers per hour, the.'],
  ['from about 430 °C by day to −180 °C at night.',
    'from about four hundred thirty degrees Celsius by day to minus one hundred eighty degrees Celsius at night.'],
  ['(less than 0.1°), the', '(less than zero point one degrees), the.'],
  ['only about 5,800 K.', 'only about five thousand eight hundred kelvin.'],
  ['takes 24 h 37 min,', 'takes twenty-four hours thirty-seven minutes,'],
  ['about 69 s, the model uses 75.5 s).', 'about sixty-nine seconds, the model uses seventy-five point five seconds).'],
  ['(1674–1731).', '(Sixteen seventy-four to seventeen thirty-one).'],
  ['eclipses 2026–2035;', 'eclipses twenty twenty-six to twenty thirty-five;'],
  ['between 1800 and 2050', 'between eighteen hundred and twenty fifty.'],
  ['On 14 January 2005 the European probe', 'On January fourteenth, two thousand five, the European probe.'],
  ['on 1 January 1801. After', 'on January first, eighteen oh one. After.'],
  ['in the 2030s.', 'in the twenty thirties.'],
  ['the 2:1 resonance with', 'the two-to-one resonance with.'],
  ['a 1:2:4 orbital resonance:', 'a one-to-two-to-four orbital resonance:'],
  ['only 1/81 of its mass.', 'only one eighty-first of its mass.'],
  ['its 84-year orbit', 'its eighty-four-year orbit.'],
  ['L4 and L5, epoch J2000, class G2), Voyager 2 images',
    'L four and L five, epoch J two thousand, class G two), Voyager two images.'],
  ['(VSOP87, Meeus, chapter 47);', '(V S O P eighty-seven, Meeus, chapter forty-seven);'],
  ['according to E = mc².', 'according to E equals m c squared.'],
  ['third law, T² ∝ a³,', 'third law, T squared is proportional to A cubed,'],
  ['M = L − ϖ and then', 'M equals L minus the longitude of perihelion and then.'],
  ['M = E − e · sin E for', 'M equals E minus the eccentricity times the sine of E for.'],
  ['Mercury with e ≈ 0.21 and Pluto with i ≈ 17°.',
    'Mercury with eccentricity approximately zero point two one and Pluto with inclination approximately seventeen degrees.'],
  ['Semi-major axis a: the', 'Semi-major axis A: the.'],
  ['Eccentricity e: how, Inclination i: the', 'Eccentricity E: how, Inclination I: the.'],
  ['node Ω: the direction', 'node Omega: the direction.'],
  ['Longitude of perihelion ϖ: the', 'Longitude of perihelion, curly pi: the.'],
  ['(IAU), JPL, NSSDC, PDS, UTC, TT, NASA, ESA', '(I A U), J P L, N S S D C, P D S, U T C, T T, NASA, ESA.'],
  ['Ole Rømer, Hiʻiaka, the MESSENGER spacecraft', 'Ole Roemer, Hee-ee-aka, the Messenger spacecraft.'],
  ['today (collection object); a tellurium (Wikipedia). Hardly', 'today; a tellurium. Hardly.'],
  ['series (Limits of the model). The axes (limits of the model); tidal (tidal locking).',
    'series. The axes; tidal (tidal locking).'],
  ['setting "Diagram"; unlike', 'setting “Diagram”; unlike.'],
  ['Zu Ende. 2005 the', 'Zu Ende. Two thousand five the.'],
  ['the K key (key K), the B ring', 'the K key (key K), the B ring.'],
];

describe('englische Sprechfassung', () => {
  it.each(FAELLE_EN)('%s', (text, gesprochen) => expect(sprechfassung(text, 'en')).toBe(gesprochen));

  it('zerlegt an Satzgrenzen', () => {
    expect(satzTeile('One moon. Two rings? Three.', 12)).toEqual(['One moon.', 'Two rings?', 'Three.']);
  });
});

describe('alle englischen Wissensseiten', () => {
  const seiten: { name: string; bloecke: Abschnitt[] }[] = [];
  beforeAll(() => {
    for (const name of seitenNamen('en')) seiten.push({ name, bloecke: abschnitte(seitenHtml(name, 'en')) });
  }, 60_000);

  it('behält im Sprechtext keine Ziffer und kein Sonderzeichen', () => {
    for (const { name, bloecke } of seiten) {
      expect(bloecke.length, name).toBeGreaterThan(0);
      for (const { text } of bloecke) {
        const gesprochen = sprechfassung(text, 'en');
        expect(gesprochen, `${name}: ${text}`).toMatch(/\p{L}/u);
        expect(gesprochen.replace(/[\p{L} .,;:!?()“”'’-]/gu, ''), `${name}: ${text}`).toBe('');
      }
    }
  });

  it('behält jedes Wort, das keine Regel berührt, in seiner Reihenfolge', () => {
    // Wörter, die eine Regel ersetzt oder umschreibt.
    const beruehrt = /^(km|cm|m|h|min|s|K|g|AU|IAU|JPL|NSSDC|PDS|UTC|TT|VSOP|MESSENGER|Rømer|Hiʻiaka|Makemake|Kuiper|sin|mc|a|e|i|Ω|ϖ|C|January)$/u;
    for (const { name, bloecke } of seiten) {
      for (const { text } of bloecke) {
        const gesprochen = sprechfassung(text, 'en').toLowerCase().match(/\p{L}+/gu)!;
        const zuHoeren = text.replace(/\((?:limits of the model|collection object|wikipedia)\)/gi, '');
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
