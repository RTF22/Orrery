# Gestaltung — Bild, Bedienung und erster Eindruck

Entwurf vom 22.12.2026. Grundlage: Branch `gestaltung`, abgezweigt von `finsternisse` (237c1bf).

## 1. Anlass und Ziel

Jens möchte Optik und Bedienoberfläche von Orrery verbessern. Eine Sichtung als Erstbesucher (1920×1080
und 412×892, 22.12.2026, Stand `master`) ergab ein gutes Fundament (Milchstraße, Saturn, Texturen,
Lehrtexte) mit drei Schwächen: Das Bild ist kantig und flach, die Bedienung überladen, der Einstieg
schwach.

**Ziel:** Das Sonnensystem steht im Mittelpunkt. Wer die Seite öffnet, sieht zuerst ein schönes Bild,
versteht in wenigen Sekunden, was man tun kann, und findet alles Übrige mit einem Klick.

**Erfolg heißt:**

- Bahnen, Planetenränder und Ringschatten zeigen keine Treppenstufen.
- Die Erde ist auf den ersten Blick als Erde aus dem All erkennbar.
- Im Ruhezustand verdeckt die Oberfläche am Desktop höchstens 15 % des Bildes (heute rund 34 %);
  mit offenem Infopanel höchstens 30 %.
- Keine Funktion entfällt; jede ist mit höchstens zwei Klicks erreichbar, Feineinstellungen mit drei.

**Nicht-Ziele:** neue Lehrinhalte, neue Himmelskörper, Abplattung oder andere Ringtextur (bewusst
belassen), Anpassung an integrierte Grafik, Hell-Modus der App, Gestaltung der Doku-Seiten.

**Das darf nicht passieren:** Die Simulation wird ungenauer. Beschönigungen geben sich als echte
Beobachtung aus. Schüler finden die Bedienung nicht mehr. Bestehende Links brechen.

## 2. Befunde

| Nr. | Befund | Beleg |
|---|---|---|
| 1 | Kantenglättung wirkt nicht | `antialias: true` gilt nur für den Bildschirmpuffer; beide `EffectComposer` in `render/postfx.ts` arbeiten ohne `samples` |
| 2 | Ringschatten auf Saturn mit harter Pixelkante | Schattenrechnung ohne weichen Übergang |
| 3 | Nachtseite zu hell | Ozean 34 gegen 99 von 255 (Nacht/Tag); der Kommentar zu `nightFill` nennt im Mittel 16 für die ganze Nachtseite |
| 4 | Erde ohne Wolken, Atmosphäre, Meeresglanz | nur `albedo` vorhanden; Atmosphärenschimmer stand im Entwurf vom 11.09.2026, wurde nie gebaut |
| 5 | Bahnlinien überall gleich stark, auch vor nahen Körpern | feste Deckkraft 0,45 in `render/orbits.ts` |
| 6 | Name mitten auf der Planetenscheibe | fester Versatz vom Mittelpunkt in `.koerper-label` |
| 7 | Linke Spalte mit 107 Bedienelementen, 2559 px Inhalt auf 1056 px Höhe | gemessen im Browser |
| 8 | Weiße Bildlaufleisten, Standardregler und -kästchen | keine eigenen Stile in `index.css` |
| 9 | Start am 01.01.2000, Hilfekarte über der Sonne, am Handy zuerst Installationshinweise | `DEFAULT_STATE.time.jd`, `startReiter` |

## 3. Wege

- **A Aufpolieren:** Spalten bleiben, nur Stil und Bild werden besser. Wenig Risiko, die Überladung bleibt.
- **B Bühne frei:** Zeitleiste unten, Werkzeuge hinter Symbolen, Infotext bei Auswahl. Seltene Regler
  liegen einen Klick tiefer.
- **C Nur Kino:** fast keine sichtbare Bedienung. Stärkstes Bild, für Einsteiger schwer zu entdecken.

**Gewählt: B** (Jens, 22.12.2026). Alles Weitere in diesem Dokument ist Vorschlag und gilt mit der Freigabe.

## 4. Etappe 1: Schnelle Gewinne

1. **Kantenglättung:** Die Composer erhalten Ziele mit vier Abtastungen (HalfFloat) auf den Stufen „mittel“
   und „hoch“, keine auf „niedrig“. Größenwechsel und Stufenwechsel behalten sie bei. Erscheinen Sterne
   dadurch schwächer, wird ihre Punktgröße nachgeführt.
2. **Ringschatten:** Kante über die Bildschirmableitung geglättet (etwa ein Pixel), kein erfundener
   breiter Halbschatten. TS/GLSL-Zwillinge bleiben gleichlautend.
3. **Bahnen als Verlauf:** am hellsten dicht hinter dem Körper, entlang der Bahn abnehmend; die Linie zeigt
   damit die Umlaufrichtung. Nirgends ganz unsichtbar.
4. **Bahnen in der Nähe:** Füllt das Ziel einen nennenswerten Teil des Bildes, treten fremde Bahnen stark
   zurück; die Bahnen des eigenen Systems bleiben. Die Bahn unter dem Zeiger wird weiterhin kräftig.
   In der Himmelsansicht ändert sich nichts.
5. **Namen:** Ab einer sichtbaren Scheibe steht der Name unter ihrem Rand, sonst wie bisher daneben.
   Trefferflächen und Überlappungsregel folgen der neuen Lage.
6. **Bedienelemente:** schmale dunkle Bildlaufleisten (`scrollbar-color` und WebKit-Regeln), eigene Regler
   und Kästchen, sichtbarer Tastaturfokus.
7. **Startdatum heute:** Ohne gespeicherte Sitzung beginnt die App mit der aktuellen Zeit, auch bei lesbaren
   Links ohne Datum (`#body=saturn`, `#lang=en`, `ui=off`); „Zurücksetzen“ ebenso. Nur ein `p=` ohne Zeitangabe
   bedeutet weiterhin J2000, damit alte Links ihr Bild behalten. `DEFAULT_STATE.time.jd` bleibt deshalb J2000.

## 5. Etappe 2: Planeten

Leitsatz: Die Rechnung bleibt echt, die Darstellung darf überhöhen, und die Texte sagen das.

1. **Nachtseite:** Der Standard von `nightFill` sinkt; Ziel ist der Ozean der Erd-Nachtseite bei 10–16 von
   255. Umrisse bleiben erkennbar. Alle Kinoszenen werden vorher und nachher verglichen; lebt eine Szene von
   der Nachtseite (etwa „Von Neptun zur fernen Sonne“), darf sie einen eigenen Wert tragen. Gespeicherte
   abweichende Werte bleiben gültig. Es bleibt bei einem Wert für alle Körper und die Ringe. Sind Umrisse dunkler
   Monde damit nicht mehr erkennbar, hat ihre Erkennbarkeit Vorrang; dann wird nur die Erde in ihrem Shader
   dunkler.
2. **Atmosphären:** Erde, Venus, Mars und Titan erhalten einen Schimmer am Rand aus einer etwas größeren
   Hülle. Er folgt dem Sonnenlicht und verschwindet auf der Nachtseite. Farbe und Höhe je Körper stehen in
   `data/bodies`; die Höhe ist überhöht und als solche kommentiert. Der Schimmer darf Planeten im
   Bloom-Durchgang nicht verfälschen und Trefferflächen nicht vergrößern.
3. **Wolken (Erde):** als zweite Textur im Oberflächen-Shader, nicht als eigene Kugel; Schatten, Finsternisse
   und Beleuchtung gelten so ohne Zusatz. Es ist ein Musterbild, kein Wetter des gezeigten Tages. Der neue
   Schalter `display.wolken` (Standard an) legt die Oberfläche frei.
4. **Stadtlichter (Erde):** nur auf der Nachtseite, weich am Terminator, zurückhaltend hell.
5. **Meeresglanz (Erde):** Spiegelung der Sonne auf Wasser, durch Wolken gedämpft. Reicht dafür keine freie
   Maske, wird sie beim Bauen aus der Tageskarte abgeleitet.

**Material:** Solar System Scope bietet Wolken und Nachtkarte an, aus derselben Quelle wie die übrigen
Karten; Alternative ist NASA (Blue/Black Marble). Lizenz, Quelle und Prüfsummen kommen in beide
`ASSETS`-Fassungen. Stufen und KTX2 wie bei den vorhandenen Texturen, Laden erst bei Annäherung an die Erde.
Bis zum ersten sichtbaren Bild darf dadurch nichts zusätzlich geladen werden.

**Texte:** `thema-modell` und jede Stelle, die Nachtseite, fehlende Atmosphäre oder die Zahl
`nightFill = 0,25` beschreibt (mindestens `objekt-eris`, `szene-ferne-sonne`), werden in beiden Sprachen
nachgeführt: ein Umsetzer, eine Fachprüfung, eine Nacharbeit.

## 6. Etappe 3: Bedienung „Bühne frei“

```
┌──────────────────────────────────────────────────────┐
│ Orrery  [ Körper suchen … ]               DE   ⤴   ? │
│ ◉ Körper                              ┌────────────┐ │
│ ▶ Kino                                │ Saturn     │ │
│ ◐ Ereignisse                          │ Fakten     │ │
│ ⌖ Kamera             ( Szene )        │ Text …     │ │
│ ☼ Darstellung                         │ Quellen ▸  │ │
│                                       └────────────┘ │
│   ◂◂   ⏸   ▸▸   22.12.2026 12:00   ──●──  1 Tag/s  Jetzt │
└──────────────────────────────────────────────────────┘
```

### 6.1 Verbleib der heutigen Funktionen

| Heute | Künftig |
|---|---|
| Himmelskörper | Werkzeug „Körper“; das Suchfeld oben öffnet es und filtert |
| Zeit | Zeitleiste unten; Datumsfeld öffnet sich beim Klick auf das Datum |
| Maßstab | „Darstellung“, erster Abschnitt: drei Vorgaben; Regler unter „Feineinstellung“ |
| Kino, Musik | Werkzeug „Kino“: Start, nächste Szene, Szenenliste; Startwert, Mischen, Musik unter „Mehr“ |
| Kamera | Werkzeug „Kamera“; in der Himmelsansicht dort auch Lupe und Bildwinkel |
| Darstellung | Werkzeug „Darstellung“: Schalter sichtbar, vier Lichtregler unter „Feineinstellung“ |
| Ansichten, Link, Einbetten, Zurücksetzen, Sitzung merken | Menü „⤴“ oben rechts |
| Ereignisse | Werkzeug „Ereignisse“ öffnet die vorhandene Karte |
| Info und Hilfe, Tastenkürzel | „?“ oben rechts |
| Sprache | Schalter oben rechts |

### 6.2 Verhalten

- **Ein Werkzeug zur Zeit:** Ein zweiter Klick, Esc oder × schließt es. Der Zustand ist flüchtig wie heute
  `ui/bogen.ts` und kommt weder in Sitzung noch Link.
- **Symbole mit Beschriftung:** Am Desktop steht das Wort dauerhaft neben dem Symbol. Reine Rätselsymbole
  gibt es nicht.
- **Infopanel:** Ohne ausdrückliche Wahl ist es zu, solange die Startansicht gilt, und öffnet sich, sobald ein
  Körper oder Thema gewählt wird; im Kino bleibt es zu. Wer es selbst öffnet oder schließt, dessen Wahl gilt
  (`ui.panels.info`, wie heute). Quellen stehen zugeklappt unter dem Text statt in einem zweiten Fenster mit
  eigener Bildlaufleiste. Ein Verweis auf eine Quelle klappt sie auf.
- **Bildmitte:** Öffnet sich das Infopanel, rückt das Ziel in die Mitte der freien Fläche; Klicktreffer und
  Namen bleiben dabei deckungsgleich mit dem Bild.
- **Suche:** filtert Körper nach Namen der aktuellen Sprache, Eingabetaste fliegt zum ersten Treffer.
- **Zeitleiste:** Der Geschwindigkeitsregler bleibt logarithmisch. „Rückwärts“ kehrt die Richtung um.
  Bei laufendem Kino oder Ereignis zeigt sie dessen Zustand und den Knopf zum Beenden.
- **Tastatur:** Alle vorhandenen Kürzel bleiben. Schaltflächen nennen ihr Kürzel im Tooltip.
- **Präsentation und iframe:** `ui.hidden`, `ui=off`, Minileiste, Knopf „orrery3d.de ↗“ und Ausblenden im
  Kino bleiben, wie sie sind.

### 6.3 Handy

Im Kompaktmodus liegen die Werkzeuge als Leiste am unteren Rand, darüber eine schmale Zeitzeile
(Pause, Datum, Geschwindigkeit). Ein Werkzeug oder der Infotext öffnet sich wie heute als Bogen, im
Querformat von links. Die Auswahl eines Körpers öffnet am Handy keinen Bogen von selbst; sein Name erscheint
über der Zeitzeile und öffnet den Text beim Antippen. Bedienziele mindestens 44 × 44 px.

### 6.4 Stil

Farben, Abstände, Radien und Schriftgrößen stehen einmal als Tailwind-Variablen (`@theme`) in `index.css`;
Einzelwerte in den Komponenten entfallen. Neutrales Nachtblau als Grund, ein warmer Sonnenton als einzige
Akzentfarbe für Aktives, im Infopanel ein feiner Streifen in der Farbe des Körpers. Zahlen mit fester
Ziffernbreite. Symbole als eigene SVG in einer Datei. Schrift bleibt die des Systems: keine Ladezeit, keine
Lizenz, keine fremden Server. Kontrast für Text mindestens 4,5 : 1. Übergänge kurz, bei
`prefers-reduced-motion` aus.

**Zuerst ein Klickmodell:** Vor dem Umbau entsteht eine statische Seite mit Desktop- und Handyansicht. Jens
nimmt daran Farbe, Aufteilung und Symbole ab. Erst danach beginnt der Umbau.

## 7. Etappe 4: Erster Eindruck

1. **Demo (Jens, 22.12.2026):** Direkt nach dem Start und bei Inaktivität läuft eine fließende Kamerafahrt ohne
   Bedienoberfläche. Sie ersetzt die ursprünglich geplante kurze Fahrt von der Erde zur Startansicht.
   - **Fahrt:** endlos und ohne Schnitt. Je Station ein langsamer Bogen, dazwischen ein Flug, der herauszieht,
     hinüberschwebt und eintaucht. Stationen: Sonnenaufgang über der Nachtseite der Erde, Mars, Jupiter, dicht über
     Saturns Ringebene, Neptun, das ganze System. Namen und Marker sind aus, Bahnlinien blenden nur in der
     Systemschau weich ein. Gerechnet wird mit echten Positionen; die Zeit läuft ab heute.
   - **Beenden:** Klick, Tippen, Taste oder Mausrad. Die erste Eingabe weckt nur, sie löst nichts aus. Eine reine
     Mausbewegung beendet nicht, sie zeigt den Hinweis „Klicken oder Taste drücken, um selbst zu steuern“.
   - **Danach:** Nach dem Start übernimmt der Nutzer an der gezeigten Stelle; gab es eine gemerkte Sitzung, gleitet
     die Kamera zu deren Ansicht. Nach einer Demo aus Ruhe gleitet sie zur vorherigen Ansicht zurück, auch Datum,
     Tempo und Pause stehen wieder wie zuvor.
   - **Ruhe:** nach zwei Minuten ohne Eingabe, mit offenem Infotext nach fünf. Nicht, solange Kino oder Ereignis
     läuft, eine Karte offen ist, jemand tippt oder die Seite im Hintergrund liegt. Abschaltbar unter
     „Kino → Mehr“, gespeichert in der vorhandenen Sitzung.
   - **Keine Demo** bei Links, im iframe, mit `ui=off` und bei `prefers-reduced-motion`.
   - **Akku:** Die Demo hält den Bildschirm nicht wach; das bleibt dem Kino vorbehalten.
   - **Laden:** Der Start bleibt dunkel, bis die Erde bereit ist, höchstens einige Sekunden; die Karten der nächsten
     Station laden während des Flugs.
2. **Hinweis statt Karte:** Nach dem Aufwachen steht für einige Sekunden eine Zeile wie „Ziehen dreht, Mausrad zoomt,
   Klick auf einen Körper fliegt hin“ (am Handy entsprechend). Die Info-Karte öffnet sich nicht mehr von selbst und
   bleibt unter „?“. „Schon gesehen“ nutzt den vorhandenen Schlüssel `orrery.infokarte.gesehen.v1`.

Die Ereignisansicht der Sonnenfinsternisse wird danach mit eigenem Entwurf neu gestaltet. Sie übernimmt
Wolken, Atmosphäre und Nachtseite aus Etappe 2.

## 8. Randbedingungen

- Schichten `ui → store → render → sim` bleiben; `sim/` ändert sich nicht.
- Alte Links, Sitzungen und Ansichten bleiben lesbar. Felder, die niemand mehr nutzt (`ui.leiste`, alte
  Schlüssel in `ui.panels`), bleiben im Prüfer erlaubt.
- Kein neuer Browser-Speicher, keine fremden Server, keine neuen Berechtigungen. Die Datenschutzerklärung
  bleibt damit gültig; jede Etappe prüft das.
- Prüfgerät 2560×1440 bei 59 Hz: Nahansicht der Erde und Systemschau halten nach jeder Etappe die Bildrate.
- Sichtprüfung mit Pixelwerten, immer auch mit Standardeinstellungen; Handprüfung am Desktop und A55.
- Je Etappe eigener Plan, Abnahmeprotokoll und Freigabe. Merge, Push, Tag und Deploy nur nach Jens' Ja.
- Der Branch baut auf `finsternisse` auf. Eine Veröffentlichung enthält damit auch die Finsternisse (entschieden,
  siehe §10).
- Das Promo-Video zeigt die bisherige Oberfläche. Etappen 1 und 2 ändern das Bild, Etappe 3 die Bedienung.

## 9. Freiheit der Umsetzung

Genaue Schwellen (Bahnen, Namen), Farbwerte, Symbolformen, Shader-Aufbau, Komponentenschnitt und Reihenfolge
der Aufgaben innerhalb einer Etappe, solange die Ziele aus §1 und die Vorgaben oben gelten.

## 10. Entscheidungen (Jens, 22.12.2026)

1. Entwurf freigegeben.
2. Gestaltung und Finsternisse gehen gemeinsam live. Der Branch `gestaltung` bleibt auf `finsternisse`.
3. Titan behält die graue Infrarotkarte mit orangem Saum.
4. Das Promo-Video wird mit dem neuen Bild neu aufgenommen.
5. Vorschaubilder (`docs/bilder`, Linkvorschau, jensfricke.com) werden vor der Veröffentlichung erneuert.
6. Demo ohne Oberfläche direkt nach dem Start und bei Inaktivität (§7); Einzelheiten nach Abnahme des Klickmodells.
7. Klickmodell und Demo abgenommen (22.12.2026). Dabei festgelegt:
   - „Ereignisse“ ist ein Werkzeug wie die übrigen und keine eigene Karte (abweichend von §6.1).
   - Die Kamera kommt an einem neu gewählten Körper auf der beleuchteten Seite an.
   - Die Bildmitte liegt in der Mitte der wirklich freien Fläche.
