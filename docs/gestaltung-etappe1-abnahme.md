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

`sim/` ist unverändert.

## 2. Prüfläufe (22.12.2026, Stand `cb61c1b`)

| Prüfung | Ergebnis |
|---|---|
| Lint | ohne Befund |
| Typen (`tsc -b --noEmit`) | ohne Befund |
| Tests | 6306 bestanden in 169 Dateien (vor der Etappe 6212) |
| Build | erfolgreich; Hauptchunk 1 635,28 kB (gzip 455,54 kB), vor der Etappe 1 631,29 kB (+3,99 kB) |

## 3. Messungen

Alle Messungen am 22.12.2026 in Chrome 159, RTX 4060, Stufe „hoch“, gesteuert per Skript. Firefox wurde nicht gemessen.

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
| Gürtel (Startansicht; Bahnen, Namen, Marken aus) | **30,5 % dunkler** (157,6 gegen 226,8) | 4,8 % dunkler (841 gegen 884) |
| Lichtpunkte der Himmelsansicht (Blick auf Jupiter und Mars) | 2,7 bis 3,1 % dunkler | 2,0 bis 2,8 % dunkler |

Die Lichtpunkte sind praktisch unverändert. **Die Gürtel verlieren auf Bildschirmen mit Gerätefaktor 1 knapp ein Drittel
ihrer Helligkeit**; anders als bei den Sternen wird das nicht ausgeglichen (§8 Nr. 1).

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
  liegenden Pluto (§8 Nr. 2).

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

Alle Zeilen offen. Desktop in Firefox mit `npm run dev`, A55 mit `npm run dev -- --host`.

| Prüfpunkt | Ergebnis |
|---|---|
| Kantenglättung, Desktop: Startansicht; die Bahnlinien sind ohne Treppen, die Sterne nicht merklich schwächer | |
| Kantenglättung, Desktop: Die Gürtel sind sichtbar genug (§8 Nr. 1) | |
| Kantenglättung, Desktop: Anzeige → Qualität „niedrig“ und zurück auf „hoch“, Fenstergröße ändern: kein schwarzes Bild | |
| Ringschatten, Desktop: Saturn wählen; die Schattenkante auf den Ringen ist glatt, ohne Körner | |
| Ringschatten, Desktop: Kino → Szene „Durchflug durch die Ringe“; die Kante bleibt schmal und ruhig | |
| Bahnverlauf, Desktop: Startansicht; jede Bahn ist hinter ihrem Körper am hellsten, nirgends unsichtbar; bei laufender Zeit wandert der Verlauf mit | |
| Bahnen in der Nähe, Desktop: Mars in der Körperliste anklicken; fremde Bahnen treten ohne Sprung zurück, die Bahnen von Phobos und Deimos bleiben; Zeiger auf eine schwache Bahn macht sie kräftig | |
| Bahnen in der Nähe, Desktop: Taste G (Himmelsansicht): Bahnen wie bisher | |
| Namen, Desktop: Erde wählen, mit dem Rad langsam heran und zurück; der Name springt einmal von „neben“ nach „unter“ und flackert nicht; Klick auf den Namen wählt den Körper | |
| Namen, Desktop: Saturn; der Name ist auch über den Ringen lesbar | |
| Bedienelemente, Desktop (Firefox): Regler samt gefülltem Teil, Kästchen und schmale dunkle Bildlaufleisten; mit Tab ist der Fokus überall sichtbar | |
| Bedienelemente, Desktop: Windows-Kontrastdesign; Regler und Kästchen bleiben bedienbar | |
| Startdatum, Desktop: privates Fenster: Zeit steht auf heute; `#body=saturn` ebenso; „Zurücksetzen“ ebenso; ein älterer Link mit `p=` ohne Zeit zeigt den 01.01.2000 | |
| A55: Start, Körperwahl über „Bedienung“, Regler mit dem Finger ziehen, Kästchen treffen | |
| A55: Saturn wählen und heranzoomen; Name steht unter der Scheibe und nicht unter den Reitern | |
| A55: Bahnen und Ringschatten ruhig, Bedienung flüssig | |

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

## 7. Unschärfen

Bild:

- Gürtel bei Gerätefaktor 1 um rund 30 % dunkler (§3.2).
- Der Sternzuschlag ist an diesem Rechner kalibriert (−1,8 % Helligkeit); andere Treiber rastern Punkte womöglich anders.
- Die eigene Glättung des Zeichenpuffers (`antialias: true`) ist jetzt wirkungslos. Die Weitergabe der Abtastzahl an die
  Sterne in `scene.ts` hat keinen Test.
- Ringschatten: Die Schutzbedingung im Shader hat keinen eigenen Test; der Verlauf kann rund 2 px breit werden, der
  Kommentar nennt anderthalb. Der Kopfkommentar von `render/shadows.ts` nennt die Ringe noch als Einbauort. Ob die
  Schatten auf den Körpern bei sehr kleinem Sonnenwinkel ähnlich rauschen, ist nicht gemessen.
- Bahnen: Die Lage des Verlaufs wird auch bei ausgeblendeten Bahnen gerechnet und die Mutterlage je Mond neu (zusammen
  0,57 ms je Bild statt 0,35 ms). Beim raschen Abflug von einem Planeten kehren die fremden Bahnen in wenigen Bildern
  zurück.
- Die helle Spitze der eigenen Bahn fällt auf der Planetenscheibe jetzt stärker auf; bei Mars läuft die Bahn durch den
  Namen.
- Namen: Die Ausweichregel schätzt die Textbreite; fern der Bildmitte kann der Abstand zur Scheibe unter 6 px fallen
  (nicht gemessen).

Bedienung:

- Die Farbe der Bildlaufleisten steht doppelt im Stylesheet; der Fokusrahmen ist durch 2 px Abstand deutlich.
- Die Kontraste gelten über dunklem Himmel; ein heller Körper hinter einem Panel senkt sie.
- Gesperrte Regler kommen derzeit nicht vor und sind nur künstlich geprüft.

Start und Kino:

- Wer in Sitzung oder Link genau den 01.01.2000 gespeichert hat, bekommt ihn weiterhin.
- Die Ringszenen richten sich nach dem Ringknoten und sind nur am 22.12.2026 angesehen. Die Kamerahöhe aller Szenen ist
  fest; für Pluto ist nur 2000 und 2026 geprüft.
- Der Test der übrigen Szenen prüft nur den Azimut dreier Bahntypen.

## 8. Fragen an Jens

1. **Gürtel:** Die Glättung macht sie bei Gerätefaktor 1 knapp ein Drittel dunkler. Ausgleichen wie bei den Sternen
   (kleine Änderung in `render/belts.ts`) oder so lassen? Vorschlag: ausgleichen.
2. **Namen verdeckter Körper** stehen auf Planetenscheiben (etwa „Uranus“ auf dem Mars, „Pluto“ auf der Erde in der
   Ereignisansicht). Das war schon vor der Etappe so: Die Beschriftung prüft keine Verdeckung. Soll eine der nächsten
   Etappen verdeckte Namen ausblenden?
3. **Abschluss:** Handprüfung nach §5, danach weiter mit Etappe 2? Merge, Push, Tag und Deploy bleiben bis zu deinem Ja
   offen.

Auswirkung auf jensfricke.com: keine (§4). Domain, Deploy-Ziel, `.htaccess`, Einbettung und Projektdaten sind
unverändert.
