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
npm run lint       # ESLint
npm run build      # tsc -b && vite build, Ergebnis in dist/
```

Im Entwicklungslauf liegen `window.store`, `window.renderer` und `window.scene`
bereit, damit sich Szenen und Uniforms für Sichtprüfungen ohne Klickweg setzen und
ablesen lassen.

Nach dem Vite-Bau führt `npm run build` zusätzlich `scripts/doku-bauen.ts` aus: Das
Skript wandelt die Making-of-Texte (Überblick und Chronik, je Deutsch und Englisch)
in statische Seiten unter `dist/doku/making-of/` um, mit Sprachwahl nach
Browsersprache (Standard Englisch), und prüft anschließend alle Verweise der
gebauten Seiten; dabei schreibt es auch `dist/sitemap.xml`. `public/robots.txt` und
`public/favicon.ico` liegen fest im Projekt und laufen als statische Dateien mit, weil
orrery3d.de für fehlende Dateien 500 statt 404 liefert. Der nächste `npm run deploy`
lädt sie mit dem übrigen `dist/` hoch.

## Veröffentlichung

Die Seite ist rein statisch und liegt unter `https://orrery3d.de` und
`https://www.jensfricke.com/Orrery/`. Der Build nutzt relative Pfade (Vite-Basis `./`),
damit dieselben Dateien an beiden Adressen laufen; der Entwicklungsserver bleibt unter
`/Orrery/`. Hochgeladen wird per FTPS auf den Webspace:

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

Ohne Liste oder mit leerer Liste zeigt Orrery keine Musikbedienung und bleibt still.
Mit Liste steht im Kino-Abschnitt „Aus / Nur Kino / Immer", ein Lautstärkeregler und
„Stumm (M)". Die Stücke laufen in gemischter Folge. Lautheit und Format der Dateien
gleicht Orrery nicht an.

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
- `scene`: Kennung einer Kinoszene. Das Kino startet mit dieser Szene; `date` und
  `body` zählen dann nicht.
- `lang`: `de` oder `en`, überschreibt die erkannte Browsersprache.
- `ui`: `off` startet mit ausgeblendeter Oberfläche (`ui.hidden = true`) und
  überschreibt `p`; andere Werte werden ignoriert. Ein Fragment nur mit
  `ui=off` gilt bereits als gültiger Link.
- `p`: der vollständige, kodierte Zustand, wie ihn der Teilen-Knopf erzeugt. Er
  ist die Grundlage; `date` und `body` überschreiben ihre Felder nur, wenn sie
  vom Zeitpunkt bzw. Körper in `p` abweichen. Stimmen sie überein — der
  Teilen-Knopf legt `date`/`body` immer neben dem passenden `p` ab —, bleibt `p`
  maßgeblich, und Kamera, Abstand, Winkel sowie der Uhrstand samt Pause bleiben
  genau erhalten. `lang` überschreibt dagegen immer.

Ein gültiges Fragment ersetzt beim Start eine gemerkte Sitzung und wird
anschließend aus der Adresszeile entfernt, damit ein späteres Neuladen die
Sitzung nimmt statt immer wieder denselben Link. Auswertung und Erzeugung stehen
in `src/store/deeplink.ts`.

## Einbettung

Die Anwendung erkennt beim Start, ob sie in einem fremden iframe läuft
(`window.self !== window.top`, `src/app/einbettung.ts`) und hält das
Ergebnis in `ui.eingebettet` fest. Das Feld ist eine Tatsache des laufenden
Fensters, keine Einstellung: Es wird nicht in der gemerkten Sitzung
gespeichert und erscheint nicht im Fragment eines Links.

Im iframe startet die Oberfläche ausgeblendet (`ui.hidden = true`), die
Info-Karte öffnet sich nie von selbst, eine gemerkte Sitzung wird weder
gelesen noch geschrieben, und es spielt keine Musik (`src/app/main.tsx`);
der Schalter „Sitzung merken“ im Anzeige-Panel fehlt dann ganz
(`src/ui/panels/DisplayPanel.tsx`).

Solange die Oberfläche ausgeblendet ist — im iframe wie im
Präsentationsmodus (`ui=off`) —, zeigt eine kleine Leiste unten mittig
Zeit Start/Stopp, Vollbild und „Oberfläche einblenden“; sie blendet nach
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

Der Knopf „Einbetten“ in der Kopfzeile (fehlt an Touchgeräten und wenn
Orrery selbst schon in einem iframe läuft) kopiert den iframe-Code der
aktuellen Ansicht in die Zwischenablage (`einbettCode` in
`src/store/deeplink.ts`), zum Beispiel:

```html
<iframe src="https://orrery3d.de/#date=2000-01-01T12:00Z&amp;p=e30"
  width="800" height="450" style="max-width:100%;border:0"
  allow="fullscreen" loading="lazy"
  title="Orrery – Sonnensystem in 3D"></iframe>
```

## Aufbau

Vier Schichten mit streng einseitiger Abhängigkeit, jede kennt nur die unter ihr
liegenden:

| Verzeichnis   | Inhalt |
|---------------|--------|
| `src/ui/`     | React-Komponenten, Panels, Tastenkürzel, Sprachdateien |
| `src/store/`  | Zustand-Store, einzige Wahrheitsquelle, serialisierbar |
| `src/render/` | Three.js-Szene, Körper, Ringe, Gürtel, Schatten, Kamera, Nachbearbeitung |
| `src/sim/`    | Kepler-Bahnen, Bezugssysteme, Zeit, Maßstab, Finsternissuche, Director |
| `src/data/`   | Körperkatalog, Kinoszenen, Sternkatalog |
| `src/app/`    | Einstieg, Render-Schleife, Qualitätsstufen, Kino-Steuerung |

Stack: Three.js (imperativ, bewusst ohne react-three-fiber), TypeScript, Vite,
React, Zustand, Tailwind, Vitest.

## Dokumentation

- `docs/ursprungsprompt.md`: der Auftrag, mit dem das Projekt begann.
- `docs/superpowers/specs/`: Design-Dokumente je Phase, beginnend mit dem
  Gesamtentwurf `2026-09-11-sonnensystem-design.md` (Architektur, Roadmap,
  Nicht-Ziele).
- `docs/superpowers/plans/`: Implementierungspläne je Phase.
- `docs/phase*-abnahme.md`: Abnahmeprotokolle mit Messwerten aus den
  Sichtprüfungen.
- `ASSETS.de.md`/`ASSETS.md`: Herkunft und Lizenz aller Texturen (deutsch/englisch).

