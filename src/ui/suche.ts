import { bodies } from '../data/index';
import { t } from './i18n';

/** Kleinschreibung ohne Akzente und Umlautpunkte. */
const vereinfacht = (text: string): string =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

/**
 * Kennungen der Körper, deren Name in der aktuellen Sprache die Eingabe
 * enthält: zuerst Treffer am Wortanfang, sonst in der Reihenfolge des
 * Katalogs. Eine leere Eingabe findet nichts.
 */
export function sucheKoerper(eingabe: string): string[] {
  const gesucht = vereinfacht(eingabe);
  if (gesucht === '') return [];
  const amAnfang: string[] = [];
  const mittendrin: string[] = [];
  for (const body of bodies) {
    const name = vereinfacht(t(body.info.nameKey));
    if (` ${name}`.includes(` ${gesucht}`)) amAnfang.push(body.id);
    else if (name.includes(gesucht)) mittendrin.push(body.id);
  }
  return [...amAnfang, ...mittendrin];
}
