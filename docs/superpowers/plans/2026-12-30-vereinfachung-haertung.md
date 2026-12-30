# Vereinfachung und Härtung — Plan

> **Umsetzung:** per subagent-driven-development, Task für Task, ein Umsetzer zur Zeit. Die Kästchen dienen der Verfolgung.

**Ziel:** Der Code wird kürzer, einfacher und robuster; für Besucher ändert sich nichts außer einer neuen Meldung, wenn der
Browser eine Ansicht nicht speichern kann.

**Weg:** Zuerst Härtung (Pakete, Upload, Links, Typprüfung), dann toter Code, dann doppelte Logik, dann verschachtelte
Stellen. Vor der ersten Änderung entstehen Referenzwerte und Referenzbilder des heutigen Stands; jeder Task vergleicht dagegen.

**Technik:** TypeScript 6, React 19, Three.js 0.186, Zustand 5, Vite 8, Vitest 5, Node 24.

**Grundlage:** die Befundliste Nr. 1–31 der Durchsicht vom 30.12.2026, von Jens freigegeben (Nr. 1–28 und 31). Es gibt keinen
eigenen Entwurf; die Nummern stehen an jedem Task. Fundstellen gelten für Commit 35d80e2.

## Vorgaben für alle Tasks

- Funktional ändert sich nichts. Einzige Ausnahme ist Task 18. Fällt beim Umbau ein Fehler auf, kommt er ins Protokoll.
- Der Rechenkern (`src/sim/`) liefert bitgleiche Ergebnisse (Vergleich nach Task 1). Reihenfolge und Klammerung von
  Gleitkommarechnungen bleiben. Shadertexte und Programmschlüssel bleiben zeichengleich.
- Schichten `ui → store → render → sim`, `data/` rein. Keine neuen Laufzeitabhängigkeiten, Browser-Speicher, Anfragen oder
  Browserfunktionen.
- Kürzer heißt nicht dichter: keine verschachtelten Ausdrücke, um Zeilen zu sparen. Kommentare, die einen Grund nennen, ziehen
  mit dem Code um; veraltete fallen weg.
- Bestehende Tests bleiben inhaltlich unverändert, außer der Task nennt sie. Ein angepasster Erwartungswert ist ein Befund.
- Deutsch mit Umlauten. Keine Backticks in GLSL-Kommentaren. Fachgeprüfte Texte bleiben unberührt; in Beleglisten ändern
  sich nur genannte Funktionsnamen, ohne Prozesssprache, jede Zeile behält sechs Zellen.
- Je Task ein Commit auf dem Branch `vereinfachung`. Vorher `npm run lint`, `npx tsc -b --noEmit` und die Tests (`npx vitest
  run src` und `npx vitest run scripts` gleichzeitig), dazu Wort- und Trailerprüfung nach der lokalen Projektanleitung.
- Kein Push, Merge, Tag oder Deploy ohne Jens' Ja. `.env.local` wird nicht gelesen.
- Ausgangswerte: 6773 Tests in `src`, 1958 in `scripts`, Hauptchunk 1 728,15 kB.

## Worauf die Prüfung besonders achtet

Fälle, die heute kein Test abdeckt; jeder bekommt einen im genannten Task.

1. Der Server antwortet beim Auflisten des Zielordners mit einem Fehler: Der Upload bricht ab und löscht nichts (Task 3).
2. Die Antwort auf das Umbenennen von `index.html` geht verloren: Die neue Startseite bleibt stehen (Task 3).
3. Speicher voll beim Import mit verworfenen Einträgen: Die Meldung über das Speichern gewinnt (Task 18).
4. Eine Ansicht wird aus einer laufenden Ereignisansicht geladen: Tempo und Kamera der Ereignisansicht bleiben nicht hängen (Task 14).
5. Eine Taste, deren Name eine geerbte Objekteigenschaft ist (`constructor`, `toString`), löst kein Kürzel aus (Task 15).

---

## Paket A — Härtung

### Task 1: Referenzwerte und Referenzbilder

Kein Commit; alles liegt git-ignoriert unter `.superpowers/sdd/2026-12-30-vereinfachung-haertung/` (im Folgenden `SDD/`).

- [ ] **`SDD/vitest.config.ts` und `SDD/referenz.test.ts` anlegen.** Aufruf: `STAND=vorher npx vitest run --config SDD/vitest.config.ts`
  schreibt `SDD/vorher.json`, mit `STAND=nachher` entsteht `SDD/nachher.json`. Zahlen unverändert über `JSON.stringify`. Inhalt:
  - `sim`: für jede Sonnenfinsternis aus `data/ereignisse.ts` `groessteFinsternis`, `halbschattenFenster`, `besterOrt`, `kontakte` am
    besten Ort und `beobachte` an fünf Zeitpunkten; `markiereHalbschatten` am Maximum als SHA-256 der Maske;
    `naechsteMondfinsternis` ab JD 2433282,5 + 900·k (k = 0 … 39); `naechsteOpposition` für Mars bis Pluto ab drei Daten;
    `positionAt` aller Körper an fünf Daten.
  - `kamera`: `targetFor` je Modus für sechs Körper; ein Controllerlauf über 120 Bilder mit einem Zielwechsel und einem
    Moduswechsel; `stationsLage` und `flugLage` an zehn Stellen; `bildZu` von 0 bis 65 s; `planeEreignis` aller Ereignisse.
  - `render`: Vertex- und Fragmenttext samt `customProgramCacheKey` für Erde (mit und ohne Gebiet und Oberfläche), Mond und eine
    Bahnlinie; die Bytes der Texturen von Lichtpunkt und Sonnenschein.
  - `daten`: `SCENES`; `fragmentAuswerten` für 40 Fragmente (gültig, ungültig, mit Satzzeichen am Ende); `lesbarerLink` für fünf
    Zustände; `ansichtAnwenden` für fünf Ansichten auf drei Zustände.
- [ ] **Zweimal laufen lassen und vergleichen:** beide Dateien bytegleich, sonst den schwankenden Wert festlegen (Zeit, Zufall).
- [ ] **Referenzbilder** im Entwicklungsserver, 1920×1080, Stufe `high`, Oberfläche aus, Uhr angehalten, Texturen geladen, je zweimal
  in getrennten Ladungen nach `SDD/bilder/vorher-{1,2}/`: Erde nah am 21.06.2026 12:00; Saturn am 18.10.2027; ganzes System mit
  Gürteln; `view=geo` zum Mars am 15.02.2027; `event=sofi-2027-08-02` am Maximum aus dem All und vom Boden. Die Abweichung
  zwischen beiden Ladungen ist das Rauschmaß (Anteil abweichender Pixel, größte Kanalabweichung) und kommt ins Ledger.
- [ ] **Bau sichern:** `npm run build`, dann Dateiliste mit Größen und `dist/lizenzen-dritter.txt` nach `SDD/dist-vorher/`.

### Task 2: Pakete anheben (Nr. 3)

**Dateien:** `package-lock.json`, höchstens `package.json`.

Stand: Laufzeit 0 Meldungen, Entwicklung 19 (13 mittel, 4 hoch, 2 kritisch). Eine Probe in einer Kopie hebt 69 Einträge an, darunter
vite 8.3.0 → 8.4.6, vitest 5.0.0 → 5.1.2, eslint 10.10.0 → 10.17.0, basic-ftp 6.2.1 → 6.2.8, und endet mit 0 Meldungen.
`package.json`, three und react bleiben gleich. npm 12 verweigert den Lauf zunächst mit `EALLOWREMOTE` für
`@tailwindcss/oxide-wasm32-wasi`, obwohl das Archiv von registry.npmjs.org kommt. Der Schalter gilt deshalb nur für diesen einen
Aufruf und kommt in keine `.npmrc`.

- [ ] Laufende Vite-Server beenden, die dieser Task selbst gestartet hat; läuft ein fremder, Jens fragen.
- [ ] `npm audit fix --allow-remote=all --ignore-scripts` → `found 0 vulnerabilities`.
- [ ] Prüfen: jedes `resolved` in `package-lock.json` beginnt mit `https://registry.npmjs.org/`; `npm ls three react react-dom zustand`
  zeigt die alten Fassungen; `npm audit` ohne Schalter läuft und meldet 0; `git status` zeigt nur die Lockdatei (und `package.json`).
- [ ] Lint, Typprüfung, Tests, Bau. Vergleich mit `SDD/dist-vorher/`: gleiche Dateinamen bis auf Kennungen, Lizenzliste
  zeichengleich, Hauptchunk notieren. Referenzwerte bytegleich. Erde und Saturn im Entwicklungsserver ansehen.
- [ ] Commit `Pakete angehoben: 19 Sicherheitsmeldungen der Entwicklungswerkzeuge behoben`

### Task 3: Upload bricht bei Fehlern ab, statt zu löschen (Nr. 1, 2)

**Dateien:** `scripts/deploy.ts` (Z. 354–362 und das Umbenennen in `hauptlauf`), `scripts/deploy.test.ts`.

**Liefert:**
- `zielAuflisten<E>(client: { list(pfad: string): Promise<E[]> }, pfad: string): Promise<E[] | null>` — `null` nur bei FTP-Code 550
  (Ordner fehlt), jeder andere Fehler wird geworfen.
- `einstiegUmbenennen(client: { rename(von: string, nach: string): Promise<unknown>; remove(pfad: string, still?: boolean):
  Promise<unknown>; list(pfad: string): Promise<{ name: string }[]> }, ordner: string): Promise<void>`

- [ ] **Tests** (Helfer `ftpFehler` aus `describe('entfernenFallsDa')` an den Dateianfang ziehen):

```ts
describe('zielAuflisten', () => {
  it('liefert null nur, wenn der Ordner fehlt (550)', async () => {
    await expect(zielAuflisten({ list: async () => { throw ftpFehler(550); } }, '/o')).resolves.toBeNull();
  });
  it.each([421, 450, 530])('wirft den Fehler %i weiter', async (code) => {
    await expect(zielAuflisten({ list: async () => { throw ftpFehler(code); } }, '/o')).rejects.toThrow(String(code));
  });
});

describe('einstiegUmbenennen', () => {
  const fake = (namen: string[], rename: () => Promise<void>) => ({
    rename: vi.fn(rename), remove: vi.fn(async () => undefined), list: vi.fn(async () => namen.map((name) => ({ name }))),
  });
  it('löscht nichts, wenn ein früherer Versuch schon umbenannt hat', async () => {
    const c = fake(['index.html', 'assets'], async () => { throw ftpFehler(550); });
    await einstiegUmbenennen(c, '/o');
    expect(c.remove).not.toHaveBeenCalled();
  });
  it('ersetzt die alte Datei, wenn der Server nicht darüber umbenennt', async () => {
    let versuch = 0;
    const c = fake(['index.html', 'index.html.neu'], async () => { versuch += 1; if (versuch === 1) throw ftpFehler(553); });
    await einstiegUmbenennen(c, '/o');
    expect(c.remove).toHaveBeenCalledWith('/o/index.html', true);
    expect(c.rename).toHaveBeenCalledTimes(2);
  });
  it('reicht einen Netzfehler weiter, ohne zu löschen', async () => {
    const c = fake(['index.html', 'index.html.neu'], async () => { throw ftpFehler(421); });
    await expect(einstiegUmbenennen(c, '/o')).rejects.toThrow('421');
    expect(c.remove).not.toHaveBeenCalled();
  });
  it('wirft, wenn beide Dateien fehlen', async () => {
    const c = fake(['assets'], async () => { throw ftpFehler(550); });
    await expect(einstiegUmbenennen(c, '/o')).rejects.toThrow('550');
  });
});
```

- [ ] `npx vitest run scripts/deploy.test.ts` → rot (Funktionen fehlen), umsetzen, grün. In `hauptlauf` laufen beide über
  `mitWiederholung(…, verbinden)`.
- [ ] Trockenlauf `npm run deploy:trocken` nur durch Jens (verbindet sich mit dem Server); im Protokoll vermerken.
- [ ] Commit `Upload: Lesefehler und verlorene Antworten führen nicht mehr zum Löschen`

### Task 4: Links auswerten (Nr. 4, 23, 27b)

**Dateien:** `src/store/deeplink.ts`, `src/store/deeplink.test.ts`.

- [ ] **Tests ergänzen:** `'#body=' + '!'.repeat(200_000) + 'a'` ergibt `patch: null` (heute hochgerechnet über 20 s, damit rot durch die Zeitgrenze);
  `#body=saturn).`, `#body=saturn“` und `#body=saturn%20` ergeben Saturn; `#date=2026-02-30`, `#date=2026-01-01T24:00Z` und
  `#date=0000-05-05` ergeben `patch: null`; `#date=0050-06-15` liegt im Jahr 50; der Link auf 12:00:58,9 nennt `T12:00Z`.
- [ ] In `paare`: `/(?<![^\w-])[^\w-]+$/` statt `/[^\w-]+$/`, mit Satz im Kommentar, warum (sonst quadratische Laufzeit).
- [ ] `datumZuJd`: ein Ausdruck `/^\d{4}-\d\d-\d\d(T\d\d:\d\dZ)?$/`, ohne Uhrzeit `T12:00Z` anhängen, `new Date(…)`, ungültig bei `NaN` oder
  wenn `toISOString().slice(0, 16) + 'Z'` von der Eingabe abweicht, dann `imZeitbereich`. `formatDatum(jd)` ist
  `jdToDate(jd).toISOString().slice(0, 16) + 'Z'`; gleiche Minute heißt gleiches `formatDatum`. `zweistellig` und
  `minutenAnfangMs` entfallen.
- [ ] `fragmentLesen`: die Kamera der Grundlage einmal als `const kamera: Plain` holen; `jdAus(patch: Plain): number | null` ersetzt die
  doppelte Prüfung in `wirksamesJd` und `basisJd`.
- [ ] Tests grün, Referenzwerte bytegleich. Commit `Links: Datumsrechnung vereinfacht, lange Fragmente ohne Wartezeit`

### Task 5: Typprüfung für Skripte, strengere Schalter, CI-Rechte (Nr. 5, 6, 7)

**Dateien:** neu `tsconfig.scripts.json`; `package.json`, `tsconfig.json`, `.github/workflows/ci.yml`, `docs/entwicklung.md`; Typfehler
in `scripts/`; die sieben überflüssigen `@ts-expect-error` zu `node:fs` in vier Dateien unter `src/`.

- [ ] `npm install --save-dev @types/node@^24 @types/jsdom@^30`.
- [ ] `tsconfig.scripts.json`: erbt von `tsconfig.json`; `types: ["node"]`, `lib: ["ES2023", "DOM", "DOM.Iterable"]`, `noEmit`,
  `incremental: false`; `include: ["scripts/**/*.ts", "node_modules/vite/client.d.ts"]`. Skript `lint` wird
  `eslint . && tsc -p tsconfig.scripts.json`; damit prüft auch die CI.
- [ ] `tsconfig.json`: `noImplicitReturns`, `noImplicitOverride`, `noUncheckedSideEffectImports` auf `true`, `allowUnreachableCode` auf `false`
  (Probe: 0 neue Fehler).
- [ ] Die 42 Fehler unter `scripts/` nur über Typen beheben, ohne `any` und ohne neue `@ts-expect-error`. Schwerpunkte:
  `doku-vorlesen.test.ts` (23), `doku-farbschema.test.ts` (4), `doku-bauen.ts:133` und `:264`. Deckt ein Typ einen echten Fehler auf: Protokoll.
- [ ] `ci.yml`: `permissions:` mit `contents: read` auf oberster Ebene.
- [ ] `npm run lint` und `npx tsc -b --noEmit` ohne Meldung, Tests und Bau grün, `dist/` ohne `scripts/`-Änderung gleich.
- [ ] Commit `Typprüfung auch für Skripte, CI nur mit Leserechten`

### Task 6: Fehlerfall beim Entfernen eigener Klänge, Freigabe der Nachbearbeitung (Nr. 8)

**Dateien:** `src/ui/musikStand.ts:88`, `src/render/postfx.ts:194,258`, beide Testdateien.

- [ ] **Tests:** Scheitert `klangEntfernen`, wirft `eigenenEntfernen` nicht und der Klang bleibt in `eigene`. Nach `createPostFx(ctx).dispose()`
  sind `UnrealBloomPass`, `ShaderPass` und `OutputPass` je einmal freigegeben (Spione auf `prototype.dispose`).
- [ ] `eigenenEntfernen`: `try/catch` wie in `eigeneHinzufuegen`. `dispose`: zusätzlich `bloom`, `kombinieren` und das als Konstante
  geführte `OutputPass`.
- [ ] Commit `Klänge entfernen ohne unbehandelten Fehler, Nachbearbeitung vollständig freigegeben`

## Paket B — Toter Code

### Task 7: Ungenutzte Funktionen, Stile und Texte (Nr. 9–14)

Vor jedem Löschen per Suche bestätigen, dass außer Tests nichts den Namen nutzt.

- [ ] `src/render/albedo.ts`: `mittlereReflexion` und `LUECKEN_SCHWELLE_LINEAR` samt Tests und Verweis in `bodies.ts`. In
  `docs/belege/hochschule/objekt-moon.md:149` und `thema-photometrie.md:121` nennt die Zelle danach `scripts/textur-mittel.py`; vorher
  prüfen, dass das Skript genauso mittelt (drei Kanäle, linear, Breitengewicht, Schwelle 0,005).
- [ ] `scripts/doku-bauen.ts:532` `seiteEinfach`; die drei Tests nutzen `seite` aus `doku-vorlage.ts`.
- [ ] `src/sim/sonnenfinsternis.ts` `zentrallinie()`; die drei Tests bekommen in der Testdatei einen Helfer über `zentralpunkt` mit denselben
  Schritten. Kommentar bei `sonnenfinsternisMoeglich` auf den heutigen Nutzer (`render/finsternisgebiet.ts`) berichtigen.
  `ui.zentrallinie` und `render/zentrallinie.ts` bleiben.
- [ ] Kästchen-Stile in `src/index.css` (Z. 473–488 ganz; in Z. 489, 508, 535 nur der Selektorteil) und `|| aktiv.type === 'checkbox'` in
  `src/ui/demo/ausloeser.ts:263`. Vorher bestätigen, dass kein `type="checkbox"` gerendert wird, auch nicht in `scripts/` mit dieser CSS-Datei.
- [ ] `kaskadierendeSichtbarkeit` (`BodyTree.tsx`), `encodeState`/`decodeState` (`store/serialize.ts`; Tests nutzen
  `encodePatch(toShareable(s))` und `fromShareable(decodePatch(f) ?? {})`), die Texte `time.rate.seconds|hours|days|years` in DE und EN.
- [ ] Durchreichungen: Re-Export in `ui/kamerafahrt.ts:21–24` (Test holt `fokusAbstand` aus `sim/scale`), Hülle `ReiterController` in
  `SteuerKarte.tsx`, `textSchluessel` in `info/aktuellerText.ts` (Nutzer `InfoPanel.tsx`, `Textknopf.tsx` holen es aus `data/texte`), Feld `live`
  in `info/datenzeilen.ts`, Option `intervallMs` in `app/persistenz.ts` (fest 1000), doppelte Klassenliste in `TempoHinweis.tsx`.
- [ ] Referenzwerte bytegleich, Tests grün. Commit `Ungenutzte Funktionen, Stile und Texte entfernt`

### Task 8: Transcoder nur noch einmal ausliefern (Nr. 15)

**Dateien:** `src/render/texturen.ts:27`, `public/basis/` (löschen), `src/render/basis.test.ts`, `scripts/assets.test.ts:37`,
`scripts/lizenzen-dritter.ts:12,100`, `ASSETS.md:410–420`, `ASSETS.de.md:414–424`, `.gitattributes`, `eslint.config.js`.

Der Bau legt den Transcoder aus three.js schon unter `assets/` ab (57 529 und 527 333 Byte); geladen wird bisher die Kopie aus `basis/`.
Ohne `setTranscoderPath` nimmt der Loader die Fassung unter `assets/`. Eine Probe mit dem vorgebündelten Loader lieferte beide Dateien
auch im Entwicklungsserver aus.

- [ ] `setTranscoderPath` entfernen, `public/basis/` löschen, Vergleichstest entfernen (der `.htaccess`-Test bleibt), Lizenzliste und beide
  ASSETS-Dateien auf `assets/basis_transcoder-*` umstellen, Ausnahmen in `.gitattributes` und `eslint.config.js` streichen.
- [ ] **Entwicklungsserver und Vorschau:** Erde und Saturn laden, `window.texturStand()` (nur Entwicklungsserver) meldet für jeden Körper mit Karte
  eine Breite über 0, die Netzliste zeigt genau einen Abruf je Transcoder-Datei mit 200, keine Konsolenfehler. Beides auch in Firefox.
- [ ] Scheitert der Entwicklungsserver: Änderung verwerfen, Befund ins Protokoll, weiter mit Task 9.
- [ ] Commit `Basis-Transcoder kommt aus three.js, eigene Kopie entfällt`

Hinweis fürs Protokoll: `basis/` bleibt auf dem Webspace liegen (der Upload räumt nur `assets/` auf). Das schadet nicht und hält
zwischengespeicherte alte Seiten am Leben.

## Paket C — Doppelte Logik

### Task 9: Suchverfahren und Vektoren im Rechenkern (Nr. 16, 17)

**Dateien:** neu `src/sim/suche.ts`, `src/sim/vektor.ts` mit Tests; `beobachter.ts`, `sonnenfinsternis.ts`, `finsternis.ts`, `geozentrisch.ts`,
`halbschattengebiet.ts`, `orbit.ts`, `mond.ts`, `praezession.ts`; `src/render/camera/flug.ts:57–66`;
`docs/belege/hochschule/thema-finsternis.md:111,120`.

**Liefert:**
- `goldenerSchnitt(f: (x: number) => number, a: number, b: number, toleranz: number): number` — Minimum, Mitte des letzten Intervalls.
- `bisektion(drinnen: (x: number) => boolean, innen: number, aussen: number, toleranz: number): number` — Grenze zwischen beiden, in
  beide Richtungen.
- `plus`, `minus`, `mal`, `punkt`, `kreuz`, `laenge`, `normiert` mit den Rümpfen aus `flug.ts`, dazu `normiertGeteilt(a: Vec3): Vec3` (teilt
  durch `laenge(a) || 1`). Beide Fassungen bleiben, weil sie in der letzten Stelle voneinander abweichen; das steht am Export.

- [ ] **Tests:** `goldenerSchnitt((x) => (x - 2) ** 2, 0, 5, 1e-7)` auf 1e-6 genau 2; `bisektion((x) => x < 3, 0, 10, 1e-9)` und
  `bisektion((x) => x > 3, 10, 0, 1e-9)` auf 1e-8 genau 3; je ein Test zählt die Aufrufe von `f` (goldener Schnitt: einer je Schritt).
- [ ] Die drei goldenen Schnitte und vier Bisektionen ersetzen; Toleranzen je Aufrufer bleiben (1e-7, 1e-5, 1e-4). In
  `naechsteOpposition` lautet die Bedingung `(abstandZurOpposition(…) > 0) === (dA > 0)`.
- [ ] Lokale Vektorhelfer durch den Import ersetzen; `flug.ts` reicht die Namen weiter. `radien` und neu `verzoegerterMond(index, jd, erde): Vec3`
  exportiert `sonnenfinsternis.ts` für `halbschattengebiet.ts`. `AU_KM` steht einmal in `erde-vsop.ts` und wird von `orbit.ts` weitergereicht,
  `normiere360` einmal in `praezession.ts`. Unangetastet: `winkel360`, Beträge in `frames.ts`, die Schleife in `markiereHalbschatten`.
- [ ] Belegliste: neue Funktionsnamen in den Zeilen 85 und 94.
- [ ] Referenzwerte **bytegleich**. Commit `Rechenkern: Suchverfahren und Vektoren einmal statt mehrfach`

### Task 10: Kamera und Ereignisablauf mit denselben Vektoren (Nr. 17)

**Dateien:** `src/render/camera/controller.ts` (Z. 21, 321–374), `src/render/camera/cinema.ts:27`, `src/ui/ereignisse/ablauf.ts:35–78`.

- [ ] `normiere` in beiden Kameradateien → `normiertGeteilt`. Im Controller: `zielOffset = minus(ziel.positionKm, anker)`,
  `versatz = minus(plus(versatz, letzterAnker), anker)`, `istBlick = plus(anker, versatz)`, `istPosition = plus(istBlick, istOffset)`. In
  `targetFor` entsteht `anker` erst nach dem Kinozweig. `aufKugel` bleibt.
- [ ] `ablauf.ts`: Rechnung mit `minus/plus/mal/punkt`; `einheit` und `winkel` entfallen zugunsten von `blickAus` (`yaw` → `azimuth`, `pitch` →
  `elevation`).
- [ ] Referenzwerte bytegleich; einzige erlaubte Abweichung: `azimuth` und `elevation` aus `planeEreignis` höchstens 1e-12 rad.
- [ ] Commit `Kamera und Ereignisablauf nutzen die gemeinsamen Vektoren`

### Task 11: Darstellung ohne Doppelungen (Nr. 19, Teile von 21 und 22)

**Dateien:** `atmosphaeren.ts`, `erdoberflaeche.ts`, `lichtpunkte.ts`, `sonnenschein.ts`, `shadows.ts`, `labels.ts`, `bodies.ts`, `scene.ts`,
`camera/demofahrt.ts:68`, `boden/regie.ts:282` in `src/render/`; neu `radialTextur.ts`; `bodies.test.ts:226–238`.

**Liefert:** `radialTextur(n: number, alpha: (r: number) => number): THREE.DataTexture` (weiß, `alpha` 0 … 1, `r` = 1 am Rand);
`scheibenRadiusPx(mesh: THREE.Mesh, fovGrad: number, hoehePx: number): number` in `labels.ts`.

- [ ] `smoothstep` → `THREE.MathUtils.smoothstep` (**Reihenfolge `x, min, max`**), `weich` und `sanft` → `smootherstep(t, 0, 1)`, `begrenze` in
  `lichtpunkte.ts` → `clamp`, `srgbKanalZuLinear` → `srgbZuLinear` (Werte 0–255). Gleichnamige GLSL-Aufrufe bleiben.
- [ ] Beide Texturen über `radialTextur`; `sonnenschein.ts` rundet heute `255 * kern * rand`, die Bytes müssen gleich bleiben.
- [ ] `scheibenRadiusPx` an den vier Stellen in `scene.ts` und in `bodies.ts`.
- [ ] `BodyViews.update(…, schatten, himmel = false)` statt `ohneNetz` und `sonneWeiss`: Im Himmel wird die Erde nicht gezeichnet und die Sonne
  weiß. Der Test ruft mit `true` und `false` auf und heißt entsprechend.
- [ ] `scene.ts`: Lichtpunkte aus `eintraege` ableiten statt über ein zweites `bodies.flatMap` (`kind` aus `bodyIndex`); `licht.position` statt eines
  neuen Vektors an `ringe.update` (dort wird kopiert).
- [ ] Referenzwerte bytegleich, die sechs Referenzbilder innerhalb des Rauschmaßes. Commit `Darstellung: gemeinsame Helfer statt Kopien`

### Task 12: Shader-Einbau und Uniforms (Nr. 21, 22)

**Dateien:** `finsternisgebiet.ts`, `bodies.ts:80–110,241–345`, `erdoberflaeche.ts:154–169`, `atmosphaeren.ts:130–247`, `rings.ts`, `belts.ts` in
`src/render/`; neu `shaderEinbau.ts`; `atmosphaeren.test.ts:94,158,167`.

**Liefert:** `nachInclude(quelle: string, baustein: string, glsl: string): string` (setzt `glsl` in eine neue Zeile nach `#include <baustein>`);
`baueFinsternisgebietEin(shader, uniforms: GebietUniforms): void` in `finsternisgebiet.ts`, neben dem TS-Zwilling `gebietUv`.

- [ ] **Test:** `nachInclude('a\n#include <common>\nb', 'common', 'x')` ergibt `'a\n#include <common>\nx\nb'`; fehlt der Baustein, bleibt der Text gleich.
- [ ] Schatten, Erdoberfläche und Gebiet über `nachInclude` einbauen; die Reihenfolge Schatten, Oberfläche, Gebiet bleibt. `orbits.ts` bleibt, dort
  steht kein Zeilenumbruch.
- [ ] `atmosphaeren.ts`: `uSonne` entfällt, die Hülle liest `uSonnenRichtung` der geteilten Schatten-Uniforms; fehlen sie, legt `createAtmosphaeren`
  einen eigenen Vektor an. `bodies.update` füllt ihn im selben Bild vorher, auch bei ausgeschalteten Schatten. Der Test prüft dieselbe Richtung am
  gemeinsamen Vektor.
- [ ] `rings.ts`, `belts.ts`: Uniforms als typisiertes Objekt im Eintrag führen, statt sie je Bild mit `!` und `as` aus dem Material zu holen.
- [ ] Shadertexte und Programmschlüssel der Körper und Bahnen zeichengleich, Referenzbilder innerhalb des Rauschmaßes.
- [ ] Commit `Shader-Einbau an einer Stelle, Uniforms typisiert`

### Task 13: Oberfläche, Szenen und Seitenbau (Nr. 18, 20, 22)

**Dateien:** neu `src/ui/logSkala.ts`, `src/ui/reiter.ts`, `src/ui/info/useHinscrollen.ts` mit Tests; `Zeitleiste.tsx`, `CameraPanel.tsx`, `ScalePanel.tsx`,
`InfoPanel.tsx:193–215`, `Kartendialog.tsx:85–105`, `Literaturkarten.tsx`, `Quellenkarten.tsx`, `format.ts`, `info/konstanten.ts`, `infokarte/geraet.ts`,
`fenster.ts`, `Ecke.tsx`, `TeilenMenue.tsx`, `src/data/scenes.ts:672–735`; `scripts/ereignisse-bauen.ts`, `doku-bauen.ts`, `wissen-bauen.ts`, `milchstrasse-bauen.ts`.

**Liefert:**
- `logSkala(min: number, max: number): { zuWert(v: number): number; zuRegler(wert: number): number }`
- `reiterZiel<T>(taste: string, ids: readonly T[], aktiv: T, senkrecht?: boolean): T | null` — Pos1, Ende, ←/→ im Kreis, mit `senkrecht` auch ↑/↓.
- `useHinscrollen(karten: RefObject<Map<string, HTMLElement>>, hervorgehoben: string | null, praefix: string): void`
- `passt(abfrage: string): boolean` in `info/konstanten.ts`; `meldeBefunde(zeilen: readonly string[]): void` in `doku-bauen.ts`.

- [ ] **Tests:** `logSkala(1, 1000)`: `zuWert(0)` = 1, `zuWert(1)` ≈ 1000, `zuRegler(10)` ≈ 1/3, `zuRegler(0)` = 0, `zuRegler(1e9)` = 1.
  `reiterZiel('ArrowRight', ['a','b','c'], 'c')` = `'a'`, `('End', …, 'a')` = `'c'`, `('ArrowDown', …, 'a')` = `null`, mit `senkrecht` = `'b'`, `('x', …)` = `null`.
- [ ] Die fünf Reglerpaare ersetzen; `Math.abs(rate)` bleibt beim Aufrufer in der Zeitleiste.
- [ ] `istSchmal`, `istQuer`, `istGrob`, `laeuftAlsApp` und der Anfangswert in `useMedienabfrage` über `passt`; `grobJetzt` entfällt zugunsten von `istGrob`.
  `format.ts`: ein Formatierer mit Schalter für die Ära, Zwischenspeicher je Sprache und Schalter.
- [ ] `scenes.ts`: `HIMMEL_OHNE_KUGEL` mit `distanceBasis`, `params`, `variation` für die fünf Szenen mit `path: 'himmel'`; der Satz, dass sie dort nicht wirken,
  steht einmal an der Konstanten.
- [ ] Skripte: `ereignisSprachwahl` → `sprachwahlSeite('Orrery · Eclipses')`, beide Befundausgaben → `meldeBefunde`, Laden und Prüfsumme in
  `milchstrasse-bauen.ts` → `holeQuelle(exr, 'milchstrasse', quelle)`. Die gebauten Seiten unter `dist/` bleiben zeichengleich.
- [ ] `SCENES` in den Referenzwerten gleich, Tests grün. Commit `Oberfläche und Seitenbau: gemeinsame Helfer statt Kopien`

## Paket D — Vereinfachen

### Task 14: Ansicht anwenden (Nr. 24)

**Dateien:** `src/store/persist.ts:234–291`, `src/store/persist.test.ts`.

- [ ] **Tests:** (a) Eine Ansicht `{ scale: { sizeScale: 7 } }` auf einen Zustand mit eigenem Datum, Pause, Kino, Qualität, Oberfläche und Ton: genau diese
  Zweige bleiben, alles andere steht auf dem Standard. (b) Aus laufender Ereignisansicht (`ui.ereignis` gesetzt, Tempo und Abstand der Ereignisansicht)
  geladen: `ui.ereignis` ist `null`, `ui.zentrallinie` `false`, Tempo und Kamera kommen aus der Ansicht oder dem Standard. (c) `patchFuer(s, 'ansicht')`
  nennt für diesen Zustand weder `cinema`, `quality`, `ui`, `ton` noch `time.jd` oder `time.paused`.
- [ ] `ansichtAnwenden`: `neu = fromShareable(ansicht.state)`, `bleibt = fromShareable(toShareable(aktuell))` (ohne Flüchtiges), dann `time.jd`, `time.paused`,
  `cinema`, `quality`, `ui`, `ton` aus `bleibt` übernehmen. Die vier Nachsätze (Kinomodus → frei, `eingebettet`, `ereignis`, `zentrallinie`) bleiben. `holePfad`,
  `setzePfad`, `nurPfade` entfallen. Kommentar: Zwilling von `GESTRICHEN.ansicht`.
- [ ] Referenzwerte gleich. Commit `Ansicht anwenden ohne Pfadrechnung`

### Task 15: Kürzeltabelle und Einstieg (Nr. 25, 27a)

**Dateien:** `src/ui/shortcuts/useShortcuts.ts:64–195`, dessen Test, `src/app/main.tsx:95–125`.

- [ ] **Test:** `handleShortcut` liefert für `'constructor'`, `'toString'`, `'__proto__'` und `'q'` `false` und ändert den Store nicht.
- [ ] `KUERZEL: Readonly<Record<string, (s: ReturnType<typeof useStore.getState>) => boolean | void>>`; Aufruf nur bei `Object.hasOwn(KUERZEL, taste)`,
  Ergebnis `!== false`. Kartensperre und Bodenpfeile stehen davor wie bisher. `b`, `m`, `/`, `Escape` können `false` liefern. `Escape` ist eine eigene Funktion
  `zurueckStufe(s): boolean` mit der heutigen Reihenfolge Werkzeug, Infotext, Kino, Ereignis, Himmel. `r` prüft weiter das Tempo **vor** dem Umkehren.
- [ ] `main.tsx`: ein DEV-Block nach `buildScene` mit `renderer`, `scene`, `store`, `kamera`, `szene`, `letztePose`, `texturStand`, `himmelStand`, `erdkartenStand`.
- [ ] Alle Kürzel in Firefox durchgehen (Liste `steuerkarte/belegung.ts`). Commit `Tastenkürzel als Tabelle`

### Task 16: Demo und Steuerung (Nr. 26)

**Dateien:** `src/ui/demo/ausloeser.ts`, `src/ui/demo/ablauf.ts`, `src/ui/steuerung/tastatur.ts`, `src/ui/steuerung/anwenden.ts`, deren Tests.

- [ ] **Tests zuerst, gegen den alten Code grün:** Nach dem Lösen der Auslöser zählt weder Taste, Rad noch Zeiger, auch wenn das Lösen während einer laufenden
  Demo geschieht (Radhörer gerade nicht passiv). Nach `loesen()` der Tastatur ist `stand().gehalten` leer und ein neuer Druck bleibt ohne Wirkung.
- [ ] `ausloeser.ts`, `tastatur.ts`: ein `AbortController`, jeder Hörer mit `signal`; Reihenfolge, `capture` und `passive` je Hörer bleiben. `radHoerer` wechselt
  weiter mit `removeEventListener`. Store-Abos, `radUhr`, `uhr` und der `matchMedia`-Hörer werden weiter einzeln gelöst; `loesen()` ruft weiter `vergessen()`.
- [ ] `ablauf.ts`: `zustandDavor(s: AppState, v: Vorher): AppState` für `uebergeben`, `demoOhneBild` und `zuSichern`; `demoZuruecksetzen` ruft `beendet()`.
- [ ] `anwenden.ts`: `blickAbsicht(u: SteuerungUmgebung, bild: PadBild | null): Absicht | null` für Boden und Himmel in `bewegen`; `padLesen(u)` liest und führt
  `padVorher` für `padTakt` und `padTaktKarteGesperrt`; `hoverLoesen(u)` für `kreuzTakt` und `kreuzWeg`; in `drehen` ein `getState()`. `sperrTakt` bleibt.
- [ ] Demo in Firefox: Start bei Ruhe (`window.demoRuheSek = 5`), Wecken mit Taste, Rad, Maus; der weckende Druck bewirkt sonst nichts.
- [ ] Commit `Demo und Steuerung: Hörer und Eingaben ohne doppelte Listen`

### Task 17: Kino-Bereich zeichnet sich nicht mehr in jedem Bild neu (Nr. 28)

**Dateien:** `src/ui/panels/CinemaPanel.tsx:35`, `src/ui/KinoTempo.tsx:15`, `src/ui/panels/CinemaPanel.test.tsx`; neu `src/ui/KinoTempo.test.tsx`.

Beide abonnieren den ganzen Zweig `cinema`. Der Kinotakt schreibt darin bei laufendem Film je Bild `elapsedSec`, das keines der beiden anzeigt; eine
Probe zählt je Takt eine Neuzeichnung.

- [ ] **Test je Bauteil** (`<Profiler>` aus React um das Bauteil, Zähler nach dem ersten Zeichnen auf 0):

```tsx
act(() => { useStore.getState().setCinema({ elapsedSec: 1 }); });
expect(gezeichnet).toBe(0); // heute 1
act(() => { useStore.getState().setCinema({ tempo: 2 }); });
expect(gezeichnet).toBeGreaterThan(0);
```

- [ ] Selektoren mit `useShallow` aus `zustand/react/shallow` auf die gelesenen Felder beschränken: `CinemaPanel` `running`, `nummer`, `seed`, `shuffle`,
  `tempo`, `pauseOnInput`; `KinoTempo` `nummer`, `seed`, `shuffle`, `tempo`. Ein Satz im Kommentar nennt `elapsedSec` als Grund.
- [ ] In Firefox bei offenem Kino-Bereich: Szenenwechsel verschiebt die Markierung, Start, Pause durch Eingabe und Tempo erscheinen sofort.
- [ ] Commit `Kino-Bereich: Neuzeichnen nur bei sichtbaren Änderungen`

## Neue Meldung

### Task 18: „Nicht gespeichert“ bei Ansichten (Nr. 31)

**Dateien:** `src/ui/panels/AnsichtenPanel.tsx`, dessen Test, `src/ui/i18n/de.ts`, `src/ui/i18n/en.ts`, Kommentar in `store/persist.ts` (`ansichtenSchreiben`).

Text `views.notSaved`: „Änderung nicht gespeichert: Der Browser-Speicher ist voll oder gesperrt.“ / “Change not saved: browser storage is full or blocked.”
Sie erscheint in der vorhandenen Statuszeile; die Liste zeigt die Änderung weiter bis zum Neuladen.

- [ ] **Tests** mit einer Ablage, deren `setItem` wirft:

```ts
const NICHT_GESPEICHERT = 'Änderung nicht gespeichert: Der Browser-Speicher ist voll oder gesperrt.';
// je ein it(): Speichern, Umbenennen (Enter), Löschen nach 5000 ms, Import einer gültigen Datei
expect(screen.getByRole('status').textContent).toBe(NICHT_GESPEICHERT);
// Import mit einem gültigen und einem verworfenen Eintrag: dieselbe Meldung, nicht „Verworfene Einträge: 1“
// Danach mit wieder schreibbarer Ablage speichern: Die Statuszeile ist leer.
// Löschen bei schreibbarer Ablage: Eine vorhandene Importmeldung bleibt nach Ablauf der Frist stehen (wie heute).
```

- [ ] `aktualisiere(neu: Ansicht[]): boolean` setzt bei misslungenem Schreiben die Meldung und gibt den Erfolg zurück; der Import setzt seine eigene Meldung nur
  bei Erfolg. Das Schreiben beim Aushängen meldet ebenso, weil das Menü die Demo überlebt.
- [ ] Sichtprüfung am Desktop und bei 412×915: Der Text bricht um und verschiebt keine Bedienelemente aus dem Menü.
- [ ] Commit `Ansichten: Meldung, wenn der Browser nicht speichern kann`

## Abschluss

### Task 19: Gesamtprüfung und Protokoll

- [ ] Lint, Typprüfung, Tests, Bau mit Ausgabe. Zeilen je Ordner vorher und nachher, Hauptchunk, Dateiliste von `dist/` gegen `SDD/dist-vorher/`: Jede
  Abweichung ist erklärt.
- [ ] Referenzwerte und die sechs Referenzbilder gegen den Stand vor Task 2. Ein Durchgang in Firefox (stumm): Laden, Suche, Zeitleiste, Kino, Himmel,
  Sonnenfinsternis vom Boden, Demo, Teilen, Ansicht speichern und laden, keine Konsolenfehler.
- [ ] Schlussprüfung des ganzen Branches durch einen frischen Prüfer.
- [ ] `docs/vereinfachung-abnahme.md`: §5 Handprüfung (kurz: Desktop, A55, Controller), §6 Entscheidungen, §7 Unschärfen, §8 Fragen. Eine Auswirkung auf das
  Homepage-Projekt besteht nach heutigem Stand nicht (gleicher Speicher, keine neuen Anfragen, `.htaccess` unverändert); am Ende noch einmal prüfen.
- [ ] Commit; danach Jens' Ja für Merge und Push einholen.

## Zurückgestellt

- **Nr. 29** (Content Security Policy), **Nr. 30** (Größengrenze beim Import).
- Bewusst nicht: Zwischenspeicher im Rechenkern (35 Körper kosten 0,1 ms je Bild), Aufteilen langer Funktionen um der Länge willen, `exactOptionalPropertyTypes` und
  `noPropertyAccessFromIndexSignature`.
