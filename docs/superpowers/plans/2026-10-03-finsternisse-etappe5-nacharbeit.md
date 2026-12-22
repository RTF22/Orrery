# Finsternisse, Etappe 5: Nacharbeit vor dem Abschluss — Umsetzungsplan

> **Für agentische Umsetzer:** ERFORDERLICHE SUB-SKILL: superpowers:subagent-driven-development (empfohlen) oder superpowers:executing-plans, Task für Task. Die Schritte verwenden Kästchen (`- [ ]`) zum Abhaken.

**Ziel:** Drei Auffälligkeiten der automatischen Vorprüfung (`docs/finsternisse-abnahme.md` §4, §7, §8 Nr. 3) vor dem Abschluss auf dem Branch beheben (Jens, 03.10.2026: „mach die Nacharbeit vorher auf dem Branch“): Kino-Szene „Mondfinsternis“ springt auf die nächste **totale** Mondfinsternis, das englische Datum ist eindeutig, der Sprachlink der statischen Seiten zeigt auf das Verzeichnis statt auf `index.html`.

**Architektur:** Drei kleine, unabhängige Änderungen je mit Test. Kein Eingriff in die Finsternisrechnung (`sim/finsternis.ts` bleibt), nur in den Szenensprung (`app/cinema.ts`), das Datumsformat der Oberfläche (`ui/format.ts`) und den Seitengenerator (`scripts/doku-vorlage.ts`).

**Tech-Stack:** TypeScript, Vitest, `Intl.DateTimeFormat`, Node-Skripte unter `scripts/`.

**Entwurf:** `docs/superpowers/specs/2026-10-02-finsternisse-design.md` (§7 Ereignisse, §5.5 letzter Punkt zur Szene `mondfinsternis`); Befunde in `docs/finsternisse-abnahme.md` §4 und §7.

## Globale Randbedingungen

- Deutsch in Kommentaren, Commit-Texten, Protokoll; Umlaute korrekt. Commits als Jens Fricke ohne Co-Autor-Zeile, Sitzungsadresse, Werkzeug- oder Herstellernamen; Trailer- und Wortkontrolle der lokalen Projektanleitung nach jedem Commit (0).
- Branch `finsternisse`, kein Worktree, **nichts nach `master`**, kein Tag, kein Push.
- Schichten `ui/ → store/ → render/ → sim/` einseitig; `scripts/` laufen mit Node außerhalb von `tsc`, `vite.config.ts` importiert sie nicht.
- TDD: erst roter Test, dann Umsetzung. Je Task: `npx vitest run <betroffene Tests>`, `npx tsc -b --noEmit`, `npm run lint`; vor „fertig“ zusätzlich `npm test` und `npm run build`.
- Fachgeprüfte Texte nur ändern, wenn sie das geänderte Verhalten beschreiben (Task 1), dann gezielt, DE und EN gleich, Belegzeile mit leerer Prüfspalte.
- Ein Umsetzer gleichzeitig; Modelle sonnet.

## Prüfschwerpunkte

1. **Szene findet keine totale Finsternis im Zeitbereich** (etwa nahe 31.12.9999): Die Szene muss wie bisher ohne Sprung laufen statt zu hängen. Task 1, Test „ohne Treffer“ mit begrenzter Suche.
2. **Lange Suche blockiert den Szenenstart:** Zwischen zwei totalen Mondfinsternissen liegen bis rund 3 Jahre (mehrere partielle dazwischen). Die Suche darf den Szenenstart nicht spürbar verzögern. Task 1 misst die Laufzeit.
3. **Englisches Datum anderswo zu breit oder anders erwartet:** `formatJd` erscheint im Zeitpanel, in der Ereigniskarte, in Hinweisen und Datenzeilen. Task 2 prüft alle Aufrufer und die vorhandenen Tests.
4. **Deutsches Datum unverändert:** `12.08.2026, 10:06` bleibt. Task 2, Test.
5. **Sprachlink auf Unterseiten** der Making-of-Seiten (nicht `index.html`) bleibt mit Dateinamen. Task 3, Test.

---

### Task 1: Kino-Szene „Mondfinsternis“ auf die nächste totale Finsternis

**Files:**
- Modify: `src/app/cinema.ts` (`sprungZiel`, Zweig `'naechste-mondfinsternis'`, Z. ~82–86, samt JSDoc Z. ~72–81)
- Modify: `src/data/scenes.ts` (Kommentar Z. ~54–55)
- Test: der vorhandene Test von `sprungZiel` (`grep -rn "sprungZiel" src --include=*.test.ts`)
- Modify bei Bedarf: Texte der Szene `mondfinsternis` (alle drei Stufen, DE/EN, `src/data/texte/*/*/szene-mondfinsternis.md`) und Belegliste `docs/belege/hochschule/szene-mondfinsternis.md`, wenn sie den Sprung beschreiben

**Interfaces:**
- `sprungZiel(scene: Scene, jd: number): number | null` — unverändert; für `'naechste-mondfinsternis'` jetzt die nächste Finsternis mit `art === 'total'`.
- Nutzt `naechsteMondfinsternis(index, jdStart): Mondfinsternis | null` aus `src/sim/finsternis.ts` (Felder `eintrittJd`, `maximumJd`, `austrittJd`, `art`).

- [ ] **Schritt 1: Roter Test** neben den vorhandenen `sprungZiel`-Tests:

```ts
it('springt bei der Szene Mondfinsternis auf die nächste totale Finsternis', () => {
  const szene = SCENES.find((s) => s.zeitpunkt === 'naechste-mondfinsternis')!;
  // 03.10.2026: Die nächste Mondfinsternis ist partiell (12.01.2028), die nächste totale folgt am 31.12.2028.
  const jd = dateToJd(new Date(Date.UTC(2026, 9, 3)));
  const ziel = sprungZiel(szene, jd)!;
  const f = naechsteMondfinsternis(bodyIndex, ziel)!;
  expect(f.art).toBe('total');
  expect(jdToDate(f.maximumJd).toISOString().slice(0, 10)).toBe('2028-12-31');
});
```

  Die Daten 12.01.2028 (partiell) und 31.12.2028 (total) vor dem Schreiben an `src/sim/__fixtures__/mondfinsternisse-kanon.json` bzw. der NASA-Liste prüfen und bei Abweichung die richtige nächste totale Finsternis einsetzen. Importe nach dem Muster der Testdatei.

- [ ] **Schritt 2:** Test laufen lassen → FAIL (springt auf 2028-01-12).
- [ ] **Schritt 3: Umsetzen:**

```ts
/** Höchstens so viele Mondfinsternisse überspringt die Szene auf der Suche nach einer totalen. */
const MAX_PARTIELLE_SPRUENGE = 12;

  if (scene.zeitpunkt === 'naechste-mondfinsternis') {
    let start = jd;
    for (let i = 0; i <= MAX_PARTIELLE_SPRUENGE; i++) {
      const f = naechsteMondfinsternis(bodyIndex, start);
      if (f === null) return null;
      if (f.art === 'total') return f.eintrittJd - 0.1 * (f.austrittJd - f.eintrittJd);
      start = f.austrittJd + 1;
    }
    return null;
  }
```

  JSDoc anpassen: „Mondfinsternis: die nächste totale; partielle werden übersprungen (höchstens `MAX_PARTIELLE_SPRUENGE`). Ein Zehntel der Durchgangsdauer vor dem Eintritt …“. Kommentar in `scenes.ts` ebenso.

- [ ] **Schritt 4:** Test grün; zusätzlich Test „ohne Treffer“: `sprungZiel` liefert `null`, wenn keine totale Finsternis innerhalb der Sprünge liegt (etwa mit `jd` kurz vor `JD_MAX` aus `sim/time.ts`, oder per Prüfung der Rückgabe bei `naechsteMondfinsternis` = null). Laufzeit des Aufrufs ab 03.10.2026 messen (`performance.now()` im Test, Schranke 200 ms, Wert in den Bericht).
- [ ] **Schritt 5: Texte.** `grep -n "nächste\|next\|springt\|jumps\|partiell\|partial" src/data/texte/*/*/szene-mondfinsternis.md`: Beschreibt ein Text, die Szene springe auf die nächste Mondfinsternis (ohne „total“), den Satz auf „nächste totale“ nachführen (DE/EN, alle Stufen); in der Hochschul-Belegliste die betroffene Zeile mit leerer Prüfspalte. Szenentitel und Beschreibung in `src/ui/i18n/de.ts`/`en.ts` ebenso prüfen.
- [ ] **Schritt 6:** `npx vitest run src/app src/data`, `npx tsc -b --noEmit`, `npm run lint`; Commit „Kino-Szene Mondfinsternis: nächste totale Finsternis“.

### Task 2: Eindeutiges englisches Datum

**Files:**
- Modify: `src/ui/format.ts` (`datumsformat`, `datumsformatVorChristus`, Z. ~8–39)
- Test: `src/ui/format.test.ts` (vorhanden? sonst neu)

**Interfaces:**
- `formatJd(jd: number): string` — Deutsch unverändert `12.08.2026, 10:06`; Englisch `12 Aug 2026, 10:06` (wie die Ereignisseite, `scripts/ereignisse-bauen.ts` Z. ~86).

- [ ] **Schritt 1: Roter Test:** mit Sprache Englisch (Muster der vorhandenen Tests, `setSprache`/`setLocale` o. ä. in `src/ui/i18n/index.ts` nachsehen) `formatJd(dateToJd(new Date(Date.UTC(2026, 7, 12, 10, 6))))` → enthält `12 Aug 2026` und `10:06`; Deutsch → `12.08.2026, 10:06`; Jahr −500 englisch mit Ära.
- [ ] **Schritt 2:** FAIL.
- [ ] **Schritt 3:** Optionen je Sprache: Englisch `day: 'numeric', month: 'short', year: 'numeric'` (mit `era: 'short'` im Vor-Christus-Formatierer), Deutsch unverändert `day: '2-digit', month: '2-digit'`. Die tatsächliche Ausgabe von `en-GB` prüfen (Node und Browser; manche Laufzeiten setzen „Sept“) und im Test auf die Laufzeit der Tests abstellen.
- [ ] **Schritt 4:** Alle Aufrufer von `formatJd` (`grep -rn "formatJd" src`) und Tests, die englische Datumsstrings erwarten, prüfen und anpassen; Breite im Zeitpanel am Code abschätzen (Zeichenzahl alt 17, neu bis 18).
- [ ] **Schritt 5:** `npx vitest run src/ui`, `npx tsc -b --noEmit`, `npm run lint`; Commit „Englisches Datum mit Monatsnamen“.

### Task 3: Sprachlink ohne `index.html`

**Files:**
- Modify: `scripts/doku-vorlage.ts` (`sprachwahlLinks`, Z. ~144–148)
- Test: der vorhandene Test der Vorlage bzw. `scripts/ereignisse-bauen.test.ts`

**Interfaces:**
- `sprachwahlLinks(sprache: Sprache, datei: string): string` — für `datei === 'index.html'` zeigt der Link auf `../en/` bzw. `../de/`, sonst unverändert `../en/<datei>`.

- [ ] **Schritt 1: Roter Test:** `sprachwahlLinks('de', 'index.html')` enthält `href="../en/"` und nicht `index.html`; `sprachwahlLinks('en', 'chronik.html')` (oder ein vorhandener Unterseitenname aus `doku-vorlage.ts`) enthält `href="../de/chronik.html"`.
- [ ] **Schritt 2:** FAIL.
- [ ] **Schritt 3:** `const ziel = datei === 'index.html' ? '' : datei;` und `ziel` in beiden Links verwenden.
- [ ] **Schritt 4:** `npx vitest run scripts`, `npm run build` (baut `dist/doku/` und `dist/ereignisse/`), in `dist/ereignisse/de/index.html` und `dist/doku/making-of/de/index.html` den Sprachlink per grep prüfen; `npx tsc -b --noEmit`, `npm run lint`; Commit „Sprachlink der statischen Seiten auf das Verzeichnis“.

### Abschluss der Nacharbeit (Controller)

- Prüfung aller drei Commits (sonnet, frischer Kontext), eine Nacharbeit.
- Nachtrag in `docs/finsternisse-abnahme.md` (§4 Ergebnis der Nacharbeit, §7 die drei Punkte als erledigt, §8 Nr. 3 erledigt; Läufe und Zahlen), Commit. Merge, Tag, Push weiter erst nach Jens' ausdrücklichem Ja.
