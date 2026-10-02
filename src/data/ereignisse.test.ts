import { describe, it, expect } from 'vitest';
import { EREIGNISSE, ereignisZuKennung, maximumUtcMs, ereignisFragment, istSonnenfinsternis } from './ereignisse';
import { bodyIndex } from './index';
import { groessteFinsternis } from '../sim/sonnenfinsternis';
import { naechsteMondfinsternis } from '../sim/finsternis';
import { dateToJd, ttAusUtc, utcAusTt } from '../sim/time';

const tdJd = (iso: string) => dateToJd(new Date(`${iso}Z`));

describe('EREIGNISSE: Form', () => {
  it('ist zeitlich sortiert, mit eindeutigen Kennungen im Format sofi-/mofi-JJJJ-MM-TT', () => {
    const kennungen = new Set<string>();
    for (let i = 0; i < EREIGNISSE.length; i++) {
      const e = EREIGNISSE[i]!;
      expect(e.kennung).toMatch(/^(sofi|mofi)-\d{4}-\d{2}-\d{2}$/);
      expect(e.kennung.slice(5)).toBe(e.maximumTd.slice(0, 10));
      expect(e.kennung.startsWith('sofi')).toBe(istSonnenfinsternis(e));
      expect(kennungen.has(e.kennung)).toBe(false);
      kennungen.add(e.kennung);
      if (i > 0) expect(e.maximumTd > EREIGNISSE[i - 1]!.maximumTd).toBe(true);
      expect(e.sichtbar.de.length).toBeGreaterThan(10);
      expect(e.sichtbar.en.length).toBeGreaterThan(10);
      expect(e.deltaTSek).toBeGreaterThan(60);
      expect(e.deltaTSek).toBeLessThan(120);
    }
  });
  it('deckt 2026 bis 2035 ab (rund 20 Sonnen- und rund 15 Mondfinsternisse)', () => {
    expect(EREIGNISSE[0]!.maximumTd.startsWith('2026')).toBe(true);
    expect(EREIGNISSE.at(-1)!.maximumTd.startsWith('2035')).toBe(true);
    const sonne = EREIGNISSE.filter(istSonnenfinsternis).length;
    expect(sonne).toBeGreaterThanOrEqual(18);
    expect(EREIGNISSE.length - sonne).toBeGreaterThanOrEqual(12);
  });
  it('findet Einträge per Kennung und baut Fragment und UTC-Zeit', () => {
    const e = ereignisZuKennung('sofi-2027-08-02')!;
    expect(e.art).toBe('sonne-total');
    expect(ereignisZuKennung('sofi-1999-08-11')).toBeUndefined();
    expect(ereignisFragment('sofi-2027-08-02', 'en')).toBe('#event=sofi-2027-08-02&lang=en');
    expect(maximumUtcMs(e)).toBe(Date.parse(`${e.maximumTd}Z`) - e.deltaTSek * 1000);
  });
});

describe('EREIGNISSE gegen das eigene Modell', () => {
  it.each(EREIGNISSE.map((e) => [e.kennung, e] as const))('%s: Zeitpunkt ±0,5 min und Art', (_k, e) => {
    const td = tdJd(e.maximumTd);
    if (istSonnenfinsternis(e)) {
      const g = groessteFinsternis(bodyIndex, utcAusTt(td));
      expect(Math.abs((ttAusUtc(g.jd) - td) * 1440)).toBeLessThan(0.5);
      const erwartet = { 'sonne-total': ['total'], 'sonne-ringfoermig': ['ringfoermig'],
        'sonne-hybrid': ['total', 'ringfoermig'], 'sonne-partiell': ['partiell'] }[e.art as 'sonne-total'];
      expect(erwartet).toContain(g.art);
    } else {
      const f = naechsteMondfinsternis(bodyIndex, utcAusTt(td) - 2)!;
      expect(Math.abs((ttAusUtc(f.maximumJd) - td) * 1440)).toBeLessThan(0.5);
      expect(f.art).toBe(e.art === 'mond-total' ? 'total' : 'partiell');
    }
  });
});
