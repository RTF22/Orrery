# Finsternisse — Mondschatten auf der Erde und Ereignisliste

Entwurf vom 02.10.2026. Erster Teil von Thema 2 aus dem Brainstorming zur geozentrischen Sicht
(Ereignisse: Finsternisse, Missionen, Teleskopbilder). Missionen und Teleskopbilder folgen als eigene
Durchläufe mit eigenem Entwurf.

## 1. Ziel

Aus dem All sieht man, wie der Mondschatten über die sich drehende Erde zieht — an der richtigen Stelle
und zur richtigen Zeit. Hinter dem Kernschatten bleibt die Zentrallinie stehen. Einstieg ist eine
redaktionell gepflegte Liste aller Sonnen- und Mondfinsternisse 2026–2035, als Karte in der App und als
eigene Webseite `orrery3d.de/ereignisse/`. Jeder Eintrag ist ein Deep Link `#event=<kennung>` und
startet den Ablauf im Zeitraffer, der am Ende von selbst anhält. Anker ist die totale Sonnenfinsternis
am 02.08.2027 (Spanien, Nordafrika), für die die Marketingstrategie ein eigenes Feature vorsieht.

**Genauigkeitsziel** gegen Espenaks NASA-Kanon: Zeitpunkt der größten Finsternis ±2 min, Ort der
größten Finsternis ±50 km, Art (total, ringförmig, partiell) richtig.

## 2. Entscheidungen (Jens, 02.10.2026)

- **Finsternisse zuerst**, Missionen und Teleskopbilder später.
- **Kernbild: Schatten aus dem All.** Kern- und Halbschatten ziehen über die drehende Erde. Kein Blick
  vom Standort, kein Horizont (die Entscheidung der geozentrischen Sicht bleibt).
- **Weg A: selbst rechnen.** Genauerer Mond, Erde aus dem Erde-Mond-Schwerpunkt, Erdrotation und ΔT;
  der NASA-Kanon dient nur als Prüfmaßstab. Ein Katalog mit Besselschen Elementen scheidet aus, weil
  dann der dargestellte Mond bis zu 1° neben der Schattenachse stünde.
- **Fachgeprüfte Texte werden ausnahmsweise nachgeführt** (eigene Etappe 4), weil sie den alten Stand
  beschreiben (±4 h, fehlende Evektion, verdrehter Globus, UTC als TDB).
- **Zugang: Karte mit redaktioneller Ereignisliste**, ähnlich der Hilfe; Einträge springen per Deep
  Link in die Szene. **Dieselbe Liste als eigene Webseite**, damit eine Themenseite für Ereignisse
  entstehen kann.
- **Klick: Ablauf im Zeitraffer** (rund eine Minute), hält am Ende an.
- **Inhalt: alle Sonnenfinsternisse und alle totalen und partiellen Mondfinsternisse 2026–2035**, ohne
  Halbschattenfinsternisse des Mondes.
- **Zentrallinie mitzeichnen**: Die Spur der Schattenmitte bleibt hinter dem Kernschatten stehen.
- Etappen 1 und 2 (Rechnung) vor der Liste, Taste K, „nächste“ vom heutigen Datum aus, TT intern bei
  UTC-Uhr, Pol fest bei J2000 (Abschnitte 1–5 des Brainstormings bestätigt).

## 3. Ausgangslage

- `sim/finsternis.ts` sucht Mondfinsternisse mit einem mittleren Kepler-Mond (Meeus-Elemente mit
  säkularen Raten, `data/bodies/moon.ts`). Ohne Evektion und Variation liegt der Zeitpunkt bis ±4 h
  daneben, die Breite unter 0,3°. Für Sonnenfinsternisse reicht das nicht: 0,3° in Mondentfernung sind
  rund 2 000 km.
- Die Erde sitzt auf dem Erde-Mond-Schwerpunkt (JPL-Tafel), der Mond hängt mit `parent: 'earth'` daran.
- `rotationAt` (`sim/orbit.ts`) dreht die Erde mit der Sterntagsperiode ab `rotationAtEpochDeg: 0`; der
  Globus ist dadurch um rund 75–80° verdreht (Hochschultext Erde, Abschnitt Rotation).
- Die Uhr nimmt UTC als TDB (heute 69 s Versatz).
- Kern- und Halbschatten des Mondes auf der Erde zeichnet der vorhandene Shader schon
  (`render/shadows.ts`, `sonnenAnteil` mit GLSL-Zwilling, `waehleOkkluder`).
- Karten: gemeinsamer Rahmen `ui/karte/Kartendialog.tsx`, Info-Karte und Steuerungs-Karte als Muster.
- Deep Links werden nur beim Start gelesen (`store/deeplink.ts`, `app/main.tsx`); einen Haltepunkt
  „bis Zeit X laufen“ gibt es nicht.
- Seitengenerator `scripts/doku-bauen.ts` mit `scripts/doku-vorlage.ts` (Canonical, hreflang, Sitemap).
- Maßstab: `dargestellterMassstab` (`store/himmelsansicht.ts`) überlagert in der Himmelsansicht
  „Realistisch“; alle Leser in `render/` gehen darüber (Wächtertest `render/massstab.test.ts`).

## 4. Etappen

| Nr. | Etappe | Ergebnis |
| --- | --- | --- |
| 1 | Erde und Mond genau | Mond nach Meeus Kap. 47, Erde aus dem Schwerpunkt, ΔT, Erdrotation |
| 2 | Sonnenfinsternis-Geometrie | `sim/sonnenfinsternis.ts`, Zentrallinie, Kanonprüfung |
| 3 | Ereignisse | Daten, Karte, Ereignisansicht, Deep Link `event`, Webseite |
| 4 | Nachführung der Texte | fachgeprüfte Texte beschreiben den neuen Stand |
| 5 | Abschluss | Gesamtabnahme, Handprüfung, Tag `v0.9.0` |

Jede Etappe hat eigenen Plan, eigene Umsetzung und eigenes Abnahmeprotokoll
(`docs/finsternisse-etappe<N>-abnahme.md`, Gesamtabnahme `docs/finsternisse-abnahme.md`) und ist für
sich abnahmefähig. Gearbeitet wird auf dem Branch `finsternisse`.

**Bewusst nicht dabei:** Blick vom Standort mit Horizont; Halbschattenfinsternisse des Mondes; Nutation;
Polbewegung der Erde (Pol fest bei J2000); automatische Suche nach Sonnenfinsternissen (die Liste ist
redaktionell); Grenzlinien der Totalitätszone, Dauer der Totalität am Ort, Mondprofil und
Randkorrekturen; Missionen und Teleskopbilder.

## 5. Etappe 1: Erde und Mond genau

### 5.1 Mond

- Eigenes Bahnmodell statt der Kepler-Elemente: Reihen aus Meeus, *Astronomical Algorithms*, Kap. 47
  (gekürztes ELP-2000/82; Tafeln 47.A für Länge und Entfernung, 47.B für die Breite, je rund 60 Glieder,
  dazu die additiven Glieder A1–A3 und der Exzentrizitätsfaktor E). Die Koeffizienten liegen als Daten
  in `data/bodies/moon.ts`; nachgewiesen wie bisher über PyMeeus (`pymeeus/Moon.py`), am Buch geprüft,
  soweit es zugänglich ist.
- Meeus liefert geozentrische ekliptikale Länge, Breite und Entfernung zum mittleren Äquinoktium des
  Datums. Eine Präzessionsdrehung (Meeus Kap. 21, ekliptikale Präzession) bringt sie in die feste
  Ekliptik J2000. Nutation entfällt.
- Neuer Zweig in `positionInParentFrame` (`sim/orbit.ts`), gewählt über ein Feld wie
  `orbit.modell: 'meeus47'`. Alle übrigen Körper rechnen unverändert.
- Die gezeichnete Mondbahn bleibt die mittlere Kepler-Ellipse aus den bisherigen Elementen. Der Mond
  weicht von ihr um bis zu rund 5 000 km ab; das ist echt (die Linie ist eine gemittelte Bahn) und
  steht als Hinweis im Protokoll. Die Mondbahn der Himmelsansicht (Großkreis) bleibt, wie sie ist.
- Die Drehung des Mondes (gebundene Rotation über `rotationPeriodH`) bleibt unverändert.

### 5.2 Erde

- Der Erdmittelpunkt ergibt sich aus dem Schwerpunkt: `Erde = EMB − m☾/(m⊕ + m☾) · r☾`, mit `r☾` dem
  geozentrischen Mondvektor aus 5.1 (rund 4 670 km). Der Mond liegt weiter relativ zum Erdmittelpunkt;
  die Elternkette in `positionAt` bleibt gültig.
- Die Umrechnung geschieht an genau einer Stelle in `positionAt`; Massen aus den vorhandenen
  `physical.massKg`.

### 5.3 Zeit

- Die Uhr im Store (`time.jd`) bleibt UTC. Anzeige, Deep Links, gespeicherte Sitzungen und Ansichten
  ändern sich nicht.
- Bahnen rechnen in TT (TDB ≈ TT, Unterschied unter 2 ms): `jdTT = jdUTC + ΔT/86400`.
- ΔT nach den Polynomen von Espenak und Meeus (NASA, gültig −1999 bis +3000), danach die Parabel
  `−20 + 32·u²` mit `u = (Jahr − 1820)/100`. Neue Funktion in `sim/time.ts`, Quelle im Kommentar.
  Größenordnung: heute rund 69 s, im Jahr 1000 rund 26 min, im Jahr 1 rund 3 h.
- Die Umrechnung UTC → TT geschieht an genau einer Stelle je Leseweg; ein Wächtertest nach dem Muster
  von `render/massstab.test.ts` stellt sicher, dass `positionAt`/`scaledPositionAt` in `render/`,
  `store/`, `ui/` und `app/` nur mit umgerechneter Zeit aufgerufen werden. Der Plan legt die Stelle fest
  (Vorschlag: eine Funktion `simJd(state)` bzw. `ttAusUtc(jd)`).
- Die Zeitbereichsgrenzen `JD_MIN`/`JD_MAX` gelten weiter für die UTC-Uhr.

### 5.4 Erdrotation

- Drehwinkel aus der mittleren Sternzeit Greenwich (IAU 2006, Polynom in UT1) mit UT1 ≈ UTC
  (Abweichung unter 0,9 s, also unter 0,5 km).
- Die Sternzeit zählt vom mittleren Äquinoktium des Datums. Die Präzession seit J2000 wird so
  eingerechnet, dass der Nullmeridian im festen Rahmen (Äquator und Äquinoktium J2000) richtig liegt.
  Der Pol bleibt bei J2000 (`pole: { raDeg: 0, decDeg: 90 }`); das kostet bis 2035 höchstens rund 15 km.
- `rotationAt` bekommt ein Körpermodell (etwa `physical.rotationModell: 'erde'`); alle übrigen Körper
  drehen unverändert über `rotationPeriodH` und `rotationAtEpochDeg`.
- Die Länge 0° der Erdtextur wird geprüft: Zur Tagundnachtgleiche um 12:00 UTC steht die Sonne nahe
  über Greenwich (um die Zeitgleichung verschoben, rund 7 min oder knapp 2°). Pixelmessung im Browser
  und Rechenprüfung des Subsolarpunkts. Liegt die Textur versetzt, korrigiert eine Konstante den
  Versatz (mit Kommentar).

### 5.5 Prüfung

- **Mond gegen JPL Horizons** 2000–2050, geozentrisch: höchstens 15″ in Länge, 5″ in Breite, 30 km in
  der Entfernung. Die Messwerte liegen als Fixture in `sim/__fixtures__/` mit Abrufdatum und Anfrage.
- **Mondfinsternissuche** gegen den Kanon: Zeitpunkt des Maximums ±5 min statt ±4 h, Art exakt
  (vorhandene Tests in `sim/finsternis.test.ts` werden verschärft).
- **Erddrehung**: Subsolarpunkt gegen ein unabhängiges Rechenbeispiel (etwa Horizons, Beobachter
  Erdmittelpunkt, oder Meeus Kap. 12) auf ±0,05°.
- **ΔT**: Stichproben gegen die Tabelle der NASA-Seite (1900, 2000, 2026, 1000, −500).
- Bestehende Tests mit Mondpositionen werden auf den neuen Stand angehoben, nicht gelockert. Jede
  angepasste Toleranz steht im Protokoll.
- Kino-Szenen mit festen Daten verschieben sich nur um ΔT (Sekunden bis Minuten); die Szene
  `mondfinsternis` springt jetzt auf die genaue Finsternis.

## 6. Etappe 2: Sonnenfinsternis-Geometrie

### 6.1 Rechnung

Neues Modul `sim/sonnenfinsternis.ts`, ohne Renderer, ohne `three`/React/DOM; der Aufrufer übergibt den
`BodyIndex` wie bei `sim/finsternis.ts`. Alle Zeiten in TT.

- `schattenachse(jd)`: Gerade von der Sonnenmitte durch die Mondmitte, geozentrisch. Dazu `gamma`, der
  kleinste Abstand der Achse von der Erdmitte in Äquatorradien (wie im Kanon).
- `zentralpunkt(jd)`: Schnitt der Achse mit dem WGS84-Ellipsoid (a = 6 378,137 km, f = 1/298,257223563),
  umgerechnet über die Erdrotation aus 5.4 in geografische Breite und Länge, dazu die Art am Ort:
  `total`, wenn die Spitze des Kernschattenkegels hinter dem Schnittpunkt liegt, sonst `ringfoermig`.
  Trifft die Achse die Erde nicht, liefert die Funktion `null`.
- `groessteFinsternis(jdNaeherung)`: Minimum von `gamma` im Fenster ±6 h, verfeinert mit dem goldenen
  Schnitt wie in `sim/finsternis.ts` (Intervall unter 1e-4 d). Ergebnis: Zeitpunkt, `gamma`, Ort und
  Art (`total`, `ringfoermig`, `partiell`, wenn die Achse die Erde verfehlt, der Halbschatten sie aber
  trifft).
- `halbschattenFenster(jdMaximum)`: Beginn und Ende der Berührung des Halbschattenkegels mit der Erde
  (Bisektion beiderseits des Maximums). Die Erde gilt dafür als Kugel mit Äquatorradius.
- `zentrallinie(jdVon, jdBis, schrittMin)`: Punkte (Breite, Länge) im Minutenabstand, an denen die
  Achse die Erde trifft.

### 6.2 Prüfung

Gegen Espenaks NASA-Kanon (Werte in TD, als Fixture mit Quelle und Abrufdatum):

| Datum | Art |
| --- | --- |
| 11.08.1999 | total |
| 20.04.2023 | hybrid |
| 14.10.2023 | ringförmig |
| 08.04.2024 | total |
| 12.08.2026 | total |
| 02.08.2027 | total |
| 01.06.2030 | ringförmig |

Zeitpunkt der größten Finsternis ±2 min, Ort ±50 km, `gamma` ±0,005, Art exakt; bei der hybriden
Finsternis genügt „total oder ringförmig“, solange der Ort stimmt.

### 6.3 Darstellung

- **Schatten**: Kern- und Halbschatten zeichnet der vorhandene Shader. Geprüft wird, dass der
  Kernschatten (100–250 km breit, rund 2 % des Erddurchmessers) bei „Realistisch“ auf der Erde sichtbar
  ist und seine Mitte im Bild auf dem gerechneten Zentralpunkt liegt (Pixelmessung, ±1 % des
  Erddurchmessers). Leuchten Städtelichter der Nachtseite im Kernschatten auf, ist das real und bleibt.
- **Zentrallinie**: `render/zentrallinie.ts`, eine Linie knapp über der Oberfläche, als Kind des
  Erdkörpers, dreht also mit. Sie wird nicht aufgesammelt, sondern bei jeder Zeitänderung aus
  `zentrallinie(beginnZentral, jetzt, 1)` neu erzeugt; so stimmt sie nach Sprüngen und beim
  Zurückspulen. Sichtbar nur in der Ereignisansicht (Etappe 3); in Etappe 2 über einen Store-Schalter
  für Tests messbar (Differenzbild an/aus).

## 7. Etappe 3: Ereignisse

### 7.1 Daten

`src/data/ereignisse.ts`, eine Quelle für Karte, Deep Link und Webseite. Jeder Eintrag:

- `kennung`: `sofi-JJJJ-MM-TT` bzw. `mofi-JJJJ-MM-TT` (eindeutig, Test);
- `art`: `sonne-total`, `sonne-ringfoermig`, `sonne-hybrid`, `sonne-partiell`, `mond-total`,
  `mond-partiell`;
- `maximumTd`: Zeitpunkt der größten Finsternis aus dem Kanon (ISO-Zeichenkette, TD);
- `sichtbar`: ein kurzer Satz DE und EN, wo die Finsternis zu sehen ist.

Angezeigt wird UTC, umgerechnet mit dem ΔT aus 5.3. Umfang: alle Sonnenfinsternisse und alle totalen
und partiellen Mondfinsternisse 2026–2035 (rund 45 Einträge). Herkunft: Espenaks Kanon; die
Nutzungsbedingung (etwa die Namensnennung „Eclipse Predictions by Fred Espenak, NASA’s GSFC“) prüft
der Plan an der Quelle, der Nachweis kommt in `ASSETS.md` und `ASSETS.de.md`.

Ein Test prüft jeden Eintrag gegen das eigene Modell: bei Sonnenfinsternissen Zeitpunkt (±2 min) und
Art aus `groessteFinsternis` (hybrid: total oder ringförmig), bei Mondfinsternissen Art und Zeitpunkt
(±5 min) aus `naechsteMondfinsternis`. Ein Tippfehler in der Liste fällt so sofort auf.

### 7.2 Karte „Ereignisse“

- Gebaut auf `ui/karte/Kartendialog.tsx`, Zustand flüchtig wie bei der Steuerungs-Karte
  (`ui/ereignisse/zustand.ts`). Vorerst ein Reiter „Finsternisse“; Missionen kommen später als weiterer
  Reiter dazu.
- Einträge nach Jahren gegliedert; der nächste nach dem heutigen (echten) Datum ist hervorgehoben und
  beim Öffnen sichtbar. Je Eintrag Datum und Uhrzeit (UTC), Art (als Text, nicht nur als Symbol), Satz
  zur Sichtbarkeit und ein Knopf „Ansehen“, der die Karte schließt und die Ereignisansicht startet.
- Unten ein Link auf die Webseite (`./ereignisse/<sprache>/`).
- Öffnen: Knopf in der Kopfzeile neben ⓘ (Stil der Sprachknöpfe), im Kompaktmodus über den Bogenreiter
  bzw. `HilfeKnopf`, **Taste K** (frei; Eintrag in `ui/steuerkarte/belegung.ts`).
- Sperren wie bei den anderen Karten: `handleShortcut`, Controller (`padTaktKarteGesperrt`, Pad-B
  schließt), `inert` der UI-Ebene in `App.tsx`; die Minileiste wird geprüft.
- Texte in `ui/i18n/de.ts` und `en.ts`.

### 7.3 Ereignisansicht

- Neues Store-Feld `ereignis: { kennung: string; stopJd: number | null } | null`. Flüchtig wie das
  Kino: nicht in der Sitzung, nicht in Ansichten, nicht im Parameter `p`.
- **Start** (`starteEreignis(kennung)`):
  - Sonnenfinsternis: Zeit auf 5 min vor Beginn des Halbschattenfensters, Haltepunkt 5 min nach dessen
    Ende. Kamera auf die Erde (`attached`), Abstand rund 3,5 Erdradien, Blick aus der Richtung des Orts
    der größten Finsternis, so dass die Erde sich darunter dreht und der Schatten durchs Bild zieht.
  - Mondfinsternis: Zeit auf 5 min vor Eintritt in den Kernschatten, Haltepunkt 5 min nach Austritt.
    Kamera wie in der Szene `mondfinsternis` (Mond aus Richtung Erde).
  - Tempo so, dass der Ablauf rund 60 s dauert; die Zeit läuft (`paused: false`).
- **Haltepunkt**: `app/loop.ts` klemmt beim Überschreiten von `stopJd` auf `stopJd`, setzt
  `paused: true` und löscht `stopJd`. Jeder Eingriff in die Zeit (Tempo, Sprung, Zurückspulen)
  löscht `stopJd`; die Ansicht bleibt. Reines Anhalten und Weiterlaufen behält den Haltepunkt
  (Entscheidung vom 22.12.2026).
- **Maßstab**: `dargestellterMassstab` überlagert bei aktivem `ereignis` „Realistisch“; der eingestellte
  Maßstab bleibt unberührt und kehrt beim Verlassen zurück. Der Maßstabsregler zeigt einen Hinweis wie
  in der Himmelsansicht.
- **Zentrallinie** sichtbar (6.3), nur bei Sonnenfinsternissen.
- **Hinweiszeile** wie in der Himmelsansicht, etwa „Totale Sonnenfinsternis · 02.08.2027 · Esc
  beendet“.
- **Verlassen**: Esc, Wahl eines anderen Körpers, anderer Kameramodus, Kino, Ansicht laden, Deep Link.
  Danach gelten wieder Maßstab und Anzeige wie vorher; die Zeit bleibt, wo sie ist.

### 7.4 Deep Link

- Neuer Parameter `event=<kennung>` in `store/deeplink.ts`. Vorrang: `scene` vor `event` vor
  `date`/`body`/`view`; `lang` und `ui=off` gelten weiter.
- Eine unbekannte Kennung wird ignoriert; die App startet dann normal (wie bei unbekannter Szene).
- Die Karte ruft dieselbe Startfunktion direkt auf. Ein `hashchange`-Listener ist nicht nötig, weil die
  Webseite auf eine andere Adresse verlinkt (neues Laden).
- Der Teilen-Knopf bleibt unverändert (`date`/`body`/`p`); Ereignislinks liefern Karte und Webseite.

### 7.5 Webseite

- `scripts/ereignisse-bauen.ts` erzeugt `dist/ereignisse/de/index.html`, `dist/ereignisse/en/index.html`
  und `dist/ereignisse/index.html` (Sprachwahl nach Browsersprache wie bei `making-of`). Aufruf im
  Build nach `doku-bauen.ts`.
- `scripts/doku-vorlage.ts` wird so verallgemeinert, dass beide Generatoren Kopf, Fuß, Stil
  (`DOKU_CSS`), Canonical, hreflang und `og:*` teilen; `SEITEN_STAMM` bleibt `https://orrery3d.de`.
- Inhalt: kurze Einleitung (was man sieht, Zeiten in UTC, Quelle des Kanons), Liste wie in der Karte.
  Jeder Eintrag verlinkt relativ auf `../../#event=<kennung>&lang=<sprache>`.
- Sitemap um drei Adressen erweitert; `pruefeVerweise` deckt `dist/ereignisse` ab. Keine Skripte, keine
  fremden Anfragen. Links zur Ereignisseite aus der Doku-Fußzeile und aus der Karte.
- Tests nach dem Muster von `scripts/doku-bauen.test.ts` und `doku-vorlage.test.ts`; die Deep Links der
  Seite entstehen aus derselben Funktion wie in der Karte.

## 8. Etappe 4: Nachführung der Texte

- Ein grep über `src/data/texte/` (alle drei Niveaustufen, DE und EN) und die Beleglisten unter
  `docs/belege/` sucht die Stellen, die den alten Stand beschreiben: ±4 h, fehlende Evektion/Variation,
  Mond als Kepler-Bahn, Erde im Schwerpunkt, verdrehter Globus (75–80°), UTC als TDB, Sterntagsdrehung.
  Die Fundliste steht im Plan.
- Je Textgruppe ein Umsetzer, eine Fachprüfung, eine Nacharbeit (eine Prüfrunde). Neue Aussagen werden
  an der Quelle belegt (Meeus, Espenak, IAU 2006); Beleglisten werden ohne Prozesssprache mitgeführt.
- Restbefunde in §7 des Protokolls. README (DE/EN) nennt in der Funktionsliste Sonnenfinsternisse und
  die Ereignisliste.
- Die gelösten Code-Befunde (Erdrotation, UTC/TDB, Erde im Schwerpunkt) werden aus der lokalen
  Projektanleitung gestrichen.

## 9. Etappe 5: Abschluss

- Gesamtabnahme `docs/finsternisse-abnahme.md` mit §6 Rulings, §7 Unschärfen, §8 Fragen an Jens.
- Handprüfung Desktop und A55 durch Jens, besonders 12.08.2026 und 02.08.2027 aus Karte und Webseite.
- Fast-Forward nach `master`, Tag `v0.9.0`, Push nach Jens’ Ja; den Deploy startet Jens.

## 10. Tests und Abnahme

- Je Task `npm run lint`, `npx tsc -b --noEmit`, `npm test`, `npm run build` mit gezeigter Ausgabe.
- Rechentests gegen unabhängige Werte (Horizons, Kanon), nie gegen das eigene Modell geeicht.
- Sichtprüfungen als Pixelmessung (Playwright, Pillow/numpy): Länge 0° der Textur, Schattenmitte auf
  dem Zentralpunkt, Zentrallinie an/aus als Differenzbild, Karte und Hinweiszeile.
- Hauptchunk: geschätzt +15 bis +25 kB (Mondreihen, Ereignisdaten, Karte). Die Frageschwelle +50 kB
  gegenüber 1 592,53 kB gilt weiter.
- **Fehlerfälle**: unbekannte Kennung → normaler Start; Texturen noch nicht geladen → die Zeit läuft
  trotzdem los (wie beim Kino); Eingriff in die Zeit → nur der Haltepunkt entfällt; Ereignisansicht im
  iframe wie jeder Deep Link.

## 11. Auswirkung auf jensfricke.com

- Neue öffentliche Seite `orrery3d.de/ereignisse/` (DE/EN) und drei neue Sitemap-Adressen.
- Neuer Deep-Link-Parameter `event`.
- Keine neuen Browser-Speicherschlüssel, keine Anfragen an fremde Server, keine neuen
  Browserfunktionen. Die Datenschutzerklärung bleibt nach dieser Einschätzung richtig; Hinweis an Jens
  vor Push und Deploy, nachgezogen wird gegebenenfalls im Domains-Projekt.

## 12. Zuschnitt

Jede Etappe bekommt ihren eigenen Plan unter `docs/superpowers/plans/`, geschnitten in Tasks, die je in
einer Session fertig werden. Vorlage ist der jeweils letzte Plan samt Abnahme. Grobe Größen: Etappe 1
rund 7 Tasks, Etappe 2 rund 5, Etappe 3 rund 8, Etappe 4 nach Fundliste, Etappe 5 rund 2.

## 13. Nachtrag aus der Planung (02.10.2026)

Festgelegt im Plan `docs/superpowers/plans/2026-10-02-finsternisse-etappe1.md`:

1. **Stelle der Zeitumrechnung (zu §5.3):** Die öffentlichen Funktionen in `sim/` (`positionAt`,
   `velocityAt`, `bahnellipseRelativKm`, `rotationAt` und alles darauf Aufbauende) nehmen weiter die
   Uhrzeit der Anwendung (UTC) und rechnen intern um: Bahnen in TT, die Erdrotation in UT. Für Werte, die
   schon in TT vorliegen, gibt es `positionAtTt`. Ein Wächtertest entfällt, weil kein Aufrufer außerhalb von
   `sim/` die Umrechnung kennen muss. Folge für §6.1: `sim/sonnenfinsternis.ts` nimmt und liefert ebenfalls
   UTC; Tests rechnen Kanonzeiten (TD) mit `utcAusTt` um.
2. **Ort der Meeus-Tafeln (zu §5.1):** `sim/mond-tafeln.ts` statt `data/bodies/moon.ts`, weil `sim/` nichts
   aus `data/` importiert und die Tafeln zum Rechenverfahren gehören. `moon.ts` wählt das Verfahren über
   `orbit.modell: 'meeus47'`.
3. **Sternzeit (zu §5.4):** Meeus Gl. 12.4 (IAU 1982) statt des Polynoms IAU 2006; 1900–2100 unter 0,01 s
   Unterschied.
4. **ΔT 2026 (zu §5.3):** Das Polynom 2005–2050 liefert rund 75,5 s statt der gemessenen rund 69 s; die
   Bahnpositionen verschieben sich dadurch um 6 s (Mond relativ zur Erde rund 6 km), die Erdrotation ist
   davon frei.

## 14. Nachtrag nach Etappe 1 (02.10.2026)

Das Protokoll `docs/finsternisse-etappe1-abnahme.md` (§7 Fehlerbudget, §8, Entscheidungen) zeigte, dass die
Zielgenauigkeit ±50 km mit dem Stand von Etappe 1 nicht zu halten ist: Mondreihe rund 19 km, fester Pol bis
rund 21 km, Erdbahn aus Näherungselementen bis rund 30 km, fehlende Lichtlaufzeit zwischen Mond und Erde
rund 38 km. Entscheidungen (Jens, 02.10.2026; Pol: Entscheidung übertragen):

1. **Genauere Erdbahn:** Die Erde rechnet nach der gekürzten Reihe VSOP87 aus Meeus, Anhang III
   (Kap. 32), mittlere Ekliptik des Datums, mit der ekliptikalen Präzession nach J2000. Sie liefert den
   Erdmittelpunkt; der Abzug des Mondanteils (`schwerpunktMit`) entfällt für die Erde. Ziel: Erde gegen
   JPL Horizons unter 1 500 km (Sonnenrichtung unter rund 2″). Die gezeichnete Erdbahnlinie bleibt die
   mittlere Ellipse.
2. **Pol der Erde mit Präzession:** Darstellung und Geografie nutzen dieselbe Drehung aus Präzession
   und Sternzeit. Der Erdkörper wird im Renderer über Nordpol und Nullmeridian des Datums ausgerichtet;
   geografische Koordinaten entstehen im Äquator des Datums. `physical.pole` der Erde bleibt der Pol
   J2000 für Achsneigung, Ringebene-Logik und Himmelsäquator der Himmelsansicht.
3. **Lichtlaufzeit zwischen Mond und Erde:** Der Schatten, der zur Zeit t auf die Erde fällt, stammt von
   Licht, das den Mond rund 1,3 s früher passiert hat (heliozentrisch bewegt sich der Mond dabei rund
   38 km). Schattenachse, Mondfinsternissuche und die Okkluder im Renderer nehmen deshalb die Position
   des Schattenwerfers zur Zeit t − d/c (d: Abstand Werfer–Empfänger). Erwartete Folge: Die bisher
   durchweg positive Abweichung der Mondfinsternisse gegen den Kanon verschwindet weitgehend.
4. **Geodätische Breite:** Geografische Breiten zu Punkten auf der Erdoberfläche sind geodätisch
   (WGS84), wie im Kanon und bei Horizons. Die dargestellte Erde bleibt eine Kugel; die Zentrallinie wird
   nach geodätischer Breite und Länge auf die Textur gelegt (deckungsgleich mit der Karte), der vom
   Shader gezeichnete Schatten kann davon bis rund 20 km abweichen.
5. **Zeitskala:** Öffentliche Funktionen von `sim/sonnenfinsternis.ts` nehmen und liefern die Uhrzeit
   (UTC) wie `positionAt` (§13 Nr. 1).
6. **Sichtbarkeit der Zentrallinie:** Ein flüchtiges Store-Feld schaltet sie (nicht in Sitzung, Ansicht
   oder Link). Die Linie entsteht aus der Rechnung von bis zu 4 h vor der aktuellen Zeit bis jetzt, nur
   aus Punkten, an denen die Achse die Erde trifft; einen Beginn der Zentralphase braucht sie dadurch
   nicht. Etappe 3 schaltet das Feld in der Ereignisansicht.

## 15. Nachtrag aus der Planung von Etappe 3 (02.10.2026)

Festgelegt im Plan `docs/superpowers/plans/2026-10-02-finsternisse-etappe3.md` (ergänzt §7):

1. **Zustand:** `ui.ereignis: { kennung: string; stopJd: number | null } | null`, flüchtig wie
   `ui.zentrallinie` (`FLUECHTIGE_PFADE`). Der Haltepunkt sitzt dort, `app/loop.ts` liest ihn.
2. **Eingriffe in die Zeit:** `setTime` (die einzige Schreibstelle der Bedienung) löscht `stopJd`;
   Start der Ereignisansicht, Bildschleife und Kino schreiben die Zeit direkt und lassen ihn stehen.
   Seit dem 22.12.2026 behält auch `setTime` den Haltepunkt, wenn es nur anhält oder weiterlaufen
   lässt; er entfällt nur bei neuem Datum oder Tempo.
3. **Verlassen:** `setCamera` mit anderem Modus oder anderem Ziel beendet die Ansicht (deckt Körperwahl,
   Kameramodus, Kino und Himmelsansicht), `ansichtAnwenden` beendet sie (schaltet auch `ui.zentrallinie`
   aus), Esc beendet sie (Vorrang: Kino, dann Ereignis, dann Himmelsansicht). Beim Beenden über Esc oder
   den Knopf der Hinweiszeile setzt die Kamera ihren Abstand auf den Fokusabstand im eigenen Maßstab, damit
   sie nicht in einer vergrößerten Erde steht.
4. **Hinweiszeile mit Beenden-Knopf** (×), weil Touchgeräte kein Esc haben.
5. **Zeiten der Liste:** Die Daten tragen die Kanonzeit (TD) und das ΔT des Kanons; angezeigt wird
   TD − ΔT (UTC). So kommt die Webseite ohne die Simulation aus. Die Ansicht verfeinert den Zeitpunkt mit
   dem eigenen Modell.
6. **Art aus dem Kanon** (auch „hybrid“); das Modell liefert nur Zeit, Ort und Fenster.
7. **Sitemap:** zwei neue Adressen (`/ereignisse/de/`, `/ereignisse/en/`), wie bei den Doku-Seiten ohne
   die Sprachwahlseite.
8. **Kamera:** Sonnenfinsternis — `attached` auf die Erde, Abstand 3,5 Erdradien im Maßstab „Realistisch“,
   Richtung vom Erdmittelpunkt zum Ort der größten Finsternis (ekliptikaler Weltrahmen, die Erde dreht
   darunter). Mondfinsternis — `attached` auf den Mond, 4 Mondradien, aus Richtung der Erde zur Zeit des
   Maximums.

## 16. Nachtrag nach der Vorlage von Etappe 3 (02.10.2026)

Anlass: Jens sah in der Ereignisansicht nur die Zentrallinie, keinen Schatten. Messung am Maximum der
Finsternis vom 02.08.2027 mit Standardeinstellungen: am Linienende kein dunkler Fleck; mit dem Regler
„Nachtseite“ auf 0 ein deutlicher Kernschatten samt Halbschatten. Die Sichtprüfung hatte mit grauer Erde
und ohne Fülllicht gemessen und das übersehen. Entschieden mit Jens (02.10.2026):

1. **Schatten sichtbar.** Erst die Ursache eingrenzen (warum 25 % Fülllicht den Schatten nicht nur
   aufhellen, sondern verschwinden lassen). Dann dämpft der Schatten des Mondes auf der Erde auch das
   Fülllicht der Nachtseite: im Kernschatten auf null, im Halbschatten anteilig (Faktor wie beim direkten
   Licht). Die Nachtseite außerhalb des Mondschattens und der rote Erdschatten auf dem Mond bleiben
   unverändert. Prüfung mit normaler Erdtextur und Standardeinstellungen.
2. **Finsternisgebiet.** Das Gebiet, in dem die Sonne seit Beginn des Halbschattenfensters der laufenden
   Finsternis bis zur Uhrzeit irgendwann teilweise vom Mond bedeckt war (Sonne über dem Horizont, Mondscheibe
   schneidet die Sonnenscheibe), bleibt auf der Erde sichtbar:
   - Raster nach geodätischer Breite und Länge, 512 × 256 Zellen, dieselbe Abbildung wie die Erdtextur
     (Länge 0° in der Bildmitte). Gerechnet in `sim/` auf festem Minutenraster; jede Minute erweitert das
     Gebiet (logisches Oder). Läuft die Uhr zurück oder springt sie in eine andere Finsternis, wird das
     Gebiet neu aufgebaut, verteilt über mehrere Bilder.
   - Darstellung im Erd-Shader als zweite Textur: im Gebiet Abdunklung auf 80 % (direktes Licht und
     Fülllicht), am Rand eine dünne Linie im Farbton der Zentrallinie mit fester Breite in Bildschirmpixeln.
     Das Gebiet hängt an der Erde und dreht mit ihr.
   - Sichtbar, solange `ui.zentrallinie` an ist (also in der Ereignisansicht einer Sonnenfinsternis); beim
     Verlassen verschwindet es. Auch bei den rein partiellen Sonnenfinsternissen.
   - Rechenlast: höchstens rund 5 ms je simulierter Minute; die Bildrate im 60-s-Ablauf bleibt bei 60 Bildern/s.
3. **Prüfwerte:** Jede Zelle im Gebiet hatte zu einer Rasterminute Bedeckung, Zellen außerhalb zu keiner;
   Stichproben gegen die NASA-Karte der Finsternis (nur geöffnete Quellen zitieren). Pixelmessung im Browser
   mit Standardeinstellungen: Kernschatten am Maximum dunkler als die Umgebung, Rand und Abdunklung des Gebiets
   nach dem Ablauf, Kontrollbild 0, Bildrate.
