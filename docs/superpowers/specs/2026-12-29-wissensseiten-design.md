# Wissensseiten: Erklärtexte als statische Seiten unter /wissen/

Entwurf vom 29.12.2026, von Jens am selben Tag freigegeben.

## Anlass

Die geprüften Erklärtexte unter `src/data/texte/` sind nur in der laufenden App zu sehen. Suchmaschinen und Leser ohne JavaScript finden sie nicht. Der Build soll daraus eigene Seiten erzeugen, die ohne JavaScript lesbar sind und jeweils in die passende Ansicht der Simulation führen.

**Umfang:** 9 Themen und 35 Himmelskörper in zwei Sprachen = 88 Seiten, dazu 2 Übersichten und 1 Sprachwahl. Die Sitemap wächst von 7 auf 97 Adressen.

**Schon geprüft (nur gelesen, nichts geändert):**
- `markdownParser.ts` läuft unverändert im Build-Skript. Alle 176 betroffenen Texte sind damit eingelesen: 822 Verweise, alle auflösbar. Ein zweiter Parser ist nicht nötig, nur eine kleine HTML-Ausgabe.
- Diese Texte enthalten keine Formeln und keine Tabellen. `texUebersetzer.ts` wird erst für Hochschultexte gebraucht.
- `src/data/verweise.ts` und `src/data/index.ts` lassen sich im Build-Skript nicht laden. Die Verweisauflösung bekommt deshalb eine kleine eigene Funktion; ein Test vergleicht sie mit der App.

## Adressen

`/wissen/<sprache>/<slug>/`, Übersicht `/wissen/<sprache>/`, Sprachwahl `/wissen/` (noindex).

**Körper:** Slug = kleingeschriebener Name der jeweiligen Sprache, z. B. `/wissen/de/erde/` und `/wissen/en/earth/`, `/wissen/de/kallisto/` und `/wissen/en/callisto/`.

**Themen mit Titel und Zuordnung zur Ansicht:**

| Thema | Slug de / en | Titel de / en | „In Orrery ansehen“ |
|---|---|---|---|
| finsternis | `finsternisse` / `eclipses` | Wie entsteht eine Sonnen- oder Mondfinsternis? / How do solar and lunar eclipses happen? | `event=sofi-2027-08-02` (total), zweiter Link `scene=mondfinsternis` |
| ringe | `planetenringe` / `planetary-rings` | Welche Planeten haben Ringe und woraus bestehen sie? / Which planets have rings, and what are they made of? | `scene=ringdurchflug` * |
| gebundene-rotation | `gebundene-rotation` / `tidal-locking` | Warum sehen wir immer dieselbe Seite des Mondes? / Why do we always see the same side of the Moon? | `scene=pluto-charon` * |
| kirkwood-luecken | `kirkwood-luecken` / `kirkwood-gaps` | Kirkwood-Lücken: Warum hat der Asteroidengürtel Lücken? / Kirkwood gaps: why are there gaps in the asteroid belt? | `scene=ceres-guertel` * |
| achsneigung | `achsneigung` / `axial-tilt` | Achsneigung: Warum gibt es Jahreszeiten? / Axial tilt: why are there seasons? | `scene=uranus-gekippt` * |
| zwergplaneten | `zwergplaneten` / `dwarf-planets` | Warum ist Pluto kein Planet mehr? Zwergplaneten erklärt / Why is Pluto no longer a planet? Dwarf planets explained | `scene=pluto-charon` |
| bahnelemente | `bahnelemente` / `orbital-elements` | Bahnelemente: Wie beschreibt man die Bahn eines Planeten? / Orbital elements: how is a planet's orbit described? | `scene=merkurjagd` (Merkur steht im Text als Beispiel) |
| modell | `grenzen-des-modells` / `limits-of-the-model` | Wie genau ist Orrery? Die Grenzen des Modells / How accurate is Orrery? The limits of the model | `scene=systemblick` |
| sonnensystem | `sonnensystem` / `solar-system` | Das Sonnensystem: Aufbau, Planeten und was ein Orrery ist / The Solar System: its structure, its planets and what an orrery is | `scene=systemblick` * |

\* Diese Szene nennt der Text selbst.

Slugs stehen nach der Veröffentlichung fest: Der Upload löscht alte Ordner nicht, ein späterer Wechsel hinterließe doppelte Seiten.

**Titel und Beschreibungen:** Die vollständige Liste (88 Titel, 88 Beschreibungen, 2 Übersichtstexte) liegt Jens mit dem Piloten vor. Vor seiner Freigabe entstehen die übrigen Seiten nicht. Für den Piloten:
- de: „Wann verdeckt der Mond die Sonne, und wann steht er im Schatten der Erde? Kurz und genauer erklärt, mit Links in die 3D-Simulation Orrery.“
- en: “When does the Moon cover the Sun, and when does it enter the Earth's shadow? Explained briefly and in more detail, with links to the 3D simulation Orrery.”

## Aufbau einer Seite

```
Orrery  Wissen                    ◐  🔊  DE | EN
Orrery › Wissen › Finsternisse
Wie entsteht eine Sonnen- oder Mondfinsternis?     (h1)
[ In Orrery ansehen ]   Mondfinsternis ansehen
Kurz erklärt                                       (h2, Text Grundschule)
Genauer erklärt                                    (h2, Text Gymnasium)
Alle Finsternisse 2026–2035                        (nur auf dieser Seite)
Fußzeile wie bisher (CC BY-SA 4.0), neu mit Link „Wissen“
```

- Der Text bleibt wortgleich. Nur die Überschrift der Textdatei („# Finsternisse“) entfällt wie in der App, weil die Seite genau ein h1 hat.
- Verweise: `objekt:` und `thema:` → Wissensseite, sonst App (`#body=…&lang=…` bzw. `#lang=…`); `szene:` → `#scene=…&lang=…`; `quelle:` → externe Adresse. Unbekannte Kennungen brechen den Build ab.
- JSON-LD: Article (Titel, Beschreibung, Sprache, Autor Jens Fricke, Lizenz CC BY-SA 4.0, Adresse) und BreadcrumbList. Kein Datum, weil keines belegt ist.

## Startseitenlink

**Vorschlag:** ein Buch-Symbol in der Knopfgruppe oben rechts, vor dem „?“, als echtes `<a href="…/wissen/de/">` mit dem Namen „Wissen“. Diese Gruppe steht am Desktop und am Handy immer im Seitenaufbau, der Infotext nicht. Der Link öffnet einen neuen Tab, damit die Simulation weiterläuft.

Zusätzlich steht derselbe Link statisch in `index.html`, neben dem vorhandenen h1 und im `<noscript>`-Hinweis. Das ist nötig: Laut Google-Dokumentation unterstützt Googlebot kein WebGL. Orrery fängt einen fehlenden WebGL-Kontext nicht ab, die Oberfläche dürfte dort also verschwinden (aus dem Code gelesen, noch nicht gemessen). Den Link im ausgelieferten HTML findet Google trotzdem.

## Dateien

**Neu**
- `scripts/wissen-daten.ts`: Slugs, Titel, Beschreibungen, Zuordnung Thema → Ansicht, Adressliste für die Sitemap
- `scripts/wissen-bauen.ts`: HTML-Ausgabe, Verweisauflösung, Seite, Übersicht, Sprachwahl, JSON-LD; schreibt nach `dist/wissen/`
- `scripts/wissen-bauen.test.ts`
- `docs/superpowers/specs/2026-12-29-wissensseiten-design.md`: dieser Plan als Entwurf im Repo

**Geändert**
- `scripts/doku-vorlage.ts`: Sprachumschalter auch für verschiedene Slugs, Titel der Sprachwahlseite als Parameter, Fußzeilenlink „Wissen“
- `scripts/doku-bauen.ts`: Sitemap erweitert. `pruefeVerweise()` verlangt bei Ordnerzielen künftig eine `index.html`; heute genügt der leere Ordner.
- `scripts/ereignisse-bauen.ts`: Link zur Finsternisseite. Weil beide Bereiche aufeinander zeigen, prüft der letzte Bauschritt Doku, Ereignisse und Wissen gemeinsam.
- `package.json`: Bauschritt `node scripts/wissen-bauen.ts` nach `ereignisse-bauen.ts`
- `src/ui/Ecke.tsx`, `src/ui/Symbol.tsx`, `src/ui/i18n/{de,en}.ts`, `index.html`: Startseitenlink
- Tests zu den genannten Dateien, `docs/entwicklung.md`, `README.md`, `README.de.md`

**Wiederverwendet:** `seitenKopf`, `fussZeile`, `stylesheetKennung`, `DOKU_CSS`, Farbschema und Vorlesen (`scripts/`), `parseMarkdown`, `quelleFinden`, `ereignisFragment`. Keine neue Abhängigkeit.

## Ablauf

1. **Pilot** auf Branch `wissensseiten`: Entwurf, Generator und Finsternisseite de/en samt Tests und gegenseitigem Link mit `/ereignisse/`. Verweise auf Körper führen dabei noch in die App, die Übersicht fehlt noch. Dazu die Titel- und Beschreibungsliste mit einer Prüfrunde. **Dann warten.**
2. **Alle Seiten:** übrige Themen und Körper, Übersichten, Sprachwahl, Sitemap.
3. **Startseitenlink** in App, `index.html` und Fußzeile.
4. **Doku:** `docs/entwicklung.md` (dort fehlt auch noch der Parameter `event`), beide READMEs.

Jeder Schritt endet mit eigenem Commit und grünen Tests. Kein Push, kein Deploy, kein Merge ohne Jens’ Ja.

## Prüfung

- **Tests:** jede Seite in beiden Sprachen; Titel, Beschreibungen und Slugs eindeutig; Beschreibung höchstens 160 Zeichen; genau ein h1; hreflang wechselseitig; kein unaufgelöster Verweis; Seitentext wortgleich mit der Quelldatei; JSON-LD lesbar; jede verlinkte Szene und jedes Ereignis vorhanden; Verweisauflösung wie in der App.
- **Läufe:** `npm run lint`, `npx tsc -b --noEmit`, `npm test`, `npm run build` mit gezeigter Ausgabe.
- **Browser** (Build über `vite preview`): Firefox und Chromium, mit und ohne JavaScript, Desktop und 360 px, hell und dunkel; Links in die App angeklickt; keine Anfrage an fremde Server.
- **Vorab nicht prüfbar:** Aufnahme in den Google-Index, Googles Test für strukturierte Daten, Verhalten auf dem echten Webspace.

## Hochschultexte (nicht Teil des Auftrags)

50 deutsche Texte zu Körpern und Themen, rund 137 500 Wörter, 3 100 Formeln, 48 Texte mit Tabellen, 2 060 Literaturverweise. Nötig wären:
- **Formeln:** `texNachMathml()` liefert schon MathML als Datenbaum. Es fehlt nur die Ausgabe als HTML; Browser zeigen MathML ohne JavaScript an.
- **Literatur:** Kurzbeleg im Text mit Sprung zum Verzeichnis am Seitenende, DOI-Link über `hauptadresse()`. `src/ui/info/zitate.ts` braucht dafür eine kleine Änderung an den Importen.
- **Tabellen:** Ausgabe mit waagerechtem Rollen am Handy.
- **Seiten:** eigene Unterseite je Text statt dritter Abschnitt (bis 4 900 Wörter), dazu 6 reine Hochschulthemen mit Titel und Ansicht.

## Beim Lesen der Texte aufgefallen (nicht geändert)

Alle deutschen Texte gelesen, von den englischen die Themen und einzelne Körper.
1. **Deimos, Grundschule (de/en):** „Wahrscheinlich … Asteroiden …, die der Mars eingefangen hat“. Der Gymnasialtext sagt, das passe schlecht; bei Phobos heißt es „noch offen“. Auf der gemeinsamen Seite stünde der Widerspruch direkt untereinander.
2. **Ariel, Grundschule (de):** „als hätte einmal weiches Eis darüber geflossen“ → „als wäre …“.
3. **Dicke der Saturnringe:** „wenige Meter“ (Ringe, Grundschule), „etwa zehn Meter“ (Ringe, Gymnasium), „einige zehn Meter“ (Saturn, Gymnasium).
4. **Phobos, Grundschule (de/en):** „nur gut 20 Kilometer lang“, der Gymnasialtext nennt 27 km.
5. **Grenzen des Modells (en):** “The clock shows UTC; it computes the orbits …” – „it“ bezieht sich auf die Uhr statt auf die Simulation.

## Auswirkung auf jensfricke.com

Die Datenschutzerklärung nennt Farbschema-Speicher und Vorlesen nur „auf den Doku-Seiten“. Die Wissensseiten nutzen beides ebenfalls. Der Wortlaut sollte vor dem Deploy im Domains-Projekt ergänzt werden. Die Baseline dort bleibt unverändert, sie prüft die neuen Adressen nicht.

## Nachtrag „Gestaltung“ (29.12.2026)

Jens nach der ersten Ansicht aller Seiten: „Die Seiten sehen optisch nach wenig aus.“ Gewünscht ist ein Layout passend zum Sonnensystem und zur App, mit Hintergrund, Bildern zum Text und Effekten.

**Aufbau:** Bühne mit Titel, Knopf und Kurztext links, Himmelskörper groß rechts → Leiste der Nachbarn (bei Themen die übrigen Themen) → Leseblatt mit „Genauer erklärt“, Szenenbildern und Quellen → Bildkarten „Weiterlesen“. Die Übersicht zeigt ein laufendes Schaubild der acht Planeten und je Seite eine Bildkarte.

- **Hintergrund:** Sternenhimmel aus dem Sternkatalog der App (`himmel.svg`, beim Build erzeugt), zieht langsam; dazu ein Hauch in der Farbe des Körpers. Die ganze Seite folgt dem Schalter Hell/Dunkel. Hell ist ein gedruckter Sternatlas: warmes Papier, Sterne, Bahnen und Gürtel als Tinte (eigene Kachel `himmel-hell.svg`), darauf die Himmelskörper und ein helleres Leseblatt. Die halbdurchsichtigen Ringe von Saturn und Uranus sind dort braun unterlegt. Bilder mit schwarzem Grund stehen als gerahmte Tafel neben der Textspalte, am Handy über dem Titel; Szenenbilder und Bildkarten bleiben dunkle Fotos mit heller Schrift.
- **Bilder:** Aufnahmen aus der App (`npm run wissensbilder`): 35 Himmelskörper freigestellt, 23 Ansichten. Die Milchstraße ist darin aus, weil ihre Karte unter CC BY-NC steht. Im Text genannte Szenen erscheinen als Bild und führen in die App.
- **Bewegung:** Monde laufen vor und hinter ihrem Planeten vorbei, ihre Umlaufzeiten stehen im richtigen Verhältnis; Bahnlagen aus der App. Größen und Abstände sind nicht maßstäblich, das steht unter dem Bild. Bei „weniger Bewegung“ im Betriebssystem steht alles still.
- **Technik:** nur SVG und CSS. Ohne JavaScript fehlt nichts außer den beiden Schaltern für Farbschema und Vorlesen; ein kleines Skript rollt am Handy die Leiste zum eigenen Eintrag. Keine fremden Schriften oder Anfragen.
- **Text:** unverändert. Neu sind nur Bildunterschriften, Hinweise zum Maßstab und zu Körpern ohne echte Oberflächenkarte.

Am großen Bildschirm blenden laufende Monde und Planeten vor der Textspalte weich aus, die Bahnlinien bleiben; die Zwergplaneten füllen den Raum rechts daneben. Gedruckt erscheinen nur Text und Quellen, dunkel auf Weiß, ohne Bilder, Karten und Knöpfe. Das Vorlesen auf der Übersicht überspringt die Bildkarten, weil sie Navigation sind. „Der Tanz des Mondes“ und „Tiefflug über Phobos“ sind mit eigener Kamera aufgenommen, weil der Mond in der Szene selbst nicht zu erkennen ist.

Making-of-Seiten und `/ereignisse/` behalten ihr Aussehen.

## Entscheidungen (29.12.2026)

Mit der Freigabe gelten die Empfehlungen des Entwurfs:

1. Startseitenlink als Buch-Symbol oben rechts, dazu statisch in `index.html`.
2. Ein fehlender WebGL-Kontext wird abgefangen, damit Überschrift, Oberfläche und Link stehen bleiben (eigener Commit in Schritt 3).
3. Ein Hinweissatz nennt App-Wörter wie „Taste K“ oder „Datenblock“, nur auf den betroffenen Seiten.
4. Am Seitenende steht die Quellenliste der App (`quellenFuer`).

Offen bleibt die Korrektur der oben genannten Textstellen; sie braucht ein eigenes Ja.
