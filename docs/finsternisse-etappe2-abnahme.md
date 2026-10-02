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
| dieses Protokoll | Sichtprüfung und Messwerte |

Keine neue Abhängigkeit, keine neuen Browser-Speicherschlüssel, keine Anfragen an fremde Server zur Laufzeit, keine
neuen Browserfunktionen. Alle Commits sind von Jens Fricke; die Wort- und Trailerkontrolle der lokalen Projektanleitung
ergab bei jedem Commit 0.

## 2. Tests

| Größe | Vorher (Etappe 1, `0b26189`) | Nachher (`f86f37e`) |
|---|---:|---:|
| Tests | 5949 (153 Dateien) | 5985 (157 Dateien, +36) |
| Hauptchunk | 1 599,22 kB | 1 606,89 kB (+7,67 kB, gzip 446,63 kB) |

Gegenüber `master` (`82a9107`, 5845 Tests, 1 592,53 kB) sind es +140 Tests und +14,36 kB. Frische Durchläufe auf
`f86f37e`: `npx tsc -b --noEmit` ohne Meldung, `npm run lint` ohne Meldung, `npm test` (157 Dateien, 5985 Tests, alle
grün), `npm run build`. Die Frageschwelle für den Hauptchunk (+50 kB gegenüber 1 592,53 kB) ist nicht erreicht.

**Neue Testdateien:**

- `src/sim/erde-vsop.test.ts`: Meeus Beispiel 25.b, 25 Punkte 1900–2044 gegen Horizons.
- `src/sim/praezession.test.ts`: die beiden Präzessionstests, aus `mond.test.ts` verschoben.
- `src/sim/sonnenfinsternis.test.ts`: 15 Tests (acht Kanonfälle, Neumond ohne Finsternis, Halbschattenfenster 2027,
  Zentrallinie).
- `src/render/zentrallinie.test.ts`: `lokalePunktposition`, Aufbau und Neuberechnung der Linie.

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
Die Schranke im Test bleibt bei 5 min (§7). Die Verschiebung der Mond-Okkluder im Renderer durch die Verzögerung beträgt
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

Schranken im Test: Zeit 2 min, gamma 0,005, Ort 50 km; alle Fälle liegen weit darunter, keine Schranke wurde gelockert.
Beim Hybridfall 2023 verlangt der Test „total oder ringförmig“; das Modell liefert total. Die Katalogtabelle nennt Breite und Länge nur in ganzen Grad (1° rund 111 km), deshalb stammen die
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

Zum Vergleich Etappe 1: 57,0 Bilder/s (286 Bilder in 5,018 s). Der Wert hängt an der Bildwiederholrate des Prüfrechners
(59 Hz); die Etappe bringt keinen messbaren Verlust, auch nicht bei eingeschalteter Zentrallinie, die bei einem Tag je
Sekunde in jedem Bild neu gerechnet wird.

**Hauptchunk:** 1 606,89 kB (gzip 446,63 kB), +7,67 kB gegenüber Etappe 1, +14,36 kB gegenüber `master`.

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
  im Bild 248, Kernschatten bis 58. Der dunkelste 9×9-Mittelwert (99,1) liegt bei (646, 392), **10,0 px oder 249 km** vom
  Zentralpunkt. Schwerpunkt aller Pixel mit Verdunkelung über 100 Stufen: (647,4; 393,4), 10 px, 249 km. Der Kern ist eine
  weiche, in Richtung Südost-Nordwest gestreckte Fläche (Fläche mit Verdunkelung über 20: Radius 1 061 km, über 50:
  Radius 463 km); der Kernschatten der Rechnung hat 129 km Radius.
- **Zeitreihe** (einfarbige Erde, Zentralpunkt zu jedem Zeitpunkt neu aus `zentralpunkt` projiziert; die Kamera blieb
  stehen): Abstand Kernmitte – Zentralpunkt bei −5 min 343 km, bei 0 min 246 km, bei +5 min 159 km, bei +10 min 85 km;
  bei −10 min fand sich kein Kern (Fläche unter Helligkeit 140 leer). Der Versatz schrumpft rund 85 km je 5 min, der
  Schatten wandert in der Darstellung also nicht gleich schnell wie der Zentralpunkt der Rechnung (3,3 px/min).

**Ergebnis:** Der Kernschatten der Darstellung liegt rund 250 km (10 px) vom Zentralpunkt der Rechnung, nicht unter 1 %
des Erddurchmessers (127 km) und nicht um 20 km (Entwurf §14 Nr. 4). Der Ort der Rechnung selbst stimmt mit dem Kanon auf
0,7 km (§3). Die Ursache wurde nicht untersucht; sie liegt in der Darstellung (Shader-Schatten auf der Kugel, weiche
Ränder) oder in der Wahl der Messgröße (Schwerpunkt eines weichen Randes), nicht in der Rechnung. Der Befund steht als Frage in
§8.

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

Das Linienende liegt 5 px vom dunkelsten Punkt des Schattens im Bild (dunkelster 9×9-Mittelwert innerhalb der Scheibe,
Umkreis 100 px um das Linienende, bei (821, 407)); der Schatten sitzt also dort, wo die Linie endet, die Linie ist die
Spur seiner Achse. Die Aufnahme (betrachtet) zeigt die Linie über Afrika und den Schatten als dunklen Fleck an ihrem
Ende. Screenshots und Messskripte wurden gelöscht.

## 5. Handprüfung (Jens)

Alle Zeilen offen. Die Zentrallinie hat noch keinen Schalter in der Oberfläche; zum Einschalten in der Entwicklerkonsole
(Entwicklungsserver) `window.store.setState(s => ({ ui: { ...s.ui, zentrallinie: true } }))` eingeben.

| Prüfpunkt | Ergebnis |
|---|---|
| Desktop: `#date=2027-08-02T10:06Z&body=earth`, Maßstab „Realistisch“ (Maßstabspanel, Voreinstellung), Schatten an: Auf der Erde liegt ein kleiner dunkler Fleck über Ägypten und dem Roten Meer; die Größe passt zu einem Kernschatten von rund 250 km | |
| Desktop: Dieselbe Ansicht mit eingeschalteter Zentrallinie (Konsolenbefehl oben), Uhr auf Maximum + 1 h: eine gelbe Linie zieht vom Atlantik über Nordafrika nach Arabien und endet am Schatten | |
| Desktop: Uhr mit Zeitraffer laufen lassen, Zentrallinie an: Linie und Schatten wandern gemeinsam nach Osten, die Linie ruckelt nicht und das Bild bleibt flüssig | |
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
4. **Zentrallinie ohne Ereigniskontext:** Sie entsteht aus `zentrallinie(jd − 4 h, jd)` und enthält nur Punkte, an denen
   die Achse die Erde trifft; die nächste Etappe schaltet nur `ui.zentrallinie`.
5. **Darstellung bleibt Kugel** (Entwurf §14 Nr. 4): Die Zentrallinie sitzt nach geodätischer Breite und Länge auf der
   Textur; der Shader-Schatten auf der Kugel kann davon bis rund 20 km abweichen. Gemessen wird beides in der
   Sichtprüfung (§4: der Schatten liegt rund 250 km neben dem Zentralpunkt, Frage in §8).

Aus der Umsetzung:

6. **Umsetzung ohne gesonderte Planfreigabe:** Jens' „mach weiter mit Etappe 2“ (02.10.2026) gilt als Freigabe der Etappe;
   falls falsch, ist die Arbeit auf dem Branch umkehrbar.
7. **Horizons-Schranke für die Erde 500 km statt 1 500 km:** Verschärfen ist erlaubt, die Messung (295 km) trägt es.

## 7. Unschärfen

**Rechnung**

- **Kugel statt Ellipsoid in der Darstellung:** Der Zentralpunkt der Rechnung liegt auf dem WGS84-Ellipsoid, die
  Zentrallinie sitzt per geodätischer Breite auf der Texturkugel, der Schatten im Shader trifft die Kugel mit dem
  Radius der Erdkugel. Rechnerisch bis rund 20 km; gemessen ist der Schatten im Bild 250 km vom Zentralpunkt entfernt
  (§4.1, Ursache offen).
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
  0,7 bis 5,2 km (acht Kanonfälle); die Darstellung kommt dazu (Frage in §8). Der Posten Erdbahn (Etappe 1: rund 30 km) ist
  auf rund 2 km gesunken, die Lichtlaufzeit des Schattenwerfers (Aberration der Sonne, rund 38 km) ist berücksichtigt.
- **Toleranzen weiter als gemessen:** Die Mondfinsternis-Prüfung (5 min) und das Mondfinsternis-Mittel sind deutlich enger
  getroffen (0,23 min); die Prüfung der Sonnenfinsternis (2 min, 0,005, 50 km) liegt rund eine Größenordnung über der
  Messung. Eine Verschärfung ist nicht Teil dieser Etappe.

**Darstellung und Bedienung**

- **Linie ohne Schalter:** `ui.zentrallinie` ist flüchtig (nicht in Sitzung, Ansicht und Link) und ohne Oberfläche; ein
  Schalter folgt in der nächsten Etappe. Verlässt man die Ereignisansicht (auch „Ansicht laden“), muss sie das Feld selbst
  ausschalten; `ansichtAnwenden` behält es, `zurueckgesetzt` setzt es auf `false`.
- **Texturstufe der Erde:** Bei 3,5 Erdradien Abstand blieb die Erde in den Aufnahmen auf der Stufe 2048.
- **Rechenaufwand der Linie:** Bei einem Tag je Sekunde wird die Linie in jedem Bild neu gerechnet (alle 1 440 Minuten je
  Sekunde); die Bildrate bleibt dabei bei 57,1/s (§3).

**Prüfung**

- Der Test des Erdpols gegen die Kippung ist grob (Schranke 0,13 bis 0,16°); die Erdausrichtung je Bild wird ohne
  Zwischenspeicher gerechnet (vertretbar, nicht gemessen).
- Die Erdpol-Tests entstanden nach der Umsetzung (Umsetzung vor dem ersten Testlauf); der rote Zustand wurde durch
  Zurücksetzen der Quelldateien nachgemessen.
- Die Werte des Sonnenfinsternis-Fixtures wurden bei der Umsetzung von den Katalogseiten übernommen und nicht ein
  zweites Mal von anderer Hand abgeglichen.

## 8. Fragen an Jens

1. **Schatten 250 km neben dem Zentralpunkt:** Im Maßstab „Realistisch“ liegt der Kernschatten der Darstellung bei der
   größten Finsternis 2027 rund 250 km (10 px bei 3,5 Erdradien Abstand) neben dem Zentralpunkt der Rechnung, die selbst
   auf 0,7 km mit dem Kanon übereinstimmt (§4.1). Erwartet waren unter 127 km, nach dem Entwurf eher 20 km. Soll die
   Ursache in der nächsten Etappe gesucht werden (Shader-Schatten auf der Kugel gegen die Rechnung), oder reicht die
   Darstellung, weil sie die Lage der Linie nicht bestimmt, sondern nur den Fleck?

**Auswirkung auf jensfricke.com:** keine. Es entstehen keine neuen Speicherschlüssel, keine Anfragen an fremde Server,
keine neuen Browserfunktionen oder Berechtigungen, keine Änderung an Einbettung, Domain oder `.htaccess`. Die
Datenschutzerklärung bleibt richtig.
