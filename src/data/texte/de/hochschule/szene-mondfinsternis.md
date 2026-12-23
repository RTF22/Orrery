# Szene: Mondfinsternis

Der Schatten der [Erde](objekt:earth) zieht über den vollen [Mond](objekt:moon); siehe auch
[Finsternisse](thema:finsternis).

## Was das Bild zeigt

Zu Beginn springt Orrery zur nächsten totalen Mondfinsternis nach der eingestellten Zeit;
partielle Finsternisse und Halbschattenfinsternisse übergeht die Suche. Die Uhr steht dann ein Zehntel der Dauer vom ersten
zum letzten Kernschattenkontakt (U1 bis U4) vor U1. Der Sollwert des Zeitraffers, 0,0035 Tage je
Sekunde, ergäbe in den 45 s 3,78 h (siehe Zeitraffer unten).

Die Kamera steht vier Mondradien vor dem Mondmittelpunkt in Richtung Erde, um 8° in ekliptikaler
Breite versetzt und mit 0,4° je Sekunde in Länge wandernd, und blickt auf die beleuchtete
Vollmondseite. Je Abspielen streuen Abstand (Faktor 0,8 bis 1,3), Breite (±6°) und Länge (±20°).
Ohne Streuung erscheint der Mond unter $2 \arcsin(1/4) = 29{,}0^\circ$ bei 50° senkrechtem
Bildwinkel. Die Erde misst von der Kamera aus 1,8° bis 2,1° und steht nach dem Einschwenken mehr
als 138° von der Blickrichtung entfernt, außerhalb des Bildes.

## Hintergrund

Für eine kugelförmige Erde ohne Atmosphäre haben Kern- und Halbschatten im Mondabstand $d$ bei
Sonnenabstand $D$ näherungsweise die Radien

$$r_\mathrm{u} = R_\oplus - d\,\frac{R_\odot - R_\oplus}{D}, \quad r_\mathrm{p} = R_\oplus + d\,\frac{R_\odot + R_\oplus}{D}$$

im mittleren Mondabstand des Datensatzes, 384 467 km, und bei 1 AE also 4599 km und 8175 km; der
Kernschatten ist 2,65-mal so breit wie der Mond.

Beobachtet ist er größer. Chauvenet vergrößerte die Winkelradien beider Schatten um 1/50, Danjon
setzte eine undurchsichtige Schicht von 75 km auf den Erdradius (rund 1/85). Der NASA-Kanon folgt
Danjon, führt aber Kraterzeiten von 1972 bis 1982 an, die etwa 2 % stützen
([Espenak und Meeus 2009](literatur:espenak-2009)). Eine Schicht der Höhe $h$ vergrößert
$r_\mathrm{u}$ um $h\,(1 + d/D) \approx h$. Über 20 000 Kraterzeiten von 94 Finsternissen der
Jahre 1842 bis 2011 ergeben im Mittel 86,9 km Schichthöhe (Unsicherheit des Mittelwerts 0,2 km)
ohne Gang mit dem Mondabstand, die prozentuale Vergrößerung (Mittel 1,88 %) hängt dagegen etwas
von ihm ab. Herald und Sinnott empfehlen für Kontaktzeiten einen Ansatz nach Danjon mit 87 km
Schichthöhe über der abgeplatteten Erde; der Astronomical Almanac rechnete 2014 noch mit 1,02
([Herald und Sinnott 2014](literatur:herald-2014)).

Die Atmosphäre bricht Licht in den Kernschatten; tiefere, dichtere Schichten schwächen es stärker
und lenken es weiter nach innen, weshalb die Helligkeit meist zum Rand hin zunimmt
([Espenak und Meeus 2009](literatur:espenak-2009)). Rayleigh-Streuung schwächt kurze
Wellenlängen stärker: Bei wenig gestörter Stratosphäre erscheint der Mond meist kupfer- bis
tiefrot, bei trüber dunkler ([Guillet et al. 2023](literatur:guillet-2023)). Die [Danjon-Skala](thema:photometrie) für
totale Finsternisse reicht von L = 0, Mond fast unsichtbar, bis L = 4, sehr hell kupferrot oder
orange ([Espenak und Meeus 2009](literatur:espenak-2009)). Unter 46 von Guillet et al.
herangezogenen Finsternissen trat L = 0 nur bei einer optischen Dicke des stratosphärischen
Aerosols über etwa 0,1 auf ([Guillet et al. 2023](literatur:guillet-2023)).

## Modellgrenzen

- **Schatten:** Jeder Oberflächenpunkt erhält direktes Licht nach dem sichtbaren Teil der
  gleichmäßig hellen Sonnenscheibe hinter der Erdkugel, ohne Abplattung, Atmosphäre und
  Vergrößerung. Diese Verschattung wirkt nur bei eingeschaltetem Schalter „Schatten" und
  eingeblendeter Erde. Nur die Suche vergrößert den Kernschatten um 2 %. Der Erdschatten auf dem
  Mond ist um die Lichtlaufzeit von der Erde zum Mond (rund 1,3 s) verzögert gerechnet; die
  Körperpositionen selbst bleiben geometrisch.
- **Farbe:** Im Kernschatten bleibt nur das Fülllicht der Nachtseite, dort gegenüber dem Standard
  verdoppelt auf 0,24 des Tagniveaus und getönt mit dem festen Farbwert #ff9a5c, im Halbschatten
  anteilig zum verdeckten Teil der Sonnenscheibe. Verdopplung und Farbton sind gestaltet, damit das
  Kupferrot sichtbar bleibt. Die lineare Leuchtdichte der Scheibenmitte sinkt so je nach
  Einfallswinkel um 2,3 bis 2,5 Größenklassen, unabhängig von Finsternistiefe und Mondabstand.
  Am 30. Dezember 1963 erreichte der total verfinsterte Mond nur +4,1 mag
  ([Herald und Sinnott 2014](literatur:herald-2014)), knapp 17 Größenklassen unter dem
  [mittleren Vollmond](quelle:nssdc-moon).
- **Zeitpunkt:** Der Mond rechnet nach Meeus Kap. 47, die Erde nach VSOP87, die Bahnen laufen in
  Terrestrischer Zeit, und die Uhr zeigt UTC ([Finsternisse](thema:finsternis), Abschnitt „Im
  Modell"). Gegen den [NASA-Katalog](quelle:nasa-eclipse) findet die Suche 1951 bis 2050 alle 143
  Kernschattenfinsternisse (87 total, 56 partiell) mit der richtigen Art; die Maxima liegen im
  Mittel +0,02 min neben den Kanonzeiten und höchstens 0,24 min. Zwei Halbschattenfinsternisse,
  deren Kernschattengröße im Kanon knapp unter null liegt (3. März 1988, 29. September 2042),
  meldet die Suche als partiell, weil sie den Kernschatten um 2 % vergrößert.
- **Zeitraffer:** Er ist fest auf 0,0035 Tage je Sekunde voreingestellt und gilt ab dem ersten Bild
  der Szene; der Regler „Zeitablauf“ ändert ihn um den Faktor 1/8 bis 8. Er gilt unmittelbar nach
  dem Sprung; die Finsternis läuft deshalb bei jedem Vorgänger gleich ab. Ein höherer Faktor
  verkürzt sie, ein niedrigerer zeigt nur ihren Anfang.

*Stand: Dezember 2026*
