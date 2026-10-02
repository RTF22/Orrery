# Abnahme Finsternisse, Etappe 3: Ereignisse

## 1. Umfang und Commits

Entwurf `docs/superpowers/specs/2026-10-02-finsternisse-design.md` (§7, §14, §15), Plan
`docs/superpowers/plans/2026-10-02-finsternisse-etappe3.md`. Die dritte Etappe macht die Finsternisse bedienbar:
36 Finsternisse 2026 bis 2035 (22 Sonne, 14 Mond; Halbschattenfinsternisse bleiben außen vor) stehen als Ereignisdaten
bereit; eine Karte „Ereignisse“ (Taste K, Knopf ◐ neben ⓘ, am Handy ein runder Knopf neben dem „?“-Knopf) listet sie nach
Jahr; „Ansehen“ startet die Ereignisansicht: Kamera auf der Erde (Sonnenfinsternis) oder auf dem Mond (Mondfinsternis),
Maßstab „Realistisch“, Zeitraffer über das Fenster der Finsternis in 60 Sekunden, Halt am Ende, bei Sonnenfinsternissen mit
Zentrallinie, dazu eine Hinweiszeile mit Beenden-Knopf. Der Deep Link `#event=<Kennung>` startet dieselbe Ansicht. Die
Webseite `/ereignisse/{de,en}/` führt dieselbe Liste mit Links in die App. Commits auf dem Branch `finsternisse`
(Plan-Commit `9a47af6`; Etappe 2 liegt davor):

| Commit | Inhalt |
|---|---|
| `4316ae1`, `23e6437` | Ereignisdaten `src/data/ereignisse.ts` (importfrei, 36 Einträge, Kanon-TD und Kanon-ΔT, Texte DE/EN, Quellenangabe in `ASSETS.md`/`ASSETS.de.md`); Sichtbarkeitstexte angeglichen, Anzahl je Art genau geprüft |
| `889db64`, `938a6cb` | Zustand `ui.ereignis` (flüchtig), Haltepunkt in `zeitSchritt`, Verlassen über `setTime`/`setCamera`, `ansichtAnwenden` und die Stellen, die Ziel und Modus an `setCamera` vorbei setzen (`fahreZu`, `himmelAusrichten`); `dargestellterMassstab` liefert in der Ereignisansicht „Realistisch“ |
| `6af4128`, `84ec578` | Ablauf `src/ui/ereignisse/ablauf.ts` (`planeEreignis`, `starteEreignis`, `beendeEreignis`), Hinweiszeile `role="status"` mit Beenden-Knopf, Esc beendet |
| `adb340d`, `9dc13c8` | Karte „Ereignisse“ (Fokusfalle und Fokusrückgabe wie die übrigen Karten, nächstes Ereignis markiert), Knopf und Taste K, Kompaktknopf, Jahresüberschriften mit je einer eigenen Liste |
| `59ed158` | Deep Link `event=` startet die Ereignisansicht; flüchtig, nie in Sitzung, Ansicht oder Link |
| `98a74fc`, `f497482` | Webseite `dist/ereignisse/{de,en}/` (`scripts/ereignisse-bauen.ts`), Sitemap +2, Fußzeilenlink, Randfälle des Deep Links getestet |

Keine neue Abhängigkeit, keine neuen Browser-Speicherschlüssel, keine Anfragen an fremde Server zur Laufzeit, keine neuen
Browserfunktionen (am Diff `git diff 9a47af6..HEAD` geprüft: kein neuer Zugriff auf localStorage, sessionStorage,
IndexedDB, Cookies, `fetch`, Service Worker oder eine Berechtigung; die NASA-Adressen sind Verweise zum Anklicken). Alle
Commits sind von Jens Fricke; die Wort- und Trailerkontrolle der lokalen Projektanleitung ergab bei jedem Commit 0.

## 2. Tests

| Größe | Vorher (Etappe 2, `aa5c610`) | Nachher (`f497482`) |
|---|---:|---:|
| Tests | 5993 (157 Dateien) | 6106 (163 Dateien, +113) |
| Hauptchunk | 1 607,19 kB | 1 625,64 kB (+18,45 kB, gzip 451,57 kB) |

Gegenüber `master` (`82a9107`, v0.8.0, 5845 Tests, 1 592,53 kB) sind es +261 Tests und +33,11 kB. Frische Durchläufe
am Ende dieser Sichtprüfung (02.10.2026): `npx tsc -b --noEmit` ohne Meldung (Ausgang 0), `npm run lint` ohne Meldung
(Ausgang 0), `npm test` (163 Dateien, 6106 Tests, alle grün, 39,4 s), `npm run build` (Ausgang 0, Hauptchunk
`index-CPkRNBM6.js` 1 625,64 kB). Die Frageschwelle für den Hauptchunk (+50 kB gegenüber 1 592,53 kB) ist nicht
erreicht, §8 nennt den Stand trotzdem.

**Neue Testdateien:** `src/data/ereignisse.test.ts` (Datenumfang, Abdeckung, Kanonabgleich), `src/store/ereignis.test.ts`
(Haltepunkt, Verlassen), `src/ui/ereignisse/ablauf.test.ts` (Plan, Start, Ende, alle 36 Ereignisse planbar),
`src/ui/ereignisse/EreignisKarte.test.tsx`, `src/ui/EreignisHinweis.test.tsx`, `scripts/ereignisse-bauen.test.ts`.

**Erweiterte Dateien:** `src/app/loop.test.ts`, `src/store/{deeplink,himmelsansicht,persist,pruefer,serialize}.test.ts`,
`src/ui/{App,Kopfzeile,Minileiste,himmelsmodus,kamerafahrt}.test.*`, `src/ui/panels/ScalePanel.test.tsx`,
`src/ui/shortcuts/useShortcuts.test.ts`, `src/ui/steuerung/anwenden.test.ts`, `scripts/doku-{vorlage,bauen}.test.ts`.

**Umgestellter Test und Grund:** Der Test aus Etappe 2 „`ansichtAnwenden` behält `ui.zentrallinie`“ ist umgekehrt: Wer eine
Ansicht lädt, verlässt damit die Ereignisansicht, und die Zentrallinie erlischt (§6 Nr. 2).

## 3. Messwerte

**Daten gegen den NASA-Kanon:** Die 36 Einträge stammen von den Dekadenseiten (Sonne `SEdecade2021`/`SEdecade2031`, Mond
`LEdecade2021`/`LEdecade2031`; ΔT aus `SEcat5` und `LEcat5`, abgerufen 02.10.2026). Die Nutzungsbedingung („Eclipse
Predictions by Fred Espenak, NASA's GSFC“) steht im Kopfkommentar der Datei und in `ASSETS.md`/`ASSETS.de.md`. Das
Modell trifft den Kanon bei allen 36 Ereignissen auf höchstens 0,5 min (größte Abweichung 0,29 min bei 20.03.2034; die
Schranke des Tests liegt bei 0,5 min); die Art des Modells stimmt in allen Fällen mit dem Kanon überein, außer bei der
Hybridfinsternis 14.11.2031 (Kanon hybrid, Modell total; der Test lässt „total oder ringförmig“ zu, die Liste zeigt die
Kanonart).

**Ablauf 02.08.2027** (Sofi total, Karte → „Ansehen“, Zustand 400 ms nach dem Klick):

| Größe | Erwartung | Messung |
|---|---|---|
| `ui.ereignis` | gesetzt, Haltepunkt gesetzt | `sofi-2027-08-02`, `stopJd` 2461620,03338 |
| `ui.zentrallinie` | an | `true` |
| Kamera | Erde, angehängt, 3,5 Erdradien | Modus `attached`, Ziel `earth`, Abstand 22 298,5 km |
| Maßstab (`dargestellterMassstab`) | gleich `SCALE_PRESETS.realistisch` | gleich; eigener Maßstab unverändert Schaubild (`sizeScale` 50) |
| Zeit | läuft, Rate rund 60 s je Fenster | `paused: false`, 0,0037389 Tage/s (Fenster 5,4 h) |
| Hinweiszeile | vorhanden mit Art und Datum | „Totale Sonnenfinsternis · 02.08.2027, 10:06 (UTC)“ und „Beenden (Esc)“, oben mittig bei x 455 bis 825, y 12 bis 42 (Fenster 1280×800) |
| Karte | schließt beim Start | 0 Dialoge offen |

Haltepunkt (Zeitstempel im Browser über `performance.now()`): Start bei 57 ms, Halt (`paused: true`, `stopJd` danach `null`,
`jd` genau am Haltepunkt 2461620,03338) bei 60 063 ms, also **60,006 s** Wanduhr. `ui.ereignis` und `ui.zentrallinie`
bleiben nach dem Halt bestehen (Ansicht bleibt stehen, bis man sie verlässt).

**Kernschatten und Zentrallinie am Maximum** (Zeit auf 10:06:32 UTC, Maximum nach `groessteFinsternis`, JD 2461619,92121,
gamma 0,14203, Zentralpunkt 25,4974° N, 33,2074° O; Fenster 1280×800, `devicePixelRatio` 1, Erdtextur Stufe 2048):

| Messung | Ergebnis |
|---|---|
| Projektion des Zentralpunkts | (639,74; 399,17) px, Erdmitte (640; 400), Erdradius 255,8 px, 24,9 km je Pixel |
| Kontrollbild (Linie zweimal aus) | **0 abweichende Pixel** |
| Linie an gegen aus | **252 abweichende Pixel**, Streifen x 386 bis 637, y 367 bis 398, alle in der Linienfarbe (229, 207, 135) |
| Kernzone auf grauer Erde (Textur und Emission im Browser ersetzt, nur Messhilfe), Pixel ≤ 2 von 255 | 267 Pixel, Schwerpunkt (639,41; 400,59) px, **36 km** vom Zentralpunkt (bei Schwelle ≤ 0,5: 252 Pixel, 43 km) |
| Ausdehnung der Kernzone | Rahmen 19 × 20 px, flächengleicher Radius 9,2 px, rund 230 km |

Der Schwerpunkt der Kernzone liegt etwas weiter vom Zentralpunkt als die rund 20 km der Etappe 2 (dort Schwelle ≤ 2 bei
anderem Grundlicht, Unsicherheit rund 1 px); die Richtung (1,4 px nach unten, also nach Süden) ist die der Kugel-gegen-
Ellipsoid-Verschiebung (geodätische gegen geozentrische Breite, 0,16°, rund 18 km), der Rest liegt im Rahmen der
Pixelgröße und der Tonwertschwelle. Die Zone selbst ist mit 230 km größer als der Kernschatten der Rechnung (129 km), weil
die Tonwertabbildung alles unter rund 1 % Direktlicht auf 0 setzt. Kernschatten und Zentralpunkt stimmen damit auf
ein bis zwei Pixel überein; die Abweichung ist in §7 vermerkt.

**Verlassen** (je Fall frische Ladung, Ereignisansicht per Start `sofi-2027-08-02`, Zustand 400 bis 3500 ms nach der Aktion):

| Weg | `ui.ereignis` | `ui.zentrallinie` | Maßstab | Kamera |
|---|---|---|---|---|
| Esc | `null` | `false` | eigener (Schaubild) | angehängt an Erde, Abstand 2 548 400 km (Radius dargestellt 318 550 km), außerhalb |
| ×-Knopf („Beenden“) | `null` | `false` | eigener | wie Esc |
| Taste G | `null` | `false` | Himmelsmaßstab (Modus `geozentrisch`, Kamera auf der Erde, Lupe 1) | erwartungsgemäß im Himmelsmodus; Taste G erneut: Abstand 2 548 400 km, eigener Maßstab |
| anderer Körper (Mars im Baum) | `null` | `false` | eigener | angehängt an Mars, Abstand 1 355 800 km nach der Kamerafahrt (Radius 169 475 km), außerhalb |
| Kinostart (Taste C) | `null` | `false` | eigener | Modus `cinema`; **nach Kinoende Abstand 22 299 km, innerhalb der dargestellten Erdkugel (Radius 318 550 km)**, siehe §7 |
| Ansicht laden | `null` | `false` | eigener | Ansicht ohne Ereignisabstand: Abstand 2 548 400 km, außerhalb |

Die Kontrolle ohne Ereignis (Kinostart und -ende) lässt den Abstand bei 2 548 400 km; der Abstand 22 299 km nach dem
Kinoende stammt also aus der Ereignisansicht. Einzig dieser Weg verfehlt die Erwartung „Kamera außerhalb der Erdkugel“.

**Mondfinsternis 03.03.2026** (erster Mondfinsternis-Eintrag, Karte → „Ansehen“; Kernschatten des Modells: Eintritt
JD 2461102,90950, Maximum 2461102,98173, Austritt 2461103,05391; Fenster 3,6 h mit Rand von 5 min):

| Größe | Erwartung | Messung |
|---|---|---|
| Kamera | auf dem Mond | Ziel `moon`, Abstand 6 949,6 km (4 Mondradien) |
| Zeit kurz nach dem Start (rund 0,5 s nach dem Klick) | vor dem Kernschatteneintritt | JD 2461102,90737 gegenüber Eintritt 2461102,90950 (3,1 min davor; geplanter Start 5 min davor) |
| Zentrallinie | keine | `ui.zentrallinie` `false`, kein Linienobjekt am Mond |
| Hinweiszeile | Art und Datum | „Totale Mondfinsternis · 03.03.2026, 11:33 (UTC)“ |
| Mondscheibe, Mittelwert Helligkeit (innere 90 % der Scheibe, Kamera nach dem Zeitsprung ausgeregelt) | Maximum dunkler als 3 h danach | Maximum **9,6**, 3 h danach **87,6**, 3 h davor 88,2 von 255 (Himmelshintergrund 6,6) |

**Deep Link** (jeweils von `about:blank`, `localStorage` zuvor geleert): `#event=sofi-2026-08-12&lang=en` startet die
Ereignisansicht (`ui.ereignis` `sofi-2026-08-12`, Zentrallinie an, Sprache `en`, Hinweis „Total solar eclipse ·
12/08/2026, 17:45 (UTC)“ mit „Exit (Esc)“, Zeit läuft, keine Karte offen, Adressfragment nach dem Lesen geleert).
`#event=gibtsnicht` ergibt den normalen Start: `ui.ereignis` `null`, Zentrallinie aus, Info-Karte beim ersten Besuch
offen wie sonst.

**Karte:** Taste K öffnet den Dialog „Ereignisse“ (nach Schließen der Info-Karte, die beim ersten Besuch den Fokus
hält und Tastenkürzel sperrt). 36 Einträge in einem scrollbaren Bereich (Sichtbereich y 188 bis 668); der nächste Eintrag
nach dem echten Datum (02.10.2026) ist „Ringförmige Sonnenfinsternis, 06.02.2027, 15:59 (UTC)“ mit `aria-current` und dem
Zeichen „nächste“, Lage y 393 bis 463, also im sichtbaren Bereich (Bildlauf 155 px von 3 048 px). Kompaktmodus (Kontext
412×915, Skalierung 2,625, `isMobile`, `hasTouch`, Seite im Vordergrund): Knopf ◐ bei x 304 bis 348, y 12 bis 56, daneben der
Hilfeknopf bei x 356 bis 400, also 8 px Abstand ohne Überlapp; Tippen öffnet die Karte (Breite 388 px, der nächste Eintrag
markiert, y 424 bis 546).

**Webseite** (`npm run build`, `npx vite preview --port 4179`, Basis `/Orrery/`): `ereignisse/`, `ereignisse/de/`,
`ereignisse/en/` und `sitemap.xml` liefern 200. Die deutsche und die englische Seite haben Titel „Sonnen- und
Mondfinsternisse 2026–2035 · Orrery“ und „Solar and lunar eclipses 2026–2035 · Orrery“, Sprachattribut, Canonical
`https://orrery3d.de/ereignisse/<sprache>/`, je 47 Links (36 „In Orrery ansehen“ und „View in Orrery“ mit
`../../#event=<Kennung>&lang=<sprache>`, dazu Sprachwechsel, NASA-Quellen, ASSETS, Repository, Impressum,
Datenschutz). Ein Klick auf den Link zu 02.08.2027 in der gebauten App startet dort die Ereignisansicht (Hinweiszeile
„Totale Sonnenfinsternis · 02.08.2027, 10:06 (UTC)“). Die Sitemap hat sieben Adressen (App, vier Making-of-Seiten,
`/ereignisse/de/`, `/ereignisse/en/`). Der Preview-Prozess ist beendet.

**Bildrate** (eigener rAF-Zähler, je 5 s, Fenster 1280×800, `devicePixelRatio` 1, Qualität hoch, Oberfläche
ausgeblendet, Ablauf 02.08.2027 mit Zentrallinie, Maus ruhig):

| Lauf | Bilder | Dauer | Bilder/s |
|---|---:|---:|---:|
| Ablauf, erste 5 s | 301 | 5,010 s | 60,1 |
| Ablauf, zweite 5 s | 300 | 5,002 s | 60,0 |

Zum Vergleich Etappe 2: 56,8 bis 57,1 Bilder/s (Erde im Bild, mit und ohne Zentrallinie). Der Unterschied liegt an der
Synchronisation mit dem Bildschirm (59 Hz) und den damals anderen Messbedingungen; ein Einbruch durch die
Ereignisansicht ist nicht zu sehen.

**Hauptchunk:** 1 625,64 kB (gzip 451,57 kB), +18,45 kB gegenüber Etappe 2, +33,11 kB gegenüber v0.8.0.

## 4. Sichtprüfung

Chrome über Playwright, Vite-Server auf Port 5173 (Basis `/Orrery/`, per `curl` als laufend bestätigt, kein zweiter
gestartet), Fenster 1280×800, `devicePixelRatio` 1, Handykontext 412×915. Direkt nach jedem Navigate Qualität `high`;
für Bildmessungen Oberfläche ausgeblendet (die Hinweiszeile bleibt dabei stehen, damit man die Ansicht beenden kann).
Pixelwerte aus Playwright-Screenshots mit Python (Pillow, numpy), die Maus blieb ruhig, `pauseOnInput` aus. Die Uhr wurde
über `setTime({ jd, paused: true })` gestellt: `setTime` löscht nur den Haltepunkt (`stopJd`), die Ereignisansicht bleibt,
das war für die Aufnahmen am Maximum nötig und wird in §7 vermerkt. Die Erdtextur und die Mondtextur standen bei den
Aufnahmen auf der Stufe 2048. Nach einem Zeitsprung folgt die angehängte Kamera dem Ziel mit Verzögerung von rund einer
Sekunde (Mond nach dem Sprung um 274 px aus der Bildmitte, nach dem Einschwingen exakt bei (640; 400)); die Aufnahmen
warteten bis die Projektion der Bildmitte auf 0,5 px entsprach.

Betrachtet wurden: die Karte mit markiertem nächsten Eintrag (Dialog „Ereignisse“, Jahresüberschriften, Knopf „Ansehen“
je Eintrag, Link „Liste als Webseite“ unten), die Hinweiszeile oben mittig, die Erde am Maximum 02.08.2027 mit Zentrallinie
als gelber Linie von Marokko zum Roten Meer (endet am Schatten) und der Maßstabsabschnitt mit dem Text „Während der
Finsternis gilt der echte Maßstab.“, der Mond 3 h nach dem Maximum mit sichtbaren Maria. Am Maximum erscheint der Mond fast
schwarz (Mittel 9,6 von 255), was zu einer totalen Finsternis ohne Streulicht der Erdatmosphäre im Modell passt. Screenshots
und Messskripte wurden gelöscht.

## 5. Handprüfung (Jens)

Alle Zeilen offen. Dieser Stand läuft im Entwicklungsserver (`npm run dev`); die Webseite prüft man nach `npm run build`
mit `npx vite preview` unter `http://localhost:4173/Orrery/ereignisse/de/`.

| Prüfpunkt | Ergebnis |
|---|---|
| Desktop: Taste K (oder Knopf ◐ links neben ⓘ) öffnet die Karte „Ereignisse“; die Liste ist nach Jahren gegliedert, die nächste Finsternis nach dem heutigen Datum trägt „nächste“ und steht im sichtbaren Bereich; Tab bleibt im Dialog, Esc schließt ihn und gibt den Fokus zurück | |
| A55: Knopf ◐ neben dem „?“-Knopf sichtbar, ohne Überlapp; Tippen öffnet die Karte, die Liste lässt sich mit dem Finger scrollen, „Ansehen“ startet die Finsternis | |
| Desktop: „Ansehen“ bei der Sonnenfinsternis 02.08.2027: Die Erde füllt das Bild, Hinweiszeile oben mit Art und Datum, die Zeit läuft in rund 60 s über das Fenster und hält an; die gelbe Zentrallinie läuft von Nordafrika nach Arabien, der Kernschatten wandert mit; im Maßstabsabschnitt steht „Während der Finsternis gilt der echte Maßstab.“ | |
| Desktop: Zentrallinie aus der Etappe 2 (Prüfpunkt „Zentrallinie an“ in deren Protokoll): Linie endet am Schatten, Linie und Schatten wandern gemeinsam, kein Ruckeln | |
| Desktop: „Ansehen“ bei der Mondfinsternis 03.03.2026: Kamera auf dem Mond, der Mond dunkelt zum Maximum ab (fast schwarz, dann wieder hell), keine gelbe Linie | |
| Desktop: Ereignisansicht verlassen per Esc und per Knopf „Beenden“: Die Hinweiszeile verschwindet, die Zentrallinie erlischt, die Kamera steht wieder vor der Erde im eigenen Maßstab; ebenso beim Klick auf einen anderen Körper im Baum und beim Laden einer gespeicherten Ansicht | |
| Desktop: Während der Finsternis auf Kino (Taste C) und zurück: Beim Rückweg liegt die Kamera heute noch innerhalb der Erde (§7 Nr. 1, §8 Frage 3); Befund bestätigen | |
| Desktop: Webseite `/ereignisse/de/` und `/en/` (Vorschau nach dem Build): Liste, Quellenangabe, Sprachwechsel; ein Klick auf „In Orrery ansehen“ startet die Finsternis in der App | |
| Desktop: Deep Link `#event=sofi-2026-08-12&lang=en` in einem neuen Tab startet die Finsternis auf Englisch ohne die Info-Karte | |

## 6. Rulings

Aus der Planung (Plan, Abschnitt Rulings):

1. **Zustand in `ui.ereignis`** statt eigenem Zustandsspeicher (Entwurf §15 Nr. 1): `dargestellterMassstab`, `ScalePanel` und
   `loop.ts` lesen ihn aus dem App-Store; die Flüchtigkeit regelt `FLUECHTIGE_PFADE` wie bei `ui.zentrallinie`.
2. **`ansichtAnwenden` beendet die Ereignisansicht** und schaltet `ui.zentrallinie` aus (Entwurf §7.3); der Test aus
   Etappe 2 „`ansichtAnwenden` behält `ui.zentrallinie`“ wird dazu bewusst umgekehrt.
3. **Hinweiszeile mit Beenden-Knopf** (Entwurf §15 Nr. 4).
4. **Zeiten aus Kanon-TD und Kanon-ΔT** (Entwurf §15 Nr. 5): Die Liste zeigt dieselbe UTC-Zeit in App und Webseite.
5. **Sitemap +2** (Entwurf §15 Nr. 7).
6. **Kompaktmodus:** eigener runder Knopf neben dem „?“-Knopf (Muster `HilfeKnopf`), nicht im Bogenreiter (der schaltet
   Bögen, keine Karten).

Aus der Umsetzung:

7. **Umsetzung direkt nach dem Plan:** Jens' „mach weiter mit Etappe 3“ (02.10.2026) gilt als Freigabe der Etappe; falls
   falsch, ist die Arbeit auf dem Branch umkehrbar.
8. **Blickrichtung der Sonnenfinsternis** nicht über den Fußpunkt der Schattenachse (bei gamma nahe 0 in der Erdmitte,
   81,7° daneben), sondern vom Fußpunkt zur Sonne hin bis zur Erdkugel: Der Entwurf verlangt den Blick auf den Ort der
   größten Finsternis, der Rechenweg des Plans verfehlt ihn. Falls falsch: Die Kamera zeigt bei großem gamma etwas neben den
   Schatten, Nachjustieren in `ablauf.ts`. In der Sichtprüfung liegt der Zentralpunkt bei (639,74; 399,17) px, die Wahl trägt.
9. **Fenstervergleich im Test mit 5 statt 6 Stellen** (rund 1 s), weil die Bisektion im Test von anderer Näherung startet
   (Differenz 1e-6 d): reine Selbstkonsistenz, keine Katalogtoleranz. Falls falsch: Der Test ist etwas weicher als geplant.
10. **Fußzeilenlink zur Ereignisseite absolut** (`https://orrery3d.de/ereignisse/<sprache>/`) wie alle übrigen Fußzeilenlinks,
    weil die Verweisprüfung der Making-of-Seiten vor dem Bau der Ereignisseite läuft. Falls falsch: Die lokale Vorschau
    springt auf die Live-Seite (vor dem Deploy 404).
11. **`pruefeVerweise` prüft bei Fragmenten mit „=“** (App-Deep-Links) nur den Pfadteil, nicht den Anker; sonst wären alle
    Ereignislinks Fehler. Falls falsch: Anker mit „=“ im Namen blieben ungeprüft (praktisch keine).
12. **Messhilfen in der Sichtprüfung:** Uhr über `setTime` (löscht nur den Haltepunkt, die Ansicht bleibt), graue Erde nur
    im Browser zum Messen des Kernzonen-Schwerpunkts, kein Eingriff in den Quelltext. Falls falsch: keine Wirkung auf den
    Code.
13. **Befunde der Sichtprüfung nicht im Code behoben** (keine Codeänderung in diesem Schritt): Abstand nach Kino (§7 Nr. 1)
    und gespeicherte Sitzung (§7 Nr. 2) gehen als Frage an Jens (§8 Nr. 3). Falls falsch: Beide sind in einem kleinen
    Nachführungsschritt zu beheben.

## 7. Unschärfen

**Befunde der Sichtprüfung**

1. **Kinoende nach der Ereignisansicht:** Die Ereignisansicht legt `camera.distance` auf 22 298,5 km (3,5 Erdradien im echten
   Maßstab). Verlässt man sie per Esc oder Knopf, setzt `beendeEreignis` den Abstand auf den Fokusabstand des eigenen Maßstabs
   zurück; bei Kinostart greift stattdessen die Regel in `setCamera`, die nur `ui.ereignis` und `ui.zentrallinie` löscht.
   Nach dem Kinoende (Modus `attached`, Ziel Erde) steht der Abstand bei 22 299 km, die Erdkugel hat im Schaubild einen
   Radius von 318 550 km: Die Kamera liegt in der Erde. Gemessen (§3, „Verlassen“); die Kontrolle ohne Ereignis zeigt
   2 548 400 km vor und nach dem Kino. Taste G und Körperwechsel sind nicht betroffen (G stellt den Abstand beim Rückweg
   selbst wieder her, `fahreZu` setzt ihn neu).
2. **Gespeicherte Sitzung nach geschlossenem Tab:** `ui.ereignis` ist flüchtig, `camera.distance` nicht. Schließt man den
   Tab während einer Finsternis, stellt die nächste Sitzung die Kamera mit 22 298,5 km um die Erde wieder her
   (Modus `attached`, Ziel `earth`), während `ui.ereignis` `null` ist; im Schaubild ist die Kamera damit in der Erde. Bei den
   Messläufen aufgefallen, weil frische Ladungen den Wert aus der vorigen Ladung zeigten; nicht gesondert nachgestellt.
3. **Kernzonen-Schwerpunkt 36 km statt rund 20 km** vom Zentralpunkt (§3): Pixelgröße 24,9 km, Richtung wie die
   Kugel-gegen-Ellipsoid-Verschiebung; mit der Messung der Etappe 2 nur im Rahmen von rund 1 px vergleichbar.
4. **Kamera folgt nach einem Zeitsprung verzögert:** Wer in der Ereignisansicht das Datum von Hand weit verstellt, sieht das
   Ziel rund eine Sekunde seitlich versetzt, bis die Kamera aufgeholt hat. Das ist das Verhalten der angehängten Kamera, in
   der Ereignisansicht nicht eigens behandelt.
5. **Hinweiszeile bei ausgeblendeter Oberfläche:** Sie bleibt stehen (Esc und Beenden-Knopf sind so erreichbar);
   Beschriftungen und Bahnen bleiben, wenn man sie nicht selbst abschaltet.
6. **Kompaktmodus:** Am Handy (412×915) wurden Knopf und Karte gemessen; Hinweiszeile und Ablauf am A55 gehören zur
   Handprüfung (§5).

**Rechnung und Daten**

- **Hybridfinsternis 14.11.2031:** Das Modell liefert am Maximum total, der Kanon führt hybrid; die Liste zeigt die Kanonart,
  der Test akzeptiert „total oder ringförmig“.
- **Kernschatten gegen Zentralpunkt:** Die Darstellung bleibt Kugel (Etappe 2, §7). Die Tonwertabbildung setzt alles unter
  rund 1 % Direktlicht auf 0; die sichtbare dunkle Zone ist deshalb mit rund 230 km Radius größer als der Kernschatten der
  Rechnung (129 km).
- **Texte der Ereignisse:** Einige Sätze der Regionsangaben haben 17 bis 20 Wörter; „Südwestafrika“ bei 06.02.2027 ist
  grenzwertig.
- **Kugelnäherung für die Kamerarichtung:** `planeEreignis` zielt auf den Eintritt der Achse in die Erdkugel (Radius
  `radiusKm`) statt auf den Zentralpunkt auf dem Ellipsoid; der Unterschied beträgt rund 5°, das Bild trägt es.
- **Zeitrahmen:** Die Ereignisse enden 2035; „nächste“ zeigt danach nichts an (Fall ungetestet).

**Prüfung**

- `starteEreignis` fängt keine Würfe aus `planeEreignis` ab (alle 36 Ereignisse sind getestet planbar); `main.tsx` beachtet
  die Rückgabe von `starteEreignis` nicht (die Kennung wird vorab geprüft).
- Ein Cast `as Key` in `EreignisHinweis.tsx`; die Karte hat `section` ohne `aria-labelledby`; englischer Dialogtitel und
  englische Arttexte sind im Kartentest nicht gesondert geprüft.
- `scripts/doku-bauen.ts`: `&` im `href` der Ereignislinks ist unmaskiert (HTML5 zulässig); der Fußzeilentest kommt doppelt
  vor; `pruefeVerweise` zieht beim Import `doku-bauen.ts` mit.

**Texte, die den alten Stand beschreiben:** Die Fundstellenliste der Etappe 2 (§7 dort) gilt weiter; die Nachführung der
fachgeprüften Texte folgt in der nächsten Etappe (Entwurf §8). Die Dateien blieben in dieser Etappe unverändert.

## 8. Fragen an Jens

1. **Hauptchunk:** 1 625,64 kB (gzip 451,57 kB), +18,45 kB in dieser Etappe, +33,11 kB gegenüber v0.8.0 (1 592,53 kB). Die
   Frageschwelle (+50 kB) ist nicht erreicht; Ereignisdaten und Karte liegen im Hauptchunk. Soll das so bleiben? Mein
   Vorschlag: ja; Nachladen lohnt erst ab der Schwelle.
2. **Handprüfung** (§5): Desktop und A55, einschließlich der Webseite in der Vorschau. Die Zentrallinie aus Etappe 2 lässt
   sich jetzt ohne Konsole prüfen.
3. **Befund Kinoende und gespeicherte Sitzung** (§7 Nr. 1 und 2): Der Abstand der Ereignisansicht überlebt Kinostart und
   Sitzung und liegt im Schaubild in der Erde. Soll ein kleiner Nachführungsschritt beides beheben (Abstand beim Verlassen
   über `setCamera` auf den Fokusabstand des eigenen Maßstabs setzen; beim Wiederherstellen ohne Ereignis den Abstand
   zurücksetzen)? Mein Vorschlag: ja, vor dem Merge.
4. **Weiteres Vorgehen:** Etappe 4 (Nachführung der fachgeprüften Texte) nur nach Freigabe; Merge, Push und Deploy
   ebenfalls erst nach deinem Ja. Der Webspace trägt den Stand von `8a9e0ec`, also ohne v0.8.0 und ohne `/ereignisse/`.

**Auswirkung auf jensfricke.com:** Die Etappe hat Auswirkungen, die im Domains-Projekt nachzuziehen sind (eigene Sitzung,
Deploy nur nach Jens' Ja, nicht von hier aus):

- **Neue öffentliche Seite** `https://orrery3d.de/ereignisse/` (Sprachwahl) mit `/de/` und `/en/`, verlinkt aus der
  Fußzeile der Making-of-Seiten; sie enthält Links zu Impressum und Datenschutz sowie zu NASA-Katalogseiten (Verweise zum
  Anklicken, keine Anfragen beim Laden).
- **Zwei neue Sitemap-Adressen:** `/ereignisse/de/` und `/ereignisse/en/` (Sitemap jetzt sieben Adressen); die Baseline
  im Domains-Projekt prüft orrery3d.de und kennt sie noch nicht.
- **Neuer Deep-Link-Parameter `event`** (`#event=<Kennung>`); er ist flüchtig und erscheint nicht in der Sitzung.
- **Keine** neuen Browser-Speicherschlüssel, **keine** Anfragen an fremde Server zur Laufzeit, **keine** neuen
  Browserfunktionen oder Berechtigungen, keine Änderung an Einbettung, Domain oder `.htaccess`. Die Datenschutzerklärung
  bleibt richtig; Projektkarte und `EinbettungOrrery.astro` bleiben unberührt.
