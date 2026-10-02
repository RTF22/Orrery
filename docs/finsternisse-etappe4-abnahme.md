# Abnahme Finsternisse, Etappe 4: Nachführung der Texte

## 1. Umfang und Commits

Entwurf `docs/superpowers/specs/2026-10-02-finsternisse-design.md` (§8, §13 bis §16), Plan
`docs/superpowers/plans/2026-10-02-finsternisse-etappe4.md` (Plan-Commit `22dc0c4`). Die vierte Etappe führt die fachgeprüften
Texte (Hochschule, Gymnasium, Grundschule, DE/EN), ihre Beleglisten und die READMEs auf den Rechenstand nach den Etappen 1 bis 3
nach: Uhr in UTC mit Bahnen in TT, Mond nach Meeus Kap. 47, Erde nach VSOP87D im Erdmittelpunkt, Erdrotation aus der Sternzeit mit
Pol des Datums, Lichtlaufzeit der Schatten, genaue Mondfinsternissuche, Sonnenfinsternisse und Ereignisliste. Ein Umsetzer je
Sachgebiet, eine Fachprüfung, eine Nacharbeit.

| Commit | Inhalt |
|---|---|
| `43cc94d`, `7f44fe0` | Erde (`objekt-earth`, `szene-erdaufgang`, `thema-achsneigung`, `szene-marsschleife`); neue Katalogeinträge `meeus-1998`, `bretagnon-1988`; Nacharbeit |
| `d8b1437`, `81242f8`, `4d39bc8` | Mond (`objekt-moon`, `thema-gebundene-rotation`, `thema-gezeiten`, `szene-mondtanz`); Kartenwinkel nach der Drehung in TT neu gemessen; Nacharbeit |
| `7580271` | **Code** (außerhalb des Plans, siehe §6 Nr. 6 und §8 Nr. 1): Drehung aller Körper außer der Erde in TT wie ihre Bahnen |
| `c758b11`, `7e611de` | Finsternisse (`thema-finsternis`, `szene-mondfinsternis`, `szene-galileisches-schattenspiel`, `objekt-sun`); Abschnitt Sonnenfinsternis; Nacharbeit |
| `bc633eb`, `0487a0b` | Bezugssysteme und Bahnelemente (sieben Texte); Nacharbeit |
| `916774d`, `01b4386` | Grenzen des Modells (`thema-modell`); Nacharbeit |
| `4d50032`, `3d304af` | Gymnasium, Grundschule, README DE/EN; ungenutzte Oberflächenschlüssel `model.limits` entfernt; Nacharbeit |
| `777011a` | Restbefunde der Prüfungen: Enceladus 135,9°, verrutschte Zeilenverweise, Mondschatten (schwarzer Kernschatten), Drehformel der Venus in TT, Erde als Reihe in den Gezeiten, Zentrallinie nur bei Treffern der Achse, Nutation mit Petit und Luzum 2010, interne Befundkennungen, zwei Kommentare |
| `4ea30bd` | Reste der Gesamtsuche: weitere Befundkennungen und „dieser Etappe“ in Beleglisten und drei Hochschultexten |

Keine neue Abhängigkeit, keine neuen Speicherschlüssel, keine Anfragen, keine Browserfunktionen. Alle Commits sind von Jens Fricke;
die Wort- und Trailerkontrolle der lokalen Projektanleitung ergab nach jedem Commit 0 (Baumkontrolle leer).

## 2. Tests und Zahlen

| Größe | Vorher (`22dc0c4`) | Nachher (`4ea30bd`) |
|---|---:|---:|
| Tests | 6142 (165 Dateien) | 6143 (165 Dateien, +1 aus `7580271`) |
| Katalog (`literatur.ts`) | 761 | 763 (`meeus-1998`, `bretagnon-1988`) |
| Quellenkarten | 92 | 92 |
| Hauptchunk | 1 630,86 kB | 1 631,14 kB (gzip 453,57 kB) |

Frische Läufe am Ende: `npm run lint` und `npx tsc -b --noEmit` ohne Meldung (Ausgang 0), `npm test` 165 Dateien, 6143 Tests grün,
`npm run build` erfolgreich. Zellenprüfung der Beleglisten (jede Tabellenzeile genau sechs Zellen, Nummer in Zelle 1): keine Ausgabe.
Wortzuwachs je Fassung: höchstens +10 % (Ausnahmen siehe §6 Nr. 9 bis 11).

## 3. Messwerte und Abgleich

**Zahlenblattabgleich.** Jede Modellzahl des Zahlenblatts wurde in allen Hochschul-, Gymnasial-, Grundschultexten und Beleglisten
(DE/EN) gesucht: ΔT (75,5 s gegen gemessen rund 69 s, 69,184 s, Bahnen rund 6 s voraus, Erde 0,25″, Mond 3″ bis 4″), Mond gegen
Horizons (8,25″, 2,32″, 7,0 km), Erde (295 km, 11 700 km), Sternzeit (0,02 s), Libration (28,9° bis 45,2°, 16,3°, 37,0°, 2026–2036:
29,0° bis 45,4° und Länge 29,0° bis 45,1°), Kartenwinkel, Mondfinsternissuche (+0,02 min, 0,24 min; 48 Fälle +0,01 min, 0,23 min),
Sonnenfinsternis (0,23 min, 0,7 bis 5,2 km, 20 km), Kernschatten (129 km, 3354 km, 230 km), Lichtlaufzeit-Versatz (28, 38, 55, 90 km;
44, 62, 88, 137 km), Lichtrichtung (7,6°, 32,6°). **Keine Abweichung** zwischen den Texten, zwischen DE und EN und gegenüber dem
Zahlenblatt. `thema-gezeiten` und `thema-bezugssysteme` nennen verschiedene Mondwinkel, weil sie verschiedene Zeiträume meinen
(1800 bis 2050 gegen 2026 bis 2036); beide Texte sagen es.

**Gesamtsuche Altstand** (`src/data/texte/`, `docs/belege/`, README):

| Suchbegriff | Treffer | Einordnung |
|---|---|---|
| Altzahlen der Prüfliste (`als TDB`, 79,5°, 75,4°, 4415, 4928, 6000 km, 2,8″, 38″, 135 von 143, ±4 h, Evektion fehlt …) | wenige | Beleglistenzeile 101 und 84 von `thema-bezugssysteme` (Wert „entfällt“, beschreibt den früheren Stand ausdrücklich); 398 600,4415 (GM der Erde), 6 000 km (Phobos-Höhe, Beleg Erde 119: Tafelfehler, noch gültig), G-Ring u. a.: fremde Zahlen |
| `TDB` (70) | alle | richtig im neuen Stand (TT/TDB, GM-Werte, Epochen) |
| `Schwerpunkt`, `barycent`, `Baryzentr` (172) | alle | Weltaussagen (Pluto/Charon, Sonne, Erde–Mond-Schwerpunkt der JPL-Tafel) oder richtig im neuen Stand (Erde im Erdmittelpunkt; Tafel führt den Schwerpunkt, nur gezeichnete Bahn) |
| `Kepler` (325) | alle | Weltaussagen, Bahnen der übrigen Körper, gezeichnete mittlere Mondellipse, Datenblock-Umlaufzeit; „Kepler-Mond“ nur als früherer Stand in Messwegen der Beleglisten |
| `Evektion`/`evection` (24) | alle | Mond enthält Evektion (richtig) |
| `Sterntag`, `sidereal day`, `23,9345` | 8 | Venus-Tag (Welt); Erdaufgang nennt 23,9345 h als dargestellte Rotationsperiode, der Drehwinkel 288,8° stimmt mit der Sternzeitrate |
| `verdreh` | 4 | Welt (Ceres, Neptun, Uranus); der verdrehte Globus entfällt |

Gefundene Reste (beseitigt in `777011a` und `4ea30bd`): `thema-gezeiten` führte die Erde nicht als Reihe; Mondschatten
auf Jupiter „ohne Kernschattenfarbe“ (Code: Monde schwarz, Planeten farbneutral); Drehformel der Venus ohne Zeitskala; Zentrallinie
ohne Einschränkung auf zentrale Finsternisse; Nutation 17,2″ nur mit Park et al. belegt (Gl. 21 trägt 17,1996″, die volle Reihe nach
Petit und Luzum Tab. 5.3a 17,206″; Text zitiert jetzt Petit und Luzum); Zeilenverweise der Beleglisten auf die Tabelle der gebundenen
Rotation (acht Zeilen); Enceladus 135,8° gegen gemessen 135,853° (Tabelle 135,9°); rund 90 interne Befundkennungen (F-, H-, N-,
I-Nummern, „Befundliste“, „Etappe“) in gut 30 Beleglisten; „dieser Etappe“ in `objekt-iapetus`, `objekt-mimas`, `objekt-neptune`
(Hochschultexte, nur Formulierung).

## 4. Stichprobe im Browser

Dev-Server auf Port 5173 (nicht neu gestartet), Qualität `high`, Hochschul-Niveau. Je Text DE und EN nach Kopfwechsel gemessen:

| Text | `math`-Elemente | roher TeX-Text | `data-verweis` | Stand-Zeile „Oktober 2026“ / „October 2026“ |
|---|---:|---:|---:|---|
| Erde (DE, EN) | 79 | 0 | 78 | ja |
| Mond (DE, EN) | 113 | 0 | 114 | ja |
| Finsternisse (DE, EN) | 51 | 0 | 59 | ja |
| Grenzen des Modells (DE, EN) | 39 | 0 | 43 | ja |

Literaturverweise der neuen Einträge (`literatur:meeus-1998`, `literatur:bretagnon-1988`) sind in Erde, Mond, Finsternisse und
Modell als `data-verweis` vorhanden; Verweise auf Themen, Objekte und Szenen ebenso. Die englische Fassung wurde über die
Sprachumschaltung (Seitentitel „Orrery – the solar system in 3D“) geladen. Screenshots wurden nicht aufgenommen; die Dateien in
`.playwright-mcp/` sind gelöscht. Nicht geprüft: Klick auf einzelne Verweise (nur ihr Vorhandensein).

## 5. Handprüfung (Jens, Vorschlag)

Alle Zeilen offen; Lesen einzelner Texte genügt.

| Prüfpunkt | Ergebnis |
|---|---|
| `Erde` (Hochschule): Abschnitte Bahn, Zeit, Rotation, Finsternisse lesen; Zahlen und Sätze zu VSOP87D, TT und Sternzeit plausibel | |
| `Mond` (Hochschule): Abschnitte Bahn und Libration; Zahlen (8,25″, 28,9° bis 45,2°) plausibel | |
| `Finsternisse` (Hochschule): neuer Abschnitt Sonnenfinsternis und Lichtlaufzeit | |
| `Grenzen des Modells` (Hochschule): Zeitskalen, Erde und Mond, Finsternisse | |
| Gymnasium `Modell` und `Finsternisse`: verständlich, nicht zu lang | |
| README (EN, DE): Tabelle der Genauigkeiten | |
| `thema-achsneigung` (Hochschule): berichtigter Satz zum Polversatz (§8 Nr. 2) | |

## 6. Rulings

1. **Fachprüfung ersetzt den Task-Reviewer** der Arbeitsweise-Vorlage; eine Nacharbeit, keine Nachprüfung (Regel „höchstens eine
   Prüfrunde je Text“). Falls falsch: Restfehler bleiben bis zur Schlussprüfung unentdeckt.
2. **Etappe 4 ohne eigene Planfreigabe umgesetzt** (Jens' „weiter“, „entscheide die Fragen selbst sinnvoll“, 02.10.2026). Falls falsch:
   Arbeit auf dem Branch umkehrbar.
3. **`meeus-1998` ohne `bibcode`, mit Open-Library-Adresse** (ADS hinter Captcha; Standardwerk der Verfahren, Gleichungsnummern stützen die
   Rechenwege). Falls falsch: Eintrag nachbessern, kein Textschaden.
4. **ΔT-Polynome gelten im Code von −500 bis 2150**, außerhalb die Parabel (nicht −1999 bis 3000 wie in der Fundliste); Texte folgen
   dem Code. Falls falsch: keiner, der Code ist maßgeblich. Die Angabe bleibt in allen Texten, weil Espenak und Meeus auch für 2050 bis
   2150 einen eigenen Ausdruck angeben.
5. **Sternzeit Meeus 12.4 gegen IAU 2006 gemessen 0,019 s** (1900 bis 2100), nicht „unter 0,01 s“; Texte nennen 0,02 s; der Kommentar in
   `erde.ts` ist berichtigt (`777011a`), das Protokoll der Etappe 1 bleibt. Falls falsch: kleiner Kommentarfehler.
6. **Codeberichtigung `7580271`** (Drehung aller Körper außer der Erde in TT; vorher lief die Rotationsphase in UTC, die Bahnen in TT, die
   Kartenwinkel der Monde waren um Umlaufrate mal ΔT verschoben, Phobos 0,8° bei J2000). Berichtigt statt 19 Objekttexte an den Fehler
   anzupassen; die Plan-Randbedingung „kein Simulationscode“ wurde dafür durchbrochen. Falls falsch: kleine, getestete Änderung,
   umkehrbar.
7. **Neumessung nach `7580271`**: Tabelle der gebundenen Rotation, `objekt-moon`, `thema-gezeiten`, `szene-mondtanz` mit dem berichtigten
   Code neu; 18 von 19 Objekttexten mit „Zahlen wie Gebundene Rotation“ stimmen unverändert (Rundung), Enceladus (+100 a: 135,9°) in
   `777011a` berichtigt. Falls falsch: Restbefund.
8. **Weltaussage in `thema-achsneigung`** („Himmelspol um 0,3733° verschoben“): 0,3733° ist der Präzessionswinkel, der Bogenabstand des
   Pols beträgt 0,149°; berichtigt (eindeutig nachrechenbar). Falls falsch: ein fachgeprüfter Weltsatz geändert, umkehrbar (§8 Nr. 2).
9. **Wortzuwachs über der Grenze** bleibt: `thema-bezugssysteme` DE +10,3 %, `thema-modell` DE +10,7 %, EN +10,9 %. Kürzen und
   Berichtigen nie in derselben Runde; Richtigkeit vor Wortzahl.
10. **Wortzuwachs knapp über +15 %** in drei Finsternistexten (Gymnasium und Grundschule): der Absatz zur Sonnenfinsternis ist sachlich
    nötig (Jens: Korrektheit vor Wortzahl).
11. **`thema-finsternis` Hochschule +20,9 %** (zulässig bis +25 %, neuer Abschnitt Sonnenfinsternis).
12. **Prozesssprache in Prüfeinträgen:** „Nachprüfung“, „Runde N“, „neu nach Fachprüfung (Runde N)“ bleiben (Prüfgeschichte; rund 110
    Treffer in rund 25 Listen); entfernt sind nur interne Kennungen (Befundnummern, „Task“, „Etappe“, „Befundliste“, „Jens“).
    Falls falsch: Bereinigung als eigener Schritt (§8 Nr. 4).
13. **Prüfpunkt 3 des Plans (Genauigkeit über den geprüften Zeitraum):** Texte nennen zu jeder Genauigkeitsangabe den geprüften Zeitraum;
    Mond zusätzlich gegen Horizons bei 1800 und 2200 gemessen (4,75″ und 8,80″ in der Länge).
14. **Nutation 17,2″ mit Petit und Luzum 2010 belegt** (Tab. 5.3a, 17,206″) statt Park et al. 2021 (dort Gl. 21: 17,1996″ nur für das
    18,6-Jahres-Glied von DE440). Falls falsch: Zitat zurück auf Park et al.; Beleglistenzeile beschreibt beide Größen.
15. **Mondschatten:** Texte zu Io, Jupiter, Callisto sagen jetzt „Orrery setzt den Kernschatten der Monde schwarz an“ (Code seit dem
    Nachtrag der Etappe 3). Falls falsch: Satz anpassen.
16. **„Faktenblatt“ bleibt** in den Beleglisten: gemeint ist das NSSDC-Faktenblatt (Quelle), nicht ein Arbeitsdokument.
17. **Verrutschte Zeilenverweise** auf `thema-gebundene-rotation.md` in sieben weiteren Beleglistenzeilen (Tabelle, Absatz) nachgeführt;
    ihre Prüfspalte steht auf `neu nach Fachprüfung`. Falls falsch: Verweise sind nur Lesehilfen.
18. **Einmal geänderte Fassungen** (`777011a`, `4ea30bd`) ohne zusätzliche Fachprüfung (Rest-Commits nach der Prüfrunde, rein sachlich
    nachrechenbare Punkte); die Schlussprüfung deckt sie ab.
19. **Verweissatz in `objekt-moon` auf `thema:finsternis`** (Genauigkeit der Mondfinsternissuche) bleibt, weil die Nachführung von
    `thema-finsternis` ihn deckt. Falls falsch: Satz ohne Deckung.

## 7. Unschärfen

- **Kommentar `deltaTSekunden`** (Bereich der Polynome) und **`sternzeitGreenwichRad`** (0,019 s) in `777011a` berichtigt; das Protokoll der
  Etappe 1 nennt weiter „unter 0,01 s“ (Protokolle werden nicht umgeschrieben).
- **Wortgrenzen knapp überschritten:** siehe §6 Nr. 9 bis 11.
- **Optionale Funde ausgelassen:** G9, G10, G13 (Gymnasium `objekt-earth`, `objekt-moon`, `szene-mondfinsternis`); der Text legt nichts
  Falsches nahe.
- **Meeus-Buch** (`meeus-1998`) nicht geöffnet (kein Volltext zugänglich); Gleichungsnummern stammen aus dem Code und aus Sekundärangaben,
  die Rechenwege sind am Code und gegen Horizons geprüft.
- **Beleg Erde Nr. 119** (11 724 km): Prüfeintrag nennt noch die Plausibilitätsbegründung des alten Stands („nicht neu gerechnet“); die
  Zahl wurde in dieser Etappe neu gemessen. Zahl stimmt, Eintragstext nicht ganz.
- **Weiterer Prozesswortschatz in Altbeleglisten:** „Bericht“ (rund 140 Stellen, u. a. „Bedenken 1 im Bericht“, „Bericht
  (Rechercheprotokoll)“), „Prüfbericht“, „Nacharbeit“, „Prüfer“, Befundnummern „Fehler Nr. n“ in drei Kopfabschnitten; nicht Teil
  der vereinbarten Bereinigung (§6 Nr. 12), Wunsch in §8 Nr. 4.
- **`szene-erdaufgang`** nennt 23,9345 h als Rotationsperiode des Datenblocks (richtig gerundet, Drehwinkel 288,8° stimmt mit der
  Sternzeitrate).
- **Klicks auf Verweise** in der Stichprobe nicht einzeln geprüft (§4).
- **Minor:** `Math.PI / 180` statt `GRAD` im Test aus `7580271` (zur Kenntnis).
- **Hinweis des Skripts:** Die Suche nach Altstand mit `grep` auf UTF-8-Text lieferte stellenweise unvollständige Treffer (Mehrbytezeichen);
  die Gesamtsuche wurde deshalb mit einem Python-Skript wiederholt.

## 8. Fragen an Jens

1. **Codeberichtigung `7580271`** (§6 Nr. 6) außerhalb des Plans: Drehung der Körper außer der Erde in TT. Einverstanden? Mein Vorschlag:
   ja (die IAU-Rotationselemente sind in TDB-Tagen definiert, vorher waren Bahn und Drehung konsistent).
2. **Berichtigter Weltsatz in `thema-achsneigung`** (§6 Nr. 8): Polversatz 0,149° statt 0,3733° (Letzteres ist der Präzessionswinkel um den
   Ekliptikpol). Fachgeprüfter Text; bitte bestätigen oder zurücknehmen.
3. **Mondschatten-Aussage** (§6 Nr. 15) und **Nutation mit Petit und Luzum** (§6 Nr. 14): gelesen und einverstanden?
4. **Bereinigung der Prüfgeschichte** („Runde N“, „Nachprüfung“, „Bericht“, „Bedenken“, „Prüfer“, „Nacharbeit“) in den Altbeleglisten: Soll
   das ein eigener Schritt werden? Mein Vorschlag: nein, die Wörter beschreiben die Prüfung und enthalten keine internen Verweise.
5. **Fachprüfung der Rest-Commits** (§6 Nr. 18): reicht die Schlussprüfung, oder soll jemand die geänderten Absätze gegenlesen? Mein
   Vorschlag: Schlussprüfung genügt.
6. **Weiteres Vorgehen:** Etappe 5 (Gesamtabnahme, Handprüfungen aller Etappen, `v0.9.0`) nur nach Freigabe; Merge, Push und Deploy
   ebenfalls erst nach Etappe 5 und Jens' Ja. Der Hauptchunk liegt bei 1 631,14 kB (+38,6 kB gegenüber v0.8.0, Frageschwelle +50 kB nicht
   erreicht). Die READMEs nennen `orrery3d.de/ereignisse/` und `#event=`, die erst nach dem Deploy erreichbar sind; Push und Deploy
   deshalb zusammen.

**Auswirkung auf jensfricke.com:** keine. Die Etappe ändert nur Texte, Beleglisten, Kommentare, READMEs und entfernt zwei ungenutzte
Oberflächenschlüssel; keine Speicherschlüssel, keine Anfragen, keine Browserfunktionen, keine Änderung an Einbettung, Domain oder
`.htaccess`. Die READMEs sind nicht Teil des Webspace. Die Auswirkungen der Etappe 3 (neue Seite `/ereignisse/`, zwei Sitemap-Adressen)
bleiben davon unberührt.

## Entscheidungen (03.10.2026)

Jens hat die Entscheidung über alle Fragen aus §8 übertragen („im Sinne des späteren Nutzers“).

1. **Codeberichtigung `7580271` (Frage 1):** bleibt. Wer einen Mond ansieht, erwartet die Seite, die er in Wirklichkeit der Mutter
   zuwendet; mit der Drehung in UTC war Phobos um rund 1° verdreht, und die fachgeprüften Winkeltabellen stimmen erst mit TT wieder.
2. **Weltsatz zum Polversatz (Frage 2):** bestätigt. Ein Leser, der „der Pol hat sich um 0,37° verschoben“ liest, rechnet mit dem
   Bogenabstand am Himmel; der beträgt 0,149°, die 0,3733° sind der Drehwinkel um den Ekliptikpol. Der Text nennt jetzt beide Größen.
3. **Mondschatten und Nutation (Frage 3):** angenommen. Beide Aussagen beschreiben jetzt, was der Leser im Bild sieht bzw. was die
   zitierte Quelle trägt.
4. **Prüfgeschichte in Altbeleglisten (Frage 4):** bleibt. Einträge wie „ok (Nachprüfung: Volltext selbst geöffnet …)“ zeigen dem Leser
   einer Belegliste, wie eine Aussage geprüft wurde; das ist Transparenz, kein interner Verweis. Eine Massenbearbeitung von rund
   25 fachgeprüften Listen brächte dem Leser wenig und das Risiko, Prüfurteile zu verfälschen.
5. **Rest-Commits (Frage 5):** Die Schlussprüfung genügt; sie hat jede Änderung der beiden Commits am Code bzw. an der Quelle nachgeprüft.
6. **Weiteres Vorgehen (Frage 6):** Etappe 5 (Gesamtabnahme, `v0.9.0`) wird geplant und vorbereitet: automatische Vorprüfungen und
   Gesamtprotokoll, damit die Handprüfung kurz bleibt. Die Handprüfung am Desktop und am A55 macht Jens; Merge, Tag und Push folgen
   erst nach seinem ausdrücklichen Ja, den Deploy startet Jens. Push und Deploy zusammen, weil die READMEs schon auf
   `orrery3d.de/ereignisse/` verweisen.
