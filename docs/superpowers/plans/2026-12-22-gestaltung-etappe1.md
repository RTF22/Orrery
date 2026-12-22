# Gestaltung, Etappe 1: Schnelle Gewinne — Umsetzungsplan

> **Für agentische Umsetzer:** ERFORDERLICHE SUB-SKILL: superpowers:subagent-driven-development (empfohlen) oder superpowers:executing-plans, Task für Task. Die Schritte verwenden Kästchen (`- [ ]`) zum Abhaken.

**Ziel:** Das Bild verliert seine Treppenstufen, Bahnen und Namen ordnen sich dem betrachteten Körper unter, die Bedienelemente passen zum dunklen Bild, und die App beginnt mit dem heutigen Datum.

**Architektur:** Sechs unabhängige Änderungen, danach die Abnahme. Kantenglättung sitzt im Zwischenpuffer von `render/postfx.ts`; Bahnverlauf und Namenslage bekommen je eine reine, testbare Funktion neben dem Zeichencode; das Startdatum reicht `app/` als Parameter herein, damit `store/` ohne Systemuhr bleibt.

**Tech-Stack:** TypeScript, Three.js 0.186, React 19, Tailwind 4, Vitest.

**Entwurf:** `docs/superpowers/specs/2026-12-22-gestaltung-design.md` (§4, dazu §8)

## Globale Randbedingungen

- Alles auf Deutsch, Umlaute korrekt. Commits allein als Jens Fricke, ohne Zusatzzeilen; Wort- und Trailerprüfung der lokalen Projektanleitung nach jedem Commit.
- Branch `gestaltung`, kein Worktree. Kein Merge, Tag, Push oder Deploy.
- Schichten `ui → store → render → sim`; `sim/` ändert sich nicht. Maßstab in `render/` nur über `dargestellterMassstab`.
- GLSL liegt in Template-Literalen: keine Backticks in Shader-Kommentaren. TS/GLSL-Zwillinge als solche kommentieren.
- Himmelsansicht: Bahnen und Namen sehen aus wie vorher.
- `DEFAULT_STATE.time.jd` bleibt J2000. Kein neuer Browser-Speicher, keine fremden Server.
- Je Task: roter Test, Umsetzung, `npx vitest run <Dateien>`, `npx tsc -b --noEmit`, `npm run lint`, Commit.
- Ein Umsetzer gleichzeitig, Modell sonnet. Je Task höchstens eine Nacharbeit; Restbefunde ins Protokoll.
- Sichtprüfung mit Standardeinstellungen und normaler Textur, Aussagen als Pixelwerte. Aufnahmen nur in `.playwright-mcp/`.

## Prüfschwerpunkte

1. **Fenstergröße, Bildschirmdichte oder Qualitätsstufe wechseln im Betrieb:** Das Bild bleibt scharf und geglättet. Task 1.
2. **Bewegungsrichtung falsch abgeleitet:** Bei Tethys läuft die exzentrische Anomalie rückwärts, obwohl der Mond vorwärts zieht; Triton umläuft Neptun rückläufig. Der helle Teil der Bahn liegt trotzdem immer hinter dem Körper. Task 3.
3. **Der Planet füllt das Bild:** Unter und über der Scheibe ist kein Platz. Der Name verschwindet, statt aus dem Bild zu laufen; unter dem Zeiger bleibt er lesbar. Task 4.
4. **`#view=geo&body=mars` ohne Datum:** Die Blickrichtung muss zum heutigen Datum passen, nicht zu J2000, sonst zeigt die Kamera am Mars vorbei. Task 6.
5. **Bedienung im Hochkontrastmodus oder nur mit Tastatur:** Regler und Kästchen bleiben erkennbar, der Fokus sichtbar. Task 5.

---

### Task 1: Kantenglättung

**Files:**
- Modify: `src/render/postfx.ts`
- Test: `src/render/postfx.test.ts`

**Interfaces:**
- Produces: `msaaProbenFuer(tier: QualityTier): number` — `low` 0, `medium`, `auto` und `high` 4.

- [ ] **Schritt 1: Vorher-Bilder.** Dev-Server prüfen oder starten. Frischer Browserkontext 1920×1080, Info-Karte zu, Uhr angehalten: Startansicht, `#body=saturn&date=2026-12-22`, `#body=earth&date=2026-12-22`, `#body=mars&date=2026-12-22`. Dateien `.playwright-mcp/e1-vorher-<name>.png`; sie bleiben bis Task 7.
- [ ] **Schritt 2: Rote Tests.**

```ts
it('glättet Kanten ab der mittleren Stufe', () => {
  expect(msaaProbenFuer('low')).toBe(0);
  expect(msaaProbenFuer('medium')).toBe(4);
  expect(msaaProbenFuer('auto')).toBe(4);
  expect(msaaProbenFuer('high')).toBe(4);
});
```

  Dazu mit dem in der Datei vorhandenen Aufbau für `createPostFx`: Nach `setBloom(true, 'high')` und zweimal `render()` hat das Ziel, in das der `RenderPass` des letzten Composers zeichnet, `samples === 4`; nach `setBloom(true, 'low')` 0; nach `resize()` unverändert. Der Test prüft auch bei `setBloom(false, 'high')` 4, denn Glättung hängt nicht am Leuchten.

- [ ] **Schritt 3: Umsetzen.** Nur `finalComposer.renderTarget2` erhält `samples`: Der `RenderPass` schreibt in den Lesepuffer (`needsSwap = false`), und zwei Wechsel je Bild (Kombinieren, Ausgabe) führen dorthin zurück. Diese Annahme als Kommentar festhalten; der Test oben sichert sie. Der Bloom-Composer bleibt ohne Glättung. Bei geändertem Wert `samples` setzen und das Ziel per `dispose()` neu anlegen lassen, bei gleichem Wert nichts tun.
- [ ] **Schritt 4: Tests grün.** `npx vitest run src/render/postfx.test.ts`
- [ ] **Schritt 5: Sichtprüfung.** In der Startansicht einen Ausschnitt einer flachen Bahnlinie messen: Vorher springen die Werte zwischen Linie und Grund, nachher gibt es an jeder Stufe Zwischenwerte. Sterne: Summe der Helligkeit in einem bahnfreien Ausschnitt höchstens 5 % Abweichung zum Vorher-Bild, sonst Punktgröße in `starfield.ts` nachführen. Fenstergröße und Stufe umschalten, keine WebGL-Meldung in der Konsole.
- [ ] **Schritt 6: Commit** „Bild: Kantenglättung im Zwischenpuffer"

### Task 2: Weiche Kante des Ringschattens

**Files:**
- Modify: `src/render/rings.ts` (`RING_FRAGMENT_SHADER`, neue Funktion)
- Test: `src/render/rings.test.ts`

**Interfaces:**
- Produces: `schattenWinkel(sonnenWinkel: number, pixelEinheiten: number, abstandEinheiten: number): number`

- [ ] **Schritt 1: Rote Tests.** Der Halbschatten wird mindestens so breit wie ein Bildpunkt, nie schmaler als echt:

```ts
it('verbreitert den Halbschatten höchstens auf einen Bildpunkt', () => {
  expect(schattenWinkel(0.0005, 0, 100)).toBe(0.0005);        // nah: echter Winkel
  expect(schattenWinkel(0.0005, 1, 100)).toBeCloseTo(0.0075, 9); // fern: 0,75 · 1 / 100
  expect(schattenWinkel(0.0005, 1, 0)).toBe(0.0005);          // Ring vor dem Planeten: unverändert
  expect(schattenWinkel(0.0005, 1, -5)).toBe(0.0005);
});
```

- [ ] **Schritt 2: Umsetzen.** `abstand <= 0 ? sonnenWinkel : max(sonnenWinkel, 0.75 * pixel / abstand)`. Im Shader als Zwilling: `pixel` ist das Größere aus `length(dFdx(vWeltPos))` und `length(dFdy(vWeltPos))`, `abstand` ist `dot(uPlanetOkkluder.xyz - vWeltPos, uSonnenRichtung)`; das Ergebnis geht statt `uSonnenWinkel` an `kugelSchatten`. `shadows.ts` bleibt unverändert.
- [ ] **Schritt 3: Tests grün.** `npx vitest run src/render/rings.test.ts src/render/shadows.test.ts src/render/shadows.glsl-zwilling.test.ts`
- [ ] **Schritt 4: Sichtprüfung.** Saturn wie in Task 1: Quer zur Schattenkante liegen ein bis drei Zwischenwerte. Mittelwerte mitten im Schatten und mitten im Licht weichen höchstens um 1 von 255 vom Vorher-Bild ab. Kinoszene „Durchflug durch Saturns Ringe" zeigt keinen breiten Verlauf.
- [ ] **Schritt 5: Commit** „Bild: Ringschatten ohne Pixelkante"

### Task 3: Bahnen als Verlauf, fremde Bahnen treten zurück

**Files:**
- Create: `src/render/bahnverlauf.ts` (reine Rechnung), `src/render/bahnverlauf.test.ts`
- Modify: `src/render/orbits.ts`, `src/render/scene.ts` (Aufruf von `bahnen.update`)
- Test: `src/render/orbits.test.ts`

**Interfaces:**
- Produces in `bahnverlauf.ts`:
  - `bahnPhase(relativKm: Float64Array, punkte: number, p: Vec3): number` — Stelle 0 bis 1 auf dem Linienzug, die `p` am nächsten liegt, zwischen den Stützpunkten interpoliert
  - `umlaufsinn(relativKm: Float64Array, punkte: number, phase: number, v: Vec3): 1 | -1` — Vorzeichen des Skalarprodukts aus Linienrichtung an der Phase und Geschwindigkeit
  - `verlaufDeckkraft(rueckstand: number): number` — Rückstand 0 (am Körper) bis 1 (ein Umlauf dahinter)
  - `fremdFaktor(gehoertZumZiel: boolean, zielRadiusPx: number): number`
  - `gleichesSystem(a: string, b: string): boolean` — gleicher Planet nach Aufstieg über `isSatellite`/`parent`
  - Konstanten `DECKKRAFT_KOPF = 0.7`, `DECKKRAFT_SCHWANZ = 0.18`, `FREMD_AB_PX = 24`, `FREMD_VOLL_PX = 120`, `FREMD_REST = 0.15`
- `OrbitLines.update` erhält als letzten Parameter `ziel: { id: string; radiusPx: number } | null = null`.

- [ ] **Schritt 1: Rote Tests der Rechnung.**

```ts
it('ist am Körper am hellsten und fällt stetig ab', () => {
  expect(verlaufDeckkraft(0)).toBeCloseTo(0.7);
  expect(verlaufDeckkraft(1)).toBeCloseTo(0.18);
  expect(verlaufDeckkraft(0.25)).toBeGreaterThan(verlaufDeckkraft(0.5));
});
it('nimmt fremde Bahnen erst bei sichtbarer Scheibe zurück', () => {
  expect(fremdFaktor(false, 24)).toBe(1);
  expect(fremdFaktor(false, 120)).toBeCloseTo(0.15);
  expect(fremdFaktor(true, 500)).toBe(1);
});
it('ordnet Monde ihrem Planeten zu', () => {
  expect(gleichesSystem('io', 'jupiter')).toBe(true);
  expect(gleichesSystem('io', 'europa')).toBe(true);
  expect(gleichesSystem('earth', 'mars')).toBe(false);
  expect(gleichesSystem('sun', 'mars')).toBe(false);
});
```

  Dazu über **alle** Körper mit Bahn, für J2000 und JD 2461396: Rückt der Körper um 1/200 seiner Umlaufzeit vor (Position aus `positionAt` minus Mutterkörper), hat sich `bahnPhase` um `umlaufsinn` mal 0,002 bis 0,02 verschoben, die alte Stelle liegt also hinter ihm. Beide Phasen auf der Ellipse des ersten Zeitpunkts messen; so stört die Drehung der Bahn bei Tethys nicht.

- [ ] **Schritt 2: Umsetzen.** Jede Linie trägt ein festes Attribut `aPhase` (`i / ORBIT_SEGMENTS`) und je Bild drei Uniforms: Phase, Umlaufsinn, Stärke. `LineBasicMaterial` bleibt und wird per `onBeforeCompile` ergänzt, damit Bloom-Durchgang und Tests es weiter als durchsichtige Linie erkennen. Rückstand im Fragment-Shader: `fract(sinn * (phase - vPhase))`, Zwilling zu `verlaufDeckkraft`. Die Bahn unter dem Zeiger zeichnet gleichmäßig mit 0,9, die Himmelsansicht (`nurId`) gleichmäßig mit 0,45; beides über einen Schalter-Uniform, ohne Neuübersetzung. Geschwindigkeit aus `velocityAt`.
- [ ] **Schritt 3: Test in `orbits.test.ts`:** Mit `ziel = { id: 'jupiter', radiusPx: 200 }` hat die Marsbahn die Stärke 0,15, Io und Jupiter 1; ohne `ziel` haben alle 1; der hervorgehobene Mars hat trotz Ziel volle Kraft.
- [ ] **Schritt 4: Szene anbinden.** `scene.ts` reicht `state.camera.targetId` und dessen scheinbaren Radius (`apparentRadiusPixels`) herein, in der Himmelsansicht und im Flug (`camera.mode === 'fly'`) `null`. Der Radius stammt aus dem laufenden Bild: `bahnen.update` rückt dafür hinter `koerper.update`.
- [ ] **Schritt 5: Tests grün.** `npx vitest run src/render`
- [ ] **Schritt 6: Sichtprüfung.** Startansicht: Alle Planetenbahnen sind rundum erkennbar, die schwächste Stelle liegt mindestens 12 von 255 über dem Grund; sonst `DECKKRAFT_SCHWANZ` anheben und den Wert im Test nachziehen. Mars: Fremde Bahnen sind deutlich schwächer als vorher. Beim Heranfahren kein Sprung. Himmelsansicht mit Mondbahn: Pixelvergleich zum Vorher-Zustand ohne Abweichung außer der Glättung.
- [ ] **Schritt 7: Texte prüfen.** `grep -rniE 'bahnlinie|orbit line' src/data/texte README*.md`; beschreibt eine Stelle die gleichmäßige Linie, in DE und EN anpassen, sonst nichts ändern.
- [ ] **Schritt 8: Commit** „Bild: Bahnen als Verlauf, fremde Bahnen treten in der Nähe zurück"

### Task 4: Namen unter der Scheibe

**Files:**
- Modify: `src/render/labels.ts`, `src/index.css` (`.koerper-label`)
- Test: `src/render/labels.test.ts`

**Interfaces:**
- Produces: `nameLage(p: { x: number; y: number }, radiusPx: number, hoehe: number, immer: boolean): { x: number; y: number; art: 'neben' | 'unter' | 'ueber' } | null`; Konstanten `NAME_UNTER_AB_PX = 14`, `NAME_ABSTAND_PX = 6`, `NAME_HOEHE_PX = 20`.

- [ ] **Schritt 1: Rote Tests** (Bildhöhe 1000):

```ts
it('setzt den Namen erst ab einer sichtbaren Scheibe unter den Rand', () => {
  expect(nameLage({ x: 500, y: 500 }, 13, 1000, false)).toEqual({ x: 500, y: 500, art: 'neben' });
  expect(nameLage({ x: 500, y: 500 }, 100, 1000, false)).toEqual({ x: 500, y: 606, art: 'unter' });
});
it('weicht nach oben aus und entfällt, wenn der Körper das Bild füllt', () => {
  expect(nameLage({ x: 500, y: 900 }, 100, 1000, false)).toEqual({ x: 500, y: 774, art: 'ueber' });
  expect(nameLage({ x: 500, y: 500 }, 600, 1000, false)).toBeNull();
  expect(nameLage({ x: 500, y: 500 }, 600, 1000, true)).toEqual({ x: 500, y: 974, art: 'unter' });
});
```

  `y` ist die Oberkante des Namens: unter der Scheibe `p.y + r + 6`, darüber `p.y − r − 6 − 20`, erzwungen `hoehe − 6 − 20`. Dazu im Overlay-Test: Bei wachsendem Radius ohne Textänderung wandert das Rechteck aus `namensRechtecke()` mit; beim Wechsel der Art wird neu gemessen; mit Lichtpunkt (`lichtpunktPx`) bleibt die Art `neben`.

- [ ] **Schritt 2: Umsetzen.** Alle Stellen, die bisher `p` als Anker des Textes nehmen (Verschiebung, abgelegter Versatz, Überlappung), nehmen den Anker aus `nameLage`; Glyphen und Trefferscheiben bleiben bei `p`. Die Art geht in `messSchluessel` ein. CSS-Klasse `.koerper-label.zentriert` für „unter“ und „ueber“: kein Rand, waagerecht mittig.
- [ ] **Schritt 3: Tests grün.** `npx vitest run src/render/labels.test.ts src/render/treffer.test.ts`
- [ ] **Schritt 4: Sichtprüfung.** Erde, Saturn, Sonne in der Startansicht: Name vollständig außerhalb der Scheibe. Klick auf den Namen wählt den Körper. Langsam heranzoomen: ein einziger Wechsel der Lage, kein Flackern.
- [ ] **Schritt 5: Commit** „Bild: Namen stehen unter der Planetenscheibe"

### Task 5: Bedienelemente

**Files:**
- Create: `src/ui/Regler.tsx`, `src/ui/Regler.test.tsx`
- Modify: `src/index.css`; alle Dateien aus `grep -rln 'type="range"' src/ui --include=*.tsx` außer Tests

**Interfaces:**
- Produces: `Regler(props: { id: string; min: number; max: number; step: number; value: number; onChange: (wert: number) => void; disabled?: boolean })`; weitere Attribute (etwa `aria-*`, `title`) reicht er durch. Er setzt die CSS-Variable `--anteil` als Prozentwert und rendert ein natives `<input type="range">`.

- [ ] **Schritt 1: Rote Tests.** `value=5, min=0, max=20` ergibt `--anteil: 25%`; ein Wert außerhalb wird auf 0 bis 100 % begrenzt; `min === max` ergibt `0%`; Ändern ruft `onChange` mit einer Zahl auf.
- [ ] **Schritt 2: Umsetzen.** `Regler` ersetzt jedes `<input type="range">` in `src/ui`; Beschriftung und Wertanzeige bleiben, wo sie sind. In `index.css`, mit den Variablen `--akzent` (vorerst das heutige Himmelblau `#38bdf8`; die endgültige Farbe folgt in Etappe 3) und `--spur`:
  - Bildlaufleisten: `scrollbar-width: thin`, `scrollbar-color` dunkel und durchsichtiger Grund, dazu `::-webkit-scrollbar` 8 px
  - Regler: Spur 4 px, gefüllter Teil im Akzent (WebKit über `--anteil`, Firefox über `::-moz-range-progress`), Knopf 14 px, bei grobem Zeiger 24 px
  - Kästchen: dunkel mit feinem Rand, gewählt im Akzent mit dunklem Haken; bei grobem Zeiger weiter 24 px
  - `:focus-visible` in der Bedienebene und in den Karten: 2 px Umriss im Akzent
  - `@media (forced-colors: active)`: `appearance: auto` für Regler und Kästchen
- [ ] **Schritt 3: Tests grün.** `npx vitest run src/ui`; `grep -rn 'type="range"' src/ui --include=*.tsx` nennt außer Tests nur `Regler.tsx`.
- [ ] **Schritt 4: Sichtprüfung** in Chromium und Firefox (Playwright), Desktop und 412×892 mit Touch: keine Fläche der Bildlaufleiste heller als 120 von 255; Regler und Kästchen erkennbar, Tab zeigt den Fokus; Hochkontrast per `emulateMedia({ forcedColors: 'active' })` prüfen. Fehlt Firefox in Playwright, im Protokoll als Handprüfung vermerken.
- [ ] **Schritt 5: Commit** „Oberfläche: eigene Regler, Kästchen und Bildlaufleisten"

### Task 6: Start mit dem heutigen Datum

**Files:**
- Modify: `src/store/deeplink.ts`, `src/store/persist.ts`, `src/app/persistenz.ts`, `src/app/main.tsx`, `src/ui/Kopfzeile.tsx`
- Test: `src/store/deeplink.test.ts`, `src/store/persist.test.ts`, `src/app/persistenz.test.ts`, `src/ui/Kopfzeile.test.tsx`

**Interfaces:**
- `fragmentAuswerten(hash: string, jetztJd?: number): FragmentErgebnis | null` — ohne `jetztJd` wie bisher
- `zurueckgesetzt(aktuell: AppState, jetztJd: number): AppState`
- `StartUmgebung.jetztJd: number` (Pflichtfeld)
- Aufrufer bilden den Wert mit `dateToJd(new Date())`; `main.tsx` genau einmal für beide Auswertungen.

- [ ] **Schritt 1: Rote Tests** mit `HEUTE = 2461396.5`:

| Fall | Erwartung `time.jd` |
|---|---|
| kein Fragment, keine Sitzung | `HEUTE`, läuft (`paused: false`) |
| `#body=saturn`, `#lang=en`, `#ui=off` | `HEUTE`, läuft |
| `#date=2024-03-01` | dieses Datum, angehalten |
| `#p=` ohne `time.jd`, auch zusammen mit `body` | J2000 |
| `#p=` beschädigt, ohne Sitzung | `HEUTE` |
| Sitzung mit gespeicherter Zeit | gespeicherte Zeit |
| Sitzung ohne `time.jd` | J2000 |
| `#view=geo&body=mars` | `HEUTE`, und `camera.geo` entspricht `richtungZuWinkeln(geozentrischeRichtung('mars', bodyIndex, HEUTE))` |
| `#xyz=1` (kein gültiger Schlüssel) | `patch` bleibt `null`, Start mit `HEUTE` |
| `zurueckgesetzt(s, HEUTE)` | `HEUTE` |

- [ ] **Schritt 2: Umsetzen.** In `fragmentLesen` gilt `jetztJd` nur ohne gültiges `p`; es gelangt **vor** der Berechnung der Blickrichtung in den Patch und macht für sich allein kein Fragment gültig. In `startZustand` gilt es, wenn weder Fragment noch Sitzung einen Patch liefern. Bestehende Tests, die J2000 als Startwert erwarten, übergeben `jetztJd: J2000`.
- [ ] **Schritt 3: Tests grün.** `npx vitest run src/store src/app src/ui`
- [ ] **Schritt 4: Sichtprüfung.** Frischer Kontext: Zeitpanel zeigt heute. „Zurücksetzen“ nach einem Zeitsprung ebenso. Kinoszenen „Mondfinsternis“ und „Marsschleife“ starten vom heutigen Datum aus ohne Fehler.
- [ ] **Schritt 5: Commit** „Start: aktuelle Zeit statt 1. Januar 2000"

### Task 7: Abnahme

**Files:**
- Create: `docs/gestaltung-etappe1-abnahme.md` (Aufbau wie `docs/finsternisse-etappe3-abnahme.md`: §5 Handprüfung, §6 Rulings, §7 Unschärfen, §8 Fragen)

- [ ] **Schritt 1:** `npm run lint`, `npx tsc -b --noEmit`, `npm test`, `npm run build`; Ausgaben und Größe des Hauptchunks ins Protokoll (Vergleich: 1 631,29 kB).
- [ ] **Schritt 2: Bildrate** bei 2560×1440, Stufe „hoch“, eigener rAF-Zähler über 10 s: Startansicht, Erde nah, Saturn nah. Erwartung: Bildwiederholrate des Prüfgeräts.
- [ ] **Schritt 3: Vorher/Nachher** der vier Ansichten aus Task 1 als Bildpaare in `.playwright-mcp/e1-vergleich.png`. Dazu je ein Bild der 20 Kinoszenen und der Ereignisansicht 02.08.2027: nichts fehlt, nichts überstrahlt.
- [ ] **Schritt 4: Handy** (412×892, Touch): Start, Körperwahl, Bogen, Name nicht unter den Reitern.
- [ ] **Schritt 5: Datenschutzprüfung:** Schlüssel in `localStorage` und Netzanfragen vor und nach der Etappe gleich.
- [ ] **Schritt 6: Handprüfliste** für Jens (Desktop in Firefox, A55): je Punkt aus Entwurf §4 eine Zeile mit Klickweg und Erwartung.
- [ ] **Schritt 7: Commit** „Abnahme: Gestaltung Etappe 1"
