# Abnahme Gestaltung, Etappen 3 und 4: Bedienung und Demo

## 1. Umfang und Commits

Entwurf `docs/superpowers/specs/2026-12-22-gestaltung-design.md` (§6, §7, §10), Plan
`docs/superpowers/plans/2026-12-22-gestaltung-etappe3.md`. Die Seitenspalte weicht fünf Werkzeugen, einer Zeitleiste,
einer Suche und einer Ecke oben rechts; der Infotext kommt bei Auswahl, das Bild rückt in die freie Fläche. Nach dem
Start und bei Ruhe läuft eine Kamerafahrt ohne Oberfläche. Stand der Abnahme: `2564a80` auf `gestaltung`;
Vergleichsstand vor der Umgestaltung: `155d6b3`.

Commits: `7fb363e`, `eba7b38` (Farben, Symbole, Schalter), `42e77a3`, `b1988e0` (Werkzeugleiste), `b496f84`, `627a75e`
(Zeitleiste), `385bbb4`, `e4d531f` (Suche, Tagseite), `7f943f7`, `9f8639d` (Infotext, Bildmitte), `fd81f3f`, `5554b42`,
`c1d66c1`, `255776f` (Demo), `9449a51`, `2564a80` (Texte, Belege, Entwicklerdoku) und `a4f0168` (Nacharbeit).
`sim/` ist unverändert.

## 2. Prüfläufe (22.12.2026, Stand `2564a80`)

| Prüfung | Ergebnis |
|---|---|
| Lint | ohne Befund |
| Typen (`tsc -b --noEmit`) | ohne Befund |
| Tests | 6707 bestanden (vorher 6380) |
| Build | erfolgreich; Hauptchunk 1 675,26 kB (gzip 471,87 kB), vorher 1 644,00 kB (gzip 458,21 kB): +31,26 kB (§8 Nr. 1) |

## 3. Messungen

Chrome 159, RTX 4060, Stufe „hoch“, gesteuert per Skript, je frischer Kontext. Firefox, das A55 und ein Controller
wurden nicht gemessen.

### 3.1 Verdeckte Fläche

Vereinigung der Rechtecke aller Bedienflächen samt Schriftzug.

| Format | in Ruhe | mit Infotext | Grenze |
|---|---|---|---|
| 1600×900 | 6,5 % | 27,8 % | 15 % / 30 % |
| 412×892, Touch | 16,8 % | 55,5 % | keine |
| 892×412, Touch | 26,5 % | 53,6 % | keine |

Vor der Umgestaltung waren es in Ruhe rund 34 % (Entwurf §1, 1920×1080).

### 3.2 Funktionen aus Entwurf §6.1

Jede Zeile wurde angeklickt und am Zustand der App geprüft. Zahl = Klicks aus dem Ruhezustand.

| Funktion | Weg | Klicks |
|---|---|---|
| Körper anfliegen; ein-/ausblenden; Monde aufklappen; ganzes System | Körper → Zeile | 2 |
| Körper suchen | Suchfeld, tippen, Eingabetaste | 1 |
| Pause, Fortsetzen, Rückwärts, Vorwärts, Tempo, Jetzt | Zeitleiste | 1 |
| Datum wählen | Datum → Übernehmen | 2 |
| Maßstab-Vorgabe | Darstellung → Vorgabe | 2 |
| Maßstab-Regler | Darstellung → Feineinstellung → Regler | 3 |
| Schalter (Bahnlinien, Wolken …); im Himmel Spuren | Darstellung → Schalter | 2 |
| Vier Lichtregler | Darstellung → Feineinstellung (Licht) → Regler | 3 |
| Kino starten, nächste Szene, Szene aus der Liste | Kino → Knopf | 2 |
| Im laufenden Kino „Nächste“, „Beenden“ | Zeitleiste | 1 |
| Mischen, Bei Eingabe anhalten, Demo beim Start und bei Ruhe, Startwert | Kino → Mehr → Schalter | 3 |
| Ereignis ansehen / beenden | Ereignisse → Eintrag / Zeitleiste | 2 / 1 |
| Kameramodus, Blickwinkel, Abstand, „Von der Erde“ | Kamera → Knopf oder Regler | 2 |
| Lupe und Bildwinkel (in der Himmelsansicht) | Kamera → Regler | 2 |
| Link kopieren, Einbetten, Zurücksetzen, Sitzung merken | ⤴ → Eintrag | 2 |
| Ansicht speichern, laden, umbenennen, löschen, exportieren, importieren | ⤴ → Eintrag | 2 |
| Info und Hilfe | ? | 1 |
| Tastenkürzel | ? → Verweis auf die Steuerungskarte (oder Taste ?) | 2 |
| Demo ansehen | ? → Demo ansehen | 2 |
| Sprache | Schalter oben rechts | 1 |
| Infotext öffnen; Quellen aufklappen | Knopf „… : Text lesen“; Zeile „Quellen“ | 1; 1 |

Alle Werte liegen in den Grenzen (2, Feineinstellungen 3). Die Musikbedienung (Kino → Mehr) war nicht prüfbar, weil
keine Musik hinterlegt ist. Konsole ohne Meldung.

### 3.3 Kontrast

Untergrund aus Bildschirmpixeln unter den Glyphen (ungünstigstes 1 %), Schriftfarbe aus dem Stil. Drei Untergründe:
leerer Himmel, die Sonne bildfüllend nah, eine reinweiße Fläche hinter der Oberfläche (schlechtester denkbarer Fall).

| Text | Himmel | Sonne | Weiß |
|---|---|---|---|
| Fließtext, Überschrift, Schalterzeile, Datum | ≥ 16,3 | ≥ 10,7 | ≥ 8,9 |
| Leiser Text (Fakten, Werkzeugnamen, Tempo, Platzhalter, Abschnittstitel) | ≥ 8,6 | ≥ 6,1 | ≥ 4,65 |
| Aktive Schaltflächen (Werkzeug, Vorgabe, Niveau) | ≥ 9,1 | ≥ 6,5 | ≥ 4,8 |

Alle Werte liegen über 4,5 : 1. Nicht gemessen: Namen im Bild, Hinweiszeile der Demo und der Schriftzug, die ohne
Fläche direkt über dem Bild stehen (§7).

### 3.4 Touchgerät

412×892 und 892×412: Ruhe, alle fünf Werkzeuge mit aufgeklappten Abschnitten (oben und unten gerollt), ⤴, Infotext mit
Quellen. Kleinstes Bedienziel 44 px, keines darunter (Verweise im Fließtext nicht gezählt), kein Überlauf in Breite oder
Höhe, Konsole leer.

### 3.5 Bildrate

2560×1440, Zähler je Bild über 10 s.

| Ansicht | Mittel (Bilder/s) | Median | 99-%-Wert | längstes Bild |
|---|---|---|---|---|
| Oberfläche aus (Taste H) | 148 | 8,2 ms | 12,5 ms | 12,7 ms |
| Ruhe mit Leisten | 131 | 8,3 ms | 12,6 ms | 12,7 ms |
| Infotext offen (Saturn) | 133 | 8,3 ms | 12,6 ms | 12,8 ms |
| Demo | 138 / 140 | 8,3 ms | 12,6 ms | 16,8 ms |

Kein Bild dauerte länger als die 16,9 ms eines Bildes bei 59 Hz.

### 3.6 Demo

- **Start** (gebaute Fassung, lokal ausgeliefert, 1600×900, drei Läufe): erster Inhalt nach 0,65 bis 0,80 s, die
  Aufblende beginnt nach 1,26 bis 1,34 s, das Bild steht ganz nach 3,07 bis 3,15 s. Langsames Netz nicht gemessen.
- **Umlauf:** 164 s (Grenze rund drei Minuten), sechs Stationen in der vorgesehenen Reihenfolge, danach wieder die Erde.
  Keine Oberfläche sichtbar, keine ungültigen Lagen, längstes Bild 29 ms.
- **Ruck** (Abweichung vom gleichmäßigen Weg je Bild, Bahn mit 60 Schritten je Sekunde durchgerechnet, 16:9 und
  412×892): Lage höchstens 0,2 % des Abstands, Blick höchstens 0,005°. Die schnellste Bewegung ist das Herausziehen von
  Neptun: 3,3 % des Abstands und 0,48° Blick (Hochformat 0,53°) je Bild. Live aufgezeichnet änderte sich der Blickschritt
  von Bild zu Bild um höchstens 0,003°.
- **Wecken aus Ruhe** (Stand vor der Nacharbeit; Taste, Klick, Mausrad; Saturn mit Infotext, Uhr angehalten, Bahnlinien aus): Rückflug 3,5 s,
  danach Kamera, Zeit, Darstellung, Sichtbarkeit, Infotext und Maßstab Feld für Feld wie vorher.
- **Erstbesuch:** Nach dem Wecken bleibt die Kamera an der Erde, Zeit läuft mit dem Tempo der Station, der Hinweis
  „Ziehen dreht, Mausrad zoomt, Klick auf einen Körper fliegt hin“ erscheint; keine Karte.
- **Weniger Bewegung:** keine Demo, weder nach dem Start noch bei Ruhe; Übergänge und Einblendungen auf 10 ms gekürzt.
  „Demo ansehen“ von Hand bleibt möglich.

### 3.7 Links und Einbettung

| Aufruf | Demo | Ergebnis |
|---|---|---|
| `#body=jupiter` | nein | Jupiter mit Infotext |
| `#date=2027-08-02T10:06Z` | nein | Datum übernommen, Übersicht |
| `#scene=marsschleife` | nein | Kino läuft; Konsolenwarnung: Vollbild ohne Geste verweigert (bekannt) |
| `#event=sofi-2026-08-12&lang=en` | nein | Ereignisansicht, englisch |
| `#ui=off` | nein | ohne Oberfläche |
| `#p=…` (alt, nur Datum und Ziel) | nein | Mars zum alten Datum |
| `#p=…` (alt, mit Maßstab, Sichtbarkeit, Sprache) | nein | Saturn, englisch |
| iframe ohne Parameter | nein | eingebettet, ohne Oberfläche, Knopf „orrery3d.de ↗“, Konsole leer |

**Bilder** (in `.playwright-mcp/t9/`): `desktop-ruhe.png`, `desktop-info.png`, `k-sonne-mit.png` (Kontrast vor der
Sonne), `handy-892-ruhe.png`.

## 4. Datenschutz

Gebaute Fassung: Start mit Demo, Wecken, Körperwahl, Schalter, Kino, Ereignis, Link und Einbettung kopieren, Sprache,
„Demo ansehen“, Neuladen.

| | vorher | jetzt |
|---|---|---|
| `localStorage` | `orrery.infokarte.gesehen.v1`, `orrery.sitzung.v1` | gleich |
| `sessionStorage`, Cookies, IndexedDB, Service Worker, Cache-Speicher | leer | gleich |
| Netzanfragen | 92, nur eigener Host (und `blob:`), nur GET | 102, nur eigener Host (und `blob:`), nur GET |

Keine neuen Schlüssel, Hosts oder Berechtigungen. `orrery.sitzungMerken` und `orrery.ansichten.v1` entstehen wie bisher
erst durch Schalter und gespeicherte Ansicht. Die Demo hält den Bildschirm nicht wach (laut Code nur das Kino).

**Homepage-Projekt jensfricke.com:** Zwei Inhalte haben sich geändert. `orrery.infokarte.gesehen.v1` merkt jetzt auch,
dass der Hinweis zur Steuerung gezeigt wurde; die Info-Karte öffnet sich nicht mehr von selbst.
`orrery.sitzung.v1` enthält `ui.demoBeiRuhe`, sobald die Demo abgeschaltet ist. Die Beschreibung dort ist zu prüfen
(§8 Nr. 2). Domain, Deploy-Ziel, `.htaccess`, Einbettung, Name und Lizenz sind unverändert.

## 5. Handprüfung (Jens)

Von Jens am 22.12.2026 insgesamt mit „ok“ bestätigt, ohne Einzelergebnisse. Desktop mit `npm run dev`, A55 mit `npm run dev -- --host`. Die Zeilen aus Etappe 2 gelten
weiter; statt „Bedienung“ und „◐“ führen jetzt die Werkzeuge „Körper“, „Darstellung“ und „Ereignisse“ dorthin.

| Gerät | Schritt | Erwartung | Ergebnis |
|---|---|---|---|
| Firefox | Seite ohne gespeicherte Sitzung öffnen | Dunkel, dann blendet die Erde auf; Hinweis, wie man die Demo beendet | |
| Firefox | Demo drei Minuten ansehen | Ruhige Fahrt ohne Schnitt und Ruckeln, sechs Stationen | |
| Firefox | Maus bewegen, dann klicken | Bewegung zeigt nur den Hinweis; der Klick weckt und löst nichts aus | |
| Firefox | Datum anklicken, Tag im Kalender wählen, „Übernehmen“ | Kalender öffnet lesbar (dunkel), Datum gilt | |
| Firefox | Während der Demo den Tab wechseln, nach einer Minute zurück | Die Fahrt läuft ohne Sprung weiter | |
| Chrome | Saturn wählen, Zeit anhalten, zwei Minuten warten (Infotext offen: fünf), Taste drücken | Demo startet; Blende zurück zu Saturn, Datum, Tempo, Pause und Text wie vorher | |
| Chrome | Alle fünf Werkzeuge, ⤴ und ? öffnen; Esc | Immer nur ein Fenster; Esc schließt erst das Fenster, dann Kino, Ereignis, Himmelsansicht | |
| Chrome | Suchfeld: „tit“, Eingabetaste | Flug zu Titan auf der beleuchteten Seite | |
| Chrome | Tasten H, F, K, G, C, N, I, L, Leertaste, Pfeile | Wirken wie bisher | |
| Chrome | Sonnenfinsternis ansehen, Pause, Weiter, Beenden | Haltepunkt bleibt nach Pause erhalten; Ansicht wie vorher | |
| A55 | Seite öffnen, Demo ansehen, tippen | Tippen weckt nur; Hinweis in der Touch-Fassung | |
| A55 | Körper antippen, Name über der Zeitzeile antippen; Adressleiste ein- und ausfahren | Bogen (rund 46 % der Höhe) bleibt ganz sichtbar, × erreichbar, Körper in der freien Fläche | |
| A55 | Einen Körper im Bild doppelt antippen | Flug dorthin, Ankunft auf der Tagseite, kein zweites Ziel | |
| A55 quer | Werkzeuge und Infotext öffnen und schließen | Bogen von links, nichts überlappt, Fokus kehrt zurück | |
| A55 | ⤴ → Link kopieren | Teilen-Dialog des Geräts | |
| Controller | In der Demo eine Taste drücken (auch während des Abblendens) | Demo endet mit dem ersten Druck, sonst keine Wirkung; nach dem Abblenden wirkt der nächste | |
| Controller | Karte oder Werkzeug offen, B drücken, dann nochmals | Zuerst schließt Karte bzw. Werkzeug, danach Draufsicht | |

## 6. Entscheidungen

1. **Demo im selben Plan wie die Bedienung:** beides wird gemeinsam abgenommen.
2. *(ersetzt, siehe „Nacharbeit nach der Handprüfung“)* **Kein Rückflug aus Flug, Verfolgung, Himmel oder Kino:** der seltene Fall wird gesetzt, die Kameradämpfung gleitet.
3. **Ereignisse als Werkzeug, Ankunft auf der Tagseite:** so im Klickmodell abgenommen, geht Entwurf §6.1 vor.
4. **Eigene Arbeitsordner von der Codeprüfung ausgenommen:** nicht versioniert.
5. **Kinostart lässt den Infobogen offen:** Szenen starten aus seinem Text.
6. **Ereigniszeile mit Pause/Weiter:** keine Funktion soll entfallen.
7. **Klick neben die Datumswahl schließt nur:** kein unbeabsichtigter Flug.
8. **Pausieren im Ereignis behält den Haltepunkt:** Pause ist jetzt ein sichtbarer Knopf.
9. **Wurzelzeile der Körperliste nicht zuklappbar:** eine leere Liste nützt niemandem.
10. **Tagseite auch aus Kino oder Flug:** „schon gewählt“ meint nur die laufende Umlaufansicht.
11. **Suchfeld öffnet bei Klick, Tippen und „/“, nicht beim Tab-Durchlauf:** Tab schlösse sonst andere Werkzeuge.
12. **Modus „frei“ zählt als nicht gewählt:** die Fahrt führt zur Tagseite.
13. **Bildmitte in der wirklich freien Fläche** statt halber Bogenhöhe: besseres Bild.
14. **× und Öffnen des Textes sind eine Wahl für alles, auch im Kino:** vorhersehbar.
15. *(ersetzt, siehe „Nacharbeit nach der Handprüfung“)* **Rückflug 3,5 s, zu Monden mit Planet im Weg bis 6 s:** ruhiges Bild geht vor fester Zahl.
16. **Nach dem ersten Wecken bleibt das Tempo der Station:** mit 1 Tag/s drehte sich die Erde einmal je Sekunde.
17. **Startdemo mit gemerkter Sitzung fährt ab heute:** das Aufwachen führt zum Sitzungsdatum.
18. **Ein Link übernimmt „Demo bei Ruhe“ aus der Sitzung:** die Einstellung gehört dem Besucher.

## 7. Unschärfen

- Ereignisansicht hochkant mit offenem Text: die Erde ragt aus der freien Fläche (gehört zur Neugestaltung der
  Sonnenfinsternis-Ansicht).
- Der Hinweis kann am Handy den Körpernamen überdecken.
- Schriftzug „Orrery“ ohne Fläche: vor sehr hellem Bild kaum lesbar.
- Zwei verschiedene Ziele innerhalb von 500 ms und wenigen Pixeln angetippt führen zum ersten.
- Taste I nach 3 s Kino-Ruhe öffnet den Text ohne Fokus. Die Bogenhöhe (46vh) und die Fensterhöhe können bei
  eingeblendeter Adressleiste voneinander abweichen.
- Schließt ein Erstbesucher die Seite in der Demo, wird keine Sitzung gesichert; der nächste Besuch beginnt wieder wie
  der erste.
- Controller und Tab-Wechsel während der Demo sind nur durch Tests geprüft. Bilder je Station stammen aus der Umsetzung.

## 8. Fragen an Jens

1. **Hauptchunk:** 1 675,26 kB liegen 32,7 kB über der Schwelle (1 592,53 kB + 50 kB). Der Literaturkatalog allein
   macht verdichtet 221,8 kB aus, gzip 61,5 kB, rund 13 % der 471,87 kB Übertragung (Modul einzeln gemessen; die
   Quellenkarten dazu nur 4,6 kB). Er wird erst beim Lesen der Quellen gebraucht. (Empfehlung: Katalog nachladen, als
   eigener kleiner Schritt nach der Handprüfung; der Hauptchunk läge dann bei rund 1 450 kB.)
2. **Datenschutztext** im Homepage-Projekt prüfen und nachziehen (§4)? (Empfehlung: ja, vor der Veröffentlichung.)
3. **Handprüfung** nach §5.
4. **Freigabe:** Merge, Push, Tag und Deploy bleiben bis zu deinem Ja offen.

## Nachtrag (22.12.2026)

- Verweise im Fließtext halten am Touchgerät jetzt den Zeilenabstand (22,7 px je Zeile, 412×915 gemessen); ihre
  Trefferfläche ist 39 px hoch.
- Ein Link mit `body=` zeigt den Körper wie ein Klick von der beleuchteten Seite. Winkel aus `p=` bleiben unverändert.
- Die drei Korrekturen der Doku-Seiten von `master` sind eingemischt, die Ereignisseite bindet ihr Stylesheet ebenso
  mit Inhaltskennung ein. Die Making-of-Seiten sind nachgeführt (`docs/entstehung-abnahme.md`).
- Endstand: 6713 Tests, Typprüfung und Lint ohne Befund, Hauptchunk 1 675,40 kB (gzip 471,92 kB).

## Nacharbeit nach der Handprüfung

**Befunde:** Ein Klick in die Demo löste einen schnellen Rückflug aus. Ein Link in einem schon offenen Tab blieb ohne
Wirkung. In der Ereignisansicht sprang die Kamera beim Klick auf den gezeigten Körper von 22 299 auf 2 548 400 km, und
Betreten wie Verlassen wechselten schlagartig.

**Behebung:** Eine Blende (0,5 s ab, 0,9 s auf) ersetzt Rückflug und gleitendes Datum und deckt auch die Wechsel der
Ereignisansicht. Der Klick auf deren Körper bewegt die Kamera nicht mehr. Ein gültiger Link im offenen Tab lädt neu.

**Messwerte** (1280×720, Bildstrom mit rund 100 Bildern je Sekunde, mittlere Helligkeit 0–255):

- **Wecken** (vorher Saturn): 35 → 8,4 → 21,5, zwischen zwei Bildern höchstens 1,2. Der Zustand wechselt bei
  Deckkraft 1, ganz dunkel ist es 0,12 s. Kamera, Zeit, Anzeige, Sichtbarkeit, Infotext und Maßstab danach gleich.
- **Esc im Ereignis** (`sofi-2026-08-12`): 28,1 → 9,9 → 20,3, höchstens 1,1 zwischen zwei Bildern, Wechsel bei Deckkraft 1.
- **Klick auf die Erde im Ereignis:** Abstand vor und nach dem Klick 22 298,5 km.
- **Mars aus der Suche, Ereignis aus der Liste, „Beenden“:** alle über die Blende, Mars danach in 1 355 800 km.
- **Links im offenen Tab:** aus Demo und Kino, zweimal derselbe, im iframe: je einmal neu geladen; `#abschnitt` lädt
  nicht. Während der Demo gesichert war die Ansicht davor (Jupiter).
- **Ohne Bildschleife** steht die Fläche nach 3,5 s wieder offen; mit weniger Bewegung wechselt alles sofort.

**Ergänzt:**

- Auch Pos1, G und ein anderer Kameramodus im Werkzeug „Kamera“ verlassen das Ereignis über die Blende, ebenso führt sie
  von Ereignis und Himmelsansicht in die Demo. Flugtasten und Kino (C) wechseln direkt. Im Browser gemessen (Pos1, G,
  „Demo ansehen“ aus beiden): Der Zustand wechselt bei Deckkraft 1, sie ändert sich je Bild um höchstens 0,05.
- Eine gehaltene Eingabetaste löst nach der Blende bis zum Loslassen nichts mehr aus.
- Der Klick auf den gezeigten Körper merkt keine Auswahl mehr; sonst ging der Infotext erst nach dem Beenden auf. Über ≡
  bleibt er erreichbar.

- **Link nach erneutem Laden** (zweiter Befund von Jens: Link landet in der Demo, erst Esc zeigt die Finsternis): Der
  Start nimmt den Link aus der Adresse; wurde die Seite danach noch einmal geladen, begann sie mit Demo und Sitzung. Der
  Link steht jetzt zusätzlich im Verlaufseintrag des Tabs (`history.state`, kein Speicher der Seite). Neu geladen
  startet ein laufendes Ereignis wieder, sonst gilt die Sitzung, beides ohne Demo. Leer- und Satzzeichen hinter einem
  Wert stören nicht mehr, und ein Fragment mit bekanntem Schlüssel startet nie die Demo. Im Browser 14 Wege geprüft
  (Erstbesuch, Sitzung, Demo, neuer Tab, zweimal, neu geladen, beendet, Kopierreste): alle am Ziel.

- **Start ohne Anflug** (dritter Befund von Jens: „wird doppelt geladen“): Erst erschien das Sonnensystem, dann fuhr die
  Kamera rund 3 s zur Erde; im Entwicklungslauf baute StrictMode die Szene zweimal auf, davor blitzte es weiß. Jetzt steht
  das erste Bild am Ziel, der Vorhang öffnet sich mit geladenem Körper, StrictMode entfällt. Volles Bild nach rund 3 s
  statt 5 s.
- **Zweites Laden in Firefox** (vierter Befund: „lädt immer noch 2x“), in Firefox 162 mit 3D nachgestellt. Der
  Entwicklungsserver staute ein „Seite neu laden“ auf, weil ein Test Seiten im Projektordner anlegt, und schickte es der
  nächsten geöffneten Anwendung; diese Dateien beobachtet er nicht mehr. Der Build war davon nicht betroffen.
- **Offen, von Jens vertagt:** In seinem laufenden Firefox lädt ein Link in einem neuen Tab weiterhin zweimal, nachdem die
  Adresse auf `/Orrery/` gewechselt ist. In einem frischen Firefox-Profil lädt er genau einmal. Ursache unbekannt;
  Vermutung: eine Erweiterung (NoScript). Am Ziel kommt man in beiden Fällen an.
- **Links im offenen Tab ohne Neuladen:** Sie wirken jetzt über die Blende. Gemessen in Firefox aus Demo, Ereignis und mit
  neuem Ziel: Helligkeit 22 → 7,5 → 26,8 ohne Sprung, kein Ladevorgang; in Chromium zusätzlich Szene, Sprache, Datum und
  Himmelsansicht.
- **Blende in Firefox:** Sie dunkelte dort nicht ab, weil die Notöffnung dieselbe Eigenschaft animierte. Die Notöffnung
  läuft jetzt über die Sichtbarkeit.

Endstand: 6747 Tests, Hauptchunk 1 676,02 kB.

## Entscheidungen (22.12.2026)

- **Handprüfung:** Jens: „ok“, ohne Einzelbefunde.
- **Hauptchunk:** Der Literaturkatalog wird nicht nachgeladen. Die Grenze steigt auf 1 725 kB (Endstand 1 675,40 kB
  plus rund 50 kB); erst darüber steht die Frage wieder an.
- **Abschluss (22.12.2026):** Merge, Tag `v0.9.0` und Push von Jens freigegeben. Bilder im README, Vorschaubild und Hinweis ohne
  JavaScript zeigen das neue Bild. Der Datenschutztext wird im Homepage-Projekt nachgezogen.
