# Wie Orrery entstand

[English](entstehung.en.md) | **Deutsch**

![Saturn mit dem Schatten des Planeten auf den Ringen, dargestellt von Orrery.](bilder/orrery-saturn.jpg)

Orrery ist eine interaktive 3D-Simulation des Sonnensystems im Browser. Die erste Fassung entstand
zwischen dem 11. und dem 25.09.2026 — 15 Kalendertage, 673 Commits, vom Ursprungsprompt bis zur
Seite unter <https://orrery3d.de>. Davon handeln die Abschnitte 1 bis 8; was seither dazukam,
steht unter [Nach dem Start](#nach-dem-start), Stand 22.12.2026. Diese Seite erzählt zwei Geschichten
zugleich: die von Orrery als Werkzeug der Wissenschaftskommunikation, mit belegten Quellen auf drei
Niveaustufen, und die eines Wegs, mit dem KI-Coding-Assistenten Claude Code (Anthropic) — einem
nicht deterministisch arbeitenden Sprachmodell — eine deterministische, überprüfbare Anwendung zu
bauen. Einzelheiten, Commit-Kürzel und Belege für jede Zahl auf dieser Seite liefert die
[Chronik](chronik.de.md).

## 1. Die Idee

Der [Ursprungsprompt](ursprungsprompt.md) an Claude Code verlangte ausdrücklich, zuerst mit dem
Brainstorming-Skill zu interviewen, dann ein Design-Dokument vorzulegen, und erst danach zu
planen und in kleinen, testbaren Schritten umzusetzen. Dieser Ablauf — Brainstorming, Entwurf,
Freigabe, Plan, Umsetzung, Abnahme — zieht sich durch das ganze Projekt; die verwendeten Skills
stammen aus der Sammlung Superpowers, einem Plugin von Jesse Vincent. Aus dem ersten Interview
mit Jens Fricke am 11.09.2026 stand fest: Orrery soll Lernwerkzeug und Showpiece gleichrangig
sein, das Bahnmodell rechnet analytisch nach Kepler und ist gegen Referenzwerte testbar, und das
Repository bleibt bis zur Fertigstellung privat. Zwischen dem ersten und dem letzten Commit
dieser Etappe (`32072ef`, `b9e4283`) vergingen keine drei Minuten — noch kein Code, noch keine
Tests. [Chronik](chronik.de.md#idee)

## 2. Zeitleiste

Meilenstein und Commit-Zahl je Tag; „Tag“ nennt die an diesem Tag gesetzte Versionsmarke.

| Datum | Meilenstein | Tag | Commits |
|---|---|---|---:|
| 11.09.2026 | Ursprungsprompt, Design-Dokument, Beginn Phase 1 | — | 18 |
| 12.09.2026 | Phase 1 abgeschlossen, Phase 2, Beginn Phase 3a | v0.1.0/v0.2.0 | 67 |
| 13.09.2026 | Phase 3a/3b, Umbenennung in Orrery, Phase 4a | v0.3.0 | 62 |
| 14.09.2026 | Phase 4b, Deploy-Skript, Beginn Phase 4c | — | 62 |
| 15.09.2026 | Grundschul-/Gymnasialtexte, Klickflächen | — | 35 |
| 16.09.2026 | Szenentexte Phase 4c | — | 18 |
| 17.09.2026 | Abschluss Phase 4c, Beginn Phase 4d | v0.4.0 | 50 |
| 18.09.2026 | Phase 4d, Fachthemen | — | 12 |
| 19.09.2026 | Zeitbereich, Flug, Repository öffentlich | — | 77 |
| 20.09.2026 | Phase 4d, innere Planeten | — | 46 |
| 21.09.2026 | Phase 4d, Jupitersystem | — | 29 |
| 22.09.2026 | Phase 4d, Saturn- und Uranussystem | — | 59 |
| 23.09.2026 | Abschluss Phase 4d, Nachführung, Beginn Phase 5 | v0.5.0 | 64 |
| 24.09.2026 | Phase 5, Mobile, Texturen, Musik | — | 33 |
| 25.09.2026 | Abschluss Phase 5, Milchstraße, Info-Karte, Kleinigkeiten, Domain | v0.6.0–v0.7.2 | 41 |

Nach dem Stichtag ging es in größeren Abständen weiter. Einen der 13 Commits vom Abend des
25.09.2026 zählt schon die erste Tabelle mit.

| Datum | Meilenstein | Tag | Commits |
|---|---|---|---:|
| 25.09.2026, ab 20:30 Uhr | README, erste Making-of-Texte | — | 13 |
| 26.09.2026 | Making-of online, Lizenz, lesbare Links, Einbettung | — | 45 |
| 27.09.2026 | Einbettung, Startseite, Rechtliches | — | 11 |
| 28.09.2026 | Durchsicht des Codes | — | 14 |
| 29.09.2026 | Blick von der Erde | — | 15 |
| 30.09.2026 | Nachtrag zum Himmelsbild | — | 14 |
| 02.10.2026 | Abschluss Blick von der Erde, Finsternisse | v0.8.0 | 67 |
| 03.10.2026 | Finsternisse, Lehrtexte nachgeführt | — | 23 |
| 10.10.2026 | Doku-Seiten: Farbschema, Vorlesen | — | 18 |
| 11.10.2026 | Doku-Seiten: Korrektur | — | 1 |
| 22.12.2026, bis 19:11 Uhr | Gestaltung | — | 56 |
| 22.12.2026, bis 20:43 Uhr | Diese Seiten fortgeschrieben, Nacharbeiten zur Gestaltung | — | 18 |
| 22.12.2026, ab 20:56 Uhr | Sonnenfinsternis vom Boden | — | 11 |

## 3. Phasen

Von der ersten lauffähigen Szene bis zum Stand vom 25.09.2026 liegen 15 Tage:

![Früher Entwicklungsstand v0.1.0 mit einfacher Oberfläche.](bilder/entstehung/alt-v0.1.0.jpg)
![Das gesamte Sonnensystem mit Bahnlinien aller Planeten und Zwergplaneten um die Sonne.](bilder/entstehung/systemblick.jpg)

### Phasen 1–3: Durchstich, Katalog, Gürtel und Schatten

Zuerst ein lauffähiger, vertikaler Durchstich durch die ganze Kette von Eingabe bis Darstellung
(v0.1.0, 152 Tests, rund 11,1 Stunden), dann — laut Interview-Entscheidung vorgezogen — ein
Kino-Modus mit Vollbild und automatischer Kamerafahrt (v0.2.0, rund 0,9 Stunden). Es folgte der
Ausbau des Katalogs auf 20 Monde und 5 Zwergplaneten, dazu Planetenringe (Phase 3a, 689 Tests,
Hauptchunk 1 096,84 kB, rund 22,1 Stunden), dann ein Asteroidengürtel als `THREE.Points` mit Bahnrechnung im
Vertex-Shader — 50 000 Keplerlösungen je Bild wären in JavaScript zu teuer gewesen — und echte
Schatten über analytische Okkluder statt Shadow-Maps, wegen der großen Maßstabsspanne und eines
exakten Halbschattens aus Kreisüberlappung (Phase 3b, v0.3.0, rund 8,7 Stunden). 46 Minuten nach
dem Tag wurde das Projekt in „Orrery“ umbenannt.
[Chronik: Phase 1](chronik.de.md#phase-1) · [Phase 2](chronik.de.md#phase-2) ·
[Phase 3a](chronik.de.md#phase-3a) · [Phase 3b](chronik.de.md#phase-3b)

### Phasen 4a–4d: Englisch, Persistenz, Infopanel, Hochschultexte

Die Oberfläche wurde zur Laufzeit auf Englisch umschaltbar, ohne externes i18n-Framework, mit
`en-GB` als englischer Locale (Phase 4a, 848 Tests). Es folgten Zustände über Sitzungen hinweg —
geteilte Links, gemerkte Sitzung, ein Panel „Ansichten“ (Phase 4b) — und ein Infopanel mit
kuratierten Quellenkarten und drei Textstufen je Körper und Thema; der Quellenkatalog wuchs dabei
von 24 auf 66 Einträge (Phase 4c, v0.4.0, 2892 Tests). Nebenher entstanden anklickbare Körper,
Namen und Bahnen im Bild (Klickflächen, 2003 Tests); ein in Phase 4d gefundener Absturz —
Saturns Bahnexzentrizität wurde bei linear fortgeschriebener Rechnung ab dem Jahr 12 563
rechnerisch negativ — führte zu einem festen Zeitbereich vom 1. Januar 1 bis 31. Dezember 9999;
dazu kam freies Fliegen mit Tastatur, Maus und Xbox-Controller.

![Infopanel auf Hochschulniveau zum Thema Bahnelemente mit Formeln.](bilder/entstehung/infopanel-hochschule.jpg)

Den Abschluss bildete die dritte, unbegrenzte Textstufe „Hochschule“ mit Formeln, Tabellen und
Primärliteratur, in elf Etappen gefüllt: 761 maschinell gegen Crossref oder arXiv geprüfte
Literaturzitate, 138 Hochschuldateien (69 Deutsch, 69 Englisch) mit zusammen 318 938 Wörtern,
91 Quellenkarten, 5150 Tests am Ende (v0.5.0, rund 152,9 Stunden). Eine anschließende
Nachführung behob liegen gebliebene Befunde aus der Gesamtabnahme, ohne Code zu ändern.
[Chronik: Phase 4a](chronik.de.md#phase-4a) · [Phase 4b](chronik.de.md#phase-4b) ·
[Phase 4c](chronik.de.md#phase-4c) · [Klickflächen](chronik.de.md#klickflaechen) ·
[Zeitbereich](chronik.de.md#zeitbereich) · [Flug](chronik.de.md#flug) ·
[Phase 4d](chronik.de.md#phase-4d) · [Nachführung](chronik.de.md#nachfuehrung-4d)

### Phase 5: Oberfläche, Mobile, Texturen, Musik

Eine einklappbare linke Spalte, ein Kompaktmodus fürs Handy, Texturen in mehreren Stufen
(KTX2) — die 1k-Summe sank dabei auf 3 567 420 Bytes, die Ladezeit im simulierten „Fast 4G“ auf
4 543,6 ms im Median — und zuletzt ein eigener Abschnitt zu Musik. Die Phase endete mit Tag
`v0.6.0`, 5285 Tests und Hauptchunk 1 529,67 kB.
[Chronik](chronik.de.md#phase-5)

### Phase 6: Milchstraße

Die Milchstraße im Hintergrund enthält einen Gaia-Datenanteil; im Entwurf zunächst mit der
Lizenz CC BY-SA angenommen, erwies sich in der
Fachprüfung als CC BY-NC 3.0 IGO (nichtkommerziell) — für das nichtkommerzielle Orrery kein
Hindernis, aber ein nachgeführter Entwurf und eine Quellenkarte mit NC-Vermerk. Drei
Texturstufen: 59 941 Bytes (1k), 1 069 543 Bytes (2k), 30 310 600 Bytes (8k). Tag `v0.7.0`,
5328 Tests, Hauptchunk 1 531,36 kB. [Chronik](chronik.de.md#phase-6)

### Info-Karte und Kleinigkeiten

Eine Info-Karte mit den Reitern App, Bedienung und Über sowie eine eigene Karte
Steuerung ergänzten die Oberfläche (v0.7.1, vier Stationen von 5328 auf 5371 Tests, Hauptchunk
bis 1 549,24 kB); danach schlossen kleinere, offen gebliebene Punkte die Etappe ab (v0.7.2,
5402 Tests, Hauptchunk 1 550,81 kB).

![Die geöffnete Info-Karte mit dem Reiter „Controls“ und den wichtigsten Tastenkürzeln.](bilder/entstehung/infokarte.jpg)

[Chronik: Info-Karte](chronik.de.md#infokarte) · [Kleinigkeiten](chronik.de.md#kleinigkeiten)

## 4. Arbeitsweise: Mensch und KI

Jens Fricke gab Richtung, Freigaben und Handprüfungen vor; Claude Code entwarf, plante und
steuerte die Umsetzung; eigenständige Subagenten übernahmen Umsetzung und Prüfung, nach
Möglichkeit mit dem kleinsten Modell, das die Aufgabe noch zuverlässig löste. Jede Phase
durchlief denselben Ablauf: Brainstorming, ein freigegebenes Design-Dokument, ein Plan, die
Umsetzung in kleinen, einzeln vergebenen Arbeitsschritten (Tasks), eine Abnahme mit
Rulings. Entscheidungen, die während eines laufenden Plans nötig wurden, traf die
steuernde Sitzung selbst als „Ruling“ statt als Rückfrage — jede mit ihrer Begründung
schriftlich festgehalten und am Ende gesammelt Jens vorgelegt.

Zwei weitere Regeln zogen sich durch alle Phasen: Sichtprüfungen liefen als Pixelmessung statt
als Eindruck — Screenshots derselben Ladung, ein Kontrollbild ohne abweichende Pixel, eine
angehaltene Uhr für reproduzierbare Aufnahmen. Und jede Literaturangabe der Hochschultexte lief
maschinell gegen Crossref oder arXiv, bevor eine Fachprüfung sie inhaltlich gegen die zitierte
Arbeit selbst prüfte — ein Kommentar im Code zählte dabei nie als Beleg. Die verwendeten Skills
stammen aus der Sammlung Superpowers, einem Plugin von Jesse Vincent, insbesondere für
Brainstorming, Entwurf, Plan und die subagentengesteuerte Umsetzung selbst.

## 5. Deterministisch mit einem nicht deterministischen Werkzeug

Bis zum 25.09.2026 verzeichnen die durchgesehenen Protokolle 37 Fälle, in denen ein Sprachmodell — als Umsetzer
oder als Prüfer — etwas falsch lieferte und eine deterministische Prüfung das fing: Fachprüfungen
fingen 25 davon, Build oder Typprüfung 2, eine Pixelmessung 1, die maschinelle Literaturprüfung
1, eine grepbasierte Durchsicht 2, Jens' eigene Handprüfung 1, eine Gesamtabnahme 4 und ein
späterer Task 1. Sieben immer wiederkehrende Maschen dieses Netzes, mit je einem echten Fall:

**Physik gegen Referenzwerte.** Die Simulation rechnet analytisch nach Kepler und wird gegen
JPL-Horizons-Fixtures getestet; nur die Darstellung darf Größen und Helligkeiten überhöhen, nie
die Physik selbst. Diese Trennung hat Grenzen: Bei linear über Jahrtausende fortgeschriebener
Bahnrechnung wurde Saturns Exzentrizität rechnerisch ab dem Jahr 12 563 negativ, der Keplerlöser
brach mit einem Fehler ab, und die Bildschleife blieb stehen. Eine Fachprüfung während der
Arbeit an den Hochschultexten fand den Fall; die Antwort war kein Sonderfall im Code, sondern ein
fester, dokumentierter Zeitbereich vom 1. Januar 1 bis zum 31. Dezember 9999.

**Tests als Vertrag.** Die Testzahl wuchs von 152 beim ersten Durchstich auf 5402 am 25.09.2026; vor
jedem „fertig“ liefen `lint`, `tsc -b --noEmit` und `build` dazu. Dass ein grüner `npm
test`-Lauf keine Typen prüft, zeigte sich mehrfach: Ein literaler Import aus `node:fs` in einer
Testdatei ließ den Build erst nach dem Testlauf abbrechen, noch am selben Tag behoben.
Ehrlich bleibt dabei: Keiner der 37 oben genannten Fälle wurde von einem automatisierten
Test allein gefangen, immer erst zusammen mit Build, Messung oder einer Fachprüfung.

**Messen statt Anschauen.** Sichtprüfungen liefern Pixelwerte, keine Eindrücke: Screenshots
derselben Ladung, Differenzbilder mit einem Kontrollbild ohne abweichende Pixel, eine
angehaltene Uhr für reproduzierbare Aufnahmen. Das fing zum Beispiel einen Klick, der in der
dichten Systemansicht Mars traf, aber Deimos auswählte — eine Sub-Pixel-Koinzidenz, bei der die
bloße Rangfolge nach Bildtiefe statt nach Nähe zum Zeiger entschied. Erst eine Pixelmessung legte
das offen; die Korrektur gab jeder Scheibe ein eigenes Feld für ihre Art und eine zweistufige
Rangfolge.

**Belege statt Behauptungen.** 761 Fachpublikationen bildeten am 25.09.2026 den Literaturkatalog
der Hochschultexte, jede maschinell gegen Crossref oder arXiv geprüft — und jede Aussage zusätzlich
gegen die zitierte Arbeit selbst, nicht gegen einen Kommentar im Code. Ein Thema zu den
Bahnelementen schrieb die Herkunft aller Mondraten pauschal einer einzigen Quelle zu; tatsächlich
stammte eine der Raten aus der siderischen Umlaufzeit, nicht aus jener Quelle. Eine Fachprüfung
fand die Verwechslung, eine zweite, gesondert dokumentierte Prüfrunde stellte sie richtig. Typische
Fehler dieser Art waren Größenordnungen, falsch zugeschriebene Werte und verwechselte
Quellenjahre — nie erfundene Zitate.

**Menschliche Tore.** Brainstorming, Entwurf, Freigabe, Plan, Umsetzung, Abnahme — jede Etappe
brauchte Jens Frickes Zustimmung, bevor die nächste begann, und Rulings statt Rückfragen hielten
laufende Pläne in Bewegung. Daneben blieb die reine Handprüfung am echten Gerät ein eigenes Tor:
Das Symbol ⓘ für Info und Hilfe erwies sich am Desktop-Bildschirm als zu klein — kein
automatischer Test hätte das gefunden, nur Jens' eigener Blick auf den Bildschirm. Der Knopf
wanderte danach in die Sprachzeile der Kopfzeile.

**Begrenzte Freiheit.** Kleine Tasks je Sitzung, ein Umsetzer gleichzeitig (Subagenten teilen
sich einen Browser), höchstens eine Prüfrunde je Text und möglichst kleine Sprachmodelle — vier
Regeln, die Freiheit und Kosten zugleich begrenzen. Ihre Grenze zeigte sich, als eine mechanische
Bereinigung verbotener Formulierungen in Beleglisten zunächst dem kleinsten eingesetzten Modell
übertragen wurde: Der erste Durchlauf ließ 37 eigentlich erfasste Treffer stehen, ein zweiter Versuch
strich stattdessen unbeteiligte Stellen und löschte Hinweisnummern ersatzlos.
Eine grepbasierte Durchsicht fing beide Male, bevor eine Fachprüfung überhaupt nötig wurde; die
Wiederholung lief danach auf dem mittleren Modell. Seither starten ähnliche, regelgebundene
Bereinigungen gleich dort.

**Determinismus in der App selbst.** Nicht nur der Arbeitsablauf, auch die Anwendung selbst ist
deterministisch angelegt: reine Funktionen in der Simulationsschicht, ein Zeitbereich mit festen
Grenzen statt unbegrenzter Fortschreibung, Schichten mit einseitiger Abhängigkeit und eigenen
Schichtentests. Ein Beispiel: Das Datumsfeld schnitt sein Zeitformat zunächst auf zehn Zeichen
zu; bei einem negativen Jahr fehlte darin der Tag, der Browser verwarf den Wert, und das Feld
blieb leer. Eine Fachprüfung fand das, die Korrektur war eine einzige reine Funktion, die Jahr,
Monat und Tag unabhängig vom Vorzeichen zusammensetzt — keine Sonderfallkette im UI-Code.

**Was das Netz nicht fing.** Ehrlich bleibt auch, was das Netz nicht oder erst spät fing. Ein
Typfehler aus einer Nacharbeit ließ den Produktivbau erst nach einem bereits grünen Testlauf
abbrechen — eine der Lehren daraus: `npm test` prüft keine Typen, `tsc -b --noEmit` gehört in
jede Abschlussprüfung. Und selbst eine Gesamtabnahme kann irren: Sie führte drei
Gymnasialbefunde noch als offen, obwohl sie längst behoben waren, und vermerkte in einem
anderen Fall an einer Stelle des eigenen Protokolls „berichtigt“, an einer zweiten Stelle
desselben Protokolls für dieselbe Zuschreibung weiterhin „offen“. Diesen zweiten Widerspruch
deckte erst die Prüfung eines späteren Teils dieser Chronik auf, direkt am Commit `63d3144`
nachvollzogen. Das Netz aus Prüfungen fängt vieles zuverlässig, aber nicht immer
beim ersten Blick — manchmal erst eine zweite, unabhängige Prüfung.

## 6. Was es gekostet hat

Ausgewertet wurden die lokalen Sitzungsprotokolle des Assistenten zu diesem Projekt: 52
Hauptsitzungen und 756 Subagentenläufe bis zum Stichtag, dem Upload des Domain-Fixes am
25.09.2026 (`f3807c7`). Veröffentlicht werden nur Summen, nie Protokollinhalte. Jede Antwort
zählt einmal, erkannt an ihrer Nachrichtenkennung; beim Streaming steht dieselbe Antwort mehrfach
im Protokoll, gezählt wird deshalb je Feld der Höchstwert über alle Zeilen — ohne diese Regel
ergab eine Probe für Claude Sonnet 5 nur 1,9 statt 23,8 Mio. Ausgabetokens.

Bis zum Stichtag kamen so 44 895 Antworten mit rund 42,9 Mio. Ausgabetokens, rund 10,4 Mrd.
Tokens Cache-Lesen, rund 0,2 Mrd. Tokens Cache-Schreiben und rund 153 000 ungecachten
Eingabetokens zusammen — insgesamt rund 10,7 Mrd. Tokens, davon rund 98 % Cache-Lesen. Rund
82,7 % aller vier Kategorien zusammen entfielen auf Subagentenläufe, der Rest auf die
Hauptsitzung mit dem steuernden Modell. Rund 65 % aller Antworten kamen von Claude Sonnet 5,
rund 23 % von Claude Opus 5; die übrigen liefen auf Claude Opus 5.5, Claude Fable 5.1 und, für
rein mechanische Arbeiten, dem bewusst kleinsten Modell, Claude Haiku 4.5. Am Anfang, vor dem
ersten Subagentenlauf, lief nahezu alles auf dem größten Modell; mit wachsendem Projekt übernahm
zunehmend das mittlere Modell den Löwenanteil.

Dass das Lesen des immer weiter wachsenden Kontexts die Summe bestimmt und nicht das Schreiben
von Code, ist kein Zufall: Kleine Tasks je Sitzung und möglichst kleine Modelle sind direkte
Antworten auf genau diese Kostenstruktur — jede neue Antwort liest Pläne, frühere
Entscheidungen und bereits geschriebenen Code erneut, bevor sie etwas Neues beiträgt.

![Tokens je Tag nach Modell und Cache-Lesen je Tag.](bilder/entstehung/tokens-je-tag.svg)

Die Protokolle liegen nur lokal vor und sind nicht gegen eine Abrechnung abgeglichen; Zählweise
und Stichtag stehen hier, damit sich die Zahlen einordnen lassen. Die vollständige
Aufschlüsselung nach Tag, Phase und Modell steht im
[Anhang der Chronik](chronik.de.md#anhang-tokens).

## 7. Lehren

- **`npm test` prüft keine Typen.** Ein literaler Import und, später, ein Typfehler aus einer
  Nacharbeit ließen `tsc -b --noEmit` beziehungsweise den Produktivbau erst nach einem bereits
  grünen Testlauf abbrechen. Seither gehört ein eigener Typ- und Baulauf in jede
  Abschlussprüfung, nicht nur `npm test`.
- **Auch eine Prüfung kann irren.** Eine erste Rechnung zu einer Szene kam wegen eines eigenen
  Vorzeichenfehlers auf einen falschen Wert; eine Gesamtabnahme hielt drei bereits behobene
  Befunde für offen und widersprach sich in einem Punkt sogar selbst. Beide Fälle löste erst
  eine zweite, unabhängige Prüfung auf.
- **Kommentare im Code sind kein Beleg.** Mehrere Zuschreibungsfehler in den Hochschultexten
  gingen auf einen falschen oder ungeprüften Kommentar zurück, nicht auf die zitierte Arbeit
  selbst; die Regel, jede Aussage an der Quelle zu prüfen, blieb deshalb ausnahmslos.
- **Regelgebundene Bereinigungen brauchen das richtige Modell.** Zwei Versuche einer
  mechanischen Textbereinigung auf dem kleinsten eingesetzten Modell scheiterten an Regeltreue,
  bevor eine Wiederholung auf dem mittleren Modell gelang. Ähnliche Bereinigungen starten
  seither gleich dort.
- **Sichtprüfungen brauchen Pixelwerte, keine Eindrücke.** Ein Klick, der in der dichten
  Systemansicht das falsche Ziel traf, fiel erst bei einer Pixelmessung auf, nicht beim
  Hinsehen.
- **Ein Umsetzer gleichzeitig.** Subagenten teilen sich denselben Browser; parallele Umsetzung
  hätte Sichtprüfungen und Messungen gegenseitig verfälscht — deshalb lief zu jedem Zeitpunkt
  höchstens eine Umsetzung.

Drei kamen nach dem Start hinzu:

- **Prüfen, was Besucher sehen.** Ein Messaufbau mit grauer Erde bestätigte einen Kernschatten, der
  mit normalen Einstellungen nicht zu erkennen war. Sichtprüfungen laufen seither immer auch mit
  Standardeinstellungen.
- **Grün heißt nicht richtig.** Bei der Achsneigung des Mondes hielten die Tests einen falschen Wert
  fest, ein anderer Test fand wegen eines falschen Zeichens im Suchmuster nie etwas zu prüfen. Aufgefallen
  ist das der Fachprüfung und dem Lint.
- **Wer eine Grundlage ändert, muss alle Nutzer prüfen.** Nach der Umstellung der Zeitskala rechneten
  die Bahnen neu, die Drehung der Körper noch alt; nach dem Wechsel des Startdatums passten Texte und
  Kameras nicht mehr, die vom Jahr 2000 ausgingen.

## 8. Weg zur Domain

Das Repository blieb von Anfang an privat, ohne Deployment vor der Fertigstellung — eine der
ersten Entscheidungen des Projekts, drei Minuten nach dem Design-Dokument. Am 14.09.2026 entstand
das Deploy-Skript für die Veröffentlichung per FTPS samt Umgebungsvorlage; am 19.09.2026 wurde
das Repository öffentlich, die Lizenz blieb zunächst offen. Am 24.09.2026 kam eine installierbare Web-App mit
Vollbildstart und eigenem Symbol dazu, dazu ein Hochladen Datei für Datei mit Wiederholung bei
Netzfehlern.

Zwei Commits am 25.09.2026 lösten schließlich die letzten Hindernisse für die eigene Domain: Die
feste Basis für alle Pfade erzeugte unter `https://orrery3d.de` 500-Antworten des Servers, weil
die Domain direkt auf den Projektordner zeigt; mit relativen Pfaden lief sie unter beiden
Adressen. Ein globaler Server-Alias lieferte außerdem eigene Symbole statt der App-Symbole aus;
die Symbole zogen deshalb in einen eigenen Ordner um. Seither läuft die Seite unter
<https://orrery3d.de>, hochgeladen per FTPS; die ältere Adresse
<https://www.jensfricke.com/Orrery/> leitet inzwischen dorthin weiter.
[Chronik](chronik.de.md#domain)

<a id="nach-dem-start"></a>
## 9. Nach dem Start

Mit der Domain war die Seite erreichbar, fertig war sie nicht. Sechs Etappen folgten. Der Ablauf
blieb derselbe: Jens Fricke gab Ziel und Richtung vor und nahm ab, Claude Code entwarf, setzte um
und prüfte.

### Verlinkt und eingebettet

Zuerst ging es darum, dass andere Orrery benutzen können. Wer den Mars am eigenen Geburtstag zeigen
will, schreibt Datum und Körper lesbar in die Adresse; wer eine eigene Seite betreibt, baut Orrery
als Fenster ein, und das Mausrad scrollt dort weiter die Seite statt zu zoomen. Eine Durchsicht
des Codes fand danach, was die Prüfungen der einzelnen Etappen übersehen hatten: Ein Link mit dem
Wort `constructor` anstelle eines Planeten ließ den Bildschirm leer.
[Chronik](chronik.de.md#veroeffentlichung)

### Der Himmel von der Erde aus

Warum laufen Planeten am Himmel manchmal rückwärts? Von außen gesehen ist die Antwort
einleuchtend, von der Erde aus sieht man die Frage. Taste G versetzt die Kamera in den
Erdmittelpunkt, die Planeten ziehen Spuren, und Mars dreht seine Schleife. Der erste Stand rechnete
richtig und sah nach wenig aus: Jens fand in der Handprüfung wirkungslose Regler, kaum sichtbare
Planeten und einen dunklen Vollmond. Die Lösung war ein Grundsatz: Die Richtungen bleiben exakt,
überhöht wird nur die Darstellung, und jede Vergrößerung wird angezeigt.

![Die Marsschleife in der Himmelsansicht: Die rote Spur des Mars kreuzt sich selbst.](bilder/entstehung/geozentrisch.jpg)

[Chronik](chronik.de.md#geozentrisch)

### Der Schatten des Mondes

Für Finsternisse reichte die bisherige Rechnung nicht. Jens entschied, selbst zu rechnen, statt eine
fertige Tabelle abzuspielen; der Finsterniskanon der NASA blieb Prüfmaßstab. Die Zeiten treffen ihn
nun auf Bruchteile einer Minute. Zur Wahl stehen 36 Finsternisse bis 2035: Bei den 22 der Sonne
zieht der Mondschatten über die Erde, bei den 14 des Mondes verdunkelt sich der Mond.

![Die totale Sonnenfinsternis vom 12.08.2026: Kernschatten, Zentrallinie und umrandetes Finsternisgebiet auf der Erde.](bilder/entstehung/sonnenfinsternis.jpg)

Hier irrte ausgerechnet die Sichtprüfung. Sie hatte den Schatten an einer grauen Messerde ohne
Fülllicht bestätigt; mit normalen Einstellungen war er praktisch unsichtbar. Erst Jens' Frage nach
dem Schatten brachte das ans Licht. [Chronik](chronik.de.md#finsternisse)

### Lesen und zuhören

Diese Seiten folgen seit dem 10.10.2026 der hellen oder dunklen Einstellung des Geräts und lesen
sich auf Wunsch mit dessen eigenen Stimmen vor; kein Text verlässt dafür den Rechner. Nach dem
Hochladen schien der Farbschalter in Firefox defekt: Der Browser verwendete noch das alte Stylesheet.
Seither trägt dessen Adresse eine Kennung des Inhalts. [Chronik](chronik.de.md#doku-seiten)

### Bühne frei

Die Bedienung war mit der Zeit gewachsen, auf 107 Elemente allein in der linken Spalte. Jens
wählte unter drei Wegen „Bühne frei“ und nahm vor dem Umbau ein Klickmodell ab. Nun stehen fünf
Werkzeuge am Rand, die Zeit liegt unten, und der Text kommt, wenn man einen Körper wählt. In
Ruhe verdeckt die Oberfläche noch 6,5 % des Bildes statt rund eines Drittels; weggefallen ist keine
Funktion. Die Erde bekam Wolken, Stadtlichter und Meeresglanz, und wer die Seite öffnet, sieht zuerst eine Kamerafahrt durch das Sonnensystem.

![Die neue Oberfläche: Werkzeuge links, Zeitleiste unten, rechts der Text zur Erde.](bilder/entstehung/buehne-frei.jpg)
![Saturn in der Demo, ohne Oberfläche.](bilder/entstehung/demo-saturn.jpg)

Schöner heißt nicht gleich richtig: Die geglätteten Kanten dunkelten die Asteroidengürtel um fast
ein Drittel ab, was erst eine Helligkeitsmessung zeigte. [Chronik](chronik.de.md#gestaltung)

### Unter dem Mondschatten

Der Schatten auf der Erdkugel war richtig gerechnet, aber Jens fand ihn nicht schön. Also drehte
er die eigene Vorgabe um: Eine Sonnenfinsternis beginnt nun am Boden, am besten Ort der Erde. In
65 Sekunden wird das Licht fahl, am Mondrand gleißt der Diamantring, dann stehen Korona und Planeten
am dunklen Himmel. Wie lange die Totalität dauert, stimmt mit den Tafeln der NASA auf 0,2 Sekunden
überein; Hügel und Korona sind erfunden. Der Blick aus dem All bleibt einen Tastendruck entfernt.

![Der Diamantring vom Boden aus: ein gleißender Punkt am Mondrand, ringsum die Korona.](bilder/entstehung/sonnenfinsternis-diamantring.jpg)
![Die Totalität: verdunkelte Sonne, Jupiter und Merkur über einem orangefarbenen Dämmerring.](bilder/entstehung/sonnenfinsternis-boden.jpg)

Genau genug war auch hier nicht der erste Versuch. Mit den gewohnten Radien von Sonne und Mond
dauerte die Totalität bis zu 4,8 Sekunden zu lang; erst der Vergleich mit der NASA zeigte es.
[Chronik](chronik.de.md#sonnenfinsternis-boden)

## 10. Kennzahlen

Stand 25.09.2026:

- **673 Commits** in 15 Kalendertagen (11.–25.09.2026).
- **5402 Tests** in 127 Testdateien, Hauptchunk 1 557,08 kB (gzip 430,04 kB) — Stand nach dem
  Domain-Fix.
- **761 Fachpublikationen** im Literaturkatalog der Hochschultexte, jede maschinell gegen
  Crossref oder arXiv geprüft, verbunden mit 91 kuratierten Quellenkarten.
- **138 Hochschuldateien** (69 Deutsch, 69 Englisch) mit zusammen 318 938 Wörtern (151 719
  Deutsch, 167 219 Englisch).
- **Zeitbereich** vom 1. Januar des Jahres 1 bis zum 31. Dezember 9999.
- **Texturen** in mehreren Stufen (KTX2); die Milchstraßenkarte allein in drei Stufen von
  59 941 Bytes (1k) über 1 069 543 Bytes (2k) bis 30 310 600 Bytes (8k).

Stand 22.12.2026, Finsternisse, Gestaltung und Bodenansicht eingeschlossen:

- **305 weitere Commits** an elf Kalendertagen, gezählt bis zum Abnahmeprotokoll der
  Sonnenfinsternis vom Boden, ohne Zusammenführungen.
- **6967 Tests** in 194 Testdateien, Hauptchunk 1 713,83 kB (gzip 486,72 kB).
- **763 Fachpublikationen** im Literaturkatalog und 92 kuratierte Quellenkarten.
- **20 Kinoszenen** und 36 Finsternisse von 2026 bis 2035.
