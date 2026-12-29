# Orrery

[English](README.md) | **Deutsch**

Interaktive 3D-Simulation des Sonnensystems im Browser, mit Erläuterungstexten in drei
Niveaustufen und einer belegten wissenschaftlichen Grundlage.

**Live: <https://orrery3d.de>**

![Animierte Ansicht von Saturn mit dem Schatten des Planeten auf den Ringen, dargestellt von Orrery](docs/bilder/orrery-saturn.webp)

Ein Orrery ist ein mechanisches Modell der Planetenbewegung, benannt nach dem Earl of Orrery,
für den 1704 eines der ersten gebaut wurde. Dieses hier ist digital: Es rechnet mit
veröffentlichten Bahnelementen und Reihenentwicklungen, und seine Positionen sind gegen JPL Horizons getestet. Die
Simulation rechnet immer physikalisch korrekt; nur die Darstellung darf Größen und
Helligkeiten überhöhen, damit kleine und ferne Körper sichtbar bleiben. Wie stark sie
überhöht, ist eine Einstellung am Regler, kein fester Kompromiss.

## Datenquellen

| Datensatz | Quelle | Gültigkeit/Genauigkeit |
|---|---|---|
| Planetenbahnen | JPL Approximate Positions, linear fortgeschrieben (alle Planeten außer der Erde) | Geprüft 1800 bis 2050; nominelle Längenfehler 15″ bis 600″ |
| Erde | Gekürzte VSOP87D nach Meeus, Anhang III (Erdmittelpunkt) | Höchstens 295 km (rund 0,4″) von JPL Horizons entfernt, 1900 bis 2044 |
| Monde | Erdmond nach Meeus, Kapitel 47 (gekürztes ELP-2000/82); übrige Monde: mittlere Bahnelemente (JPL SSD) | Mond auf 8,25″ an JPL Horizons (2000 bis 2050); für die übrigen Monde keine eigens geführte Laplace-Ebene |
| Zwergplaneten und Pluto-System | Oskulierende Elemente, JPL Small-Body Database | Pluto weicht von DE441 um bis zu 1,4° ab (1800) |
| Rotation und Pole | Feste Rektaszension/Deklination, überwiegend der seit 2015 amtliche Pol (Archinal et al. 2018); Mars behält den Pol von 2009, Uranus/Neptun die Voyager-2-Perioden (1986/1989); Erdrotation aus der Sternzeit (Meeus) um den Pol des Datums | Pole fest bei J2000 (außer der Erde: Präzession nach Meeus, ohne Nutation und Polbewegung), keine periodischen Glieder; Subsolarpunkt auf 0,0025° an JPL Horizons (2000 bis 2034) |
| Zeitskalen | Uhr zeigt UTC an; die Bahnen rechnen in TT über ΔT (Espenak und Meeus) | Gültig Jahr 1 bis 9999; ΔT für 2026 rund 6 s über dem Messwert; TDB ≈ TT (unter 2 ms); Erdrotation in UT1 ≈ UTC (unter 0,9 s) |
| Mond- und Sonnenfinsternisse | Werden gerechnet, nicht aus Tabellen entnommen, mit Lichtlaufzeit zwischen Schattenwerfer und Empfänger; geprüft gegen den NASA-Katalog (Espenak) | Mond: im Abgleich 1951 bis 2050 alle 143 Kernschattenfinsternisse gefunden (im Mittel +0,02 min, höchstens 0,24 min), im Test 48 Fälle 1960 bis 2030; Sonne: 8 Fälle 1999 bis 2030, Zeit auf 0,23 min, Ort auf 0,7 bis 5,2 km; der gezeichnete Schatten weicht bis rund 20 km ab |
| Sternkatalog | HYG-Datenbank (Astronexus), Version 4.1, CC BY-SA 4.0 | 5070 Sterne bis Helligkeit 6,0 |
| Milchstraße | NASA SVS „Deep Star Maps 2020“, aus Gaia DR2 | SVS gemeinfrei; Gaia-Anteil CC BY-NC 3.0 IGO |
| Texturen | Solar System Scope (CC BY 4.0) und NASA/USGS Astrogeology (gemeinfrei) | 14 CC-BY-Karten und eine Zusatzkarte der Erde (Wolken, Stadtlichter, Wasser; CC BY), 15 gemeinfreie Karten |
| Prüfung gegen JPL Horizons | JPL-Horizons-Vektortafel; verglichen werden 8 Planeten und 5 Zwergplaneten, 5 Zeitpunkte 1850–2040 (65 Punkte); der Erdmittelpunkt zusätzlich an 25 Zeitpunkten 1900–2044 | Toleranz bei den Planeten 500 bis 9 000 000 km |

Das Thema *Grenzen des Modells* in der App beschreibt die Vereinfachungen des Modells und
beziffert sie, wo möglich; Einzelheiten außerdem in [`ASSETS.de.md`](ASSETS.de.md) und
[`docs/belege/hochschule/`](docs/belege/hochschule/).

## Lehrinhalt

Jeder Körper, jede Kinoszene und jedes Thema hat einen Erläuterungstext in drei Stufen, auf
Deutsch und Englisch. Stufe und Sprache lassen sich in der App jederzeit umschalten.

| Stufe | Art der Texte | Daten daneben | Texte |
|---|---|---|---|
| Grundschule | Kurze Texte in einfacher Sprache | Durchmesser, Umlaufzeit, Abstand zur Sonne jetzt | 64 |
| Gymnasium | Zahlen, physikalische Zusammenhänge, Verweise auf verwandte Themen | Dazu Masse, Rotationsperiode, Achsneigung, Exzentrizität, Bahngeschwindigkeit | 64 |
| Hochschule | Gesamte wissenschaftliche Grundlage: Formeln, Tabellen mit Unsicherheiten, Streitfragen mit beiden Seiten, Zitate | Dazu Bahnelemente zur Epoche J2000 samt Raten, Polrichtung, geometrische Albedo | 70 |

Die Texte behandeln 35 Körper (Sonne, acht Planeten, fünf Zwergplaneten, 21 Monde), 20
Kinoszenen und 9 übergreifende Themen wie Finsternisse, Ringsysteme, Achsneigung und
Kirkwood-Lücken. Die Hochschulstufe ergänzt sechs Fachthemen: Gezeiten, Bahnresonanzen,
Bezugssysteme und Zeitskalen, innerer Aufbau, Photometrie und die Entstehung des
Sonnensystems.

Die Texte der Stufen Grundschule und Gymnasium zu den 35 Körpern und 9 übergreifenden Themen
lassen sich auch ohne Simulation lesen, auf statischen Seiten mit Links in die passende Ansicht:
<https://orrery3d.de/wissen/de/>. Dort lassen sie sich auch anhören, gesprochen von einer
Computerstimme. Ein Video von einer Minute stellt die Seiten vor: <https://youtu.be/_EeWsmE-mjs>.

Ein eigenes Thema, *Grenzen des Modells*, benennt, was Orrery vereinfacht, und beziffert die
Fehler, die daraus folgen, etwa bei der Zeitskala der Bahnrechnung oder den Rotationsmodellen
der Planeten.

## Quellen und Literatur

- **92 Quellenkarten** verbinden die Texte mit öffentlichem Referenzmaterial: NASA (50),
  Wikipedia (23), JPL (11), ESA (4), IAU (1) und drei weitere. Sie öffnen in einem neuen Tab
  und werden nie eingebettet.
- **763 Fachpublikationen** bilden den Literaturkatalog der Hochschultexte, 737 davon mit DOI.
  Jeder Eintrag wird automatisch gegen Crossref oder arXiv geprüft
  (`npm run literatur:pruefen`).
- **70 Belegdateien** in [`docs/belege/hochschule/`](docs/belege/hochschule/) halten für jeden
  Hochschultext jede Aussage mit Wert, Beleg, Fundstelle und Prüfung fest.

## Funktionen

- Sonne, Planeten, Zwergplaneten und Monde mit den Ringen von Saturn und Uranus,
  Asteroidengürtel mit Kirkwood-Lücken, Kuipergürtel, Sternkatalog und die Milchstraße in
  ihrer wahren Lage.
- Schatten: Mondschatten auf Planeten, Ringschatten, Blutmond; die Kinoszene *Mondfinsternis*
  springt zur nächsten echten Finsternis.
- Finsternisse: alle Sonnenfinsternisse, vom Boden am besten Ort (totale mit Diamantring und Korona) oder aus dem All
  (Halbschattengebiet auf der Erde, bei zentralen auch die Zentrallinie), und die
  totalen und partiellen Mondfinsternisse 2026–2035 im Werkzeug *Ereignisse* (Taste K) mit
  Zeitraffer-Ablauf und einer Webseite unter <https://orrery3d.de/ereignisse/>; Links wie
  `https://orrery3d.de/#event=sofi-2027-08-02`.
- Blick von der Erde: der Himmel aus dem Erdmittelpunkt (Taste G) mit den Planetenspuren eines Jahres,
  Ekliptik und Himmelsäquator; der Bildwinkel wirkt als Zoom, die Kinoszene *Marsschleife* zeigt die
  Rückläufigkeit.
- Zeitsteuerung vom 1. Januar des Jahres 1 bis zum 31. Dezember 9999: Pause, Tempo,
  Rückwärtslauf, Datumssprung.
- Getrennte Maßstabsregler für Größe und Abstand.
- Kino-Modus: Vollbild, automatische Kamerafahrten durch 24 kuratierte Szenen, auch zu Himmelsereignissen 2027 und zu Galileis Entdeckung der Jupitermonde.
- Demo: direkt nach dem Start und nach zwei Minuten ohne Eingabe läuft eine Kamerafahrt ohne Oberfläche;
  Klick, Tippen oder Taste geben die Steuerung zurück.
- Installierbare Web-App; läuft auf dem Handy, mit Tastatur, Maus und Controller.
- Teilbare Links zu jedem Datum und Körper, etwa `https://orrery3d.de/#date=1990-05-17&body=mars`;
  „Link kopieren“ im Menü „Teilen und speichern“ kopiert die genaue Ansicht.
- Einbettbar per iframe in fremde Seiten („Einbetten“ im Menü „Teilen und speichern“ kopiert den Code); `ui=off` startet ohne
  Oberfläche, etwa für Präsentationen am Beamer: `https://orrery3d.de/#scene=mondfinsternis&ui=off`.

## Wie es entstand

Orrery entstand in 15 Kalendertagen, vom ersten Prompt bis zur eigenen Domain — gebaut mit
einem KI-Coding-Assistenten, einem nicht deterministisch arbeitenden Werkzeug. Leitmotiv war,
mit diesem Werkzeug trotzdem eine deterministische, überprüfbare Anwendung zu bauen: Tests,
Zahlen und Pixelmessung statt Eindruck. Wie das im Einzelnen ablief, mit allen Zahlen und
Commit-Kürzeln, erzählen der [Überblick](docs/entstehung.de.md) und die ausführliche
[Chronik](docs/chronik.de.md). Beide gibt es auch als Webseiten unter
<https://orrery3d.de/doku/making-of/de/>.

## Lizenz

Code steht unter MIT ([`LICENSE`](LICENSE)), eigene Texte und Bilder unter CC BY-SA 4.0
([`LICENSE-TEXTE.md`](LICENSE-TEXTE.md)). Texturen und die Karte der Milchstraße unterliegen
den in [`ASSETS.de.md`](ASSETS.de.md) genannten Lizenzen (überwiegend CC BY 4.0; die
Milchstraßenkarte enthält Gaia-Daten unter CC BY-NC 3.0 IGO).

Entwicklung, Veröffentlichung, eigene Musik und Aufbau des Codes:
[`docs/entwicklung.md`](docs/entwicklung.md).
