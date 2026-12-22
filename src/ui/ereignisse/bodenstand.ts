import type { AppState } from '../../store/types';
import { bodyIndex } from '../../data/index';
import { beobachte } from '../../sim/beobachter';
import { gezeigtesBild } from '../../render/boden/bild';
import { t } from '../i18n';

const RICHTUNGEN = ['n', 'no', 'o', 'so', 's', 'sw', 'w', 'nw'] as const;

/** Kurze Angaben zum Himmel am Ort: Phase, Bedeckung, Sonnenstand, Filter. Leer außerhalb der Bodenansicht. */
export function bodenstand(s: AppState, seitenverhaeltnis: number, ohneFahrt: boolean): string[] {
  const jetzt = gezeigtesBild(s, seitenverhaeltnis, ohneFahrt);
  if (jetzt === null) return [];
  const { jd } = s.time;
  const { plan, bild } = jetzt;
  const { c1, c2, c3, c4 } = plan.kontakte;
  const { sonne, bedeckung } = beobachte(bodyIndex, plan.ort, jd);
  const voll = c2 !== null && c3 !== null && jd >= c2 && jd <= c3;
  let phase = 'partiell';
  if (jd < c1) phase = 'davor';
  else if (jd > c4) phase = 'danach';
  else if (voll) phase = plan.art;
  // Aufgerundet stünde kurz vor der Totalität schon 100 %.
  const anteil = voll && plan.art === 'total' ? 100 : Math.min(99, Math.round(bedeckung * 100));
  const grad = Math.round(sonne.hoeheDeg);
  const richtung = RICHTUNGEN[Math.round(sonne.azimutDeg / 45) % 8]!;
  const stand = grad < 0
    ? t('boden.untergegangen')
    : t('boden.sonne').replace('{grad}', String(grad)).replace('{richtung}', t(`boden.richtung.${richtung}`));
  return [
    `${t(`boden.phase.${phase}`)}, ${t('boden.bedeckt').replace('{anteil}', String(anteil))}`,
    stand,
    ...(bild.filter > 0.5 ? [t('boden.filter')] : []),
  ];
}
