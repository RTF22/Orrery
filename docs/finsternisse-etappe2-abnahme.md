# Abnahme Finsternisse, Etappe 2: Sonnenfinsternis-Geometrie

## 1. Umfang und Commits

Entwurf `docs/superpowers/specs/2026-10-02-finsternisse-design.md` (02.10.2026), Plan
`docs/superpowers/plans/2026-10-02-finsternisse-etappe2.md`. Die zweite Etappe macht die Sonnenfinsternis berechenbar:
Die Erde läuft auf der gekürzten VSOP87-Bahn statt auf Näherungselementen (Erdmittelpunkt, rund 1″), der Erdpol folgt
der Präzession, die Lichtlaufzeit zwischen Schattenwerfer und Empfänger geht in Rechnung und Darstellung ein, und
`sim/sonnenfinsternis.ts` liefert Schattenachse, Zentralpunkt, größte Finsternis, Halbschattenfenster und Zentrallinie.
Die Zentrallinie ist als Linie auf dem Erdnetz sichtbar; ein Schalter in der Oberfläche folgt in der nächsten Etappe,
bis dahin schaltet man sie über den Store (`ui.zentrallinie`, flüchtig). Commits auf dem Branch `finsternisse`
(Abzweig von `master` `82a9107`; Etappe 1 liegt davor):

| Commit | Inhalt |
|---|---|
| `c341e17` | Plan der Etappe, Nachtrag im Entwurf |
| `d56f785` | Erde nach VSOP87 (gekürzte Tafel nach Meeus, Anhang III, 195 Glieder) statt Näherungselementen; `sim/praezession.ts` aus `sim/mond.ts` herausgelöst; Fixture Erde gegen Horizons; `schwerpunktMit` bleibt als Mechanismus, die Erde nutzt ihn nicht mehr |
| `b61cc18` | Erdpol mit Präzession in Rechnung und Darstellung (`erdAchsenEkliptik`, `inErdfest`, `erdQuaternion`), geodätische Breite |
| `d8704eb`, `a471a65`, `1755390` | Fixture-Beschreibung ohne Verweise auf Arbeitsdokumente, Quellverweise berichtigt |
| `2952baa` | Lichtlaufzeit zwischen Schattenwerfer und Empfänger (`lichtlaufzeitTage`, Mondfinsternissuche, Kugel-Okkluder im Renderer) |
| `1cda0f4` | Sonnenfinsternis-Geometrie: Schattenachse, Zentralpunkt, größte Finsternis, Halbschattenfenster, Zentrallinie; Fixture mit acht Kanonfällen |
| `f86f37e` | Zentrallinie auf der Erde (`render/zentrallinie.ts`), flüchtiges Feld `ui.zentrallinie` |
| `8dab083` | Protokoll: Sichtprüfung und Messwerte |
| `f0c83ce`, `6f9d29c`, `d40dc49` (Überarbeitung nach der Prüfung des Gesamtstands) | Zentrallinie: Rahmen einmal je Zeitpunkt, Schnellabweisung, Minutenspeicher; engere Prüfschranken; berichtigte Kommentare; dieses Protokoll berichtigt |

Keine neue Abhängigkeit, keine neuen Browser-Speicherschlüssel, keine Anfragen an fremde Server zur Laufzeit, keine
neuen Browserfunktionen. Alle Commits sind von Jens Fricke; die Wort- und Trailerkontrolle der lokalen Projektanleitung
ergab bei jedem Commit 0.

## 2. Tests

| Größe | Vorher (Etappe 1, `0b26189`) | Nachher (`6f9d29c`) |
|---|---:|---:|
| Tests | 5949 (153 Dateien) | 5993 (157 Dateien, +44) |
| Hauptchunk | 1 599,22 kB | 1 607,19 kB (+7,97 kB, gzip 446,73 kB) |

Gegenüber `master` (`82a9107`, 5845 Tests, 1 592,53 kB) sind es +148 Tests und +14,66 kB. Frische Durchläufe nach der
Überarbeitung: `npx tsc -b --noEmit` ohne Meldung, `npm run lint` ohne Meldung, `npm test` (157 Dateien, 5993 Tests, alle
grün), `npm run build`. Die Frageschwelle für den Hauptchunk (+50 kB gegenüber 1 592,53 kB) ist nicht erreicht.

**Neue Testdateien:**

- `src/sim/erde-vsop.test.ts`: Meeus Beispiel 25.b, 25 Punkte 1900–2044 gegen Horizons.
- `src/sim/praezession.test.ts`: die beiden Präzessionstests, aus `mond.test.ts` verschoben.
- `src/sim/sonnenfinsternis.test.ts`: 18 Tests (acht Kanonfälle, Neumond ohne Finsternis, Halbschattenfenster 2027,
  Zentrallinie, Näherung fern jeder Finsternis, Schnellabweisung).
- `src/render/zentrallinie.test.ts`: `lokalePunktposition`, Aufbau und Neuberechnung der Linie, Minutenspeicher gegen
  die vollständige Rechnung, Lage der Linie gegen den Schnitt der Schattenachse mit der Erdkugel (unter 30 km).

**Erweiterte Dateien:** `src/sim/erde.test.ts` (Pol des Datums, geodätische Breite, zwölf Subsolarpunkte gegen Horizons
mit engeren Schranken), `src/render/erdausrichtung.test.ts`, `src/sim/time.test.ts` (Lichtlaufzeit),
`src/sim/finsternis.test.ts`, `src/render/bodies.test.ts` (verzögerte Okkluder), `src/store/pruefer.test.ts` und
`src/store/serialize.test.ts` (flüchtiges Feld erscheint in keiner Sitzung, Ansicht und keinem Link).

**Umgestellte Tests und Grund:**

- `src/sim/orbit.test.ts`: Der Block „Erde aus dem Erde-Mond-Schwerpunkt“ prüft den Mechanismus `schwerpunktMit` jetzt mit
  eigenen Testkörpern, weil die Erde ihn nicht mehr nutzt.
- `src/sim/__fixtures__/horizons.json`: Toleranz der Erde 25 000 km → 500 km, Schranke der Horizons-Prüfung 1 500 → 500 km
  (verschärft, die Messung trägt es, §3).
- `src/render/camera/cinema.test.ts` („stellt die Kamera ohne Versatz genau auf die Linie zum Linienziel“): Die
  Hilfsfunktion `winkelZwischen` rechnete mit `acos(cos)` und lieferte unter rund 1,5·10⁻⁸ rad Rundungsrauschen; die
  Erdposition hat sich um Kilometer verschoben, das Rauschen fiel anders. Sie rechnet jetzt mit `atan2(|a×b|, a·b)`,
  die Grenze 1e-9 ist unverändert. Das Modell war nicht die Ursache.

## 3. Messwerte

Die Prüfwerte stammen aus unabhängigen Quellen (Meeus, JPL Horizons, NASA-Kanon von Espenak), Abrufe und Adressen
stehen im Fixture-README `src/sim/__fixtures__/README.md`. Die Messungen unten stammen aus Läufen am 02.10.2026.

**Erde gegen JPL Horizons** (Erdmittelpunkt 399, heliozentrisch, Ekliptik J2000):

| Messung | Vorher (Näherungselemente) | Nachher (VSOP87) |
|---|---:|---:|
| 25 Punkte 1900–2044 (neue Fixture `erde-horizons.json`) | nicht gemessen | größte Abweichung 295 km (rund 0,4″, JD 2458850,5), kleinste 50 km |
| Fünf Stichtage `mond-horizons.json` (Erdmittelpunkt) | 12 381 km (04.07.1850) | 214 km (15.06.2010) |
| Körper `earth` in `horizons.json` (fünf Stichtage) | 12 381 km | 214 km |

Die Toleranz der Erde in `horizons.json` sank von 25 000 auf 500 km, die Horizons-Schranke von 1 500 auf 500 km.

**Beispiel 25.b** (Meeus, 13.10.1992 0 h TD): L = 19,907372°, B = −0,000179°, R = 0,99760775 AE, bestanden auf Anhieb.
Die Tafel stimmt mit zwei unabhängigen Abschriften (aa-js, AA+ von Naughter) in allen 195 Gliedern überein; die volle
VSOP87D (PyMeeus) enthält zu jedem Glied ein Gegenstück gleicher Frequenz, Amplitude und Phase im Rahmen der Rundung.

**Subsolarpunkt gegen Horizons** (zwölf Zeitpunkte, Pol des Datums, geodätische Breite): größte Abweichung der Länge
0,0023° (JD 2451545, Schranke 0,015°), der Breite 0,0025° (Schranke 0,015°). Vor der Umstellung (fester Pol): 0,0450°
und 0,175°. Quantity 14 von Horizons liefert planetodätische Breite (Handbuch, abgerufen 02.10.2026); ohne Umrechnung
auf geodätische Breite wären es 0,142°.

**Mondfinsternisse gegen den NASA-Kanon** (48 Finsternisse, 2000–2030 sowie 1960 und 1972; Kanon in TD, Vergleich nach
`ttAusUtc`):

| Stand | Mittel der Abweichung | größter Betrag |
|---|---:|---:|
| Etappe 1 (Erde aus Näherungselementen) | +0,69 min | 1,44 min |
| nach der VSOP87-Erde | +0,66 min | 0,88 min |
| nach der Lichtlaufzeit | +0,01 min | 0,23 min |

Die durchweg positive Abweichung der Etappe 1 war damit die fehlende Lichtlaufzeit (Mittel +0,66 min); sie verschwindet.
Die Schranke im Test je Finsternis liegt seit der Überarbeitung bei 0,5 min (vorher 5 min). Die Verschiebung der Mond-Okkluder im Renderer durch die Verzögerung beträgt
30 bis 45 km (Maßstab „Realistisch“, JD J2000 + 1000).

**Sonnenfinsternisse gegen den NASA-Kanon** (acht Finsternisse 1999–2030, Tabelle der Katalogseiten, Breite, Länge und
gamma von den Seiten der Besselschen Elemente, Länge östlich positiv; Zeit nach `ttAusUtc`):

| Datum | Typ | Zeit (Modell − Kanon) | gamma (Modell − Kanon) | Art | Ort (Abstand zum Kanon) |
|---|---|---:|---:|---|---:|
| 11.08.1999 | total | +0,027 min | +0,0002 | total | 1,9 km |
| 20.04.2023 | Hybrid | +0,032 min | −0,0004 | total | 2,1 km |
| 14.10.2023 | ringförmig | +0,097 min | −0,0001 | ringförmig | 5,2 km |
| 08.04.2024 | total | +0,086 min | +0,0002 | total | 4,8 km |
| 29.03.2025 | partiell | +0,229 min | +0,0008 | partiell | kein Ort |
| 12.08.2026 | total | −0,152 min | +0,0001 | total | 3,3 km |
| 02.08.2027 | total | −0,027 min | −0,0001 | total | 0,7 km |
| 01.06.2030 | ringförmig | −0,002 min | −0,0005 | ringförmig | 1,3 km |

Schranken im Test (seit der Überarbeitung verschärft): Zeit 0,5 min, gamma 0,002, Ort 10 km (vorher 2 min, 0,005, 50 km);
alle Fälle liegen darunter, keine Schranke wurde gelockert. Beim Hybridfall 2023 verlangt der Test „total oder
ringförmig“; das Modell liefert total (§7). Die Katalogtabelle nennt Breite und Länge nur in ganzen Grad (1° rund 111 km), deshalb stammen die
Dezimalwerte von den Seiten der Besselschen Elemente (`SEsearch/SEdata.php`). Der Neumond am 04.07.2027 (03:24 UTC,
Modell-gamma 2,54) ergibt Art „keine“, der Katalog führt für 2027 nur den 06.02. und den 02.08.

**Halbschattenfenster 02.08.2027:** 07:30:01,8 bis 12:43:03,7 UTC, Dauer 5,217 h (Schranke 4 bis 7 h). Größte Finsternis
nach `groessteFinsternis`: 10:06:32 UTC (JD 2461619,92121), gamma 0,14203, total, Zentralpunkt 25,498° N, 33,206° O.

**Bildrate** (eigener rAF-Zähler, je 5 s, Fenster 1280×800, `devicePixelRatio` 1, Texturstufe hoch, Oberfläche
ausgeblendet, Uhr mit einem Tag je Sekunde, Maus ruhig):

| Ansicht | Bilder | Dauer | Bilder/s |
|---|---:|---:|---:|
| Erde im Bild (Standardansicht der Etappe 1) | 285 | 5,016 s | 56,8 |
| Erde im Bild, Zentrallinie eingeschaltet | 286 | 5,010 s | 57,1 |
| Jupiter im Bild (`#body=jupiter`) | 285 | 5,011 s | 56,9 |

Zum Vergleich Etappe 1: 57,0 Bilder/s (286 Bilder in 5,018 s). Die Synchronisation mit der Bildwiederholrate des
Prüfrechners (59 Hz) verdeckt Rechenzeit unter einem Bild; die Bildrate ist deshalb für die Zentrallinie nicht
maßgeblich. Maßgeblich sind die CPU-Messungen unten.

**Rechenzeit der Zentrallinie** (je `update`, `performance.now()` in einem Node-Lauf, Mittel über die Läufe):

| Fall | Vorher | Nachher |
|---|---:|---:|
| (i) außerhalb einer Finsternis, Uhr 24 Minuten je Bild (300 Bilder) | 6,65 ms | 0,075 ms |
| (ii) während 02.08.2027, ein Tag je Sekunde bei 60 Bildern/s, 24 neue Minuten je Bild (15 Bilder, zwei Läufe) | 6,7 bis 7,3 ms | 1,1 bis 1,4 ms |
| (iii) Neuaufbau nach einem Sprung (241 Punkte) | 6,7 ms | 6,7 ms |

Ziel war (i) unter 0,1 ms und (ii) unter 2 ms; beides ist erreicht. Wirksam sind die Schnellabweisung (i) und der
Minutenspeicher (ii); der erdfeste Rahmen je Zeitpunkt nur einmal zu rechnen spart gemessen kaum etwas, weil die Bahnen
(Erde, Mond, Mond verzögert) die Zeit bestimmen. Einzelne Ausreißer (größter Wert 10,5 ms in (ii), 0,85 ms in (i)) gehen auf
das erste Aufrufen und die Speicherbereinigung zurück. Ein Sprung (iii) kostet unverändert einmal rund 7 ms.

**Hauptchunk:** 1 607,19 kB (gzip 446,73 kB), +7,97 kB gegenüber Etappe 1, +14,66 kB gegenüber `master`.

## 4. Sichtprüfung

Chrome über Playwright, Vite-Server auf Port 5173 (Basis `/Orrery/`, per `curl` als laufend bestätigt, kein zweiter
gestartet), Fenster 1280×800, `devicePixelRatio` 1. Nach jedem Navigate (jeweils von `about:blank` aus)
Qualität `high`, Oberfläche ausgeblendet, Uhr angehalten; Maßstab „Realistisch“ über den Store (`SCALE_PRESETS.realistisch`),
Beschriftungen und Bahnlinien aus. Netz der Erde aus `window.scene`, Projektion mit `window.kamera`, Pixelwerte aus
Playwright-Screenshots mit Python (Pillow, numpy); die Maus blieb ruhig. Die Erdtextur stand bei beiden Aufnahmen auf der
Stufe 2048 (`texturStand().earth`), die Stufe 4096 oder 8192 wurde in diesem Abstand nicht nachgeladen.

### 4.1 Schatten und Zentralpunkt

Seite `#date=2027-08-02T10:06Z&body=earth`, Uhr auf den Zeitpunkt der größten Finsternis nach `groessteFinsternis`
(10:06:32 UTC, Zentralpunkt 25,498° N, 33,206° O). Kamera frei, Ziel Erde, Abstand 3,5 Erdradien (22 298,5 km),
Azimut und Höhe aus der Richtung Erdmitte → Zentralpunkt (aus `lokalePunktposition(breite, länge, 1)`, `localToWorld`),
damit der Zentralpunkt in der Bildmitte liegt. Die Projektion ergab (640,0; 400,0), der Erdrand ist beidseits 385 und
895 px, der Silhouettenradius 255,7 px, also 24,9 km je Pixel. Zwei Bilder in derselben Ladung, Schatten aus und an.

- **Reale Textur, Erde im Bild:** Der dunkelste 9×9-Mittelwert im Umkreis von 10 % des Erddurchmessers (51 px) liegt
  im Roten Meer (Helligkeit 55 gegen 171 in der Bildmitte), 12,2 px oder 304 km vom Zentralpunkt. Das ist nicht aussagekräftig:
  Meer und Land haben verschiedene Grundhelligkeit. Die Differenz Schatten an/aus zeigt den Schatten als breite Verdunkelung
  (Wüstenland wird durch die Tonwertabbildung kaum dunkler, das Meer deutlich). Über Land allein liegt die dunkelste Stelle
  des Verhältnisses an/aus bei 3,2 px (79 km), verfälscht durch Geländekontrast.
- **Einfarbige Erde** (Textur im Browser auf grau 0,6 ersetzt, nur Messhilfe, kein Eingriff in den Quelltext): Grundhelligkeit
  im Bild 248, Kernschatten bis 58. Der Kern ist eine weiche, in Richtung Südost-Nordwest gestreckte Fläche (Fläche mit
  Verdunkelung über 20: Radius 1 061 km, über 50: Radius 463 km); der Kernschatten der Rechnung hat 129 km Radius. Der
  Kernschatten ist eine **flache Zone** (Direktlicht null, Radius rund 130 km); der „dunkelste 9×9-Block“ ist darin
  unbestimmt und liegt je nach Rauschen und Tonwertstufen irgendwo in der Zone. Die erste Messung (dunkelster Block 249 km vom
  Zentralpunkt, Zeitreihe 343/246/159/85 km bei −5/0/+5/+10 min) ist deshalb ein Messartefakt: Die Zeitreihe verglich außerdem mit dem
  festen Zentralpunkt des Maximums, nicht mit dem der jeweiligen Zeit.
- **Fehlersuche** (Uhr 02.08.2027 10:06:32 UTC, Werte aus den tatsächlich an den Shader übergebenen Uniforms): Sonnenrichtung,
  Erdausrichtung und Okkluder stimmen mit der Simulation überein. Der Schnitt der Achse mit der Erdkugel liegt 17 bis 19 km
  vom Zentralpunkt der jeweiligen Zeit (geodätische gegen geozentrische Breite, 0,16°, im Netz der Kugel unvermeidlich); der
  Schwerpunkt der Kernzone (graue Erde, Pixel mit Wert ≤ 2) liegt bei rund 20 km (−0,8; 0,1 px). Auf der Kugel nachgebildet
  sitzt die Umbra 0,15 km vom Schnittpunkt (Radius 129 km).

**Ergebnis:** Der Kernschatten der Darstellung liegt rund 20 km vom Zentralpunkt der Rechnung, wie der Entwurf (§14 Nr. 4)
es für Kugel gegen Ellipsoid vorhersagt. Der Ort der Rechnung selbst stimmt mit dem Kanon auf 0,7 km (§3). Der
Versatz von 250 km der ersten Messung war ein Messartefakt.

### 4.2 Zentrallinie an und aus

Dieselbe Seite, Uhr auf Maximum + 1 h (11:06:32 UTC), Kamera auf 25° N, 20° O (Nordafrika, Abstand 3,5 Erdradien), Linie
nacheinander `ui.zentrallinie: false`, `false` (Kontrolle), `true` (je 400 ms Wartezeit, Schalter über den Store).

| Messung | Ergebnis |
|---|---|
| Kontrolle (zweimal aus) | **0 abweichende Pixel** |
| Linie an gegen aus | **411 abweichende Pixel**, alle in einem Streifen von x 407 bis 817 und y 357 bis 410 |
| Farbe der Linienpixel | (229, 207, 135) in allen Stichproben, Farbton 46°, Sättigung 0,41 (die Linie ist `#ffcc66`, nach der Tonwertabbildung dieser Wert) |
| Verlauf | von (407, 390) am linken Erdrand über (587–646, y 358) bis (817, 410): vom Atlantik über Marokko, Algerien, Libyen und Ägypten über das Rote Meer zur Arabischen Halbinsel (Bild betrachtet) |
| Länge der Linie | 161 Punkte im Minutenschritt (der Teil der letzten vier Stunden, in dem die Achse die Erde trifft); erster Punkt 28,0° N, 44,3° W (08:25 UTC), letzter 9,8° N, 52,2° O (11:06 UTC) |

Die Aufnahme (betrachtet) zeigt die Linie über Afrika und den Schatten als dunklen Fleck an ihrem Ende; die Lage des
Schattens zur Linie ist über die Uniforms bestimmt (§4.1, rund 20 km). Screenshots und Messskripte wurden gelöscht.

## 5. Handprüfung (Jens)

Alle Zeilen offen. Die Zentrallinie hat noch keinen Schalter in der Oberfläche; zum Einschalten in der Entwicklerkonsole
(Entwicklungsserver) `window.store.setState(s => ({ ui: { ...s.ui, zentrallinie: true } }))` eingeben. Seit der Ereignisansicht
schaltet sich die Linie beim Start einer Sonnenfinsternis über die Karte „Ereignisse“ (Taste K) von selbst ein.

| Prüfpunkt | Ergebnis |
|---|---|
| Desktop: `#date=2027-08-02T10:06Z&body=earth`, Maßstab „Realistisch“ (Maßstabspanel, Voreinstellung), Schatten an: Auf der Erde liegt ein kleiner dunkler Fleck über Ägypten und dem Roten Meer; der Kernschatten hat einen Radius von rund 130 km und seine Mitte liegt rund 20 km vom Zentralpunkt | |
| Desktop: Dieselbe Ansicht mit eingeschalteter Zentrallinie (Konsolenbefehl oben), Uhr auf Maximum + 1 h: eine gelbe Linie zieht vom Atlantik über Nordafrika nach Arabien und endet am Schatten | wird mit der Ereignisansicht geprüft (`docs/finsternisse-etappe3-abnahme.md`, §5) |
| Desktop: Uhr mit Zeitraffer laufen lassen, Zentrallinie an: Linie und Schatten wandern gemeinsam nach Osten, die Linie ruckelt nicht und das Bild bleibt flüssig | wird mit der Ereignisansicht geprüft (`docs/finsternisse-etappe3-abnahme.md`, §5) |
| Desktop: Tag und Nacht auf der Erde (Uhr auf die aktuelle Zeit, Ziel Erde): Mitteleuropa liegt zur Tageszeit im Licht, nachts im Dunkeln; die Erdtextur liegt richtig (Afrika, Europa und Amerika an der erwarteten Stelle), auch zu entfernten Zeiten (etwa 1850 und 2200) | |
| Desktop: Kino, Szene „Mondfinsternis“ zeigt eine echte Finsternis (nach dem Zeitsprung dunkelt der Mond ab, die Dauer passt zur Szene) | |
| Desktop: Erde, Maßstab „Realistisch“: Der Mond wirft keinen sichtbar versetzten Schatten (Lichtlaufzeit nur 30 bis 45 km, im Bild nicht zu sehen) | |
| A55: Erde mit Textur und Mondfinsternis-Szene laufen flüssig (die Zentrallinie ist am Handy ohne Konsole nicht einzuschalten) | |

## 6. Rulings

Aus der Planung (Plan, Abschnitt Rulings):

1. **Erdbahn nach Meeus, Anhang III (gekürzte VSOP87, mittlere Ekliptik des Datums)** statt der vollen VSOP87B: rund 195
   Glieder (wenige kB im Hauptchunk) gegen mehrere tausend; Genauigkeit rund 1″, für die Sonnenrichtung reicht das (1″
   entspricht rund 2 km am Boden). Die Umrechnung auf J2000 übernimmt die vorhandene ekliptikale Präzession, die dazu aus
   `sim/mond.ts` in ein gemeinsames Modul `sim/praezession.ts` zieht.
2. **`schwerpunktMit` bleibt als Mechanismus**, die Erde nutzt ihn nicht mehr (VSOP87 liefert den Erdmittelpunkt). Sein
   Test bekommt einen eigenen Testkörper; der Mechanismus bleibt für das Pluto-System verfügbar (bekannter Befund: Pluto
   im Ursprung statt um den Schwerpunkt).
3. **Lichtlaufzeit über verzögerte Werferposition:** Im heliozentrischen Rahmen läuft das Sonnenlicht geradlinig vom
   Ursprung aus; der Schatten, der zur Zeit t den Empfänger trifft, stammt vom Werfer zur Zeit t − d/c. Das gilt für die
   Schattenachse der Sonnenfinsternis, die Mondfinsternissuche und alle Kugel-Okkluder im Renderer. Die Sonnenrichtung
   selbst bleibt geometrisch (im heliozentrischen Rahmen ist das die Richtung des einfallenden Lichts).
4. **Zentrallinie ohne Ereigniskontext:** Sie entsteht aus den Zentralpunkten der letzten vier Stunden bis zur Uhrzeit und
   enthält nur Punkte, an denen die Achse die Erde trifft; die nächste Etappe schaltet nur `ui.zentrallinie`.
5. **Darstellung bleibt Kugel** (Entwurf §14 Nr. 4): Die Zentrallinie sitzt nach geodätischer Breite und Länge auf der
   Textur; der Shader-Schatten auf der Kugel kann davon bis rund 20 km abweichen. Gemessen in der Sichtprüfung und der
   Fehlersuche (§4.1): rund 20 km; der zuerst gemessene Versatz von 250 km war ein Messartefakt.

Aus der Umsetzung:

6. **Umsetzung ohne gesonderte Planfreigabe:** Jens' „mach weiter mit Etappe 2“ (02.10.2026) gilt als Freigabe der Etappe;
   falls falsch, ist die Arbeit auf dem Branch umkehrbar.
7. **Horizons-Schranke für die Erde 500 km statt 1 500 km:** Verschärfen ist erlaubt, die Messung (295 km) trägt es.
8. **Schattenlage gilt als bestätigt** (rund 20 km, Entwurf §14 Nr. 4); Protokoll §4 und §8 sind berichtigt. Falls falsch:
   Der Schatten ist bis rund 20 km neben der Linie sichtbar.
9. **Hochschultexte nicht als Frage, sondern als Fundstellenliste** in §7 für die geplante Nachführung der Texte (Entwurf
   §8). Merge und Veröffentlichung erst nach Abschluss des Themas. Falls falsch: Jens erfährt es spät; es steht aber hier.
10. **Hybridfinsternisse:** Die Ereignisliste nimmt die Art aus dem Kanon (nächste Etappe), das Modell liefert am Maximum
    total oder ringförmig. Falls falsch: Die Liste zeigt die Modellart.
11. **Schranken nach der Messung verschärft** (Mondfinsternis je Finsternis 0,5 min; Sonnenfinsternis 0,5 min, gamma 0,002,
    Ort 10 km): Verschärfen ist erlaubt, die Messung trägt es (0,23 min, 0,0008, 5,2 km). Falls falsch: keine.
12. **Zentrallinie: Schnellabweisung bei mehr als 2° Mondabstand von der Sonne** an beiden Fensterrändern, Minutenraster mit
    Zwischenspeicher. Falls falsch: Die Linie bliebe bei einem nicht bedachten Fenster leer; ein Test prüft alle Kanonfälle
    gegen die vollständige Rechnung.

## 7. Unschärfen

**Rechnung**

- **Kugel statt Ellipsoid in der Darstellung:** Der Zentralpunkt der Rechnung liegt auf dem WGS84-Ellipsoid, die
  Zentrallinie sitzt per geodätischer Breite auf der Texturkugel, der Schatten im Shader trifft die Kugel mit dem
  Radius der Erdkugel. Rechnerisch und gemessen rund 20 km (§4.1); der Kernschatten ist eine flache Zone von rund 130 km
  Radius, die Lage innerhalb der Zone ist nicht schärfer zu bestimmen.
- **Mondprofil:** Der Kernschatten ist ein Kegel um die Mondmitte (mittlerer Mondradius), ohne Randprofil und ohne
  Grenzlinien. Pfadbreite und Dauer der Totalität weichen damit vom Kanon ab; geprüft werden nur Zeit, gamma und Ort der
  größten Finsternis.
- **Nutation:** Der Erdpol folgt der Präzession, die Nutation (bis rund 0,005°, am Boden unter 1 km) fehlt.
- **ΔT 2026 rund 6 s über dem Messwert** (aus Etappe 1): verschiebt den Mond um rund 6 km und alle Bahnen um 6 s; die
  Sonnenfinsternis 2027 trifft den Ort des Kanons trotzdem auf 0,7 km (Vergleich nach `ttAusUtc`). Für Jahre mit größerem
  ΔT-Fehler entsteht entsprechend mehr Abweichung.
- **Geodätische Breite bei Horizons:** Quantity 14 liefert planetodätische Breite; die Fixture-Beschreibung hält das
  fest. Wer den Subsolarpunkt gegen andere Quellen prüft, muss die Breitenart beachten (0,142° Unterschied).
- **Erdbahn aus der gekürzten Tafel:** Die Tafel gibt rund 1″ (rund 2 km am Boden); gemessen 295 km Fehler der Erdposition
  gegen Horizons (0,4″) für die Sonnenrichtung. Die Tafel stammt aus Implementierungen (aa-js, AA+), nicht aus dem Buch
  selbst; die Gegenprobe an der vollen VSOP87D und an Horizons trägt die Prüfung.
- **Fehlerbudget nachher** (Ziel Entwurf: Ort ±50 km): gemessen Zeit höchstens 0,23 min, gamma höchstens 0,0008, Ort
  0,7 bis 5,2 km (acht Kanonfälle); die Darstellung kommt mit rund 20 km dazu (§4.1). Der Posten Erdbahn (Etappe 1: rund 30 km) ist
  auf rund 2 km gesunken, die Lichtlaufzeit des Schattenwerfers (Aberration der Sonne, rund 38 km) ist berücksichtigt.
- **Hybridfinsternis:** Die Art kommt aus dem Maximum; 2023-04-20 ergibt total, der Kanon führt hybrid. Die Ereignisliste
  der nächsten Etappe nimmt die Art aus dem Kanon.
- **Näherung für `groessteFinsternis`:** Sie muss innerhalb von ±0,25 d des Maximums liegen (Suchfenster); ferner liefert
  sie „keine“ und keinen Ort, wenn dort keine Finsternis liegt.

**Darstellung und Bedienung**

- **Linie ohne Schalter:** `ui.zentrallinie` ist flüchtig (nicht in Sitzung, Ansicht und Link) und ohne Oberfläche; ein
  Schalter folgt in der nächsten Etappe. Verlässt man die Ereignisansicht (auch „Ansicht laden“), muss sie das Feld selbst
  ausschalten; `ansichtAnwenden` behält es, `zurueckgesetzt` setzt es auf `false`.
- **Texturstufe der Erde:** Bei 3,5 Erdradien Abstand blieb die Erde in den Aufnahmen auf der Stufe 2048.
- **Rechenaufwand der Linie:** Vorher rund 8 ms je Neuberechnung (148 Punkte, bei schnellem Zeitraffer in jedem Bild),
  jetzt außerhalb einer Finsternis 0,075 ms, während einer Finsternis bei 24 neuen Minuten je Bild 1,1 bis 1,4 ms, nach
  einem Sprung einmalig rund 7 ms (§3). Die 59-Hz-Synchronisation verdeckt Rechenzeit unter einem Bild; die Bildrate
  allein belegt nichts.
- **Verlassen der Ereignisansicht:** Die nächste Etappe muss `ui.zentrallinie` beim Verlassen selbst ausschalten.

**Texte, die den alten Stand beschreiben** (Fundstellen für die Nachführung der Texte, Entwurf §8, vor jeder
Veröffentlichung; die Dateien sind fachgeprüft und blieben unverändert): Sie nennen die Erde im Erde-Mond-Schwerpunkt
(JPL-Tafel, Fehler 6000 km, Versatz 4672 km) und die gleichförmige Drehung der Erde, die Orrery nicht mehr so rechnet
(Erdmittelpunkt nach VSOP87, Pol des Datums, Sternzeit Greenwich).

- Erde im Schwerpunkt, 6000 km, 4672 km: `src/data/texte/{de,en}/hochschule/objekt-earth.md` (de 143–148, 245–248; en
  141, 242–244), `objekt-moon.md` (de 360, en 342), `thema-modell.md` (de 60, en 58), `szene-marsschleife.md`
  (de 8 und 89, en 8 und 87), `szene-mondtanz.md` (de 91, en 93), `thema-bahnelemente.md` (de 112 und 217, en 113 und
  218), `thema-bezugssysteme.md` (de 66 und 93, en 67 und 93); Gymnasium `thema-modell.md` (de 35, en 32).
- Gleichförmige Drehung der Erde: `objekt-earth.md` (de 265, en 260), `thema-modell.md` (de 46 und 51, en 44 und 48),
  `thema-bezugssysteme.md` (de 287, en 287).
- Entsprechende Zeilen der Beleglisten in `docs/belege/hochschule/`: `objekt-earth.md` (53, 85–87), `objekt-moon.md`
  (111), `szene-marsschleife.md` (1, 36), `szene-mondtanz.md` (38, 46), `szene-erdaufgang.md` (17),
  `thema-modell.md` (14), `thema-bahnelemente.md` (30, 59), `thema-bezugssysteme.md` (99).

**Prüfung**

- Der Test des Erdpols gegen die Kippung ist grob (Schranke 0,13 bis 0,16°); die Erdausrichtung je Bild wird ohne
  Zwischenspeicher gerechnet (vertretbar, nicht gemessen).
- Die Erdpol-Tests entstanden nach der Umsetzung (Umsetzung vor dem ersten Testlauf); der rote Zustand wurde durch
  Zurücksetzen der Quelldateien nachgemessen.
- Die Werte des Sonnenfinsternis-Fixtures wurden bei der Umsetzung von den Katalogseiten übernommen und nicht ein
  zweites Mal von anderer Hand abgeglichen.

## 8. Fragen an Jens

Keine. Die frühere Frage nach dem Schattenversatz entfällt (Messartefakt, §4.1).

**Auswirkung auf jensfricke.com:** keine. Es entstehen keine neuen Speicherschlüssel, keine Anfragen an fremde Server,
keine neuen Browserfunktionen oder Berechtigungen, keine Änderung an Einbettung, Domain oder `.htaccess`. Die
Datenschutzerklärung bleibt richtig.
