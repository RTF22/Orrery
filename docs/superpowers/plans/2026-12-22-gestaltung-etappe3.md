# Gestaltung, Etappen 3 und 4: „Bühne frei“ und Demo — Umsetzungsplan

> **Für die Umsetzung:** Task für Task per superpowers:subagent-driven-development. Schritte als Kästchen.

**Ziel:** Die Bedienung zieht aus der linken Spalte in Werkzeugleiste, Zeitleiste und Infotext um; nach dem Start und bei Ruhe läuft eine fließende Kamerafahrt ohne Oberfläche.

**Aufbau:** Die Inhalte der heutigen Panels bleiben und bekommen einen neuen Rahmen. Welches Werkzeug offen ist, steht flüchtig in einem kleinen Zustand (`ui/werkzeug.ts`, Nachfolger von `ui/bogen.ts`). Die Demo besteht aus einer reinen Bahnrechnung (`render/camera/demofahrt.ts`) und einem Ablauf (`ui/demo/ablauf.ts`), der je Bild die vorhandene Flugkamera setzt.

**Technik:** React 19, Zustand, Tailwind 4, Three.js, Vitest.

**Entwurf:** `docs/superpowers/specs/2026-12-22-gestaltung-design.md` §6, §7, §8, §10.
**Vorlage:** das von Jens abgenommene Klickmodell (`.superpowers/sdd/2026-12-22-gestaltung-etappe3/klickmodell/`, Dateien `stil.css`, `modell.js`, `demo.js`). Aussehen, Maße, Texte und Verhalten von dort übernehmen; der Code ist Anschauung, keine Kopiervorlage.

## Globale Vorgaben

- Schichten `ui → store → render → sim`; `sim/` bleibt unverändert. Maßstab in `render/` nur über `dargestellterMassstab`.
- Alte Links, Sitzungen und Ansichten bleiben lesbar. `ui.leiste` und alte Schlüssel in `ui.panels` bleiben im Prüfer erlaubt.
- Kein neuer Browser-Speicher, keine neuen Schlüssel, keine fremden Server, keine neuen Berechtigungen.
- Keine Funktion entfällt (Tabelle §6.1). Jede ist mit höchstens zwei Klicks erreichbar, Feineinstellungen mit drei.
- Alle Tastenkürzel bleiben. `ui.hidden`, `ui=off`, Minileiste, „orrery3d.de ↗“ und das Ausblenden im Kino bleiben.
- Am Desktop verdeckt die Oberfläche in Ruhe höchstens 15 %, mit Infotext höchstens 30 % (1600×900).
- Text mindestens 4,5 : 1, Bedienziele am Touchgerät mindestens 44 × 44 px, Übergänge bei `prefers-reduced-motion` aus.
- Kompaktmodus: `SCHMAL_ABFRAGE` in `ui/info/konstanten.ts`.
- Alle neuen Texte in `ui/i18n/de.ts` und `en.ts`. Schaltflächen nennen ihr Kürzel im `title`.
- Neue Sprachschlüssel zweisprachig, entfallene löschen; tote Komponenten samt Tests löschen, ihre noch gültigen Prüfungen umziehen.

## Review Focus

1. Seite schließen während der Demo: Die gespeicherte Sitzung enthält die Ansicht davor, nicht die Demokamera (Task 7).
2. Geteilter Link, `scene=`, `event=`, `ui=off` und iframe: keine Demo, der Inhalt steht sofort (Task 7).
3. Erster Klick, Tipp oder Tastendruck in der Demo löst nichts aus, auch nicht C, K oder einen Flug (Task 7).
4. Fensterwechsel zwischen breit und schmal bei offenem Werkzeug oder Infotext: nichts bleibt unerreichbar (Task 2, 5).
5. Klick auf einen Körper bei offenem Infotext: Treffer, Namen und Bild sind nach der Verschiebung deckungsgleich (Task 5).

---

### Task 1: Stil, Symbole, Schalter

**Dateien:** `src/index.css`; neu `src/ui/Symbol.tsx`, `src/ui/Schalter.tsx` mit Tests; `src/ui/ueberschrift.ts`, `src/ui/karte/Kartendialog.tsx`, `src/ui/Minileiste.tsx`.

**Liefert:** `Symbol({ name }: { name: SymbolName })`, `SymbolName = 'koerper'|'kino'|'ereignisse'|'kamera'|'darstellung'|'suche'|'schliessen'|'teilen'|'abspielen'|'anhalten'|'vorwaerts'|'rueckwaerts'|'text'` (`aria-hidden`, 24er-Raster, Formen aus dem Modell). `Schalter({ an, onAendern, children, id? })` als `button role="switch"` mit `aria-checked`.

- [ ] Farben, Radien und Abstände des Modells als `@theme`-Variablen: `--color-nacht #05070d`, `--color-flaeche rgb(11 16 28/.8)`, `--color-linie rgb(150 175 225/.14)`, `--color-schrift #e9edf6`, `--color-leise #a3aec4`, `--color-sonne #ffc36b`, `--color-sonne-matt rgb(255 195 107/.15)`. `--akzent` wird der Sonnenton; Klasse `.glas` wie im Modell.
- [ ] Regler, Kästchen, Fokusring, Karten und Minileiste auf die Variablen umstellen. Himmelblau (`sky-*`) verschwindet aus `src/ui`; ein Test sucht danach.
- [ ] Tests: Schalter meldet den neuen Wert und trägt `aria-checked`; jedes Symbol hat Inhalt; Kontrast `leise` und `sonne` auf `flaeche` über `nacht` rechnerisch ≥ 4,5.
- [ ] Prüfen, Commit „Oberfläche: Farben, Symbole und Schalter“.

### Task 2: Werkzeugleiste und Ecke oben rechts

**Dateien:** neu `src/ui/werkzeug.ts`, `src/ui/Werkzeugleiste.tsx`, `src/ui/Werkzeugfenster.tsx`, `src/ui/Ecke.tsx`, `src/ui/TeilenMenue.tsx`, `src/ui/Feineinstellung.tsx`, `src/ui/ereignisse/EreignisListe.tsx`; ändern `App.tsx`, alle `panels/*`, `shortcuts/useShortcuts.ts`, `steuerung/anwenden.ts` (Y-Taste), Verwender von `useBogen` und `useEreignisKarte`; löschen `Seitenleiste`, `Kopfzeile`, `Bogenreiter`, `HilfeKnopf`, `EreignisKnopf`, `panels/Panel`, `bogen.ts`, `ereignisse/EreignisKarte`, `ereignisse/zustand.ts`.

**Liefert:**
```ts
export type Werkzeug = 'koerper' | 'kino' | 'ereignisse' | 'kamera' | 'darstellung' | 'teilen';
useWerkzeug: { offen: Werkzeug | null; infoBogen: boolean; oeffnen(w): void; kippen(w): void; kippenInfo(): void; schliessen(): void }
```
Höchstens eins ist offen; `infoBogen` gilt nur im Kompaktmodus und schließt ein Werkzeug, umgekehrt ebenso.

- [ ] Leiste links (Desktop 148 px, Symbol und Wort) bzw. unten (kompakt, Wort unter dem Symbol). Fenster daneben bzw. als Bogen (46 vh; Querformat links). Zweiter Klick, Esc und × schließen; der Fokus geht zurück auf die Schaltfläche. Esc-Reihenfolge: Werkzeug, Kino, Ereignis, Himmelsansicht.
- [ ] „Darstellung“ = Maßstab (Vorgaben sichtbar, drei Regler unter „Feineinstellung“), Schalter, Himmelsschalter, vier Lichtregler unter „Feineinstellung“. Die Sperrhinweise des Maßstabs bei Ereignis und Himmelsansicht bleiben. `Feineinstellung` ist ein `details`.
- [ ] „Kamera“ = Modi, Blickwinkel, Abstand; in der Himmelsansicht Bildwinkel und Lupe. „Kino“ = Start, Nächste, Szenenliste; Startwert, Mischen, Pause bei Eingabe, Musik unter „Mehr“; `data-cinema-control` bleibt. „Ereignisse“ = Liste der Finsternisse mit Jahren, Markierung der nächsten und Link zur Seite, ein Klick auf die Zeile startet.
- [ ] „Teilen“ (Ecke): Link kopieren bzw. Freigabe am Handy, Einbetten (nicht am Touchgerät und nicht im iframe), Ansichten, Sitzung merken (nicht im iframe), Zurücksetzen. Meldungen stehen im Menü. Sprache und „?“ daneben; „?“ öffnet die Info-Karte. Logik aus `Kopfzeile` unverändert übernehmen.
- [ ] Taste K kippt das Werkzeug Ereignisse. `TimePanel` steht bis Task 3 in einem Übergangsrahmen unten Mitte, `BodyTree` im Werkzeug Körper.
- [ ] Tests: ein Werkzeug zur Zeit; Esc-Reihenfolge; Tabelle §6.1 als Test „jede Funktion ist erreichbar“ (Beschriftung je Werkzeug); Fensterwechsel breit/schmal mit offenem Werkzeug; keine Himmelsansicht ohne Lupe.
- [ ] Prüfen, Sichtprüfung 1600×900, 412×892, 892×412, Commit „Oberfläche: Werkzeugleiste statt Seitenspalte“.

### Task 3: Zeitleiste

**Dateien:** neu `src/ui/Zeitleiste.tsx` mit Test; `panels/TimePanel` löschen; `EreignisHinweis.tsx`, `App.tsx`.

- [ ] Rückwärts, Pause, Vorwärts, Datum mit Uhrzeit und „UTC“, logarithmischer Regler mit Tempo, „Jetzt“. Rückwärts und Vorwärts setzen das Vorzeichen und lassen die Zeit laufen; die aktive Richtung ist `aria-pressed`. Klick auf das Datum öffnet das Datumsfeld darüber; Umrechnung und Warnung außerhalb 1800–2050 aus `TimePanel` übernehmen.
- [ ] Kompakt: Pause, Datum, Regler; Richtung und „Jetzt“ stehen dann im Datumsfenster.
- [ ] Bei Kino Szenentitel, Datum, „Nächste“, „Beenden“; bei Ereignis Art, Datum, „Beenden“. `EreignisHinweis` erscheint nur noch bei ausgeblendeter Oberfläche.
- [ ] Die Anzeige aktualisiert sich höchstens viermal je Sekunde (`useLiveJd`), sonst rendert React je Bild.
- [ ] Prüfen, Commit „Oberfläche: Zeitleiste am unteren Rand“.

### Task 4: Körperliste, Suche, Ankunft auf der Tagseite

**Dateien:** `panels/BodyTree.tsx`; neu `src/ui/Suchfeld.tsx`, `src/ui/suche.ts`; `src/ui/kamerafahrt.ts`; Tests.

**Liefert:** `sucheKoerper(eingabe: string): string[]` (Kennungen; Name der aktuellen Sprache, Groß-/Kleinschreibung und Akzente egal, Treffer am Wortanfang zuerst). `ankunftsWinkel(id: string, jd: number, scale: ScaleSettings, elevation: number): { azimuth: number; elevation: number }`.

- [ ] Suchfeld oben links neben „ORRERY“, kompakt im Werkzeug Körper. Tippen oder Fokus öffnet das Werkzeug und filtert, Enter fliegt zum ersten Treffer und leert das Feld, Esc leert und schließt, Taste „/“ springt hinein. Ohne Treffer: „Kein Körper heißt so. Versuch es mit „Titan“ oder „Mars“.“
- [ ] Liste wie im Modell: Monde der Planeten eingerückt, Baum mit Aufklappen und Sichtbarkeit bleiben erhalten (Auge-Schalter statt Kästchen), „Ganzes System“ oben.
- [ ] `fahreZu` kommt auf der beleuchteten Seite an: Azimut der Sonnenrichtung + 0,7 rad, Elevation auf 0,12 bis 0,4 begrenzt. Nicht für die Sonne, nicht beim schon gewählten Ziel. Der Weg beginnt weiter an der gezeigten Lage und dreht sich über die Fahrt weich hinein (kürzester Winkel).
- [ ] Tests: „tit“ → Titan, Titania; „erde“/„earth“ je Sprache; „ganymed“; Ankunftswinkel gegen die Sonnenrichtung auf 1e-9; vorhandene Kamerafahrt-Tests anpassen, nicht aufweichen.
- [ ] Prüfen, Commit „Oberfläche: Suche und Ankunft auf der Tagseite“.

### Task 5: Infotext und Bildmitte

**Dateien:** `src/ui/info/InfoPanel.tsx`, `info/konstanten.ts`; neu `src/ui/info/infoWahl.ts`, `src/ui/Textknopf.tsx`, `src/ui/bildmitte.ts`; `render/renderer.ts`, `render/scene.ts`, `render/labels.ts`, `render/camera/input.ts`, Zielscheiben und Fadenkreuz; Tests.

**Liefert:** `useInfoWahl: { gewaehlt: boolean }` (flüchtig). Offen gilt: `ui.panels.info ?? (gewaehlt && kein Kino && kein Ereignis)`. `RenderContext.setBildmitte(xPx: number, yPx: number): void`.

- [ ] `gewaehlt` wird wahr durch Flug zu einem Körper, Verweis oder Thema und durch einen Link mit Ziel; „Ganzes System“ und „Zurücksetzen“ setzen es zurück. × schreibt `ui.panels.info = false`, „Text lesen“ und Taste I `true`. Kompakt öffnet sich nichts von selbst.
- [ ] Rahmen wie im Modell: Farbstreifen des Körpers, Titel, Kennzahlen (Datenblock bleibt vollständig), drei Stufen, Text. Quellen- und Literaturkarten stehen zugeklappt darunter (`details` mit Anzahl), ein Verweis klappt sie auf und hebt sie hervor. Der Teilungsgriff entfällt, `ui.info.teilung` bleibt lesbar; der Breitengriff bleibt.
- [ ] Knopf „<Name>: Text lesen“ über der Zeitleiste, solange der Infotext zu ist und weder Kino noch Ereignis läuft.
- [ ] Bildmitte: `camera.setViewOffset` verschiebt um die halbe Breite des Infotexts bzw. im Hochformat um die halbe Bogenhöhe, 0,7 s weich, sofort bei `prefers-reduced-motion`. Projektion für Namen, Treffer, Bahnzüge und Fadenkreuz folgt derselben Matrix; Zoom und Belichtung ändern sich nicht. Bei `ui.hidden`, Kino und Demo ist die Verschiebung null.
- [ ] Tests: Wahrheitstabelle für offen/zu; Quellen klappen auf; projizierter Körpermittelpunkt liegt in der Mitte der freien Fläche und die Trefferprüfung findet ihn dort.
- [ ] Sichtprüfung: Klick auf einen Mond bei offenem Infotext trifft; Pixelmitte der Scheibe höchstens 2 px neben der Soll-Mitte. Commit „Oberfläche: Infotext bei Auswahl, Bild rückt in die freie Fläche“.

### Task 6: Demofahrt rechnen

**Dateien:** neu `src/data/demo.ts`, `src/render/camera/demofahrt.ts` mit Tests; `render/orbits.ts`, `render/scene.ts`.

**Liefert:**
```ts
export interface DemoStation { id: string; system?: true; ring?: true; abstand: Paar; hoehe: Paar; azimut: Paar; seite: Paar; neigung: Paar; dauerSek: number; tageProSek: number; bahnen: 0 | 1 }
export const DEMO_STATIONEN: readonly DemoStation[];              // Werte aus demo.js
export interface DemoLage { fly: AppState['camera']['fly']; zielId: string; bahnen: number; tageProSek: number }
export function stationsLage(s: Halt, x: number, jd: number, m: ScaleSettings, bild: number): DemoLage;
export function flugLage(von: Halt, nach: Halt, x: number, jd: number, m: ScaleSettings, bild: number): DemoLage; // x in 0…1
export function flugDauer(von: Halt, nach: Halt, jd: number, m: ScaleSettings, bild: number): number;             // 7…15 s
export function haltAusKamera(k: AppState['camera']): Halt;
SceneHandle.setBahnstaerke(faktor: number): void
```
`bild` ist das Seitenverhältnis; unter 1,3 wächst der Abstand mit (1,3/bild)^0,8.

- [ ] Zoom-Schwenk-Bahn nach van Wijk/Nuij wie im Modell (`asinh`-Form). Beide Bögen laufen während des Flugs weiter.
- [ ] Tests: Lage und Blick sind an beiden Nahtstellen stetig, auch in der Geschwindigkeit (relative Abweichung < 1 % des Abstands je Bild); auf keiner Teilstrecke kommt die Kamera einem Körper näher als 1,2 Radien, geprüft über einen ganzen Umlauf für fünf Startdaten 2000–2050; Hochformat-Faktor; Saturn-Station liegt über der Ringebene; alle Werte endlich.
- [ ] Commit „Demo: Bahnrechnung der Kamerafahrt“.

### Task 7: Demo ablaufen lassen

**Dateien:** neu `src/ui/demo/ablauf.ts`, `src/ui/demo/ausloeser.ts`, `src/ui/demo/DemoHinweis.tsx` mit Tests; `app/main.tsx`, `app/persistenz.ts`, `ui/App.tsx`, `ui/infokarte/zustand.ts`, `store/types.ts`, `store/index.ts`, `store/pruefer.ts`, `ui/panels/CinemaPanel.tsx`, `index.html`.

**Liefert:** `demoStarten({ merken }: { merken: boolean })`, `demoWecken()`, `demoTakt(dt)`, `useDemo: { laeuft: boolean; rueckflug: boolean }`, `zuSichern(state: AppState): AppState` (Zustand vor der Demo), `sollDemoStarten(...)` rein und prüfbar. Neues Feld `ui.demoBeiRuhe: boolean`, Standard `true`; es liegt in der vorhandenen Sitzung.

- [ ] Start: ohne Link, nicht im iframe, nicht mit `ui.hidden`, nicht bei `prefers-reduced-motion`. Gab es eine gemerkte Sitzung, wird deren Ansicht beim Wecken angeflogen, sonst übernimmt der Nutzer an der gezeigten Stelle. `ui.demoBeiRuhe: false` schaltet auch die Demo beim Start ab.
- [ ] Ruhe: 120 s, mit offenem Infotext 300 s. Nicht bei Kino, Ereignis, Himmelsansicht, Flug, offener Karte oder offenem Menü, Eingabe im Textfeld, verborgener Seite, ausgeblendeter Oberfläche.
- [ ] Wecken: Klick, Tipp, Rad, Taste, Controller. Die Eingabe wird geschluckt (Capture am Fenster, bis zum zugehörigen `click`). Mausbewegung zeigt nur den Hinweis. Rückflug 3,5 s, Datum gleitet mit; Kamera, Zeit, Tempo, Pause, Anzeige und Thema stehen danach exakt wie zuvor. Eine Eingabe im Rückflug beendet ihn sofort und wirkt.
- [ ] Vorhang: Seite bleibt dunkel, bis die Erde und ihre kleinste Zusatzkarte da sind, höchstens 6 s; danach 1,8 s Aufblenden. Nur wenn die Demo beim Start läuft.
- [ ] Hinweise wie im Modell (Desktop und Handy). Die Info-Karte öffnet sich nie mehr von selbst; der Hinweis nach dem ersten Wecken nur, wenn `orrery.infokarte.gesehen.v1` fehlt, danach wird es gesetzt.
- [ ] Sicherung und `pagehide` schreiben `zuSichern(state)`. Namen und Marker sind in der Demo aus, Fadenkreuz und Tempohinweis verborgen, kein Wake Lock, keine Musik im Modus „Nur Kino“.
- [ ] Menüpunkt „Demo ansehen“ in „?“ (Info-Karte, Bedienung), Schalter „Demo beim Start und bei Ruhe“ unter Kino → Mehr.
- [ ] Tests: alle Startbedingungen als Tabelle; Zustand vor und nach Demo tiefengleich; Sicherung mitten in der Demo; Schlucken der ersten Eingabe; Rückflug abbrechen; Dauerlauf über drei Umläufe ohne NaN.
- [ ] Prüfen, Commit „Demo: Kamerafahrt nach dem Start und bei Ruhe“.

### Task 8: Texte und Doku

**Dateien:** `ui/i18n/*`, `ui/infokarte/inhalte.tsx`, `ui/steuerkarte/*`, `README.md`, `README.de.md`, `docs/entwicklung.md`, Texte in `src/data/texte/` mit Verweis auf die alte Bedienung, `scripts/ereignisse-bauen.ts`.

- [ ] Breite Suche nach alten Wegen (Panel, Seitenleiste, Reiter, „Bedienung“, Kopfzeile, „Karte Ereignisse“, Taste K, Info-Karte beim Start) in beiden Sprachen; jede Stelle auf den neuen Weg umstellen. README bekommt einen Satz zur Demo, `docs/entwicklung.md` die Bedingungen.
- [ ] Fachgeprüfte Aussagen bleiben unverändert, nur Bedienwege ändern sich.
- [ ] Commit „Texte: neue Bedienwege und Demo“.

### Task 9: Abnahme

- [ ] `docs/gestaltung-etappe3-abnahme.md`: verdeckte Fläche, Kontraste an Pixeln, Bildziele, Tabelle §6.1 durchgeklickt, Bildrate mit und ohne offene Oberfläche, Demo über einen Umlauf (Aufnahme je Station, Bildabstände), Handy hoch und quer, iframe, Links, Speicher- und Netzvergleich vor/nach (Datenschutz), Bau- und Testzahlen, Handprüfliste, Entscheidungen, Fragen.
- [ ] Commit „Abnahme: Gestaltung Etappen 3 und 4“.

## Danach

Making-of-Seiten nachführen (Jens, 22.12.2026): `docs/entstehung.{de,en}.md` und `docs/chronik.{de,en}.md`, eigener kleiner Plan nach der Abnahme, damit Bilder und Zahlen den fertigen Stand zeigen.
