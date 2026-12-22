/**
 * Baut die Zusatzkarte der Erde (Entwurf Gestaltung §5): Wolken, Stadtlichter
 * und Wasser in den drei Kanälen einer linear kodierten KTX2-Datei je Stufe.
 * Quellen holen und prüfen, mit scripts/erdkarten.py zusammensetzen, mit
 * KTX-Software kodieren, die Rückwandlung vergleichen und src/data/erdkarten.ts
 * schreiben. Läuft nur von Hand (`npm run erdkarten`); die Stufen sind
 * versioniert, der Build braucht es nicht. KTX-Software wie in
 * scripts/texturen-bauen.ts beschrieben; anderes Python über PYTHON.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { holeQuelle, json, type Hochquelle, type Quellliste } from './texturen-bauen.ts';

export const BREITEN = [1024, 2048, 4096] as const;
/** Alle Stufen zusammen, in Bytes. */
export const HOECHSTGROESSE = 14_000_000;
/** Mittlere Abweichung der Rückwandlung je Kanal, in Stufen von 255. */
export const HOECHSTABWEICHUNG = 4;

const KANAELE = ['Wolken', 'Stadtlicht', 'Wasser'] as const;

interface Stufe { breite: number; pfad: string }
export interface ErdMittel { mitWolken: number; wolkenAnteil: number; wolkenReflexion: number }
interface Quellen { wolken: Hochquelle; nacht: Hochquelle; wasser: Hochquelle }

export function zusatzPfad(breite: number): string {
  return `textures/earth/zusatz-${breite}.ktx2`;
}

export function abweichungFehler(breite: number, abweichung: readonly number[]): string[] {
  return abweichung.flatMap((wert, i) => (wert > HOECHSTABWEICHUNG
    ? [`${breite} ${KANAELE[i]}: Abweichung ${wert} über ${HOECHSTABWEICHUNG}`]
    : []));
}

export function groesseFehler(summe: number): string | null {
  return summe > HOECHSTGROESSE ? `Stufen zusammen ${summe} Bytes, höchstens ${HOECHSTGROESSE}` : null;
}

export function datenlisteText(stufen: readonly Stufe[], mittel: ErdMittel): string {
  return [
    '// Erzeugt von scripts/erdkarten-bauen.ts (npm run erdkarten) — nicht von Hand ändern.',
    '// Zusatzkarte der Erde, linear kodiert: Rot = Wolkendeckung, Grün = Stadtlicht,',
    '// Blau = Wasser.',
    '',
    '/** Stufen aufsteigend nach Breite; die Höhe ist die Hälfte, der Pfad relativ zur Basis. */',
    'export const ERDKARTEN: readonly { readonly breite: number; readonly pfad: string }[] = [',
    ...[...stufen].sort((a, b) => a.breite - b.breite)
      .map((s) => `  { breite: ${s.breite}, pfad: '${s.pfad}' },`),
    '];',
    '',
    '/** Lineare Reflexion einer geschlossenen Wolkendecke; Begründung in scripts/erdkarten.py. */',
    `export const WOLKEN_REFLEXION = ${mittel.wolkenReflexion};`,
    '',
    '/**',
    ' * Flächengewichtete lineare Mittel: `mitWolken` der Tageskarte unter den Wolken',
    ' * (mit WOLKEN_REFLEXION), `wolkenAnteil` der Deckung.',
    ' */',
    'export const ERD_MITTEL: { readonly mitWolken: number; readonly wolkenAnteil: number } = {',
    `  mitWolken: ${mittel.mitWolken},`,
    `  wolkenAnteil: ${mittel.wolkenAnteil},`,
    '};',
    '',
  ].join('\n');
}

async function main(): Promise<void> {
  const stamm = resolve(fileURLToPath(import.meta.url), '..', '..');
  const ktx = process.env['KTX'] ?? resolve(stamm, '.cache/werkzeuge/ktx/bin/ktx.exe');
  const python = process.env['PYTHON'] ?? 'python';
  const helfer = resolve(stamm, 'scripts/erdkarten.py');
  const lies = <T>(pfad: string): T => JSON.parse(readFileSync(resolve(stamm, pfad), 'utf8')) as T;
  const quellen = lies<Quellen>('scripts/erdkarten-quellen.json');
  const { kodierung, koerper } = lies<Quellliste>('scripts/texturen-quellen.json');
  const tagQuelle = koerper.find((k) => k.id === 'earth')?.hoch;
  if (tagQuelle === undefined) throw new Error('earth: keine Tageskarte in texturen-quellen.json');

  const karten: string[] = [];
  for (const name of ['wolken', 'nacht', 'wasser'] as const) {
    const quelle = quellen[name];
    const ziel = resolve(stamm, '.cache/erdkarten', `${name}${extname(quelle.url)}`);
    karten.push(await holeQuelle(ziel, name, quelle));
  }
  const tag = await holeQuelle(resolve(stamm, '.cache/texturen/earth-hoch.jpg'), 'earth', tagQuelle);

  const zwischen = resolve(stamm, '.cache/erdkarten/stufen');
  const { stufen, mittel } = json<{ stufen: { breite: number; png: string }[]; mittel: ErdMittel }>(
    python, [helfer, 'bauen', ...karten, tag, zwischen, ...BREITEN.map(String)],
  );

  const fehler: string[] = [];
  let summe = 0;
  for (const { breite, png } of stufen) {
    const ziel = resolve(stamm, 'public', zusatzPfad(breite));
    const zurueck = resolve(zwischen, `zusatz-${breite}-zurueck.png`);
    mkdirSync(dirname(ziel), { recursive: true });
    // Alle Stufen UASTC: ETC1S teilt sich die Farbwerte, die drei Kanäle hängen aber nicht zusammen.
    execFileSync(ktx, [
      'create', '--format', 'R8G8B8_UNORM', '--assign-tf', 'linear', ...kodierung.uastc, '--generate-mipmap', png, ziel,
    ]);
    execFileSync(ktx, ['extract', '--transcode', 'rgba8', '--level', '0', ziel, zurueck]);
    const { abweichung } = json<{ abweichung: number[] }>(python, [helfer, 'vergleich', png, zurueck]);
    fehler.push(...abweichungFehler(breite, abweichung));
    const groesse = statSync(ziel).size;
    summe += groesse;
    console.log(`${zusatzPfad(breite)}  ${groesse} Bytes  Abweichung ${abweichung.join(' / ')}`);
  }
  writeFileSync(
    resolve(stamm, 'src/data/erdkarten.ts'),
    datenlisteText(BREITEN.map((breite) => ({ breite, pfad: zusatzPfad(breite) })), mittel),
  );
  console.log(`zusammen ${summe} Bytes, mitWolken ${mittel.mitWolken}, wolkenAnteil ${mittel.wolkenAnteil}`);
  const zuGross = groesseFehler(summe);
  if (zuGross !== null) fehler.push(zuGross);
  if (fehler.length > 0) {
    console.error(fehler.join('\n'));
    process.exit(1);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
