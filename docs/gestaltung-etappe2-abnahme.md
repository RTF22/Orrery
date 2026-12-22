# Abnahme Gestaltung, Etappe 2: Planeten

## 1. Umfang und Commits

Entwurf `docs/superpowers/specs/2026-12-22-gestaltung-design.md` (§5, §8), Plan
`docs/superpowers/plans/2026-12-22-gestaltung-etappe2.md` (`b89ba6f`). Die Etappe blendet Namen verdeckter Körper aus,
gibt Erde, Venus, Mars und Titan einen Atmosphärenschimmer, zeigt die Erde mit Wolken, Stadtlichtern und Sonnenglanz auf
dem Meer und macht die Nachtseiten dunkler. Commits auf dem Branch `gestaltung`:

| Commit | Inhalt |
|---|---|
| `c5e22ab` | Namen, Marken und Klickflächen verdeckter Körper entfallen |
| `e6e3d75`, `9be138d` | Atmosphärenschimmer (`render/atmosphaeren.ts`); Bahnlinien und Sterne stanzen keine dunklen Punkte hinein |
| `6d4f4f8` | Zusatzkarte der Erde (Wolken, Stadtlichter, Wasser), `npm run erdkarten`, `ASSETS.md`/`ASSETS.de.md` |
| `41ee8b7`, `6992a36` | Wolken, Stadtlichter, Meeresglanz, Kästchen „Wolken“; feinere Kugel bei großer Scheibe |
| `5363ce6` | Nachtseite 0,12 statt 0,25; Erde davon 55 %; Kernschatten der Erde mit doppeltem Fülllicht |
| `fddd54f`, `5b6fd9b` | Texte (DE/EN) und Beleglisten, Nacharbeit nach der Fachprüfung |
| `3a93802` | Zusatzkarte lädt die kleinste Stufe zuerst; Kleinigkeiten an Schimmer und Ringen |
| `c478209` | Gürtel werden vor Ringen, Bahnen und Hüllen gezeichnet (Befund der Abnahme, §3.6) |

`sim/` ist bis auf den Typ der Körperdaten (`atmosphaere`) unverändert.

## 2. Prüfläufe (22.12.2026, Stand `c478209`)

| Prüfung | Ergebnis |
|---|---|
| Lint | ohne Befund |
| Typen (`tsc -b --noEmit`) | ohne Befund |
| Tests | 6380 bestanden (Etappe 1: 6315) |
| Build | erfolgreich; Hauptchunk 1 644,00 kB (gzip 458,21 kB), Etappe 1 1 635,61 kB (+8,39 kB, unter der Frageschwelle) |
| `dist/` | 226 349 065 Byte; darin neu die Zusatzkarte mit 9 014 495 Byte in drei Stufen (die Größe von `dist/` wurde in Etappe 1 nicht festgehalten) |

## 3. Ergebnis je Task

Gemessen in Chrome, RTX 4060, Stufe „hoch“, gesteuert per Skript. Firefox und das A55 wurden nicht gemessen. Die Werte
in §3.1 bis §3.5 stammen aus der Umsetzung, die in §3.6 aus der Abnahme am Endstand.

### 3.1 Namen verdeckter Körper

Jupiter mit laufender Zeit: Die Namen der Monde schalten beim Durchgang je einmal aus und einmal an, 50,7 bis 53,8 px von
der Planetenmitte (Scheibenradius 50,6 px). Szene „Tiefflug über Phobos“: kein fremder Name auf der Marsscheibe.

### 3.2 Atmosphärenschimmer

Scheibenradius 200 px, hellster Kanal auf der Tagseite von innen nach außen: Erde 90/63/38/20, Venus 83/56/34/18, Mars
44/30/18/9, Titan 81/60/42/28 (Ziel im Plan 25 bis 90; die äußersten Prozent laufen darunter aus). Nachtseite höchstens
1 von 255 über dem Grund, Mitte der Scheibe unverändert (±1). Im Kernschatten kein Schimmer.

### 3.3 Zusatzkarte der Erde

Stufen 1024/2048/4096, zusammen 9,0 MB (Grenze 14 MB). Mittlere Abweichung gegen die Vorlage höchstens 2,5 von 255
(Grenze 4).

### 3.4 Wolken, Stadtlichter, Glanz

- Volle Scheibe mit gegen ohne Wolken an drei Längen: +8 %, −5 %, +14 %. Das Ziel von 8 % ist an einer Länge verfehlt.
- Glanzfleck auf dem Meer höchstens 223 von 255 (Grenze 235).
- Kernschatten der Sonnenfinsternisse 2026 und 2027: Mitte 0, Umgebung 70 bzw. 132. Im Kernschatten leuchten keine Städte.
- Fehlt die Zusatzkarte (404), sieht die Erde ohne Wolken aus wie bisher; keine Meldung der App.

### 3.5 Nachtseite und Texte

- Mit 0,12 hebt sich jeder gemessene Umriss vor schwarzem Himmel um mindestens 4 von 255 ab (Phobos 4). Vor heller
  Milchstraße gilt das nicht (§7).
- Erde nachts: Meer ohne Wolken 11 bis 13, mit Wolken 9 bis 21 (Ziel 10 bis 16). Ballungsräume mit Wolken 48 bis 79 im
  hellsten Kanal (Ziel im Plan 60 bis 140, dort noch mit dem alten Fülllicht erreicht).
- 35 Fundstellen in den Texten bearbeitet, dazu zwei weitere; eine Fachprüfung, eine Nacharbeit.

### 3.6 Messungen der Abnahme

**Bildrate**, 2560×1440, eigener Zähler je Bild über 10 s, Zeit läuft, je ein frischer Browser-Kontext:

| Ansicht | Mittel (Bilder/s) | Median | 99-%-Wert | längstes Bild | Etappe 1 Mittel |
|---|---|---|---|---|---|
| Start | 183 | 4,2 ms | 8,5 ms | 12,5 ms | 199 |
| Erde nah | 186 | 4,2 ms | 8,5 ms | 12,6 ms | 202 |
| Saturn nah | 179 | 4,2 ms | 8,6 ms | 16,7 ms | 203 |

Kein Bild dauerte länger als die 16,9 ms eines Bildes bei 59 Hz. Ein erster Durchlauf ergab 182/180/183, mit einem
einzelnen Bild von 24,9 ms bei Saturn.

**Kosten der Neuerungen**, abwechselnd mit und ohne (Hüllen aus, Wolken aus) in derselben Ladung, je dreimal 10 s bei
2560×1440, mit Zeitabfrage um die Renderdurchgänge (späterer Lauf, `5b6fd9b`):

| Ansicht | Bilder/s mit | Bilder/s ohne | GPU je Bild mit | GPU je Bild ohne |
|---|---|---|---|---|
| Start | 139 / 139 / 131 | 140 / 139 / 138 | 2,66 / 2,65 / 2,77 ms | 2,62 / 2,63 / 2,67 ms |
| Erde nah | 147 / 143 / 135 | 137 / 137 / 138 | 2,41 / 2,42 / 2,55 ms | 2,54 / 2,51 / 2,52 ms |

Ein Unterschied über die Streuung hinaus zeigt sich nicht. Das Mittel schwankt von Lauf zu Lauf viel stärker (183 und
rund 140 Bilder/s für dieselben Ansichten); der Abstand zu Etappe 1 (8 bis 12 % in der Tabelle oben) lässt sich damit
nicht den Neuerungen zuschreiben. Nicht abschaltbar und damit nicht einzeln gemessen sind die feinere Kugel und die
Erweiterung des Erd-Shaders.

**Erstes Sichtbarwerden** (Sprung von der Startansicht nah an einen Planeten): Beim ersten Erscheinen der Erde samt
Schimmer 21 ms als längstes Bild (Jupiter ohne Schimmer 17 ms, Merkur 21 ms), also kein spürbarer Ruckler. Nach 3 bis
4 s einzelne Bilder von 25 bis 42 ms bei der Erde, auch bei Merkur ohne Schimmer 33 ms; vermutlich das Hochladen der
großen Karten. Ein Erstbesuch mit leerem Zwischenspeicher des Grafiktreibers wurde nicht gemessen.

**Bilder** (in `.playwright-mcp/`):

- `e2-vergleich.png`: Erde Tag, Erde Nacht, Venus, Mars, Titan, Saturn. „Vorher“ ist mit derselben Kamera im Endstand
  **nachgestellt** (Schimmer und Zusatzkarte aus, altes Fülllicht), nicht am Stand von Etappe 1 aufgenommen.
- `e2-t7-szenen.png`: alle 20 Kinoszenen (1280×720, je ein Bild 16 s nach Beginn, Datum 22.12.2026 bzw. der Sprung der
  Szene). Jede angesehen: keine leer oder überstrahlt, keine Shaderfehler in der Konsole.
- `e2-t7-ereignis.png`: Sonnenfinsternis 02.08.2027 am Maximum: Kernschatten, Zentrallinie, Finsternisgebiet und
  Hinweiszeile mit Wolken gut erkennbar, keine Konsolenmeldung.
- `e2-t7-handy.png`: 412×915, Faktor 2,6, Touch (nachgestellt): Start, Erde nah mit Wolken und Lichtern, „Bedienung“ mit
  dem Kästchen „Wolken“. Kein waagerechter Überlauf (Seitenbreite 412 px).

**Offene Bildfragen:**

- *Titans Schimmer hinter Saturns Ring:* kann nicht sichtbar werden. Damit der Ring davor liegt, muss die Kamera
  mindestens rund 1,1 Mio. km (in echten Maßen) von Titan entfernt sein; Titan ist dann bei 1440 Zeilen höchstens rund
  4 px groß, der Schimmer beginnt erst ab 6 px. (Gerechnet, nicht im Bild geprüft; bei sehr hohen Fenstern ab rund 2500
  Zeilen wäre ein schwacher Ansatz möglich.)
- *Bahnlinien vor Saturnring und Gürtel:* Bilder mit und ohne Bahnen an drei Lagen: keine Löcher oder dunklen Säume in
  Ring oder Gürtel. Linien, die hinter dem halbdurchsichtigen Ring laufen, könnten ungedämpft darüber liegen; das wurde
  nicht geklärt.
- *Mondfinsternis-Szene:* Zur größten Phase kupferrot und erkennbar, Median der Scheibenmitte RGB 15/3/0. Das
  Fülllicht im Kernschatten ist rechnerisch fast gleich wie vorher (0,24 statt 0,25).
- *Himmelsansicht (Taste G):* Alle vier Hüllen sind aus, Himmel und Bahnen wie gewohnt.
- *Pixelunterschiede „Marsschleife“:* Mit angehaltener Uhr unterscheiden sich zwei Aufnahmen derselben Ladung in rund
  5000 Pixeln um höchstens 1 von 255, zwei Ladungen an derselben Stelle in 2 Pixeln. Das ist Rundungsrauschen. Wolken aus
  und altes Fülllicht ändern dort 115 Pixel um mehr als 8. Die frühere Zahl (6125 Pixel) ist damit plausibel, aber nicht
  Pixel für Pixel nachgewiesen; die Unterschiede in der Mondfinsternis-Szene (3331 Pixel) wurden nicht untersucht.
- *Beim Nachsehen gefunden und behoben (`c478209`):* Nah an Saturn lagen Punkte der Gürtel als **dunkle Sprenkel auf
  den Ringen**. Ursache: Durchsichtige Objekte werden nach ihrem Ursprung sortiert, der der Gürtel ist die Sonne; die
  Teilchen kamen dadurch nach dem Ring an die Reihe, der keine Tiefe schreibt, und übermalten ihn, obwohl sie dahinter
  liegen. Jetzt zeichnet der Gürtel nach den Sternen und vor allem Übrigen. In einem Feld von 160×90 px: vorher 35
  dunkle Pixel, nachher 6, ohne Gürtel ebenfalls 6. Gegenprobe in Startansicht und Draufsicht, alte gegen neue
  Reihenfolge in derselben Ladung: Gürtel ohne Bahnen Pixel für Pixel gleich (Helligkeit ±0 %, keine neuen Löcher vor
  Sternen oder Milchstraße). Mit Bahnen ändern sich 1002 bzw. 2343 Pixel um mehr als 8 von 255: Die Bahnlinien liegen
  jetzt über den Teilchen und sind im Gürtel besser sichtbar; in der Draufsicht sind 295 Pixel dunkler, wo ein Teilchen
  nicht mehr auf einer schwachen Linie liegt.

## 4. Datenschutz

Build (`vite preview`) mit Start, Tasten, Regler, Kästchen „Wolken“, Wahl der Erde und Neuladen:

| | Etappe 1 | jetzt |
|---|---|---|
| `localStorage` | `orrery.infokarte.gesehen.v1`, `orrery.sitzung.v1` | gleich |
| `sessionStorage`, Cookies, IndexedDB, Service Worker | leer | gleich |
| Netzanfragen | 93, nur eigener Host, nur GET | 92, nur eigener Host (und `blob:`), nur GET |

Neu ist nur das Feld `display.wolken` innerhalb der vorhandenen Sitzung. Die Startansicht lädt die Zusatzkarte nicht (0
von 45 Anfragen); erst bei der gewählten Erde kam `zusatz-1024.ktx2`.

**Homepage-Projekt jensfricke.com:** Die Datenschutzerklärung bleibt gültig (keine neuen Schlüssel, Anfragen,
Berechtigungen). Domain, Deploy-Ziel, `.htaccess`, Einbettung, Name und Lizenz des Codes sind unverändert. Neu ist
Fremdmaterial von Solar System Scope (drei Karten, CC BY 4.0), genannt in `ASSETS.md`/`ASSETS.de.md`; der Webspace
wächst um 9 MB. Zu den Bildern siehe §8 Nr. 3.

## 5. Handprüfung (Jens)

Von Jens am 22.12.2026 insgesamt mit „ok“ bestätigt, ohne Einzelergebnisse. Desktop in Firefox mit `npm run dev`, A55 in Chrome mit `npm run dev -- --host`.

| Prüfpunkt | Ergebnis |
|---|---|
| Desktop: „Erde“ in der Körperliste anklicken. Wolken, blaues Meer mit hellem Sonnenfleck, dünner blauer Saum am Tagrand | |
| Desktop: unter „Kamera“ auf „Zur Sonne“. Dunkle Nachtseite mit Stadtlichtern, Umriss noch erkennbar | |
| Desktop: „Darstellung“ → „Wolken“ aus und an. Weiche Blende ohne Helligkeitssprung, der stört | |
| Desktop: Venus, Mars und Titan wählen. Saum in Gelb, schwach Rötlich und Orange; aus der Nähe kein Schleier, kein Flackern | |
| Desktop: Phobos, Kallisto, Iapetus wählen und drehen. Die Nachtseite ist dunkel, aber nicht verschwunden | |
| Desktop: Jupiter wählen, Zeit laufen lassen. Mondnamen verschwinden hinter dem Planeten und kommen ohne Flackern wieder | |
| Desktop: Kino → „Sonnenaufgang über dem Erdrand“ und „Titan im Dunst vor Saturn“. Ruhiges Bild | |
| Desktop: Kino → „Mondfinsternis“. Der Mond wird kupferrot und bleibt sichtbar | |
| Desktop: Taste K, bei der Sonnenfinsternis 02.08.2027 „Ansehen“. Kernschatten, Linie und Gebiet trotz Wolken lesbar | |
| Desktop: Taste G. Himmel wie gewohnt, keine Säume | |
| Desktop: Saturn wählen und nah heranfahren. Die Ringe sind ohne dunkle Sprenkel; in der Startansicht laufen die Bahnen sichtbar durch die Gürtel | |
| A55: „Bedienung“ → Erde wählen. Wolken erscheinen nach kurzem Laden, Bedienung bleibt flüssig | |
| A55: „Bedienung“ → „Darstellung“ → „Wolken“ aus und an | |
| A55: Taste „◐“ oben rechts, 02.08.2027 ansehen. Schatten und Linie erkennbar | |

## 6. Entscheidungen

1. **Wolken, Stadtlichter und Wasser in einer Karte:** eine Anfrage und weniger Speicher; dafür sind die Stadtlichter
   einfarbig.
2. **Karte bis 4096 statt 8192:** 9 MB statt über 40 MB; Wolken aus nächster Nähe etwas weich.
3. **Verdeckte Namen** in diese Etappe aufgenommen. Verdecken können nur größere Scheiben, damit ein Planet seinen Namen
   nicht an einen kleinen Mond davor verliert. Ein verdecktes Kameraziel verliert seinen Namen; er steht im Panel.
4. **Körperkugel aus der Nähe feiner,** damit am Erdrand keine Ecken stehen.
5. **Titans Karte bleibt grau** (Infrarotbild, so in den Texten beschrieben); nur der Saum ist orange (§8 Nr. 1).
6. **Erde mit Wolken auf 72 % abgeglichen:** sonst stünde die Scheibe 17 bis 21 % heller als ohne Wolken. Die mittlere
   Reflexion liegt damit bei 0,31 statt 0,434; die Texte sagen das.
7. **Nachtseite 0,12, die Erde davon 55 %:** Bei einem niedrigeren Wert ginge der Umriss von Phobos verloren.
8. **Kernschatten der Erde mit doppeltem Fülllicht:** sonst wäre der verfinsterte Mond fast schwarz.
9. **Bis +14 % Helligkeitsunterschied** mit und ohne Wolken an einer Länge hingenommen; die Blende dauert rund 1 s.
10. **„Mindestens 4 über dem Grund“ gilt vor schwarzem Himmel;** ein Mond vor der Milchstraße darf als Schattenriss
    erscheinen.
11. **Gespeicherte Werte:** Wer den Regler „Nachtseite“ nie verstellt hat, bekommt den neuen Wert; abweichende Werte
    bleiben.

## 7. Unschärfen

- Die Wolken sind ein festes Muster, kein Wetter des Tages; am Nordpol sind sie strahlenförmig verschmiert (Vorlage).
- Die Höhe des Schimmers ist überhöht und eine gestaltete Zugabe, ebenso die Helligkeit der Stadtlichter.
- Ohne Wolken bleibt die Sahara nachts hell, Lichter heben sich dort nur mäßig ab.
- Phobos und Deimos heben sich auf der Nachtseite vor der hellen Milchstraße kaum ab.
- Ein halb hinter dem Rand stehender Körper behält Namen und Klickfläche, solange seine Mitte frei ist. Am Rand der
  freigehaltenen Planetenmitte kann ein Mondname ein zweites Mal schalten.
- Bahnlinien hinter Saturns Ring: siehe §3.6.
- Gürtelteilchen, die wirklich vor einem Ring liegen (Kamera außerhalb des Gürtels), werden jetzt vom Ring überdeckt;
  bei ihrer Größe von einzelnen Pixeln kaum zu bemerken.
- Bildrate: Der Stand von Etappe 1 selbst wurde nicht erneut gemessen. A55, Firefox, Vollbild am Gerät und langsames Netz sind nicht
  gemessen.
- Der Helligkeitswert Neptuns im Text „Von Neptun zur fernen Sonne“ ist gerechnet, nicht im Bild gemessen.

## 8. Fragen an Jens

1. **Titan:** Graue Infrarotkarte mit orangem Saum so lassen? (Empfehlung: ja.)
2. **Promo-Video:** Das abgenommene Bild hatte Fülllicht 0,25 und keine Wolken. Beim Zusammenführen mit dem Video-Branch
   im Drehbuch so festschreiben oder mit dem neuen Bild neu aufnehmen?
3. **Vorschaubilder:** Die Bilder in `docs/bilder`, die Linkvorschau und die Karte auf jensfricke.com zeigen das alte
   Bild. Vor der Veröffentlichung erneuern?
4. **Abschluss:** Handprüfung nach §5, dann weiter? Merge, Push, Tag und Deploy bleiben bis zu deinem Ja offen.

## Entscheidungen (22.12.2026)

Jens hat die Fragen aus §8 wie empfohlen entschieden: Titan behält die graue Infrarotkarte mit orangem Saum, das
Promo-Video wird mit dem neuen Bild neu aufgenommen, die Vorschaubilder werden vor der Veröffentlichung erneuert.
Weiter geht es mit dem Klickmodell für Etappe 3. Die Handprüfung aus §5 hat Jens danach mit „ok“ bestätigt.
