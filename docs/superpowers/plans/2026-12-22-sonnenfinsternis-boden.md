# Sonnenfinsternis vom Boden — Plan

**Entwurf:** `docs/superpowers/specs/2026-12-22-sonnenfinsternis-boden-design.md`. Umsetzung per
subagent-driven-development, ein Umsetzer zur Zeit, je Task ein Commit mit grünen Tests.

**Rahmen:** Schichten `ui → store → render → sim`; `sim/` bekommt nur die neue Datei. Deutsch mit Umlauten. Keine Backticks
in GLSL-Kommentaren. Keine neuen Abhängigkeiten, Speicher oder Anfragen. Hauptchunk unter 1 725 kB.

**Leicht übersehen:** hochkant am Handy; Sonne fast im Zenit; Sonne knapp über dem Horizont; Umschalten mitten in der
Totalität und außerhalb des Fensters; Rückwärtslauf und Pause; Größenänderung des Fensters; verborgener Tab.

### Task 1: Beobachter
`src/sim/beobachter.ts` mit Tests. Schnittstelle: `beobachte(index, ort: { breiteDeg; laengeDeg }, jd): Himmelslage`
(`sonne`/`mond`: `{ azimutDeg; hoeheDeg; radiusDeg }`, `abstandDeg`, `positionswinkelDeg` (Mond von der Sonne aus, vom Zenit
über Ost… festlegen und dokumentieren), `bedeckung` 0…1, `groesse`), `richtungAmOrt(index, ort, jd, id)`,
`kontakte(index, ort, jdMaximum): { c1; c2: number | null; max; c3: number | null; c4 }`, `besterOrt(index, jdNaeherung)`.
Kanonwerte (Dauer, Sonnenhöhe) an der NASA-Quelle nachschlagen und nennen.

### Task 2: Regie, Zustand, Zeitablauf
`src/render/boden/regie.ts`: `bodenPlan(kennung)` (gemerkt), `sekundeZu(plan, jd)`, `jdZu(plan, s)`, `bildZu(plan, s,
seitenverhaeltnis)` → `{ fovDeg; azimutDeg; hoeheDeg; filter }`. Store: `ereignis.ansicht`, `ereignis.blick`; `starteEreignis`,
`ansichtWechseln()` in `ui/ereignisse/ablauf.ts`; das Tempo je Bild folgt dem Plan, solange `stopJd` gesetzt ist.

### Task 3: Bild
`src/render/boden/bild.ts` (Shader, Uniforms, eigene Szene) und Einbindung in `app/main.tsx`: In der Bodenansicht zeichnet es
statt der Szene; Beschriftungen, Treffer und Zeiger der Szene ruhen. Planeten samt Namen.

### Task 4: Bedienung
Umschalter und Standzeile in `ui/Zeitleiste.tsx`, Ziehen/Zoomen, „Kamera folgt“, i18n DE/EN, Steuerungskarte falls nötig.

### Task 5: Abstimmung und Abschluss
Bildstrecken nach Entwurf §7, Feinschliff, `docs/entwicklung.md`, Ereignisseite, Protokoll
`docs/sonnenfinsternis-boden-abnahme.md` (§5 Handprüfung, §6 Entscheidungen, §7 Unschärfen, §8 Fragen), Prüfung des Zweigs.
