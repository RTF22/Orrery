# Gestaltung, Etappe 2: Fundliste der nachzuführenden Aussagen

Stand 22.12.2026, Branch `gestaltung`. Betroffen durch:
**a** dunklere Nachtseite (`display.nightFill` kleiner als 0,25), **b** Atmosphärenschimmer (Erde, Venus, Mars,
Titan), **c** Erde mit Wolken, Stadtlichtern und Meeresglanz, **d** Namen verdeckter Körper ausgeblendet.

Textpfade sind relativ zu `src/data/texte/{de,en}/`, Zeilen als de / en. Belegstellen stehen in
`docs/belege/hochschule/` (Nummer der Belegzeile, Z = Dateizeile).

## Hochschultexte

| Datei | Zeile de / en | Heutige Aussage (gekürzt) | durch | Status | Beleg |
|---|---|---|---|---|---|
| hochschule/thema-modell.md | 195–197 / 184–186 | „Ein Fülllicht, im Standard ein Viertel des Tagniveaus, hellt sie mit derselben Textur … auf“; Nachtseite nie ganz schwarz | a, c | sicher falsch (Zahl); Stadtlichter fehlen | thema-modell Nr. 55 (Z. 59) |
| hochschule/thema-modell.md | 188–195 / 176–183 | Streumodell samt „kleinem ungefärbtem Glanz“; Erdkugel 0,278 und 0,415 | c | prüfen (Wolken, Meeresglanz) | thema-modell Nr. 48, 49 (Z. 52, 53) |
| hochschule/thema-photometrie.md | 324–330 / 315–320 | „Die Erdkarte hat das Mittel 0,134 und wird mit 3,24 multipliziert“; mittlere Reflexion = Albedo; nach Leuchtdichte 0,116 | c | prüfen (Anteil der Wolken am Mittel) | thema-photometrie Nr. 108 (Z. 122) |
| hochschule/thema-photometrie.md | 332–338 / 323–332 | Glanz ungefärbt; Erde 0,278/0,415; „Wolken und Streuung in Atmosphären fehlen; die Erdkarte ist wolkenlos“ | b, c | sicher falsch (letzter Satz); Zahlen prüfen | Nr. 112–114 (Z. 126–128) |
| hochschule/thema-photometrie.md | 339–344 / 333–338 | Füllung „ein Viertel“; Scheibenmittel 0,890 p; 55 % bei 90°, 90 % bei 135° | a | sicher falsch | Nr. 115 (Z. 129) |
| hochschule/thema-photometrie.md | 355–357 / 348–350 | „mit der Füllung, also 1,25, bei 233“; subsolar 112 bzw. 232 von 255 (226 ohne Füllung bleibt) | a | sicher falsch | Nr. 122 (Z. 136) |
| hochschule/thema-ringe.md | 282–285 / 274–276 | „Nachtseite 0,25 … Direktlicht 53 % gegen 47 % Nachtseitenfüllung … Streuung bis 44 %“ | a | sicher falsch | thema-ringe Nr. 68 (Z. 99) |
| hochschule/objekt-earth.md | 286–289 / 283–286 | „Tageskarte wolkenlos … die Helligkeit der Wolken liegt so auf Land und Meer“; Faktor 3,2 | c | sicher falsch | objekt-earth Nr. 104, 105, 114 (Z. 116, 117, 126) |
| hochschule/objekt-earth.md | 289–293 / 286–289 | Kugel „ohne Glanz und Fülllicht“ 0,278/0,415; „Wolken und Atmosphäre fehlen“ | b, c | sicher falsch (letzter Satz); Zahlen prüfen | Nr. 115 (Z. 127) |
| hochschule/objekt-eris.md | 214–216 / 202–204 | „`nightFill = 0,25` … Nachtniveau rund 1,6 %“ | a | sicher falsch | objekt-eris Nr. 45 (Z. 100) |
| hochschule/objekt-mars.md | 279–281 / 267–269 | voll beleuchtet „mit Füllung 0,890 · 0,170 = 0,151“ | a | sicher falsch | objekt-mars Nr. 43 (Z. 80) |
| hochschule/objekt-mars.md | 282–283 / 270–271 | „eine Atmosphäre stellt Orrery ohnehin nicht dar“ | b | sicher falsch | Nr. 44 (Z. 81) |
| hochschule/objekt-mercury.md | 254–255 / 246–247 | „mit Füllung 0,890 · 0,142 = 0,126“ | a | sicher falsch | objekt-mercury Nr. 43 (Z. 65) |
| hochschule/objekt-venus.md | 301–304 / 288–290 | „mit Füllung 0,890 · 0,689 = 0,613“ | a | sicher falsch | objekt-venus Nr. 57 (Z. 82) |
| hochschule/objekt-venus.md | 311–313 / 298–299 | „Weder Atmosphäre noch Streulicht … `render/bodies.ts` kennt für keinen Körper eine eigene Atmosphärenschicht“ | b | sicher falsch | Nr. 60 (Z. 85) |
| hochschule/objekt-titan.md | 297–301 / 282–286 | „Renderer kennt keine Atmosphären- oder Dunstschicht … ohne Streulicht, Dunstglühen am Rand … Damit fehlt gerade jene Eigenschaft“ | b | sicher falsch | objekt-titan Nr. 62 (Z. 127) |
| hochschule/objekt-triton.md | 268–269 / 257–258 | „Orrerys Renderer kennt keine Atmosphären, keinen Dunst und keine Geysire“ | b | sicher falsch (allgemein formuliert; für Triton selbst bleibt es) | objekt-triton Nr. 45 (Z. 82) |
| hochschule/objekt-rhea.md | 205–206 / 198 | „Renderer kennt weder Ringe um Monde noch Atmosphären oder Exosphären“ | b | sicher falsch (allgemein formuliert) | objekt-rhea Nr. 40 (Z. 70) |
| hochschule/szene-titan-dunst.md | 66–70 / 64–68 | „Keine Atmosphäre im Renderer … kein Randleuchten … Titan als Kugel nicht“ | b | sicher falsch | szene-titan-dunst Nr. 18 (Z. 33) |
| hochschule/szene-titan-dunst.md | 3–5 / 3–5 | „zeigt ihn genau so, wie ihn jede Kamera im sichtbaren Licht zeigen würde: als einheitlich orange Kugel“ | b | prüfen (gezeigt wird die Oberflächenkarte mit Schimmer; schon heute schief) | – |
| hochschule/szene-erdaufgang.md | 82–86 / 82–86 | „Keine Atmosphäre, keine Wolken: Die einzige Erdtextur ist eine Albedokarte … eine Wolken- oder Atmosphärenschicht … gibt es nicht“ | b, c | sicher falsch (Dämmerungsfarben, Refraktion, Luftleuchten gesondert prüfen) | szene-erdaufgang Nr. 16 (Z. 47) |
| hochschule/szene-erdaufgang.md | 86–88 / 86–88 | Terminator: Lambert mal 1−F plus Fülllicht, „standardmäßig ein Viertel des Tagniveaus“ | a, b, c | sicher falsch | Nr. 16 (Z. 47) |
| hochschule/szene-erdaufgang.md | 102–107 / 102–107 | „die Nachtseite trägt nur das Fülllicht, ein Viertel des Tagniveaus“ | a, c | sicher falsch (auch Stadtlichter) | Nr. 25 (Z. 56) |
| hochschule/szene-ferne-sonne.md | 5–7 / 5–7 | „im Bild hellt das Fülllicht … Neptuns Nachtseite grau auf“ | a | prüfen (je nach neuem Wert oder eigenem Szenenwert) | – |
| hochschule/szene-ferne-sonne.md | 76–81 / 75–80 | „nightFill = 0,25 … ein Viertel des Tagniveaus … graue Scheibe (Median rund 153 von 255)“ | a | sicher falsch, außer die Szene erhält eigens 0,25 | szene-ferne-sonne Nr. 15 (Z. 37) |
| hochschule/szene-mondfinsternis.md | 59–60 / 59–60 | im Kernschatten nur das Fülllicht „(Standard: ein Viertel des Tagniveaus)“ | a | sicher falsch | szene-mondfinsternis Nr. 27 (Z. 45) |
| hochschule/szene-mondfinsternis.md | 61–62 / 61–62 | Leuchtdichte der Scheibenmitte sinkt „um 2,4 bis 2,6 Größenklassen“ | a | sicher falsch (neu rechnen) | Nr. 29 (Z. 47) |

## Gymnasial- und Grundschultexte

| Datei | Zeile de / en | Heutige Aussage (gekürzt) | durch | Status | Beleg |
|---|---|---|---|---|---|
| gymnasium/szene-erdaufgang.md | 15–16 / 15–16 | „die Simulation zeigt die Erde ohne Atmosphäre und ohne Wolken“ | b, c | sicher falsch | – |
| gymnasium/szene-titan-dunst.md | 13–15 / 13–15 | „die Dunsthülle selbst zeichnet die Simulation nicht“ | b | sicher falsch | – |
| grundschule/szene-titan-dunst.md | 5–6 / 5–6 | „Die Karte in dieser Szene … durch den Dunst hindurchschauen“ | b | prüfen (Aussage bleibt, neuer Randschimmer unerwähnt) | – |
| grundschule/szene-ferne-sonne.md | 5 / 5 | „die Simulation hellt die dunkle Seite trotzdem etwas auf“ | a | prüfen (bleibt richtig, solange die Aufhellung sichtbar ist) | – |

## Übrige Dateien

| Datei | Zeile | Heutige Aussage (gekürzt) | durch | Status | Beleg |
|---|---|---|---|---|---|
| src/data/scenes.ts | 147–151 | Kommentar `ferne-sonne`: Fülllicht hebt „auf ein Viertel des Tagniveaus“ | a | sicher falsch | – |
| README.md, README.de.md | 32 | „14 CC BY maps, 15 public-domain maps“ / „14 CC-BY-Karten, 15 gemeinfreie Karten“ | c | prüfen (neue Wolken- und Nachtkarte, ggf. Maske) | – |
| ASSETS.md, ASSETS.de.md | 13 | „All ten albedo textures …“ / „Alle zehn Albedo-Texturen …“ von Solar System Scope | c | prüfen (neue Karten sind keine Albedokarten; Tabelle, Prüfsummen ergänzen) | – |
| ASSETS.md / ASSETS.de.md | 306 / 310 (Stufentabelle danach) | „All 29 albedo maps …“ / „Alle 29 Albedokarten …“ als KTX2-Stufen; Pfadmuster `albedo-<breite>.ktx2` | c | prüfen (um die neuen Karten ergänzen) | – |

## Geprüft, nicht betroffen

- **d:** Keine Aussage gefunden. Die Stellen zu Namen/Labels (`objekt-triton`, `szene-iapetus-schief`,
  `szene-systemblick`, `szene-marsschleife`, Kommentare in `scenes.ts`) betreffen Größenschwellen, nicht Verdeckung.
  In `szene-marsschleife` bei der Sichtprüfung beachten, dass Mars hinter der Sonne seinen Namen verlieren kann.
- `objekt-neptune`, `objekt-uranus`, `objekt-pluto`, `szene-uranus-gekippt`, `szene-pluto-charon` („keine
  Atmosphäre“ für diese Körper) bleiben richtig.
- `objekt-enceladus`, `objekt-oberon`, `szene-enceladus-hell` rechnen ausdrücklich ohne Füllung.
- `thema-finsternis`, `szene-galileisches-schattenspiel`, `objekt-saturn`, `szene-phobos-tiefflug` nennen die
  Füllung ohne Zahl.
- `docs/entwicklung.md`, `src/ui/i18n/`: keine betroffene Aussage.
