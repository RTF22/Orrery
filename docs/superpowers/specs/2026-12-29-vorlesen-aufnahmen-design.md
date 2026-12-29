# Vorlesen der Wissensseiten mit Aufnahmen

**Anlass (Jens, 29.12.2026):** „wie können wir das Vorlesen natürlicher machen?“ Nach einem Hörvergleich fiel die Wahl auf Qwen3-TTS mit einer eigens entworfenen Erzählerstimme.

## Ziel

Die Wissensseiten lesen mit einer natürlichen Stimme vor. Die Aufnahmen entstehen einmal vorab auf dem eigenen Rechner und liegen als MP3 auf dem eigenen Webspace: keine fremden Anfragen, keine laufenden Kosten. Fehlt eine Aufnahme oder passt sie nicht mehr zum Text, liest wie bisher die Stimme des Browsers.

**Nicht dabei:** Making-of- und Ereignisseiten (dort bleibt die Browserstimme), Hochschultexte, Vorlesen in der App.

## Entscheidungen

| Frage | Entscheidung | Grund |
|---|---|---|
| Stimme | deutsch: entworfene Stimme „Erzähler 2“; englisch: entworfene Stimme 3, warm amerikanisch | Hörvergleich |
| Umfang | alle 44 Seiten je Sprache und die Übersichten, zuerst Deutsch | Aufnahmen kosten nur Rechenzeit |
| Zwei Stufen | „Kurz erklärt“ und „Genauer erklärt“ starten getrennt, je ein Knopf an der Überschrift | ein Klick wählt und startet; niemand landet ungewollt im schwierigeren Text |
| Ende von „Kurz erklärt“ | anhalten und „Weiter mit ‚Genauer erklärt‘“ anbieten | Jens, 29.12.2026 |
| Lautstärke | stufenloser Regler in der Leiste | Jens, 29.12.2026 |
| Merken | Lautstärke und Tempo im Browser (`orrery.vorlesen.v1`) | sonst auf jeder Seite neu einzustellen |
| Dateien | je Seite eine MP3 (mono, 64 kbit/s) und eine JSON-Datei mit Text und Zeiten der Abschnitte, unter `public/wissen/ton/<sprache>/` | rund 1 MB je Seite, geladen erst beim Klick |
| Repository | Aufnahmen git-ignoriert wie `public/musik/`; Skripte, Sprechfassung und Referenzton der Stimme liegen im Repo | Größe; mit Referenzton und Skript bleiben sie wiederholbar |
| Gelesen wird | Titel, „Kurz erklärt“, „Genauer erklärt“ | Knöpfe, Bildhinweise, Quellenlisten und Karten stören beim Zuhören; das gilt auch für die Browserstimme |
| Kennzeichnung | „Computerstimme“ in der Vorleseleiste | Ehrlichkeit |

## Ablauf der Aufnahme

1. `texte.ts` liest die gebauten Seiten und zerlegt sie in dieselben Abschnitte wie das Vorleseskript.
2. `sprechfassung.ts` macht aus dem sichtbaren Text den gesprochenen: Zahlen, Einheiten, Zeichen und Abkürzungen ausgeschrieben („9,5 AE“ → „neun Komma fünf Astronomische Einheiten“), dazu eine Liste von Ausnahmen für Aussprachefehler. Der Text der Seite ändert sich nie.
3. `sprechen.py` spricht jeden Abschnitt einmal und legt ihn unter einer Kennung aus Sprechtext und Stimme ab. Ein abgebrochener Lauf setzt fort; nach einer Textänderung wird nur der betroffene Abschnitt neu gesprochen.
4. Jeder Abschnitt wird per Spracherkennung zurückgeschrieben und mit dem Sprechtext verglichen; Abweichungen werden neu gesprochen oder gemeldet.
5. Die Abschnitte einer Seite werden mit Pausen zusammengefügt und auf gleiche Lautheit gebracht.

## Wiedergabe

Knopf, Leiste, Absatzsprung, Tempo, Pause, Esc und Hervorhebung bleiben. Mit Aufnahme spielt ein `<audio>`-Element statt der Browserstimme; die Zeiten der Abschnitte stehen in der Seite. Der Build bindet eine Aufnahme nur ein, wenn alle Abschnitte wortgleich passen, und meldet veraltete.

- **An den Überschriften** steht je ein Knopf „Anhören“, mit Aufnahme samt Dauer. Er erscheint nur, wenn es eine Aufnahme oder eine passende Browserstimme gibt; ohne JavaScript fehlt er.
- **Der Lautsprecher in der Kopfzeile** beginnt mit dem Teil, der gerade zu sehen ist: oben auf der Seite mit Titel und „Kurz erklärt“, weiter unten mit „Genauer erklärt“.
- **Die Leiste** zeigt die Kapitel „Kurz“ und „Genauer“ mit dem laufenden Teil; ein Klick wechselt. Nach „Kurz erklärt“ hält die Wiedergabe an, und an dieser Stelle steht „Weiter mit ‚Genauer erklärt‘“ mit Dauer. Nach „Genauer erklärt“ schließt sie sich wie bisher.
- **Lautstärke:** Regler mit Maus, Finger und Tastatur, auch für die Browserstimme und damit auch auf Making-of- und Ereignisseiten. Wo der Browser die Lautstärke nicht ändern kann (iPhone, iPad), fehlt er.
- **Gemerkt** werden Lautstärke und Tempo erst, wenn jemand sie ändert. Ein Neuladen oder Seitenwechsel startet nie von selbst Ton.

### Lage und Gestaltung der Leiste

- **Form:** eine schwebende Kapsel in Nachtblau, auch auf hellen Seiten: Nebel in der Farbe des Körpers, fest erzeugte Sterne (nie hinter Schrift), goldene Haarlinie, weicher Verlauf zum Seitengrund.
- **Ab 900 px** unter der Kopfzeile im Seitenfluss; sie haftet beim Rollen dort, verdeckt also weder die untere Navigation noch das Seitenende. Bühne, Inhaltsverzeichnis und Sprungziele rechnen ihre Höhe ein. Beim Öffnen und Schließen mitten auf der Seite bleibt der Text im Fenster stehen; ganz oben rückt der Inhalt nach unten.
- **Unter 900 px** schwebend am unteren Rand: Tempo, Absatz zurück, Start/Pause, Absatz vor, Ton, Schließen; darunter Kapitel und Lautstärke, bei Aufnahme als letzte Zeile „Computerstimme“. Seitenende und per Tastatur erreichte Elemente rollen frei darüber.
- **Wer liest was:** links Kugelbild und Name, auf Seiten ohne Körper ein gezeichnetes Zeichen und der Name aus Brotkrumen- oder Kopfzeile. Zwischen 900 und 1199 px kleiner; im Halt entfällt dort der Name.
- **Bedienteile:** gewölbte Glasknöpfe; Start/Pause als leuchtende Sonne mit kreisendem Mond. Die Zeichen sind gezeichnet (SVG).
- **Kapitel:** „Kurz“ und „Genauer“ sind Rillen, breit nach Dauer (mit Browserstimme nach Textlänge, ohne Zeitangabe); ein Komet zeigt den Stand, ein Klick springt in den Teil. Seiten mit nur einem Teil haben eine einzelne Rille ohne Umschalter.
- **Halt:** „Weiter mit ‚Genauer erklärt‘“ steht in der Kapsel an der Stelle der Wiedergabeknöpfe.
- **Knöpfe an den Überschriften** starten nur („Anhören“). Läuft der Teil oder ist er pausiert, steht an ihrer Stelle der Hinweis „wird vorgelesen“, ohne dass sich etwas verschiebt.
- **Bewegung** nur, während gelesen wird, und nur über `transform` und `opacity`; keine bei `prefers-reduced-motion`. Ausnahmen beim Halt: Der Knopf wächst einmal ein und leuchtet viermal auf.
- **Gelesener Abschnitt:** rollt in die Mitte der freien Fläche; passt er nicht hinein, an ihren Anfang.


## Folgen

- Die Datenschutzerklärung für orrery3d.de (Homepage-Projekt) beschreibt das Vorlesen bisher nur über lokale Stimmen und nur auf den Doku-Seiten; sie braucht vor dem Hochladen einen Satz zu Audiodateien vom eigenen Server und den neuen Speicherschlüssel `orrery.vorlesen.v1` (Lautstärke und Tempo).
- `ASSETS.md`/`ASSETS.de.md` nennen Modell, Lizenz (Apache 2.0) und Herkunft der Stimme.
