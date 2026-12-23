# Himmelsereignisse im Kino – Entwurf

23.12.2026, Auftrag von Jens: Die App soll die Kinoszenen zu den Ereignissen kennen, die vorab als Shorts erscheinen. Ein Link
aus einem Short muss auch Monate später noch zum gezeigten Ereignis führen.

## Lösung

- Szenen erhalten ein festes Datum (`termin` in `src/data/scenes.ts`). Beim Start springt die Uhr so, dass das Ereignis in der
  Mitte der Szene liegt. Die älteren Szenen mit „nächster“ Finsternis oder Opposition bleiben.
- Der Kino-Abschnitt führt sie mit Datum unter „Himmelsereignisse“, dazu die beiden Sonnenfinsternisse von 2027
  (`KINO_EREIGNISSE`); deren Klick öffnet die vorhandene Ereignisansicht.
- Links: `#scene=<Kennung>`, für Finsternisse `#event=<Kennung>`.
- Infospalte: Die Szenen zeigen mit `textVon` einen vorhandenen, geprüften Text statt eines eigenen.

| Kennung | Ereignis | Text |
|---|---|---|
| `sofi-2027-02-06` | Ringförmige Sonnenfinsternis | Ereignisansicht |
| `jupiter-mars-2027` | Jupiter (11.02.) und Mars (19.02.) in Opposition | `szene:marsschleife` |
| `sofi-2027-08-02` | Totale Sonnenfinsternis | Ereignisansicht |
| `saturn-2027` | Saturn in Opposition (18.10.), Fernrohrblick | `objekt:saturn` |
| `venus-mars-2027` | Venus und Mars 0,31° beieinander (25.11.) | `objekt:venus` |

## Verworfen

- Links mit `#date=…&body=…&view=geo`: ohne neue Szene möglich, aber ohne Bewegung und ohne Eintrag im Kino.
- Eigene Szenentexte in drei Stufen und zwei Sprachen: 18 Texte mit Beleglisten; möglich, sobald eine Szene es braucht.

## Neu in der Darstellung

- Fernrohr (`himmel.fernrohr`): Der Blick hält das Ziel in der Mitte und verengt sich von 25° auf 0,025°. Hilfslinien und Namen
  entfallen, sobald das Bild enger wird als der Zoom von Hand.
- `querDeg`: So viel passt mindestens in die Breite; hochkant weitet sich das Bild. Gilt auch für die Marsschleife.
- Die Ersatzpunkte kleiner Körper sitzen jetzt auf der Körpermitte (vorher 2,5 px links, 5 px darüber).

## Grenzen

- Die Szenen laufen in der gemischten Reihenfolge mit und stellen die Uhr dabei auf 2027.
- Die Himmelsszenen blicken aus dem Erdmittelpunkt; Horizont, Dämmerung und Höhe am Ort zeigen sie nicht.
