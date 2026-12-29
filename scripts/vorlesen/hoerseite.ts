/** Hörseite zum Prüfen der Aufnahmen: Ton, sichtbarer Text und Sprechtext nebeneinander. */
import { maskieren } from '../doku-vorlage.ts';

export interface HoerAbschnitt {
  text: string;
  sprechtext: string;
  von: number;
  /** Befund der Rückschrift, leer ohne Auffälligkeit. */
  befund: string;
}

export interface HoerSeite { titel: string; datei: string; dauer: number; abschnitte: HoerAbschnitt[] }

/** Wörter beider Fassungen; markiert ist, was nur in der jeweiligen vorkommt. */
export function unterschiede(links: string, rechts: string): [string, string] {
  const x = links.split(' ');
  const y = rechts.split(' ');
  const l = Array.from({ length: x.length + 1 }, () => new Int32Array(y.length + 1));
  for (let i = x.length - 1; i >= 0; i -= 1) {
    for (let j = y.length - 1; j >= 0; j -= 1) {
      l[i]![j] = x[i] === y[j] ? l[i + 1]![j + 1]! + 1 : Math.max(l[i + 1]![j]!, l[i]![j + 1]!);
    }
  }
  const a: string[] = [];
  const b: string[] = [];
  const mark = (w: string): string => `<mark>${maskieren(w)}</mark>`;
  let i = 0;
  let j = 0;
  while (i < x.length || j < y.length) {
    if (x[i] === y[j]) {
      a.push(maskieren(x[i]!));
      b.push(maskieren(y[j]!));
      i += 1;
      j += 1;
    } else if (j >= y.length || (i < x.length && l[i + 1]![j]! >= l[i]![j + 1]!)) {
      a.push(mark(x[i]!));
      i += 1;
    } else {
      b.push(mark(y[j]!));
      j += 1;
    }
  }
  return [a.join(' '), b.join(' ')];
}

const zeit = (s: number): string => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** `tonWeg` führt von der Hörseite zum Ordner der MP3-Dateien. */
export function hoerseite(seiten: readonly HoerSeite[], tonWeg: string): string {
  const teile = seiten.map((s) => {
    const zeilen = s.abschnitte.map((a) => {
      const [links, rechts] = unterschiede(a.text, a.sprechtext);
      const befund = a.befund === '' ? '' : `<p class="befund">${maskieren(a.befund)}</p>`;
      return `<tr><td><button type="button" data-von="${a.von}">${zeit(a.von)}</button></td><td>${links}</td><td>${rechts}${befund}</td></tr>`;
    });
    return `<section>
<h2>${maskieren(s.titel)} (${zeit(s.dauer)})</h2>
<audio controls preload="metadata" src="${tonWeg}/${s.datei}"></audio>
<table><tr><th></th><th>Sichtbarer Text</th><th>Sprechtext</th></tr>
${zeilen.join('\n')}
</table>
</section>`;
  });
  return `<!doctype html>
<html lang="de">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Aufnahmen zum Vorlesen</title>
<style>
body { max-width: 72rem; margin: 2rem auto; padding: 0 1rem; font: 16px/1.55 system-ui; background: #f3efe6; color: #1c2230; }
audio { width: 100%; position: sticky; top: 0; }
table { border-collapse: collapse; width: 100%; }
td, th { border-top: 1px solid #c9c2b0; padding: 0.5rem; vertical-align: top; text-align: left; }
td:not(:first-child) { width: 47%; }
.befund { margin: 0.4rem 0 0; color: #8a2b12; font-size: 0.85rem; }
</style>
<h1>Aufnahmen zum Vorlesen</h1>
${teile.join('\n')}
<script>
document.addEventListener('click', (e) => {
  const knopf = e.target.closest('button[data-von]');
  if (!knopf) return;
  const ton = knopf.closest('section').querySelector('audio');
  ton.currentTime = Number(knopf.dataset.von);
  ton.play();
});
</script>
</html>
`;
}
