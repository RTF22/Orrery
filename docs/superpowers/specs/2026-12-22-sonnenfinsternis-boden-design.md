# Sonnenfinsternis vom Boden — Entwurf

Stand 22.12.2026. Jens: „Blick vom Boden zur verdunkelten Sonne“, Standort automatisch am besten Ort, Ablauf wie
vorgeschlagen, weitere Entscheidungen übertragen. Ergänzt den Entwurf `2026-10-02-finsternisse-design.md` (§7.3, §15).

## 1. Ziel

Wer bei einer Sonnenfinsternis auf „Ansehen“ klickt, steht auf der Erde und erlebt sie in rund einer Minute: Der Mond
knabbert die Sonne an, das Licht wird fahl, der Diamantring blitzt auf, die Korona steht am dunklen Himmel, der Tag
kehrt zurück. Der Blick aus dem All mit Schatten und Zentrallinie bleibt als zweite Ansicht.

**Nicht Ziel:** freie Ortswahl (die Rechnung nimmt aber jeden Ort), echte Landschaft des Orts, Wetter, Mondprofil aus
Messdaten, Vorhersage der Koronaform. Mondfinsternisse bleiben unverändert.

## 2. Wege

1. **Kamera der 3D-Szene auf die Erdoberfläche setzen.** Eine Kugel mit 6 378 km Radius direkt unter der Kamera, Himmel
   und Horizont fehlen trotzdem; Eingriffe in Belichtung, Bloom, Beschriftung und Maßstab.
2. **Eigenes Bild (gewählt).** Ein bildfüllender Shader zeichnet Himmel, Sonne, Mond, Korona, Horizont und Planeten aus
   Richtungen, die `sim/` für den Ort berechnet. Scharf bei jedem Zoom, ohne Nebenwirkung auf die Szene, sparsam.
3. **Fotos oder Video.** Fremdrechte, Ladezeit, passt nicht zu den einzelnen Finsternissen.

## 3. Rechnung (`sim/beobachter.ts`)

- Ort: geodätische Breite und Länge (WGS84, Höhe 0) → Position und Achsen Ost, Nord, Zenit im Weltrahmen, mit derselben
  Erddrehung wie `sim/sonnenfinsternis.ts`.
- Sonne im Ursprung; Mond zur Zeit minus Lichtlaufzeit zum Ort, wie bei der Schattenachse. Ergebnis: Azimut, Höhe,
  scheinbare Radien, Abstand der Mitten, Positionswinkel des Monds, Bedeckungsgrad (Fläche) und Größe (Durchmesser).
- Kontakte C1 bis C4 am Ort durch Bisektion; ohne C2/C3 bei partiellen. Ohne Refraktion.
- Bester Ort: größte Finsternis des Modells. Bei partiellen der Punkt mit der größten Bedeckung, zur Sonne verschoben, bis
  sie 6° hoch steht (am Punkt selbst steht sie im Horizont).
- Prüfung gegen den Kanon: Dauer der Totalität bzw. Ringphase am Ort der größten Finsternis ±3 s, Sonnenhöhe ±1°.

## 4. Regie (`render/boden/regie.ts`, reine Funktionen)

Eine Zeitachse `s` in Sekunden Wanduhr wird streng monoton und glatt auf `jd` abgebildet; Bildwinkel, Blick und Filter
hängen ebenfalls nur an `s`. Gesamtdauer 60 bis 75 s.

| Abschnitt (total) | Dauer | Bild |
|---|---|---|
| C1 bis kurz vor C2 | rund 20 s | nah (3°) mit Sonnenfilter, dann weit: Landschaft wird fahl |
| Diamantring | rund 5 s, davon rund 3 s der einzelne Punkt | nah (4°), ohne Filter |
| Totalität | rund 20 s | nah: Korona; Mitte weit: Planeten und Dämmerring am Horizont; wieder nah |
| zweiter Diamantring | rund 5 s | nah |
| bis C4 | rund 15 s | weit: der Tag kehrt zurück, dann nah mit Filter |

- Ringförmig: Ringphase statt Totalität, nah mit Filter, dazwischen einmal weit. Partiell: nah, um das Maximum weit und
  ruhiger, wieder nah.
- Weit: Bildwinkel 60° bis 92° (hochkant 75° bis 95°), bei ringförmigen ab 38° (hochkant 50°), Sonne im oberen Bildteil
  mit etwas Luft darüber, Horizont im Bild, soweit die Sonnenhöhe es zulässt.
- **Sonnenfilter:** In der Nahaufnahme außerhalb der Totalität erscheint die Sonne wie durch eine Finsternisbrille
  (bernsteinfarbene Scheibe mit Randverdunkelung, dunkler Himmel). Sonst wäre der angeknabberte Rand überstrahlt.
- Ändert jemand Datum oder Tempo, gilt sein Tempo; der Ablauf ist dann frei (wie bisher `stopJd: null`). Bild und Filter
  folgen weiter der Stelle auf der Zeitachse. R (erneut) oder „Kamera folgt“ nimmt die Zeitachse von der aktuellen
  Uhrzeit an wieder auf.
- Am Ende beginnt „Abspielen“ die gezeigte Ansicht von vorn, ebenso der Wechsel ins All mit dessen Tempo und Haltepunkt.

## 5. Bild (`render/boden/`)

- **Himmel:** Tagblau mit Aufhellung zum Horizont; Helligkeit nach Bedeckungsgrad, bis rund 80 % kaum merklich, dann
  schnell. In der Totalität tiefes Dämmerungsblau mit orangefarbenem Ring rundum am Horizont, heller auf der Seite, auf
  der der Schattenrand näher liegt. Tiefstehende Sonne färbt wärmer.
- **Sonne:** Randverdunkelung; Überstrahlung nach sichtbarer Restfläche.
- **Mond:** schwarze Scheibe, in der Totalität ein Hauch Erdlicht. Der Rand trägt eine Unebenheit von rund 1″ bis 2″;
  daraus entstehen Perlschnur und Diamantring von selbst.
- **Korona:** strahlig, am Sonnenäquator weiter als an den Polen, Abfall über mehrere Sonnenradien, ruhig. Nur sichtbar,
  wenn die Photosphäre bedeckt ist. Rosa Chromosphäre und wenige Protuberanzen am Rand, nahe C2 und C3 sichtbar.
- **Horizont:** schematische, gestaffelte Hügelsilhouetten; ihre Farbe folgt dem Licht.
- **Planeten:** Merkur bis Saturn an ihrer Stelle, sichtbar nach Helligkeit und Himmelsdunkel, mit Namen, wenn
  Beschriftungen an sind.
- Kein Farbstreifen im Verlauf (Rauschen unter einer Helligkeitsstufe). Bei `prefers-reduced-motion` harte
  Schnitte statt Zoomfahrten; auch die Blende wechselt dort sofort.

## 6. Bedienung

- `ui.ereignis` erhält `ansicht: 'boden' | 'all'` und `blick` (eigener Blick oder `null`), beide flüchtig. Start einer
  Sonnenfinsternis, auch über `#event=`, mit `boden`; Mondfinsternis immer `all`.
- Eigene Zeile über der Zeitleiste: Umschalter „Vom Boden“ / „Aus dem All“, Taste B (Wechsel über die
  Blende, die Uhrzeit bleibt; liegt sie außerhalb des Fensters am Ort, beginnt es vorn), dazu eine kurze Zeile zum Stand: Phase, Bedeckung in Prozent, Sonnenhöhe,
  Himmelsrichtung.
- Ziehen, Pfeiltasten, WASD und linker Stick schwenken, Rad, Zwei-Finger-Geste und Q/E zoomen (1,5° bis 100°); in
  Infotext und Werkzeugfenstern rollen die Pfeiltasten den Text; danach führt „Kamera folgt“ zurück zur Regie.
- Bei ausgeblendeter Oberfläche und im iframe trägt die kleine Leiste Ansichtswahl und „Kamera folgt“.
- Wahl der Erde vom Boden aus: Wechsel ins All. Läuft der Shader auf einem Gerät nicht, gilt immer die Ansicht aus dem All.
- Esc, ×, anderer Körper, Kino und Links wie bisher. Zentrallinie nur aus dem All.
- Beim Haltepunkt bleibt das letzte Bild stehen, wie bisher.

## 7. Prüfung

Rechentests nach §3; Regie: Monotonie, Dauer, Stetigkeit für alle Sonnenfinsternisse der Liste. Bild: Aufnahmen je
Abschnitt für `sofi-2026-08-12`, `sofi-2027-08-02` (Sonne fast im Zenit), eine ringförmige und eine partielle, Desktop und
412×915, Chromium **und** Firefox; Schritte zwischen zwei Bildern ohne Sprung. Bildrate wie in der Szene. Handprüfung Jens.

## 8. Auswirkung

Keine neuen Speicher, Anfragen oder Berechtigungen; Datenschutztext unberührt. Texte, die den Ablauf beschreiben
(Ereignisseite, Entwicklungsdoku), werden nachgezogen.
