# Making-of-Seiten nachführen — Plan

> **Für die Umsetzung:** Task für Task per superpowers:subagent-driven-development.

**Ziel:** `docs/entstehung.{de,en}.md` und `docs/chronik.{de,en}.md` erzählen die Entstehung bis zur neuen Oberfläche weiter (Jens, 22.12.2026).

**Entwurf:** `docs/superpowers/specs/2026-09-25-entstehung-design.md`; es gelten Aufbau, Ton und Regeln der bestehenden Seiten.

## Vorgaben

- Der bisherige Text bleibt der Bericht über die ersten 15 Tage. Zahlen mit Stichtag 25.09.2026 (Commits, Tests, Tokens) ändern sich nicht; wo „heute“ oder „am Ende“ steht, wird der Stichtag genannt.
- Neu ist ein zweiter Teil „Nach dem Start“ mit diesen Etappen, Marken in Klammern: Veröffentlichung, Links und Einbettung (`veroeffentlichung`, 25.–28.09.), Blick von der Erde (`geozentrisch`, 29.09.–02.10., v0.8.0), Finsternisse (`finsternisse`, 02.–03.10.), Doku-Seiten mit Farbschema und Vorlesen (`doku-seiten`, 10.10.), Gestaltung (`gestaltung`, 22.12.). Die Chronik führt je Etappe Ziel, Entscheidungen, Ergebnis, Fehler und Korrekturen, Commits.
- Tokens: Für die Zeit nach dem Stichtag gibt es keine Bilanz, weil die lokalen Protokolle nicht vollständig erhalten sind. Das steht einmal offen im Anhang; keine Schätzung.
- Jede Zahl, jedes Datum und jedes Commit-Kürzel hat eine Fundstelle im Faktenblatt (Git, Abnahmeprotokolle in `docs/`). Was dort fehlt, kommt nicht in den Text. Keine erfundenen Fehlerfälle, keine Aussage über Erfolg beim Publikum.
- Produkt-, Hersteller- und Modellnamen nur in den vier Dateien. Keine Geldbeträge, keine privaten Pfade, Server- oder Personennamen außer Jens Fricke. Das Promo-Video, Marketingpläne und Anfragen Dritter bleiben unerwähnt.
- Was noch nicht veröffentlicht ist, wird nicht als veröffentlicht beschrieben: Finsternisse und Gestaltung ohne Versionsnummer nennen.
- Bestehende Sprungmarken bleiben. Bilder unter `docs/bilder/entstehung/`, JPEG, höchstens 1600 px breit und 350 kB.
- Eine Prüfrunde je Sprache.

## Task 1: Material
Ledger `faktenblatt.md` und `fehlerkatalog.md`: je Etappe Zeitraum, erster und letzter Commit, Zahl der Commits, Tests und Hauptchunk vorher und nachher, Entscheidungen von Jens, höchstens fünf aussagekräftige Fehlerfälle (was, welche Prüfung fing es, Behebung), je mit Fundstelle.

## Task 2: Bilder
Vier Aufnahmen 1600×900 aus der laufenden App: `geozentrisch.jpg` (Marsschleife), `sonnenfinsternis.jpg` (Ereignis 12.08.2026), `buehne-frei.jpg` (Oberfläche mit Infotext), `demo-saturn.jpg` (Demo ohne Oberfläche); dazu `buehne-frei-handy.jpg` hochkant. Keine eigenen Browserdaten sichtbar.

## Task 3: Deutsche Fassung
Chronik (fünf Etappen, Inhalt, Anhang) und Überblick (Einleitung, Zeitleiste ergänzt, Abschnitt „Nach dem Start“, Lehren um höchstens drei ergänzt, Kennzahlen mit zweitem Stand). Überblick wächst um höchstens 900 Wörter.

## Task 4: Fachprüfung
Jede neue Zahl und Aussage gegen Faktenblatt und Fundstelle; Nacharbeit einmal.

## Task 5: Englische Fassung
Gleicher Inhalt, Zahlenabgleich DE/EN per Skript, britisches Englisch.

## Task 6: Bau und Abnahme
`npm run build`, Linkprüfung des Generators, Sichtprüfung der vier Seiten in der Vorschau (hell, dunkel, 412 px), Nachtrag in `docs/entstehung-abnahme.md`.
