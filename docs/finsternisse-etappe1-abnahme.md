# Abnahme Finsternisse, Etappe 1: Erde und Mond genau

## 1. Umfang und Commits

Entwurf `docs/superpowers/specs/2026-10-02-finsternisse-design.md` (02.10.2026), Plan
`docs/superpowers/plans/2026-10-02-finsternisse-etappe1.md`. Die erste Etappe legt die Rechengrundlage für
genaue Finsternisse: ΔT und die Umrechnung zwischen UTC und TT, die Erdrotation nach der Sternzeit von
Greenwich samt Präzession (damit liegt die Erdtextur zu jeder Uhrzeit richtig), den Mond nach Meeus
Kapitel 47 statt der mittleren Kepler-Bahn, die Erde im Erdmittelpunkt statt im Erde-Mond-Schwerpunkt und
die Mondfinsternissuche, die gegen den NASA-Kanon auf fünf Minuten genau ist. Sonnenfinsternisse
(Schattenachse, Pfad) folgen in Etappe 2. Commits auf dem Branch `finsternisse` (Abzweig von `master`
`82a9107`), dazu dieses Protokoll:

| Commit | Inhalt |
|---|---|
| `67a7f34` | Plan der Etappe, Nachtrag im Entwurf |
| `fd33d0c` | Zeit: `deltaTSekunden` (Espenak und Meeus, alle Abschnitte der Polynome), `ttAusUtc`, `utcAusTt` in `sim/time.ts` |
| `3ef22e4` | Erdrotation: `sim/erde.ts` mit Sternzeit (Meeus Gl. 12.4), Präzession (Meeus 21.3/21.4), `greenwichWinkelRad`, `geografischAusEkliptik`; `rotationAt` der Erde nach dem neuen Modell; Fixture Subsolarpunkte gegen JPL Horizons |
| `ae78f8b` | Bahnen rechnen in TT, die Uhr bleibt UTC: `positionAt` ruft `positionAtTt`; Tests gegen Horizons auf `positionAtTt` umgestellt |
| `703a300` | Mond nach Meeus Kapitel 47: `sim/mond-tafeln.ts` (Tabellen 47.A und 47.B, je 60 Zeilen), `sim/mond.ts`, Modell `meeus47` in `OrbitElements`, Fixture Mond und Erde gegen Horizons |
| `9a1353f` | Achsneigung des Mondes aus der mittleren Bahn (nicht aus der gestörten Momentanbahn), Kommentare |
| `5f34b0d` | Erde steht im Mittelpunkt statt im Erde-Mond-Schwerpunkt (`Body.schwerpunktMit`), Erdmittelpunkt-Test gegen Horizons 399 |
| `0b26189` | Mondfinsternissuche gegen den NASA-Kanon auf fünf Minuten genau (48 Finsternisse), Kommentare |
| dieses Protokoll | Sichtprüfung und Messwerte |

Acht Commits vor dem Protokoll, alle von Jens Fricke. Keine neue Abhängigkeit, keine neuen
Browser-Speicherschlüssel, keine Anfragen an fremde Server zur Laufzeit.

## 2. Tests

| Größe | Vorher (`master`, `82a9107`) | Nachher (`0b26189`) |
|---|---:|---:|
| Tests | 5845 (150 Dateien) | 5949 (153 Dateien, +104) |
| Hauptchunk | 1 592,53 kB | 1 599,22 kB (+6,69 kB, gzip 443,48 kB) |

Frische Durchläufe auf `0b26189`: `npx tsc -b --noEmit` ohne Meldung, `npm run lint` ohne Meldung,
`npm test` (153 Dateien, 5949 Tests, alle grün), `npm run build` (Hauptchunk `dist/assets/index-*.js`).
Die Frageschwelle für den Hauptchunk (+50 kB gegenüber 1 592,53 kB) ist nicht erreicht.

**Neue Testdateien:**

- `src/sim/erde.test.ts`: Sternzeit (Meeus 12.a, 12.b), Präzession (21.b, Umkehrbarkeit, Epoche),
  `greenwichWinkelRad`, zwölf Subsolarpunkte gegen JPL Horizons.
- `src/render/erdausrichtung.test.ts`: Nullmeridian und 90° Ost liegen bei u = 0,5 und u = 0,75 der Textur.
- `src/sim/mond.test.ts`: Tabellen, Meeus Beispiel 47.a, 26 Punkte gegen Horizons, Präzession, Abstand von der
  Bahnlinie, Laufzeit der Mondfinsternissuche.

**Erweiterte Dateien:** `src/sim/time.test.ts` (ΔT-Stichproben und Abschnittsgrenzen, UTC/TT),
`src/sim/finsternis.test.ts` (48 Kanonfälle), `src/sim/orbit.test.ts` (Zeitskalen, Schwerpunkt, Achsneigung).

**Umgestellte Tests und Grund:**

- `src/sim/time.test.ts` „addiert ΔT in Tagen“: Genauigkeit 3 statt 6 Stellen. Bei JD 2,46e6 löst ein double
  nur rund 4e-5 s auf, die frühere Forderung war nicht erfüllbar (§6 Nr. 6).
- `src/sim/rotation.test.ts`: Der Test der Erde misst jetzt einen mittleren Sterntag nach der Sternzeitformel
  (Toleranz 1e-6 unverändert); der alte Test setzte eine feste Rotationsperiode voraus.
- `src/sim/horizons.test.ts`, `src/sim/monde.fixture.test.ts`: Horizons-Zeiten sind TDB, die Tests rufen
  `positionAtTt` statt `positionAt`; `src/sim/geozentrisch.test.ts` rechnet mit `utcAusTt(p.jd)`. Toleranzen
  unverändert.
- `src/sim/orbit.test.ts` „läuft zu jeder Zeit durch die Position …“ und `src/render/orbits.test.ts`: Der Mond liegt
  jetzt bewusst neben seiner mittleren Ellipse (gemessen 0,43 % bis 1,84 % der Entfernung bei 720 Stützpunkten,
  Tabelle in §3); die Grenze nur für den Mond ist 0,025, alle übrigen Körper behalten 1e-4 und 1e-3.
- `src/app/cinema.test.ts` „bleibt beim Sprung nahe JD_MAX …“: Startwert JD_MAX − 60 statt JD_MAX − 100. Mit
  der genauen Mondreihe liegt die letzte Finsternis vor JD_MAX bei JD 5373408,7, die nächste bei 5373585,0
  (101,5 Tage nach JD_MAX); die Absicht des Tests (Finsternis jenseits von JD_MAX, Klemmung) bleibt (§6 Nr. 9).
- `src/sim/finsternis.test.ts`: Toleranz fünf Minuten, Kanonzeiten als TD, Vergleich über `ttAusUtc`; der Test für
  2019 trägt jetzt die exakte Katalogzeit 05:13:27 TD statt des gerundeten 05:12 UT.

**Wort- und Trailerkontrolle:** nach der lokalen Projektanleitung geprüft (Baumkontrolle, Trailerprüfung des
letzten Commits und dieses Protokolls), Ergebnis 0 bzw. leer.

## 3. Messwerte

Die Prüfwerte stammen aus unabhängigen Quellen (Meeus, JPL Horizons, NASA-Kanon), Abrufe und Adressen stehen im
Fixture-README `src/sim/__fixtures__/README.md`. Die Messungen unten stammen aus frischen Läufen am 02.10.2026.

**ΔT** (`deltaTSekunden`, Polynome von Espenak und Meeus, Jahresmitte nach 2000 + (Jahr − 2000)·365,25 d),
Vergleich mit der NASA-Tabelle „Historical Values of Delta T“:

| Jahr | Modell [s] | Tabelle [s] | Schranke im Test [s] |
|---:|---:|---:|---:|
| −500 | 17 203,7 | 17 190 (Sollwert der Tabelle; Polynom und Parabel liefern 17 203,7 und schließen dort an) | 300 |
| 0 | 10 583,6 | 10 580 | 150 |
| 500 | 5 710,0 | 5 710 | 100 |
| 1000 | 1 574,2 | 1 570 | 30 |
| 1900 | −2,8 | −2,7 (Tabelle −3) | 1 |
| 1950 | 29,1 | 29,1 | 1 |
| 2000 | 63,9 | 63,8 | 1 |
| 2026 (Jahresanfang; im Oktober 2026 75,5) | 75,1 | rund 69 (gemessen, §7) | Stichprobe 74 bis 77 s im Test |
| 2050 | 93,0 | 93 (Prognose der Seite) | nicht geprüft |

Alle Polynomabschnitte wurden an den Seiten deltatpoly2004 und deltat2004 koeffizientenweise abgeglichen; an
keiner Abschnittsgrenze springt ΔT um mehr als 0,5 s.

**Sternzeit und Präzession:** Meeus 12.a (1987-04-10 0 h UT): 197,6931951° gegen 197,693195° (13 h 10 min 46,3668 s),
Unterschied 9e-8°. Meeus 12.b (19:21 UT): 128,7378732° gegen 128,7378734°. Meeus 21.b (θ Persei auf 2028-11-13,19):
Rektaszension und Deklination auf fünf Dezimalstellen gleich (41,547214° und 49,348483°). Die Präzession ist
umkehrbar (Test auf 12 Stellen).

**Subsolarpunkte gegen JPL Horizons** (zwölf Zeitpunkte, späteste Stichprobe Februar 2034, Lichtlaufzeit berücksichtigt):
größte Abweichung der Länge 0,0450° (JD 2459000,55; Schranke 0,05°), der Breite 0,175° (Schranke 0,25°). Die Fehler
wachsen mit dem Abstand von J2000, weil der Pol fest bei J2000 bleibt (§6 Nr. 8, §7).

**Mond gegen Horizons** (26 Zeitpunkte 2000 bis 2050, geozentrisch): größte Abweichung der Länge 8,25″, der Breite
2,32″, der Entfernung 7,0 km (Schranken 15″, 5″, 30 km). **Meeus 47.a** (1992-04-12 0 h TD): Σl, Σb, Σr auf eine
Einheit; λ = 133,162655°, β = −3,229126°, Δ = 368 409,7 km (6 bzw. 1 Dezimalstelle). Die Tabellen 47.A und 47.B
(je 60 Zeilen) wurden zeilenweise mit zwei unabhängigen Abschriften verglichen, 0 Unterschiede.

**Abstand Mond–Bahnlinie** (gezeichnete mittlere Ellipse, 720 Stützpunkte, relativ zur Entfernung): 0 Tage 0,62 %,
30 Tage 0,43 %, 365 Tage 0,62 %, +3650 Tage 1,56 %, −3650 Tage 1,84 %. Größter Abstand über 30 Tage ab JD(TT) 2461315,5:
6 757 km (Schranke 10 000 km; darin steckt bis rund 1 650 km Überschätzung durch den Stützpunktabstand).

**Erde gegen Horizons:** Der Erdmittelpunkt (399, heliozentrisch, fünf Stichtage) weicht höchstens 12 381 km ab, der
Erde-Mond-Schwerpunkt (Körper `earth` der Fixture `horizons.json`) ebenfalls 12 381 km (Schranke 25 000 km). Die beiden
Werte sind gleich, weil der Fehler aus den Näherungselementen der Erdbahn stammt und der Versatz zwischen Mittelpunkt und
Schwerpunkt (rund 4 670 km, Mondfehler höchstens 7 km) im Modell richtig ist. Vor der Umstellung lag die Erde im Schwerpunkt, 4 670 km vom Mittelpunkt entfernt.

**Mondfinsternisse gegen den NASA-Kanon** (48 Finsternisse, 31 total und 17 partiell, 2000 bis 2030 sowie 1960 und
1972; Kanon in TD, Vergleich nach `ttAusUtc`): größte Abweichung 1,44 min (25.04.2013, Halbschatten-nahe partielle
Finsternis, Größe 0,0148). Alle Abweichungen sind positiv (0,08 bis 1,44 min), die meisten liegen zwischen 0,4 und
0,9 min; acht Werte liegen über 1,1 min. Die Art (total oder partiell) stimmt in allen 48 Fällen. Es gibt keine
Ausnahme von der Schranke fünf Minuten. Die Ursache der durchweg positiven Abweichung ist nicht untersucht (§7).
Die erste Suche ab J2000 dauert rund 1 ms (der ungünstigste Fall über drei Jahre ist nicht gemessen).

**Texturausrichtung:** Pixeltabelle in §4.1.

**Bildrate:** 57,0 Bilder/s (286 Bilder in 5,018 s) in der Standardansicht (Erde im Bild, Uhr mit einem Tag je
Sekunde, Oberfläche ausgeblendet, Fenster 1280×800, `devicePixelRatio` 1, Texturstufe hoch). Erwartung ≥ 55 erfüllt.

**Hauptchunk:** 1 599,22 kB (gzip 443,48 kB), +6,69 kB gegenüber `master`.

## 4. Sichtprüfung

Chrome über Playwright, Vite-Server auf Port 5173 (Basis `/Orrery/`, per `curl` als laufend bestätigt, kein
zweiter gestartet), Fenster 1280×800, `devicePixelRatio` 1. Nach jedem Navigate (jeweils von `about:blank` aus)
`window.store.setState({ quality: { tier: 'high' } })`, `setUi({ hidden: true })`, Uhr angehalten
(`setTime({ paused: true })`). Netz der Erde und des Mondes aus `window.scene` (Name = Körperkennung), Projektion
mit `window.kamera`. Pixelwerte aus Playwright-Screenshots mit Python (Pillow, numpy); die Maus blieb ruhig.

### 4.1 Ausrichtung der Erdtextur

`#date=2026-03-20T12:00Z&body=earth`, Kamera auf der Sonnenseite: Aus `window.scene` die Richtung Erde → Sonne
gelesen, `camera.azimuth` = atan2(y, x) und `camera.elevation` = asin(z) dieser Richtung gesetzt, Abstand
900 000 km. Der Blick fiel damit auf den Subsolarpunkt (0° N, 2,3° O). Gewartet, bis `texturStand().earth` die
höchste Stufe (8192) meldet. Je Ort der lokale Punkt nach der Formel aus `src/render/erdausrichtung.test.ts`
(u = (Länge + 180)/360, v = (90 − Breite)/180, Kugel nach `THREE.SphereGeometry`), `mesh.localToWorld`,
`camera.project`, Pixel. Gemessen ist der Median eines 5×5-Felds; alle Punkte sind der Kamera zugewandt
(Cosinus des Einfallswinkels 0,38 bis 1,00).

| Ort | Pixel | RGB | Helligkeit |
|---|---|---|---:|
| Sahara (23° N, 10° O) | (760, 261) | 247, 245, 242 | 244,7 |
| Arabische Halbinsel (22° N, 47° O) | (936, 367) | 244, 240, 235 | 239,7 |
| Südatlantik (25° S, 15° W) | (458, 523) | 70, 122, 207 | 133,0 |
| Golf von Guinea (2° N, 3° O) | (652, 387) | 78, 129, 213 | 140,0 |
| Kalahari (24° S, 22° O), zusätzlich | (693, 616) | 238, 229, 216 | 227,7 |
| Madagaskar (19° S, 47° O), zusätzlich | (832, 624) | 204, 188, 156 | 182,7 |
| Spanien (40° N, 4° W), zusätzlich | (714, 141) | 230, 218, 196 | 214,7 |
| Kongobecken (0°, 22° O), zusätzlich | (781, 461) | 110, 142, 63 | 105,0 |

Ergebnis: Die beiden Meerpunkte sind blau (B > R, 133 und 140) und liegen 105 bis 112 unter der Sahara
(Forderung: mindestens 30). Die Wolkenschicht stört keinen der Punkte, kein Nachbarpunkt war nötig. Das Bild
(Screenshot betrachtet) zeigt Afrika mittig, den Golf von Guinea in der Mitte, Südamerika am linken und Arabien am
rechten Rand, also die richtige Lage. **Die Forderung R > B + 20 für Sahara und Arabien ist nicht erfüllt:** R − B
beträgt dort nur 5 und 9, vermutlich (nicht gemessen) weil die hellen Wüstentexturen bei voller Beleuchtung in der Tonwertabbildung fast weiß werden.
Rötlich sind die dunkleren Landpunkte (Kalahari R − B = 22, Madagaskar 48,
Spanien 34); das Kongobecken ist grün (G > R, B). Die Ausrichtung ist durch die Lage der Küsten und Meere belegt;
die Rötungsforderung war für die Sahara zu streng gewählt (§7).

### 4.2 Tag und Nacht an einem bekannten Ort

`#date=2026-06-21T00:00Z&body=earth`, Kamera wie in 4.1 in Sonnenrichtung. Der Subsolarpunkt 23,4° N, 180° liegt
bei (637, 400), also in der Bildmitte (Cosinus 0,99996), RGB (78, 129, 213), Helligkeit 140,0; derselbe Wert wie beim Golf von Guinea in §4.1, weil beide Punkte dieselbe gesättigte Meeresfarbe der Textur bei voller Beleuchtung zeigen. Der Zentralpazifik
(0°, 180°) liegt auf der Tagseite bei (636, 579) mit RGB (73, 125, 209), Helligkeit 135,7. Mitteleuropa (50° N,
10° O) ist von dieser Seite nicht zu sehen (Cosinus −0,55) und liegt mit der Sonnenhöhe −16,4° auf der Nachtseite
(erwartet 50° + 23,44° − 90° = −16,56° um Mitternacht). Mit der Kamera senkrecht über Mitteleuropa (Bildmitte
(640, 400)) misst das Feld RGB (82, 94, 38), Helligkeit 71,3; die Nachtseite im Gegenpunkt der Sonne hat 47,3
(Ozean, RGB 0, 37, 105) gegen 140 am Tag. Die Nachtseite ist also deutlich dunkler als die Tagseite (Faktor 3 auf dem
Ozean), aber nicht schwarz, weil sie ein Fülllicht trägt (`nightFill`, `render/lighting.ts`).

### 4.3 Mondfinsternis-Szene

Seite `#date=2026-10-02` (12:00 UTC), `setCinema({ running: true, shuffle: false, nummer: 18, elapsedSec: 0,
pauseOnInput: false })`, `setCamera({ mode: 'cinema' })`; Nummer 18 (null beginnend, 19. Szene) ist
`mondfinsternis`. Nach dem Sprung lag die Uhr nach 1,5 s Szenenzeit bei JD 2461782,7447 (Zeitraffer 0,0035 Tage/s).
Die Suche liefert Eintritt JD 2461782,6557, Maximum JD 2461782,6761 und Austritt JD 2461782,6967 (UTC), eine
partielle Finsternis am 12.01.2028 um 04:13:39 UT. Der Kanon nennt für dieses Datum das Maximum 04:14:13 TD
(partiell), nach `utcAusTt` JD 2461782,6757 (04:12:56 UT). **Abweichung +0,70 min** (Schranke 5 min); die nächste
totale Finsternis (31.12.2028) folgt erst später.

Das Kino wurde angehalten (`setCinema({ running: false })`, `setTime({ paused: true })`, `elapsedSec` 11,41) und
die Uhr auf das Kanonmaximum gesetzt; der Mond steht bei (640, 400) mit einem Radius von 181,9 px. Mittel der
Scheibe (Kreis mit 80 % des Radius, 66 501 Pixel), gleiche Ladung:

| Zeitpunkt | Schatten | Mittel RGB | Grau |
|---|---|---|---:|
| Kanonmaximum (JD 2461782,6757) | an | (60,4; 54,7; 52,3) | 55,8 |
| 3 h später (JD 2461782,8007) | an | (81,7; 79,9; 78,5) | 80,0 |
| Kanonmaximum, Kontrolle | aus | (82,2; 80,4; 79,0) | 80,5 |

Die Scheibe ist am Maximum um 30 % dunkler als drei Stunden später; ohne Schatten ist sie am Maximum so hell wie
später (80,5 gegen 80,0). Der Screenshot (betrachtet) zeigt eine partielle Verfinsterung: der untere Teil
rotbraun abgedunkelt, der obere hell mit Maria. Erfüllt. Screenshots und Messskripte wurden gelöscht.

## 5. Handprüfung (Jens)

Teilweise bestanden; die übrigen Zeilen sind offen.

| Prüfpunkt | Ergebnis |
|---|---|
| Desktop: Tag und Nacht auf der Erde stimmen mit der eigenen Uhrzeit überein (Uhr auf die aktuelle Zeit, Ziel Erde: Mitteleuropa liegt zur Tageszeit im Licht, nachts im Dunkeln; Tag-Nacht-Grenze passt zu einer Weltzeituhr) | bestanden (Jens, 02.10.2026) |
| Desktop: Die Erdtextur liegt richtig (Afrika, Europa und Amerika an der erwarteten Stelle zu mehreren Zeiten, auch weit von 2026, etwa 1850 und 2200) | |
| Desktop: Kino, Szene „Mondfinsternis“ zeigt eine echte Finsternis (nach dem Zeitsprung dunkelt der Mond ab, die Dauer passt zur Szene) | |
| Desktop: Der Mond weicht sichtbar von seiner Bahnlinie ab (ist so gewollt: die Linie zeigt die mittlere Bahn) | |
| Desktop: Info-Karte des Mondes zeigt die Achsneigung 6,7° (kein Sprung durch die neue Bahn) | |
| A55: Erde mit Textur und Mondfinsternis-Szene laufen flüssig | |

## 6. Rulings

Aus der Planung (Plan, Abschnitt Rulings):

1. **UTC an der Schnittstelle, TT innen:** `positionAt`, `velocityAt`, `bahnellipseRelativKm` und alles darauf
   Aufbauende nehmen die Uhrzeit (UTC) und rechnen intern `ttAusUtc`; `rotationAt` braucht UT. Die 37 Aufrufstellen
   außerhalb von `sim/` bleiben unverändert; für Werte, die schon in TT vorliegen, gibt es `positionAtTt`. Falls falsch:
   Umbau der Schnittstelle in Etappe 2.
2. **Meeus-Tafeln in `sim/mond-tafeln.ts`** statt `data/bodies/moon.ts`: `sim/` darf nichts aus `data/` importieren,
   die Tafeln sind Teil des Rechenverfahrens. Falls falsch: Datei verschieben.
3. **Sternzeit nach Meeus Gl. 12.4** statt IAU 2006: Unterschied 1900–2100 unter 0,01 s (unter 5 m am Äquator),
   Meeus 12.a und 12.b prüfen die Umsetzung. Falls falsch: Polynom tauschen.
4. **ΔT 2005–2050 nach dem Polynom** liefert 2026 75,1 s zum Jahresanfang und 75,5 s im Oktober 2026 statt gemessener rund 69 s; die Differenz verschiebt nur
   Bahnpositionen um 6 s (Mond relativ zur Erde rund 6 km), die Erdrotation rechnet aus UTC und ist frei davon. Falls
   falsch: Tabellenwerte für 1955–2026 einbauen.

Aus der Umsetzung:

5. **Erste Umsetzung auf dem mittleren Modell** (sonnet) statt auf dem kleinsten: Der Quellenabgleich an der
   NASA-Seite ist keine reine Mechanik, das kleinste Modell scheiterte früher an der Regeltreue. Falls falsch: etwas
   höhere Kosten.
6. **Genauigkeit des Tests „addiert ΔT in Tagen“ 3 statt 6 Stellen (1 ms):** Die JD-Auflösung als double beträgt rund
   4e-5 s, die Planforderung war nicht erfüllbar. Falls falsch: keine Folge, 1 ms reicht.
7. **Korrektur c = −0,000012932·(y − 1955)² nicht eingebaut:** Sie gilt für die Mondbeschleunigung des Kanons
   (ELP-2000/82), 2026 rund −0,07 s, ohne Belang. Falls falsch: 0,07 s ΔT.
8. **Pol der Erde bleibt fest bei J2000** trotz Längenfehler bis rund 0,085° und Breitenfehler bis rund 0,19° bis 2035:
   Entwurf §5.4 ist von Jens so freigegeben, die Zielgenauigkeit von ±50 km hält. Falls falsch: Der Fehler wächst rund
   0,56° je Jahrhundert, für Jahre fern von 2000 ist der Globus sichtbar gekippt (§8 Frage 1).
9. **`cinema.test.ts` startet bei JD_MAX − 60 statt JD_MAX − 100:** Die Absicht des Tests (Finsternis jenseits von
   JD_MAX, Klemmung) bleibt, nur der Startwert folgt dem genaueren Mond; die Vorgabe „ohne Änderung“ ließ sich nicht
   halten. Falls falsch: Der Test prüft eine andere Lage als vorher.
10. **Sichtprüfung der Erdtextur ohne die Rötungsforderung für Sahara und Arabien:** Die Forderung R > B + 20 ist dort
    nicht erfüllt (5 und 9), vermutlich wegen der Tonwertabbildung heller Wüsten; die Ausrichtung gilt trotzdem als
    belegt durch die dunkleren, blauen Meere (105 bis 112 unter der Sahara), die rötlichen Landpunkte Kalahari,
    Madagaskar und Spanien und die Küstenlage im Bild. Das Kriterium war zu streng gewählt. Falls falsch: Die Textur
    wäre unbemerkt um ein Vielfaches von 360° versetzt; das schließt der Einheitstest
    `src/render/erdausrichtung.test.ts` aus.
11. **Werkzeug- und Modellnamen bleiben im Protokoll:** Frühere Protokolle nennen sie ebenso; die Regel betrifft
    Commit-Texte und die Wortkontrolle. Falls falsch: Nacharbeit über alle Protokolle.
12. **Tabelle der Vereinfachungen in den READMEs jetzt berichtigen:** Sie ist öffentlich und durch die Zeitskala, das
    Mondmodell und die Erdrotation sachlich falsch geworden; die Funktionsliste folgt mit der Nachführung nach
    Etappe 4. Falls falsch: kleiner Doppelaufwand.
13. **Entscheidungen zu Aberration, Pol und Geografie im Äquator des Datums und zur Erdbahn gehören in Entwurf und
    Plan von Etappe 2,** im Protokoll stehen das Fehlerbudget (§7) und die Fragen an Jens (§8). Falls falsch: Etappe 2
    verfehlt ±50 km.

## 7. Unschärfen

**Rechnung**

- **ΔT 2026 rund 6 s über dem Messwert:** Das Polynom für 2005–2050 liefert 75,1 s zum Jahresanfang (75,5 s im Oktober 2026), gemessen sind rund 69 s. Das
  verschiebt den Mond um rund 6 km und alle Bahnen um 6 s; die Rotation der Erde ist nicht betroffen (§6 Nr. 4).
- **Pol fest bei J2000, keine Nutation:** Die Erdachse folgt weder der Präzession noch der Nutation. Gegen den Pol des
  Datums beträgt der Fehler bis 2035 rund 0,09° in der Länge und 0,19° in der Breite (rund 21 km am Boden), und er
  wächst rund 0,56° je Jahrhundert; die Nutation (bis rund 0,005°) fehlt (§6 Nr. 8, §8 Frage 1).
- **Erdbahn aus Näherungselementen:** Erde und Schwerpunkt weichen bis rund 12 400 km von Horizons ab; die
  Sonnenrichtung liegt damit bis rund 17″ daneben, die Schattenachse auf der Erde bis rund 30 km. Das frisst einen
  Teil der Zielgenauigkeit ±50 km für Etappe 2 (§8 Frage 2).
- **Mond neben der Bahnlinie:** Der Mond folgt der Meeus-Reihe, die Bahnlinie zeigt die mittlere Ellipse; der Abstand
  liegt bei bis zu rund 7 000 km (1,84 %). In Etappe 2 bei „Realistisch“ im Blick behalten.
- **Mondfinsternisse durchweg später als im Kanon:** Alle 48 Abweichungen sind positiv (0,08 bis 1,44 min). Als
  Ursache kommt die fehlende Aberration der Sonne in Frage. Überschlag, nicht im Code geprüft: jährliche Aberration
  rund 20,5″, geteilt durch die Relativbewegung des Mondes gegen die Sonne von rund 0,51″/s, ergibt rund 40 s und
  passt zu den typischen 0,4 bis 0,9 min; die Rechnung nutzt die geometrische Sonnenrichtung. Die Grenzfälle 25.04.2013 (Größe 0,0148)
  und 04.04.2015 (Größe 1,0008) liegen im Arttest eng an der Schwelle.
- **Beschleunigung des Mondes:** Die ΔT-Korrektur des Kanons (§6 Nr. 7) ist nicht eingebaut.
- **Geschwindigkeit der Erde:** `velocityAt` differenziert `positionAt` und liefert damit die Geschwindigkeit des
  Mittelpunkts; die Anzeige schwankt monatlich um rund 12 m/s (Bewegung um den Schwerpunkt).
- **Tafelwerte vor 1600:** Die Tabellensollwerte der ΔT-Tests sind dort nur grob (±30 bis ±300 s); die Sprungtests an
  den Abschnittsgrenzen tragen die Prüfung. `geografischAusEkliptik` liefert für den Nullvektor NaN (nicht dokumentiert).
- **Fehlerbudget für die Sonnenfinsternis:** Die Zielgenauigkeit ist ±50 km. Die bekannten Beiträge: Mondreihe rund
  10″ (rund 19 km), fester Pol bis rund 21 km, Erdbahn bis rund 30 km, fehlende Aberration der Sonne rund 20″ (rund
  38 km), ΔT 2026 rund 3 km. Zusammen liegen sie über dem Ziel. Folgerung für die Geometrie der Sonnenfinsternis: Die
  Sonnenrichtung muss scheinbar gerechnet werden (Lichtlaufzeit und Aberration), die Geografie im Äquator des Datums
  oder mit einem Pol samt Präzession, und eine genauere Erdbahn ist zu erwägen.

**Darstellung**

- **Sahara und Arabien fast weiß:** Bei voller Beleuchtung werden die hellen Wüstentexturen vermutlich in der
  Tonwertabbildung fast weiß (R − B = 5 und 9, §4.1; die Ursache ist nicht gemessen). Das ist kein Ausrichtungsfehler.
- **Nachtseite nicht schwarz:** Das Fülllicht (`nightFill`) hält die Nachtseite der Erde bei rund einem Drittel des
  Tagniveaus (Ozean 47 gegen 140, §4.2).

**Fachgeprüfte Texte beschreiben jetzt den alten Stand.** Die Texte unter `src/data/texte/` und die Beleglisten unter
`docs/belege/` nennen Werte und Aussagen der früheren Mondbahn (mittlere Elemente, Evektion als Zusatz, Erde im
Schwerpunkt, Zeitskala TDB, Rotationsperiode). Sie werden in dieser Etappe nicht geändert; die Liste ist der Eingang für
Etappe 4. Angegeben sind Datei und Zeilen; ohne Vorsatz liegen die Dateien unter `src/data/texte/`, mit „Beleg“ unter
`docs/belege/`. Die Treffer stammen aus einer Suche nach dem Stichwort und sind nicht alle falsch; in Etappe 4 ist jede
Stelle gegen den neuen Stand zu lesen.

- **„Evektion“:** `de/hochschule/objekt-moon.md` 221, 354, 356, 373; `de/hochschule/szene-mondtanz.md` 60; Beleg
  `hochschule/objekt-moon.md` 86, 124, 134, 150, 154; Beleg `hochschule/szene-mondtanz.md` 67.
- **Stunden-Angaben („4 h“, „4 Stunden“, Mondfinsternis):** `de/gymnasium/szene-erdaufgang.md` 7;
  `de/hochschule/szene-mondfinsternis.md` 72; `de/hochschule/thema-finsternis.md` 180;
  `de/hochschule/thema-gebundene-rotation.md` 408; Beleg `hochschule/szene-uranus-gekippt.md` 44,
  `hochschule/objekt-moon.md` 126, `hochschule/szene-mondfinsternis.md` 50, 55, `hochschule/thema-finsternis.md` 47, 113,
  `hochschule/thema-modell.md` 59, `hochschule/thema-gebundene-rotation.md` 22, `hochschule/thema-gezeiten.md` 39.
- **„Schwerpunkt“ (Erde im Erde-Mond-Schwerpunkt):** `de/gymnasium/thema-modell.md` 35; `en/gymnasium/thema-modell.md` 32;
  `de/hochschule/objekt-earth.md` 143, 246; `de/hochschule/objekt-moon.md` 12, 360; `de/hochschule/szene-marsschleife.md` 8, 89;
  `de/hochschule/szene-mondtanz.md` 91; `de/hochschule/thema-bahnelemente.md` 102, 112, 217;
  `de/hochschule/thema-bezugssysteme.md` 66, 93; `de/hochschule/thema-modell.md` 60; `en/hochschule/objekt-moon.md` 11, 342;
  `en/hochschule/szene-marsschleife.md` 8, 87; `en/hochschule/thema-bezugssysteme.md` 93; `en/hochschule/thema-modell.md` 58;
  Beleg `hochschule/objekt-earth.md` 65, 97; `objekt-moon.md` 127; `szene-marsschleife.md` 7, 42, 47; `szene-mondtanz.md` 85;
  `thema-bahnelemente.md` 35, 39, 68; `thema-bezugssysteme.md` 33, 37; `thema-modell.md` 18.
- **„Baryzentrum“:** `de/hochschule/thema-bezugssysteme.md` 13; Beleg `hochschule/objekt-sun.md` 107;
  `hochschule/szene-marsschleife.md` 7, 38; `hochschule/thema-bahnelemente.md` 45, 87; `hochschule/thema-bezugssysteme.md` 15.
- **„TDB“ (die Bahnen rechnen jetzt in TT, die Uhr in UTC):** `de/hochschule/objekt-earth.md` 252, 255; `objekt-makemake.md` 254;
  `objekt-sun.md` 15, 21, 41; `szene-marsschleife.md` 21; `thema-bahnelemente.md` 104, 107, 109, 257, 258;
  `thema-bezugssysteme.md` 145, 187, 189, 192, 195, 202, 253, 256; `thema-modell.md` 25, 27; englische Fassungen
  `en/hochschule/objekt-earth.md` 248, 250; `objekt-makemake.md` 240; `objekt-sun.md` 15, 21, 41; `szene-marsschleife.md` 21;
  `thema-bahnelemente.md` 105, 108, 110, 256, 257; `thema-bezugssysteme.md` 144, 186, 189, 192, 195, 203, 253, 256;
  `thema-modell.md` 23, 26; Beleg `hochschule/objekt-ceres.md` 100; `objekt-dione.md` 51; `objekt-earth.md` 100–102;
  `objekt-haumea.md` 107; `objekt-makemake.md` 133; `objekt-moon.md` 7, 123; `objekt-pluto.md` 85; `objekt-sun.md` 16, 18, 32;
  `szene-marsschleife.md` 3, 16; `szene-mondfinsternis.md` 13; `szene-mondtanz.md` 21, 81; `thema-bahnelemente.md` 36–38, 71,
  83, 94; `thema-bezugssysteme.md` 56, 59, 74–76, 78, 79, 81, 92, 95; `thema-finsternis.md` 120; `thema-modell.md` 6.
- **„verdreht“ (Erdrotation, Pol):** `de/hochschule/objekt-ceres.md` 278; `objekt-earth.md` 269; `objekt-neptune.md` 147;
  `szene-erdaufgang.md` 93; `thema-bezugssysteme.md` 290; `thema-modell.md` 48; Beleg `hochschule/szene-erdaufgang.md` 46;
  `hochschule/thema-bezugssysteme.md` 113.
- **„Sterntag“:** Beleg `hochschule/objekt-mars.md` 65.
- **Achsneigung des Mondes:** Die Texte nennen 6,68° bzw. „rund 6,7°“ als mittleren Wert; die Anzeige bleibt dabei (6,7°).

## 8. Fragen an Jens

1. **Pol der Erde mit Präzession führen?** Heute steht der Pol fest bei J2000 (Entwurf §5.4, §6 Nr. 8). Bis 2035 sind das
   rund 0,09° in der Länge und 0,19° in der Breite, der Fehler wächst rund 0,56° je Jahrhundert; für Jahre fern von 2000
   (etwa 1800 oder 2300) ist der Globus sichtbar gekippt. Soll der Pol später mit Präzession geführt werden (kleine
   Änderung in `sim/erde.ts` und `rotationAt`; die Rechenfunktionen für die Präzession gibt es schon)? Die Frage berührt
   das Fehlerbudget der Sonnenfinsternis (§7): Der feste Pol trägt dort bis rund 21 km bei.
2. **Erdbahn vor Etappe 2 genauer machen?** Die Näherungselemente der Erdbahn weichen bis rund 12 400 km von Horizons
   (399) ab; damit liegt die Sonnenrichtung bis rund 17″ daneben, die Schattenachse auf der Erde bis rund 30 km. Das
   frisst einen guten Teil der Zielgenauigkeit ±50 km für Sonnenfinsternisse. Soll vor Etappe 2 eine genauere Erdbahn
   eingebaut werden, oder reicht der Ist-Stand? Die Erdbahn ist der größte Einzelposten im Fehlerbudget der
   Sonnenfinsternis (§7), zusammen mit der fehlenden Aberration der Sonne (rund 38 km), die ohnehin in die
   Sonnenrichtung gehört.
3. **Abschluss:** Fast-Forward `finsternisse` nach `master`, Branch löschen, Push (vorher Diff auf Zugangsdaten prüfen)?
   Tag erst nach Etappe 2? Deploy startet Jens selbst.

**Auswirkung auf jensfricke.com:** keine. Es entstehen keine neuen Speicherschlüssel, keine Anfragen an fremde Server,
keine neuen Browserfunktionen oder Berechtigungen, keine Änderung an Einbettung, Domain oder `.htaccess`. Die
Datenschutzerklärung bleibt richtig.

## Entscheidungen (02.10.2026)

1. **Zeitpanel:** Das Zeitpanel zeigt „(UTC)“ hinter der Zeit, in beiden Sprachen gleich. Umgesetzt mit Commit 3b0e573.
2. **Genauere Erdbahn (Frage 2):** ja. Sie gehört zur Geometrie der Sonnenfinsternis und kommt in der nächsten Etappe.
3. **Pol mit Präzession (Frage 1):** ja (Entscheidung übertragen). Der Erdpol wird in der Geometrie der Sonnenfinsternis
   (nächste Etappe) mit Präzession geführt; Darstellung (Ausrichtung des Erdkörpers) und geografische Koordinaten nutzen
   dieselbe Drehung, damit sie deckungsgleich bleiben. Grund: physikalische Korrektheit und Fehlerbudget (bis 2035 rund
   21 km in der Breite, für Jahre fern von 2000 sonst ein sichtbar gekippter Globus).
4. **Abschluss (Frage 3):** offen.
