# Abnahme Sonnenfinsternis vom Boden

## 1. Umfang und Commits

Entwurf `docs/superpowers/specs/2026-12-22-sonnenfinsternis-boden-design.md`. Eine Sonnenfinsternis beginnt am besten Ort
auf der Erde und läuft in 65 s ab; der Blick aus dem All bleibt als zweite Ansicht.

Commits auf `gestaltung`: `0041aba` (Rechnung am Ort), `d5815bb` (Regie), `dd33996` und `18ade32` (Bild), `bff78ba` und
`1b715c1` (Bedienung), dazu dieser Stand (Texte).

## 2. Prüfläufe (22.12.2026)

| Prüfung | Ergebnis |
|---|---|
| Lint, Typen | ohne Befund |
| Tests | 6967 bestanden |
| Build | erfolgreich; Hauptchunk 1 713,83 kB (gzip 486,72 kB), Frageschwelle 1 725 kB |

## 3. Messungen

Chromium, RTX 4060, 1600×900, wenn nicht anders genannt.

| Größe | 2026-08-12 | 2027-08-02 |
|---|---|---|
| Dauer des Ablaufs | 64,9 s | 64,8 s |
| Bildabstand Median / 99 % / längste Lücke | 4,2 / 4,4 / 58,2 ms | 4,2 / 4,4 / 58,3 ms |
| größter Helligkeitsschritt zwischen zwei Bildern | 1,2 von 255 | 0,6 von 255 |

Firefox 162 (unsichtbar, 1280×720): 65 Bilder/s, längste Lücke 59 ms, keine Fehlermeldung.

**Diamantring.** Letztes und erstes Licht liegen weniger als 0,5 s Ereigniszeit neben dem Kontakt (Test über alle totalen
Finsternisse der Liste). Die 5 s Ereigniszeit davor bzw. danach dauern je 2 bis 3,5 s Wanduhr (Test), bei 2026 je 3,0 s.
Der überstrahlte Fleck wächst und schwindet ohne Stufe (Pixel über 250 von 255, 2026, vor C2: 475 → 551 → 356 → 91).

**Mondscheibe gegen Himmel** (2026; abgewandte Hälfte der Scheibe, Himmel in 5 bis 6,5 Sonnenradien, Helligkeit von 255):

| Sekunde | 19,5 | 20 | 21 | 22 | 23 | 25 | 28 | 46 | 47 | 48 | 49 | 50 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Scheibe | 47,5 | 40,9 | 30,7 | 23,4 | 19,5 | 15,6 | 14,0 | 18,8 | 21,4 | 25,4 | 32,2 | 42,2 |
| Himmel, dunkelste 5 % | 61,6 | 53,4 | 39,6 | 31,3 | 27,2 | 26,2 | 26,2 | 26,0 | 28,2 | 32,3 | 41,5 | 54,6 |

Auf der zugewandten Hälfte liegt der Lichthof des Sonnenrests; dort ist sie heller.

Mit eigens beschädigtem Shader zeigt die App die Finsternis aus dem All und bietet den Boden nicht an.

## 4. Datenschutz

Keine neuen Speicher, Anfragen, Berechtigungen oder Abhängigkeiten.

## 5. Handprüfung

Jens hat die Prüfung und die offenen Entscheidungen am 22.12.2026 übertragen („mach bitte alles selbst, wenn was nicht geht,
melde dich“). Die Ergebnisse stammen aus gesteuerten Browsern mit echten Eingaben, nicht vom Auge am Gerät.

| Gerät | Schritt | Erwartung | Ergebnis |
|---|---|---|---|
| Firefox | `#event=sofi-2026-08-12` öffnen, bis zum Ende zusehen | Filterbild, fahle Landschaft, Diamantring, Korona, Dämmerring, Diamantring, Tag; ohne Ruckeln | Firefox 162 unsichtbar: 64,9 s, 71 Bilder/s, längste Lücke 77 ms, keine Fehler; Bild in Chromium angesehen |
| Firefox | Auf den Diamantring achten | Heller Punkt am dünnen Ring, je rund 3 s, schwillt an und ab | gemessen (§3) |
| Firefox | Am Ende „Abspielen“; danach am Ende „Aus dem All“ | Beide Male beginnt der Ablauf von vorn, aus dem All mit normalem Tempo | durch Tests belegt |
| Firefox | Ziehen, Mausrad, Pfeile, WASD, Q/E, dann „Kamera folgt“ | Blick schwenkt und zoomt, Ablauf läuft weiter; danach wieder Regie | in Ordnung (Chromium) |
| Firefox | R, kurz warten, nochmals R | Läuft zurück, dann von dort im normalen Ablauf weiter | in Ordnung (Chromium) |
| Firefox | Infotext öffnen, hineinklicken, ↓ | Der Text rollt, der Himmel bleibt stehen | in Chromium rollte er nicht; behoben |
| Firefox | B mehrmals; Suche „Erde“ | Wechsel über die Blende; die Erde führt ins All | in Ordnung (Chromium) |
| Firefox | H, dann Maus bewegen | Kleine Leiste mit Ansichtswahl und „Kamera folgt“ | Leiste und Ansichtswahl in Ordnung (Chromium) |
| Firefox | `sofi-2027-08-02`, `sofi-2028-01-26`, `sofi-2029-06-12` ansehen | Sonne hoch am Himmel; Ring mit Filter; partiell ohne Diamantring | Start am Boden ohne Fehler; Bilder aus der Umsetzung |
| Handy | Finsternis ansehen, ziehen, mit zwei Fingern zoomen, Ansicht wechseln | Alles lesbar und erreichbar, flüssig | 412×915 in Ordnung; Bildrate am Gerät offen |
| Handy quer | dasselbe | Leisten verdecken die Sonne nicht | Leiste lag auf der Sonne; behoben |
| Controller | Linker Stick, Steuerkreuz ◀ ▶, ▼ zweimal | Schwenken; Zurückspulen und wieder Regie | offen, nur am Gerät |
| System | „Weniger Bewegung“ einschalten | Schnitte statt Fahrten | startet ohne Fehler; voller Ablauf offen |

## 6. Entscheidungen

1. **Eigenes Bild statt Kamera in der Szene:** scharf bei jedem Zoom, keine Nebenwirkung auf Maßstab und Licht.
2. **Finsternisradien statt Körperradien:** Mond k = 0,272281 Erdradien, Sonne 959,63″; damit stimmen die Dauern.
3. **Mondrand am Kontakt nachgerückt** (Bruchteile einer Bogensekunde): Das letzte Licht erlischt am gerechneten Kontakt.
4. **Zeit um den Diamantring rund doppelt so schnell wie in Wirklichkeit**, sonst im Zeitraffer: Der Moment bleibt sichtbar.
5. **Äußere Korona erst nach dem Diamanten:** Solange er blendet, steht nur der helle innere Ring, wie für Auge und Kamera.
6. **Diamantring nur bei totalen:** Ringförmige zeigen Perlen, partielle nichts davon.
7. **Weite Einstellung bis 92°, bei ringförmigen ab 38°:** Luft über der hohen Sonne, Ring größer.
8. **Planetenname links oder gar nicht**, wenn er rechts anstößt; die helleren Planeten gehen vor.
9. **„Abspielen“ am Ende beginnt von vorn**, auch bei Mondfinsternissen und aus dem All.
10. **R spult mit dem gerade gültigen Tempo zurück;** vorwärts übernimmt wieder die Regie.
11. **Harter Schnitt bei „Weniger Bewegung“:** Auch die Blende wechselt dort sofort.
12. **Nachthimmel nur angedeutet:** Dämmerschein bis −12° Sonnenhöhe, danach fast dunkel, ohne Sterne.

## 7. Unschärfen

- Keine Refraktion: Tief stehende Sonne erscheint bis rund 0,5° zu niedrig.
- Mondrand erfunden, nicht aus Messdaten: Lage und Zahl der Perlen sind nur typisch.
- Koronaform, Protuberanzen und Fasern erfunden und bei jeder Finsternis gleich, nur nach dem Sonnenpol gedreht.
- Landschaft schematisch, auch wenn der Ort im Meer liegt.
- Helligkeiten nach dem Eindruck gewählt, nicht photometrisch.
- Sonnenradius: NASA Scientific Visualization Studio nennt 959,634″ in 1 AE (<https://svs.gsfc.nasa.gov/4711>); gerechnet
  wird mit dem üblichen 959,63″. Der Unterschied liegt bei 3 km.
- Bei ringförmigen überstrahlt die Sonne in der weiten Einstellung ihren Ring; er ist nur nah mit Filter zu sehen.
- Sehr kleine Handys quer (667×375): Die Ansichtswahl berührt den Sonnenrand um 4 Pixel, auf Englisch mit „Kamera folgt“ mehr.
- Controller, echtes Handy, iframe-Gesten und der volle Ablauf mit „Weniger Bewegung“ sind nicht gemessen.

## Nacharbeit bei der Prüfung

- **Querformat am Handy:** Ansichtswahl und Zeitleiste stehen nebeneinander. Bei 915×412 endet die Sonnenscheibe bei 242, die
  Leiste beginnt bei 270 Pixeln (844×390: 229 und 232).
- **Pfeiltasten in Infotext und Werkzeugfenstern:** Der Rollbereich nimmt jetzt selbst den Fokus an; vier Drücke rollen 160 Pixel.

## Entscheidungen (22.12.2026, von Jens übertragen)

1. Diamantring bleibt bei je rund 3 s.
2. Keine Sterne am Nachthimmel nach dem Ende.
3. Das Bodenbild wird nicht nachgeladen; die Frage steht über 1 725 kB wieder an.
4. Abschluss als `v0.9.0`: Merge, Tag und Push freigegeben.

## 8. Fragen (beantwortet, siehe Entscheidungen)

1. Ist das Tempo des Diamantrings (je rund 3 s) so richtig?
2. Soll der Nachthimmel nach dem Ende Sterne bekommen? Empfehlung: nein, er kommt nur beim freien Weiterlaufen vor.
3. Der Hauptchunk liegt 11 kB unter der Frageschwelle. Soll das Bodenbild beim ersten Gebrauch nachgeladen werden, falls
   weitere Funktionen folgen?
