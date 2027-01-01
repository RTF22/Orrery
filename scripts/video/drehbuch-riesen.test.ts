import { describe, expect, it } from 'vitest';
import { bodyIndex } from '../../src/data/index';
import { poleVector } from '../../src/sim/frames';
import { AU_KM, positionAt, umlaufzeitTage } from '../../src/sim/orbit';
import { dateToJd, jdToDate } from '../../src/sim/time';
import { laenge, mal, minus } from '../../src/sim/vektor';
import { JD_ENCKE_PERIHEL, JD_RIESEN, riesenBuecher } from './drehbuch-riesen';
import {
  daemmerung, ERSTER_ABEND, JD_APHEL, JD_PERIHEL, JD_PERIHEL_ZUVOR, kometAmHimmel, LETZTER_ABEND, schweifPx,
} from './einblendungen-riesen-encke';
import { ABENDE, JD_BEGEGNUNG, laengeGrad, paar } from './einblendungen-riesen-gal';
import { AUFGANG } from './einblendungen-mond';
import {
  februarTage, JD_FERNROHR, JD_JUPITER_BILD, JD_MARS_BILD, karte, LOEWE, merkurAbend, merkurAmHimmel, MOND_ZEIT, mondLage, monde,
  planetAmHimmel, winkelAbstand,
} from './einblendungen-riesen-februar';
import { NEIGUNG, nordpol, sonnenbreite, STELLUNGEN } from './einblendungen-riesen-nacht';
import { ENCKE, ENCKE_UMLAUF_TAGE, enckeBahnpunkt, enckeOrt } from './komet-encke';
import { gedreht, hoeheUeber, JD_KREUZUNG, ortAe, TAKT_TAGE, umlaufTage } from './einblendungen-riesen-pluto';
import { drehachse, projiziere, umlaufsinn } from './einblendungen-riesen-raum';
import { einfangWeg, JUPITERMONDE } from './einblendungen-riesen-triton';
import {
  bahnradiusAe, breiteJeErde, flugSicht, flugZeit, JD_VOYAGER, liegeSicht, naehe,
} from './einblendungen-riesen-voyager';
import { flugEnde, sondenOrt, VOYAGER_NEPTUN, VOYAGER_URANUS } from './voyager-bahn';

const jd = (utc: string): number => dateToJd(new Date(`${utc}Z`));
const GRAD = Math.PI / 180;

/** Ekliptik J2000 → Rektaszension und Deklination in Grad. */
function aequator(v: { x: number; y: number; z: number }): { ra: number; dek: number } {
  const e = 23.4392911 * GRAD;
  const y = v.y * Math.cos(e) - v.z * Math.sin(e);
  const z = v.y * Math.sin(e) + v.z * Math.cos(e);
  return { ra: (Math.atan2(y, v.x) / GRAD + 360) % 360, dek: Math.atan2(z, Math.hypot(v.x, y)) / GRAD };
}

describe('Riesen-Woche: Komet Encke', () => {
  it('Bahn wie in der Faktensammlung', () => {
    expect(ENCKE_UMLAUF_TAGE / 365.25).toBeCloseTo(3.3, 2);
    expect(laenge(enckeBahnpunkt(0))).toBeCloseTo(0.339, 3);
    expect(laenge(enckeBahnpunkt(Math.PI))).toBeCloseTo(4.1, 2);
    expect(jdToDate(JD_PERIHEL).toISOString().slice(0, 10)).toBe('2027-02-10');
    expect(JD_ENCKE_PERIHEL).toBeCloseTo(JD_PERIHEL, 2);
    // Die vorige Sonnennähe im Oktober 2023.
    expect(jdToDate(JD_PERIHEL_ZUVOR).toISOString().slice(0, 7)).toBe('2023-10');
    expect(laenge(enckeOrt(JD_APHEL))).toBeCloseTo(ENCKE.aAe * (1 + ENCKE.e), 3);
  });
  it('die Kepler-Lösung stimmt über den ganzen Umlauf', () => {
    for (let i = 0; i <= 2000; i++) {
      const t = JD_PERIHEL_ZUVOR + ENCKE_UMLAUF_TAGE * i / 2000;
      const r = laenge(enckeOrt(t));
      expect(r).toBeGreaterThan(0.338);
      expect(r).toBeLessThan(4.1);
      // Nachbarwerte ohne Sprung (höchstens rund 70 km/s).
      expect(laenge(minus(enckeOrt(t + 0.01), enckeOrt(t)))).toBeLessThan(0.0005);
    }
  });
  it('Ort am 25.1. wie bei JPL Horizons (von der Erde aus, 17:18 UT)', () => {
    const t = jd('2027-01-25T17:18');
    const { ra, dek } = aequator(minus(enckeOrt(t), mal(positionAt('earth', bodyIndex, t), 1 / AU_KM)));
    expect(Math.abs(ra - 333.337)).toBeLessThan(0.15);
    expect(Math.abs(dek - -2.343)).toBeLessThan(0.15);
  });
  it('Abendhimmel: Höhen und Richtung am Ende der Dämmerung', () => {
    const de = AUFGANG.de.ort;
    const en = AUFGANG.en.ort;
    expect(Math.abs(daemmerung(de, 25) - jd('2027-01-25T17:18')) * 1440).toBeLessThan(5);
    expect(Math.abs(daemmerung(en, 25) - jd('2027-01-25T23:08')) * 1440).toBeLessThan(5);
    for (const [tag, hDe, hEn] of [[15, 29, 32], [20, 24, 25], [25, 16, 17], [28, 11, 11], [31, 4, 4]] as const) {
      expect(Math.abs(kometAmHimmel(de, daemmerung(de, tag)).hoeheDeg - hDe), `Kassel ${tag}.`).toBeLessThan(1.2);
      expect(Math.abs(kometAmHimmel(en, daemmerung(en, tag)).hoeheDeg - hEn), `New York ${tag}.`).toBeLessThan(1.2);
    }
    expect(Math.abs(kometAmHimmel(de, daemmerung(de, 25)).azimutDeg - 245)).toBeLessThan(1.5);
    expect(Math.abs(kometAmHimmel(en, daemmerung(en, 25)).azimutDeg - 251)).toBeLessThan(1.5);
  });
  it('die gezeigten Abende liegen im Bildausschnitt, tief im Westsüdwesten und sinkend', () => {
    for (const { ort } of [AUFGANG.de, AUFGANG.en]) {
      let vorher = 90;
      for (let tag = ERSTER_ABEND; tag <= LETZTER_ABEND; tag++) {
        const k = kometAmHimmel(ort, daemmerung(ort, tag));
        // Hochformat: 60° breit um 247,5°.
        expect(Math.abs(k.azimutDeg - 247.5)).toBeLessThan(20);
        expect(k.hoeheDeg).toBeGreaterThan(1);
        expect(k.hoeheDeg).toBeLessThan(vorher);
        vorher = k.hoeheDeg;
      }
    }
  });
  it('der Schweif wächst zur Sonne hin', () => {
    expect(schweifPx(0.34, 34)).toBeGreaterThan(schweifPx(1, 34));
    expect(schweifPx(1, 34)).toBeGreaterThan(schweifPx(1.5, 34));
  });
});

describe('Riesen-Woche: Uranus', () => {
  it('98 Grad gegen die Bahn (Drehsinn), der Nordpol nach IAU bei 82 Grad', () => {
    const u = bodyIndex['uranus']!;
    const v = (t: number) => positionAt('uranus', bodyIndex, t);
    const a = v(JD_RIESEN);
    const b = v(JD_RIESEN + 30);
    const h = { x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x };
    const n = nordpol();
    const winkel = Math.acos((n.x * h.x + n.y * h.y + n.z * h.z) / laenge(h)) / GRAD;
    expect(180 - winkel).toBeCloseTo(NEIGUNG.uranus, 0);
    expect(u.physical.rotationPeriodH!).toBeLessThan(0);
    // Erde: 23°.
    const e = bodyIndex['earth']!.physical.pole;
    expect(Math.acos(poleVector(e.raDeg, e.decDeg).z) / GRAD).toBeCloseTo(NEIGUNG.earth, 0);
  });
  it('Umlauf 84 Jahre; Sonne am Nordpol von 2007 bis 2050', () => {
    expect(umlaufzeitTage(bodyIndex['uranus']!, bodyIndex)! / 365.25).toBeCloseTo(84, 0);
    const [voyager, gleiche, sommer, wieder] = STELLUNGEN.map((j) => sonnenbreite(jd(`${Math.floor(j)}-01-01T00:00`) + (j % 1) * 365.25));
    expect(voyager!).toBeLessThan(-70);
    expect(Math.abs(gleiche!)).toBeLessThan(2);
    expect(sommer!).toBeGreaterThan(75);
    expect(Math.abs(wieder!)).toBeLessThan(2);
    expect(Math.abs(sonnenbreite(JD_RIESEN) - 75)).toBeLessThan(2);
  });
});

describe('Riesen-Woche: Galilei und Neptun', () => {
  it('Abstand Stern–Neptun 3,1′ und 2,2′, wie aus den Koordinaten gerechnet', () => {
    const stern = { ra: 182.0034, dek: 0.6238 };
    const neptun = [{ ra: 182.0416, dek: 0.5889 }, { ra: 182.0267, dek: 0.5962 }];
    for (const [i, n] of neptun.entries()) {
      const soll = 60 * Math.hypot((n.ra - stern.ra) * Math.cos(0.6 * GRAD), n.dek - stern.dek);
      expect(Math.abs(paar(ABENDE[i]!).abstand - soll)).toBeLessThan(0.08);
    }
    expect(paar(ABENDE[0]).abstand).toBeGreaterThan(paar(ABENDE[1]).abstand + 0.8);
    // Am 28. stehen Jupiter, Stern und Neptun auf einer Linie.
    expect(ABENDE[1].stern[1]).toBe(ABENDE[1].neptun[1]);
  });
  it('233 Jahre vor der Entdeckung; Uranus und Neptun begegnen sich um 1821', () => {
    expect(Math.floor((jd('1846-09-23T00:00') - jd('1612-12-28T00:00')) / 365.2425)).toBe(233);
    expect(Math.abs(laengeGrad('uranus', JD_BEGEGNUNG) - laengeGrad('neptune', JD_BEGEGNUNG))).toBeLessThan(5);
  });
});

describe.each(['de', 'en'] as const)('Riesen-Woche: Bücher (%s)', (sprache) => {
  const buecher = riesenBuecher(sprache);

  it('gleiche Kennung heißt gleicher Text, gleiche Dauer und gleiche Zeichnung', () => {
    const je = new Map<string, string>();
    for (const b of Object.values(buecher)) {
      for (const e of b.einstellungen) {
        if (e.id === 'selbst') continue;
        const jetzt = JSON.stringify([e.sprechtext, e.aussprache, e.dauer, e.einblendung]);
        expect(je.get(e.id) ?? jetzt, e.id).toBe(jetzt);
        je.set(e.id, jetzt);
      }
    }
  });
  it('die fünf Shorts enden mit `selbst`, sonst keines', () => {
    const shorts = ['thema-encke', 'thema-uranusnacht', 'thema-neptun1613', 'thema-triton', 'thema-plutoneptun'];
    for (const [id, b] of Object.entries(buecher)) {
      expect(b.einstellungen.filter((e) => e.id === 'selbst'), id).toHaveLength(shorts.includes(id) ? 1 : 0);
      if (shorts.includes(id)) expect(b.einstellungen.at(-1)!.id, id).toBe('selbst');
    }
  });
  it('die Langfassung enthält die Kapitel der Shorts ohne Encke', () => {
    const lang = buecher['thema-riesen-lang']!.einstellungen.map((e) => e.id);
    for (const id of ['thema-uranusnacht', 'thema-neptun1613', 'thema-triton', 'thema-plutoneptun']) {
      for (const e of buecher[id]!.einstellungen.slice(0, -1)) expect(lang, id).toContain(e.id);
    }
    expect(lang.some((id) => id.startsWith('encke'))).toBe(false);
  });
  it('nur Schnitte, jedes Bild hat seinen Inhalt', () => {
    for (const b of Object.values(buecher)) {
      for (const e of b.einstellungen) {
        expect(e.uebergang, e.id).not.toBe('blende');
        if (e.art === 'boden' || e.id === 'selbst' || e.id.endsWith('schluss') || e.id === 'nacht-frage') continue;
        expect(e.einblendung, e.id).toBeDefined();
      }
    }
  });
});

describe('Riesen-Woche: Triton', () => {
  it('Triton läuft gegen die Drehung, die Galileischen Monde und Titan mit ihr', () => {
    for (const t of [JD_RIESEN, JD_RIESEN + 1.3, JD_RIESEN + 4]) {
      expect(umlaufsinn('triton', t)).toBe(-1);
      for (const id of [...JUPITERMONDE, 'titan']) expect(umlaufsinn(id, t), id).toBe(1);
    }
  });
  it('der Einfang endet im Uhrzeigersinn auf der Bahn (wie Triton von Norden gesehen)', () => {
    const m = { x: 0, y: 0 };
    const oben = einfangWeg(m, 100, { x: -300, y: -200 }, 1);
    const weiter = einfangWeg(m, 100, { x: -300, y: -200 }, 1.1);
    expect(oben.x).toBeCloseTo(0);
    expect(oben.y).toBeCloseTo(-100);
    expect(weiter.x).toBeGreaterThan(0);
    expect(Math.hypot(weiter.x, weiter.y)).toBeCloseTo(100);
  });
});

describe('Riesen-Woche: Neptun und Pluto', () => {
  it('scheinbare Kreuzungen 1971 und 2003: Pluto 8,0 und 4,1 AE über der Neptunbahn (auf 0,1 AE)', () => {
    for (const [i, soll] of [8.0, 4.1].entries()) {
      const k = hoeheUeber(i as 0 | 1);
      expect(Math.abs(k.ae - soll)).toBeLessThan(0.1);
      // Von oben gesehen liegen die beiden Punkte aufeinander.
      expect(Math.hypot(k.pluto.x - k.neptun.x, k.pluto.y - k.neptun.y)).toBeLessThan(0.3);
    }
    // Die Verbindung der Kreuzungen liegt waagrecht, unter der Sonne.
    const [a, b] = JD_KREUZUNG.map((t) => gedreht(ortAe('pluto', t)));
    expect(Math.abs(a!.y - b!.y)).toBeLessThan(0.05);
    expect(a!.y).toBeLessThan(0);
    expect(a!.x).toBeLessThan(b!.x);
  });
  it('Pluto von 1979 bis 1999 näher an der Sonne als Neptun (Ränder je unter fünf Monate)', () => {
    const naeher = (t: number): boolean => laenge(ortAe('pluto', t)) < laenge(ortAe('neptune', t));
    for (let jahr = 1980; jahr <= 1998; jahr++) expect(naeher(jd(`${jahr}-06-01T00:00`)), String(jahr)).toBe(true);
    expect(naeher(jd('1978-09-01T00:00'))).toBe(false);
    expect(naeher(jd('1999-08-01T00:00'))).toBe(false);
  });
  it('im gezeigten Takt kommen sie sich nie näher als 17 AE; drei Neptun- sind rund 495 Jahre', () => {
    expect(TAKT_TAGE / 365.25).toBeGreaterThan(490);
    expect(TAKT_TAGE / 365.25).toBeLessThan(500);
    expect(Math.abs(2 * umlaufTage('pluto') / TAKT_TAGE - 1)).toBeLessThan(0.01);
    for (let i = 0; i <= 2000; i++) {
      const u = i / 2000;
      const d = laenge(minus(ortAe('neptune', JD_RIESEN + u * TAKT_TAGE), ortAe('pluto', JD_RIESEN + u * 2 * umlaufTage('pluto'))));
      expect(d).toBeGreaterThan(17);
    }
  });
});

describe('Riesen-Woche: Voyager 2 und die Riesen', () => {
  it('größte Annäherung wie bekannt', () => {
    const u = naehe(VOYAGER_URANUS);
    expect(Math.abs(jd(u.utc.slice(0, 19)) - JD_VOYAGER) * 1440).toBeLessThan(3);
    expect(u.km).toBeGreaterThan(106000);
    expect(u.km).toBeLessThan(108500);
    const n = naehe(VOYAGER_NEPTUN);
    expect(n.utc.slice(0, 10)).toBe('1989-08-25');
    // Rund 29 000 km von der Mitte.
    expect(Math.abs(n.km - 29200)).toBeLessThan(500);
  });
  it('die Bahn hat keine Sprünge', () => {
    for (const f of [VOYAGER_URANUS, VOYAGER_NEPTUN]) {
      for (let t = f.jdVon; t < flugEnde(f); t += 1 / 1440) {
        // Höchstens 30 km/s.
        expect(laenge(minus(sondenOrt(f, t + 1 / 1440), sondenOrt(f, t)))).toBeLessThan(1800);
      }
    }
  });
  it('die Sonde zieht quer unter, hoch links am Planeten vorbei', () => {
    for (const f of [VOYAGER_URANUS, VOYAGER_NEPTUN]) {
      const t = flugZeit(f, 0.5, 0.1);
      for (const hoch of [false, true]) {
        const b = flugSicht(f, hoch);
        const p = projiziere(b, { x: 0, y: 0 }, 1, sondenOrt(f, t));
        if (hoch) expect(p.x).toBeLessThan(0);
        else expect(p.y).toBeGreaterThan(0);
      }
    }
  });
  it('viermal so breit wie die Erde, 19 und 30 mal so weit von der Sonne', () => {
    for (const id of ['uranus', 'neptune'] as const) expect(Math.round(breiteJeErde(id))).toBe(4);
    expect(Math.round(bahnradiusAe('uranus'))).toBe(19);
    expect(Math.round(bahnradiusAe('neptune'))).toBe(30);
  });
  it('im Teaser liegt Uranus auf der Seite', () => {
    const p = projiziere(liegeSicht(), { x: 0, y: 0 }, 1, drehachse('uranus'));
    expect(Math.abs(p.x)).toBeGreaterThan(5 * Math.abs(p.y));
  });
});

describe('Februar-Vorschau', () => {
  it('Merkur am 3.2.: rund 9° bzw. 11° hoch im Westsüdwesten, Untergang wie bei JPL Horizons', () => {
    for (const [ort, start, hoehe, az, ende] of [
      [AUFGANG.de.ort, '2027-02-03T16:51', 9, 241, '2027-02-03T17:56'],
      [AUFGANG.en.ort, '2027-02-03T22:45', 11, 247, '2027-02-03T23:46'],
    ] as const) {
      const a = merkurAbend(ort);
      expect(Math.abs(a.von - jd(start)) * 1440).toBeLessThan(4);
      expect(Math.abs(a.bis - jd(ende)) * 1440).toBeLessThan(8);
      const k = merkurAmHimmel(ort, jd(start));
      expect(Math.abs(k.hoeheDeg - hoehe)).toBeLessThan(1);
      expect(Math.abs(k.azimutDeg - az)).toBeLessThan(1.5);
    }
  });
  it('Jupiter und Mars stehen auf der Karte im Löwen, am 19.2. 10,4° auseinander', () => {
    const am19 = winkelAbstand(planetAmHimmel('jupiter', JD_MARS_BILD), planetAmHimmel('mars', JD_MARS_BILD));
    expect(Math.abs(am19 - 10.4)).toBeLessThan(0.3);
    for (const t of [JD_JUPITER_BILD, JD_MARS_BILD]) {
      for (const id of ['jupiter', 'mars'] as const) {
        const q = karte(planetAmHimmel(id, t));
        expect(q.x).toBeGreaterThan(60);
        expect(q.x).toBeLessThan(900);
        expect(q.y).toBeGreaterThan(110);
        expect(q.y).toBeLessThan(470);
      }
    }
    // Regulus steht rund 1° nördlich der Ekliptik, Denebola am Ostende.
    expect(LOEWE[0][0]).toBe('Regulus');
    // Im Fernrohr sind alle vier zu sehen: neben der (etwas vergrößerten) Scheibe und nicht aufeinander.
    const vier = monde(JD_FERNROHR);
    expect(vier).toHaveLength(4);
    for (const [i, m] of vier.entries()) {
      expect(Math.hypot(m.x, m.y)).toBeGreaterThan(3.8);
      expect(Math.abs(m.x)).toBeLessThan(27);
      for (const n of vier.slice(i + 1)) expect(Math.hypot(m.x - n.x, m.y - n.y)).toBeGreaterThan(2);
    }
  });
  it('dunkler Rand: in Kassel um Mitternacht oben, in New York beim Aufgang links oben', () => {
    const de = mondLage(AUFGANG.de.ort, jd(MOND_ZEIT.de[1])).schatten;
    const en = mondLage(AUFGANG.en.ort, jd(MOND_ZEIT.en[1])).schatten;
    // Oben, leicht nach Osten (links) gedreht.
    expect(de).toBeGreaterThan(90);
    expect(de).toBeLessThan(125);
    expect(en).toBeGreaterThan(105);
    expect(en).toBeLessThan(165);
  });
  it('Kalenderblatt: 3, 6, 11, 19 und 20/21 (englisch 20)', () => {
    expect(februarTage('de').flatMap(([t]) => t)).toEqual([3, 6, 11, 19, 20, 21]);
    expect(februarTage('en').flatMap(([t]) => t)).toEqual([3, 6, 11, 19, 20]);
    expect(new Date('2027-02-01T12:00Z').getUTCDay()).toBe(1);
  });
});
