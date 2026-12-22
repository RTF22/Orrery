# Abnahme Gestaltung, Etappe 1: Schnelle Gewinne

## 1. Umfang und Commits

Entwurf `docs/superpowers/specs/2026-12-22-gestaltung-design.md` (§4, §8), Plan
`docs/superpowers/plans/2026-12-22-gestaltung-etappe1.md` (`dc52d82`). Die Etappe glättet Kanten und den Ringschatten,
zeichnet Bahnen als Verlauf, setzt Namen unter die Planetenscheibe, gestaltet Regler, Kästchen und Bildlaufleisten neu
und beginnt ohne gespeicherte Sitzung mit dem heutigen Datum. Commits auf dem Branch `gestaltung` (baut auf
`finsternisse` auf):

| Commit | Inhalt |
|---|---|
| `07e97ee` | Kantenglättung mit vier Abtastungen auf den Stufen „mittel“ und „hoch“; Sternpunkte bei Glättung um 0,06 Gerätepixel größer |
| `4025d21`, `de71fb8` | Ringschattenkante als glatte Rampe (`ringSchattenRampe`, TS/GLSL-Zwilling) |
| `5881911`, `14d9b33` | Bahnen als Verlauf (`render/bahnverlauf.ts`); fremde Bahnen treten zurück, sobald ein Körper groß im Bild steht |
| `c6b49cd`, `c6731c3` | Name unter der Scheibe; Ausweichen nach der Lage des Textes, Scheibenmitte bleibt frei |
| `376d360` | Eigener Regler (`ui/Regler.tsx`), Kästchen, Bildlaufleisten, sichtbarer Tastaturfokus |
| `6fec737`, `cb61c1b` | Start mit der aktuellen Zeit; vier Kinoszenen richten ihre Kamera nach dem Sonnenstand |
| `81bb38c`, `806f73f`, `fc0ae14` | Gürtelhelligkeit bei Glättung ausgeglichen; Leuchten auf Stufe „hoch“ geglättet |
| `72f8bfe` | Stark zurückgenommene Bahnen fangen keine Klicks |
| `78aa119` | Entwicklungsdoku, Kommentare, Farbe der Bildlaufleisten |
| `e88d877`, `e16a061` | Fünf Hochschultexte (DE/EN) und Beleglisten an Startzeit und Sonnenbezug angepasst |

`sim/` ist unverändert.

## 2. Prüfläufe (22.12.2026, Stand `e16a061`)

| Prüfung | Ergebnis |
|---|---|
| Lint | ohne Befund |
| Typen (`tsc -b --noEmit`) | ohne Befund |
| Tests | 6315 bestanden (vor der Etappe 6212) |
| Build | erfolgreich; Hauptchunk 1 635,61 kB (gzip 455,73 kB), vor der Etappe 1 631,29 kB (+4,32 kB) |

## 3. Messungen

Messungen, soweit nicht anders genannt, am Stand `cb61c1b`. Alle am 22.12.2026 in Chrome 159, RTX 4060, Stufe „hoch“, gesteuert per Skript. Firefox wurde nicht gemessen.

### 3.1 Bildrate

2560×1440, Gerätefaktor 1, eigener Zähler je Bild über 10 s, Zeit läuft.

| Ansicht | Mittel (Bilder/s) | Median | 99-%-Wert | längstes Bild |
|---|---|---|---|---|
| Start | 199 | 4,2 ms | 8,5 ms | 12,6 ms |
| Erde nah | 202 | 4,2 ms | 8,4 ms | 12,6 ms |
| Saturn nah | 203 | 4,2 ms | 8,4 ms | 12,6 ms |

Der Prüfbrowser taktete mit rund 240 Hz. Kein Bild dauerte länger als die 16,9 ms eines Bildes bei 59 Hz; die
Bildwiederholrate des Prüfgeräts wird damit gehalten. Nicht gemessen: Vollbild am Gerät, A55.

### 3.2 Glättung und kleine Punkte

1920×1080, Uhr angehalten am 22.12.2026. Verglichen wird die Helligkeit (linear, Summe über das Differenzbild Objekte
an/aus) im selben Stand mit Glättung und mit unterbundener Mehrfachabtastung.

| Objekte | Gerätefaktor 1 | Gerätefaktor 2 |
|---|---|---|
| Gürtel, Startansicht, vor dem Ausgleich | 30,5 % dunkler | 4,8 % dunkler |
| Gürtel, Startansicht, mit Ausgleich (`81bb38c`) | 3,1 % dunkler | 1,8 % heller |
| Gürtel, Szene „Ceres im Asteroidengürtel“, mit Ausgleich | 1,6 % dunkler | 1,8 % heller |
| Lichtpunkte der Himmelsansicht (Blick auf Jupiter und Mars) | 2,7 bis 3,1 % dunkler | 2,0 bis 2,8 % dunkler |

Sonnenrand (`806f73f`, Stufe „hoch“): Mit geglättetem Leuchten sinkt der Anteil harter Sprünge am Rand von 52 auf 25 %
(ohne jede Glättung 98 %). GPU-Zeit je Bild bei 2560×1440: 7,29 → 7,67 ms (Gerätefaktor 1), 9,62 → 11,72 ms (Faktor 2).

### 3.3 Namen

- Langsames Zoomen an Erde und Saturn (vom 20-fachen auf das 0,25-fache des Fokusabstands und zurück, 0,5 % je Schritt,
  je 879 Schritte): kein Name wechselt kurzzeitig hin und zurück (kein Zustand unter 8 Schritten zwischen zwei gleichen).
- „Saturn“ unter der Scheibe, 1920×1080, fünf Kameralagen: Über dem dunklen Zwischenraum Kontrast 13,5:1 bis 16,6:1, bei
  flachem Blick auf den Ring (Elevation 0,15) 4,6:1 bis 5,3:1. Der Name bleibt lesbar; der dunkle Textschatten hilft.

### 3.4 Bilder

- `.playwright-mcp/e1-vergleich.png`: Start, Saturn, Erde, Mars, links vor der Etappe, rechts danach (1920×1080,
  22.12.2026, Oberfläche aus; in den linken Bildern ist die kleine Leiste noch eingeblendet).
- Alle 20 Kinoszenen am 22.12.2026, je ein Bild in der Szenenmitte (1280×720): keine Szene dunkel oder leer, nichts
  überstrahlt.
- Ereignisansicht der Sonnenfinsternis 02.08.2027 am Maximum (1920×1080): Erde, Zentrallinie, Finsternisgebiet,
  Kernschatten, Hinweiszeile und Panels vorhanden, keine Konsolenmeldung. Auf der Erde steht der Name des dahinter
  liegenden Pluto (§8 Nr. 1).

### 3.5 Handy

412×892, Touch, Gerätefaktor 2,625 (nachgestellt, kein echtes Gerät): Start, Bogen „Bedienung“ öffnen, Saturn wählen,
Bogen schließen. Beim Heranfahren bis auf ein Fünftel des Abstands (31 Stufen) liegt in keiner Stufe ein Name unter den
Reitern. Keine Konsolenmeldung.

## 4. Datenschutz

Stand vor der Etappe (`dc52d82`) und danach als Build mit demselben Ablauf (Start, Tasten, Regler, neu laden)
verglichen:

| | vor der Etappe | danach |
|---|---|---|
| `localStorage` | `orrery.infokarte.gesehen.v1`, `orrery.sitzung.v1` | gleich |
| `sessionStorage`, Cookies, IndexedDB, Service Worker | leer | gleich |
| Netzanfragen | 93, nur eigener Host, nur GET | gleich |

Im Quelltext kommen weder Speicherzugriffe noch Anfragen oder Browserfunktionen hinzu. Die Datenschutzerklärung auf
jensfricke.com bleibt damit gültig.

## 5. Handprüfung (Jens)

Von Jens am 22.12.2026 insgesamt mit „ok“ bestätigt, ohne Einzelergebnisse. Desktop in Firefox mit `npm run dev`, A55 mit `npm run dev -- --host`.

| Prüfpunkt | Ergebnis |
|---|---|
| Kantenglättung, Desktop: Startansicht; die Bahnlinien sind ohne Treppen, die Sterne nicht merklich schwächer | |
| Kantenglättung, Desktop: Die Gürtel sind so gut sichtbar wie bisher | |
| Kantenglättung, Desktop: Fenstergröße ändern, Vollbild ein und aus: Bild bleibt scharf und glatt, kein schwarzes Bild | |
| Ringschatten, Desktop: Saturn wählen; die Schattenkante auf den Ringen ist glatt, ohne Körner | |
| Ringschatten, Desktop: Kino → Szene „Durchflug durch die Ringe“; die Kante bleibt schmal und ruhig | |
| Bahnverlauf, Desktop: Startansicht; jede Bahn ist hinter ihrem Körper am hellsten, nirgends unsichtbar; bei laufender Zeit wandert der Verlauf mit | |
| Bahnen in der Nähe, Desktop: Mars in der Körperliste anklicken; fremde Bahnen treten ohne Sprung zurück, die Bahnen von Phobos und Deimos bleiben; Zeiger auf eine schwache Bahn macht sie erst aus größerem Abstand kräftig | |
| Bahnen in der Nähe, Desktop: Taste G (Himmelsansicht): Bahnen wie bisher | |
| Namen, Desktop: Erde wählen, mit dem Rad langsam heran und zurück; der Name wechselt einmal von „neben“ nach „unter“ und flackert nicht; Klick auf den Namen wählt den Körper | |
| Namen, Desktop: Saturn; der Name ist auch über den Ringen lesbar | |
| Bedienelemente, Desktop (Firefox): Regler samt gefülltem Teil, Kästchen und schmale dunkle Bildlaufleisten; mit Tab ist der Fokus überall sichtbar | |
| Bedienelemente, Desktop: Windows-Kontrastdesign; Regler und Kästchen bleiben bedienbar | |
| Startdatum, Desktop: privates Fenster: Zeit steht auf heute; `#body=saturn` ebenso; „Zurücksetzen“ ebenso; ein älterer Link mit `p=` ohne Zeit zeigt den 01.01.2000 | |
| A55: Start, Körperwahl über „Bedienung“, Regler mit dem Finger ziehen, Kästchen treffen | |
| A55: Saturn wählen und heranzoomen; Name steht unter der Scheibe und nicht unter den Reitern | |
| A55: Bahnen und Ringschatten ruhig, Bedienung flüssig; die Sonne leuchtet weich nach außen (fehlt das Leuchten, ist das Gerät auf die niedrige Stufe gefallen) | |

## 6. Rulings

1. **Kein eigener Arbeitsbaum:** Die lokale Projektanleitung verlangt es, der Entwicklungsserver liefert dieses
   Verzeichnis aus.
2. **Sternzuschlag 0,06 px** statt eines Faktors auf die Punktgröße, nur bei aktiver Glättung: Ein Faktor passt nicht zu
   beiden Gerätefaktoren. Kostet einen Uniform.
3. **Ringschatten als lineare Rampe** über die Bildschirmableitung statt eines verbreiterten Sonnenwinkels: Das geplante
   Verfahren ergab nah am Ring bis 6,5 px Verlauf und einzelne Ausreißerpixel. Die Halbschattenbreite bleibt echt, ihr
   Profil ist linear statt nach Kreisfläche (Abweichung höchstens 0,059).
4. **Phasentest der Bahnen** prüft Vorzeichen und Spanne bis 0,03 statt einer festen Untergrenze (hohe Exzentrizitäten).
5. **Fremde Bahnen treten nach der Bildgröße zurück,** nicht nach dem gewählten Ziel: maßgeblich ist der größte sichtbare
   Körper außerhalb des eigenen Systems. So springt beim Zielwechsel und beim Flugbeginn nichts; die Regel wirkt auch im
   Flug.
6. **Die Sonne lässt keine Bahn zurücktreten:** Die Planeten gelten als ihr eigenes System.
7. **Auch Körper hinter der Kamera zählen:** kein Sprung beim Umdrehen; dafür sind Bahnen manchmal schwach, ohne dass
   ein Planet im Bild steht.
8. **Die Scheibenmitte bleibt belegt,** obwohl der Name darunter steht: Sonst erschienen Mondmarken auf der Scheibe.
9. **Vier Kinoszenen zählen den Azimut ab der Sonnenrichtung** (`pluto-charon`, `enceladus-hell`, `triton-rueckwaerts`,
   `iapetus-schief`): Ihre festen Werte galten nur für das Jahr 2000. Außerhalb davon ändert sich ihre Kameralage.
10. **Gürtel wie die Sterne ausgeglichen:** Der Verlust von 30 % war eine unbeabsichtigte Folge der Glättung.
11. **Das Leuchten wird nur auf Stufe „hoch“ geglättet:** Der zweite Puffer kostet bei 2560×1440 rechnerisch rund
    180 MB Grafikspeicher. Auf „mittel“ (Handys) bleiben Reststufen am Sonnenrand.
12. **Bahnen unter halber Stärke fangen weder Klick noch Hover:** Sonst führte ein Tipp neben den Planeten auf eine kaum
    sichtbare Linie. Solche Bahnen sind erst aus größerem Abstand wieder wählbar.
13. **Fünf fachgeprüfte Hochschultexte geändert,** weil sie die alte Startzeit und die festen Kamerawinkel beschrieben.

## 7. Unschärfen

Bild:

- Auf Stufe „mittel“ bleiben Reststufen am Sonnenrand (§6 Nr. 11). In Oculus-Browsern ist das geglättete Leuchten ungeprüft.
- Die Zuschläge für Sterne und Gürtel sind an diesem Rechner kalibriert (Sterne −1,8 % Helligkeit); andere Treiber rastern Punkte womöglich anders.
- Die eigene Glättung des Zeichenpuffers (`antialias: true`) ist jetzt wirkungslos. Die Weitergabe der Abtastzahl an die
  Sterne in `scene.ts` hat keinen Test.
- Ringschatten: Die Schutzbedingung im Shader hat keinen eigenen Test; der Verlauf kann rund 2 px breit werden. Ob die
  Schatten auf den Körpern bei sehr kleinem Sonnenwinkel ähnlich rauschen, ist nicht gemessen.
- Bahnen bei rückwärts laufender Zeit: Der helle Teil folgt der echten Umlaufrichtung und liegt dann vor der sichtbaren
  Bewegung.
- Bahnen: Die Lage des Verlaufs wird auch bei ausgeblendeten Bahnen gerechnet und die Mutterlage je Mond neu (zusammen
  0,57 ms je Bild statt 0,35 ms). Beim raschen Abflug von einem Planeten kehren die fremden Bahnen in wenigen Bildern
  zurück.
- Die helle Spitze der eigenen Bahn fällt auf der Planetenscheibe jetzt stärker auf; bei Mars läuft die Bahn durch den
  Namen.
- Namen: Die Ausweichregel schätzt die Textbreite; fern der Bildmitte kann der Abstand zur Scheibe unter 6 px fallen
  (nicht gemessen).

Bedienung:

- Die Kontraste gelten über dunklem Himmel; ein heller Körper hinter einem Panel senkt sie.
- Gesperrte Regler kommen derzeit nicht vor und sind nur künstlich geprüft.

Start und Kino:

- Wer in Sitzung oder Link genau den 01.01.2000 gespeichert hat, bekommt ihn weiterhin.
- Die Ringszenen richten sich nach dem Ringknoten und sind nur am 22.12.2026 angesehen. Die Kamerahöhe aller Szenen ist
  fest; für Pluto ist nur 2000 und 2026 geprüft.
- „Die geneigte Bahn des Iapetus“ zeigt am 22.12.2026 die unbeleuchtete Ringseite.
- Der Test der übrigen Szenen prüft nur den Azimut dreier Bahntypen.

## 8. Fragen an Jens

1. **Namen verdeckter Körper** stehen auf Planetenscheiben (etwa „Uranus“ auf dem Mars, „Pluto“ auf der Erde in der
   Ereignisansicht). Das war schon vor der Etappe so: Die Beschriftung prüft keine Verdeckung. Soll eine der nächsten
   Etappen verdeckte Namen ausblenden?
2. **Abschluss:** Handprüfung nach §5, danach weiter mit Etappe 2? Merge, Push, Tag und Deploy bleiben bis zu deinem Ja
   offen.

Auswirkung auf jensfricke.com: keine (§4). Domain, Deploy-Ziel, `.htaccess`, Einbettung und Projektdaten sind
unverändert.
