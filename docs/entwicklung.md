# Entwicklung und Betrieb

Technische Hinweise zu Orrery: lokale Entwicklung, Veröffentlichung auf dem Webspace,
eigene Musik und Aufbau des Codes. Die Projektbeschreibung steht in der
[README](../README.de.md).

## Entwicklung

Voraussetzung ist Node 24.

```
npm ci
npm run dev        # Entwicklungsserver unter http://localhost:5173/Orrery/
npm test           # Vitest, einmalig
npm run test:watch
npm run lint       # ESLint und Typprüfung der Skripte und der Vite-Konfiguration
npm run build      # Typprüfung, Vite-Bau und statische Seiten, Ergebnis in dist/
```

Im Entwicklungslauf liegen `window.store`, `window.renderer` und `window.scene`
bereit, damit sich Szenen und Uniforms für Sichtprüfungen ohne Klickweg setzen und
ablesen lassen. `window.demoRuheSek` verkürzt dort die Ruhefrist der Demo.

Nach dem Vite-Bau führt `npm run build` zusätzlich `scripts/doku-bauen.ts` aus: Das
Skript wandelt die Making-of-Texte (Überblick und Chronik, je Deutsch und Englisch)
in statische Seiten unter `dist/doku/making-of/` um, mit Sprachwahl nach
Browsersprache (Standard Englisch), und prüft anschließend alle Verweise der
gebauten Seiten; dabei schreibt es auch `dist/sitemap.xml`. `public/robots.txt` und
`public/favicon.ico` liegen fest im Projekt und laufen als statische Dateien mit, weil
orrery3d.de für fehlende Dateien 500 statt 404 liefert. Der nächste `npm run deploy`
lädt sie mit dem übrigen `dist/` hoch.

Danach laufen nacheinander `scripts/ereignisse-bauen.ts` (`dist/ereignisse/`),
`scripts/wissen-bauen.ts` (`dist/wissen/`, siehe „Wissensseiten“) und
`scripts/lizenzen-dritter.ts` (`dist/lizenzen-dritter.txt`). Weil Ereignis- und
Wissensseiten aufeinander verweisen, prüft `wissen-bauen.ts` zum Schluss die
Verweise von Doku-, Ereignis- und Wissensseiten gemeinsam.

## Veröffentlichung

Die Seite ist rein statisch und liegt unter `https://orrery3d.de`; die ältere Adresse
`https://www.jensfricke.com/Orrery/` leitet dorthin weiter. Der Build nutzt relative Pfade
(Vite-Basis `./`), damit dieselben Dateien im Stamm der Domain und in einem Unterordner
laufen; der Entwicklungsserver bleibt unter `/Orrery/`. Hochgeladen wird per FTPS auf den Webspace:

```
cp .env.example .env.local   # Zugangsdaten eintragen (git-ignoriert)
npm run deploy:trocken       # Dateiliste und Größe von dist/, dann nur verbinden und auflisten
npm run deploy               # bauen und dist/ hochladen
```

`scripts/deploy.ts` lädt nur in einen leeren Zielordner oder in einen, der die
Markierung `orrery-deploy.json` trägt; sonst bricht es ab, damit ein falsch gesetztes
`DEPLOY_DIR` keinen fremden Webauftritt überschreibt. Einen schon belegten Ordner
markiert `node scripts/deploy.ts --markieren` einmalig, nachdem der Trockenlauf ihn
gezeigt hat. Das Skript lädt `dist/` hoch, `index.html` zuletzt und per Umbenennung,
und entfernt danach in `assets/` die gehashten Bündel, die weder zu diesem noch zum
vorigen Deploy gehören; offene Tabs finden ihre nachgeladenen Teile so noch eine
Version lang. Das Zielverzeichnis wird nie geleert. Unverschlüsseltes FTP
(`DEPLOY_SECURE=false`) verlangt zusätzlich `--unsicher`. `public/.htaccess` regelt
Kompression, Cache-Dauern und Sicherheits-Header auf dem Server. Das Skript läuft
ausschließlich von Hand.

## Eigene Musik

Orrery bringt keine Musik mit. Wer die Seite betreibt, kann eigene Stücke hinterlegen:

1. MP3-Dateien in den Ordner `musik/` der ausgelieferten Seite legen (auf dem Webspace
   neben `index.html`; lokal in `public/musik/`, der Ordner ist git-ignoriert). Hochgeladen
   wird er nur mit `npm run build && node scripts/deploy.ts --mit-musik`; ein gewöhnliches
   `npm run deploy` lässt ihn aus und weist darauf hin.
2. Daneben die Liste `musik/stuecke.json` anlegen:

   ```json
   [
     { "datei": "morgen.mp3", "titel": "Morgen", "urheber": "Name", "link": "https://example.org" },
     { "datei": "abend.mp3" }
   ]
   ```

   Pflicht ist nur `datei` (Dateiname ohne Ordner); `titel`, `urheber` und `link`
   erscheinen, wenn vorhanden, in der Zeile zum laufenden Stück.

Ohne Liste oder mit leerer Liste bleibt Orrery still. Mit Liste läuft die Musik im Standard
immer; Browser lassen sie erst nach der ersten Eingabe zu. Der Knopf neben der Sprache und die
Taste M schalten sie an und aus. Im Werkzeug „Kino“ stehen unter „Mehr“ die Wahl
„Aus / Nur Kino / Immer“, ein Lautstärkeregler und „Stumm (M)“. Darunter lassen sich eigene
Klänge vom Gerät hinzufügen, auch ohne Liste; sie liegen nur in der IndexedDB des Browsers
(`orrery.klaenge`, `src/ui/klangAblage.ts`). Die Stücke laufen in gemischter Folge. Lautheit und Format der Dateien
gleicht Orrery nicht an.

Drei ruhige Klangflächen lassen sich mit `scripts/klaenge.py` selbst berechnen (numpy und
ffmpeg, keine fremden Aufnahmen):

```
python -I scripts/klaenge.py schimmer <ordner>
```

Zur Wahl stehen `weite`, `tiefe` und `schimmer`; das Skript schreibt je eine WAV- und eine MP3-Datei.

**Rechte:** Für die hinterlegten Stücke ist allein der Betreiber der Seite
verantwortlich, einschließlich Lizenz, Namensnennung und Nutzungsrechten.

## Links

Die Adresse kann den Zustand der Anwendung im URL-Fragment (`#…`) tragen, mit
lesbaren Parametern in beliebiger Reihenfolge; unbekannte Schlüssel werden
ignoriert:

- `date`: `JJJJ-MM-TT` oder `JJJJ-MM-TTTHH:MMZ`, gültig im Zeitbereich vom
  1. Januar des Jahres 1 bis zum 31. Dezember 9999. Ohne Uhrzeit gilt 12:00 UTC,
  die Uhr steht dann still (`time.paused = true`). Ungültige Werte werden
  ignoriert. Links ohne `date` und ohne `p` starten mit der aktuellen Zeit
  und laufen; ein `p` ohne Zeitangabe bedeutet J2000 (1. Januar 2000, 12:00 UTC).
- `body`: Kennung eines Körpers aus dem Katalog. Die Anwendung wählt ihn aus und
  richtet die Kamera auf ihn, genau wie ein Klick in der Körperliste. Unbekannte
  Kennungen werden ignoriert.
- `scene`: Kennung einer Kinoszene. Das Kino startet mit dieser Szene; `date`,
  `body`, `event` und `view` zählen dann nicht.
- `event`: Kennung einer Finsternis aus `src/data/ereignisse.ts`, zum Beispiel
  `#event=sofi-2027-08-02&lang=de`. Die Anwendung öffnet die Ereignisansicht;
  `date`, `body` und `view` zählen dann nicht. Ein gültiges `scene` hat Vorrang,
  unbekannte Kennungen werden ignoriert.
- `view`: `geo` öffnet den Blick von der Erde; andere Werte werden ignoriert.
- `lang`: `de` oder `en`, überschreibt die erkannte Browsersprache.
- `ui`: `off` startet mit ausgeblendeter Oberfläche (`ui.hidden = true`) und
  überschreibt `p`; andere Werte werden ignoriert. Ein Fragment nur mit
  `ui=off` gilt bereits als gültiger Link.
- `p`: der vollständige, kodierte Zustand, wie ihn „Link kopieren“ erzeugt. Er
  ist die Grundlage; `date` und `body` überschreiben ihre Felder nur, wenn sie
  vom Zeitpunkt bzw. Körper in `p` abweichen. Stimmen sie überein — der
  Knopf legt `date`/`body` immer neben dem passenden `p` ab —, bleibt `p`
  maßgeblich, und Kamera, Abstand, Winkel sowie der Uhrstand samt Pause bleiben
  genau erhalten. `lang` überschreibt dagegen immer.

Ein gültiges Fragment ersetzt beim Start eine gemerkte Sitzung und wird
anschließend aus der Adresszeile entfernt, damit ein späteres Neuladen die
Sitzung nimmt statt immer wieder denselben Link. Auswertung und Erzeugung stehen
in `src/store/deeplink.ts`. Öffnet jemand einen gültigen Link in einem Tab, in
dem die Anwendung schon läuft, zeigt sie ihn ohne Neuladen über eine Blende
(`src/app/linkwechsel.ts`); Sprache, Bildqualität und „Demo bei Ruhe“ bleiben,
soweit er sie nicht nennt. Ein ungültiges Fragment bleibt ohne Wirkung.

Der Link bleibt im Verlaufseintrag des Tabs (`history.state.orreryLink`). Wird
der Tab neu geladen, startet die Demo deshalb nicht: Ein Ereignis oder eine
Szene, die noch lief, beginnt neu, sonst gilt die Sitzung und ohne sie noch
einmal der Link. Leer- und Satzzeichen, die beim Kopieren hinter einen Wert
geraten, zählen nicht.

## Ereignisansicht

Sie zeigt eine Finsternis im echten Maßstab (`src/ui/ereignisse/ablauf.ts`).
Betreten aus der Liste, Beenden (Knopf, Esc), die Wahl eines anderen Körpers,
Pos1, G und ein anderer Kameramodus im Werkzeug „Kamera“ wechseln Maßstab, Datum
und Kamera im Dunkeln einer Blende (`src/ui/blende.ts`); Flugtasten und Kino (C)
wechseln direkt. Beim Laden mit einem Link steht die Ansicht sofort. Wählt man
den Körper, den sie zeigt, bleibt sie stehen; sein Infotext ist über ≡
erreichbar. Vom Boden aus führt die Wahl der Erde ins All.

Eine Sonnenfinsternis beginnt **vom Boden** (`ui.ereignis.ansicht: 'boden'`), am
Ort der größten Finsternis des Modells, bei partiellen dort, wo die Sonne 6° hoch
steht. „Aus dem All“ oder B wechselt über die Blende zur Erde mit Schatten und
Zentrallinie; die Uhrzeit bleibt. Mondfinsternisse gibt es nur aus dem All.

- `src/sim/beobachter.ts`: Azimut, Höhe, Bedeckung und Kontakte C1 bis C4 am Ort.
- `src/render/boden/regie.ts`: Zeitachse über 65 s Wanduhr (streng monoton und
  glatt), dazu Bildwinkel, Blick und Sonnenfilter als reine Funktionen. Bei
  totalen läuft die Zeit um den Diamantring langsam, sodass er vor dem zweiten
  und nach dem dritten Kontakt je rund 3 s steht. Die Bildschleife
  (`src/app/loop.ts`) nimmt das Tempo daraus, solange `ui.ereignis.stopJd` gesetzt ist.
- `src/render/boden/bild.ts` und `shader.ts`: das Bild in einem bildfüllenden Shader
  statt der 3D-Szene. `mondrand.ts` erzeugt das Randprofil des Mondes; Perlschnur
  und Diamantring folgen daraus. Läuft der Shader auf einem Gerät nicht, zeigt
  die Ansicht die Finsternis aus dem All und bietet den Boden nicht mehr an.
- `src/render/boden/blick.ts`: eigener Blick. Ziehen, Pfeiltasten und WASD
  schwenken, Mausrad, zwei Finger und Q/E zoomen; der Ablauf läuft dabei weiter.
  In Infotext und Werkzeugfenstern rollen die Pfeiltasten wie sonst den Text.

R spult mit dem gerade gültigen Tempo zurück; noch einmal R oder „Kamera folgt“
nimmt die Regie an der aktuellen Uhrzeit wieder auf. Am Ende hält die Uhr an;
„Abspielen“ beginnt dieselbe Ansicht von vorn, der Wechsel in die andere ebenso.

## Wissensseiten

Die Erklärtexte der Stufen Grundschule und Gymnasium stehen zusätzlich als
statische Seiten bereit, damit sie auch ohne JavaScript lesbar und für
Suchmaschinen auffindbar sind. Jede Seite führt in die passende Ansicht der App.
Es gibt 44 Seiten je Sprache (9 Themen, 35 Himmelskörper), dazu je Sprache eine
Übersicht und eine Sprachwahl. Die Seiten entstehen nur im Build; der
Entwicklungsserver liefert sie nicht aus (ansehen mit `npm run build` und
`npm run preview`).

| Adresse                      | Inhalt |
|------------------------------|--------|
| `/wissen/`                   | Sprachwahl nach Browsersprache (`noindex`) |
| `/wissen/<sprache>/`         | Übersicht |
| `/wissen/<sprache>/<slug>/`  | eine Seite je Thema oder Himmelskörper |

In der App führt das Buch-Symbol oben rechts zu der Seite, die zum gerade
Gezeigten passt (`src/ui/Ecke.tsx`, Auswahl in `src/ui/wissen.ts`): im freien
Flug der Körper, bei dem man ist, sonst das gewählte Thema, sonst in der
Ereignisansicht die Finsternisse, sonst Kinoszene oder Zielkörper. Der Hinweis
ohne 3D-Grafik und die Links, die in `index.html` fest im HTML stehen, führen
zur Übersicht.

**Neue Szene oder neues Thema:** Eine Szene führt von selbst zur Seite ihres
`targetId`, ein Thema zu seiner eigenen. Liegt eine andere Seite näher oder hat
das Thema keine, gehört das Ziel in `WISSEN_ERSATZ` (`src/data/wissen.ts`). Die
erwartete Zuordnung je Szene steht in `src/ui/wissen.test.ts`.

**Herkunft der Inhalte:** Der Seitentext kommt wortgleich aus
`src/data/texte/<sprache>/{grundschule,gymnasium}/`, zerlegt vom Parser der App
(`src/ui/info/markdownParser.ts`); nur die Überschrift der Textdatei entfällt.
Die Slugs stehen in `src/data/wissen.ts` (auch das Buch-Symbol nutzt diese
Tabelle), Seitentitel, Beschreibung und Ziel von „In Orrery ansehen“ in
`scripts/wissen-daten.ts`, die Namen der Körper und Themen in
`src/ui/i18n/{de,en}.ts`, die Quellenliste am Seitenende in
`src/data/quellen.ts`. Die Seiten selbst baut `scripts/wissen-bauen.ts`, das
Aussehen steht in `scripts/wissen-gestaltung.ts`.

**Verweise in den Texten** löst `verweisZiel()` auf:

- `objekt:` und `thema:` führen zur Wissensseite. Ein Körper ohne Seite führt in
  die App (`#body=…`), ein Thema ohne Seite auf deren Startansicht.
- `szene:` führt in die App (`#scene=…`).
- `quelle:` führt zur externen Adresse.

**Der Build bricht ab** bei einem unbekannten Verweis, einer unbekannten Szene,
einem unbekannten Ereignis oder Körper, bei Formeln, Tabellen und
Zwischenüberschriften in den Texten, bei fehlendem Text oder Namen, wenn zu
einem Thema oder einer im Gymnasialtext verlinkten Szene kein Bild oder zu einem
Mond keine Bahnlage eingetragen ist, und bei kaputten Verweisen in Doku-,
Ereignis- oder Wissensseiten. Ob jede Bilddatei vorhanden ist und keine übrig
bleibt, prüft `npm test`.

**Seite ergänzen:** Texte in beiden Sprachen und beiden Stufen anlegen, den
Slug in `src/data/wissen.ts` eintragen, dann in
`scripts/wissen-daten.ts` einen Eintrag in der passenden Gruppe von
`WISSEN_GRUPPEN` ergänzen. Slugs bestehen aus Kleinbuchstaben a–z und
Bindestrichen, Titel haben höchstens 70 Zeichen, Beschreibungen 70 bis 160
Zeichen (`scripts/wissen-bauen.test.ts`, dort steht auch die erwartete
Seitenzahl). Ein Thema braucht außerdem in `scripts/wissen-bilder-daten.ts`
einen Eintrag in `THEMENBUEHNEN`; zeigt die Bühne keine Ansicht, auch einen in
`THEMENKARTEN`.

**Szene mit Bild ergänzen:** Verlinkt ein Gymnasialtext mit Wissensseite eine
Kinoszene (`szene:<kennung>`), braucht `ANSICHTEN` in
`scripts/wissen-bilder-daten.ts` einen Eintrag unter dieser Kennung. Danach das
Bild aufnehmen.

**Himmelskörper ergänzen:** Zusätzlich zum Eintrag in `wissen-daten.ts` gehört
der Körper in `KUGELN` (`wissen-bilder-daten.ts`); eine neue Datei unter
`src/data/bodies/` wird auch in die Liste `KOERPER` in `wissen-bauen.ts`
aufgenommen. Die Bahnlage für die Animation liefert
`npm run wissensbilder -- --lage` (Rechnung in `scripts/wissen-bahnlage.ts`); die
ausgegebene Zeile kommt nach `BAHNLAGEN`.

**Bilder aufnehmen:** `scripts/wissen-bilder.ts` fotografiert die App in einem
unsichtbaren Chrome und legt WebP-Dateien unter `public/wissen/bilder/` ab
(eingecheckt). Vorher muss der Entwicklungsserver laufen; eine andere Adresse
lässt sich über `ORRERY_URL` setzen.

```
npm run wissensbilder                          # alle Bilder
npm run wissensbilder -- --nur saturn,korona   # nur diese Körper und Ansichten
npm run wissensbilder -- --lage                # nur BAHNLAGEN ausgeben, ohne Bilder
```

`--nur` vergleicht mit den Schlüsseln aus `KUGELN` und `ANSICHTEN`; ein Name, den
es in beiden gibt (`pluto`), nimmt beide Bilder auf. Die Milchstraße ist in den
Aufnahmen aus, weil ihre Karte unter CC BY-NC steht (siehe `ASSETS.de.md`).

**Slugs bleiben fest:** `scripts/deploy.ts` löscht auf dem Server nur alte
Bündel in `assets/`. Eine umbenannte Seite bliebe unter der alten Adresse
liegen und wäre doppelt vorhanden.

### Vorlesen und Aufnahmen

Die Wissensseiten lesen Titel, „Kurz erklärt“ und „Genauer erklärt“ vor; beide
Teile lassen sich an ihrer Überschrift getrennt starten, und nach „Kurz erklärt“
hält die Wiedergabe an (`scripts/doku-vorlesen.ts`, geteilt mit Making-of- und
Ereignisseiten). Elemente mit `data-stumm` werden nie gelesen. Lautstärke und Tempo
merkt sich der Browser unter `orrery.vorlesen.v1`.

Aufnahmen mit natürlicher Stimme entstehen vorab auf dem eigenen Rechner:

```
npm run vorlesen -- --sprache de                 # alle Seiten
npm run vorlesen -- --sprache de --nur saturn    # nur diese Seiten
npm run vorlesen -- --sprache en                 # englische Seiten
```

Voraussetzungen stehen im Kopf von `scripts/vorlesen/aufnehmen.ts`, die Regeln für
den gesprochenen Text in `scripts/vorlesen/sprechfassung-<sprache>.ts`. Das Ergebnis
liegt je Seite als MP3 (mono, 64 kbit/s) und JSON-Datei mit Text und Zeiten der
Abschnitte unter `public/wissen/ton/<sprache>/` (git-ignoriert); Referenzton und
Wortlaut der Stimmen liegen in `scripts/vorlesen/stimmen/`.

**Einbinden:** `scripts/wissen-bauen.ts` übernimmt eine Aufnahme nur, wenn alle
Abschnitte wortgleich zur Seite passen (`scripts/vorlesen/einbinden.ts`), und
meldet je Sprache die Zahl der Seiten mit, ohne und mit veralteter Aufnahme. In
`dist/wissen/ton/` bleiben nur die benutzten MP3-Dateien. Ein Deploy löscht auf
dem Server keine früher hochgeladenen Aufnahmen.

**Nach einer Textänderung** den Befehl für die betroffene Seite erneut laufen
lassen; neu gesprochen wird nur der geänderte Abschnitt. Danach neu bauen.

**Ohne Aufnahmen** (frischer Klon, veraltete Aufnahme, Ladefehler) liest die
lokale Stimme des Browsers. Gibt es auch keine, erscheinen ohne Aufnahme keine
Knöpfe zum Vorlesen.

## Einbettung

Die Anwendung erkennt beim Start, ob sie in einem fremden iframe läuft
(`window.self !== window.top`, `src/app/einbettung.ts`) und hält das
Ergebnis in `ui.eingebettet` fest. Das Feld ist eine Tatsache des laufenden
Fensters, keine Einstellung: Es wird nicht in der gemerkten Sitzung
gespeichert und erscheint nicht im Fragment eines Links.

Im iframe startet die Oberfläche ausgeblendet (`ui.hidden = true`), die
Demo läuft nie von selbst an, eine gemerkte Sitzung wird weder
gelesen noch geschrieben, und es spielt keine Musik (`src/app/main.tsx`);
der Schalter „Sitzung merken“ im Menü „Teilen und speichern“ fehlt
dann ganz (`src/ui/TeilenMenue.tsx`).

Solange die Oberfläche ausgeblendet ist — im iframe wie im
Präsentationsmodus (`ui=off`) —, zeigt eine kleine Leiste unten mittig
Zeit Start/Stopp, Vollbild und „Oberfläche einblenden“, bei einer
Sonnenfinsternis dazu die Ansichtswahl und „Kamera folgt“; sie blendet nach
kurzer Ruhe wieder aus, genau wie der Mauszeiger im Kino
(`src/ui/Minileiste.tsx`). Nur im iframe kommt unten rechts ein
dauerhafter Knopf „orrery3d.de ↗“ hinzu: Er öffnet `https://orrery3d.de/`
mit dem lesbaren Link der aktuellen Ansicht in einem neuen Tab und
blendet nie aus.

Läuft die App in einem fremden iframe, darf sie das Scrollen der
einbettenden Seite nicht kapern (wie eine eingebettete Karte): Nur eine
bewusste Geste bewegt dort die Kamera — das Mausrad mit Strg (bzw. ⌘ auf
dem Mac) und Ziehen mit Maus oder Stift wie gewohnt, bei Berührung erst
ab zwei Fingern. Ein einfaches Rad oder ein ziehender Finger lässt
stattdessen die Seite scrollen und zeigt einen kurzen Hinweis, wie sich
die Kamera stattdessen bewegen lässt. Auf orrery3d.de selbst
(`ui.eingebettet === false`) ändert sich nichts. Die Entscheidung steht
als reine Funktion in `src/render/camera/geste.ts`.

„Einbetten“ im Menü „Teilen und speichern“ (oben rechts; fehlt an
Touchgeräten und wenn Orrery selbst schon in einem iframe läuft) kopiert den iframe-Code der
aktuellen Ansicht in die Zwischenablage (`einbettCode` in
`src/store/deeplink.ts`), zum Beispiel:

```html
<iframe src="https://orrery3d.de/#date=2000-01-01T12:00Z&amp;p=e30"
  width="800" height="450" style="max-width:100%;border:0"
  allow="fullscreen" loading="lazy"
  title="Orrery – Sonnensystem in 3D"></iframe>
```

## Demo

Eine endlose Kamerafahrt ohne Bedienoberfläche (`src/ui/demo/`, Stationen in
`src/data/demo.ts`, Bahnrechnung in `src/render/camera/demofahrt.ts`).

**Start nach dem Laden:** nicht bei einem gültigen Link (auch nur `lang` oder
`ui=off`, siehe „Links“), im iframe, bei ausgeblendeter Oberfläche,
bei `prefers-reduced-motion`, während Kino oder Ereignisansicht und wenn
`ui.demoBeiRuhe` aus ist.

**Start bei Ruhe:** nach zwei Minuten ohne Eingabe, mit offenem Infotext nach
fünf, auch wenn die Seite über einen Link geöffnet wurde. Nicht im iframe, bei
ausgeblendeter Oberfläche, bei `prefers-reduced-motion`, im Kino (auch im
angehaltenen), in der Ereignis- oder Himmelsansicht, im Flug, im
Hintergrund-Tab, bei offener Info- oder Steuerungskarte, offenem Menü „Teilen
und speichern“ oder offener Datumswahl, während ein Textfeld den Fokus hat und
wenn `ui.demoBeiRuhe` aus ist. Solange eines davon gilt, zählt die Ruhe nicht:
Die Frist beginnt danach von vorn. „Demo ansehen“ in der
Info-Karte („?“, Reiter „Bedienung“) startet sie von Hand, aus Ereignis- und
Himmelsansicht über eine Blende.

**Ablauf:** Beim Laden bleibt das Bild dunkel, bis die Erde bereit ist, höchstens
sechs Sekunden. Danach folgen die Stationen ohne Schnitt. Namen und Marker sind
aus. Beim Laden läuft die Zeit ab heute, auch mit gemerkter Sitzung, sonst ab
dem eingestellten Datum. Eine Mausbewegung zeigt nur einen
Hinweis. Klick, Tippen, Taste, Mausrad oder Controller beenden die Demo; diese
erste Eingabe löst sonst nichts aus. Die Demo hält den Bildschirm nicht wach.

**Vorhang ohne Demo:** Auch über einen Link oder mit gemerkter Ansicht bleibt
das Bild dunkel, bis der gezeigte Körper geladen ist, höchstens sechs Sekunden.
Das erste Bild steht schon am Ziel, ohne Anflug. Bei `prefers-reduced-motion`
entfällt der Vorhang.

**Danach:** Das Bild blendet in 0,5 s ab, die Fahrt läuft bis dahin weiter; im
Dunkeln gilt in einem Zug wieder der Zustand von vorher: Kamera, Datum, Tempo,
Pause, Anzeige und Thema. Ist sein erstes Bild gezeichnet, blenden Szene und
Oberfläche in 0,9 s auf. Beim Start ohne gemerkte Sitzung bleibt man stattdessen
beim gezeigten Körper, mitten im Flug beim näheren der beiden, mit dem ruhigen
Tempo dieser Station (`tageProSek` in `src/data/demo.ts`).

**Blende:** `blenden()` in `src/ui/blende.ts` führt einen Wechsel im Dunkeln aus,
auch für die Ereignisansicht. Solange das Bild abdunkelt, bewirken Eingaben
nichts. Uhren sichern den Ablauf ab, im verborgenen Tab und beim Schließen gilt
der neue Zustand sofort, bei `prefers-reduced-motion` entfällt die Blende.

**Sitzung, Links, Aufnahmen:** `ui.demoBeiRuhe` (Standard an, Schalter „Demo beim
Start und bei Ruhe“ im Werkzeug „Kino“ unter „Mehr“) liegt in der gemerkten
Sitzung. Es reist weder im Link noch in Ansichten und bleibt bei „Zurücksetzen“
erhalten; auch ein Start über einen Link übernimmt es aus der gemerkten Sitzung.
Während der Demo sichert die Sitzung den Zustand davor; beim Start ohne Sitzung
schreibt sie nichts. Messungen und Bildaufnahmen öffnen die App am besten
mit einem Link (etwa `#ui=off`) in einem frischen Kontext: So läuft beim Laden
keine Demo. Dauert die Aufnahme länger als zwei Minuten ohne Eingabe, vorher
`ui.demoBeiRuhe` auf `false` setzen oder die Oberfläche ausgeblendet lassen.

## Aufbau

Vier Schichten mit streng einseitiger Abhängigkeit, jede kennt nur die unter ihr
liegenden:

| Verzeichnis   | Inhalt |
|---------------|--------|
| `src/ui/`     | React-Komponenten (Werkzeuge, Zeitleiste, Infotext), Demo, Tastenkürzel, Sprachdateien |
| `src/store/`  | Zustand-Store, einzige Wahrheitsquelle, serialisierbar |
| `src/render/` | Three.js-Szene, Körper, Ringe, Gürtel, Schatten, Kamera, Nachbearbeitung |
| `src/sim/`    | Kepler-Bahnen, Bezugssysteme, Zeit, Maßstab, Finsternissuche, Director |
| `src/data/`   | Körperkatalog, Kinoszenen, Sternkatalog |
| `src/app/`    | Einstieg, Render-Schleife, Qualitätsstufen, Kino-Steuerung |

Stack: Three.js (imperativ, bewusst ohne react-three-fiber), TypeScript, Vite,
React, Zustand, Tailwind, Vitest.

Skripte für Build, Veröffentlichung und Medien liegen in `scripts/`.

Lässt sich kein WebGL-Kontext anlegen, starten weder Szene noch Bildschleife;
Demo, Vorhang, Blende, Kino und Ereignisansicht enden, die Oberfläche bleibt
stehen, und ein Hinweis führt zu den Wissensseiten
(`src/ui/ohneGrafikAbbruch.ts`, `src/ui/OhneGrafikHinweis.tsx`).

## Dokumentation

- `docs/ursprungsprompt.md`: der Auftrag, mit dem das Projekt begann.
- `docs/superpowers/specs/`: Design-Dokumente je Phase, beginnend mit dem
  Gesamtentwurf `2026-09-11-sonnensystem-design.md` (Architektur, Roadmap,
  Nicht-Ziele).
- `docs/superpowers/plans/`: Implementierungspläne je Phase.
- `docs/phase*-abnahme.md`: Abnahmeprotokolle mit Messwerten aus den
  Sichtprüfungen.
- `ASSETS.de.md`/`ASSETS.md`: Herkunft und Lizenz aller Texturen (deutsch/englisch).

