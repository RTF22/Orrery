# Abnahme Vereinfachung und Härtung

## 1. Umfang und Commits

Plan `docs/superpowers/plans/2026-12-30-vereinfachung-haertung.md`. Der Code wird kürzer und robuster; funktional ändert sich
nur, dass eine nicht gespeicherte Änderung an den Ansichten gemeldet wird. Basis `35d80e2` (= `master`), Branch
`vereinfachung`; noch nicht hochgeladen. Der Plan selbst liegt in `1b61d74` und `cc38016`.

- Task 1 (ohne Commit): Referenzwerte und Referenzbilder vom Stand vor dem Umbau aufgenommen.
- Task 2 (`00be88a`): Pakete angehoben, 19 Sicherheitsmeldungen der Entwicklungswerkzeuge behoben.
- Task 3 (`db76018`): Lesefehler und verlorene Antworten beim Upload führen nicht mehr zum Löschen.
- Task 4 (`0e89f38`): Datumsrechnung der Links vereinfacht, lange Fragmente ohne Wartezeit.
- Task 5 (`82062eb`, `c41f0d0`): Typprüfung auch für Skripte, CI nur mit Leserechten, Node-Typen nur für Skripte und Vite-Konfiguration.
- Task 6 (`ba133da`): Klänge entfernen ohne unbehandelten Fehler, Nachbearbeitung vollständig freigegeben.
- Task 7 (`f5038b5`): Ungenutzte Funktionen, Stile und Texte entfernt.
- Task 8 (`c3b620e`): Der Basis-Transcoder kommt aus three.js, die eigene Kopie entfällt.
- Task 9 (`6a708e0`): Suchverfahren und Vektoren im Rechenkern einmal statt mehrfach.
- Task 10 (`e5e9540`): Kamera und Ereignisablauf nutzen dieselben Vektoren.
- Task 11 (`aea34c3`): Gemeinsame Helfer in der Darstellung statt Kopien.
- Task 12 (`4b13689`): Shader-Einbau an einer Stelle, Uniforms typisiert.
- Task 13 (`436262e`): Gemeinsame Helfer in Oberfläche und Seitenbau.
- Task 14 (`d9f7096`, `7296b65`): Ansicht anwenden ohne Pfadrechnung, dazu ein Test für die nicht mitgebrachten Zweige.
- Task 15 (`dab01a2`): Tastenkürzel als Tabelle.
- Task 16 (`3eec317`): Demo und Steuerung ohne doppelte Listen für Hörer und Eingaben.
- Task 17 (`f57c5a9`): Der Kino-Bereich zeichnet sich nur bei sichtbaren Änderungen neu.
- Task 18 (`cf8d01d`): Meldung, wenn der Browser Ansichten nicht speichern kann.
- Nachlese aus den Prüfungen (`b1531b3`): Kommentare, Belege und kleine Kürzungen.
- Nachlese der Schlussprüfung (`517f25a`): Vektoren direkt aus dem Rechenkern importiert, Kürzeltabelle eindeutig benannt.
- Nach der Abnahme: Der Browser speichert die `.wasm`-Datei des Transcoders lange zwischen (`public/.htaccess`).

## 2. Prüfläufe (30.12.2026, Stand `517f25a`)

| Prüfung | Ergebnis |
|---|---|
| Lint samt Typprüfung der Skripte, `tsc -b` | ohne Befund |
| Tests `src` | 6 819 bestanden (vorher 6 773) |
| Tests `scripts` | 1 967 bestanden (vorher 1 958), mit der Cache-Regel 1 968 |
| Build | erfolgreich; Hauptchunk 1 716,85 kB (vorher 1 728,15 kB) |

## 3. Messungen

| Größe | vorher | nachher |
|---|---|---|
| Dateien in `dist/` | 835 | 833 (Transcoder-Doppel entfallen, 584 886 Byte weniger) |
| Meldungen von `npm audit` | 19 | 0 |
| Typfehler in `scripts/` | 30 | 0, ab jetzt Teil von `npm run lint` |
| Zeilen `src` ohne Tests | 37 249 | 36 963 |
| Zeilen `scripts` ohne Tests | 12 201 | 12 173 |
| Zeilen Tests (`src` und `scripts`) | 33 589 | 34 119 |

Je Ordner ohne Tests, vorher → nachher: sim 3 199 → 3 126, data 11 517 → 11 515 (überwiegend Datensätze und Kataloge), store
1 509 → 1 437, render 8 455 → 8 389, ui 10 643 → 10 593, app 1 360 → 1 355, `index.css` 566 → 548.

**Vergleich mit dem Stand vor dem ersten Umbau.** 30 110 Referenzwerte (Rechenkern, Kamera, Shadertexte, Texturbytes, Szenen,
Ansichten, Links): alle gleich bis auf einen Azimut mit 5,6·10⁻¹⁷ rad. Sechs Referenzbilder: höchstens 0,0095 % abweichende
Pixel, höchstens 3 von 255 je Kanal (Rauschen zweier Aufnahmen desselben Stands: 0,0064 %, 3 von 255); eine Wiederholung am
Endstand lag bei höchstens 0,0054 % und 3 von 255. Gebaute Text-, Ereignis- und Wissensseiten zeichengleich (99 Seiten); in
`dist/` ändern sich nur Bündel, CSS, die Verweise in `index.html` und eine Überschrift in `lizenzen-dritter.txt`.

Bilder und Durchgang entstanden auf `b1531b3`; das App-Bündel von `517f25a` ist damit bytegleich.

Rechenzeit eines Aufrufs: bester Ort 5,9–6,2 → 5,1–5,2 ms, nächste Mondfinsternis 23,7–27,5 → 22,8–22,9 ms.

**Durchgang in Firefox** (unsichtbar, stumm, 1600×900, 48 s): keine Konsolenfehler, keine fehlgeschlagenen Abrufe.

| Schritt | Gemessen |
|---|---|
| Laden ohne Link | Texturen der Erde samt Zusatzkarten geladen, die Demo läuft an |
| Suche „Mars“ | Ziel und Infospalte zeigen Mars |
| Zeitleiste | Anhalten hält das Datum, schneller und langsamer um den Faktor 1,5, „Jetzt“ trifft die Uhrzeit |
| Kino | Start, nächste Szene, Tempo, Ende; Kamera, Tempo und Pause wie vor dem Start |
| Himmel | `G` hin und zurück, Lupe 1 → 1,17 mit Hinweis zur Überhöhung |
| Sonnenfinsternis | über die Karte „Ereignisse“ und über `#event=`; Boden, `B` hin und zurück, Esc verlässt |
| Demo bei Ruhe | startet, eine Taste weckt sie, Zustand davor vollständig zurück |
| Teilen | erzeugter Link und älterer lesbarer Link ergeben Datum und Ziel wie erwartet |
| Ansichten | Laden stellt die Werte her (Datum gehört nicht dazu), nach dem Neuladen noch da |

## 4. Datenschutz und Homepage-Projekt

Gleicher Browser-Speicher, keine neuen Anfragen, keine neuen Browserfunktionen, Einbettung unverändert. Die `.htaccess` ändert nur
die Cache-Dauer einer Datei von orrery3d.de; Umleitung und Sicherheits-Header bleiben. Keine Auswirkung.

## 5. Handprüfung

Ergebnis (Jens, 30.12.2026): durchgeführt, alles in Ordnung. Einziger Befund war der verzögerte Start des Entwicklungsservers: Er
überwachte rund 36 000 Dateien in `.cache/`, die mit dieser Arbeit nichts zu tun haben. `vite.config.ts` nimmt den Ordner jetzt aus;
bis die App geladen ist, vergehen 2,9 s statt 25,7 s. Der Webspace war nie betroffen.

| Gerät | Handlung | Zu sehen sein soll |
|---|---|---|
| Desktop | Ohne Link öffnen und der Demo zusehen | Fahrten fließend, ohne Sprünge; Vorhang und Blenden wie gewohnt |
| Desktop | Während der Demo die Maus bewegen, dann klicken | Erst nur der Hinweis, dann blendet es zum Zustand davor zurück |
| Desktop | `#event=sofi-2027-08-02` bis zum Ende ansehen | Bodenfahrt ohne Ruckeln, Diamantring, Korona; Schwenken mit Maus und Pfeilen |
| Desktop | Kino starten, einige Szenen laufen lassen, Kino-Bereich öffnen | Markierung der Szene und Tempo stimmen, das Bild läuft ruhig |
| Desktop | Website-Daten für die Adresse sperren, neu laden, eine Ansicht speichern | „Änderung nicht gespeichert: …“ im Menü, die Ansicht steht in der Liste |
| A55 | Ziehen, mit zwei Fingern zoomen, Körper antippen | Kamera folgt den Fingern, Antippen fährt zum Körper |
| A55 | Die Demo abwarten und durch Antippen wecken | Fahrt flüssig; danach der Zustand davor |
| A55 | Sonnenfinsternis ansehen, Ansicht wechseln, ziehen | Alles erreichbar und flüssig |
| A55 | Website-Daten sperren, eine Ansicht speichern | Die Meldung ist vollständig lesbar |
| Controller | Sticks, Fadenkreuz, A auf einen Körper, B | Flug und Auswahl wie gewohnt, B schließt eine Karte |
| Controller | In der Bodenansicht linker Stick und Steuerkreuz | Schwenken, Zurückspulen und wieder Regie |

## 6. Entscheidungen

1. **Die Mehrzahltexte der Zeitrate bleiben** (Sekunden, Stunden, Tage, Jahre): Sie sind in Gebrauch, die Analyse lag hier
   falsch.
2. **Node-Typen gelten nur für Skripte und `vite.config.ts`, nicht für `src/`**, sonst fielen Node-Aufrufe im Browsercode nicht
   mehr auf. Deshalb bleiben sechs gekennzeichnete Ausnahmen in Tests.
3. **In `targetFor` bleibt der Anker vor dem Kinozweig:** Das Verschieben hätte den Fall eines unbekannten Körpers verändert.
4. **Zusätzlicher Test:** Was eine Ansicht nicht mitbringt, kommt aus dem aktuellen Zustand zurück.
5. **Ringe und Gürtel leiten den Typ ihrer Uniforms aus dem Objekt ab,** statt die Schlüssel doppelt zu führen.
6. **Pfeiltasten in der Bodenansicht schlagen nur noch eigene Einträge nach:** über die Tastatur nicht erreichbar, reine
   Absicherung.
7. **Der Schalter für die einmalige Paketanhebung wurde genau einmal benutzt;** die npm-Einstellungen bleiben unverändert.
8. **Vektorfunktionen kommen überall direkt aus dem Rechenkern,** statt wie geplant über die Kamera weitergereicht zu werden: ein
   Weg statt zwei.

## 7. Unschärfen

- `npm audit signatures` bricht an `whatwg-url` 17.1.1 ab: Das Paket ist unverändert und seine Prüfsumme stimmt, nur die
  Bescheinigung fehlt bei npm.
- Der alte Ordner `basis/` bleibt auf dem Webspace liegen (unschädlich, von Hand löschbar).
- Three.js gibt ein Material des Leuchtdurchgangs beim Aufräumen selbst nicht frei; belassen.
- `vite.config.ts` wird nur noch durch `npm run lint` (und damit in der CI) geprüft, nicht mehr durch `tsc -b`.
- Zeilenangaben zu `render/bodies.ts` in zwei Beleglisten waren schon vorher ungenau.
- Fehlermeldungen des Milchstraßen-Skripts beginnen jetzt mit „milchstrasse: “. Das Skript wurde nicht ausgeführt (großer
  Download).
- „Änderung nicht gespeichert“: Wird das Menü während einer Löschfrist geschlossen und das Schreiben scheitert, ist die Meldung
  nicht mehr zu sehen. Laden, Exportieren und Löschen leeren die Statuszeile wie bisher.
- Der Durchgang lief unsichtbar in Firefox: Bewegung, Berührung und Controller sind damit nicht beurteilt.
- Der Trockenlauf des Uploads prüft nur Verbinden und Auflisten; Hochladen, Umbenennen und Aufräumen mit der neuen Fassung der
  FTP-Bibliothek laufen erst beim nächsten Hochladen.

## Entscheidungen (30.12.2026, Jens)

- Zusammenführen mit `master` und Push: ja. Handprüfung (§5) am selben Tag bestanden.
- Trockenlauf des Uploads: gelaufen, ohne Befund (833 Dateien, Zielordner mit Orrerys Markierung erkannt, keine Reste).
- `.wasm` lange zwischenspeichern: ja, ist eingebaut.

## 8. Fragen

1. bis 3. beantwortet, siehe Entscheidungen.
4. Zurückgestellt bleiben die Inhaltsrichtlinie (Content Security Policy) und die Größengrenze beim Import.
