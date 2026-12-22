# Abnahme Finsternisse (Gesamt)

## 1. Umfang

Entwurf `docs/superpowers/specs/2026-10-02-finsternisse-design.md` (02.10.2026, mit Nachträgen §13 bis §16), Plan der
Abschlussetappe `docs/superpowers/plans/2026-10-03-finsternisse-etappe5.md`. Gesamtabnahme der Etappen 1 bis 4 auf dem Branch
`finsternisse` (Abzweig von `master` `82a9107`, v0.8.0): Der Mond wirft einen sichtbaren Schatten auf die Erde, Sonnenfinsternisse
sind berechenbar, und eine Ereignisliste führt 36 Finsternisse 2026 bis 2035 in die Ansicht. Jede Etappe hat ein eigenes Protokoll
(`docs/finsternisse-etappe{1,2,3,4}-abnahme.md`); dieses hier fasst zusammen, was für den Abschluss zählt. Zusammen 78 Commits
(`git log --oneline 82a9107..HEAD`, 15 + 14 + 27 + 20 + 2) und dazu dieses Protokoll.

- **Etappe 1 „Erde und Mond genau“** (Entwurf und Plan `5d411fe`, `67a7f34`; Umsetzung `fd33d0c` bis `0b26189`; Protokoll `66991d5`
  bis `ed2ae45`, 15 Commits): ΔT und Umrechnung zwischen UTC und TT, Erdrotation aus der Sternzeit Greenwich, Mond nach Meeus
  Kapitel 47, Erde im Mittelpunkt statt im Erde-Mond-Schwerpunkt, Mondfinsternissuche auf fünf Minuten gegen den NASA-Kanon;
  das Zeitpanel nennt „(UTC)“ (`3b0e573`). Die Uhr bleibt UTC, die Bahnen rechnen in TT.
- **Etappe 2 „Sonnenfinsternis-Geometrie“** (`c341e17` bis `aa5c610`, 14 Commits): Erde nach VSOP87 (295 km gegen Horizons), Pol
  mit Präzession in Rechnung und Darstellung, Lichtlaufzeit zwischen Schattenwerfer und Empfänger, `sim/sonnenfinsternis.ts`
  (acht Kanonfälle: Zeit höchstens 0,23 min, Ort höchstens 5,2 km), Zentrallinie auf der Erde (flüchtiges `ui.zentrallinie`).
- **Etappe 3 „Ereignisse“** (`9a47af6` bis `f77da73`, 27 Commits, darunter der Nachtrag „Schatten und Finsternisgebiet“ ab
  `e29f521`): 36 Ereignisse, Karte „Ereignisse“ (Taste K, Knopf ◐), Ereignisansicht mit 60-Sekunden-Ablauf, Hinweiszeile und
  Haltepunkt, Deep Link `#event=`, Webseite `/ereignisse/{de,en}/`; Kernschatten mit Standardeinstellungen sichtbar (Monde ohne
  `umbra` werfen Schwarz), Finsternisgebiet auf 80 % abgedunkelt mit Randlinie.
- **Etappe 4 „Nachführung der Texte“** (`22dc0c4` bis `b552159`, 20 Commits): fachgeprüfte Hochschul-, Gymnasial- und
  Grundschultexte, Beleglisten und READMEs auf den neuen Rechenstand; eine Codeberichtigung (Drehung der Körper außer der Erde in
  TT, `7580271`).
- **Etappe 5 „Abschluss“** (`cc1dece`, `91679ee`, dieses Protokoll): automatische Vorprüfung am Desktop (§4) und
  Gesamtprotokoll.

- **Nacharbeit vor dem Abschluss** (Plan `docs/superpowers/plans/2026-10-03-finsternisse-etappe5-nacharbeit.md`, Jens 03.10.2026):
  `dc5f3bf` Die Kino-Szene „Mondfinsternis“ springt auf die nächste totale Finsternis (ab 03.10.2026 die vom 31.12.2028; partielle
  werden übersprungen, höchstens 12 Versuche); `e8d3964` englisches Datum „12 Aug 2026, 10:06“ app-weit wie auf der Ereignisseite
  (Deutsch unverändert); `8a787e9` Sprachlink der statischen Seiten auf das Verzeichnis; `9718098` Laufzeitschranke der Szenensuche
  1000 ms (einzeln rund 115 ms); `ee299a4` Tests ohne Konsolenausgabe, Zeilenenden von `scripts/doku-vorlage.test.ts` wie vorher (LF).
  Geprüft auf Spezifikation und Qualität: kein Befund außer zwei Kleinigkeiten (Konsolenausgabe im Test, CRLF statt LF), beide mit
  `ee299a4` behoben.

Alle Commits von Jens Fricke. Keine neue Abhängigkeit; die einzige Änderung an `package.json` ist der Build-Schritt
`ereignisse-bauen.ts`. Die Version in `package.json` steht noch auf 0.8.0 und wird beim Abschluss angehoben (§8 Frage 2).

## 2. Zahlen

| Größe | `master` (`82a9107`, v0.8.0) | Branch (`ee299a4`, Stand nach der Nacharbeit) |
|---|---:|---:|
| Tests | 5845 | 6149 (165 Dateien, +304) |
| Katalog (`literatur.ts`) | 761 | 763 (`meeus-1998`, `bretagnon-1988`, Etappe 4) |
| Quellenkarten | 92 | 92 |
| Hauptchunk | 1 592,53 kB | 1 631,29 kB (+38,76 kB, gzip 453,65 kB) |

Frische Durchläufe auf `ee299a4` (03.10.2026): `npm run lint` ohne Meldung, `npx tsc -b --noEmit` Ausgang 0, `npm test` (165 Dateien,
6149 Tests, alle grün), `npm run build` Ausgang 0 (Hauptchunk `dist/assets/index-BrF1GPJ7.js`, 1 631,29 kB). Die Nacharbeit
berührt weder `literatur.ts` noch `quellen.ts`; die Zahlen von Katalog und Quellenkarten stammen aus
dem Protokoll der Etappe 4 und gelten damit unverändert (vor Etappe 4 hatten `literatur.ts` und `quellen.ts` gegenüber
`master` keine Änderung). Die Frageschwelle für den Hauptchunk (+50 kB gegenüber 1 592,53 kB, ab 1 642,53 kB) ist nicht erreicht.

## 3. Wort- und Trailerkontrolle

Nach der lokalen Projektanleitung geprüft: Trailerprüfung über alle 78 Commits seit `82a9107` (Summe der Treffer 0; alle von Jens
Fricke) und Baumkontrolle (leer), jeweils nach dem Muster der Anleitung; dieses Protokoll nennt sie nur als Verweis. Dasselbe gilt für
den Commit dieses Protokolls.

## 4. Automatische Vorprüfung am Desktop

Alle Zeilen aus §5 der vier Etappenprotokolle, dazu die Jupitermond-Zeile aus den Entscheidungen der Etappe 3 (Nr. 5), zu
einer Liste zusammengefasst; doppelte Zeilen stehen einmal und nennen beide Herkünfte. „Herkunft“ nennt die Etappe und die Zeile
in deren §5, von oben gezählt (E1 Z1 ist die erste Zeile von §5 der Etappe 1).

**Messbedingungen.** Entwicklungsserver (`npm run dev`, Basis `/Orrery/`), Fenster 1280×800, `devicePixelRatio` 1, Qualität
„hoch“, Oberfläche ausgeblendet (außer wo die Oberfläche selbst geprüft wird), Uhr angehalten (`setTime({ paused: true })`
und `setCinema({ running: false })`), Kino mit `pauseOnInput: false`, Maus ruhig. Alle Aufnahmen mit Standardeinstellungen und
normaler Textur (Erdtextur Stufe 2048 bis 8192, `texturStand()` vor jeder Aufnahme gelesen). Bildmessungen mit Python
(Pillow, numpy) an Playwright-Screenshots; Differenzbilder in derselben Ladung nach 8 bis 9 s Einschwingen der Kamera
(Kontrollbild jeweils 0 abweichende Pixel, wo nicht anders vermerkt); Bildrate nur mit eigenem rAF-Zähler. Handgerät
(A55) nur als Geräteemulation (412×915, Skalierung 2,625, `isMobile`, `hasTouch`, Seite im Vordergrund) auf dem Desktop mit
GPU: Die Werte sind Vorinformation, keine Aussage über das Gerät. Die Kino-Messung „Mondfinsternis ab heute“ wurde
wiederholt, weil die erste Ladung mit der Standard-Zeitrate von einem Tag je Sekunde startete und den Anfang der Szene
übersprang; maßgeblich ist die Wiederholung mit eingestellter Rate.

| Herkunft | Prüfpunkt | Messweg | Ergebnis |
|---|---|---|---|
| E1 Z1, E2 Z4 (Tag und Nacht) | Tag-Nacht-Grenze der Erde stimmt mit der Uhrzeit überein | Sonnenstand im Erdkoordinatennetz aus den Szenenobjekten (`earth.worldToLocal(sun)`) gegen eine unabhängige Rechnung (Sonnenort nach Meeus, Kapitel 25, Näherung; mittlere Sternzeit Greenwich), zu drei Zeiten; dazu Kamera 90° östlich des Unterpunkts auf dem Äquator (Abstand 3,5 Erdradien), Tag-Nacht-Kante als Knick der Ozeanhelligkeit je Bildspalte (Anpassung eines Knicks an die Medianhelligkeit der Ozeanpixel) | bestanden (Rechnung). Unterpunkt der Sonne, App gegen Rechnung: jetzt (JD 2461316,4624, 02.10.2026 23:06 UTC) (−3,8704°; −169,1499°) gegen (−3,8696°; −169,1531°), Abweichung 0,001° und 0,003°; 1850-03-20 12:00 UTC (−0,1782°; 1,9244°) gegen (−0,1807°; 1,9181°), 0,003° und 0,006°; 2200-03-20 12:00 UTC (−0,1088°; 1,8517°) gegen (−0,1122°; 1,8437°), 0,003° und 0,008°. Bild: Der Knick der Kante liegt in allen drei Aufnahmen bei demselben Bildpunkt, 6 Pixel (1,3°) von der Mitte, mit identischer Anpassung (Ebene 47,3, Steigung 0,36, Restabweichung 1,1); der Versatz ist also die Weichheit der Kante (Nachtaufhellung 0,25, Tonwertabbildung), nicht von der Zeit abhängig, und als absoluter Wert nicht belastbar. Nachtseite: Mitteleuropa (48° N, 10° O) am 02.10.2026 23:06 UTC bei Sonnenhöhe −46°; Atlantik (35° N, 30° W) nachts Summe der Bildwerte 47,3 gegen 91,0 zwölf Stunden später (Verhältnis 0,52), Mitteleuropa nachts 60,7 gegen 132,5 tags. Die Nachtseite ist aufgehellt (Standard „Nachtaufhellung“ 0,25), Land bleibt nachts sichtbar (Sahara 186,6 gegen 209,2 tags) |
| E1 Z2, E2 Z4 (Textur) | Kontinente liegen zu fernen Zeiten richtig (Afrika, Europa, Amerika; 1850 und 2200) | Kamera auf den unabhängig gerechneten Unterpunkt der Sonne (Sonne im Zenit), Abstand 3,5 Erdradien; Bildfarbe (5×5 Pixel) an den projizierten Orten, Land gegen Wasser nach Farbe | bestanden. 1850-03-20 12:00 UTC und 2200-03-20 12:00 UTC je 9 von 9 Orten richtig: Land Sahara (23° N, 12° O) (246, 242, 236), Sudan (14° N, 30° O), Arabien (24° N, 45° O), Kongo (0°, 22° O) (110, 141, 58), Madagaskar (19° S, 46,5° O); Wasser Atlantik (5° N, 25° W) (71, 123, 208), Golf von Guinea (2° N, 3° O) (72, 120, 199), Südatlantik (15° S, 5° W), Indischer Ozean (10° S, 60° O) (50, 98, 186). Sichtprüfung der Bilder: Mittag 1850 zeigt Afrika und Arabien im Licht (Unterpunkt bei 2° O), die Ansicht aus 92° O zeigt Indien, Südostasien und Australien an der erwarteten Stelle; 02.10.2026 23:06 UTC zeigt die Sonne über dem Pazifik (−169°) und Amerika zur Nachtseite hin. Textur 2048 (1850, 2200) und 8192 (jetzt) |
| E1 Z3, E2 Z5 | Kino-Szene „Mondfinsternis“ zeigt eine echte Finsternis, Dauer passt | Szene 18 mit `setCinema({ running: true, shuffle: false, nummer: 18 })` und `setCamera({ mode: 'cinema' })`, Uhr vor dem Start auf die Rate 0,0035 Tage/s; Mondscheibe (innere 90 %) als Mittelwert der Bildwerte je Aufnahme, Zeitreihe aller 0,8 s über 41 s (`performance.now()`), Himmel zum Vergleich. Zwei Aufgangszeiten: heute und 01.02.2026 | bestanden. Ab 01.02.2026 (springt auf die Finsternis 03.03.2026): Mond 71,4 bei 1,6 s, fällt gleichmäßig auf 12,2 bei 14,6 s, Minimum 10,8 (Himmel 9,3), bleibt bis 38 s unter 13 und steigt am Szenenende auf 16,8 (41,5 s); die ersten zwei Aufnahmen (Kamera fliegt zum Mond, 14,8 und 19,1) zählen nicht. Ab heute (02.10.2026) springt die Szene auf die nächste Mondfinsternis nach Modell, die partielle vom 12.01.2028 (JD 2461782,65): Mond 62,6 bei 2,5 s, Tiefstwert 56,5 bei 8,1 s, Höchstwert 82,5 bei 29 s (Himmel 12), also nur 31 % Einbruch, keine Totalität. Das entspricht der Beschreibung der Szene („nächste Finsternis“), wirkt aber unspektakulär (§8) |
| E1 Z4 | Der Mond weicht sichtbar von seiner Bahnlinie ab | Maßstab „Realistisch“, Kamera auf der Erde 900 000 km (Elevation 1,2 rad), Abstand des Mondmittelpunkts zur Polylinie `bahn-moon` (513 Punkte, projiziert) in Pixeln, acht Zeiten im Abstand 3,5 Tage über 24,5 Tage | bestanden. Abstände in Pixeln: 6,97; 4,28; 0,31; 1,02; 0,86; 2,89; 6,74; 3,76 (1 Pixel ≈ 1 300 km, Mondradius 1,3 Pixel); größter Abstand 6,97 Pixel, rund 9 000 km, etwa 5 Mondradien |
| E1 Z5 | Info-Karte des Mondes zeigt die Achsneigung 6,7° | Ziel Mond, Oberfläche sichtbar, Text der Info-Karte (DOM) | bestanden. Datenzeile „Achsneigung 6,7°“ (Gymnasium), im Fließtext „Die Achse des Mondes steht 6,7° gegen seine eigene Bahn“; Zeit im Zeitpanel mit „(UTC)“ |
| E1 Z6, E2 Z7 | A55: Erde mit Textur und Mondfinsternis-Szene laufen flüssig | Geräteemulation (412×915, Skalierung 2,625), rAF-Zähler 5 bis 6 s | nur von Hand prüfbar (echtes Gerät nötig). Vorinformation (Desktop-GPU, Qualitätsstufe „mittel“ automatisch gewählt): Erde 60,0 Bilder/s, längstes Bild 16,9 ms; Szene „Mondfinsternis“ 60 Bilder/s, längstes 16,8 ms; Erde nach der Szene 60 Bilder/s, längstes 16,9 ms |
| E2 Z1 | Kernschatten am Maximum 02.08.2027, Maßstab „Realistisch“: dunkler Fleck über Ägypten und Rotem Meer, Radius rund 130 km, Mitte rund 20 km vom Zentralpunkt | Ereignisansicht 02.08.2027 per Karte, Uhr auf 2461619,92121 (10:06:32 UTC) angehalten, Zentrallinie aus, Schatten an gegen aus (`display.shadows`) und gegen 12:06; Projektion des Zentralpunkts (25,4974° N, 33,2074° O) nach dem Netz der Erde (639,74; 399,17), 24,9 km je Pixel | bestanden. Kontrolle 0 Pixel. Kernzone (Summe RGB ≤ 6, an gegen aus) 210 Pixel, Schwerpunkt (640,45; 399,0), 0,73 Pixel oder 18 km vom Zentralpunkt (Soll rund 20 km); gleichwertiger Radius 8,2 Pixel, 204 km (größer als die 130 km der Rechnung, weil die Tonwertabbildung unter rund 1 % Direktlicht auf 0 setzt). Summe der Bildwerte im 100-km-Kreis (4 Pixel Radius): Schatten an 0,3, aus 713,7, zwei Stunden später 714,0 (an/aus 0,0 %); 229 km 7,0 gegen 689,0 (1,0 %); 374 km 87,3 gegen 653,6 (13,4 %). Farbe der Kernzone (0,1; 0,1; 0,1) gegen (242; 238; 233) ohne Schatten |
| E2 Z2, E3 Z4 | Zentrallinie: gelbe Linie vom Atlantik über Nordafrika nach Arabien, endet am Schatten | Ereignisansicht 02.08.2027 am Haltepunkt (JD 2461620,0334) und bei 10:06:32 und 10:36:32 UTC, Zentrallinie an gegen aus, Linienfarbe (229, 207, 135) mit Toleranz, nächstes gelbes Pixel zu projizierten Orten, Abstand der Linie zum Schwerpunkt der Kernzone | bestanden. Kontrolle 0 Pixel, 2 432 gelbe Pixel (Linie und Gebietsrand), 0 ohne Linie. Nächstes gelbes Pixel zum Zentralpunkt 0,4 Pixel, Jeddah 0,5, Luxor 1,8, Gibraltar 3,4, Algier 5,5, Tripolis 7,2, Aden 10,4 (grobe Ortslagen, nicht jeder Ort liegt genau auf der Linie). Bild betrachtet: Linie vom Atlantik über Marokko, Libyen und Ägypten zum Roten Meer. Linie endet am Schatten: nächstes gelbes Pixel zum Kernzonenschwerpunkt 3,6 Pixel (10:06:32) und 3,3 Pixel (10:36:32) |
| E2 Z3, E3 Z4 | Zeitraffer: Linie und Schatten wandern gemeinsam nach Osten, kein Ruckeln, flüssiges Bild | Kernzonenschwerpunkt und Linienende zu 10:06:32 und 10:36:32 UTC (siehe vorige Zeile); rAF-Zähler in den ersten 5 s des Ablaufs 02.08.2027, zweimal | bestanden. Kernzone wandert in 30 Minuten von (640,5; 399,0) nach (736,3; 409,3), 96 Pixel nach Osten (rund 2 400 km), Linienende bleibt 3,3 bis 3,6 Pixel am Schatten. Bildrate 300 Bilder in 4,99 s (60,1 Bilder/s) in beiden Läufen, längstes Bild 17,0 und 16,9 ms. Ob das Auge Ruckeln sieht, bleibt Handprüfung (Zeile „Ablauf“) |
| E2 Z6 | Der Mond wirft keinen sichtbar versetzten Schatten (Lichtlaufzeit 30 bis 45 km) | Mitte der Kernzone gegen Zentralpunkt der Rechnung (siehe Kernschatten) | bestanden. Mitte der Kernzone 0,73 Pixel (18 km) vom Zentralpunkt, der erwartete Lichtlaufzeitversatz (1 bis 2 Pixel) ist darin nicht vom Pixelmaß zu trennen; kein sichtbarer Versatz |
| E3 Z1 | Taste K öffnet die Karte „Ereignisse“, nach Jahren gegliedert, „nächste“ im sichtbaren Bereich, Tab bleibt im Dialog, Esc gibt den Fokus zurück | Knopf „Ereignisse (K)“ fokussiert und geklickt, danach DOM: Überschriften, `aria-current`, Lage gegen den Bildlaufbereich; 50 mal Tab, 10 mal Umschalt+Tab mit `activeElement`; Esc; danach Taste K und Esc | bestanden. 36 Einträge, Überschriften 2026 bis 2035; „nächste“ ist Ringförmige Sonnenfinsternis 06.02.2027, 15:59 (UTC) mit `aria-current`, Lage y 393 bis 463 im Bildlaufbereich y 188 bis 668 (Bildlauf 155 Pixel); `aria-modal` wahr; in allen 60 Tabschritten blieb der Fokus im Dialog; Esc schließt (0 Dialoge) und setzt den Fokus auf den Knopf „Ereignisse (K)“; per Taste K geöffnet und mit Esc geschlossen: Fokus wieder beim Dokument (`BODY`), wie vor dem Öffnen |
| E3 Z2 | A55: Knopf ◐ neben dem „?“-Knopf ohne Überlapp, Tippen öffnet die Karte, Liste mit dem Finger scrollbar, „Ansehen“ startet | Geräteemulation, Rechtecke der Knöpfe, `tap()`, Wischen per Touch-Ereignissen (CDP `Input.dispatchTouchEvent`), „Ansehen“ per Tippen | nur von Hand prüfbar (echtes Gerät und Finger). Vorinformation: Knopf ◐ x 304 bis 348, Knopf „Info und Hilfe“ x 356 bis 400, beide y 12 bis 56, Abstand 8 Pixel, kein Überlapp; Tippen öffnet den Dialog (x 12 bis 400, y 114 bis 801), „nächste“ bei y 424 bis 546; Wischen 300 Pixel hob die Bildlaufposition von 211 auf 496 (die Geste `synthesizeScrollGesture` blieb ohne Wirkung, die einzeln gesendeten Touch-Ereignisse wirkten); Tippen auf „Ansehen“ startete die Ereignisansicht (`sofi-2027-08-02`) |
| E3 Z3 | „Ansehen“ bei der Sonnenfinsternis 02.08.2027: Erde füllt das Bild, Hinweiszeile oben, Zeit läuft in rund 60 s und hält an, Linie von Nordafrika nach Arabien, Kernschatten wandert mit, Maßstabsabschnitt zeigt den Hinweis | Karte → „Ansehen“; `ui.ereignis`, `[role=status]`, Zeitstempel mit `performance.now()` bis `paused: true`, Silhouette der Erde aus der Projektion (Radius in Pixeln), DOM des Maßstabspanels | bestanden (Messwerte). Hinweis „Totale Sonnenfinsternis · 02.08.2027, 10:06 (UTC)“ mit „Beenden (Esc)“, oben mittig x 455 bis 825, y 12 bis 42. Ablauf bis zum Halt 60,3 s Wanduhr; Uhrzeit vorher 07:25 UTC (JD 2461619,8093, aus Rate und Haltepunkt), nachher 12:48 UTC (JD 2461620,03338), Rate 0,0037389 Tage/s; danach `paused: true`, `stopJd` `null`, Ansicht bleibt stehen. Zentrallinie `true`, Kamera auf der Erde im Abstand 22 298,5 km (3,5 Erdradien). Karte schließt beim Start (0 Dialoge). Maßstabsabschnitt: „Während der Finsternis gilt der echte Maßstab.“ (Erdradius dargestellt 6 371 km, die Voreinstellung im Zustand bleibt „Schaubild“). Erdscheibe: Radius 255,7 Pixel, 20,1 % der Bildfläche, 63,9 % der Bildhöhe; ob das „das Bild füllt“, ist eine Frage des Auges (§8) |
| E3 Z5 | „Ansehen“ bei der Mondfinsternis 03.03.2026: Kamera auf dem Mond, dunkelt zum Maximum ab (fast schwarz, dann hell), keine gelbe Linie | Karte → „Ansehen“, 99 Aufnahmen über den ganzen Ablauf (alle 0,55 s), Mondscheibe (innere 90 %) als Mittelwert, gelbe Pixel mit Linienfarbe in jeder Aufnahme | bestanden. Ziel Mond, Abstand 6 949,6 km, `ui.zentrallinie` falsch, Hinweis „Totale Mondfinsternis · 03.03.2026, 11:33 (UTC)“. Halt nach 59,98 s (JD 2461103,0574). Mond: erste 6 Aufnahmen Kameraflug (7 bis 15), dann 59, fällt gleichmäßig auf 9 (ab rund 14 s), bleibt bis rund 40 s bei 9 bis 10 und steigt bis 65 am Ende; Himmel in der Szene rund 8 bis 9. Gelbe Pixel in allen 99 Aufnahmen: 0 |
| E3 Z6 | Ereignisansicht verlassen per Esc und Knopf „Beenden“: Hinweis weg, Linie erloschen, Kamera wieder vor der Erde im eigenen Maßstab; ebenso beim Klick auf einen anderen Körper im Baum und beim Laden einer gespeicherten Ansicht | Je Weg frische Ladung, Ereignis `sofi-2027-08-02` per Karte, Zustand 3,5 bis 5 s nach der Aktion: `ui.ereignis`, `ui.zentrallinie`, Sichtbarkeit des Szenenobjekts `zentrallinie`, Zahl der Hinweiszeilen, Kamera (`camera`, Abstand Kamera zu Erdmitte aus den Szenenobjekten gegen dargestellten Erdradius), gelbe Pixel im Bild | bestanden. Esc und „Beenden“: `ui.ereignis` `null`, `ui.zentrallinie` falsch, Linienobjekt unsichtbar, 0 Hinweiszeilen, 0 gelbe Pixel, Kamera angehängt an die Erde im Abstand 2 548 393 km bei dargestelltem Erdradius 318 550 km (eigener Maßstab „Schaubild“, außerhalb der Kugel). Mars im Baum: alles weg, 0 gelbe Pixel, Kamera auf Mars (Abstand 1 355 800 km), 236 500 394 km von der Erde. Gespeicherte Ansicht (vor dem Start gespeichert, danach „Ansicht laden: v“): alles weg, 0 gelbe Pixel, Kamera an der Erde, Abstand 2 548 393 km, außerhalb |
| E3 Z7 | Während der Finsternis auf Kino (Taste C) und zurück: Kamera wieder vor der Erde im eigenen Maßstab, nicht in der Erdkugel | Ereignisansicht 02.08.2027, Taste C, 3 s, Taste C, 4 s; Zustand wie vorige Zeile | bestanden. Mit Kinostart ist `ui.ereignis` `null`, `ui.zentrallinie` falsch (Modus `cinema`); nach dem Kinoende Modus angehängt, Ziel Erde, Abstand 2 548 049 km bei dargestelltem Erdradius 318 550 km (außerhalb, eigener Maßstab), 0 gelbe Pixel |
| E3 Z8 | A55 (Kompaktmodus): Hinweiszeile lesbar, verdeckt keine Knöpfe | Geräteemulation 412×915, Start `sofi-2027-08-02` per Antippen, Rechtecke | nur von Hand prüfbar (Lesbarkeit am Gerät). Vorinformation: Hinweiszeile x 20,6 bis 391,4, y 68 bis 98, Schrift 12 Pixel, eine Zeile mit Knopf „Beenden (Esc)“ (x 291,8 bis 383,4); die Knöpfe ◐ und „Info und Hilfe“ stehen y 12 bis 56, Überlappung 0, Abstand 12 Pixel |
| E3 Z9 | Webseite `/ereignisse/de/` und `/en/` in der Vorschau: Liste, Quellenangabe, Sprachwechsel, „In Orrery ansehen“ startet die Finsternis | `npm run build` (Build ohne Fehler, Hauptchunk 1 631,14 kB), `npx vite preview --port 4173` (Basis `/Orrery/`), DOM beider Seiten, Klick auf den Sprachlink, Klick auf „In Orrery ansehen“ bei 02.08.2027 | bestanden. Beide Adressen 200. Deutsche Seite „Sonnen- und Mondfinsternisse 2026–2035 · Orrery“, englische „Solar and lunar eclipses 2026–2035 · Orrery“, Sprachattribute `de` und `en`; je 36 Links „In Orrery ansehen“ beziehungsweise „View in Orrery“ (erster `../../#event=sofi-2026-02-17&lang=<sprache>`), zehn Jahresüberschriften 2026 bis 2035, Quellenangabe „Quelle: „Eclipse Predictions by Fred Espenak, NASA's GSFC““ mit Dekadentabellen (drei NASA-Links, `eclipse.gsfc.nasa.gov`). Sprachwechsel DE→EN führt auf `/Orrery/ereignisse/en/index.html`. Klick auf den Link zu 02.08.2027: App unter `/Orrery/` (Fragment nach dem Lesen geleert), Hinweiszeile „Totale Sonnenfinsternis · 02.08.2027, 10:06 (UTC)“ im DOM. Vorschau beendet, Port 4173 ohne Listener (Vite-Prozess gezielt per Prozessnummer beendet) |
| E3 Z10 | Deep Link `#event=sofi-2026-08-12&lang=en` in neuem Tab startet auf Englisch ohne Info-Karte | Neue Seite (vorher `about:blank`, Ablage vorher geleert, also erster Besuch) | bestanden. `ui.ereignis` `sofi-2026-08-12`, Sprache `en`, `lang="en"`, Zentrallinie an, Hinweis „Total solar eclipse · 12/08/2026, 17:45 (UTC)“ mit „Exit (Esc)“, Zeit läuft (0,0031715 Tage/s), 0 Dialoge, Fragment geleert; die englische Datumsform 12/08/2026 ist für amerikanische Leser mehrdeutig (§8) |
| E3 Z11 | Kernschatten am Maximum 02.08.2027 (10:06 UTC) mit Standardeinstellungen deutlich als dunkler Fleck, wandert beim Ablauf mit | siehe Zeile E2 Z1 (Standardtextur, Standard-Schatten) und Zeile E2 Z3 (Kernzone zu 10:06:32 und 10:36:32 UTC) | bestanden. Summe der Bildwerte im 100-km-Kreis 0,3 gegen 713,7 ohne Schatten, Differenzbild 10:06 gegen 12:06 am selben Ort 0,3 gegen 714,0; Kernzone wandert in 30 Minuten um 96 Pixel nach Osten mit |
| E3 Z12 | Finsternisgebiet nach dem Ablauf abgedunkelt mit Randlinie in der Farbe der Zentrallinie, dreht mit der Erde, Abdunklung 80 % und Linienbreite rund 3 Pixel angemessen | Haltepunkt 02.08.2027 (JD 2461620,0334), Oberfläche aus, Zentrallinie (mit Gebiet) an gegen aus, zwei Aufnahmen an als Kontrolle; Verhältnis der Summe RGB an/aus außerhalb von 6 Pixeln um gelbe Pixel; Linienbreite als Median des kürzeren Laufs (Zeile oder Spalte) der gelben Pixel; Orte | bestanden (Messwerte); Angemessenheit und „dreht mit“ nur von Hand. Kontrolle 0 Pixel, Gebiet an gegen aus 142 999 abweichende Pixel (Rahmen x 418 bis 895, y 174 bis 565), 2 432 Pixel in der Linienfarbe. Verhältnis innen/außen im Median 0,90 (p10 0,89, p90 0,98; 127 563 Pixel), Orte Luxor 0,945, Madrid 0,958, Nairobi 0,934 abgedunkelt, Longyearbyen und Johannesburg 1,000 (außerhalb). Linienbreite Median 2 Pixel (p90 3 Pixel). Die Werte sind gleich denen der Etappe 3 (142 999 Pixel, 0,90) |
| E3 Z13 | A55: Ereignisansicht einer Sonnenfinsternis ruckelt nicht (Gebietsrechnung je Minute, Start) | Geräteemulation, rAF-Zähler ab Antippen von „Ansehen“ (8 s) und nach Zeitrücksprung um 70 Minuten (4 s) | nur von Hand prüfbar (echtes Gerät). Vorinformation (Desktop-GPU, Stufe „mittel“): 485 Bilder in 8 s, 60 Bilder/s, längstes Bild 17,1 ms; nach dem Rücksprung 240 Bilder in 4 s, 60 Bilder/s, längstes 17,0 ms |
| E3 Z14 | Gebiet verschwindet beim Verlassen (Esc, „Beenden“); neuer Start einer anderen Finsternis beginnt ohne Gebiet; Zurückdrehen der Zeit baut das Gebiet kleiner neu auf, ohne Ruckeln | Verlassen: siehe Zeile E3 Z6 (gelbe Pixel 0). Zweite Finsternis: Ereignisansicht 02.08.2027, Karte, „Ansehen“ bei 14.01.2029; Zustand und Bild 1,5 s danach. Rücksprung: bei 40 s des Ablaufs 02.08.2027 die Uhr um 70 Minuten zurück (läuft weiter), rAF 4,5 s; danach am Halt Gebiet nach dem Rücksprung (Zeit direkt zurückgesetzt) gegen Gebiet nach Aus- und Einschalten | bestanden (Rücksprung und Verlassen); neuer Start nur eingeschränkt gemessen. Verlassen: 0 gelbe Pixel nach Esc, „Beenden“, Körperwechsel, Ansicht laden und Kino. Zweite Finsternis: `ui.ereignis` `sofi-2029-01-14`, neuer Hinweis „Partielle Sonnenfinsternis · 14.01.2029, 17:12 (UTC)“, Zentrallinie an, Kamera 22 140 km von der Erdmitte; 183 gelbe Pixel, alle in einer kleinen Schleife am Südrand (Beginn des neuen Gebiets 3 Minuten nach Fensterbeginn); das alte Gebiet über Nordafrika lag in dieser Ansicht nicht im Bild (Kamera auf Eurasien und Nordamerika), der Nachweis „0 Pixel“ bleibt der der Etappe 3. Rücksprung während des Laufs: 270 Bilder in 4,49 s, längstes Bild 16,9 ms. Gebiet nach Rücksprung (JD 2461620,0334 minus 70 min) gegen neu gerechnet: 0 abweichende Pixel; die Zahl der gelben Pixel ist wegen der Erddrehung (17°) nicht vergleichbar (2 428 am Halt, 2 686 nach dem Rücksprung) und beweist das „kleiner“ nicht |
| E3 Entscheidungen Nr. 5 | Jupitermond-Schatten: Szene „Galileisches Schattenspiel“, Schatten der Monde auf Jupiter dunkel, ohne Streulicht, Rand nicht ausgefranst | Szene 7 im Standardlauf (Zeitrate 0,5 Tage/s, Uhr nach 12 s angehalten, Schatten an gegen aus, Beschriftungen an); dazu Nahaufnahme, weil der Jupiter in der Szene nur 10,7 Pixel Radius hat: Ereigniszeit gesucht aus den Szenenobjekten (Strahl Sonne → Mond schneidet Jupiter, 150 Zeitpunkte à 0,04 Tage, 17 Treffer), Europa bei JD 2461318,796, Kamera 4 Jupiterradien (Radius 221,5 Pixel) auf den Schattenpunkt, Standardmaßstab „Schaubild“, Beschriftungen aus (der Name „Jupiter“ lag auf dem Fleck), Schatten an gegen aus | bestanden (Nahaufnahme). Standardlauf: zum gewählten Zeitpunkt kein Schatten auf der Scheibe, 0 abweichende Pixel in der Jupiterscheibe (Kontrolle 1 519 Pixel außerhalb, bewegte Beschriftungen). Nahaufnahme: Kontrolle 0, 284 abweichende Pixel (x 645 bis 665, y 392 bis 408); Kern Summe RGB 0 gegen 657 in der Umgebung (kein Streulicht, Verhältnis 0,000); Verhältnis an/aus nach Radius um den Schwerpunkt: 0,000 bis 3 Pixel, 0,034 bei 4, 0,34 bei 5, 0,72 bei 6, 0,88 bei 7, 0,96 bei 8, 0,99 bei 9, 1,00 ab 10 (Rand von 3 % bis 99 % über rund 5 Pixel); Kontur bei 50 % in 36 Richtungen: Radius 5,92 Pixel im Mittel, Streuung 0,5 Pixel (5,0 bis 7,0), also glatt. Der Fleck liegt 15 Pixel (7 % des Jupiterradius) neben dem Punkt, den die einfache Strahlrechnung mit der dargestellten Sonnenlage liefert; das ist keine belegte Abweichung, weil der Schattenwurf der Darstellung nicht dieselbe Geometrie annehmen muss (§8) |
| E4 Z1 | `Erde` (Hochschule): Abschnitte Bahn, Zeit, Rotation, Finsternisse lesen | Lesen | nur von Hand prüfbar (Lesen) |
| E4 Z2 | `Mond` (Hochschule): Abschnitte Bahn und Libration; Zahlen (8,25″, 28,9° bis 45,2°) | Lesen | nur von Hand prüfbar (Lesen) |
| E4 Z3 | `Finsternisse` (Hochschule): neuer Abschnitt Sonnenfinsternis und Lichtlaufzeit | Lesen | nur von Hand prüfbar (Lesen) |
| E4 Z4 | `Grenzen des Modells` (Hochschule): Zeitskalen, Erde und Mond, Finsternisse | Lesen | nur von Hand prüfbar (Lesen) |
| E4 Z5 | Gymnasium `Modell` und `Finsternisse`: verständlich, nicht zu lang | Lesen | nur von Hand prüfbar (Lesen) |
| E4 Z6 | README (EN, DE): Tabelle der Genauigkeiten | Lesen | nur von Hand prüfbar (Lesen) |
| E4 Z7 | `thema-achsneigung` (Hochschule): berichtigter Satz zum Polversatz | Lesen | nur von Hand prüfbar (Lesen) |

**Auswertung.** 31 Zeilen: 20 bestanden, 0 nicht bestanden, 11 nur von Hand prüfbar (4 am A55 mit Vorinformation aus der
Emulation, 7 Lesezeilen der Etappe 4).

**Auffälligkeiten, nichts davon behoben.**

1. Die Kino-Szene „Mondfinsternis“ sucht die nächste Finsternis ab der aktuellen Uhr; ab 02.10.2026 ist das die partielle
   vom 12.01.2028 (Einbruch der Mondhelligkeit nur 31 %, Mondscheibe 82,5 auf 56,5 von 255). Eine totale (03.03.2026, 31.12.2028)
   zeigt die Szene nur, wenn die Uhr davor steht.
2. Beim Start einer Sonnenfinsternis füllt die Erde 64 % der Bildhöhe und 20 % der Bildfläche (Abstand 3,5 Erdradien); ob das als
   „füllt das Bild“ gelten soll, ist eine Frage an das Auge.
3. In der Ereignisansicht stehen die Namen anderer Körper („Pluto“, „Merkur“) auf der Erdscheibe (bekannt aus Etappe 3, §7 Nr. 10).
4. Die Nachtseite der Erde bleibt mit der Standard-Nachtaufhellung 0,25 hell (Sahara nachts 89 % der Tagwerte, Mitteleuropa 46 %, Atlantik
   52 %); die Tag-Nacht-Kante ist weich. Das ist der Standard, kein Fehler.
5. Die englische Datumsform im Hinweis „12/08/2026“ ist ohne Monatsname mehrdeutig.
6. Die Sprachwechsel-Verknüpfung der Ereignisseite führt auf `…/en/index.html` statt `…/en/`.
7. Jupitermond-Schatten: 15 Pixel Versatz gegen die einfache Strahlrechnung (siehe Zeile oben), Geometrie des Schattenwurfs nicht
   weiter untersucht.

## 5. Handprüfung (Jens)

**Offen.** Jens hat den Abschluss zunächst ohne Handprüfung freigegeben („ja, mach mal“) und die Freigabe danach zurückgenommen („noch nicht nach master!“, beide 03.10.2026); die Zeilen bleiben offen. Sie sind
aus §4 die Zeilen mit „nur von Hand prüfbar“, zusammengelegt,
dazu die Jupitermond-Zeile, die Jens in Etappe 3 verlangt hat (Entscheidung Nr. 5 dort). Alles andere hat §4 am Desktop gemessen.
„Herkunft“ nennt Etappe und Zeile in deren §5, von oben gezählt.

| Nr. | Was prüfen | Wie | Herkunft |
|---|---|---|---|
| 1 | Sonnenfinsternis 02.08.2027 am Desktop: Kernschatten als dunkler Fleck, Zentrallinie und Schatten wandern ohne Ruckeln gemeinsam nach Osten; füllt die Erde das Bild genug (64 % der Bildhöhe)? | Taste K, „Ansehen“ bei 02.08.2027, 60 s Ablauf beobachten | E2 Z3, E3 Z3, E3 Z11 |
| 2 | Finsternisgebiet: Abdunklung auf 80 % und Randlinie rund 3 Pixel angemessen, dreht mit der Erde (bei Nein: ein Zahlenwert im Shader, eine Konstante) | Ablauf 02.08.2027 bis zum Halt, Erde mit der Maus drehen und die Zeit laufen lassen | E3 Z12, Entscheidung Nr. 4 |
| 3 | Neuer Start einer zweiten Finsternis (14.01.2029) beginnt ohne das alte Gebiet; Zeit zurückdrehen baut das Gebiet kleiner neu auf, ohne Ruckeln | Während des Ablaufs 02.08.2027 die Zeit um rund eine Stunde zurück, dann Karte, „Ansehen“ bei 14.01.2029 | E3 Z14 |
| 4 | Finsternis 12.08.2026 aus Karte und Webseite: Hinweiszeile, Datumsform, Sprachwechsel auf der Webseite | Karte (Taste K) und `/ereignisse/de/`, `/ereignisse/en/` im Build (`npm run build`, `npx vite preview`) | E3 Z9, Z10 |
| 5 | Mondfinsternis 03.03.2026 „Ansehen“: Kamera auf dem Mond, dunkelt zum Maximum ab (fast schwarz, dann hell), keine gelbe Linie | Karte, „Ansehen“ bei 03.03.2026 | E3 Z5 (gemessen, Anblick offen) |
| 6 | Kino-Szene „Mondfinsternis“ (Nr. 18) zeigt eine echte Finsternis, Dauer passt; ab heute zeigt sie die partielle vom 12.01.2028 (§7 Nr. 1) | Kino starten, Szene 18; mit Uhr vor dem 01.02.2026 wiederholen | E1 Z3, E2 Z5 |
| 7 | Jupitermond-Schatten: Szene „Galileisches Schattenspiel“, Schatten der Monde auf Jupiter dunkel, kein Streulicht, Rand nicht ausgefranst | Szene 7 im Kino, am Ende Nahaufnahme (Europa) | Entscheidung Nr. 5 der Etappe 3 |
| 8 | A55: Erde mit Textur und die Mondfinsternis-Szene laufen flüssig | Erde als Ziel; Kino Szene 18 | E1 Z6, E2 Z7 |
| 9 | A55: Knopf ◐ neben dem „?“-Knopf ohne Überlapp, Tippen öffnet die Karte, Liste mit dem Finger scrollbar, „Ansehen“ startet | Handy, oben rechts | E3 Z2 |
| 10 | A55 (Kompaktmodus): Hinweiszeile lesbar, verdeckt keine Knöpfe | „Ansehen“ bei 02.08.2027 | E3 Z8 |
| 11 | A55: Ereignisansicht einer Sonnenfinsternis ruckelt nicht, auch nach einem Zeitrücksprung | Ablauf beobachten, Zeit zurückdrehen | E3 Z13 |
| 12 | Lesen der nachgeführten Texte: `Erde` (Bahn, Zeit, Rotation, Finsternisse), `Mond` (Bahn, Libration, 8,25″, 28,9° bis 45,2°), `Finsternisse` (Abschnitt Sonnenfinsternis, Lichtlaufzeit), `Grenzen des Modells`, Gymnasium `Modell` und `Finsternisse` (verständlich, nicht zu lang), README DE/EN (Tabelle der Genauigkeiten), `thema-achsneigung` (Polversatz) | Info-Panel der Körper und Themen; README auf GitHub | E4 Z1 bis Z7 |

Vorinformation für die A55-Zeilen (Geräteemulation am Desktop, keine Aussage über das Gerät): 60 Bilder/s, längstes Bild 16,8 bis 17,1 ms
(§4).

## 6. Rulings

Die Rulings je Etappe stehen in deren §6; Jens' Entscheidungen zu den Fragen in „Entscheidungen“ der Etappe. Zu den Rulings selbst
ist kein Widerspruch vermerkt.

| Etappe | Rulings | Stand |
|---|---:|---|
| 1 | 13 (UTC an der Schnittstelle, TT innen u. a.) | Entscheidungen 02.10.2026: Zeitpanel „(UTC)“, genauere Erdbahn ja, Pol mit Präzession ja; Frage 3 (Abschluss) mit diesem Protokoll beantwortet (§8) |
| 2 | 12 | keine Fragen; Entscheidungen aus Etappe 1 umgesetzt (VSOP87, Pol mit Präzession) |
| 3 | 26 (darunter Nachtrag Schatten und Finsternisgebiet) | Entscheidungen 02.10.2026: Hauptchunk bleibt, Handprüfung bei der Gesamtabnahme, Zeitrate bleibt, 80 % und 3 Pixel bleiben (offen bis zur Handprüfung), Jupitermond-Schatten ansehen, Etappe 4 freigegeben |
| 4 | 19 | Entscheidungen 03.10.2026: Codeberichtigung `7580271` bleibt, Weltsatz zum Polversatz bestätigt, Mondschatten und Nutation angenommen, Prüfgeschichte bleibt, Schlussprüfung genügt, Etappe 5 vorbereiten |

**Neue Rulings dieser Etappe:**

1. **Etappe 5 begonnen nach Jens' Übertragung der Fragen der Etappe 4** (03.10.2026, Entscheidung Nr. 6 dort); Handprüfung, Merge, Tag und
   Push bleiben bei Jens. Falls falsch: nur Protokollarbeit, umkehrbar.
2. **Auffälligkeiten der Vorprüfung nicht vor `v0.9.0` behoben**, sondern in §8 als kleine Nacharbeit vorgeschlagen. Keine ist ein Fehler
   der Rechnung; der Abschluss ist nicht freigegeben; ob die Nacharbeit vor oder nach `v0.9.0` kommt, entscheidet Jens. Falls falsch: Die Kino-Szene „Mondfinsternis“ zeigt bis zur Nacharbeit die partielle
   Finsternis 12.01.2028 statt einer totalen.
3. **Handprüfung offen, Abschluss nicht freigegeben** (Jens, 03.10.2026: „noch nicht nach master!“): Merge, Tag und Push warten auf Jens; die Zeilen
   in §5 bleiben offen. Falls ein Befund kommt: kleine Nacharbeit auf dem Branch, Zahlenwerte im Shader und Konstanten sind rasch zu ändern.
4. **Kino-Messung mit eingestellter Zeitrate wiederholt**: Die erste Messung ab heute startete mit der Standardrate 1 Tag/s und
   übersprang den Szenenanfang; maßgeblich ist die Wiederholung (§4).
5. **Nacharbeit gebündelt**: Die drei kleinen Aufgaben (Szene, Datum, Sprachlink) liefen bei einem Umsetzer mit je eigenem Commit und
   einer gemeinsamen Prüfung, weil sie klein und gleichartig sind. Falls falsch: eine Prüfung über drei Commits statt drei.
6. **Englisches Datum app-weit im Format der Ereignisseite** („12 Aug 2026“), Deutsch unverändert: gleiche Darstellung in App und
   Webseite; „12/08/2026“ läse ein US-Nutzer als 8. Dezember. Falls falsch: Das Zeitpanel ist englisch geringfügig breiter.
7. **Laufzeitschranke der Szenensuche im Test 1000 ms statt 200 ms** (einzeln rund 115 ms, im Gesamtlauf unter Last darüber): Die
   Schranke fängt Ausreißer um Größenordnungen, nicht Lastschwankungen. Falls falsch: Eine langsamere Suche fiele erst ab 1 s auf.

## 7. Unschärfen

Aus der Vorprüfung (§4, „Auffälligkeiten“); Nr. 1 bis 3 mit der Nacharbeit (§1) erledigt, die übrigen nicht behoben:

1. **Erledigt (`dc5f3bf`): Kino-Szene „Mondfinsternis“ ab heute partiell.** Sie sucht die nächste Finsternis ab der Uhr; ab 02.10.2026 ist das die partielle vom
   12.01.2028 (Einbruch der Mondhelligkeit 31 %). Eine totale (31.12.2028) sieht man nur mit der Uhr davor (§8 Nr. 3).
2. **Erledigt (`e8d3964`): Englisches Datum „12/08/2026“** im Hinweis der Ereignisansicht ohne Monatsname mehrdeutig (§8 Nr. 3).
3. **Erledigt (`8a787e9`): Sprachlink der Ereignisseite** führt auf `…/en/index.html` statt `…/en/` (§8 Nr. 3).
4. **Beschriftungen auf der Erdscheibe:** In der Ereignisansicht liegen die Namen anderer Körper über der Erde (vorbestehend, Etappe 3
   §7 Nr. 10).
5. **Erde füllt beim Start 64 % der Bildhöhe** (20 % der Bildfläche); „füllt das Bild“ ist eine Frage des Auges (§5 Nr. 1).
6. **Nachtseite mit Nachtaufhellung 0,25 hell** (Sahara nachts 89 % der Tagwerte, Mitteleuropa 46 %, Atlantik 52 %): Standard, kein Fehler.
7. **Jupitermond-Schatten 15 Pixel neben der einfachen Strahlrechnung** (7 % des Jupiterradius); keine belegte Abweichung, die Geometrie
   des Schattenwurfs wurde nicht weiter untersucht (§5 Nr. 7).

Aus den Etappenprotokollen, soweit sie weitergelten (Verweis auf §7 der Etappe):

- **Rechnung (E1, E2):** ΔT 2026 rund 6 s über dem Messwert; Nutation fehlt (am Boden unter 1 km); Darstellung auf der Kugel statt dem
  Ellipsoid (rund 20 km); Mondprofil nicht berücksichtigt (Pfadbreite und Totalitätsdauer weichen vom Kanon ab); Hybridfinsternisse
  (14.11.2031) zeigt die Liste mit der Kanonart, das Modell liefert total; `groessteFinsternis` braucht eine Näherung innerhalb ±0,25 d.
- **Darstellung (E3):** Die sichtbare Kernzone (rund 230 km) ist größer als der Kernschatten der Rechnung (129 km), weil die
  Tonwertabbildung unter rund 1 % auf 0 setzt; Abdunklung 80 % wirkt als 0,90; Kamera folgt nach Zeitsprüngen 5 bis 8 s verzögert;
  Planeten ohne `umbra`-Eintrag dämpfen das Fülllicht nicht (ein Mond im Planetenschatten bleibt sichtbar); die Ereignisliste endet
  2035 (Fall „nächste“ danach ungetestet); `#event=` auf schon geöffneter Seite wirkt nicht ohne Neuladen (wie alle Deep Links).
- **Texte (E4):** Meeus-Buch (`meeus-1998`) nicht geöffnet, Gleichungsnummern aus Code und Sekundärangaben; Beleg Erde Nr. 119 mit
  Prüfeintrag des alten Stands; Prozesswortschatz („Nachprüfung“, „Bericht“) in Altbeleglisten bleibt (Entscheidung Nr. 4 der Etappe 4);
  Wortzuwachs einiger Texte über der Grenze (Richtigkeit vor Wortzahl).
- **Erledigt:** Die fachgeprüften Texte, die den alten Stand beschrieben (Fundlisten in §7 der Etappen 1 und 2), sind in Etappe 4
  nachgeführt.

## 8. Fragen an Jens

1. **Handprüfung (§5):** offen. Mein Vorschlag: bei Gelegenheit am A55
   (Zeilen 8 bis 11) und mit einem Blick auf Zeilen 1, 2 und 7; Befunde als kleine Nacharbeit vor dem Abschluss.
2. **Abschluss (offen, ausdrücklich noch nicht freigegeben; Jens, 03.10.2026: „noch nicht nach master“):** Version 0.9.0 in `package.json` und `package-lock.json`, Fast-Forward von
   `finsternisse` nach `master`, Tag `v0.9.0`, Push; vorher Diff `origin/master..finsternisse` auf Zugangsdaten prüfen, danach den Branch
   löschen. Push und Deploy gehören zusammen, weil die READMEs schon auf `orrery3d.de/ereignisse/` und `#event=` verweisen; den
   Deploy startet Jens selbst (`! npm run deploy`).
3. **Kleine Nacharbeit: erledigt** (Jens, 03.10.2026, Commits in §1; ursprünglicher Vorschlag, nicht Bedingung des Abschlusses): (a) Kino-Szene „Mondfinsternis“ auf die nächste
   totale Mondfinsternis ausrichten statt auf die nächste beliebige (§7 Nr. 1); (b) englisches Datum im Hinweis eindeutig (Monatsname,
   etwa „12 Aug 2026“; §7 Nr. 2); (c) Sprachlink der Ereignisseite ohne `index.html` (§7 Nr. 3). Mein Vorschlag: ja, als eigener
   kleiner Schritt mit Tests.
4. **Hauptchunk:** 1 631,29 kB (+38,76 kB gegenüber v0.8.0), Schwelle +50 kB nicht erreicht. Mein Vorschlag: so lassen.
5. **Weitere Auffälligkeiten (§7 Nr. 4 bis 7):** Beschriftungen auf der Erdscheibe, 64 % Bildhöhe, Nachtaufhellung, Jupitermond-Schatten.
   Mein Vorschlag: nach der Handprüfung entscheiden, nichts davon ist ein Fehler der Rechnung.

6. **Ereignisansicht der Sonnenfinsternisse neu gestalten** (Jens, 03.10.2026: sieht trotz wissenschaftlicher Korrektheit nicht gut
   aus): Wird mit Jens in einem eigenen Brainstorming erarbeitet. Offen, ob `v0.9.0` vorher oder nachher kommt; der Abschluss bleibt
   noch nicht freigegeben.

**Auswirkung auf jensfricke.com:** Die Finsternisse haben Auswirkungen, die im Domains-Projekt nachzuziehen sind (eigene Sitzung, eigene
Tests, Deploy nur nach Jens' Ja, nicht von hier aus):

- **Neue öffentliche Seite** `https://orrery3d.de/ereignisse/` (Sprachwahl) mit `/de/` und `/en/`, verlinkt aus der Fußzeile der
  Making-of-Seiten; sie enthält Links zu Impressum und Datenschutz sowie zu NASA-Katalogseiten (Verweise zum Anklicken, keine Anfragen
  beim Laden). Die Baseline des Domains-Deploys für orrery3d.de (`docs/befunde/baseline.json`) kennt sie noch nicht.
- **Zwei neue Sitemap-Adressen:** `/ereignisse/de/` und `/ereignisse/en/` (Sitemap jetzt sieben Adressen).
- **Neuer Deep-Link-Parameter `event`** (`#event=<Kennung>`); er ist flüchtig und erscheint nicht in der Sitzung.
- **README und `orrery3d.de/ereignisse/`:** Die READMEs verweisen auf die neue Seite und den Parameter; sie sind nicht Teil des Webspace,
  die Links gelten erst nach dem Deploy (Push und Deploy zusammen).
- **Keine** neuen Browser-Speicherschlüssel (`orrery.sitzung.v1`, `orrery.sitzungMerken`, `orrery.ansichten.v1`,
  `orrery.infokarte.gesehen.v1` bleiben die einzigen), **keine** Anfragen an fremde Server zur Laufzeit, **keine** neuen
  Browserfunktionen oder Berechtigungen, keine Änderung an Einbettung, Domain, Deploy-Ziel oder `public/.htaccess`; Projektkarte,
  `BrowserOrrery.astro`, `SpeicherOrrery.astro` und `EinbettungOrrery.astro` bleiben unberührt. Die Datenschutzerklärung bleibt richtig.

## Abschluss (22.12.2026)

- **Freigabe:** Jens hat Prüfung, offene Entscheidungen und Abschluss übertragen („mach bitte alles selbst, wenn was nicht geht,
  melde dich“). Finsternisse und Gestaltung gehen gemeinsam als `v0.9.0` nach `master`.
- **Handprüfliste (§5):** nicht einzeln von Hand abgearbeitet. Zeilen 1 bis 5 beschreiben teils die alte Bedienung; die
  Sonnenfinsternis beginnt inzwischen am Boden (`docs/sonnenfinsternis-boden-abnahme.md`). Offen bleibt die Bildrate am A55.
- **§7 Nr. 4, 5 und 7:** bleiben, keine Fehler der Rechnung. Nr. 6: Die Nachtaufhellung liegt seit der Gestaltung bei 0,12.
