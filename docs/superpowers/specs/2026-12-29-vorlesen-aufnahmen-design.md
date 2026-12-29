# Vorlesen der Wissensseiten mit Aufnahmen

**Anlass (Jens, 29.12.2026):** „wie können wir das Vorlesen natürlicher machen?“ Nach einem Hörvergleich fiel die Wahl auf Qwen3-TTS mit einer eigens entworfenen Erzählerstimme.

## Ziel

Die Wissensseiten lesen mit einer natürlichen Stimme vor. Die Aufnahmen entstehen einmal vorab auf dem eigenen Rechner und liegen als MP3 auf dem eigenen Webspace: keine fremden Anfragen, keine laufenden Kosten. Fehlt eine Aufnahme oder passt sie nicht mehr zum Text, liest wie bisher die Stimme des Browsers.

**Nicht dabei:** Making-of- und Ereignisseiten (dort bleibt die Browserstimme), Hochschultexte, Vorlesen in der App.

## Entscheidungen

| Frage | Entscheidung | Grund |
|---|---|---|
| Stimme | deutsch: entworfene Stimme „Erzähler 2“; englisch: offen, bis dahin Browserstimme | Hörvergleich |
| Umfang | alle 44 deutschen Seiten und die Übersicht | Aufnahmen kosten nur Rechenzeit |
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

## Folgen

- Die Datenschutzerklärung für orrery3d.de (Homepage-Projekt) beschreibt das Vorlesen bisher nur über lokale Stimmen und nur auf den Doku-Seiten; sie braucht vor dem Hochladen einen Satz zu Audiodateien vom eigenen Server.
- `ASSETS.md`/`ASSETS.de.md` nennen Modell, Lizenz (Apache 2.0) und Herkunft der Stimme.
