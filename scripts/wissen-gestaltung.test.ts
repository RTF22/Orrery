import { describe, expect, it } from 'vitest';
import { JSDOM } from 'jsdom';
import { bodies, bodyIndex } from '../src/data/index.ts';
import { SCALE_PRESETS, scaledPositionAt } from '../src/sim/scale.ts';
import { bahnlagen } from './wissen-bahnlage.ts';
import { BAHNLAGEN, JD_KUGELN, KUGELN } from './wissen-bilder-daten.ts';
import { BLATT_FLAECHE, BLATT_HELL, NACHT, WISSEN_CSS, bahnlage, himmelSvg, koerperBuehne, planetarium } from './wissen-gestaltung.ts';

/** Kontrastverhältnis zweier Farben nach WCAG. */
function kontrast(a: string, b: string): number {
  const leuchtdichte = (hex: string): number => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * bl!;
  };
  const [h, d] = [leuchtdichte(a), leuchtdichte(b)].sort((x, y) => y - x);
  return (h! + 0.05) / (d! + 0.05);
}

describe('Farben', () => {
  it.each([
    ['Nacht', NACHT, NACHT.bg],
    ['Papier', BLATT_HELL, BLATT_HELL.bg],
    ['helles Leseblatt', BLATT_HELL, BLATT_FLAECHE],
  ] as const)('%s: Text ≥ 7:1, Nebentext und Links ≥ 4,5:1', (_, p, grund) => {
    expect(kontrast(p.text, grund)).toBeGreaterThanOrEqual(7);
    expect(kontrast(p.textGedaempft, grund)).toBeGreaterThanOrEqual(4.5);
    expect(kontrast(p.akzent, grund)).toBeGreaterThanOrEqual(4.5);
  });

  it('geben der Schrift auf dem Knopf „In Orrery ansehen“ in Ruhe und beim Überfahren ≥ 4,5:1', () => {
    for (const flaeche of [BLATT_HELL.akzent, BLATT_HELL.akzentStark]) expect(kontrast(BLATT_FLAECHE, flaeche)).toBeGreaterThanOrEqual(4.5);
    for (const flaeche of [NACHT.akzent, NACHT.akzentStark]) expect(kontrast(NACHT.bg, flaeche)).toBeGreaterThanOrEqual(4.5);
  });
});

describe('Himmel', () => {
  it('zeichnet Sterne des Katalogs innerhalb der Kachel', () => {
    const svg = himmelSvg();
    const orte = [...svg.matchAll(/M(\d+) (\d+)h0/g)].map((m) => [Number(m[1]), Number(m[2])]);
    expect(orte.length).toBeGreaterThan(1200);
    for (const [x, y] of orte) {
      expect(x).toBeLessThanOrEqual(3600);
      expect(y).toBeLessThanOrEqual(1300);
    }
    // Sirius: Rektaszension 101,3°, Deklination −16,7°, der hellste Stern.
    expect(svg).toMatch(/stroke-width="4\.2"[^>]*M?[^>]*2587 817h0/);
  });
});

describe('Heller Himmel', () => {
  const orte = (svg: string): string[] => [...svg.matchAll(/M\d+ \d+h0/g)].map((m) => m[0]).sort();

  it('zeigt dieselben Sterne wie der dunkle in dunkleren Farben', () => {
    const [dunkel, hell] = [himmelSvg(), himmelSvg('hell')];
    expect(orte(hell)).toEqual(orte(dunkel));
    const farben = [...hell.matchAll(/stroke="(#[0-9a-f]{6})"/g)].map((m) => m[1]!);
    expect(farben.length).toBeGreaterThan(0);
    for (const farbe of farben) expect(kontrast(farbe, BLATT_HELL.bg), farbe).toBeGreaterThanOrEqual(4.5);
  });
});

describe('Umschaltung Hell/Dunkel', () => {
  /** Regelzeilen eines Zweigs ohne die vorangestellte Bedingung am Wurzelelement. */
  const zeilen = (wurzel: string): string[] => WISSEN_CSS.slice(WISSEN_CSS.indexOf('/* Hell: gedruckter Sternatlas. */'))
    .split('\n').filter((z) => z.startsWith(wurzel)).map((z) => z.replaceAll(wurzel, ':hell'));

  it('setzt für Systemvorgabe und eigene Wahl dieselben hellen Regeln, nur am Bildschirm', () => {
    const system = zeilen(':root:not([data-theme="dark"])');
    expect(system.length).toBeGreaterThan(10);
    expect(zeilen(':root[data-theme="light"]')).toEqual(system);
    const hell = WISSEN_CSS.slice(WISSEN_CSS.indexOf('/* Hell:'), WISSEN_CSS.indexOf('/* Beim Rollen'));
    for (const bedingung of hell.match(/@media[^{]+/g)!) expect(bedingung).toContain('screen');
  });

  it('hat keine festen Nachtfarben außerhalb der Variablen und der Fotos', () => {
    const rest = WISSEN_CSS.slice(WISSEN_CSS.indexOf(':root { --grund'))
      .split('\n')
      // Variablen, Szenenbilder und Karten mit Foto sind die vorgesehenen Stellen.
      .filter((z) => !/^(:root \{ --| {2}--|\.szene|\.karte\.weit)/.test(z) && !z.includes('.szene .unterschrift'))
      .join('\n');
    expect(rest).not.toMatch(/rgb\((5 7 13|11 16 28|255 195 107|200 214 245)/);
    for (const farbe of [NACHT.bg, NACHT.text, NACHT.akzent, '#0b101c', '#f4f1ea']) expect(rest, farbe).not.toContain(farbe);
  });
});

describe('Bahnen', () => {
  const dauern = (html: string): number[] => {
    const doc = new JSDOM(html).window.document;
    return [...doc.querySelectorAll('.laeufer')].map((g) => Number(/animation-duration:([\d.]+)s/.exec(g.getAttribute('style')!)![1]));
  };

  it('lassen die Galileischen Monde im Verhältnis ihrer Umlaufzeiten laufen, hinter und vor Jupiter gleich', () => {
    const monde = ['io', 'europa', 'ganymede', 'callisto'];
    const html = koerperBuehne({ koerper: 'jupiter', alt: '', bilder: '', monde: monde.map((id) => ({ id, radiusKm: bodyIndex[id]!.physical.radiusKm })) });
    const d = dauern(html);
    expect(d).toHaveLength(8);
    expect(d.slice(0, 4)).toEqual(d.slice(4));
    monde.forEach((id, i) => expect(d[i]! / d[0]!).toBeCloseTo(BAHNLAGEN[id]!.tage / BAHNLAGEN['io']!.tage, 1));
  });

  it('haben Lage und Umlaufsinn, wie die Positionen der App sie ergeben', () => {
    const app = bahnlagen({
      ort: (id, jd) => scaledPositionAt(id, bodyIndex, jd, SCALE_PRESETS.realistisch),
      koerper: bodies, kugeln: KUGELN, jdKugeln: JD_KUGELN,
    });
    expect(Object.keys(BAHNLAGEN).sort()).toEqual(Object.keys(app).sort());
    for (const [id, b] of Object.entries(BAHNLAGEN)) {
      const soll = app[id]!;
      expect(b.verhaeltnis, id).toBeCloseTo(soll.verhaeltnis, 2);
      // Richtungen als Winkelabstand, damit ±180° nicht auseinanderfällt.
      expect(Math.abs(((b.polGrad - soll.polGrad + 540) % 360) - 180), id).toBeLessThan(0.2);
      expect(b.vonOben, id).toBe(soll.vonOben);
    }
  });

  const monde = (koerper: string, ids: string[]): Document => new JSDOM(koerperBuehne({
    koerper, alt: '', bilder: '', monde: ids.map((id) => ({ id, radiusKm: bodyIndex[id]!.physical.radiusKm })),
  })).window.document;
  const stil = (el: Element, name: string): string => new RegExp(`${name}:([^;]+)`).exec(el.getAttribute('style')!)![1]!;

  it.each([['jupiter', 'io', true], ['saturn', 'mimas', false]] as const)('lassen %s-Mond %s im richtigen Sinn laufen (von oben: %s)', (planet, mond, vonOben) => {
    expect(BAHNLAGEN[mond]!.vonOben).toBe(vonOben);
    const d = stil(monde(planet, [mond]).querySelector('.laeufer')!, 'offset-path');
    // Endpunkte der Bögen: Anfang und je Bogen das letzte Zahlenpaar.
    const punkte = d.slice(d.indexOf('M') + 1, d.indexOf('Z')).split('C')
      .map((teil) => teil.trim().split(' ').slice(-2).map(Number) as [number, number]);
    const flaeche = punkte.reduce((s, [x, y], i) => {
      const [u, v] = punkte[(i + 1) % punkte.length]!;
      return s + x * v - u * y;
    }, 0);
    // y zeigt nach unten: Gegen den Uhrzeigersinn ergibt eine negative Fläche.
    expect(flaeche < 0).toBe(vonOben);
  });

  it('führen Bahnlinie und Körper hinten wie vorn auf demselben Weg im selben Takt', () => {
    const doc = monde('jupiter', ['io', 'europa']);
    const laeufer = [...doc.querySelectorAll('.laeuferfeld .laeufer')];
    expect(laeufer).toHaveLength(4);
    for (const name of ['offset-path', 'animation-duration', 'animation-delay']) {
      expect(laeufer.slice(2).map((g) => stil(g, name))).toEqual(laeufer.slice(0, 2).map((g) => stil(g, name)));
    }
    const linien = [...doc.querySelectorAll('.bahn')].map((p) => `path('${p.getAttribute('d')}')`);
    expect(laeufer.map((g) => stil(g, 'offset-path'))).toEqual(linien);
  });

  it('nennen bei fehlender Bahnlage den Körper und wie man sie ergänzt', () => {
    expect(() => bahnlage('vulcan')).toThrow(/„vulcan“.*BAHNLAGEN.*--lage/);
    expect(() => koerperBuehne({ koerper: 'jupiter', alt: '', bilder: '', monde: [{ id: 'vulcan', radiusKm: 1 }] })).toThrow(/--lage/);
  });

  it('nennen Umlaufzeiten wie die Daten der App', () => {
    for (const [id, b] of Object.entries(BAHNLAGEN)) {
      const { orbit, parent } = bodyIndex[id]!;
      expect(b.um).toBe(parent);
      expect(b.tage).toBeCloseTo(Math.abs((36525 * 360) / (orbit as { LDot: number }).LDot), 3);
    }
  });

  it('geben dem Erdjahr im Schaubild 24 Sekunden', () => {
    const planeten = Object.values(bodyIndex).filter((b) => b.kind === 'planet').map((b) => ({ id: b.id, radiusKm: b.physical.radiusKm }));
    expect(planeten).toHaveLength(8);
    expect(dauern(planetarium(planeten, '', ''))[2]).toBeCloseTo(24, 1);
  });
});

describe('Stylesheet', () => {
  it('lädt nichts Fremdes und hält Bewegung bei reduzierter Bewegung an', () => {
    expect([...new Set([...WISSEN_CSS.matchAll(/url\("?(?!data:)([^")]+)"?\)/g)].map((m) => m[1]))]).toEqual(['himmel.svg', 'himmel-hell.svg']);
    expect(WISSEN_CSS).not.toMatch(/@import|https?:/);
    const ruhe = WISSEN_CSS.slice(WISSEN_CSS.indexOf('prefers-reduced-motion: reduce'));
    expect(ruhe).toContain('.himmel::before, .laeufer { animation-play-state: paused; }');
  });

  it('hält die Leiste der Nachbarn am unteren Rand fest und lässt ihr am Seitenende Platz', () => {
    const fest = WISSEN_CSS.slice(WISSEN_CSS.indexOf('@media (min-height: 501px)'));
    expect(fest).toMatch(/\n {2}\.leiste \{\s*position: fixed;[^}]*inset: auto 0 0;/);
    expect(fest).toMatch(/body\.wissen:has\(\.leiste\) \{ padding-bottom: calc\(var\(--leiste\)/);
    // Am Handy schwebt die Vorlese-Leiste darüber, statt sie zu verdecken.
    expect(WISSEN_CSS).toMatch(/body\.wissen:has\(\.leiste\) \.vorlesen-leiste \{ bottom: calc\(var\(--leiste\)/);
    expect(WISSEN_CSS).not.toMatch(/vorlesen-laeuft[^{}]*\.leiste \{ display: none/);
  });
});
