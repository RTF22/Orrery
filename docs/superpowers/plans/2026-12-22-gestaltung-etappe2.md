# Gestaltung, Etappe 2: Planeten — Umsetzungsplan

> **Für agentische Umsetzer:** ERFORDERLICHE SUB-SKILL: superpowers:subagent-driven-development (empfohlen) oder superpowers:executing-plans, Task für Task. Die Schritte verwenden Kästchen (`- [ ]`) zum Abhaken.

**Ziel:** Die Planeten wirken plastisch: dunkle Nachtseite, Atmosphärenschimmer, und eine Erde mit Wolken, Stadtlichtern und Sonnenglanz auf dem Meer. Namen verdeckter Körper verschwinden.

**Architektur:** Der Schimmer ist eine eigene, durchsichtige Hülle je Körper (`render/atmosphaeren.ts`). Wolken, Stadtlichter und Wassermaske liegen als drei Kanäle in **einer** linearen KTX2-Textur und werden in den vorhandenen Erd-Shader eingenäht; Schatten und Finsternisgebiet wirken dadurch ohne Zusatz. Die Nachtseite wird zuletzt eingestellt, weil Wolken und Lichter ihre Helligkeit mitbestimmen.

**Tech-Stack:** TypeScript, Three.js 0.186, React 19, Vitest; KTX-Software 4.4.2 und Python 3.12 zum Bauen der Karten.

**Entwurf:** `docs/superpowers/specs/2026-12-22-gestaltung-design.md` (§5, dazu §8)

## Globale Randbedingungen

- Alles auf Deutsch, Umlaute korrekt. Commits allein als Jens Fricke, ohne Zusatzzeilen; Wort- und Trailerprüfung nach jedem Commit.
- Branch `gestaltung`, kein Worktree. Kein Merge, Tag, Push oder Deploy.
- Schichten `ui → store → render → sim`; `sim/` ändert sich nur in den Typen der Körperdaten (`Appearance`). Maßstab in `render/` nur über `dargestellterMassstab`.
- GLSL in Template-Literalen ohne Backticks; TS/GLSL-Zwillinge kommentieren. Der Schattencode in `shadows.ts` bleibt unverändert.
- Bis zum ersten sichtbaren Bild lädt nichts zusätzlich. Kein neuer Browser-Speicher (ein neues Feld in der vorhandenen Sitzung ist keiner), keine fremden Server.
- Alte Sitzungen und Links bleiben lesbar; ein gespeicherter abweichender Wert von `nightFill` gilt weiter.
- Je Task: roter Test, Umsetzung, betroffene Tests, `pruefe.sh`, Commit. Ein Umsetzer gleichzeitig; eine Nacharbeit je Task.
- Sichtprüfung mit Standardeinstellungen, Aussagen als Pixelwerte, Aufnahmen `e2-*.png` nur in `.playwright-mcp/`.

## Prüfschwerpunkte

1. **Kamera innerhalb der Hülle oder dicht über der Oberfläche** (Flug, „Sonnenaufgang über dem Erdrand“): kein bildfüllender Schleier, kein Flackern. Task 2.
2. **Sonnen- und Mondfinsternis:** Kernschatten, Finsternisgebiet und Zentrallinie bleiben mit Wolken erkennbar; im Kernschatten auf der Tagseite leuchten keine Städte. Task 4.
3. **Zusatzkarte fehlt oder kommt spät** (langsames Netz, 404): Die Erde sieht aus wie bisher und blendet weich über; keine Meldung, kein schwarzes Bild. Task 4.
4. **Himmelsansicht:** Die Erde ist nicht zu sehen, also auch ihre Hülle nicht; Planeten unter der Lupe und die Mondhelligkeit bleiben wie bisher. Tasks 2 und 5.
5. **Mond verschwindet hinter seinem Planeten:** Name und Markierung verschwinden mit ihm und kehren ohne Flackern zurück; der Name unter dem Zeiger bleibt. Task 1.

---

### Task 1: Namen verdeckter Körper ausblenden

**Files:** Modify `src/render/labels.ts`; Test `src/render/labels.test.ts`

**Interfaces:** Produces `istVerdeckt(p: Vec3, id: string, scheiben: readonly { id: string; mitte: Vec3; radius: number }[]): boolean` — kamerarelative Render-Einheiten; wahr, wenn die Strecke Kamera → `p` eine andere Kugel schneidet, bevor sie `p` erreicht.

- [ ] **Schritt 1: Rote Tests.** Kugel (0,0,−10) Radius 2: Punkt (0,0,−30) verdeckt; (0,0,−5) nicht; (5,0,−30) nicht; der eigene Körper verdeckt sich nie; Kamera innerhalb einer Kugel: diese zählt nicht. Overlay: Mond hinter dem Planeten ohne Name, Glyphe und Trefferscheibe; mit `hervorgehoben` bleibt der Name; `himmel` unverändert.
- [ ] **Schritt 2: Umsetzen.** Verdecken können nur Körper mit mindestens `NAME_UNTER_AB_PX` Scheibenradius. Keine neuen Objekte je Paar.
- [ ] **Schritt 3: Tests grün**, `npx vitest run src/render`.
- [ ] **Schritt 4: Sichtprüfung.** Kinoszene „Tiefflug über Phobos“ (Mars): kein fremder Name auf der Scheibe. Jupiter mit laufender Zeit: Namen der Monde schalten beim Durchgang genau einmal.
- [ ] **Schritt 5: Commit** „Bild: Namen verdeckter Körper entfallen"

### Task 2: Atmosphärenschimmer

**Files:** Create `src/render/atmosphaeren.ts` und Test; Modify `src/sim/types.ts` (`Appearance`), `src/data/bodies/{earth,venus,mars,titan}` (Fundort suchen), `src/render/scene.ts`; Test `src/data/index.test.ts`

**Interfaces:**
- `Appearance.atmosphaere?: { farbe: string; hoehe: number; staerke: number }` — `hoehe` als Anteil des Körperradius, überhöht.
- `createAtmosphaeren(scene: THREE.Scene): { update(...): void; huellen: Map<string, THREE.Mesh> }`; `update` erhält die Körper-Netze, die Sonnenrichtungen und die Belichtung wie `koerper.update`.
- Reine Funktion `schimmer(rand: number, sonne: number): number` als TS/GLSL-Zwilling: `rand` 0 (Außenkante) bis 1 (Planetenrand), `sonne` Kosinus zwischen Flächennormale und Sonne.

| Körper | farbe | hoehe | staerke |
|---|---|---|---|
| Erde | `#6fb1ff` | 0,035 | 1,0 |
| Venus | `#f3dcae` | 0,03 | 0,9 |
| Mars | `#e0a37c` | 0,02 | 0,45 |
| Titan | `#e2a34e` | 0,07 | 0,9 |

Startwerte; an Pixeln nachstellen und die Tabelle im Bericht nachführen.

- [ ] **Schritt 1: Rote Tests.** `schimmer(0, 1) = 0`; steigt mit `rand`; `schimmer(1, -0.4) = 0`; am Terminator (`sonne = 0`) zwischen 0 und dem Tagwert. Genau vier Körper haben Hüllen; Hülle unsichtbar, wenn der Körper ausgeblendet, in der Himmelsansicht verborgen oder kleiner als 6 px Radius ist; Hüllen sind `transparent` (der Leuchten-Durchgang blendet sie dann aus) und fehlen in den Trefferscheiben.
- [ ] **Schritt 2: Umsetzen.** Kugel mit `BackSide`, additiv, ohne Tiefenschreiben, mit Tiefentest und logarithmischer Tiefe wie die übrigen eigenen Shader. Helligkeit folgt der Belichtung des Körpers (`bodyLighting`), damit der Distanzausgleich gleich wirkt. Dazu ein schwacher Saum **auf** der Scheibe nahe dem Rand (zweite Seite derselben Hülle), damit kein harter Rand zwischen Scheibe und Schimmer steht. Kamera innerhalb der Hülle: weich ausblenden.
- [ ] **Schritt 3: Sichtprüfung.** Erde bei 200 px Radius: Schimmer außerhalb der Tagseite 25 bis 90 von 255, auf der Nachtseite höchstens 3 über dem Grund; Mitte der Scheibe unverändert (±1). Venus, Mars, Titan entsprechend, Mars deutlich schwächer. Kinoszenen „Sonnenaufgang über dem Erdrand“ und „Titan im Dunst vor Saturn“. Leuchten an und aus: kein Lichtkranz um Planeten.
- [ ] **Schritt 4: Commit** „Bild: Atmosphärenschimmer für Erde, Venus, Mars und Titan"

### Task 3: Zusatzkarte der Erde bauen

**Files:** Create `scripts/erdkarten-bauen.ts`, `scripts/erdkarten.py`, `scripts/erdkarten-quellen.json`, `scripts/erdkarten-bauen.test.ts`, `src/data/erdkarten.ts` (erzeugt), `public/textures/earth/zusatz-{1024,2048,4096}.ktx2`; Modify `package.json` (`npm run erdkarten`), `ASSETS.md`, `ASSETS.de.md`

**Interfaces:** Produces `ERDKARTEN: readonly { breite: number; pfad: string }[]` und `ERD_MITTEL: { mitWolken: number; wolkenAnteil: number }`.

- [ ] **Schritt 1: Quellen** (Solar System Scope, CC BY 4.0), Prüfsummen in der JSON-Datei:

| Karte | URL | SHA-256 |
|---|---|---|
| Wolken | `https://www.solarsystemscope.com/textures/download/8k_earth_clouds.jpg` | `c792eca228989d36ebb45d3ea6ff1198be5e21a25d70d2fbcb2124ffd14ba7f5` |
| Nacht | `https://www.solarsystemscope.com/textures/download/8k_earth_nightmap.jpg` | `9894e83a585a22c1c425e7ca4f987a9ba625bf08ecee45d3c9dcacae3c2ad5f7` |
| Wasser | `https://www.solarsystemscope.com/textures/download/8k_earth_specular_map.tif` | `194e67ef7f14dd50b402a1a6f8c7ed55810e16515b95f7736091951efe8dc3fb` |

- [ ] **Schritt 2: Rote Tests** nach dem Muster von `texturen-bauen.test.ts`: Pfade, aufsteigende Stufen, Inhalt der erzeugten Datei; `scripts/assets.test.ts` verlangt die neuen Dateien in beiden Fassungen.
- [ ] **Schritt 3: Umsetzen.** Kanäle: Rot = Wolkendeckung; Grün = Stadtlicht (Rot- minus Blaukanal der Nachtkarte, linear, damit der blaue Grund verschwindet; auf den hellsten Wert gestreckt); Blau = Wasser. Linear kodiert (`R8G8B8_UNORM`), alle Stufen UASTC, gespiegelt wie die Albedokarten, mit Mipmaps. Gemeinsame Teile aus `texturen-bauen.ts` verwenden, nicht kopieren.
- [ ] **Schritt 4: Mittel.** `mitWolken` ist das nach Fläche gewichtete lineare Mittel aus `mix(Tageskarte, 0,8, Deckung)`, `wolkenAnteil` das der Deckung. Wahl der Wolkenreflexion 0,8 im Skript begründen.
- [ ] **Schritt 5: Prüfen.** Zusammen höchstens 14 MB; Rückwandlung gegen Quelle: mittlere Abweichung je Kanal höchstens 4 von 255. ASSETS in beiden Sprachen mit Verarbeitung, Maßen und Prüfsummen.
- [ ] **Schritt 6: Commit** „Erde: Karte für Wolken, Stadtlichter und Wasser"

### Task 4: Wolken, Stadtlichter und Meeresglanz

**Files:** Create `src/render/erdoberflaeche.ts` (GLSL, Uniforms, reine Rechnung) und Test; Modify `src/render/bodies.ts` (Einbau), `src/render/scene.ts` (Laden), `src/store/{types,index,pruefer}.ts`, `src/ui/panels/DisplayPanel.tsx`, `src/ui/i18n/{de,en}.ts`

**Interfaces:**
- `display.wolken: boolean`, Standard `true`; Beschriftung „Wolken“ / “Clouds”, nach „Milchstraße“.
- `stadtlichtAnteil(sonne: number): number` — 0 ab Kosinus 0,02, 1 unter −0,15, weich dazwischen.
- `erdFaktor(anteil: number): number` — Albedofaktor zwischen Karte ohne Wolken (`anteil` 0) und `ERD_MITTEL.mitWolken` (1), damit das Mittel der Erde in beiden Fällen der Katalog-Albedo 0,434 entspricht.

- [ ] **Schritt 1: Rote Tests** für beide Funktionen, die Voreinstellung, alte Sitzungen ohne `wolken` (gelten als an), Schalter aus → Uniform 0, und Laden: keine Anfrage der Zusatzkarte, solange die Erde unter 40 px Durchmesser zeigt oder Startladungen offen sind; danach kleinste nötige Stufe; ein Fehlschlag lässt alles beim Alten.
- [ ] **Schritt 2: Umsetzen** im Erdprogramm (`schatten-erde`):
  - Wolken mischen Oberflächenfarbe und Nachtanteil zu Weiß; `erdFaktor` folgt derselben Blende.
  - Stadtlichter kommen als eigenes Licht hinzu (`#ffc67a`), nur nach `stadtlichtAnteil`, durch Wolken gedämpft (Faktor `1 − 0,85 · Deckung`), unabhängig von Schatten und Belichtung.
  - Glanz über die Rauheit: Wasser ohne Wolken 0,35, sonst 1. Schatten und Finsternis müssen ihn mitdunkeln; das am Code prüfen und testen.
  - Überblenden in rund 1 s nach dem Laden und beim Schalten; bei `prefers-reduced-motion` sofort.
  - Zusatzkarte über den vorhandenen Lader; Freigabe beim Abbau.
- [ ] **Schritt 3: Tests grün**, `npx vitest run src/render src/store src/ui`.
- [ ] **Schritt 4: Sichtprüfung.** Tagseite mit und ohne Wolken: mittlere Helligkeit der vollen Scheibe höchstens 8 % verschieden. Ballungsräume nachts 60 bis 140 von 255, Ozean ohne Aufhellung durch Lichter. Glanzfleck sichtbar, höchstens 235 von 255. Finsternis 02.08.2027: Kernschatten mit Standardeinstellungen erkennbar (Mitte höchstens halb so hell wie die Umgebung), Linie und Gebiet lesbar. Netzprotokoll: Startansicht lädt die Karte nicht. Bildrate Erde nah bei 2560×1440.
- [ ] **Schritt 5: Commit** „Erde: Wolken, Stadtlichter und Glanz auf dem Meer"

### Task 5: Dunkle Nachtseite

**Files:** Modify `src/store/index.ts` (Voreinstellung samt Kommentar), bei Bedarf `src/data/scenes.ts`, `src/app/cinema.ts` oder `src/render/scene.ts`; Tests dazu

- [ ] **Schritt 1: Messreihe** mit `nightFill` 0,05 / 0,08 / 0,10 / 0,12 / 0,15 / 0,25: Ozean der Erd-Nachtseite (ohne Wolken und Lichter), Umriss gegen Himmel für Erde, Mars, Kallisto, Umbriel, Phobos, Iapetus (dunkle Seite), Saturnringe; dazu alle 20 Kinoszenen und die Ereignisansicht bei 0,25 und beim Kandidaten.
- [ ] **Schritt 2: Wahl.** Ziel: Ozean 10 bis 16 von 255, jeder Umriss mindestens 4 über dem Grund. Geht beides nicht, hat der Umriss Vorrang; dann bleibt der gemeinsame Wert höher, und nur die Erde wird in ihrem Shader dunkler.
- [ ] **Schritt 3: Szenen,** die von der Nachtseite leben (mindestens „Von Neptun zur fernen Sonne“ prüfen), dürfen `nachtseite?: number` tragen. Der Wert wirkt nur, solange die Szene läuft, und verändert den Regler nicht. Nur einführen, wenn eine Szene ihn braucht.
- [ ] **Schritt 4: Tests:** neue Voreinstellung; Sitzung mit 0,4 behält 0,4; „Zurücksetzen“ liefert den neuen Wert; gegebenenfalls Szenenwert.
- [ ] **Schritt 5: Zahlenblatt** `zahlen.md` im Arbeitsordner: alle Werte, die die Texte brauchen (Fundliste `…-etappe2-fundliste.md`), einmal gemessen oder gerechnet.
- [ ] **Schritt 6: Commit** „Bild: dunklere Nachtseite"

### Task 6: Texte

**Files:** Texte und Beleglisten laut `docs/superpowers/plans/2026-12-22-gestaltung-etappe2-fundliste.md`

- [ ] **Schritt 1:** Jede Fundstelle in DE und EN berichtigen, Zahlen aus dem Zahlenblatt. Nur Aussagen über das Programm ändern; Überhöhung (Höhe des Schimmers, Musterwolken, Helligkeit der Lichter) offen benennen. `thema-modell` erhält einen knappen Absatz dazu.
- [ ] **Schritt 2:** Beleglisten nachziehen (sechs Zellen, Prüfspalte leer). Tests, Commit „Texte: Atmosphäre, Erdbild und Nachtseite".
- [ ] **Schritt 3:** Eine Fachprüfung, eine Nacharbeit, Schluss.

### Task 7: Abnahme

**Files:** Create `docs/gestaltung-etappe2-abnahme.md` (Aufbau wie `docs/gestaltung-etappe1-abnahme.md`)

- [ ] **Schritt 1:** `pruefe.sh`, `npm run build`, Größe von Hauptchunk und `dist/`.
- [ ] **Schritt 2:** Bildrate und GPU-Zeit bei 2560×1440 für Start, Erde nah, Saturn nah; Vergleich zu Etappe 1.
- [ ] **Schritt 3:** Vergleichsblatt `.playwright-mcp/e2-vergleich.png` (Erde Tag, Erde Nacht, Venus, Mars, Titan, Saturn; vorher/nachher), alle 20 Kinoszenen, Ereignisansicht, Handyansicht.
- [ ] **Schritt 4:** Datenschutz: Speicher und Netzanfragen gegen Etappe 1; Kurzbeschreibung und Bild auf jensfricke.com betroffen?
- [ ] **Schritt 5:** Handprüfliste, Entscheidungen, Unschärfen, Fragen. Commit „Abnahme: Gestaltung Etappe 2".
