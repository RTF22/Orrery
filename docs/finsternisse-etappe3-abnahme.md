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

**Nachtrag „Schatten und Finsternisgebiet“** (Entwurf `docs/superpowers/specs/2026-10-02-finsternisse-design.md` §16, Plan
`docs/superpowers/plans/2026-10-02-finsternisse-etappe3-nachtrag.md`, Plan-Commit `7d33312`): Die erste Sichtprüfung dieser Etappe
hatte den Kernschatten an einer grauen Messerde ohne Fülllicht gesehen; mit Standardeinstellungen war er kaum zu erkennen
(§7 Nr. 7). Der Nachtrag dunkelt den Mondschatten auch im Fülllicht ab und zeichnet das Gebiet, in dem die Finsternis zu sehen
ist (Halbschattenkegel trifft die Erde bei Tag), abgedunkelt und mit Randlinie auf die Erde, solange `ui.zentrallinie` an ist.

| Commit | Inhalt |
|---|---|
| `c73ffae` | Mondschatten dämpft auch das Fülllicht: `kernschattenFarbeLinear` liefert für Monde ohne eigenen Kernschattenfarbeintrag Schwarz; vier neue Tests |
| `bb81045`, `098ca8d` | `src/sim/halbschattengebiet.ts`: Raster 512 × 256, Halbschattenkegel mit Lichtlaufzeit, Sonne über dem Horizont; Test gegen die NASA-Karte (Luxor, Madrid, Nairobi innen; Longyearbyen, Johannesburg außen); Maskenlänge wird geprüft |
| `e331a08` | Nacharbeit nach der Schlussprüfung: Rückschritt-Toleranz von 60 Minuten im Gebiet, Fülllicht nur auf der Tagseite gedämpft, `gebietUv` als TS-Zwilling der Shader-Abbildung, lange Kommentarzeile umbrochen |
| `1c448cc`, `c938df2` | `src/render/finsternisgebiet.ts`: minutenweises Sammeln mit 4 ms Budget je Bild, Textur, Einbau in den Erd-Shader (Abdunklung auf 80 %, Randlinie in der Farbe der Zentrallinie); glatter Rand über ein Abstandsfeld statt einer Binärmaske |

Auch der Nachtrag bringt keine neue Abhängigkeit, keine Speicherschlüssel, keine Anfragen und keine Browserfunktion; er ändert nur
die Darstellung.

Keine neue Abhängigkeit, keine neuen Browser-Speicherschlüssel, keine Anfragen an fremde Server zur Laufzeit, keine neuen
Browserfunktionen (am Diff `git diff 9a47af6..HEAD` geprüft: kein neuer Zugriff auf localStorage, sessionStorage,
IndexedDB, Cookies, `fetch`, Service Worker oder eine Berechtigung; die NASA-Adressen sind Verweise zum Anklicken). Alle
Commits sind von Jens Fricke; die Wort- und Trailerkontrolle der lokalen Projektanleitung ergab bei jedem Commit 0.

## 2. Tests

| Größe | Vorher (Etappe 2, `aa5c610`) | Nachher (`f497482`) |
|---|---:|---:|
| Tests | 5993 (157 Dateien) | 6113 (163 Dateien, +120) |
| Hauptchunk | 1 607,19 kB | 1 625,85 kB (+18,66 kB, gzip 451,67 kB) |

Nach dem Nachtrag (`c938df2`): **6139 Tests in 165 Dateien** (+26 gegenüber 6113), Hauptchunk `index-di69-Dq8.js`
**1 630,38 kB** (gzip 453,33 kB, +4,53 kB gegenüber `f497482`, +37,85 kB gegenüber v0.8.0). Frische Durchläufe am Ende der
Sichtprüfung des Nachtrags (02.10.2026): `npx tsc -b --noEmit` und `npm run lint` ohne Meldung (Ausgang 0), `npm test` 165 Dateien,
6139 Tests, alle grün, `npm run build` erfolgreich. Neue Testdateien: `src/sim/halbschattengebiet.test.ts`,
`src/render/finsternisgebiet.test.ts`; erweitert: `src/render/shadows.test.ts`, `src/render/bodies.test.ts`.

Nach der Nacharbeit der Schlussprüfung (`e331a08`): **6142 Tests in 165 Dateien** (+3), Hauptchunk `index-BtJccSlf.js` **1 630,86 kB**
(+0,48 kB gegenüber `c938df2`); `npx tsc -b --noEmit`, `npm run lint`, `npm test` und `npm run build` ohne Meldung bzw. grün.

Gegenüber `master` (`82a9107`, v0.8.0, 5845 Tests, 1 592,53 kB) sind es +268 Tests und +33,32 kB. Frische Durchläufe
am Ende dieser Sichtprüfung (02.10.2026): `npx tsc -b --noEmit` ohne Meldung (Ausgang 0), `npm run lint` ohne Meldung
(Ausgang 0), `npm test` (163 Dateien, 6113 Tests, alle grün, mit der Behebung von §7 Nr. 1 und 2), `npm run build` (Ausgang 0,
Hauptchunk `index-Cng4Z2QI.js` 1 625,85 kB). Die Frageschwelle für den Hauptchunk (+50 kB gegenüber 1 592,53 kB) ist nicht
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

**Kernschatten und Zentrallinie am Maximum, erste Messung mit grauer Messerde** (Berichtigung: Textur und Emission waren ersetzt, das Fülllicht fehlte; die Aussage, der Kernschatten sei sichtbar, galt nur für dieses Graumaterial, nicht für das Standardbild, siehe „Nachtrag“ unten und §7 Nr. 7). Zeit auf 10:06:32 UTC, Maximum nach `groessteFinsternis`, JD 2461619,92121,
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
| Kinostart (Taste C) | `null` | `false` | eigener | Modus `cinema`; zuerst gemessen: nach Kinoende Abstand 22 299 km innerhalb der dargestellten Erdkugel (Radius 318 550 km), siehe §7 Nr. 1; **nach der Behebung (Wiederholung, Kinostart und -ende per `startCinema`/`stopCinema`, Zustand 300 ms danach): Modus `attached`, Abstand 2 548 400 km, außerhalb** |
| Ansicht laden | `null` | `false` | eigener | Ansicht ohne Ereignisabstand: Abstand 2 548 400 km, außerhalb |

Die Kontrolle ohne Ereignis (Kinostart und -ende) lässt den Abstand bei 2 548 400 km; der Abstand 22 299 km nach dem
Kinoende stammte also aus der Ereignisansicht. Einzig dieser Weg verfehlte die Erwartung „Kamera außerhalb der Erdkugel“.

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

**Hinweiszeile im Kompaktmodus** (Kontext 412×915, Skalierung 3, `isMobile`, `hasTouch`, Seite im Vordergrund, Start
`sofi-2027-08-02`): Die Zeile hat `w-max` mit Obergrenze Fensterbreite minus 1,5 rem und steht im Kompaktmodus unter den
runden Knöpfen. Gemessen: Hinweis x 20,6 bis 391,4, y 68 bis 98 (Text „Totale Sonnenfinsternis · 02.08.2027, 10:06 (UTC)“ und
Knopf „Beenden (Esc)“ in einer Zeile); Knopf ◐ x 304 bis 348, y 12 bis 56; Hilfeknopf x 356 bis 400, y 12 bis 56; Überlappung
mit beiden Knöpfen 0 (12 px Abstand unter den Knöpfen). Vorher war die Zeile auf rund 206 px Breite begrenzt, brach um
und berührte den Knopf ◐.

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

**Nachtrag „Schatten und Finsternisgebiet“** (alle Aufnahmen mit Standardeinstellungen und normaler Erdtextur, Qualität hoch, Fenster
1280×800, `devicePixelRatio` 1, Oberfläche ausgeblendet, Uhr per `setState` auf jd gesetzt und angehalten, Aufnahmen für Differenzen in
derselben Ladung nach Einschwingen der Kamera, Maus ruhig; Pixelwerte aus Playwright-Screenshots mit Python):

*Kernschatten am Maximum 02.08.2027* (jd 2461619,92121): Aufnahme A Standard, B Fülllicht 0 (nur zur Lage der Kernzone), C Standard 2 h
später mit derselben Kamera. Kontrollbild A gegen A: 0 abweichende Pixel.

| Messung | Ergebnis |
|---|---|
| Kernzone in B (Summe RGB ≤ 6), Schwerpunkt | (640,78; 399,41) px, 270 Pixel; Zentralpunkt (639,74; 399,17) px; Abstand **26,6 km** (24,9 km je Pixel) |
| Mittel der Pixel im 100-km-Umkreis des Schwerpunkts (50 Pixel), Summe RGB | A 0,22, C 698,9: Verhältnis **0,03 %** (Soll ≤ 15 %) |
| Umkreis 9,2 Pixel (rund 230 km, 265 Pixel) | A 15,0, C 682,9: **2,2 %** |
| Farbe der Kernzone | A (0,1; 0,08; 0,04), C (239,3; 233,5; 226,1) |

Mit der Messart der Behebung (Fenster 7 × 6 Pixel am Zentralpunkt) waren es 1,1 % (vor der Änderung 75 %).

*Gebiet, Ablauf 02.08.2027 vollständig (rund 60 s), Zustand am Haltepunkt* (jd 2461620,0334): Schalter `ui.zentrallinie` aus und nach
6 s wieder an (Gebiet neu gesammelt).

| Messung | Ergebnis |
|---|---|
| Kontrollbild an gegen an (zwei Aufnahmen) | **0** abweichende Pixel; erste Aufnahme gegen die nach dem Aus- und Einschalten: 4 Pixel (Aufbau noch nicht ganz abgeschlossen) |
| Gebiet an gegen aus | 142 999 abweichende Pixel (Rahmen x 418 bis 895, y 174 bis 565) |
| Randlinie | 3 786 Pixel mit Linienfarbe (Rot minus Blau über 70, einschließlich der Zentrallinie); Farbe im Bild (229; 207; 135) nach Tonwertabbildung |
| Helligkeit im Gebiet gegen außerhalb gleicher Orte (abgedunkelte Pixel ohne Randnähe, 120 358 Pixel) | **0,90** im Median der Summe der Bildwerte (p10 0,89, p90 0,98); linear zurückgerechnet **0,84** (vor der Tonwertabbildung 0,8) |
| Orte in Bildkoordinaten (5 × 5 Pixel, Summe RGB an gegen aus) | Luxor (808; 318) 0,945, Madrid (630; 311) 0,958, Nairobi (868; 434) 0,934: abgedunkelt; Longyearbyen (594; 166) 1,000, Johannesburg (839; 551) 1,000: 0 abweichende Pixel |
| Datumsgrenze (Kamera so gedreht, dass der Meridian 180° von −85° bis 85° Breite im Bild liegt, 170 Punkte projiziert) | 0 abweichende Pixel in 4 px Umkreis um den Meridian; im ganzen Bild 3 gelbe Pixel, 90 px entfernt. Das Gebiet dieses Ereignisses liegt nicht an der Datumsgrenze; die Naht prüft deshalb zusätzlich das Polgebiet (nächste Zeile) |

*Pol und partielle Finsternis:*

| Fall | Ergebnis |
|---|---|
| `sofi-2026-08-12` am Ablaufende, Kamera auf den Nordpol (Pol bei (524; 442) px) | Kontrolle 0 Pixel; Gebiet 139 618 Pixel, in einem Stück um den Pol und über alle Längen, auch der Punkt 80° N, 180° (480; 459) liegt innen; Verhältnis innen/außen am Pol im Median 0,973 (helles Eis und Wolken, dort drückt die Tonwertabbildung), Streuung auf Kreisen um den Pol 0,003 (15 px), 0,006 (30 px); keine Sternform, keine Naht; die Kontur hat einen einzigen Knick bei (480; 368), wo Kegelrand und Horizont aufeinandertreffen |
| `sofi-2029-01-14` (erster rein partieller Eintrag) am Ablaufende | Kontrolle 0 Pixel; Gebiet vorhanden: 70 296 Pixel, Verhältnis 0,88, Randlinie 2 018 gelbe Pixel; `ui.zentrallinie` ist auch bei partiellen Finsternissen an |

*Rücksprung und Verlassen* (02.08.2027):

| Messung | Ergebnis |
|---|---|
| Zeit nach 40 s um 1 h zurückgesetzt, während sie läuft: Bilder in 4,1 s | 245 Bilder (rund 60 Bilder/s), **längstes Bild 23,5 ms** (Ziel ≤ 50 ms); weitere Spitzen 22,0 / 20,7 / 18,9 / 18,6 ms |
| Gebiet danach kleiner | vorher 157 605 abweichende Pixel (jd 2461619,959), nach dem Rücksprung 140 167 (jd 2461619,932) |
| Esc, danach Zeit auf jd 2461619,932 und Kamera auf 1,1 Mio. km, verglichen mit frischer Ladung ohne Ereignis, gleiche Zeit und Kamera | Auf der Erdscheibe außerhalb von 110 Pixeln um den Kernschatten höchstens 3 von 765 (Summe der Kanalunterschiede; Kontrolle derselben Ladung höchstens 2), also keine Abdunklung (80 % wären rund 40 und mehr); im Kernschatten selbst siehe §7 Nr. 9 |
| Neustart über die Karte („Ansehen“ bei `sofi-2029-01-14`, während das Gebiet von 02.08.2027 gesammelt war) | beim Start am Beginn des Fensters (jd 2462151,125) **0** abweichende Pixel Gebiet an gegen aus; nichts vom alten Gebiet bleibt stehen |

*Mondfinsternis und Nachtseite:* Mondfinsternis 03.03.2026 (jd 2461102,98168): Mondscheibe, innere 90 % (Radius 214,45 Pixel), am
Maximum **9,45** von 255 (Soll 9,6 ± 1,5), 3 h später 87,97, Himmel 7,85. Erde am 15.08.2027 12:00 UTC (jd 2461633,0; Kamera um 1,9 rad
gedreht: Tag links, Nachtseite rechts): `ui.zentrallinie` an gegen aus, an gegen erneut an, Kontrolle: jeweils **0** abweichende
Pixel (kein Gebiet, Nachtseite unverändert). Eine erste Aufnahme unmittelbar nach dem Zeitsprung hatte 175 830 Pixel Kontrollunterschied,
weil die Kamera noch einschwang; nach 8 s Wartezeit waren es 0.

*Bildrate:* rAF-Zähler, die ersten 5 s des Ablaufs 02.08.2027 bei 1280×800: **300 Bilder in 5 s (60,0 Bilder/s)**, längstes Bild 45,9 ms
(Start, das Gebiet beginnt sich aufzubauen); Vergleich Etappe 3 davor: 60,1 und 60,0 Bilder/s.

*Nachmessung nach der Nacharbeit* (`e331a08`; Standardeinstellungen, 1280×800, Kamera nach 7 s Einschwingen, Differenzen in derselben Ladung):
Kernzone am Maximum 02.08.2027 gegen +2 h: im 100-km-Umkreis (Radius 4 Pixel) 0,03 % und 3,2 % je nach Mittelpunkt (Schwerpunkt 640,8; 399,4
bzw. Zentralpunkt 639,7; 399,2), im Umkreis 9,2 Pixel 2,6 % (Soll ≤ 15 %); Kontrolle 0 Pixel. Mondfinsternis 03.03.2026: Mondscheibe am
Maximum **9,65** (Soll 9,6 ± 1,5), 3 h später 86,5. Nachtseite der Erde am Maximum (Kamera um π gedreht, Nachtseite im Bild, sonst
unverändert): Vergleichsbild eine Sternzeit-Periode später (Mond weit vom Schatten, gleiche Erdlage) gegen das Maximum: im Umkreis
120 Pixel um die Mitte (dort liegt der Gegenpunkt) 0 Pixel über 6 (größter Unterschied 1), bis 200 Pixel 1 069 Pixel, alle am Namen
„Merkur“ (nur dessen Beschriftung wanderte); also kein dunkler Fleck. Maximum gegen +3 h mit gedrehter Erde ist als Vergleich ungeeignet
(die Erde dreht 45°). Kontrolle Maximum gegen Maximum 68 Pixel (Beschriftungen). *Rückwärtslauf* (Ablaufende 02.08.2027, Uhr 30 Bilder lang um
je 1 min zurück, per `setState`): Bildzeiten 12,8 bis 19,0 ms (längstes Bild **19,0 ms**, rund 60 Bilder/s), das Gebiet blieb stehen und ist
gleich dem exakt neu gerechneten (Gebiet aus und an) mit 0 abweichenden Pixeln; Kontrolle 0.

*Randlinie in der Nahsicht* (Kameraabstand 11 000 km vom Erdmittelpunkt, Südrand über dem Atlantik, Ablaufende): Rand und Linie glatt, keine
Unterbrechung; die senkrechte Linienbreite beträgt im Median 2,5 Pixel (p95 3,6 Pixel; die Messung stört an steilen Stellen die
Neigungsschätzung, der Vierfach-Ausschnitt zeigt eine gleichmäßige Linie von rund 3 Pixeln ohne Ausfransen). Bei 8 283 km (1,3 Erdradien
vom Mittelpunkt) liegt die Kamera fast auf der Oberfläche, der Rand ist dort nur am Bildrand zu sehen und ebenfalls sauber.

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

**Berichtigung nach dem Nachtrag:** Die oben genannte Beobachtung „Linie endet am Schatten“ und die Kernschattenmessung (§3, graue
Messerde) beschrieben den Schatten an einem Graumaterial ohne Fülllicht. Im Standardbild war der Kernschatten zunächst nicht zu sehen
(Kernzone 75 % der Helligkeit 2 h später). Nach der Behebung ist er deutlich: Kernzone 0,03 % (100-km-Umkreis) gegen 2 h später; im
Bild des Rücksprungs (jd 2461619,932) steht ein dunkler Fleck über Rotem Meer und Nordostafrika (§3, Nachtrag). Die Sichtprüfung des
Nachtrags betrachtete: den Kernschatten am Maximum, das abgedunkelte Gebiet mit gelber Randlinie am Ablaufende (Europa bis Südafrika,
Rand über dem Atlantik), das Polgebiet der Finsternis 12.08.2026 (geschlossene Fläche um den Pol), das Gebiet der partiellen
Finsternis 14.01.2029 (Rand schneidet den Erdrand), den Mond am Maximum und die Erde ohne Finsternis (Tag links, Nacht rechts). Screenshots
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
| Desktop: Während der Finsternis auf Kino (Taste C) und zurück: Beim Rückweg steht die Kamera wieder vor der Erde im eigenen Maßstab, nicht in der Erdkugel (§7 Nr. 1) | |
| A55 (Kompaktmodus): Hinweiszeile lesbar, verdeckt keine Knöpfe | |
| Desktop: Webseite `/ereignisse/de/` und `/en/` (Vorschau nach dem Build): Liste, Quellenangabe, Sprachwechsel; ein Klick auf „In Orrery ansehen“ startet die Finsternis in der App | |
| Desktop: Deep Link `#event=sofi-2026-08-12&lang=en` in einem neuen Tab startet die Finsternis auf Englisch ohne die Info-Karte | |
| Desktop: Kernschatten am Maximum 02.08.2027 (Zeit 10:06 UTC einstellen) ist mit den Standardeinstellungen deutlich als dunkler Fleck zu sehen und wandert beim Ablauf mit | |
| Desktop: Finsternisgebiet nach dem Ablauf abgedunkelt mit Randlinie in der Farbe der Zentrallinie; es dreht mit der Erde; die Abdunklung (80 %) und die Linienbreite (rund 3 Pixel) sind angemessen | |
| A55: Ereignisansicht einer Sonnenfinsternis ruckelt nicht (Gebietsrechnung je Minute, Start) | |
| Desktop: Gebiet verschwindet beim Verlassen (Esc, Knopf „Beenden“); ein neuer Start einer anderen Finsternis beginnt ohne Gebiet; Zurückdrehen der Zeit baut das Gebiet kleiner neu auf, ohne Ruckeln | |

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
13. **Befunde der Sichtprüfung zunächst nicht im Code behoben:** Abstand nach Kino (§7 Nr. 1) und gespeicherte Sitzung
    (§7 Nr. 2) gingen als Frage an Jens. Nach der Schlussprüfung sind beide behoben (siehe §7 Nr. 1 und 2); die frühere
    Frage entfällt.
14. **Zeitrate bleibt nach dem Verlassen stehen:** Die Ereignisansicht hinterlässt ihre Zeitraffer-Rate (rund
    0,002 bis 0,01 Tage/s); der Entwurf §7.3 sagt „Zeit bleibt, wo sie ist“. Falls falsch: Der Nutzer sieht den Zeitraffer
    mit dieser Rate weiterlaufen; als Frage in §8.
15. **Ausnahme „=“ in der Verweisprüfung bleibt** (siehe Nr. 11): App-Deep-Links mit „=“ prüft sie nur im Pfadteil.

Aus dem Nachtrag „Schatten und Finsternisgebiet“ (Planung):

16. **Dämpfung des Fülllichts über die Kernschattenfarbe:** Monde ohne eigenen Eintrag `appearance.umbra` bekommen die
    Kernschattenfarbe Schwarz statt Weiß (kein Streulicht, keine Atmosphäre); `fuellFarbe *= mix(1, farbe, 1 − f)` wird so zu
    `fuellFarbe *= f`. Planeten als Schattenwerfer (Erde mit Blutmondfarbe, Riesenplaneten) bleiben unverändert. Nebenwirkung, gewollt
    und physikalisch richtig: Schatten der Galileischen Monde auf Jupiter werden ebenfalls dunkler (§8 Nr. 5). Die Messung vor der
    Änderung bestätigte die Ursache.
17. **Gebiet = Halbschattenkegel trifft die Oberfläche bei Tag:** Zelle im Gebiet, wenn zu einer Rasterminute ihr Ellipsoidpunkt im
    Halbschattenkegel liegt (Kegel wie `halbschattenUeberschuss`, Mond mit Lichtlaufzeit) und die Sonne über dem Horizont der
    Ellipsoidnormale steht; Zeitraum vom Beginn des Halbschattenfensters bis zur Uhrzeit.
18. **Raster und Abbildung:** 512 × 256 Zellen, Zeile j ↔ geodätische Breite −90° + (j + 0,5)·180°/256 (Zeile 0 = Süden), Spalte i ↔ Länge
    −180° + (i + 0,5)·360°/512; der Shader rechnet Breite und Länge wie `lokalePunktposition`, so liegen Gebiet und Zentrallinie
    deckungsgleich.
19. **Zeitbudget:** Je Bild höchstens 4 ms Gebietsrechnung (mindestens eine Minute); nach einem Rücksprung baut sich das Gebiet über
    mehrere Bilder neu auf.

Aus der Umsetzung des Nachtrags:

20. **Eigener Arbeitsordner je Plan:** Das Ledger des Nachtrags liegt in einem eigenen Ordner statt im Ledger der Etappe; falls falsch:
    Rulings an zwei Orten suchen.
21. **Suche nach Neumond in drei Teilfenstern:** `sonnenfinsternisMoeglich` gilt nur für Fenster bis vier Stunden; `neumondNah` prüft jd ± 0,25 d
    deshalb in drei Teilfenstern zu je vier Stunden. Die Semantik (± 0,25 d) bleibt; falls falsch: kleiner Mehraufwand je Prüfung.
22. **Glatter Rand über ein Abstandsfeld statt Binärmaske:** `markiereHalbschatten` schreibt je Zelle max(alt, 128 + 127·clamp(m / L)), m =
    vorzeichenbehafteter Abstand zum Rand in km, L ≈ 160 km; „im Gebiet“ heißt ≥ 128; der Shader nimmt die 0,5-Kontur der bilinear
    gefilterten Textur. Die Binärmaske ergab sichtbare Treppen im 80-km-Raster. Falls falsch: etwas mehr Rechenaufwand, die Maske hat
    Werte 0 bis 255 statt 0/1.
23. **Messhilfen der Sichtprüfung des Nachtrags:** Kamera für Datumsgrenze und Pol über `setState` auf `camera` gedreht, ohne Ziel oder
    Modus zu ändern; Gebiet an/aus über den Schalter `ui.zentrallinie`; die Esc-Prüfung vergleicht mit einer frischen Ladung ohne
    Ereignis; kein Eingriff in den Quelltext. Falls falsch: keine Wirkung auf den Code.

Aus der Nacharbeit der Schlussprüfung:

24. **Rückschritt-Toleranz 60 Minuten:** Kleine Rückschritte der Uhr lassen das Gebiet stehen („bisher gesehen“ plus kleine Vorschau); erst
    ein Rücksprung um mehr als 61 Minuten leert und baut neu auf. Falls falsch: Nach kleinem Zurückspulen zeigt das Gebiet bis zu 60 Minuten
    zu viel. Der Rücksprungtest springt deshalb um 90 statt 60 Minuten.
25. **Fülllicht nur auf der Tagseite dämpfen:** Tagfaktor `smoothstep(-0.05, 0.05, dot(Normale, Sonnenrichtung))` im Weltraum (Normale aus dem
    Sichtraum zurückgedreht); das Fülllicht ist eine Darstellungshilfe der Nachtseite, die dort kein Sonnenlicht bekommt. Der Erdschatten
    auf dem Mond (sichtbare Seite ist die Tagseite) bleibt gleich. Falls falsch: Der Schatten reicht am Terminator minimal weniger tief.
26. **Erstaufruf unbudgetiert:** `groessteFinsternis` und `halbschattenFenster` rechnen einmal je Ereignis ohne Zeitbudget (45,9 ms beim
    Start); die A55-Handprüfung (§5) entscheidet. Falls falsch: ein Ruckler beim Start.

## 7. Unschärfen

**Befunde der Sichtprüfung**

1. **Kinoende nach der Ereignisansicht (behoben):** Die Ereignisansicht legt `camera.distance` auf 22 298,5 km (3,5 Erdradien
   im echten Maßstab). Ursache war die Sicherung der Kamera in `startCinema` (`src/ui/cinemaControl.ts`): Sie nahm den
   Echtabstand mit, bevor `setCamera({ mode: 'cinema' })` die Ansicht beendete, und `stopCinema` stellte diese Kamera im
   eigenen Maßstab wieder her (22 299 km gegen 318 550 km Erdradius im Schaubild, die Kamera in der Erde). Dasselbe galt für
   die Modus-Knöpfe im Kamerapanel (`setCamera` beendete die Ansicht und ließ den Abstand stehen). Behoben mit dem Helfer
   `kameraOhneEreignis` in `src/store/index.ts` (Fokusabstand des eigenen Maßstabs, solange die Ansicht läuft): `startCinema`
   sichert damit die Kamera, `setCamera` setzt beim Beenden ohne eigenen Abstand den Fokusabstand, `beendeEreignis` und die
   Kamerafahrt (`fahreZu`) nutzen ihn ebenfalls. Taste G (`himmelStarten` über `setCamera`) und Körperwechsel laufen über
   dieselben Wege; Flugstart und Ansicht laden sind nicht betroffen (der Flug schiebt die Lage per `mindesthoehe` aus den
   Körpern, die geladene Ansicht bringt ihre eigene Kamera mit). Messung nach der Behebung: §3, „Verlassen“.
2. **Gespeicherte Sitzung, Ansicht und Link (behoben):** `ui.ereignis` ist flüchtig, `camera.distance` war es nicht. Sitzung,
   „Ansicht speichern“ und Teilen-Link laufen über `toShareable` und trugen den Echtabstand mit (Kamera in der Erde bei der
   nächsten Ladung, in der geladenen Ansicht und beim Link-Empfänger). `toShareable` normalisiert die Kamera jetzt mit
   `kameraOhneEreignis` (`src/store/serialize.ts`); Tests je Weg in `src/ui/ereignisse/ablauf.test.ts`, `src/store/serialize.test.ts`
   und `src/ui/panels/CameraPanel.test.tsx`.
3. **Kernzonen-Schwerpunkt 36 km statt rund 20 km** vom Zentralpunkt (§3): Pixelgröße 24,9 km, Richtung wie die
   Kugel-gegen-Ellipsoid-Verschiebung; mit der Messung der Etappe 2 nur im Rahmen von rund 1 px vergleichbar.
4. **Kamera folgt nach einem Zeitsprung verzögert:** Wer in der Ereignisansicht das Datum von Hand weit verstellt, sieht das
   Ziel rund eine Sekunde seitlich versetzt, bis die Kamera aufgeholt hat. Das ist das Verhalten der angehängten Kamera, in
   der Ereignisansicht nicht eigens behandelt.
5. **Hinweiszeile bei ausgeblendeter Oberfläche:** Sie bleibt stehen (Esc und Beenden-Knopf sind so erreichbar);
   Beschriftungen und Bahnen bleiben, wenn man sie nicht selbst abschaltet.
6. **Kompaktmodus:** Am Handy (412×915) wurden Knopf, Karte und Hinweiszeile gemessen; Hinweiszeile und Ablauf am A55 gehören
   zur Handprüfung (§5).
7. **Kernschatten mit Standardeinstellungen zunächst nicht sichtbar; die erste Sichtprüfung maß mit grauem Material und ohne
   Fülllicht (behoben):** Der Mond trug als Schattenwerfer die Kernschattenfarbe Weiß; das Fülllicht (Emission mit Tagtextur) blieb
   dadurch im Mondschatten ungedämpft. Ursache bestätigt am Messbild: Kernzone 75 % der Helligkeit 2 h später, bei abgeschaltetem Fülllicht
   dagegen schwarz. Behoben mit der Kernschattenfarbe Schwarz für Monde ohne eigenen Eintrag (§6 Nr. 16); Kernzone danach 1,1 % (Fenster 7 × 6 Pixel) bzw. 0,03 % (100-km-Umkreis),
   Mondfinsternis unverändert (9,45 von 255). Die Aussagen „Kernschatten sichtbar“ in §3, §4 und §5 galten dem Graumaterial und sind
   dort berichtigt.
8. **Abdunklung 80 % im Bild:** nach Tonwertabbildung und Kodierung nur 0,90 (Summe der Bildwerte), linear 0,84; an hellen Stellen
   (Eis, Wolken) 0,97. Sichtbar, aber dezent; Stärke und Linienbreite sind eine Frage an Jens (§8 Nr. 4).
9. **Kernschatten nach Esc und in einer frischen Ladung:** Dieselbe Zeit und Kamera ohne Ereignis lieferten im Kernschatten (Umkreis 110
   Pixel) einzelne abweichende Pixel (bis 114 von 765). Kontrollmessung nach der Nacharbeit (Abstand 1,1 Mio. km, Kamera angehängt an die
   Erde, Zeit angehalten): zwei frische Ladungen gegeneinander 0 abweichende Pixel; eine Ladung mit Ereignis und Esc gegen eine frische
   Ladung 75 Pixel über 6 (größter Unterschied 377), über das ganze Bild verteilt (x 10 bis 1 266), nicht an der Kernzone. Im Code bleibt
   nach dem Verlassen kein Gebietsrest (die Maske wird geleert, `uGebietAktiv` ist 0); wahrscheinlich liegen die Reste am Einschwingen der
   Kamera, am Maßstabswechsel oder an der Texturstufe. Nicht weiter verfolgt.
10. **Beschriftungen liegen auf der Erdscheibe:** In der Ereignisansicht liegen die Namen anderer Körper („Pluto“, „Uranus“, „Saturn“)
    über der Erde, weil die Beschriftungen ohne Verdeckung gezeichnet werden (vorbestehend, nicht behoben).
11. **Knick in der Gebietskontur am Pol:** Bei der Finsternis 12.08.2026 trifft der Kegelrand an einer Stelle den Horizontrand
    (Sonne am Horizont); dort hat die Kontur einen Knick. Physikalisch zu erwarten, kein Artefakt.
12. **Datumsgrenze:** Das Gebiet des Ablaufs 02.08.2027 erreicht die Datumsgrenze nicht; die Nahtfreiheit ist am Polgebiet
    gemessen (Fläche über alle Längen ohne Sprung), nicht an einer Randlinie auf 180°.
13. **Deep Link bei geöffneter Seite:** `#event=` auf einer schon geöffneten Seite wirkt ohne Neuladen nicht (kein `hashchange`);
    betrifft alle Deep Links und ist nicht neu. Die Messungen laden deshalb vorher `about:blank`.
14. **Kamera folgt verzögert:** Nach Zeitsprung und Drehung schwingt die Kamera mehrere Sekunden ein; Kontrollbilder gelingen erst
    danach (Wartezeiten 5 bis 8 s), vorher abweichende Pixel in Hunderttausenden.
15. **Minor aus der Prüfung des Nachtrags:** Eine lange Kommentarzeile in `src/sim/halbschattengebiet.ts`; der Rand liegt bei 127,5 von
    255 (rund −0,6 km); 8-Bit-Abstandsfeld, in der Nahsicht kein Ausfransen; `halbschattenFenster(...)!` im Test ohne Meldung;
    Polzeilen ohne eigenen Test; der Blutmondtest ist grob. (Die lange Kommentarzeile ist umbrochen, § 1.)

16. **Planeten ohne `umbra`-Eintrag (vorbestehend):** Planeten als Schattenwerfer dämpfen das Fülllicht nicht; ein Mond im Schatten seines Planeten (etwa Io in Jupiters Schatten) bleibt durch das Fülllicht sichtbar. Nicht Teil des Nachtrags.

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

1. **Hauptchunk:** 1 630,86 kB (gzip 453,54 kB), +5,01 kB durch den Nachtrag, +38,33 kB gegenüber v0.8.0 (1 592,53 kB). Die
   Frageschwelle (+50 kB) ist nicht erreicht; Ereignisdaten, Karte und Gebietsrechnung liegen im Hauptchunk. Soll das so bleiben? Mein
   Vorschlag: ja; Nachladen lohnt erst ab der Schwelle.
2. **Handprüfung** (§5): Desktop und A55, einschließlich der Webseite in der Vorschau und der drei neuen Zeilen zu Kernschatten und
   Gebiet. Die Zentrallinie aus Etappe 2 lässt sich jetzt ohne Konsole prüfen.
3. **Zeitrate nach dem Verlassen:** Die Ereignisansicht hinterlässt ihre Zeitraffer-Rate (rund 0,002 bis 0,01 Tage/s); der
   Entwurf §7.3 sagt „Zeit bleibt, wo sie ist“, deshalb bleibt sie. Soll sie stattdessen auf die Rate vor dem Ereignis
   zurück? Mein Vorschlag: so lassen.
4. **Abdunklung und Linie des Gebiets:** Die Abdunklung auf 80 % wirkt im Bild als 0,90 (Kodierwerte; linear 0,84), die Randlinie ist rund 3
   Pixel breit in der Farbe der Zentrallinie. Ist das genug „etwas abdunkeln“, oder soll das Gebiet stärker (etwa 70 %) abgedunkelt
   oder die Linie dünner/dicker werden? Mein Vorschlag: so lassen und nach der Handprüfung entscheiden; es ist ein Zahlenwert im Shader
   und die Linienbreite eine Konstante.
5. **Nebenwirkung auf Jupitermond-Schatten:** Durch die Kernschattenfarbe Schwarz sind auch die Schatten der Galileischen Monde auf Jupiter
   dunkler (physikalisch richtig, kein Streulicht). Das Aussehen dieser Szenen ist nicht gemessen; soll es in der Handprüfung angesehen
   werden? Mein Vorschlag: ja, bei der Szene mit Jupitermond-Schatten.
6. **Weiteres Vorgehen:** Etappe 4 (Nachführung der fachgeprüften Texte) nur nach Freigabe; Merge, Push und Deploy
   ebenfalls erst nach deinem Ja. Der Webspace trägt den Stand von `8a9e0ec`, also ohne v0.8.0 und ohne `/ereignisse/`.

**Auswirkung auf jensfricke.com:** Der Nachtrag (Schatten und Finsternisgebiet) ändert nur die Darstellung und hat keine eigene
Auswirkung; für die Etappe insgesamt gilt: Sie hat Auswirkungen, die im Domains-Projekt nachzuziehen sind (eigene Sitzung,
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

## Entscheidungen (02.10.2026)

Jens hat die Entscheidung über die Fragen 1 und 3 bis 5 übertragen.

1. **Hauptchunk (Frage 1):** bleibt, wie er ist. Ereignisdaten, Karte und Gebietsrechnung liegen weiter im Hauptchunk;
   Nachladen lohnt erst ab der Frageschwelle (+50 kB gegenüber 1 592,53 kB).
2. **Handprüfung (Frage 2):** wird mit der Gesamtabnahme der Finsternisse (Etappe 5) nachgeholt, zusammen mit der
   Zentrallinie aus Etappe 2; die Zeilen in §5 bleiben bis dahin offen.
3. **Zeitrate nach dem Verlassen (Frage 3):** bleibt. Der Entwurf §7.3 lässt die Zeit, wo sie ist; wer die Ansicht
   verlässt, sieht die Finsternis langsam weiterlaufen und kann die Rate wie gewohnt im Zeitpanel ändern. Eine
   zurückgesetzte Rate würde dagegen eine vorher angehaltene oder schnelle Uhr unerwartet anspringen lassen.
4. **Abdunklung und Randlinie (Frage 4):** bleiben bei 80 % und rund 3 Pixeln. Die Handprüfung in Etappe 5 kann sie noch
   ändern (ein Zahlenwert im Shader, eine Konstante).
5. **Jupitermond-Schatten (Frage 5):** ja, wird angesehen. Eine Zeile kommt in die Handprüfung der Gesamtabnahme
   (Szene „Galileisches Schattenspiel“: Schatten der Monde auf Jupiter dunkel, ohne Streulicht, Rand nicht ausgefranst).
6. **Weiteres Vorgehen (Frage 6):** Etappe 4 (Nachführung der fachgeprüften Texte) ist freigegeben (Jens, 02.10.2026).
   Merge, Push und Deploy folgen erst nach Etappe 5 und Jens' Ja.
