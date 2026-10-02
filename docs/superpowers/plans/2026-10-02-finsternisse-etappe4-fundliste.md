# Finsternisse, Etappe 4: Fundliste der Nachführung

Beilage zum Plan `docs/superpowers/plans/2026-10-02-finsternisse-etappe4.md`, erstellt am 02.10.2026 durch Lesen der Texte gegen den Stand von `7f49faf`. Die Kennungen (E1, M2, FI-4, G3 …) gelten nur innerhalb ihres Teils; der Plan nennt Teil und Kennung. Zeilennummern beziehen sich auf den Stand vor der Nachführung. Schätzungen und vorgeschlagene Formulierungen sind Ausgangspunkte, keine Vorgaben: Jede Zahl wird im Task an Code, Messung oder Quelle geprüft. „Faktenblatt“ und „F1–F8“ in den Teilen A bis C meinen Teil 0, Abschnitte 1–8.

---

## Teil 0: Neuer Stand (Faktenblatt)

Quelle jeder Aussage: Code auf Branch `finsternisse` und die Protokolle
`docs/finsternisse-etappe{1,2,3}-abnahme.md`. Vor dem Zitieren im Code nachsehen; Kommentare sind kein Beleg
für Fachaussagen, wohl aber für das, was der Code tut.

### Was sich geändert hat

1. **Zeit.** Die Uhr der Anwendung (`time.jd`) ist UTC (Anzeige „(UTC)“). Bahnen rechnen intern in TT:
   `jdTT = jdUTC + ΔT/86400` (`sim/time.ts`: `deltaTSekunden`, `ttAusUtc`, `utcAusTt`). ΔT nach den Polynomen
   von Espenak und Meeus (NASA, −1999 bis +3000), außerhalb die Parabel −20 + 32·u², u = (Jahr − 1820)/100.
   Das Polynom 2005–2050 liefert 2026 rund 75,5 s statt gemessener rund 69 s. TDB ≈ TT (unter 2 ms).
   **Alt:** „Die Uhr setzt UTC ohne Umrechnung als TDB ein“, „Erde 2,8″, Mond 38″ Fehler heute“ — gilt nicht mehr.
   Die Erdrotation rechnet in UT (UT1 ≈ UTC, unter 0,9 s).
2. **Mond.** Position nach Meeus, *Astronomical Algorithms*, Kap. 47 (gekürztes ELP-2000/82; Tafeln 47.A und
   47.B, je 60 Glieder, additive Glieder A1–A3, Exzentrizitätsfaktor E), `sim/mond.ts`, `sim/mond-tafeln.ts`,
   Modell `meeus47`. Geozentrisch zum mittleren Äquinoktium des Datums, mit ekliptikaler Präzession (Meeus
   21.5–21.7, `sim/praezession.ts`) in die feste Ekliptik J2000; ohne Nutation. Enthält damit Evektion,
   Variation, jährliche Gleichung usw. Gegen JPL Horizons (26 Zeitpunkte 2000–2050): höchstens 8,25″ Länge,
   2,32″ Breite, 7,0 km Entfernung. Die **gezeichnete Mondbahn** bleibt die mittlere Kepler-Ellipse aus den
   bisherigen Elementen (der Mond weicht davon bis rund 6 800 km ab, das ist echt). Drehung des Mondes
   unverändert (gebundene Rotation über `rotationPeriodH`). Achsneigung des Mondes aus der mittleren Bahn.
   **Alt:** „mittlerer Kepler-Mond mit säkularen Raten, ohne Evektion und Variation, Fehler bis …“.
3. **Erde.** Position nach der gekürzten VSOP87D aus Meeus, Anhang III (195 Glieder, `sim/erde-vsop.ts`,
   Modell `vsop87-erde`), Erdmittelpunkt, mittlere Ekliptik des Datums, mit ekliptikaler Präzession nach J2000.
   Gegen Horizons (Erdmittelpunkt 399, 25 Punkte 1900–2044): höchstens 295 km (rund 0,4″). Die **gezeichnete
   Erdbahn** bleibt die mittlere Ellipse aus der JPL-Näherungstafel. Die übrigen sieben Planeten laufen
   unverändert nach der JPL-Näherungstafel.
   **Alt:** „Erde im Erde-Mond-Schwerpunkt (JPL-Tafel, Fehler 6000 km, Versatz 4672 km)“ — gilt nicht mehr;
   die Erde steht im Erdmittelpunkt, der Mond relativ dazu.
4. **Erdrotation.** Drehwinkel aus der mittleren Sternzeit Greenwich (Meeus Gl. 12.4, IAU 1982; 1900–2100
   unter 0,01 s vom Polynom IAU 2006 entfernt) mit Präzession des Äquators (Meeus 21.3/21.4): **Pol des Datums**
   und Nullmeridian des Datums (`sim/erde.ts`: `erdAchsenEkliptik`, `erdQuaternion`). Der Kartennullmeridian der
   Textur steht über Greenwich (geprüft: Subsolarpunkt gegen Horizons, zwölf Zeitpunkte, höchstens 0,0023° Länge,
   0,0025° Breite). Geografische Breiten sind geodätisch (WGS84). Ohne Nutation, ohne Polbewegung.
   `physical.pole` der Erde bleibt der Pol J2000 (für Achsneigung und Himmelsäquator der Himmelsansicht).
   **Alt:** „gleichförmige Drehung mit 23,9345 h ab rotationAtEpochDeg 0, Nullmeridian um 79,5° (J2000) bzw.
   75,4° (2026) gegen Greenwich verdreht“ — gilt nicht mehr. Für alle **anderen** Körper bleibt die gleichförmige
   Drehung nach `rotationPeriodH` und `rotationAtEpochDeg` mit festem Pol.
5. **Lichtlaufzeit zwischen Schattenwerfer und Empfänger.** Der Schatten, der zur Zeit t auf einen Körper fällt,
   stammt vom Werfer zur Zeit t − d/c (`lichtlaufzeitTage`). Gilt in der Mondfinsternissuche, in der
   Sonnenfinsternisrechnung und für alle Kugel-Okkluder im Renderer (`render/bodies.ts`). Die Körperpositionen
   selbst bleiben geometrisch (keine Lichtlaufzeit zum Betrachter, keine Aberration).
6. **Mondfinsternissuche** (`sim/finsternis.ts`): gegen den NASA-Kanon (48 Finsternisse 1960–2030) Mittel der
   Abweichung +0,01 min, größter Betrag 0,23 min; Art in allen 48 Fällen richtig. **Alt:** „±4 h“.
7. **Sonnenfinsternisse neu** (`sim/sonnenfinsternis.ts`): Schattenachse, gamma, Zentralpunkt auf dem
   WGS84-Ellipsoid, Zeitpunkt der größten Finsternis, Halbschattenfenster, Zentrallinie. Gegen den NASA-Kanon von
   Espenak (acht Fälle 1999–2030): Zeit höchstens 0,23 min, Ort 0,7 bis 5,2 km. Darstellung: Erde bleibt eine
   Kugel, der gezeichnete Schatten weicht bis rund 20 km ab. Die Zentrallinie wird auf der Erde gezeichnet, das
   Halbschattengebiet abgedunkelt mit Randlinie.
8. **Ereignisse neu:** Karte „Ereignisse“ (Taste K, Knopf ◐) mit allen Sonnen- und allen totalen und partiellen
   Mondfinsternissen 2026–2035 (ohne Halbschattenfinsternisse), Ablauf im Zeitraffer rund 60 s mit Haltepunkt,
   Deep Link `#event=<kennung>`, Webseite `orrery3d.de/ereignisse/` (DE/EN). Während der Ereignisansicht gilt
   der echte Maßstab („Realistisch“).

### Was gleich bleibt

- Keine Nutation, keine Polbewegung; alle Körper außer der Erde mit festem Pol und gleichförmiger Drehung.
- Keine gegenseitigen Störungen der Planeten; Sonne im Ursprung.
- Zeitbereich 1. Januar 1 bis 31.12.9999; die JPL-Tafel wird außerhalb 1800–2050 linear fortgeschrieben; die
  Warnhinweise außerhalb 1800–2050 bleiben.
- Gebundene Rotation des Mondes, Achsneigung des Mondes rund 6,7°.
- Darstellung: Größenregler, Belichtung, Maßstabsvoreinstellungen.

### Typische Stellen, die jetzt falsch sind

±4 h (Mondfinsternis), fehlende Evektion/Variation, Mond als Kepler-Bahn, Erde im Schwerpunkt (4 670 km,
6000 km), verdrehter Globus (75–80°), UTC als TDB (69 s, 2,8″, 38″), gleichförmige Sterntagsdrehung der Erde,
Pol der Erde fest bei J2000, „keine Lichtlaufzeit“, „keine Sonnenfinsternisse“, Aussagen, Orrery rechne
ΔT nicht.

---

## Teil A: Kerntexte (Erde, Mond, Sonne, Modell, Bezugssysteme)

Grundlage: Faktenblatt `neuer-stand.md` (Punkte F1–F8 = dessen Abschnitte 1–8) und Code
(`sim/time.ts`, `sim/mond.ts`, `sim/erde.ts`, `sim/erde-vsop.ts`, `data/bodies/moon.ts`).
Zeilen sind Dateizeilen. Belegzeilen: „Nr. N (Z. x)“ = Nummer der Tabellenzeile und Dateizeile.
Abstände Nr.→Zeile: earth +12 (ab Nr. 84), moon +16, sun +12, modell +4, bezugssysteme +12.
Fachgeprüfte Texte werden hier nur kartiert, nicht geändert. Alle EN-Zeilen aus Stichproben je Satz geprüft.

---

### 1. objekt-earth.md (DE 287 Zeilen, EN 285)

**E1. Bahn, Quelle der Position** — DE 245–251 / EN 241–247 / Beleg Nr. 84–87 (Z. 96–99)
- Alt: „Elemente der JPL-Tafel 1 … gültig für den Erde-Mond-Schwerpunkt, mit nominellen Fehlern von 20″ … 6000 km … Orrery setzt den Erdmittelpunkt auf diesen Schwerpunkt … 4415 bis 4928 km … bis zu 6,9″“.
- Falsch: F3. Position jetzt gekürzte VSOP87D (Meeus Anhang III, `sim/erde-vsop.ts`), Erdmittelpunkt; Erde steht nicht mehr im Schwerpunkt; Mond relativ dazu. Die JPL-Tafel liefert nur noch die gezeichnete mittlere Erdbahn.
- Neu: Position nach VSOP87D (195 Glieder, Erdmittelpunkt, Datum-Ekliptik, mit ekliptikaler Präzession nach J2000), höchstens 295 km (rund 0,4″) gegen Horizons (25 Punkte 1900–2044); die gezeichnete Bahn bleibt die mittlere JPL-Ellipse; Schwerpunktversatz entfällt.
- Quelle: Meeus, Astronomical Algorithms, Anhang III (+ Kap. 21 für Präzession); Messwert Protokoll `docs/finsternisse-etappe2-abnahme.md` (295 km, Abschnitt Erdbahn; Nr. im Beleg nachsehen).
- Umfang: Absatz neu (Aufzählungspunkt „Bahn“). Belegzeilen 85–87 entfallen oder werden ersetzt, 84 bleibt für die gezeichnete Bahn mit Einschränkung.

**E2. Zeit** — DE 252–255 / EN 248–250 / Beleg Nr. 88–90 (Z. 100–102)
- Alt: „Die Uhr zählt julianische Tage in UTC und setzt sie ohne Umrechnung als TDB ein … die Erde bleibt dadurch 2,8″ in Länge zurück.“
- Falsch: F1. Uhr ist UTC, Bahnen rechnen in TT = UTC + ΔT (`ttAusUtc`, `deltaTSekunden`); TDB ≈ TT (< 2 ms). Fehler 2,8″ und 38″ gelten nicht mehr.
- Neu: Die Uhr zeigt UTC, die Bahnen rechnen in TT über ΔT nach den Polynomen von Espenak und Meeus (Parabel −20 + 32 u² außerhalb −1999 bis 3000); 2026 liefert das Polynom rund 75,5 s gegen gemessene rund 69 s, die Rotation rechnet in UT (UT1 ≈ UTC < 0,9 s).
- Quelle: Espenak und Meeus 2006 (`literatur:espenak-2006`, Tabelle/Polynome); Messwert 75,5/69 s aus `docs/finsternisse-etappe1-abnahme.md` (Abschnitt ΔT). TT − UTC = 69,184 s kann bleiben (Weltwissen, Nr. 89 gilt weiter als Faktum der Zeitskalen).
- Umfang: Absatz neu. Beleg Nr. 88 und 90 neu, 89 bleibt.

**E3. Rotation** — DE 263–269 / EN 257–264 / Beleg Nr. 95–98 (Z. 107–110); Nr. 94 (Z. 106) bleibt
- Alt: „Orrery dreht die Erde gleichförmig mit der siderischen Periode 23,9345 h … um 79,5° verdreht, am 17. September 2026 um 75,4°; Tag und Nacht liegen über falschen Längen.“
- Falsch: F4. Drehwinkel aus mittlerer Sternzeit Greenwich (Meeus Gl. 12.4, IAU 1982), Nullmeridian der Karte über Greenwich (Subsolarpunkt gegen Horizons höchstens 0,0023° Länge, 0,0025° Breite, zwölf Zeitpunkte). Keine Verdrehung, kein 0,101-s-Versatz mehr.
- Neu: Orrery dreht die Erde nach der mittleren Sternzeit Greenwich (1900–2100 unter 0,01 s vom Polynom IAU 2006 entfernt), UT statt TT, Nullmeridian über Greenwich; es bleibt ohne Nutation und Polbewegung; der Satz zu IAU-Bericht 2015 („kein Rotationsmodell mehr“) bleibt, nur die Folgerung ändert sich (Orrery nimmt Meeus/IERS-Näherung).
- Quelle: Meeus Kap. 12 (Gl. 12.4); Petit und Luzum 2010 (ERA, GST); Messwert `docs/finsternisse-etappe1-abnahme.md`, Abschnitt Erdrotation.
- Umfang: Absatz neu; Belegzeilen 95–98 neu (Nr. 96 und 98 entfallen).

**E4. Pol und Achsneigung** — DE 270–276 / EN 265–271 / Beleg Nr. 99–101 (Z. 111–113)
- Alt: „Der Pol steht fest bei Rektaszension 0° und Deklination 90°, ohne Präzession, Nutation und Polbewegung … wäre er bis 2026 um rund 0,15° gewandert.“
- Falsch: F4 (Pol des Datums, `erdAchsenEkliptik`). Der gezeichnete Pol folgt der Präzession (Meeus 21.3/21.4); `physical.pole` bleibt J2000 nur für Datenblock-Achsneigung und Himmelsäquator. Nutation und Polbewegung fehlen weiter (richtig).
- Neu: Pol des Datums mit Präzession (Wanderung um rund 0,15° bis 2026 jetzt im Modell enthalten), ohne Nutation und Polbewegung; Achsneigung im Datenblock weiter Epochenwert 23,43928° aus dem Pol J2000. Satz zur Schiefe 84 381,448″ prüfen (Erde nutzt `EKLIPTIK_SCHIEFE_GRAD` weiter, bleibt richtig).
- Quelle: Meeus Kap. 21 (21.3/21.4); Nr. 100 (Faktenblatt-Drift) kann als Vergleich bleiben.
- Umfang: Absatz. Nr. 99 neu; Nr. 100 umformulieren, 101–103 prüfen (vermutlich unverändert).

**E5. Finsternisdarstellung auf der Erde** — DE 282–283 / EN 277–278 / Beleg Nr. 107 (Z. 119)
- Alt: „Wolken und Atmosphäre fehlen, nur der Kernschatten ist für Mondfinsternisse gefärbt.“
- Unvollständig: F7/F8 und Nachtrag Schatten. Hinzu kommen Zentrallinie (`ui.zentrallinie`), abgedunkeltes Halbschattengebiet mit Randlinie (Erd-Shader 80 %), Lichtlaufzeit des Schattenwerfers (F5).
- Neu: Satz zu Zentrallinie und Halbschattengebiet auf der (kugelförmigen) Erde; gezeichneter Schatten weicht bis rund 20 km ab; Schattenwerfer um Lichtlaufzeit zurückgesetzt.
- Quelle: Protokoll `docs/finsternisse-etappe2-abnahme.md` (20 km, Zentrallinie) und Nachtrag `docs/superpowers/specs/2026-10-02-finsternisse-design.md` §16.
- Umfang: Satz (zwei Sätze).

**E6. Neuer Punkt „Finsternisse und Ereignisse“** — kein Altbestand / keine Entsprechung / Beleg neu
- Der Abschnitt „Im Modell“ nennt nirgends Sonnenfinsternisrechnung (F7), Ereignisansicht (F8). Verweis auf `thema:finsternis` oder Ereignisse genügt.
- Quelle: Kanon Espenak (acht Fälle: Zeit ≤ 0,23 min, Ort 0,7–5,2 km) aus Protokoll Etappe 2. Umfang: Satz (optional, Entscheidung Controller).

**E7. Bahn-Absatz (Weltwissen)** — DE 143–150 / EN 141–147 / Beleg Nr. 53 (Z. 65): kein Fund. Optional ein Verweis „gezeichnete Bahn“, nicht nötig.

Schätzung Wörter: E1 ~90, E2 ~70, E3 ~100, E4 ~90, E5 ~35, E6 ~25 = **rund 410 DE-Wörter** (EN ebenso), Belegzeilen: 9 neu/ändern.

---

### 2. objekt-moon.md (DE 402 Zeilen, EN 380)

**M1. Bahn** — DE 344–361 / EN 326–343 / Beleg Nr. 107–111 (Z. 123–127); Nr. 104–106 (Z. 120–122) bleiben für die gezeichnete Bahn
- Alt: „Orrery rechnet den Mond als Kepler-Ellipse mit festen a … Periodische Störungen fehlen: Gegen DE441 weicht die Länge … bis zu 2,39° … 1,03° … 0,34° … 7010 km … Die Mondfinsternis trifft so bis zu 3 h daneben. Der Erdmittelpunkt sitzt im Erde-Mond-Schwerpunkt.“
- Falsch: F2/F3. Position nach Meeus Kap. 47 (`sim/mond.ts`, `meeus47`, 2 × 60 Glieder, A1–A3, E-Faktor), geozentrisch, Äquinoktium des Datums, mit ekliptikaler Präzession (`sim/praezession.ts`, Meeus 21.5–21.7) nach J2000, ohne Nutation; enthält Evektion, Variation, jährliche Gleichung. Gegen Horizons (26 Zeitpunkte 2000–2050) höchstens 8,25″ Länge, 2,32″ Breite, 7,0 km Entfernung. Die Kepler-Ellipse (a, e, I, Raten) bleibt nur als gezeichnete Mondbahn (Abweichung bis rund 6 800 km, echt) und für Achsneigung.
- Neu: Der Mond folgt Meeus Kap. 47 (gekürztes ELP-2000/82) mit Zahlen gegen Horizons; Erdmittelpunkt statt Schwerpunkt; die gezeichnete Bahn bleibt die mittlere Ellipse, der Mond weicht bis 6 800 km davon ab; Mondfinsternis jetzt 0,23 min (siehe Modell).
- Quelle: Meeus Kap. 47 (Tafeln 47.A/47.B); Chapront-Touzé und Chapront 1988 (ELP, schon im Beleg); Messwerte Protokoll `docs/finsternisse-etappe1-abnahme.md` (Mond gegen Horizons).
- Umfang: Absatz neu (Aufzählungspunkt „Bahn“). Ein Teil der alten Zahlen (DE441-Abweichungen, Breitenhauptglied sin(2D − F)) wandert in den Satz „was die frühere Kepler-Näherung ausließ“ nicht mehr nötig; Nr. 107–111 entfallen, Nr. 105/106 prüfen (Raten gelten für gezeichnete Bahn).

**M2. Rotation und Erdrichtung: Zahlen der Libration** — DE 366–373 / EN 348–355 / Beleg Nr. 116–118 (Z. 132–134)
- Alt: „Die Erde steht deshalb im Mittel über 37,0° östlicher Länge … 36,8° und 37,2° … 41,7° … 37,5° … 31,2° … 34,1° … Im Monatslauf pendelt die Länge zwischen 30,5° und 43,5°; die Beiträge der Evektion und Variation fehlen in dieser Libration.“
- Falsch: F2. Die Rotation bleibt gleichförmig (gebunden über `rotationPeriodH`, Phase auf mittlerer Länge), aber die Erdrichtung folgt jetzt der wahren Mondposition: die Libration in Länge enthält Evektion/Variation, wirkt bis rund ±8° (vgl. DE 248). Alle genannten Zahlen müssen neu gerechnet werden (Mittel bleibt nahe 37°, Extremwerte und Einzelwerte ändern sich).
- Neu: Zahlen neu nachrechnen; den letzten Halbsatz „fehlen“ streichen oder umkehren („sind jetzt enthalten“).
- Quelle: Nachrechnung am Code (Skript wie `mond.mjs`, im Beleg zu Nr. 116–118 zu hinterlegen); Murphy 2013 bleibt für die echte Libration.
- Umfang: Absatz (Zahlenblock, 5–6 Werte), Belegzeilen 116, 117, 118 neu rechnen.

**M3. Libration in Breite** — DE 374–378 / EN 356–360 / Beleg Nr. 121 (Z. 137); Nr. 119/120 (Z. 135/136) prüfen
- Alt: „Die Libration in Breite schwankt so zwischen etwa ±3,6° und ±6,7°.“
- Möglicherweise verschoben: F2, Breite des Unterpunkts kommt aus wahrer Position (Breitenabweichung bis 0,34° gegen die mittlere Bahn). Pol und Bahnnormale der mittleren Bahn (Nr. 119/120) bleiben (Achsneigung aus mittlerer Bahn).
- Neu: Wert nachprüfen, ggf. Rundung (±3,6° bis ±6,7°) bestätigen oder ändern.
- Quelle: Nachrechnung am Code. Umfang: Satz (wahrscheinlich nur Prüfung).

**M4. Datenblock, Umlaufzeit** — DE 397–399 / EN 378 / Beleg Nr. 132 (Z. 148)
- Alt: „… 0,11 % unter der siderischen Umlaufzeit, mit der sich der Mond im Modell bewegt. … Knoten und Perigäum mit den verminderten Raten.“
- Ungenau: F2. Der Mond „bewegt“ sich nicht mehr mit dieser Periode, nur seine mittlere Länge (und die gezeichnete Ellipse) läuft damit.
- Neu: „… mit der die mittlere Länge der gezeichneten Bahn läuft“. Umfang: Satz.

**M5. Mondtanz** — DE 263–264 / EN 251 / Beleg Nr. 84 (Z. 100)
- Alt: „Die Szene Der Tanz des Mondes zeigt die elliptische Bahn um die Erde.“
- Hinweis: stimmt für die gezeichnete Bahn; ein Zusatz „mittlere Ellipse, der Mond weicht bis 6 800 km ab“ vermeidet Missverständnis. Optional. Umfang: Halbsatz.

**M6. Licht und Schatten** — DE 383–385 / EN 363–365 / Beleg Nr. 124 (Z. 140): „Schatten für Finsternisse rechnen mit der wahren Richtung“ bleibt richtig. Optionaler Zusatz Lichtlaufzeit (F5). Umfang: Halbsatz, optional.

**M7. Bahn-Absatz mit Gegenprobe** — DE 217–231 / EN 205–219 / Beleg Nr. 69–72, 134: kein Fund. Die Eigenrechnung „DE441 minus Kepler-Ellipse“ ist eine Rechnung zur realen Welt und bleibt gültig; wer will, ergänzt, dass Orrerys Mond jetzt diese Glieder enthält.

Schätzung Wörter: M1 ~190 (alt 230 Wörter, ersetzt), M2 ~90, M3 ~10, M4 ~15, M5/M6 ~20 = **rund 325 DE-Wörter**, Belegzeilen: 7–8 neu/ändern, 2 prüfen.

---

### 3. objekt-sun.md (DE 396 Zeilen, EN 380)

Kaum betroffen. Weder Zeit noch Mond/Erde-Position stehen im Text; Aussagen zu TDB betreffen nur GM der Sonne (reine Konstanten).

**S1. Ort** — DE 342–345 / EN 325–329 / Beleg Nr. 120 (Z. 132)
- Alt: „die Lage der Körper zur Sonne stimmt damit im Rahmen der Tafeln“; Beleg: „für Planeten die Kepler-Position … Planetenelemente aus der JPL-Tafel“.
- Teilweise veraltet: F3. Die Erde liegt jetzt nach VSOP87D, nicht nach der Tafel; die übrigen sieben Planeten bleiben. Sehr kleine Änderung.
- Neu: „… im Rahmen der Tafeln und, für die Erde, der Reihen von VSOP87D“, oder „der Rechenverfahren“. Umfang: Halbsatz (optional).

**S2. Schatten** — DE 387–391 / EN 371–374 / Beleg Nr. 145 (Z. 157)
- Der Satz bleibt richtig. Er kann die Lichtlaufzeit des Schattenwerfers (F5) und die jetzt eigens gerechnete Sonnenfinsternis (F7) erwähnen; Verweis auf `thema:finsternis` vorhanden.
- Umfang: Satz (optional).

**S3. Schwerpunkt-Nachrechnung (kein Fund, Hinweis)** — DE 261–264 + 344–345 / EN 250 ff. / Beleg Nr. 95, 96 (Z. 107, 108)
- Die Rechnung nutzte positionAt mit Erde im Schwerpunkt. Wirkung auf Sonne–Schwerpunkt: Erdmasse mal 4670 km durch Sonnenmasse, rund 0,014 km, keine Zahl ändert sich. Nur die Beleg-Fundstelle („positionAt aller 34 Körper“) benennt den alten Aufbau; kein Texteingriff nötig, evtl. Beleg-Vermerk.

Schätzung Wörter: **rund 30 DE-Wörter**, höchstens 3 Belegzeilen.

---

### 4. thema-modell.md (DE 267 Zeilen, EN ca. 255)

**Mo1. Zeit: UTC als TDB** — DE 24–28 / EN 23–27 / Beleg Nr. 2, 3, 4 (Z. 6, 7, 8)
- Alt: „Innerhalb dieses Bereichs stellt die Uhr das Datum als UTC dar, setzt dieselbe Zahl aber ohne Umrechnung als TDB in die Bahnrechnung ein … der heutige Fehler verschiebt die Erde deshalb um 2,8″ in ekliptikaler Länge, den Mond um 38″.“
- Falsch: F1. Die Bahn rechnet in TT = UTC + ΔT; Fehlerzahlen entfallen.
- Neu: Uhr zeigt UTC, Bahn rechnet in TT über ΔT-Polynome (Espenak und Meeus), TDB ≈ TT; der Satz mit „TT − UTC = 69,184 s“ bleibt als Erklärung der Zeitskalen (Beleg Nr. 3 prüft gegen `objekt-earth.md`, Zeile ändern).
- Quelle: Espenak und Meeus 2006; Verweis auf `thema-bezugssysteme` / `objekt-earth` (Gleichlaut).
- Umfang: Satz bis kurzer Absatz (3 Sätze). Nr. 2 und 4 neu, Nr. 3 neue Fundstelle.

**Mo2. ΔT-Absatz: „Orrery rechnet mit keiner dieser Korrekturen“** — DE 28–44 (Kern: 41) / EN 28–40 / Beleg Nr. 5–8 (Z. 9–12)
- Alt: „Orrery rechnet mit keiner dieser Korrekturen; das Programm markiert stattdessen den Zeitraum …“
- Falsch: F1. ΔT wird gerechnet (Polynome −1999 bis 3000, Parabel sonst). Der Absatz zur Beobachtungsgrundlage (720 v. Chr. bis 2015, Stephenson, Morrison) bleibt als Begründung, warum ΔT für ferne Zeiten unsicher ist.
- Neu: Orrery rechnet ΔT nach den Polynomen von Espenak und Meeus (in „−500“ also 17 190 s, nicht mehr bloßes Beispiel), die Parabel außerhalb; belegt ist es nur im Beobachtungszeitraum; die Warnungen außerhalb 1800–2050 bleiben. Das Polynom für 2005–2050 gibt 2026 etwa 75,5 s gegen gemessene rund 69 s (diese Zahl muss in Earth, Bezugssysteme, Modell gleich stehen).
- Quelle: Espenak und Meeus 2006, Messwert Protokoll Etappe 1.
- Umfang: Absatz. Beleg Nr. 5 gilt weiter (Weltwissen), Nr. 9 (Z. 13) unberührt; neue Zeile für die Orrery-Aussage.

**Mo3. Erdrotation im Modell** — DE 46–52 / EN 44–50 / Beleg Nr. 10, 11 (Z. 14, 15); Nr. 12 (Z. 16) bleibt
- Alt: „dreht sich die Erde im Modell gleichförmig mit 23,9345 h … 0,101 s mehr … Kartennullmeridian schon um 79,5° … 75,4° …“ und „Orrerys gleichförmige Drehung ist insofern nicht falsch angewandt, sondern ersetzt ein Modell, das es amtlich nicht mehr gibt.“
- Falsch: F4. Die Erde dreht nach mittlerer Sternzeit Greenwich (Meeus 12.4); Nullmeridian über Greenwich.
- Neu: ein bis zwei Sätze: Orrery nutzt die mittlere Sternzeit (Meeus Gl. 12.4, IAU 1982) in UT, mit Präzession, ohne Nutation und Polbewegung; der Hinweis auf IAU 2015 (kein amtliches Modell) bleibt als Einordnung.
- Quelle: Meeus Kap. 12; Archinal et al. 2018 (bleibt). Umfang: Absatz (rund 6 Zeilen). Nr. 10 und 11 neu bzw. gestrichen.

**Mo4. Planetenbahnen: Erde** — DE 56–61 / EN 52–58 / Beleg Nr. 13, 14 (Z. 17, 18)
- Alt: „Die acht Planeten bewegen sich nach der JPL-Näherungstafel … für die Erde — im Modell der Erde-Mond-Schwerpunkt — 20″ in Länge, 8″ in Breite und 6000 km im Abstand.“
- Falsch: F3. Erde nach VSOP87D (295 km gegen Horizons); die sieben übrigen Planeten nach der Tafel. Die genannten Tafelfehler gelten für diese sieben.
- Neu: „sieben Planeten nach der Tafel; die Erde nach VSOP87D mit höchstens 295 km“; gezeichnete Bahn bleibt Tafelellipse (Absatz kurz).
- Quelle: Meeus Anhang III; Protokoll Etappe 2. Umfang: Satz bis Absatz. Nr. 14 neu.

**Mo5. Rotationspole** — DE 120–123 / EN 114–116 / Beleg Nr. 31 (Z. 35)
- Alt: „Alle Rotationspole im Katalog stehen als feste Rektaszension und Deklination, ohne Präzession …“
- Falsch (Ausnahme): F4. Der gezeichnete Erdpol folgt der Präzession (Pol des Datums). Alle anderen Körper fest.
- Neu: „… mit Ausnahme der Erde, deren Pol der Präzession folgt“. Umfang: Satz. Nr. 31 prüfen (Erde nicht erwähnt?).

**Mo6. Mondfinsternissuche** — DE 190–194 / EN 178–182 / Beleg Nr. 55 (Z. 59)
- Alt: „findet die Mondfinsternis-Suche gegen den NASA-Katalog 1951 bis 2050 135 von 143 Kernschattenfinsternissen, mit einer maximalen zeitlichen Abweichung von 3,0 h und einem quadratischen Mittel von 1,8 h — die Ursache ist dieselbe Kepler-Ellipse ohne periodische Störungen …“
- Falsch: F6. Gegen den NASA-Kanon (48 Finsternisse 1960–2030): Mittel +0,01 min, größter Betrag 0,23 min, Art in allen 48 Fällen richtig. Die Ursache (Kepler-Mond) entfällt.
- Neu: Zahlen ersetzen; „Ursache“-Halbsatz durch Hinweis auf Meeus-Mond und Lichtlaufzeit ersetzen; Sonnenfinsternisse (Zeit ≤ 0,23 min, Ort 0,7–5,2 km, acht Fälle) kurz erwähnen.
- Quelle: Protokolle `docs/finsternisse-etappe1-abnahme.md`/`-etappe2-abnahme.md`; Kanon Espenak/Meeus (`literatur:espenak-2006`).
- Umfang: Satz (zwei). **Gleichlaut mit `thema-finsternis.md` und `szene-mondfinsternis.md`** (dort stehen die alten Zahlen als „fachgeprüfter Text“, Beleg Nr. 55 verweist auf `thema-finsternis.md`, Zeile 299).

**Mo7. Schatten und Lichtlaufzeit** — DE 182–186 / EN 168–172 / Beleg Nr. 52, 53 (Z. 56, 57)
- „Schatten zeichnet Orrery nur zwischen Kugeln, mit höchstens vier gleichzeitigen Verdeckern“ bleibt richtig. Ergänzung (F5): Schattenwerfer um die Lichtlaufzeit zurückversetzt, Positionen sonst geometrisch (keine Lichtlaufzeit zum Betrachter, keine Aberration).
- Umfang: Satz (neu). Beleg neu.

**Mo8. Offene Frage ΔT** — DE 249–253 / EN 238–242 / Beleg: Offene-Frage-Zeile prüfen (Nr. 6/8)
- Alt: „für Orrerys vollen Zeitbereich vom Jahr 1 bis 9999 gibt es keine vergleichbar belegte Reihe …“. Inhalt bleibt wahr, aber Orrery rechnet dafür ΔT (extrapoliert). Neu: Halbsatz „Orrerys Polynome und die Parabel sind dort Extrapolation“. Umfang: Halbsatz.

**Mo9. Gezeichnet gegen gerechnet (neu)** — kein Altbestand / neu / Beleg neu
- Vorschlag: ein Satz im Abschnitt „Planetenbahnen“ oder „Monde“: gezeichnet werden mittlere Ellipsen (Erdbahn, Mondbahn), der Mond weicht davon bis rund 6 800 km ab. Quelle: Protokoll Etappe 1/2. Umfang: Satz.

Hinweis Beleg Nr. 2, 3, 4, 10, 11, 14, 55 zitieren **Zeilennummern** in `objekt-earth.md`, `thema-bezugssysteme.md`, `thema-finsternis.md`; die ändern sich mit den Nachführungen. Zeilenverweise am Ende neu setzen.

Schätzung Wörter: Mo1 ~60, Mo2 ~90, Mo3 ~80, Mo4 ~40, Mo5 ~15, Mo6 ~55, Mo7 ~25, Mo8 ~15, Mo9 ~25 = **rund 405 DE-Wörter**, Belegzeilen: etwa 10 neu/ändern.

---

### 5. thema-bezugssysteme.md (DE 292 Zeilen, EN 290)

**B1. Zeit** — DE 252–258 / EN 252–258 / Beleg Nr. 80, 83, 84, 85 (Z. 92, 95, 96, 97)
- Alt: „… rechnet mit derselben Zahl als TDB in den Bahnelementen und als Zeitargument der Rotation … Den Bahnen fehlen so heute TT − UTC = 69,184 s … Die Erde bleibt 2,8″ in Länge zurück, der Mond 38″. Für die Drehung der Erde wäre UT1 das richtige Argument …“
- Falsch: F1. UTC → TT über ΔT für die Bahnen, UT für die Rotation; J2000,0 = 12 Uhr TT wird berücksichtigt (Standardstart weiter JD 2 451 545,0 UTC, angezeigt 12:00 UTC, aber Bahnen werten bei TT = UTC + 64 s aus). Verbleibende Fehler: ΔT-Polynom liefert 2026 75,5 s statt gemessener rund 69 s (rund 6,5 s Abweichung, entspricht etwa 0,2″ Erde).
- Neu: Uhr zeigt UTC; Bahnen rechnen in TT = UTC + ΔT (Espenak/Meeus), Rotation in UT (UT1 ≈ UTC < 0,9 s); TDB ≈ TT; Restfehler im Polynom 2005–2050.
- Quelle: Espenak und Meeus 2006; Protokoll Etappe 1 (ΔT-Abschnitt). Umfang: Absatz neu. Nr. 80, 83, 84 entfallen/neu; Nr. 85 (UT1 < 0,9 s) bleibt als Faktum.

**B2. Rahmen: Präzession und Nutation fehlen** — DE 262–265 / EN 259–265 / Beleg Nr. 86, 90 (Z. 98, 102)
- Alt: „Präzession und Nutation fehlen. Für Bahnen im festen Rahmen ist das richtig; der Erdpol aber steht dadurch still (siehe Erde), und die Mondraten nach Meeus sind um die Präzession vermindert (siehe Mondknoten).“
- Falsch: F4. Der Erdpol folgt jetzt der Präzession (Pol des Datums), auch der Mond (Meeus 47 mit Präzession nach J2000). Nutation fehlt weiter.
- Neu: „Nutation fehlt; die Präzession steckt in Erdpol, Nullmeridian und Mondposition (Meeus 21.3–21.7), alle anderen Körper mit festem Pol“.
- Umfang: Satz bis Absatz (3 Sätze). Nr. 90 neu.

**B3. Herkunft der Elemente** — DE 260–262 + 266–269 / EN 259–262 + ca. 266–269 / Beleg Nr. 88, 91 (Z. 100, 103)
- Alt: „Aus JPL-Quellen stammen die Elemente der Planeten, der Zwergplaneten und aller Monde außer dem Erdmond“; „Die Planeten, der Erdmond und fünf Zwergplaneten … haben Elemente gegen die Ekliptik J2000“.
- Teilweise veraltet: F2/F3. Erde und Mond werden nicht mehr aus Elementen gerechnet (VSOP87D, Meeus 47); die Elemente bleiben für die gezeichneten Bahnen. Die übrigen sieben Planeten bleiben.
- Neu: „die Positionen der Erde und des Mondes stammen aus Reihen (VSOP87D, Meeus Kap. 47), ihre Elemente nur für die gezeichnete Bahn“. Umfang: Satz je Stelle.

**B4. Mondknoten** — DE 270–279 / EN ca. 266–279 / Beleg Nr. 93, 94, 108 (Z. 105, 106, 120)
- Alt: „Orrery vermindert Knoten- und Perigäumsrate um die allgemeine Präzession … auf −1935,5333° und +4067,6168° … Die mittlere Länge wächst mit der Rate aus dem siderischen Monat …“
- Teilweise veraltet: F2. Das gilt noch für die Ellipse (Zeichnung, Achsneigung). Die Position nutzt Meeus 47 mit Äquinoktium des Datums und rechnet die Präzession ekliptikal nach J2000 (21.5–21.7), ohne Ratenabzug. Darstellung ändern: Meeus-Raten vermindert nur für die mittlere Ellipse.
- Neu: Satz ergänzen, dass diese Raten die gezeichnete Ellipse und die Achsneigung betreffen; die Position folgt direkt Meeus 47 mit Präzessionsdrehung.
- Quelle: Meeus 47 und 21.5–21.7; Protokoll Etappe 1. Umfang: Satz bis Absatz.

**B5. Pole und Rotation** — DE 280–286 / EN 280–286 / Beleg Nr. 95, 96, 98 (Z. 107, 108, 110)
- Alt: „Pole stehen als feste Rektaszension und Deklination … Die Rotationsphase ist bei allen 35 Körpern zur Epoche null und wächst mit fester Periode … Die Kartenmitte des Mondes zeigt von 2026 bis 2036 zwischen 31° und 44° neben die Richtung zur Erde.“
- Falsch (Ausnahme/Zahl): F2, F4. „35 Körper“ gilt nur ohne die Erde (34 Körper plus Sonderfall Erde; im Text steht „die Erde ausgenommen“ bei Q-Abstand schon). Der 31°–44°-Wert hängt an der wahren Erdrichtung: neu rechnen (vgl. M2).
- Neu: Erde ausnehmen (Phase aus Sternzeit, Pol des Datums); Mond-Zahlen neu.
- Quelle: Nachrechnung am Code. Umfang: Absatz (Satz plus Zahlen). Nr. 95, 96, 98 neu.

**B6. Erde** — DE 287–290 / EN 287–291 / Beleg Nr. 99, 100, 101 (Z. 111–113)
- Alt: „Orrery dreht die Erde gleichförmig mit 23,9345 h … um den festen ICRF-Pol; der Himmelspol hat sich bis heute rund 0,15° davon entfernt … Der Globus ist um 79,5° nach Osten verdreht, am 17. September 2026 um 75,4°.“
- Falsch: F4. Nach Sternzeit Greenwich (Meeus 12.4), um den Pol des Datums, ohne Nutation und Polbewegung, Nullmeridian über Greenwich; Subsolarpunkt gegen Horizons 0,0023°/0,0025°.
- Neu: Aufzählungspunkt neu: Drehwinkel aus mittlerer Sternzeit (UT), Pol des Datums, ohne Nutation und Polbewegung, Prüfmaß gegen Horizons.
- Quelle: Meeus Kap. 12/21; Petit und Luzum 2010 (ERA/GST); Protokoll Etappe 1.
- Umfang: Abschnitt neu (Aufzählungspunkt). Nr. 99, 100, 101 neu. Auch **szene-erdaufgang.md** Z. 93 f. (75,4°).

**B7. Neuer Punkt „Positionen von Erde und Mond“** — neu / neu / Beleg neu
- Der Abschnitt „Im Modell“ nennt Lichtlaufzeit (F5) und die Ephemeridenquellen nicht. Vorschlag: ein Aufzählungspunkt zu Erde (VSOP87D, 295 km), Mond (Meeus 47, 8,25″/2,32″/7,0 km), Lichtlaufzeit nur Werfer→Empfänger, keine Aberration. Quelle: Meeus; Protokolle. Umfang: Absatz neu.

**B8. Abschnitt „Ephemeriden“, ΔT-Satz** — DE 181–183 / EN 181–183 / Beleg Nr. 80ff.: Weltwissen bleibt. Optional Verweis „Orrery nutzt ΔT, siehe Im Modell“.

Schätzung Wörter: B1 ~90, B2 ~40, B3 ~30, B4 ~50, B5 ~60, B6 ~90, B7 ~80 = **rund 440 DE-Wörter**, Belegzeilen: etwa 12 neu/ändern.

---

### 6. Gesamt und Querverweise

Wortschätzung gesamt (DE, EN gleich): Earth ~410, Moon ~325, Sun ~30, Modell ~405, Bezugssysteme ~440 = **rund 1 610 DE-Wörter, rund 3 200 mit EN**. Beleglisten insgesamt etwa 40 Zeilen neu, ändern oder prüfen.

Zahlen, die in mehreren Texten gleich stehen müssen:
1. ΔT 2026: Polynom 75,5 s gegen gemessene rund 69 s; TT − UTC 69,184 s (Earth E2, Modell Mo1/Mo2, Bezugssysteme B1).
2. Erde: VSOP87D, 295 km (rund 0,4″) gegen Horizons (Earth E1, Modell Mo4, Bezugssysteme B7).
3. Mond: Meeus 47, 8,25″ Länge, 2,32″ Breite, 7,0 km (Moon M1, Bezugssysteme B7, Modell falls genannt); gezeichnete Bahn bis 6 800 km (Moon M1, Modell Mo9).
4. Mondfinsternis 0,23 min, Mittel +0,01 min, 48 Fälle (Modell Mo6, Moon M1 Verweis; außerhalb: `thema-finsternis.md`, `szene-mondfinsternis.md`).
5. Sonnenfinsternis ≤ 0,23 min, 0,7 bis 5,2 km, bis 20 km Darstellung (Earth E5/E6, Modell Mo6).
6. Erdrotation: Sternzeit Greenwich, Subsolarpunkt 0,0023°/0,0025° (Earth E3, Bezugssysteme B6, Modell Mo3).
7. Moon-Libration (M2) und Bezugssysteme B5 (Kartenmitte 31°–44°) müssen aus derselben Nachrechnung stammen.
8. Erde-Mond-Schwerpunkt-Aussagen entfallen in Earth E1, Moon M1, Modell Mo4; Zahlen 4415–4928 km, 6,9″, 6000 km, 2,8″, 38″, 79,5°, 75,4° dürfen danach in diesen fünf Texten nicht mehr stehen (Prüfung per grep).
9. Beleg `thema-modell.md` Nr. 2, 3, 4, 10, 11, 14, 55 verweisen mit Zeilennummern auf Earth, Bezugssysteme, Finsternis: nach der Nachführung neu setzen.

Außerhalb meines Auftrags, aber mit denselben Alt-Aussagen (nur Fundorte): `szene-erdaufgang.md` Z. 93–94 (75,4°), `szene-marsschleife.md` Z. 21 („als TDB“), `thema-bahnelemente.md` Z. 257 (UTC ohne Umrechnung als TDB), `szene-mondfinsternis.md`, `thema-finsternis.md`, `szene-mondtanz.md`, `gymnasium/thema-modell.md`.

---

### Zusammenfassung
Funde: Earth 6 (E1–E6 plus E7 ohne Fund), Moon 4 echte (M1–M4) plus M5–M7 optional, Sun 1 optional/2 Hinweise, Modell 9, Bezugssysteme 8.
Größte Umbauten: Aufzählungspunkte „Bahn“ im Mond, „Zeit“ und „Rotation“ in Earth/Bezugssysteme, Absatz ΔT und Mondfinsternissuche in `thema-modell.md`, neuer Punkt Erde/Mond-Positionen in Bezugssysteme.
Unklarheiten: Libration-Zahlen im Mond (M2, B5) und evtl. M3 sind neu zu rechnen (Messung nötig, kein Wert vorhanden); ΔT-Restfehler 6,5 s (rund 0,2″) in Bezugssysteme B1 ist von mir geschätzt, nachprüfen; EN-Zeilen von Bezugssysteme Mondknoten ungefähr.

---

## Teil B: Themen und Szenen der Hochschulstufe

Grundlage: `neuer-stand.md` (Punkte 1 bis 8), Code auf Branch `finsternisse`
(`src/sim/mond.ts`, `erde-vsop.ts`, `erde.ts`, `time.ts`, `finsternis.ts`, `sonnenfinsternis.ts`,
`src/data/bodies/moon.ts`) und die Protokolle `docs/finsternisse-etappe{1,2,3}-abnahme.md`.

Schreibweise: Zeilenangaben sind Dateizeilen. „Beleg“ nennt die Dateizeile der Tabellenzeile, in Klammern
die Nummer aus Zelle 1 („Z. 36 = Nr. 27“). Wörterzahlen sind DE-Wörter; die EN-Fassung ändert sich etwa
gleich viel, die Belegliste rund ein Drittel mehr (neue Quellenzeilen, Prüfspalte neu).
„Umfang“: Satz, Absatz, Abschnitt neu.

Allgemeiner Hinweis zu den neuen Quellen: Meeus, *Astronomical Algorithms* (Kap. 12, 21, 47, Anhang III) steht
nicht im Literaturkatalog (`src/data/literatur.ts`: nur `espenak-2006`, `espenak-2009`, `park-2021`, `petit-2010`,
`stephenson-2016`, `morrison-2021`, `williams-2016`, `chapront-touze-1988`). Für die Neufassungen muss eine Kennung
(etwa `meeus-1998`, 2. Aufl.) angelegt werden, sonst bleibt nur der Hinweis „nach Meeus“ ohne Verweis (so heute
schon in `thema-bahnelemente`, Mond-Spiegelstrich). Ebenso fehlt Bretagnon und Francou 1988 (VSOP87); Meeus
Anhang III genügt als Beleg für die gekürzte Reihe.

---

### thema-bahnelemente

Dateien: DE `thema-bahnelemente.md` (263 Z.), EN gleichnamig, Beleg `docs/belege/hochschule/thema-bahnelemente.md`.

**BE-1** Einleitung: „Orrery bewegt jeden Körper ausschließlich über solche Elemente“
- Zeilen: DE 6–7 / EN 5–6 / Beleg 10 (= Nr. 1)
- alter Wortlaut: „Orrery bewegt jeden Körper ausschließlich über solche Elemente“; Beleg: „Orrery bewegt jeden Körper allein
  über Bahnelemente (Kepler-Formel je Körper)“.
- warum falsch: Faktenblatt 2 und 3. Die Erde läuft nach VSOP87D (`orbit.ts` Z. 44, Modell `vsop87-erde`), der Mond nach
  Meeus Kap. 47 (Modell `meeus47`, Z. 43); beide ohne Kepler-Formel. Elemente tragen nur noch die übrigen sieben Planeten,
  die Monde der anderen Planeten, die Zwergplaneten und die gezeichneten Bahnlinien von Erde und Mond.
- Vorschlag: „ausschließlich“ streichen und im Satz sagen, dass alle Körper außer Erde und Erdmond über Elemente laufen
  (Verweis auf „Im Modell“).
- Quelle: Code `src/sim/orbit.ts`; Messwerte Faktenblatt 2 und 3 (Mond 8,25″/2,32″/7,0 km, Erde 295 km;
  `finsternisse-etappe1-abnahme.md` §3 und Etappe 2 §3).
- Umfang: Satz.

**BE-2** Abschnitt „Bezugsrahmen und Zeitskala“, Zeitskala (Ergänzung, Text bleibt richtig)
- Zeilen: DE 104–110 / EN 105–111 / Beleg 36–38 (= Nr. 27–29)
- alter Wortlaut: „Die Zeit zählt ab J2000,0 in julianischen Jahrhunderten der Zeitskala TDB … TDB − UTC betrug … 69,18 s“.
- warum unvollständig: Die Aussagen über die JPL-Tafel stimmen. Der Abschnitt führt aber auf die Frage „und Orrery?“; die
  Antwort steht nur im Spiegelstrich „Zeit“ (BE-5). Kein Fehler.
- Vorschlag: optional ein Halbsatz „Orrery rechnet intern in TT (TDB ≈ TT, unter 2 ms), siehe ‚Im Modell‘“.
- Quelle: Faktenblatt 1; `sim/time.ts` (`ttAusUtc`).
- Umfang: Satz (optional).

**BE-3** „Im Modell“, Planeten: „für die Erde der Erde-Mond-Schwerpunkt“
- Zeilen: DE 216–217 / EN 216–218 / Beleg 68 (= Nr. 59: „Erde als Erde-Mond-Schwerpunkt“)
- warum falsch: Faktenblatt 3. Die Erde steht im Erdmittelpunkt nach VSOP87D; die Tafel-Ellipse (Erde-Mond-Schwerpunkt) ist
  nur noch die gezeichnete Bahnlinie.
- Vorschlag: „Tafel 1 … für sieben Planeten; die Erde rechnet nach der gekürzten VSOP87D (Meeus Anhang III) im
  Erdmittelpunkt, ihre gezeichnete Bahnlinie bleibt die mittlere Ellipse der Tafel“; Fehler 295 km gegen Horizons.
- Quelle: Meeus Anhang III; Messwert `finsternisse-etappe2-abnahme.md` §3 (Erde gegen Horizons, 25 Punkte 1900–2044).
- Umfang: Satz (mit Beleg-Zeile Nr. 59 neu).

**BE-4** „Im Modell“, Erdmond
- Zeilen: DE 226–231 / EN 226–231 / Beleg 72 (= Nr. 63)
- alter Wortlaut: „mittlere Elemente gegen die Ekliptik … ohne periodische Glieder. Daher weicht I von den 5,16° der
  JPL-Tabelle ab.“
- warum falsch: Faktenblatt 2. Die Position folgt Meeus Kap. 47 (60+60 Glieder, Evektion, Variation, jährliche Gleichung);
  die Elemente beschreiben nur noch die mittlere, gezeichnete Bahn (Kommentar `moon.ts`; Abweichung der Position von der
  Linie bis rund 6 800 km, Etappe 1 §3: 6 757 km). „Ohne periodische Glieder“ gilt nur für die Linie.
- Vorschlag: Aussage teilen: Position nach Meeus 47 (Genauigkeit 8,25″ Länge, 2,32″ Breite, 7,0 km gegen Horizons,
  26 Zeitpunkte 2000–2050, ohne Nutation, mit Präzession nach J2000); die Elemente (a, e, I, L̇ …) bestimmen die gezeichnete
  mittlere Bahn; das Zeichen-Argument zu I (5,145° gegen 5,16°) bleibt für diese Linie richtig.
- Quelle: Meeus Kap. 47; Etappe 1 §3 (Mond gegen Horizons; Abstand Mond–Bahnlinie).
- Umfang: Absatz (Spiegelstrich).

**BE-5** „Im Modell“, Zeit
- Zeilen: DE 257–261 / EN 256–260 / Beleg 83–84 und 94 (= Nr. 74, 75, 85)
- alter Wortlaut: „Die Uhr zählt julianische Tage in UTC und setzt sie ohne Umrechnung als TDB ein. Der Versatz TDB − UT
  beträgt laut Horizons 18,6 s für 1800, −1,9 s für 1900 und 69,2 s heute; heute verschiebt er Merkur um 8″ bis 18″ …“
- warum falsch: Faktenblatt 1. `positionAt` wandelt UTC in TT (`jdTT = jdUTC + ΔT/86400`, `time.ts`: `ttAusUtc`); ΔT nach den
  Polynomen von Espenak und Meeus (−1999 bis +3000), außerhalb Parabel −20 + 32·u². Die Merkur-Verschiebung 8″–18″ entfällt.
  Neu: Das Polynom 2005–2050 liefert für 2026 rund 75,5 s statt gemessener rund 69 s (Etappe 1 §3 und §7: Mond rund 6 km,
  alle Bahnen 6 s daneben).
- Vorschlag: Spiegelstrich neu: Uhr zählt UTC, Bahnen rechnen in TT über ΔT (Quelle, Parabel außerhalb), Erdrotation in UT
  (UT1 ≈ UTC, unter 0,9 s), Restfehler 6 s in 2026; Zahlen 18,6 s/−1,9 s/69,2 s als Messwerte von Horizons können als
  Vergleichspunkte bleiben, falls ΔT dazu gestellt wird (Modell 1900: −2,8 s, 2000: 63,9 s, Etappe 1 §3 Tabelle).
- Quelle: Espenak und Meeus 2006 (`literatur:espenak-2006`, NASA-Polynome für ΔT); `finsternisse-etappe1-abnahme.md` §3
  (Tabelle ΔT) und §7 Nr. 4.
- Umfang: Absatz (Spiegelstrich); Beleg Nr. 74, 75 neu, Nr. 85 prüfen (Horizons-Werte bleiben, Verwendung ändert sich).

Kein Fund: Zeilen DE 112–118 (Tafel-Erde als Erde-Mond-Schwerpunkt: beschreibt die JPL-Tafel, richtig), 242–256
(Keplergleichung, Umlaufzeit; Mond „0,11 % kürzer“ gilt für die gezeichnete Bahn weiter).

Schätzung: DE rund 270 Wörter ändern sich (BE-1 25, BE-3 35, BE-4 80, BE-5 120, BE-2 10).

---

### thema-finsternis

Dateien: DE `thema-finsternis.md` (334 Z.), EN gleichnamig, Beleg `docs/belege/hochschule/thema-finsternis.md`.

**FI-1** Suche: „Orrery sucht ausschließlich Mondfinsternisse, rein geozentrisch aus den Bahnen.“
- Zeilen: DE 294–303 / EN 286–294 / Beleg 108 (= Nr. 84), Nr. 85–88 (Z. 109–112) bleiben
- warum falsch: Neuer Stand 7 und 8. Es gibt jetzt `sim/sonnenfinsternis.ts` (Schattenachse, gamma, Zentralpunkt, größte
  Finsternis, Halbschattenfenster, Zentrallinie) und die Ereignisliste (Karte K, Ablauf 60 s, `#event=`, `/ereignisse/`).
  Die Mondfinsternissuche selbst (Schritt 0,25 d, goldener Schnitt ±0,5 d, 10⁻⁴ d, Faktor 1,02, drei Jahre) ist unverändert
  (Kommentar `finsternis.ts`). Beleg Nr. 84 „`naechsteMondfinsternis` ist die einzige Suchfunktion“ ist falsch.
- Vorschlag: „Die Mondfinsternissuche arbeitet rein geozentrisch …“ statt „ausschließlich“; ein Querverweis auf den neuen
  Spiegelstrich „Sonnenfinsternisse“. Zusatz: Das Licht vom Erdschatten braucht rund 1,3 s zum Mond; die Erde (Schattenachse)
  wird deshalb zur Zeit jd − |Mond − Erde|/c gerechnet (Lichtlaufzeit Werfer → Empfänger).
- Quelle: Code `sim/finsternis.ts` Kopfkommentar; Faktenblatt 5.
- Umfang: Satz bis Absatz (Lichtlaufzeit-Satz neu).

**FI-2** Genauigkeit: „Gegen den NASA-Katalog findet das Modell 1951 bis 2050 135 der 143 Kernschattenfinsternisse …“
- Zeilen: DE 304–310 / EN 295–301 / Beleg 113–114 (= Nr. 89, 90)
- alter Wortlaut: „135 der 143 … das Maximum bis 3,0 h daneben (quadratisches Mittel 1,8 h); acht kleine partielle fehlen, und bei
  drei totalen meldet die Suche eine partielle. Ursache ist die Kepler-Ellipse ohne periodische Störungen: … trifft die
  mittleren Perigäums- und Apogäumsabstände …“
- warum falsch: Faktenblatt 6. Gegen den NASA-Kanon (48 Finsternisse 1960–2030, 31 total, 17 partiell, Kanon in TD, Vergleich
  nach `ttAusUtc`): Mittel +0,01 min, größter Betrag 0,23 min, Art in allen 48 Fällen richtig (Etappe 2 §3). Die Ursache
  „Kepler-Ellipse“ entfällt (Mond nach Meeus 47, Erde nach VSOP87, TT, Lichtlaufzeit). Der Datensatz-Vergleich der
  Perigäumsabstände (363 359/405 574 km) gilt nur noch für die gezeichnete Bahn.
- Vorschlag: Absatz neu: 48 Kanonfälle, 0,23 min, Mittel +0,01 min, Art 48/48; Hinweis auf die Entwicklung (ohne
  Lichtlaufzeit Mittel +0,66 min, 0,88 min; vorher +0,69 min/1,44 min) als eine Zeile, falls Platz ist. Die 135/143-Zählung
  kann nur bleiben, wenn sie neu gemessen wird (Beleg Nr. 34–36 der Szenenliste: Skript mit Kanonseiten LE1901-2000 und
  LE2001-2100, Start je 1 d nach Austritt); empfohlen: neu messen und beide Zahlen (Zählung und Zeitabweichung) in beiden
  Texten gleichlautend setzen (siehe Querverweis Q1).
- Quelle: `finsternisse-etappe2-abnahme.md` §3 (Tabelle Mondfinsternisse gegen den Kanon); Espenak und Meeus 2009
  (`literatur:espenak-2009`) für den Kanon; NASA-Seiten `quelle:nasa-eclipse`.
- Umfang: Absatz.

**FI-3** Gezeichnete Schatten: Lichtlaufzeit fehlt (Ergänzung)
- Zeilen: DE 311–315 / EN 302–306 / Beleg 115 (= Nr. 91)
- warum unvollständig: Faktenblatt 5. Alle Kugel-Okkluder im Renderer (`render/bodies.ts`) rechnen den Schatten, der zur
  Zeit t auf den Empfänger fällt, mit dem Werfer zur Zeit t − d/c. Das gilt auch für Jupiter-, Saturn- und Marsmonde. Im
  Mondabstand verschiebt das die Mond-Okkluder um 30 bis 45 km (Etappe 2 §3).
- Vorschlag: ein Satz: Die Schatten der Kugel-Okkluder berücksichtigen die Lichtlaufzeit zwischen Werfer und Empfänger; die
  Körperpositionen selbst bleiben geometrisch (keine Lichtlaufzeit zum Betrachter, keine Aberration).
- Quelle: Code `render/bodies.ts`, `sim/time.ts` (`lichtlaufzeitTage`); Etappe 2 §3.
- Umfang: Satz.

**FI-4** Sonnenfinsternisse: „Sie werden nicht gesucht und haben keine Szene …“
- Zeilen: DE 316–322 / EN 307–312 / Beleg 118–120 (= Nr. 94, 95, 96)
- alter Wortlaut: „Sie werden nicht gesucht und haben keine Szene, entstehen im Bild aber von selbst … Kernschatten hat dort
  101 km Radius, der Halbschatten 3381 km … Der Zeitpunkt lag in vier geprüften Fällen 0,0 bis 2,1 h neben dem NASA-Katalog.“
- warum falsch: Neuer Stand 7 und 8. Es gibt Rechnung (Schattenachse, gamma, Zentralpunkt auf WGS84, größte Finsternis,
  Halbschattenfenster, Zentrallinie), Ereignisansicht und Webseite. Gegen den NASA-Kanon von Espenak (acht Fälle 1999–2030):
  Zeit höchstens 0,23 min, gamma höchstens 0,0008, Ort 0,7 bis 5,2 km. Die Erde bleibt in der Darstellung eine Kugel, der
  gezeichnete Schatten weicht bis rund 20 km ab. Der Kernschatten am Maximum 2027 hat laut Sichtprüfung rund 130 km Radius
  (nicht 101 km), die Mitte liegt rund 20 km vom Zentralpunkt; die Zahlen 101 km/3381 km/„gut 200 km“ stammen vom alten
  Modell (alle Messwerte der Zeile müssen neu gemessen werden). Pfadbreite und Dauer der Totalität weichen vom Kanon ab
  (Kegel ohne Mondprofil), nur Zeit, gamma und Ort sind geprüft.
- Vorschlag: Abschnitt neu: Rechnung der Sonnenfinsternis (Besselsche Größen im Sinn des Absatzes „Besselsche Elemente“,
  hier aber Schattenachse und Zentralpunkt), Messwerte gegen den Kanon, Darstellung (Zentrallinie, abgedunkeltes
  Halbschattengebiet mit Randlinie, bis rund 20 km Kugelfehler, flache Kernzone), Ereignisliste 2026–2035 (Sonnen- und
  alle totalen und partiellen Mondfinsternisse, ohne Halbschattenfinsternisse), Grenzen (Kegel ohne Mondprofil, keine
  Nutation, Polbewegung fehlt, ΔT 2026 6 s über Messwert).
- Quelle: `finsternisse-etappe2-abnahme.md` §3 (Tabelle Sonnenfinsternisse), §4.1 und §7; `finsternisse-etappe3-abnahme.md`
  (Ereignisse, Nachtrag Schatten/Gebiet); Espenak und Meeus 2006 (`literatur:espenak-2006`) und NASA-Kanon für die
  acht Vergleichsfälle (Beleg als eigene Zeilen).
- Umfang: Abschnitt neu (Spiegelstrich, rund 140 Wörter; Belegzeilen Nr. 94–96 neu, mehrere neue Zeilen).

**FI-5** Farbe und Fülllicht
- Zeilen: DE 328–331 / EN 318–321 / Beleg 124–125 (= Nr. 100, 101)
- alter Wortlaut: „Nur die Erde trägt eine Kernschattenfarbe. Der Schatten von Jupiter oder Saturn auf einem Mond bleibt
  deshalb farbneutral und dunkelt nur ab. Der Schattenfaktor wirkt auf das direkte Licht, nicht auf das Fülllicht der Nachtseite.“
- warum unvollständig/teilweise falsch: Etappe 3, Nachtrag (§6 Nr. 16 und 25): Monde ohne `appearance.umbra` bekommen die
  Kernschattenfarbe Schwarz (kein Streulicht); der Mondschatten dämpft damit auch das Fülllicht, nur auf der Tagseite
  (Tagfaktor `smoothstep(-0.05, 0.05, dot(Normale, Sonnenrichtung))`). Planeten als Schattenwerfer (Erde mit #ff9a5c, Riesenplaneten)
  bleiben unverändert: Dort wirkt der Schattenfaktor weiter nur auf das direkte Licht. Zusätzlich: Die Erde bekommt im
  Sonnenfinsternisbild ein abgedunkeltes Halbschattengebiet (80 %, Randlinie).
- Vorschlag: Satz teilen: „Nur die Erde trägt eine Kernschattenfarbe; Monde als Werfer geben Schwarz (ohne Streulicht) und
  dämpfen auch das Fülllicht auf der Tagseite; bei Planeten als Werfern wirkt der Schattenfaktor nur auf das direkte
  Licht.“
- Quelle: `finsternisse-etappe3-abnahme.md` §6 Nr. 16 und 25, §7 Nr. 7; Code `render/shadows.ts` (`kernschattenFarbeLinear`).
- Umfang: Satz bis Absatz.

**FI-6** Zeit und ΔT im Modell (Ergänzung; Textstelle fehlt)
- Zeilen: DE 164–183 (ΔT-Abschnitt, bleibt richtig) und 292–332 (Im Modell) / EN 160–176 und 285–321 / Beleg: neue Zeile
- warum unvollständig: Der Text erklärt ΔT ausführlich, sagt aber nirgends, wie Orrery damit umgeht. Der Abschnitt
  „Fortschreibung von ΔT“ (Offene Fragen, DE 273–280) gilt nun auch für das Modell: Außerhalb −1999 bis +3000 die Parabel,
  2026 rund 6 s zu hoch.
- Vorschlag: neuer Spiegelstrich „Zeit“: UTC an der Schnittstelle, TT innen, ΔT nach Espenak und Meeus; Folgen (Mond in
  2026 rund 6 km, 6 s) und Verweis auf `thema:bezugssysteme` (Bahnelemente-Text nimmt dieselbe Aussage in BE-5).
- Quelle: Espenak und Meeus 2006; Etappe 1 §3 und §7 Nr. 4.
- Umfang: Satz bis Absatz (rund 60 Wörter).

**FI-7** Einleitung: Themenliste
- Zeilen: DE 3–9 / EN 3–8 / Beleg: keine
- warum unvollständig: Die Einleitung zählt die Themen, nicht aber den neuen Abschnitt zu Ereignissen und
  Sonnenfinsternisrechnung (FI-4).
- Vorschlag: Der Absatz erwähnt „Rolle von ΔT …“, kann um „das Rechenverfahren in Orrery“ ergänzt werden.
- Umfang: Satz (optional).

Kein Fund: DE 11–290 (Physik, Kanonzahlen, Saros, Besselsche Elemente; „Zeiten in Terrestrischer Zeit“ ist richtig);
DE 323–327 (Helligkeit im Schatten, Eddington) unverändert.

Schätzung: DE rund 460 Wörter (FI-1 50, FI-2 110, FI-3 40, FI-4 150, FI-5 55, FI-6 60).

---

### thema-gebundene-rotation

Dateien: DE `thema-gebundene-rotation.md` (476 Z.), EN gleichnamig, Beleg `docs/belege/hochschule/thema-gebundene-rotation.md`.

**GR-1** „Im Modell“: „Orrery dreht jeden Körper gleichförmig … bei allen 35 Körpern zur Epoche null … fester Pol“
- Zeilen: DE 370–376 / EN 359–364 / Beleg 98 (= Nr. 83)
- warum falsch: Faktenblatt 4. Die Erde dreht nach mittlerer Sternzeit Greenwich (Meeus 12.4, IAU 1982) mit dem Pol des
  Datums (Präzession, `erdQuaternion`); Nullmeridian der Textur über Greenwich (0,0023° Länge, 0,0025° Breite gegen
  Horizons). Nur die übrigen 34 Körper drehen gleichförmig nach `rotationPeriodH` und `rotationAtEpochDeg` mit festem Pol.
- Vorschlag: Aussage auf „alle Körper außer der Erde“ (34) umstellen und die Erde in einem Halbsatz nennen.
- Quelle: Faktenblatt 4; `sim/erde.ts`; Etappe 2 §3 (Subsolarpunkte).
- Umfang: Satz; Beleg Nr. 83 anpassen (Zahl 35 → 34).

**GR-2** Libration des Mondes: „Sie entsteht im Modell nur aus der Exzentrizität — Länge pendelt mit der Amplitude 2e, beim Mond
  über 12,6°“
- Zeilen: DE 387–392 / EN 376–380 / Beleg 102–103 (= Nr. 87, 88)
- warum veraltet: Faktenblatt 2. Die Mondposition kommt aus der Meeus-Reihe, enthält also Evektion (±1,27°), Variation (±0,66°)
  und die jährliche Gleichung; die Richtung zur Erde pendelt für den Mond nicht mehr nur mit 2e. Nach dem Text selbst (DE 157)
  erreicht die echte optische Libration in Länge rund ±8° gegen ±6,29° aus 2e. Für Titan und die übrigen Monde bleibt die
  Aussage richtig. Die Breite (±6,7° aus Pol gegen Bahnnormale) ist für die mittlere Bahn berechnet; die Bahnnormale der
  echten Mondbahn schwankt periodisch (Breitenglieder), die Werte sind neu zu messen.
- Vorschlag: Mond ausnehmen und die gemessene Spanne in Länge und Breite aus der Meeus-Bahn angeben (Nachrechnung mit
  `breite.mjs`-Verfahren der Belegliste, Nr. 87, 88); Titan und die übrigen Monde bleiben.
- Quelle: Messwert neu (Skript wie Beleg Nr. 87); Chapront-Touzé und Chapront 1988 (`literatur:chapront-touze-1988`) für die
  Größenordnung von Evektion und Variation, bereits in `szene-mondtanz`.
- Umfang: Absatz (Länge 12,6° im Text und im Beleg; Zeilen DE 387–392).

**GR-3** Mond: Winkel Kartenmitte–Erdrichtung, Pol gegen Bahnnormale
- Zeilen: DE 408–414 / EN 396–402 / Beleg 106–109 (= Nr. 91–94)
- alter Wortlaut: „Der Winkel zwischen Kartenmitte und Erdrichtung beträgt zur Epoche 41,7°, am 19. September 2026 37,5°,
  1900 31,2° und 2100 34,1°; im Mittel steht die Erde über 37,0° östlicher Länge der Karte, im Monatslauf zwischen 30,5° und
  43,5°. … Pol und Bahnnormale liegen zur Epoche 6,72° auseinander, im Minimum 3,57° und am 19. September 2026 3,76°.“
- warum veraltet: Alle vier Zahlen beruhen auf dem Kepler-Mond (Nachrechnung mit `positionAt('moon')`). Mit der echten
  Mondbahn ändern sich die Erdrichtung auf der Karte (zur Epoche um die Differenz zwischen echter und mittlerer Länge, bis
  rund 1,3° Evektion und 0,7° Variation) und die Monatsspanne (30,5° bis 43,5° ≈ 13° breit; die echte optische Libration
  reicht über ±7° bis ±8°). Die Drift „null“ stimmt nur gegen die mittlere Länge: Die Meeus-Rate minus Präzession
  (481 267,88123 − 1,39697 = 481 266,4843 °/Jh.) liegt 0,027°/Jh. unter dem Datensatzwert 481 266,5116 °/Jh. (`moon.ts`), die
  Rotation läuft also 0,03°/Jh. gegen die echte Bahn.
- Vorschlag: alle vier Werte und die Spanne neu messen und gleichlautend in `objekt-moon` und in `thema-gezeiten` setzen
  (Q9); die Drift gegen die echte Bahn (rund 0,03°/Jh.) ergänzen; Pol-gegen-Bahnnormale-Zahlen auf die mittlere Bahn
  beziehen oder neu messen.
- Quelle: Messwert neu (Skript wie Beleg Nr. 92–94, `src/sim/orbit.ts` `positionAt`, `render/bodies.ts`); Faktenblatt 2.
- Umfang: Absatz; Tabellenzeile Mond (DE 448 / EN 436 / Beleg 119 = Nr. 104) und der Satz „beim Mond ist die Drift null und der
  Winkel trotzdem um 7,6° verschieden“ (DE 442 / EN 428–429) neu rechnen.

**GR-4** „Im Modell“ zum Gleichlauf: Rundungsreste und Datenblock (Beobachtung, kein sicherer Fund)
- Zeilen: DE 378–386 / EN 366–375 / Beleg 100–101, 125 (= Nr. 85, 86, 110)
- Der Absatz „Gebundene Rotation steckt allein in den Perioden“ gilt weiter für alle Monde außer dem Mond bis auf die in GR-3
  genannte Drift der Meeus-Bahn gegen die gleichförmige Rotation. Der Satz „bei allen 21 Monden gleich … bis auf
  Rundungsreste höchstens 0,66·10⁻⁶ (Deimos)“ ist für den Mond nur gegen die Datensatzrate richtig; Hinweis anfügen.
- Umfang: Satz.

Kein Fund: DE 3–367 (Theorie, Messungen, Venus, Hyperion), Merkur, Venus, Pluto/Charon (Zeilen 415–431) und die übrigen
Tabellenzeilen.

Schätzung: DE rund 230 Wörter (GR-1 30, GR-2 70, GR-3 100, GR-4 30).

---

### thema-gezeiten

Dateien: DE `thema-gezeiten.md` (333 Z.), EN gleichnamig, Beleg `docs/belege/hochschule/thema-gezeiten.md`.

**GE-1** „Keine Gezeitenkräfte“: „Bei allen 21 Monden sind große Halbachse und Exzentrizität fest. Der Erdmond bleibt bei 384 467 km
  … Auch das Gezeitenglied der Mondlänge fehlt, das nach einem Jahrhundert rund 13″ ausmacht.“
- Zeilen: DE 305–309 / EN 302–305 / Beleg 111–113 (= Nr. 100, 101, 102)
- warum veraltet: Faktenblatt 2. Der Mond-Abstand ist nicht mehr fest: Er schwankt nach Meeus 47 zwischen rund 356 000 und
  407 000 km (Etappe 1 §3: Abweichung von der Bahnlinie bis 6 757 km). 384 467 km (a = 0,00257 AE) ist der Wert der gezeichneten
  mittleren Ellipse; Meeus selbst führt als mittleren Abstand rund 385 000 km (Konstante der Entfernungsreihe). Die Aussage
  „a und e fest“ gilt weiter für die Elemente der Linie und für die 20 anderen Monde.
- zu prüfen (Unklarheit): Ob die Meeus-Reihe ein Gezeitenglied enthält. Die Länge L′ der Reihe trägt einen T²-Term
  (−0,0015786° = −5,68″ je Jh.²) aus der ELP-Anpassung; ob das die Gezeitenbeschleunigung (½·25,97″ ≈ 13″ je Jh.²) ganz oder
  teilweise enthält, ist an `sim/mond.ts` und an einem Vergleich mit Horizons für 1800 bzw. 2200 zu messen. Erst danach
  den Satz über „13″“ schreiben.
- Vorschlag: „Bei 20 der 21 Monden fest; der Mond läuft nach Meeus Kap. 47 (Abstand schwankt), 384 467 km gilt für die
  gezeichnete mittlere Ellipse; das Gezeitenglied … (nach Messung)“.
- Quelle: Etappe 1 §3; Meeus Kap. 47; Williams und Boggs 2016 (`literatur:williams-2016`) für 25,97″ je Jh.²; Messwert neu.
- Umfang: Absatz.

**GE-2** „Gebundene Rotation“: Mond-Zahlen
- Zeilen: DE 314–321 / EN 311–318 / Beleg 119 (= Nr. 108), Nr. 109 prüfen
- alter Wortlaut: „pendelt die Richtung zum Planeten wie bei der optischen Libration um etwa ± 2e in Länge, beim Mond über 12,6°
  …“
- warum veraltet: wie GR-2 (Mond folgt der Meeus-Reihe).
- Vorschlag: gleichlautend mit GR-2; Titan 6,6° bleibt.
- Umfang: Satz.

**GE-3** „Welche Seite zum Planeten zeigt“
- Zeilen: DE 322–325 / EN 319–322 / Beleg 121 (= Nr. 110)
- alter Wortlaut: „Die Rotationsphase ist zur Epoche bei allen Körpern null … Die Richtung zur Erde liegt deshalb auf der
  Mondkarte von 1800 bis 2050 zwischen 30,5° und 43,5° östlicher Länge, im Mittel bei 37° …“
- warum falsch: „bei allen Körpern“ (Erde ausgenommen, Faktenblatt 4) und die Spanne (Kepler-Mond, wie GR-3).
- Vorschlag: „bei allen Körpern außer der Erde“; Spanne und Mittel aus der Neumessung (gleich GR-3).
- Umfang: Satz.

**GE-4** (Ergänzung, optional) Erdrotation und ΔT: Der Text führt die Gezeitenreibung als Ursache der Tageslängenzunahme
  (DE 125–132, richtig). Neu im Modell: ΔT nach den NASA-Polynomen (Espenak und Meeus) enthält diese Verzögerung als gemessene
  Größe. Ein Satz im „Im Modell“ („Erdrotation in UT, ΔT aus Polynomen, siehe Bezugssysteme“) wäre stimmig, ist aber kein Fehler.
- Umfang: Satz (optional).

Schätzung: DE rund 150 Wörter (GE-1 80, GE-2 20, GE-3 30, GE-4 20).

---

### thema-achsneigung

**AC-1** „eine Größe, die Orrery vernachlässigt“
- Zeilen: DE 116–119 / EN 118–120 / Beleg 71 (= Nr. 47; Nr. 22 bleibt, Z. 46)
- alter Wortlaut: „Seit der Epoche J2000 bis zum 22. September 2026 … 22,40′ = 0,3733° verschoben – eine Größe, die Orrery
  vernachlässigt (siehe ‚Im Modell‘).“
- warum falsch: Faktenblatt 4. Für die Erde rechnet Orrery die Präzession des Äquators mit (Meeus 21.3/21.4): Pol des Datums
  (`erdAchsenEkliptik`, `erdQuaternion`); nicht gerechnet werden Nutation und Polbewegung. `physical.pole` der Erde bleibt der
  Pol J2000 (für Achsneigung des Datenblocks und Himmelsäquator der Himmelsansicht).
- Vorschlag: „… eine Größe, die Orrery für die Erde berücksichtigt (nur Nutation fehlt) …“.
- Quelle: Faktenblatt 4; `sim/erde.ts`; Meeus Kap. 21.
- Umfang: Satz.

**AC-2** „Im Modell“: „Orrery hält alle Pole fest im Raum … Für die Erde bedeutet das, die seit J2000 aufgelaufene tatsächliche
  Präzession von 22,40′ fehlt vollständig … bei Zeitsprüngen über Jahrhunderte sichtbar.“
- Zeilen: DE 249–254 / EN 246–251 / Beleg 71 (= Nr. 47)
- warum falsch: wie AC-1. Für die Erde steht der Pol des Datums (Präzession in Rechnung und Darstellung); nur
  `physical.pole` (Datenblock) bleibt der Pol J2000, deshalb gilt der Wert 23,4° (Datenblock) für J2000.
- Vorschlag: „alle Pole außer dem der Erde fest“; Erde mit Pol des Datums, ohne Nutation und Polbewegung; der Datenblock
  rechnet die Achsneigung weiter mit dem Pol J2000 (Z. 52 Tabelle „Erde 23,4° / 23,439°“ bleibt richtig).
- Quelle: Faktenblatt 4.
- Umfang: Absatz (Satz 1 und 3 des Absatzes).

Kein Fund: DE 97–122 (Formeln), Tabelle Z. 52 (Datenblock-Wert gilt für J2000), Mars-Absatz, Planeten-Absatz.

Schätzung: DE rund 130 Wörter (AC-1 30, AC-2 100).

---

### thema-innerer-aufbau

**IA-1** „Kein Schwerefeld“: „Orrery bewegt alle Körper über Bahnelemente mit linearen Raten“
- Zeilen: DE 340–344 / EN 331–333 / Beleg 117 (= Nr. 103)
- warum veraltet: Faktenblatt 2 und 3 (wie BE-1): Erde und Mond laufen über VSOP87D bzw. Meeus 47, nicht über lineare Raten.
  „Weder GM noch J₂ gehen in die Bahnen ein“ bleibt richtig (Reihen statt Dynamik).
- Vorschlag: „alle Körper außer Erde und Erdmond über Bahnelemente“.
- Umfang: Satz.

**IA-2** „Drehung“: „Die Pole stehen fest und die Rotation ist gleichförmig … Es fehlen damit … Präzession, Nutation …“
- Zeilen: DE 349–352 / EN 340–342 / Beleg 123 (= Nr. 109)
- warum veraltet: Faktenblatt 4. Die Erde folgt Sternzeit und Präzession (Nutation fehlt weiter); für alle anderen Körper gilt
  der Satz.
- Vorschlag: „außer der Erde: ihre Präzession ist enthalten (Pol des Datums), Nutation und Polbewegung fehlen“.
- Umfang: Satz.

Schätzung: DE rund 50 Wörter.

---

### thema-achsneigung, thema-innerer-aufbau: Querverweise
Gleichlautend setzen: „alle Pole fest außer der Erde“ (AC-2, IA-2, GR-1, GE-3, Erdaufgang EA-1).

---

### thema-sonnensystem

**SO-1** „Im Modell“: „jeder Körper läuft für sich allein, ohne gegenseitige Störungen“
- Zeilen: DE 192–195 / EN 190–191 / Beleg: keine (Nr. 16, Z. 20, betrifft die Sonne und bleibt)
- warum veraltet: Faktenblatt 2 und 3. Der Mond hat nun die solaren Störungen der Meeus-Reihe (Evektion, Variation, jährliche
  Gleichung), und die Erde läuft nach der VSOP87-Reihe, die die Planetenstörungen enthält. Faktenblatt „Was gleich bleibt“:
  „Keine gegenseitigen Störungen der Planeten“ gilt also für die Elemente der anderen sieben Planeten.
- Vorschlag: „ohne gegenseitige Störungen (Ausnahmen: Erde nach VSOP87 und Mond nach Meeus 47, die diese Störungen als
  Reihen enthalten)“.
- Umfang: Satz.

Kein weiterer Fund (Sonne im Ursprung bleibt richtig).

Schätzung: DE rund 20 Wörter.

---

### thema-ringe

Kein Fund. Zeile DE 297 („kennt weder das Schattenmodell für Kugel-Okkluder noch Finsternisse sonst“) bleibt richtig (Ring als
Okkluder ist eine Ebene). Die Lichtlaufzeit des Planetenschattens auf den Ring ist nicht Gegenstand (Planet und Ring
liegen im selben Punkt).

### thema-entstehung

**EN-1** „Im Modell“: „Orrery bewegt alle Körper auf Keplerbahnen mit linear fortgeschriebenen Elementen … und keine
  gegenseitigen Störungen.“
- Zeilen: DE 334–336 / EN 322–324 / Beleg 116 (= Nr. 103)
- warum veraltet: wie BE-1 und SO-1.
- Vorschlag: „alle Körper außer Erde und Mond“; „Planetenelemente stammen aus der JPL-Tafel“ (DE 337, EN ≈ 325) auf sieben
  Planeten stellen; die Erde läuft nach VSOP87D, deren Gültigkeit über 1800–2050 hinaus nicht Gegenstand der Tafelwarnung ist
  (Zeitbereich und Warnhinweise bleiben laut Faktenblatt, aber die Erde ist von der Linearisierung-Aussage „Raten außerhalb
  des Fensters“ ausgenommen).
- Umfang: Satz bis Absatz (Frage an Jens offen: Gültigkeit der VSOP87-Reihe über ±4000 Jahre; im Faktenblatt unter „was gleich bleibt“
  steht nur, dass die Warnhinweise bleiben).

### thema-resonanzen

**RE-1** „Keine gegenseitigen Störungen: Orrery bewegt alle Körper auf Keplerbahnen mit linear fortgeschriebenen Elementen“
- Zeilen: DE 201–203 / EN 201–202 / Beleg 76 (= Nr. 67)
- warum veraltet: wie EN-1. Für die Resonanzen (Jupitermonde, Pluto und Neptun, Saturnmonde) bleibt die Aussage richtig; sie
  muss nur den Zusatz „außer Erde und Mond“ bekommen.
- Umfang: Satz.

### thema-zwergplaneten

Kein Fund (Zwergplaneten-Elemente unverändert; Verweis auf Bahnelemente bleibt).

---

### szene-erdaufgang

**EA-1** Modellgrenzen, „Feste Rotationslage“
- Zeilen: DE 89–95 / EN 90–96 / Beleg 46 (= Nr. 17)
- alter Wortlaut: „Orrery dreht die Erde gleichförmig mit der siderischen Periode 23,9345 h ab einem festen Nullpunkt bei
  Rektaszension 0° …, ohne Präzession, Nutation oder Polbewegung; der Kartennullmeridian ist deshalb gegenüber dem
  Erdrotationswinkel verdreht – um 75,4° am 17. September 2026 … Tag und Nacht liegen so über falschen Längen.“
- warum falsch: Faktenblatt 4. Der Drehwinkel kommt aus der mittleren Sternzeit Greenwich (Meeus 12.4, IAU 1982) mit Präzession
  des Äquators; der Kartennullmeridian steht über Greenwich (Subsolarpunkt gegen Horizons: 12 Zeitpunkte, höchstens 0,0023°
  Länge, 0,0025° Breite); geografische Breiten sind geodätisch (WGS84). Es fehlen nur Nutation und Polbewegung.
- Vorschlag: Spiegelstrich „Rotationslage“ neu: Sternzeit Greenwich und Pol des Datums, Nullmeridian über Greenwich, Messwert
  gegen Horizons, Grenzen (Nutation bis rund 0,005°, keine Polbewegung); der Verweis auf `objekt-earth` entfällt oder verweist
  auf dessen neue Fassung.
- Quelle: Meeus Kap. 12 und 21; `finsternisse-etappe2-abnahme.md` §3 (Subsolarpunkte); Etappe 1 §3.
- Umfang: Absatz (rund 80 Wörter; Beleg Nr. 17 neu).

**EA-2** Bildbeschreibung: „23,9345 h Rotationsperiode“ (kein Fehler, nur Hinweis)
- Zeilen: DE 25–30 / EN 25–30 / Beleg 33 und 53 (= Nr. 5, 24)
- Die Drehrate der Sternzeit (360,98564736629°/Tag) entspricht der Sterntagsperiode 23,9345 h; die Rechnung 288,8° und 240,8° bleibt
  richtig. Nur der Beleg Nr. 5 („`rotationAt(earth, jd)`, `rotationPeriodH: 23.9345`“) beschreibt den Code der alten Drehung;
  die Quelle der Rechnung wechselt auf `erdQuaternion`/Sternzeit.
- Umfang: Beleg-Zeile (Satz), Text unverändert.

**EA-3** Die Datums- und Rotationsphase der Szene
- DE 32–39 (Sonne im Bild in 14 %, Terminator in 77,5 %) hängt nicht von der Erdrotationsphase ab (Kamera blickt auf den
  Mittelpunkt); kein Fund. Hinweis: Die Randverschattung nutzt jetzt die Lichtlaufzeit (nicht relevant für die Szene).

Schätzung: DE rund 110 Wörter (EA-1 100, EA-2 10).

---

### szene-marsschleife

Hinweis: Fast alle Zahlen der Szene sind Nachrechnungen mit `geozentrischeRichtung` und `positionAt`. Mit der Erde nach VSOP87
(Fehler bisher bis rund 12 000 km, jetzt 295 km; Hebel 0,678 AE ⇒ bis rund 12″, bei 0,4°/Tag also bis rund 12 Minuten
Oppositionszeit) und der TT-Umstellung (rund 75 s Zeitversatz ≈ 0,0004°/75 s) verschieben sich Oppositions- und
Stillstandszeiten und die Richtungsfehler. Alle diese Zahlen müssen mit dem Verfahren der Belegliste neu gemessen werden.

**MS-1** Beobachter: „im Bahnpunkt der Erde, im Datensatz der Erde-Mond-Schwerpunkt“
- Zeilen: DE 8 / EN 8 / Beleg 7 (= Nr. 1)
- warum falsch: Faktenblatt 3. Der Beobachter sitzt im Erdmittelpunkt (VSOP87D); `geozentrischeRichtung` bildet
  `positionAt(Körper) − positionAt('earth')`.
- Vorschlag: „im Erdmittelpunkt“.
- Umfang: Satz.

**MS-2** Zeitskala: „Alle Zeiten sind Werte der Modelluhr, die das Modell als TDB verwendet.“
- Zeilen: DE 20–21 / EN 20–21 / Beleg 3 (Kopf), 16 (= Nr. 10)
- warum falsch: Faktenblatt 1. Die Zeiten sind UTC; die Bahnen rechnen in TT.
- Vorschlag: „Alle Zeiten sind Uhrzeiten in UTC (Bahnen intern in TT)“. Vergleich mit Horizons: Horizons gibt UT; Differenzen nun
  ohne den bisherigen 69-s-Versatz neu messen.
- Quelle: Faktenblatt 1.
- Umfang: Satz; Beleg Nr. 10 neu, Beleg-Kopf Z. 3 prüfen.

**MS-3** Zahlenwerte der Szene
- Zeilen: DE 16–37, 47–48, 59–62, 70–75, 84–88 / EN 16–37, 46, 59–60, 68–72, 82–86 / Beleg 15–25, 27, 30–31, 34, 38–41 (= Nr. 8–19, 21,
  24, 25, 28, 32–35)
- Werte: Oppositionen (16.01.2025 02:37, 19.02.2027 15:44, Länge 150,39°, Breite 4,46°, 0,678 AE), Stillstände (10. Januar
  13:36 bei 160,05°, 1. April 13:09 bei 140,54°), 81,0 Tage, 19,5°, Jupiter 11. Februar 01:06, −0,399°/d, 1,665 AE, Abstände
  der Oppositionen 769,9/764,5/764,7 d, Richtungsfehler gegen Horizons „0,0002° bis 0,0043° (bis 16″)“ und „höchstens 0,0042°“,
  Stillstände „+0,80 h und −0,94 h“, Opposition „5 s“, Jupiter 0,036° (131″).
- warum veraltet: Erde und Zeitskala wechseln (siehe Hinweis); der Vergleich mit Horizons (Erde aus DE441, UT) wird jetzt
  genauer, die Fehlerzahlen fallen (Erde war bisher größter Anteil). Die Zahl „5 s“ lag nahe an einem zufälligen Ausgleich des
  69-s-Versatzes.
- Vorschlag: Alle Messwerte mit dem Verfahren der Beleg-Nr. 8–19 neu messen; Fehlerbudget neu schreiben (Erde 295 km; ΔT 6 s).
- Quelle: Messwert neu; `finsternisse-etappe2-abnahme.md` §3 (Erde gegen Horizons).
- Umfang: Absatz (rund 200 Wörter betroffene Zahlen; Text bleibt im Aufbau).

**MS-4** „Erde-Mond-Schwerpunkt“: „Der Beobachter sitzt nicht im Erdmittelpunkt, sondern 4672 km daneben; bei der Opposition
  macht das bis 9,5″ aus.“
- Zeilen: DE 89–90 / EN 87–88 / Beleg 42 (= Nr. 36)
- warum falsch: Faktenblatt 3. Entfällt; der Beobachter sitzt im Erdmittelpunkt.
- Vorschlag: Spiegelstrich streichen (oder durch „Beobachter ohne Standortparallaxe: Erdmittelpunkt statt Beobachtungsort,
  bis rund 0,0004° beim Mond“ ersetzen; für den Mars bis rund 6″ Parallaxe der Erdoberfläche, Herleitung neu).
- Umfang: Satz bis Absatz.

**MS-5** „Bezugsrahmen“ (Ergänzung)
- Zeilen: DE 94–98 / EN 92–95 / Beleg 43–44 (= Nr. 37 ff.)
- „Ekliptik und Frühlingspunkt sind fest bei J2000, Präzession fehlt“ bleibt für die Himmelsansicht richtig (feste Ekliptik J2000
  als Koordinatenrahmen); die Präzession ist nur für die Erdrotation (Pol des Datums) und den Mond (Datum nach J2000) eingerechnet.
  Kein Fehler; ein Halbsatz „Pol der Erde mit Präzession“ kann den Gegensatz klarstellen.
- Umfang: Satz (optional).

**MS-6** „Lichtlaufzeit und Aberration“ (Beobachtung)
- Zeilen: DE 91–93 / EN 89–91 / Beleg 43 (= Nr. 37)
- Aussage „Das Modell zeigt geometrische Richtungen“ bleibt richtig (Faktenblatt 5: keine Lichtlaufzeit zum Betrachter, keine
  Aberration). Kein Fund; ggf. Satz, dass die Lichtlaufzeit nur den Schatten betrifft.

Schätzung: DE rund 250 Wörter (MS-1 8, MS-2 25, MS-3 200, MS-4 30).

---

### szene-mondfinsternis

**MF-1** „Zeitpunkt“: „Die Mondbahn ist eine Kepler-Ellipse ohne periodische Störungen … 135 der 143 …“
- Zeilen: DE 64–70 / EN 64–70 / Beleg 48, 50, 52 (= Nr. 32, 34, 36); Beleg Nr. 33, 35 prüfen
- warum falsch: Faktenblatt 2 und 6. Mond nach Meeus 47, Erde nach VSOP87D, Bahnen in TT, Lichtlaufzeit; gegen den NASA-Kanon
  (48 Finsternisse 1960–2030): Mittel +0,01 min, größter Betrag 0,23 min, Art 48/48. Die Knotenrate-Aussage („nach Meeus um die
  Präzession von 1,4° je Jahrhundert vermindert und zählen so wie mittlere Länge und Erdbahn gegen die feste Ekliptik J2000“)
  betrifft nur noch die gezeichnete Bahn.
- Vorschlag: Spiegelstrich neu: dieselbe Aussage wie FI-2 (gleichlautend), mit Verweis auf `thema:finsternis`; Hinweis, dass
  die Zeiten UTC sind.
- Quelle: Etappe 2 §3; Espenak und Meeus 2009; Querverweis Q1.
- Umfang: Absatz (rund 110 Wörter; Beleg Nr. 32, 34, 36 neu).

**MF-2** Kamera und Erdgröße aus dem Mond-Bahnmodell
- Zeilen: DE 17–18 / EN 17–18 / Beleg 24, 25 (= Nr. 8, 9)
- alter Wortlaut: „Die Erde misst von der Kamera 1,8° bis 2,1° und steht … mehr als 138° von der Blickrichtung entfernt …“;
  Beleg „alle 137 Modellfinsternisse 1951–2050: Erde 1,819° bis 2,057°, kleinster Winkel 138,87°“; Nr. 9: „0,99° bis 41,12°“.
- warum veraltet: Die Zahlen ergeben sich aus Mondabstand und Szenenwahl der Kepler-Mond-Finsternisse (137 Fälle). Mit dem echten
  Mondabstand (356 000 bis 407 000 km) und einer neu gerechneten Finsternisliste ändern sich Anzahl, Spanne und Winkel
  geringfügig.
- Vorschlag: mit demselben Skript neu messen; Zahlen im Text anpassen (vermutlich Rundung bleibt gleich).
- Umfang: Satz (Zahlen).

**MF-3** Hintergrund: „mit der mittleren Mondbahn des Modells und 1 AE also 4599 km und 8175 km“
- Zeilen: DE 27 / EN 27 / Beleg 27 (= Nr. 11)
- Der Wert gilt für den mittleren Abstand 384 467 km; mit dem Satz „mittleren Mondbahn des Modells“ ist die gezeichnete Ellipse
  gemeint, das bleibt richtig. Kein Fehler; sicherer Wortlaut: „im mittleren Mondabstand 384 467 km“, weil der Mond jetzt nicht
  „im Modell auf der Bahn“ läuft (und der Text `thema-finsternis` dieselben Zahlen „in Mondentfernung“ nennt).
- Umfang: Satz (optional).

**MF-4** „Schatten“ und Lichtlaufzeit (Ergänzung)
- Zeilen: DE 53–56 / EN 53–56 / Beleg 42 (= Nr. 26)
- warum unvollständig: Faktenblatt 5. Der Erdschatten auf dem Mond wird mit der Erdposition zur Zeit t − d/c gerechnet (rund
  1,3 s); das wirkt in Suche, Sonnenfinsternisrechnung und Renderer für alle Kugel-Okkluder. „Nur die Suche vergrößert den
  Kernschatten um 2 %“ bleibt richtig.
- Vorschlag: ein Satz „Der Schatten fällt mit der Lichtlaufzeit (rund 1,3 s Erde → Mond) versetzt; die Mondposition selbst ist
  geometrisch“.
- Umfang: Satz.

**MF-5** „Farbe“: Kern- und Fülllicht
- Zeilen: DE 57–63 / EN 57–63 / Beleg 43–45 (= Nr. 27, 29)
- Der Erdschatten auf dem Mond bleibt ein Erd-Okkluder mit Kernschattenfarbe #ff9a5c; Fülllicht wird auf der Mondtagseite
  weiter wie bisher gedämpft (Etappe 3 §6 Nr. 25: Erdschatten auf dem Mond „bleibt gleich“). Kein Fund; Beleg Nr. 27/29 nur
  nachmessen, falls sich die Messung am Mond ändert.

Schätzung: DE rund 170 Wörter (MF-1 110, MF-2 20, MF-4 25, MF-3 15).

---

### szene-mondtanz

**MT-1** Modellgrenzen, „Kepler-Ellipse“
- Zeilen: DE 80–87 / EN 82–89 / Beleg 79, 81 (= Nr. 40, 42), Nr. 53 (Z. 92) bleibt
- alter Wortlaut: „Kepler-Ellipse: feste große Halbachse … Kein periodisches Glied ist enthalten: Gegen DE441 weicht die Länge 1990
  bis 2030 um bis zu 2,39° ab (quadratisches Mittel 1,03°), die Breite um 0,34°, der Abstand um rund 7010 km. Der Abstand
  pendelt starr zwischen 363 359 und 405 574 km; die Schwankung von Perigäum, Apogäum und Monatslänge fehlt ganz.“
- warum falsch: Faktenblatt 2. Die Position kommt aus Meeus 47: gegen Horizons (26 Zeitpunkte 2000–2050) höchstens 8,25″ Länge,
  2,32″ Breite, 7,0 km Entfernung; die Schwankung von Perigäum, Apogäum und Monatslänge ist enthalten (Abstand etwa 356 000 bis
  407 000 km). Die Kepler-Ellipse ist nur noch die gezeichnete Bahnlinie; der Mond weicht von ihr um bis rund 6 800 km ab (echt).
  Der Satz über den Datenblock (27,2916 Tage, 0,11 % weniger) bleibt für die Elemente richtig.
- Vorschlag: Spiegelstrich neu: Position nach Meeus 47 (Genauigkeit), Bahnlinie = mittlere Kepler-Ellipse mit 384 467 km, e =
  0,0549, I = 5,145° und den Raten (+4067,6168°/Jh., −1935,5333°/Jh.), Datenblock-Umlaufzeit.
- Quelle: Meeus Kap. 47; Etappe 1 §3 (Mond gegen Horizons, Abstand Mond–Bahnlinie).
- Umfang: Absatz (rund 100 Wörter).

**MT-2** „Bahnlinie“: „die momentane Ellipse zur Uhrzeit … der Mond sitzt deshalb immer genau auf ihr“
- Zeilen: DE 88–90 / EN 90–92 / Beleg 83 (= Nr. 44)
- warum falsch: Faktenblatt 2 und Etappe 1 §3. Die Linie ist die mittlere Ellipse; der Mond sitzt nicht auf ihr (0,6 % der
  Entfernung heute, bis 6 757 km). Im Bild bei 150 Erdradien rund 0,4° (6 757 km = 1,06 Erdradien).
- Vorschlag: „…; der Mond folgt der Reihe nach Meeus und weicht von der Linie um bis rund 6 800 km (Evektion, Variation) ab.
  Die Drehung der Linien während der Szene (Apsiden 4,5° bis 4,9°, Knoten −2,1° bis −2,4°) betrifft die Linie.“
- Umfang: Satz bis Absatz.

**MT-3** „Ruhende Erde“: „Der Erdmittelpunkt sitzt im Erde-Mond-Schwerpunkt der JPL-Tafel, der Mond hängt starr an ihm … Der wahre
  Erdmittelpunkt läge 4415 bis 4928 km daneben.“
- Zeilen: DE 91–93 / EN 93–95 / Beleg 85–86 (= Nr. 46, 47)
- warum falsch: Faktenblatt 3. Die Erde steht im Erdmittelpunkt nach VSOP87D, der Mond relativ dazu; das Taumeln der Erde um den
  Schwerpunkt (bis 6,9″ von der Sonne aus, DE 76) ist damit in der Heliozentrik enthalten. In der geozentrischen Szene
  ist der Mittelpunkt die Mitte des Bildes; ein gemeinsamer Umlauf beider Körper bleibt unsichtbar (Kamera hängt an der Erde).
- Vorschlag: Spiegelstrich umschreiben: „Kamera hängt an der Erde; das Taumeln der Erde um den gemeinsamen Schwerpunkt ist in
  ihrer heliozentrischen Bahn enthalten (nicht im Bild der Szene sichtbar)“; Zahlen 4415–4928 km entfallen.
- Umfang: Satz bis Absatz.

**MT-4** Bildbeschreibung: Mondgrößen und Bahnlinie
- Zeilen: DE 19–25 / EN 19–25 / Beleg 52–54 (= Nr. 13, 14, 15)
- „der Mond kommt je nach Bahnstelle auf 0,16° bis 0,26° … Winkelradius der Bahnlinie um die Bildmitte 23° bis 25°“:
  Der zweite Wert gilt für die gezeichnete Linie (unverändert). Der erste (Mondgröße „je nach Bahnstelle“) ist aus dem
  Abstandsbereich der mittleren Ellipse (363 359 bis 405 574 km) berechnet; mit der echten Reihe (etwa 356 000 bis 407 000 km)
  etwas weiter, rund ±0,01° bis 0,02°.
- Vorschlag: Zahlen neu messen (Satz), 1,48 und 1,42 Umläufe (DE 29–30) sind mittlere Werte und bleiben richtig.
- Umfang: Satz (Zahlen).

**MT-5** „Hintergrund“: Evektion usw. (Ergänzung)
- Zeilen: DE 58–71 / EN 60–72 / Beleg 67–71, 74 (= Nr. 28–31, 35) 
- Die physikalischen Aussagen bleiben richtig. Neu: Orrery enthält jetzt diese Reihe; ein Halbsatz „im Modell enthalten (Meeus
  47, gekürzte ELP-2000/82)“ am Ende des Absatzes wäre stimmig und verhindert, dass der Hintergrund-Abschnitt wie ein
  „fehlt im Modell“ gelesen wird.
- Umfang: Satz (optional).

Schätzung: DE rund 260 Wörter (MT-1 100, MT-2 50, MT-3 60, MT-4 30, MT-5 20).

---

### szene-galileisches-schattenspiel

**GS-1** „Schatten“: Lichtlaufzeit und Fülllicht
- Zeilen: DE 96–101 / EN 95–99 / Beleg 60, 63 (= Nr. 20, 23)
- alter Wortlaut: „Die Rechnung ist stufenlos … und farbneutral, da keiner der fünf Körper eine eigene Kernschattenfarbe trägt.“
- warum unvollständig: Faktenblatt 5 und Etappe 3 §6 Nr. 16 und 25. Monde ohne `umbra` bekommen die Kernschattenfarbe Schwarz; der Mondschatten
  dämpft damit das Fülllicht auf der Tagseite (die Schatten der Galileischen Monde auf Jupiter sind dadurch dunkler, §8 Nr. 5 des
  Protokolls Etappe 3, nicht gemessen). „Farbneutral“ stimmt weiter. Die Lichtlaufzeit zwischen Werfer und Empfänger
  (Io → Jupiter rund 1,4 s, Io 17 km/s ⇒ rund 25 km, im Bild vernachlässigbar) gilt auch hier.
- Vorschlag: ein Satz, der beides sagt (farbneutral dunkler, Schwarz statt Weiß; Lichtlaufzeit des Schattens, rund 25 km).
- Quelle: Etappe 3 §6; Querverweis Q7. Die Rechnung für 25 km neu (Io: 17,3 km/s × 1,4 s).
- Umfang: Satz.

**GS-2** Hintergrund-Verweis „Schattengeometrie und Lichtlaufzeit: Finsternisse“ (DE 67–68 / EN ≈ 66) bleibt richtig. Kein Fund.

Schätzung: DE rund 40 Wörter.

---

### szene-systemblick

**SY-1** „Modellgrenzen“: „Jeder Körper wird, wie im ganzen Programm, ungestört auf seiner Kepler-Ellipse fortgeschrieben — echte
  gegenseitige Störungen der Planeten fehlen“
- Zeilen: DE 101–103 / EN 105–107 / Beleg 51 (= Nr. 29)
- warum veraltet: Faktenblatt 2 und 3 (wie SO-1). Die Aussage über die Planeten (Venus, Mars … ) bleibt richtig; die Erde läuft
  nach VSOP87D und der Mond nach Meeus, beide nicht auf einer Kepler-Ellipse. Im Bild der Szene (Erde als Punkt) ändert das nichts.
- Vorschlag: „außer Erde und Mond“ einfügen oder „alle Planeten außer der Erde“.
- Umfang: Satz.

Zeilen DE 90–93 (Sonne gegen Schwerpunkt, 1,21 Sonnenradien) rechnen mit den Positionen und Massen der Datensätze; die
Erde im Mittelpunkt statt Schwerpunkt ändert diese Zahlen unter der Genauigkeit (Erdmasse mal 4 670 km gegen die
Sonnenradien) nicht. Kein Fund.

Schätzung: DE rund 20 Wörter.

---

### szene-merkurjagd, szene-ferne-sonne, szene-uranus-gekippt, szene-saturn-ringkante, szene-ringdurchflug, szene-phobos-tiefflug, szene-pluto-charon, szene-jupiter-vorbeiflug, szene-saturn-streiflicht

Gezielt gesucht: TDB/UTC/ΔT, Erde, Mond, Schwerpunkt, Sterntag/Nullmeridian, Lichtlaufzeit, Finsternis.
Keine Fundstelle.
- `szene-merkurjagd` DE 88–92: „Merkurtransits und Sonnenfinsternisse durch Merkur kommen im Bild nicht vor“ bleibt richtig
  (`waehleOkkluder`: Sonne bekommt nie Schattenwerfer). Die Bahn-Zeilen betreffen Merkur.
- `szene-saturn-ringkante`/`szene-saturn-streiflicht` DE 74–78 und 37–41: Aussagen zu Saturns Schatten, dem Ring und Cassini
  bleiben richtig; sie machen keine Aussage zur Lichtlaufzeit.
- `szene-phobos-tiefflug`, `szene-pluto-charon`, `szene-jupiter-vorbeiflug`: Zeilen „Schatten: waehleOkkluder …“ ohne Behauptung zu
  Lichtlaufzeit oder Fülllicht; optional ein Satz „Schatten mit Lichtlaufzeit zwischen Werfer und Empfänger“ (Pluto–Charon
  0,06 s, Mars–Phobos 0,03 s: bedeutungslos).
- `szene-uranus-gekippt`, `szene-ferne-sonne`: Verweise auf die Mondfinsternis-Szene betreffen nur die Uhr (Sprung); kein Fund.
- Die Datumsangaben („21. September 2026“, „Stand 17. September“) bleiben um unter 2 Minuten richtig (ΔT 75 s).

---

### Querverweise (gleichlautend zu halten)

- **Q1 Mondfinsternissuche (Genauigkeit):** „Mittel +0,01 min, größter Betrag 0,23 min, Art in allen 48 Fällen richtig (Kanon
  1960–2030, 31 total, 17 partiell)“ in `thema-finsternis` (FI-2), `szene-mondfinsternis` (MF-1) und dazu `objekt-moon`,
  `objekt-earth`, `thema-modell` (nicht in diesem Auftrag). Die frühere Zählung „135 von 143, 3,0 h, 1,8 h“ steht nur in
  diesen beiden Texten und ihren Belegen (Nr. 89, Nr. 34–36); beide gleichzeitig neu messen oder streichen.
- **Q2 Mond gegen Horizons (Meeus 47):** „höchstens 8,25″ Länge, 2,32″ Breite, 7,0 km Entfernung (26 Zeitpunkte 2000–2050)“ in
  BE-4, MT-1 und GR-3 (wenn Genauigkeitszahl genannt wird).
- **Q3 Erde gegen Horizons (VSOP87D):** „höchstens 295 km (rund 0,4″), Erdmittelpunkt 399, 25 Punkte 1900–2044“ in BE-3 und
  MS-3.
- **Q4 ΔT:** „2026: Polynom 75,5 s (Oktober), gemessen rund 69 s; TDB ≈ TT unter 2 ms; Parabel −20 + 32·u² außerhalb
  −1999 … +3000“ in BE-5, FI-6 und MS-2.
- **Q5 Sonnenfinsternis:** „Zeit höchstens 0,23 min, gamma höchstens 0,0008, Ort 0,7 bis 5,2 km (acht Fälle 1999–2030); Darstellung
  Kugel, bis rund 20 km“ nur in FI-4 (und in den neuen Ereignistexten).
- **Q6 Erdrotation:** „Sternzeit Greenwich (Meeus 12.4, IAU 1982), Pol des Datums, geodätische Breiten (WGS84), Subsolarpunkt gegen
  Horizons höchstens 0,0023° Länge/0,0025° Breite, keine Nutation, keine Polbewegung“ in EA-1, AC-1/AC-2, IA-2, GR-1,
  `objekt-earth`, `thema-bezugssysteme`, `thema-modell` (nicht in diesem Auftrag).
- **Q7 Lichtlaufzeit:** „Schatten zur Zeit t stammt vom Werfer zur Zeit t − d/c; Körperpositionen selbst geometrisch, keine
  Lichtlaufzeit zum Betrachter, keine Aberration“ in FI-1/FI-3, MF-4, GS-1 (und MS-6 als Abgrenzung).
- **Q8 Mondbahn gezeichnet gegen gerechnet:** „gezeichnete Bahn = mittlere Kepler-Ellipse (384 467 km, e = 0,0549, I = 5,145°),
  Mond weicht bis rund 6 800 km ab (6 757 km Etappe 1 §3)“ in BE-4, MT-1, MT-2, GE-1.
- **Q9 Mond und Erdrichtung auf der Mondkarte:** Zahlen 41,7°, 37,5°, 31,2°, 34,1°, 37,0°, 30,5°–43,5°, 12,6°-Spanne und
  Pol-Bahnnormale-Werte stehen gleichlautend in `thema-gebundene-rotation` (GR-2, GR-3), `thema-gezeiten` (GE-2, GE-3) und
  `objekt-moon` (Beleg Nr. 116, 118, 119 laut Belegliste thema-gebundene-rotation Nr. 93, 94); in allen drei Dateien mit derselben
  Neumessung setzen.
- **Q10 „alle Körper außer Erde und Mond“:** BE-1, IA-1, SO-1, EN-1, RE-1, SY-1.

### Unklarheiten

1. **Gezeitenglied im Mond (GE-1):** ob die Meeus-Reihe den Gezeiten-T²-Term enthält, ist nicht belegt; Messung gegen Horizons
   bei 1800 bzw. 2200 nötig (nur 2000–2050 geprüft).
2. **Gültigkeit der Reihen außerhalb 1800–2050 (EN-1):** Das Faktenblatt sagt „Warnhinweise bleiben“; die Aussage „Raten
   gelten außerhalb des Fensters nicht“ trifft die Erde (VSOP87) und den Mond (Meeus 47) nicht mehr. Wenn hier eine Aussage
   über die Reichweite gewünscht ist (VSOP87 gekürzt ±4000 Jahre; Meeus 47 ca. ±…), fehlt ein Beleg; sonst nur „Planeten“.
3. **Libration des Mondes (GR-2) und Winkel der Mondkarte (GR-3):** keine neuen Zahlen vorhanden; alle sind nachzumessen.
4. **Marsschleife (MS-3):** Umfang der Neumessung; die Zahlen im Text hängen an der Nachrechnung mit `geozentrischeRichtung`.
5. **Mondfinsternis-Zählung 1951–2050 (FI-2/MF-1):** Das neue Modell wurde nur gegen 48 Kanonfälle geprüft (Etappe 2); die alte
   Zählung über 143 Kernschattenfinsternisse ist nicht erneuert worden.

### Gesamtschätzung

| Datei | DE-Wörter (Änderung) |
|---|---:|
| thema-bahnelemente | 270 |
| thema-finsternis | 460 |
| thema-gebundene-rotation | 230 |
| thema-gezeiten | 150 |
| thema-achsneigung | 130 |
| thema-innerer-aufbau | 50 |
| thema-sonnensystem | 20 |
| thema-entstehung | 30 |
| thema-resonanzen | 20 |
| szene-erdaufgang | 110 |
| szene-marsschleife | 250 |
| szene-mondfinsternis | 170 |
| szene-mondtanz | 260 |
| szene-galileisches-schattenspiel | 40 |
| szene-systemblick | 20 |
| **Summe DE** | **rund 2 210** |

EN gleich viel (rund 2 210), Beleglisten rund 800 Wörter neu oder umgeschrieben. Gesamt rund 5 200 Wörter, davon rund 40 %
neue Messzahlen (Marsschleife, Mondtanz, Mondfinsternis, gebundene Rotation, Gezeiten).

Dateien ohne Fund: `thema-ringe`, `thema-zwergplaneten`, `szene-merkurjagd`, `szene-ferne-sonne`, `szene-uranus-gekippt`,
`szene-saturn-ringkante`, `szene-ringdurchflug`, `szene-phobos-tiefflug`, `szene-pluto-charon`, `szene-jupiter-vorbeiflug`,
`szene-saturn-streiflicht`.

---

## Teil C: Übrige Objekttexte, Gymnasium, Grundschule, README, Oberfläche

Grundlage: `neuer-stand.md` (F1–F8 = Punkte 1–8 unter „Was sich geändert hat“). Zeilenangaben je Datei; DE und EN
sind in den Gymnasial- und Grundschultexten zeilengleich oder wie angegeben versetzt. Nur Funde, keine Änderungen.

### Gruppe 1: Hochschule, übrige Objekttexte (35 Dateien ohne earth/moon/sun)

**Kein Fund.** Gesucht in DE, EN und Belegen nach TDB, UTC, ΔT, Zeitskala, Lichtlaufzeit, Evektion, Sterntag, Sternzeit,
Greenwich, Nullmeridian, verdreht, Sonnen-/Mondfinsternis, Baryzentrum, Erdmond, Erde-Mond, Kepler-Mond, Erdbahn, J2000,
Äquinoktium, Aberration. Alle Treffer sind keine Funde:

- Schwerpunkt/Baryzentrum nur bei Pluto–Charon (`objekt-pluto`, `objekt-charon`): unverändert.
- „TDB“ nur als Epochenangabe der SBDB-/Horizons-Elemente (`objekt-makemake` DE 254, EN 240, Beleg Nr. 49; die
  Quellcode-Kommentare in `zwergplaneten.ts`, `*-monde.ts`): Das ist die Epoche der Quelle und bleibt richtig; der Code
  wandelt die UTC-Uhr jetzt per `ttAusUtc` in TT (≈ TDB) um (`sim/orbit.ts` Z. 97, 229), die Aussage wird dadurch eher
  richtiger.
- Erdmond-Vergleichswerte (Radius 1737,151 km, Libration ±6,7°, Gezeitenwanderung, Alter der Krater) sind Aussagen über die
  echte Welt (`objekt-europa`, `objekt-miranda` DE 148, `objekt-ganymede`, `objekt-titan`, `objekt-triton`, `objekt-pluto`).
- „Sterntag“ nur Venus (EN `objekt-venus` Z. 21, echte Rotationsperiode); Venus-Sonnentag/synodische Periode „gegenüber der
  Erde“ (`objekt-venus` DE 293–296) ist aus Rotations- und Umlaufperiode des Datensatzes abgeleitet, nicht aus der
  Erdposition: unverändert.
- Maßstab-Absätze (Venus DE 318–323, Merkur DE 262–266: „relativ zur Erde näher“) betreffen die Abstandsstauchung um 1 AE:
  unverändert.
- „Zahlen wie [Finsternisse](thema:finsternis)“ (Ariel, Callisto, Charon, Dione, Enceladus, Iapetus, Io, Jupiter, Mimas,
  Miranda, Oberon, Pluto, Rhea, Saturn, Tethys, Titan, Titania, Umbriel, Uranus u. a.) verweist auf Okkluder-Zahlen
  (`MAX_OKKLUDER`, Schattenfenster der Monde) des Hochschultextes `thema-finsternis`. Diese Zahlen ändern sich durch den
  neuen Stand nicht (F5 betrifft nur die Lichtlaufzeit des Schattenwerfers, nicht die Okkluderwahl). Hinweis für die
  Nachführung von `thema-finsternis` (nicht mein Auftrag): Die Verweise brauchen den Abschnitt „Okkluder“ weiter
  unverändert, sonst laufen sie ins Leere. Einzelheiten der Lichtlaufzeit in den Schattenabsätzen der Monde (z. B. Io,
  Dione „Schatten“) sind dort nicht behauptet, es steht nirgends „keine Lichtlaufzeit“ (gesucht, 0 Treffer).
- Beleglisten: keine Zeile zu Erde/Mond-Modell, ΔT oder Finsternissen außer Venus Nr. 41 (Transits wie Finsternisse,
  Dreikörpergeometrie, bleibt richtig).

Geschätzte geänderte Wörter Gruppe 1: 0.

### Gruppe 2: Gymnasium und Grundschule

#### Gymnasium

**Fund G1 — `thema-modell`, Einleitung (Kepler für alle Körper)**
- DE Z. 3–6 / EN Z. 3–5.
- Alt: „Die Simulation rechnet die Bahnen nach den Keplerschen Gesetzen: Jeder Körper bewegt sich auf einer Ellipse um seinen
  Mutterkörper …“
- Warum falsch/unvollständig: Erde (VSOP87, F3) und Erdmond (Meeus 47 mit Evektion usw., F2) laufen nicht mehr als reine
  Kepler-Ellipse; gilt nur noch für die übrigen Planeten und Monde. Die gezeichnete Bahn bleibt die mittlere Ellipse.
- Vorschlag: Satz ergänzen: „Nur für die Erde und den Mond verwendet sie genauere Reihenentwicklungen (VSOP87 und
  Meeus, Kapitel 47), die auch die Störungen enthalten; die gezeichneten Bahnlinien bleiben mittlere Ellipsen.“
- Quelle: Meeus, *Astronomical Algorithms* (Kap. 47, Anhang III); im Textbestand bereits als Literatur/Quelle des
  Hochschultextes vorhanden (`objekt-earth`/`objekt-moon` Hochschule); für Gymnasium genügt ein Verweis auf die
  Quellenzeile der Seite.
- Umfang: Satz (≈ 40 Wörter).

**Fund G2 — `thema-modell`, Punkt „Keine Präzession, keine Nutation“**
- DE Z. 17–18 / EN Z. 15–16.
- Alt: „Die Rotationsachsen stehen fest im Raum. Die Erdachse wandert in Wirklichkeit in rund 26 000 Jahren einmal um den
  Ekliptikpol.“
- Warum falsch: Erdachse (Pol des Datums) folgt jetzt der Präzession in Rechnung und Darstellung (F4, `sim/erde.ts`
  `erdAchsenEkliptik`). Für alle anderen Körper stimmt der Satz weiter; Nutation und Polbewegung fehlen weiter.
- Vorschlag: „Die Rotationsachsen stehen fest im Raum, nur die Erdachse folgt der Präzession (einmal um den Ekliptikpol in
  rund 26 000 Jahren); die Nutation und die Polbewegung fehlen auch bei der Erde.“ Überschrift „Keine Präzession, keine
  Nutation“ → „Achsen“.
- Quelle: Meeus Kap. 21 (Gl. 21.3/21.4), Kap. 12.
- Umfang: Satz (≈ 35 Wörter, Überschrift mitgeändert).

**Fund G3 — `thema-modell`, Punkt „Erde als Schwerpunkt“**
- DE Z. 35–36 / EN Z. 32–33.
- Alt: „Die Tabelle liefert den Erde-Mond-Schwerpunkt; der Erdmittelpunkt liegt je nach Mondabstand rund 4 400 bis 4 900 km
  daneben.“
- Warum falsch: Die Erde steht jetzt im Erdmittelpunkt (VSOP87, F3, „Alt … gilt nicht mehr“); der Punkt entfällt.
- Vorschlag: Punkt streichen oder ersetzen durch „**Erde im Erdmittelpunkt:** Die Erdbahn rechnet für den Erdmittelpunkt
  (Abweichung gegen JPL Horizons höchstens rund 300 km); der Mond wird relativ dazu berechnet.“ Der Punkt „Ruhende
  Mutterkörper“ (DE Z. 29–34) bleibt richtig (die Erde pendelt nicht um den Schwerpunkt).
- Quelle: Meeus Anhang III, JPL Horizons (Etappe-2-Protokoll).
- Umfang: Satz.

**Fund G4 — `thema-modell`, es fehlt die Zeitskala und die Finsternisgenauigkeit**
- Neu; DE nach Z. 16 / EN nach Z. 14.
- Warum: F1 („Aussagen, Orrery rechne ΔT nicht“ gelten nicht mehr) und F6/F7: Eine Aussage zur Zeit und zur
  Finsternisgenauigkeit fehlt im Gymnasialtext ganz (anders als in README und Hochschule).
- Vorschlag: neuer Punkt „**Zeit und Finsternisse:** Die Uhr zeigt UTC; für die Bahnen rechnet sie in die gleichmäßige
  Zeitskala TT um (Differenz ΔT, 2026 rund 69 s; das Modell setzt 75,5 s). Finsternisse treffen den NASA-Kanon auf wenige
  Zehntelminuten.“
- Quelle: Espenak/Meeus (ΔT-Polynome), NASA-Finsternis-Kanon (bereits `quelle:nasa-eclipse`).
- Umfang: Satz (≈ 45 Wörter), neuer Aufzählungspunkt.

**Fund G5 — `thema-modell`, „Genauigkeitsfenster 1800 bis 2050“ (nur Prüfhinweis)**
- DE Z. 15–16 / EN Z. 13–14.
- Alt: „Nur in diesem Zeitraum sind die verwendeten Elemente belastbar.“
- Warum unvollständig: Für Erde und Mond gelten Reihen statt Elemente; die Warnhinweise bleiben laut F-„Was gleich bleibt“.
  Aussage bleibt für die Warnung richtig; „Elemente“ stimmt für Erde/Mond nicht wörtlich.
- Vorschlag: „… die verwendeten Elemente und Reihen …“.
- Quelle: keine.
- Umfang: Satz (2 Wörter), optional.

**Fund G6 — `thema-achsneigung`**
- DE Z. 19–21 / EN Z. 18–21.
- Alt: „Zusätzlich beschreibt die Erdachse in rund 26 000 Jahren einen Kegel, die Präzession. Die Simulation hält alle Achsen
  fest …; der Datenblock rechnet die Neigung aus Polrichtung und Bahn zur Epoche J2000.“
- Warum falsch: Erdachse folgt der Präzession (F4); der Datenblock zeigt weiter `physical.pole` J2000 (bleibt laut F4
  richtig).
- Vorschlag: „Die Simulation hält alle Achsen fest, nur die Erdachse folgt der Präzession; der Datenblock rechnet die
  Neigung der Erde weiter aus dem Pol zur Epoche J2000.“
- Quelle: Meeus Kap. 21.
- Umfang: Satz.

**Fund G7 — `thema-bahnelemente`, Planeten und Rechenweg**
- DE Z. 20–22 und 24–27 / EN Z. 19–21 und 23–26.
- Alt: „Für die Planeten verwendet die Simulation Elemente des JPL …“ / „Für einen Zeitpunkt rechnet die Simulation zuerst die
  mittlere Anomalie … löst die Keplergleichung …“
- Warum unvollständig: Gilt für sieben Planeten und die übrigen Monde, nicht für Erde (VSOP87, F3) und Mond (Meeus 47, F2).
  Auch „die Erde hat deshalb eine Inklination von praktisch 0°“ (DE Z. 18) bleibt als Bezugsebenen-Aussage richtig.
- Vorschlag: Satz am Ende des Absatzes: „Nur für die Erde und den Mond nimmt sie genauere Reihenentwicklungen (siehe
  [Grenzen des Modells](thema:modell)); die gezeichneten Bahnlinien sind auch dort die mittleren Ellipsen.“
- Quelle: Meeus.
- Umfang: Satz.

**Fund G8 — `thema-finsternis`, Sonnenfinsternisse und Ereignisse fehlen**
- DE Z. 3–6 und 23–26 / EN Z. 3–6 und 22–25.
- Alt: Erklärt beide Finsternisarten; Schlusszeile nennt nur die Szene „Mondfinsternis“ und die NASA-Quelle.
- Warum unvollständig: Orrery rechnet jetzt auch Sonnenfinsternisse (Schattenachse, Zentrallinie, F7) und bietet die Karte
  „Ereignisse“ (Taste K, Finsternisse 2026–2035, F8, `#event=`). Nichts davon wird erwähnt; es gibt keinen Text, der
  „Orrery rechnet keine Sonnenfinsternis“ behauptet (gesucht).
- Vorschlag: Neuer Absatz: „Orrery berechnet beide Arten: Die Karte *Ereignisse* (Taste K) führt zu allen Sonnen- sowie
  totalen und partiellen Mondfinsternissen 2026–2035; bei Sonnenfinsternissen zeigt die Erde die Zentrallinie und das
  Gebiet des Halbschattens. Das Ergebnis stimmt mit dem NASA-Kanon auf rund eine Viertelminute überein.“ Dazu `thema:`-/
  Seitenverweis auf `orrery3d.de/ereignisse/`.
- Quelle: NASA Eclipse Web Site / Espenak-Kanon (`quelle:nasa-eclipse` vorhanden); F6/F7-Zahlen aus den Protokollen.
- Umfang: Absatz (≈ 70 Wörter).

**Fund G9 — `objekt-earth`, Kernschatten, aber keine Sonnenfinsternis**
- DE Z. 13–17 / EN Z. 12–17.
- Alt: „Zieht er durch den Kernschatten der Erde, kommt es zu einer Mondfinsternis, im Kino als Szene zu sehen.“
- Warum unvollständig (nicht falsch): Sonnenfinsternis und Karte „Ereignisse“ sind neu (F7/F8).
- Vorschlag: Ergänzen: „Fällt sein Schatten auf die Erde, gibt es eine Sonnenfinsternis; beide Arten sind unter *Ereignisse*
  zu finden.“
- Quelle: keine neue.
- Umfang: Satz (≈ 25 Wörter), optional.

**Fund G10 — `objekt-moon`, Bahn und Finsternisse (nur optional)**
- DE Z. 13–15 / EN entsprechend. Alt: „deshalb bringt nicht jeder Vollmond eine Finsternis.“ (richtig). Optional wie G9 einen
  Halbsatz zur Sonnenfinsternis bei Neumond. Mondposition nach Meeus braucht hier keine Angabe, die Aussagen über
  Achsneigung 6,7°/1,5° bleiben (F „Was gleich bleibt“).
- Umfang: Satz (≈ 15 Wörter), optional.

**Fund G11 — `szene-mondtanz`, Bahn leicht elliptisch, Perigäum/Apogäum**
- DE Z. 4–7 / EN Z. 4–7.
- Alt: „Seine Bahn ist leicht elliptisch (e ≈ 0,055): Der Abstand schwankt zwischen rund 363 000 km … und 405 000 km …, und nach
  dem zweiten Keplerschen Gesetz ist der Mond erdnah schneller als erdfern.“
- Warum unvollständig: Die Zahlen sind die der mittleren Ellipse (a(1 ± e)); der gezeichnete Mond folgt jetzt Meeus 47
  (F2) mit Evektion, deshalb schwanken Perigäum und Apogäum von Umlauf zu Umlauf (echt etwa 356 400 bis 406 700 km, der
  Mond weicht bis rund 6 800 km von der gezeichneten Ellipse ab). Die Aussage über das 2. Keplersche Gesetz bleibt.
- Vorschlag: „… (Mittelwerte; in Wirklichkeit und im Modell schwanken die Extremwerte von Umlauf zu Umlauf, weil die
  Sonne die Bahn verformt – Evektion).“
- Quelle: Meeus Kap. 47 (Perigäum/Apogäum-Extremwerte Kap. 50 nur, wenn die Zahlen genannt werden; sonst keine neue Quelle).
- Umfang: Satz.

**Fund G12 — `szene-mondtanz`, „Genau genommen …“ (Prüfhinweis, kein Fehler)**
- DE Z. 14–17 / EN Z. 14–17.
- Aussage „die Simulation führt den Mond um die Erde selbst und lässt diese nicht mitschwingen“ bleibt richtig (Erde im
  Erdmittelpunkt, F3). Der Verweis auf `thema:modell` bleibt gültig, solange G3 den Punkt „Ruhende Mutterkörper“ stehen
  lässt. „Rund 4 700 km vom Erdmittelpunkt“ ist real, kein Fund.
- Umfang: keine Änderung.

**Fund G13 — `szene-mondfinsternis`, Suchlauf (Prüfhinweis)**
- DE Z. 16–18 / EN Z. 15–18: „Die Szene sucht die nächste Finsternis ab der aktuellen Zeit“ bleibt richtig (`sim/finsternis.ts`,
  Mittel +0,01 min). Es fehlt der Hinweis, dass die Zeit in UTC steht und dass es dieselbe Rechnung gibt, die auch die Karte
  „Ereignisse“ nutzt. Optional: ein Halbsatz „Mehr Finsternisse: Karte *Ereignisse*.“ (≈ 8 Wörter).
- Umfang: Satz, optional.

`szene-erdaufgang`, `szene-marsschleife` (neue Szene, bereits modellgerecht), `objekt-sun`, `thema-gebundene-rotation`
(Gezeitenverlangsamung 2 ms je Jahrhundert: echte Welt) und alle übrigen Gymnasialtexte: kein Fund. Hinweis
`szene-erdaufgang` DE Z. 13: „knapp 30 Minuten je Sekunde“ und „in 24 Stunden einmal“ sind unabhängig vom Sterntag-Modell
richtig (Erde dreht jetzt nach Sternzeit, 23,934 h, aber die Aussage nennt gerundete 24 h); kein Fund.

#### Grundschule

**Fund S1 — `thema-modell`**
- DE Z. 3–9 / EN Z. 3–9.
- Alt: „Die Bahnen folgen einfachen Regeln, den Bahnelementen, die zwischen den Jahren 1800 und 2050 gut stimmen.“
- Warum unvollständig: Erde und Mond laufen jetzt nach genaueren Rechnungen (F2/F3), und die Uhr zeigt UTC (F1).
- Vorschlag: Satz ergänzen: „Nur bei Erde und Mond rechnet die Simulation genauer; so stimmen auch die Sonnen- und
  Mondfinsternisse auf wenige Minuten.“ Kind-gerecht, nur Aussage ohne Fachbegriffe.
- Quelle: keine (Verweis auf die Quellenzeile bleibt).
- Umfang: Satz (≈ 25 Wörter).

**Fund S2 — `thema-bahnelemente`**
- DE Z. 7–8 / EN Z. 6–8.
- Alt: „Aus diesen Zahlen rechnet die Simulation für jeden Zeitpunkt aus, wo Erde, Mars und alle anderen sind.“
- Warum falsch: Die Erde (und der Mond) werden nicht mehr aus Bahnelementen gerechnet (F3, F2).
- Vorschlag: „… wo Mars, Jupiter und die anderen Planeten sind. Nur die Erde und der Mond haben eine genauere Rechnung.“
  (Beispiel „Erde“ durch „Venus“ ersetzen, damit der Satz stimmt.)
- Quelle: keine.
- Umfang: Satz.

**Fund S3 — `thema-finsternis`**
- DE Z. 3–8 / EN Z. 3–8.
- Alt: erklärt beide Finsternisarten, endet beim schiefen Mondlauf; Sonnenfinsternis ohne Verweis.
- Warum unvollständig: Orrery zeigt jetzt Sonnenfinsternisse und eine Liste „Ereignisse“ (F7/F8).
- Vorschlag: „In der Simulation findest du alle Finsternisse der nächsten Jahre in der Liste *Ereignisse* (Taste K).“
- Quelle: keine.
- Umfang: Satz (≈ 15 Wörter).

`objekt-earth`, `objekt-moon`, `szene-mondfinsternis` (nur Hinweis, wie G9: optional ein Satz zur Sonnenfinsternis,
≈ 15 Wörter), `szene-erdaufgang`, `szene-mondtanz` („Erde dreht sich etwa 27-mal“: bleibt richtig), `thema-achsneigung`
(nennt keine Präzession; kein Fund): kein Fund.

#### Geschätzte geänderte Wörter Gruppe 2 (DE; EN etwa gleich)

Gymnasium: G1 40, G2 35, G3 35, G4 45, G5 2, G6 30, G7 35, G8 70, G9 25, G10 15, G11 30, G13 8 = rund 370 Wörter je Sprache.
Grundschule: S1 25, S2 20, S3 15, optional Mondfinsternis 15 = rund 75 Wörter je Sprache. Insgesamt ≈ 450 Wörter DE,
≈ 450 EN (ohne Pflichtminimum nur ≈ 300 je Sprache bei Auslassung der optionalen Funde G5, G9, G10, G13).

### Gruppe 3: README.md (EN) und README.de.md (DE)

Hinweis: Die Tabelle „Data sources“ / „Datenquellen“ (Z. 21–32) enthält bereits Zeilen zu Mond, Zeitskalen und Mondfinsternissen
(letzte Änderung „README: Zeitskala und Mondmodell in den Vereinfachungen“, 125d27a). Sie ist aber nicht auf dem Stand des
Faktenblatts. Es gibt keine eigene Vereinfachungstabelle; die Datenquellen-Tabelle spielt diese Rolle.

**Fund R1 — Planetenbahnen, Erde fehlt**
- DE Z. 23 / EN Z. 23.
- Alt: „JPL Approximate Positions, linear fortgeschrieben | Geprüft 1800 bis 2050; nominelle Längenfehler 15″ bis 600″“
- Warum: Erde jetzt nach VSOP87D (Meeus Anhang III), 295 km gegen Horizons (F3); die Zeile nennt sie unter den
  JPL-Planeten.
- Vorschlag: „… (alle Planeten außer der Erde); **Erde**: gekürzte VSOP87D nach Meeus, Anhang III, höchstens 295 km (rund 0,4″)
  gegen JPL Horizons 1900–2044“, am besten als eigene Tabellenzeile „Erde“.
- Quelle: Meeus; Protokoll Etappe 2 (Messung).
- Umfang: Satz / neue Zeile (≈ 35 Wörter).

**Fund R2 — Rotation und Pole, Erdpol**
- DE Z. 26 / EN Z. 26.
- Alt: „… Erdrotation aus der Sternzeit (Meeus) | Pole fest bei J2000: keine Präzession, keine periodischen Glieder“
- Warum falsch: Der Pol der Erde folgt der Präzession (Pol des Datums, F4); fest bleiben alle anderen Pole. Nutation und
  Polbewegung fehlen weiter.
- Vorschlag: „Pole fest bei J2000 (außer der Erde: Präzession nach Meeus, ohne Nutation und Polbewegung); keine periodischen
  Glieder“. Zusätzlich Genauigkeit: Subsolarpunkt gegen Horizons höchstens 0,0025°.
- Quelle: Meeus Kap. 12, 21; Protokoll Etappe 1.
- Umfang: Satz (≈ 30 Wörter).

**Fund R3 — Zeitskalen, kleine Präzisierung**
- DE Z. 27 / EN Z. 27.
- Alt: „ΔT für 2026 rund 6 s über dem Messwert“
- Prüfung: stimmt (75,5 s gegen rund 69 s, F1). Kein Fehler. Optional ergänzen: „TDB ≈ TT (unter 2 ms); Erdrotation in UT1 ≈ UTC
  (unter 0,9 s)“ (≈ 15 Wörter). Umfang: Satz, optional.

**Fund R4 — Mondfinsternisse und Sonnenfinsternisse**
- DE Z. 28 / EN Z. 28.
- Alt: „Alle 48 geprüften Finsternisse (2000–2030, 1960, 1972) auf 5 Minuten genau im Katalog“
- Warum veraltet: F6: 48 Finsternisse 1960–2030, Mittel +0,01 min, größter Betrag 0,23 min, Art in allen 48 richtig.
  F7: Sonnenfinsternisse fehlen in der Tabelle ganz (acht Kanonfälle 1999–2030: Zeit ≤ 0,23 min, Ort 0,7–5,2 km; gezeichneter
  Schatten weicht bis rund 20 km ab).
- Vorschlag: Zeile „Mond- und Sonnenfinsternisse | gerechnet (Lichtlaufzeit zwischen Schattenwerfer und Empfänger), nicht aus
  Tabellen; geprüft gegen den NASA-Kanon (Espenak) | Mondfinsternisse: 48 Fälle 1960–2030 im Mittel +0,01 min, größter Betrag
  0,23 min; Sonnenfinsternisse: 8 Fälle, Zeit ≤ 0,23 min, Ort 0,7–5,2 km“.
- Quelle: NASA-Kanon (Espenak); Protokolle Etappe 2/3.
- Umfang: Satz / Zeile (≈ 50 Wörter).

**Fund R5 — Funktionsliste: Sonnenfinsternisse und Ereignisse fehlen**
- DE Z. 75–76 / EN Z. 73–74.
- Alt: „Schatten und Finsternisse: Mondschatten auf Planeten, Ringschatten, Blutmond; die Kinoszene *Mondfinsternis* springt zur
  nächsten echten.“
- Warum unvollständig: Laut Entwurf sollen Sonnenfinsternisse und die Ereignisliste genannt werden (F7/F8). Es fehlen:
  Sonnenfinsternisse mit Zentrallinie und Schattengebiet auf der Erde; die Karte *Ereignisse* (Taste K) mit allen Sonnen-
  und den totalen und partiellen Mondfinsternissen 2026–2035, Ablauf im Zeitraffer; Deep Link `#event=…`; Webseite
  `orrery3d.de/ereignisse/`.
- Vorschlag: eigener Aufzählungspunkt: „Eclipses: solar and lunar eclipses 2026–2035 in the *Events* card (key K) with a
  timed playback, the central line and penumbra region on the Earth, and links such as `…/#event=…`.“ (DE entsprechend:
  „Ereignisse: …“). Der Punkt „Schatten“ behält Mond-/Ringschatten.
- Quelle: keine; Zeitraum und Menge aus F8.
- Umfang: Absatz (neuer Aufzählungspunkt, ≈ 45 Wörter je Sprache).

**Fund R6 — Eröffnungsabsatz (nur Prüfhinweis)**
- DE Z. 13–14 / EN Z. 13–14: „Es rechnet mit veröffentlichten Bahnelementen, und seine Positionen sind gegen JPL Horizons
  getestet.“ Für Erde und Mond sind es Reihenentwicklungen (VSOP87, Meeus 47), die ebenfalls gegen Horizons getestet sind.
  Vorschlag: „… mit veröffentlichten Bahnelementen und Reihenentwicklungen …“ (≈ 3 Wörter). Umfang: Satz, optional.

**Fund R7 — Zeile „Prüfung gegen JPL Horizons“ (nur Prüfhinweis)**
- DE Z. 32 / EN Z. 32: nennt „8 Planeten und 5 Zwergplaneten, 5 Zeitpunkte 1850–2040 (65 Punkte)“ mit Planetentoleranz
  12 000 bis 9 000 000 km. Der Test hat sich nach F3 vermutlich für die Erde verengt (295 km); Wert im Testcode prüfen,
  bevor die Zeile geändert wird (`src/sim/*horizons*.test.ts`). Nicht verifiziert, deshalb nur Hinweis.
- Umfang: Satz, falls zutreffend.

Z. 54–56 (DE Z. 55–57, „Grenzen des Modells … etwa die Zeitskala der Bahnrechnung“) bleibt richtig: Das Thema beschreibt weiter
die Zeitskala. Übrige Zeilen: kein Fund.

#### Geschätzte geänderte Wörter Gruppe 3
Je Sprache: R1 35, R2 30, R4 50, R5 45, optional R3 15, R6 3 = rund 160 Wörter je Sprache (≈ 320 gesamt).

### Gruppe 4: Oberflächentexte

**Fund O1 — `model.limits.text`**
- DE `src/ui/i18n/de.ts` Z. 178–179 / EN `en.ts` Z. 176–177 (kein Beleg).
- Alt DE: „Keplerbahnen ohne gegenseitige Störungen. Volle Genauigkeit 1800 bis 2050.“ EN: „Keplerian orbits without mutual
  perturbations. Full accuracy from 1800 to 2050.“
- Warum falsch: Erde und Mond sind keine Keplerbahnen mehr (F2/F3). Im Code ist der Schlüssel nirgends außerhalb der
  Sprachdateien verwendet (nur `model.outOfRange` und `info.ausserhalbFenster` werden gelesen); vermutlich toter Schlüssel,
  `i18n.test.ts` verlangt nur Gleichlauf DE/EN.
- Vorschlag: „Keplerbahnen ohne gegenseitige Störungen, nur Erde und Mond genauer (VSOP87, Meeus). Volle Genauigkeit 1800 bis
  2050.“ / „Keplerian orbits without mutual perturbations, except Earth and Moon (VSOP87, Meeus). Full accuracy from 1800 to
  2050.“ Alternativ den ungenutzten Schlüssel samt EN-Zwilling entfernen.
- Quelle: keine.
- Umfang: Satz (≈ 10 Wörter je Sprache).

Geprüft und ohne Fund: `time.zone` = „(UTC)“ stimmt (F1); `model.outOfRange` („Positionen ungenau“) und
`info.ausserhalbFenster` bleiben wie das Faktenblatt es verlangt; `ereignis.art.*` benennt Sonnen-/Mondfinsternisarten ohne
Genauigkeitsaussage; `infokarte.ueber.text` („physikalisch gerechnet“) und `app.beschreibung` / `index.html` (Meta,
`sr-only`: „physikalisch gerechnete Bahnen, Finsternisse und Ringschatten“) sind allgemein und stimmen weiter. Keine
Treffer für „±4 h“, „TDB“, „Schwerpunkt“, „Sternzeit“, „Lichtlaufzeit“ in `src/ui/i18n/`. (Im Quelltext hinterlegte
Kommentare/Testdateien zu „4 h“ wurden nicht bewertet; die Treffer lagen in Daten- und Testdateien ohne sichtbare Texte.)

Geschätzte geänderte Wörter Gruppe 4: ≈ 10 je Sprache (20 gesamt).

### Gesamtschätzung
Gruppe 1: 0; Gruppe 2: ≈ 450 je Sprache; Gruppe 3: ≈ 160 je Sprache; Gruppe 4: ≈ 10 je Sprache; zusammen etwa 620 Wörter DE
und ebenso viele EN. Pflichtfunde (ohne optionale): G1–G4, G6–G8, G11, S1–S3, R1, R2, R4, R5, O1.
