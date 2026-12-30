import { describe, it, expect } from 'vitest';
import { fragmentAuswerten, lesbarerLink, einbettCode } from './deeplink';
import { encodePatch, fromShareable } from './serialize';
import { DEFAULT_STATE } from './index';
import { ankunftsWinkel } from './ankunft';
import { J2000, JD_MIN, JD_MAX, jdToDate, dateToJd } from '../sim/time';
import { geozentrischeRichtung, richtungZuWinkeln } from '../sim/geozentrisch';
import { positionAt } from '../sim/orbit';
import { fokusAbstand } from '../sim/scale';
import { bodyIndex } from '../data';
import { EREIGNISSE, ereignisFragment } from '../data/ereignisse';

const ORT = { origin: 'https://beispiel.test', pathname: '/Orrery/' };

/** Fragmentteil eines Links: alles nach dem „#". */
function fragmentTeil(link: string): string {
  return link.slice(link.indexOf('#'));
}

/** JJJJ-MM-TTTHH:MMZ für einen Zeitpunkt, der auf dieselbe Minute wie `jd` fällt. */
function datumAufDerselbenMinute(jd: number): string {
  const d = jdToDate(jd);
  const zwei = (n: number): string => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${zwei(d.getUTCMonth() + 1)}-${zwei(d.getUTCDate())}`
    + `T${zwei(d.getUTCHours())}:${zwei(d.getUTCMinutes())}Z`;
}

/** Erwarteter Fokusabstand: dieselbe Funktion wie in koerperPatch (sim/scale.ts). */
function erwarteterAbstand(id: string): number {
  const koerper = bodyIndex[id];
  if (koerper === undefined) throw new Error(`Unbekannter Körper in der Prüfung: ${id}`);
  return fokusAbstand(koerper, DEFAULT_STATE.scale);
}

describe('fragmentAuswerten: kein Fragment', () => {
  it('liefert null ohne führendes „#"', () => {
    expect(fragmentAuswerten('')).toBeNull();
    expect(fragmentAuswerten('p=abc')).toBeNull();
  });

  it('liefert ein gültig-leeres Ergebnis für ein bloßes „#"', () => {
    // Kein einziger Schlüssel vorhanden — wie ein beschädigter Link.
    expect(fragmentAuswerten('#')).toEqual({ patch: null, szeneId: null, ereignisId: null });
  });
});

describe('fragmentAuswerten: altes „#p="-Fragment unverändert', () => {
  it('gültig-leer bei „#p=" ohne Rest', () => {
    expect(fragmentAuswerten('#p=')).toEqual({ patch: {}, szeneId: null, ereignisId: null });
  });

  it('übernimmt einen gültigen p-Patch unverändert', () => {
    const patch = { scale: { sizeScale: 3 } };
    expect(fragmentAuswerten('#p=' + encodePatch(patch))).toEqual({ patch, szeneId: null, ereignisId: null });
  });

  it('beschädigtes p ohne weiteren Schlüssel: patch null', () => {
    expect(fragmentAuswerten('#p=!!!nicht-base64!!!')).toEqual({ patch: null, szeneId: null, ereignisId: null });
  });
});

describe('fragmentAuswerten: unbekannte Schlüssel', () => {
  it('ignoriert unbekannte Schlüssel, patch bleibt null ohne einen gültigen', () => {
    expect(fragmentAuswerten('#foo=bar&baz=qux')).toEqual({ patch: null, szeneId: null, ereignisId: null });
  });

  it('unbekannte Schlüssel neben einem gültigen stören nicht', () => {
    const ergebnis = fragmentAuswerten('#foo=bar&lang=en');
    expect(ergebnis?.patch).toEqual({ ui: { language: 'en' } });
  });
});

describe('fragmentAuswerten: date', () => {
  it('Datum ohne Uhrzeit bedeutet 12:00 UTC, angehalten', () => {
    const ergebnis = fragmentAuswerten('#date=2024-03-01');
    const erwartet = Date.UTC(2024, 2, 1, 12, 0, 0, 0) / 86_400_000 + 2440587.5;
    expect(ergebnis?.patch).toEqual({ time: { jd: erwartet, paused: true } });
  });

  it('Datum mit Uhrzeit trifft genau diesen Zeitpunkt', () => {
    const ergebnis = fragmentAuswerten('#date=2024-03-01T18:45Z');
    const erwartet = Date.UTC(2024, 2, 1, 18, 45, 0, 0) / 86_400_000 + 2440587.5;
    expect(ergebnis?.patch).toEqual({ time: { jd: erwartet, paused: true } });
  });

  it('Prozent-kodierter Doppelpunkt in der Uhrzeit wird verstanden', () => {
    const kodiert = fragmentAuswerten('#date=2024-03-01T18%3A45Z');
    const klartext = fragmentAuswerten('#date=2024-03-01T18:45Z');
    expect(kodiert?.patch).toEqual(klartext?.patch);
  });

  it('unmögliches Kalenderdatum wird verworfen (kein stilles Umschreiben)', () => {
    expect(fragmentAuswerten('#date=2026-02-30')).toEqual({ patch: null, szeneId: null, ereignisId: null });
  });

  it('Jahr 0000 liegt außerhalb des Zeitbereichs', () => {
    expect(fragmentAuswerten('#date=0000-06-15')).toEqual({ patch: null, szeneId: null, ereignisId: null });
  });

  it('Jahr mit 5 Stellen ist kein gültiges Datum', () => {
    expect(fragmentAuswerten('#date=10000-01-01')).toEqual({ patch: null, szeneId: null, ereignisId: null });
  });

  it('untere Grenze des Zeitbereichs ist genau gültig', () => {
    const ergebnis = fragmentAuswerten('#date=0001-01-01T00:00Z');
    expect(ergebnis?.patch).toEqual({ time: { jd: JD_MIN, paused: true } });
  });

  it('obere Grenze des Zeitbereichs ist genau gültig', () => {
    const ergebnis = fragmentAuswerten('#date=9999-12-31T00:00Z');
    expect(ergebnis?.patch).toEqual({ time: { jd: JD_MAX, paused: true } });
  });

  it('der 31.12.9999 ohne Uhrzeit (12:00 UTC) liegt schon über der oberen Grenze', () => {
    expect(fragmentAuswerten('#date=9999-12-31')).toEqual({ patch: null, szeneId: null, ereignisId: null });
  });

  it('ein ungültiges Datum neben einem gültigen body zählt für sich allein nicht', () => {
    const ergebnis = fragmentAuswerten('#date=2026-02-30&body=mars');
    expect(ergebnis?.patch?.time).toBeUndefined();
    expect((ergebnis?.patch?.camera as { targetId: string }).targetId).toBe('mars');
  });
});

describe('fragmentAuswerten: body', () => {
  it('wählt den Körper aus und richtet die Kamera auf ihn, wie ein Klick in der Körperliste', () => {
    const ergebnis = fragmentAuswerten('#body=mars');
    expect(ergebnis?.patch).toEqual({
      camera: {
        targetId: 'mars', mode: 'attached', freezeJd: null, distance: erwarteterAbstand('mars'),
        ...ankunftsWinkel('mars', DEFAULT_STATE.time.jd, DEFAULT_STATE.scale, DEFAULT_STATE.camera.elevation),
      },
      ui: { info: { thema: null } },
    });
  });

  it('zeigt die beleuchtete Seite zum Zeitpunkt des Links, bei der Sonne ohne eigenen Winkel', () => {
    const jd = dateToJd(new Date(Date.UTC(2040, 5, 1, 12)));
    const winkel = ankunftsWinkel('saturn', jd, DEFAULT_STATE.scale, DEFAULT_STATE.camera.elevation);
    expect(fragmentAuswerten('#body=saturn&date=2040-06-01')?.patch?.camera).toMatchObject(winkel);
    expect(fragmentAuswerten('#body=saturn', jd)?.patch?.camera).toMatchObject(winkel);
    expect(fragmentAuswerten('#body=sun')?.patch?.camera).not.toHaveProperty('azimuth');
  });

  it.each(['%20', '%60', ' ', '.', ')', '%22', '%0A'])('Zeichen „%s“ hinter dem Wert stört nicht', (rest) => {
    expect(fragmentAuswerten(`#event=sofi-2026-08-12${rest}`)?.ereignisId).toBe('sofi-2026-08-12');
    expect(fragmentAuswerten(`#date=2026-08-12T17:46Z${rest}`)?.patch).toEqual(fragmentAuswerten('#date=2026-08-12T17:46Z')?.patch);
    const p = '#p=' + encodePatch({ camera: { targetId: 'mars' } });
    expect(fragmentAuswerten(p + rest)).toEqual(fragmentAuswerten(p));
  });

  it('unbekannter Körper (katalogfremde Kennung) wird ignoriert', () => {
    expect(fragmentAuswerten('#body=vulcan')).toEqual({ patch: null, szeneId: null, ereignisId: null });
  });

  it.each(['constructor', '__proto__', 'toString', 'hasOwnProperty'])(
    'geerbter Objektschlüssel %s gilt als unbekannter Körper',
    (wert) => {
      expect(fragmentAuswerten(`#body=${wert}`)).toEqual({ patch: null, szeneId: null, ereignisId: null });
    },
  );

  it('behält Azimut und Elevation aus der Grundlage p bei (wie beim Klick)', () => {
    const p = { camera: { azimuth: 1.23, elevation: -0.4 } };
    const ergebnis = fragmentAuswerten('#p=' + encodePatch(p) + '&body=mars');
    expect(ergebnis?.patch).toEqual({
      camera: {
        azimuth: 1.23, elevation: -0.4,
        targetId: 'mars', mode: 'attached', freezeJd: null, distance: erwarteterAbstand('mars'),
      },
      ui: { info: { thema: null } },
    });
  });

  it('rechnet den Fokusabstand mit dem Maßstab aus p', () => {
    const p = { scale: { sizeScale: DEFAULT_STATE.scale.sizeScale * 2 } };
    const ergebnis = fragmentAuswerten('#p=' + encodePatch(p) + '&body=mars');
    const massstab = { ...DEFAULT_STATE.scale, sizeScale: DEFAULT_STATE.scale.sizeScale * 2 };
    const mars = bodyIndex.mars;
    if (mars === undefined) throw new Error('Unbekannter Körper in der Prüfung: mars');
    const erwartet = fokusAbstand(mars, massstab);
    expect((ergebnis?.patch?.camera as { distance: number }).distance).toBe(erwartet);
  });
});

describe('fragmentAuswerten: body überschreibt Kamera aus p nur bei anderem Körper', () => {
  it('derselbe Körper: Kamera, Abstand und Winkel bleiben unverändert aus p', () => {
    const p = {
      camera: {
        targetId: 'mars', mode: 'attached', freezeJd: null,
        distance: 654_321, azimuth: 0.9, elevation: -0.2,
      },
    };
    const ergebnis = fragmentAuswerten('#p=' + encodePatch(p) + '&body=mars');
    expect(ergebnis?.patch).toEqual(p);
  });

  it('anderer Körper: body überschreibt wie ohne p (frischer Fokus), Azimut/Elevation bleiben', () => {
    const p = {
      camera: {
        targetId: 'venus', mode: 'attached', freezeJd: null,
        distance: 654_321, azimuth: 0.9, elevation: -0.2,
      },
    };
    const ergebnis = fragmentAuswerten('#p=' + encodePatch(p) + '&body=mars');
    expect(ergebnis?.patch).toEqual({
      camera: {
        targetId: 'mars', mode: 'attached', freezeJd: null,
        distance: erwarteterAbstand('mars'), azimuth: 0.9, elevation: -0.2,
      },
      ui: { info: { thema: null } },
    });
  });

  it('ohne einen Körper in p (nur andere Felder) gilt weiter die Fokus-Regel', () => {
    const p = { camera: { azimuth: 0.9, elevation: -0.2 } };
    const ergebnis = fragmentAuswerten('#p=' + encodePatch(p) + '&body=mars');
    expect((ergebnis?.patch?.camera as { distance: number }).distance).toBe(erwarteterAbstand('mars'));
  });
});

describe('fragmentAuswerten: scene', () => {
  it('gültige Szene: date und body zählen dann nicht', () => {
    const ergebnis = fragmentAuswerten('#scene=systemblick&date=2024-03-01&body=mars');
    expect(ergebnis?.szeneId).toBe('systemblick');
    expect(ergebnis?.patch).toEqual({});
  });

  it('lang gilt neben einer Szene weiterhin', () => {
    const ergebnis = fragmentAuswerten('#scene=systemblick&lang=en');
    expect(ergebnis?.szeneId).toBe('systemblick');
    expect(ergebnis?.patch).toEqual({ ui: { language: 'en' } });
  });

  it('unbekannte Szene wird ignoriert, date und body gelten normal', () => {
    const ergebnis = fragmentAuswerten('#scene=nichtvorhanden&date=2024-03-01');
    expect(ergebnis?.szeneId).toBeNull();
    expect(ergebnis?.patch?.time).toBeDefined();
  });
});

describe('fragmentAuswerten: lang', () => {
  it('de und en sind gültig', () => {
    expect(fragmentAuswerten('#lang=en')?.patch).toEqual({ ui: { language: 'en' } });
    expect(fragmentAuswerten('#lang=de')?.patch).toEqual({ ui: { language: 'de' } });
  });

  it('unbekannte Sprache (fr) wird ignoriert', () => {
    expect(fragmentAuswerten('#lang=fr')).toEqual({ patch: null, szeneId: null, ereignisId: null });
  });

  it('überschreibt die Sprache aus p', () => {
    const p = { ui: { language: 'de' } };
    const ergebnis = fragmentAuswerten('#p=' + encodePatch(p) + '&lang=en');
    expect((ergebnis?.patch?.ui as { language: string }).language).toBe('en');
  });
});

describe('fragmentAuswerten: p als Grundlage', () => {
  it('date überschreibt nur die Uhr, andere Felder von p bleiben', () => {
    const p = { time: { jd: 2451000, rateDaysPerSec: 5 } };
    const ergebnis = fragmentAuswerten('#p=' + encodePatch(p) + '&date=2024-03-01');
    const erwarteteJd = Date.UTC(2024, 2, 1, 12, 0, 0, 0) / 86_400_000 + 2440587.5;
    expect(ergebnis?.patch).toEqual({ time: { jd: erwarteteJd, paused: true, rateDaysPerSec: 5 } });
  });
});

describe('fragmentAuswerten: URL-Kodierung, leere Werte, doppelte Schlüssel', () => {
  it('leerer Wert bei body neben gültigem date', () => {
    const ergebnis = fragmentAuswerten('#body=&date=2024-03-01');
    expect(ergebnis?.patch?.camera).toBeUndefined();
    expect(ergebnis?.patch?.time).toBeDefined();
  });

  it('doppelter Schlüssel: der erste zählt', () => {
    const ergebnis = fragmentAuswerten('#body=mars&body=venus');
    expect((ergebnis?.patch?.camera as { targetId: string }).targetId).toBe('mars');
  });

  it('doppelter Schlüssel: ein leerer erster Wert lässt den zweiten nicht mehr gelten', () => {
    const ergebnis = fragmentAuswerten('#body=&body=mars');
    expect(ergebnis).toEqual({ patch: null, szeneId: null, ereignisId: null });
  });
});

describe('fragmentAuswerten: Erkennung als gültiger Link (Grundlage für „mitLink" in app/main.tsx)', () => {
  it('ein rein lesbarer Link ganz ohne p gilt als gültig', () => {
    // Das spätere README-Beispiel: https://orrery3d.de/#date=1990-05-17&body=mars
    const ergebnis = fragmentAuswerten('#date=1990-05-17&body=mars');
    expect(ergebnis?.patch).not.toBeNull();
  });

  it('der vom Knopf erzeugte Link (p zuletzt) gilt als gültig', () => {
    const ergebnis = fragmentAuswerten('#date=1990-05-17&body=mars&p=' + encodePatch({}));
    expect(ergebnis?.patch).not.toBeNull();
  });

  it('eine gültige Szene allein gilt ebenfalls als Link', () => {
    const ergebnis = fragmentAuswerten('#scene=systemblick');
    expect(ergebnis).not.toBeNull();
    expect(ergebnis?.patch !== null || ergebnis?.szeneId !== null).toBe(true);
  });

  it('ein beschädigtes p ohne weiteren Schlüssel gilt nicht als Link', () => {
    const ergebnis = fragmentAuswerten('#p=!!!nicht-base64!!!');
    expect(ergebnis?.patch === null && ergebnis?.szeneId === null).toBe(true);
  });
});

describe('fragmentAuswerten: date überschreibt p nur bei abweichender Minute', () => {
  it('gleiche Minute: p bleibt maßgeblich, auch für paused', () => {
    // 30 Sekunden nach einer vollen Minute — date rundet genau auf diese Minute.
    const basisJd = 2451000 + 30 / 86_400;
    const p = { time: { jd: basisJd, paused: false, rateDaysPerSec: 5 } };
    const link = '#p=' + encodePatch(p) + '&date=' + datumAufDerselbenMinute(basisJd);
    expect(fragmentAuswerten(link)?.patch).toEqual({ time: { jd: basisJd, paused: false, rateDaysPerSec: 5 } });
  });

  it('abweichende Minute: date überschreibt wie gehabt, auch paused', () => {
    const p = { time: { jd: 2451000, paused: false, rateDaysPerSec: 5 } };
    const link = '#p=' + encodePatch(p) + '&date=2024-03-01T18:45Z';
    const erwarteteJd = Date.UTC(2024, 2, 1, 18, 45, 0, 0) / 86_400_000 + 2440587.5;
    expect(fragmentAuswerten(link)?.patch).toEqual({ time: { jd: erwarteteJd, paused: true, rateDaysPerSec: 5 } });
  });
});

describe('fragmentAuswerten: ui=off (Präsentationsmodus, Feature Einbettung)', () => {
  it('allein: setzt ui.hidden und gilt als gültiger Link', () => {
    expect(fragmentAuswerten('#ui=off')?.patch).toEqual({ ui: { hidden: true } });
  });

  it('überschreibt ui.hidden: false aus p', () => {
    const p = { ui: { hidden: false } };
    const ergebnis = fragmentAuswerten('#p=' + encodePatch(p) + '&ui=off');
    expect(ergebnis?.patch).toEqual({ ui: { hidden: true } });
  });

  it('wirkt neben scene, obwohl date und body dort nicht zählen', () => {
    const ergebnis = fragmentAuswerten('#scene=systemblick&ui=off&date=2024-03-01&body=mars');
    expect(ergebnis?.szeneId).toBe('systemblick');
    expect(ergebnis?.patch).toEqual({ ui: { hidden: true } });
  });

  it('kombiniert mit lang', () => {
    expect(fragmentAuswerten('#ui=off&lang=en')?.patch).toEqual({ ui: { hidden: true, language: 'en' } });
  });

  it('nur der Wert „off" zählt: „on", leer und „OFF" werden wie ein ungültiger Wert ignoriert', () => {
    expect(fragmentAuswerten('#ui=on')).toEqual({ patch: null, szeneId: null, ereignisId: null });
    expect(fragmentAuswerten('#ui=')).toEqual({ patch: null, szeneId: null, ereignisId: null });
    expect(fragmentAuswerten('#ui=OFF')).toEqual({ patch: null, szeneId: null, ereignisId: null });
  });

  it('URL-kodiert', () => {
    expect(fragmentAuswerten('#ui=%6Ff%66')?.patch).toEqual({ ui: { hidden: true } });
  });

  it('der Knopf „Link kopieren" erzeugt kein ui=off', () => {
    const link = lesbarerLink(structuredClone(DEFAULT_STATE), ORT);
    expect(fragmentTeil(link)).not.toMatch(/[#&]ui=/);
  });
});

describe('lesbarerLink', () => {
  it('erzeugt date, body (nur bei ausgewähltem Körper) und p in dieser Reihenfolge', () => {
    const state = structuredClone(DEFAULT_STATE);
    state.camera = { ...state.camera, mode: 'attached', targetId: 'mars' };
    const link = lesbarerLink(state, ORT);
    expect(link.startsWith(`${ORT.origin}${ORT.pathname}#date=`)).toBe(true);
    expect(fragmentTeil(link)).toMatch(/^#date=\d{4}-\d{2}-\d{2}T\d{2}:\d{2}Z&body=mars&p=/);
  });

  it('lässt body weg, wenn kein Körper ausgewählt ist (camera.mode nicht attached)', () => {
    const link = lesbarerLink(structuredClone(DEFAULT_STATE), ORT); // Standard: mode 'free'
    expect(fragmentTeil(link)).not.toMatch(/[#&]body=/);
  });

  it('schneidet date auf die volle Minute ab (kein Runden auf die nächste Minute)', () => {
    const state = structuredClone(DEFAULT_STATE);
    state.time.jd = DEFAULT_STATE.time.jd + 45 / 86_400; // 45 Sekunden später
    const link = lesbarerLink(state, ORT);
    const treffer = /^#date=(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}Z)&/.exec(fragmentTeil(link));
    expect(treffer).not.toBeNull();
    // Abschneiden, nicht runden: Bei J2000 (12:00:00 UTC) bleibt es bei 12:00,
    // nicht die (falsch) aufgerundete nächste Minute 12:01.
    expect(treffer?.[1]).toBe('2000-01-01T12:00Z');
  });

  it('rechnet Maßstab und andere p-Felder über die Rundreise unverändert durch', () => {
    const state = structuredClone(DEFAULT_STATE);
    state.scale = { ...state.scale, sizeScale: 7 };
    const link = lesbarerLink(state, ORT);
    const ergebnis = fragmentAuswerten(fragmentTeil(link));
    expect(fromShareable(ergebnis?.patch ?? {}).scale.sizeScale).toBe(7);
  });

  it('Rundreise: Zeit, Kamera und Auswahl zusammen ergeben genau den Link-Zustand', () => {
    const state = structuredClone(DEFAULT_STATE);
    state.time.jd = DEFAULT_STATE.time.jd + 10 / 86_400; // eigene Sekunden
    state.time.paused = false;
    // Von Hand nachgezogener Abstand und Winkel — bewusst ungleich dem
    // frischen Fokusabstand, sonst prüfte der Test nichts über body hinaus.
    state.camera = {
      ...state.camera, mode: 'attached', targetId: 'mars', freezeJd: null,
      distance: 654_321, azimuth: 1.1, elevation: -0.3,
    };
    const link = lesbarerLink(state, ORT);
    const ergebnis = fragmentAuswerten(fragmentTeil(link));
    const zurueck = fromShareable(ergebnis?.patch ?? {});
    expect(zurueck.time.jd).toBe(state.time.jd);
    expect(zurueck.time.paused).toBe(false);
    expect(zurueck.camera).toEqual(state.camera);
  });
});

/** JD aus Kalenderfeldern in UTC, ms optional — Zwilling der Umrechnung in Date.UTC/86 400 000 + 2440587,5. */
function jdVon(
  jahr: number, monatNull: number, tag: number, stunde: number, minute: number, sekunde: number, ms = 0,
): number {
  return Date.UTC(jahr, monatNull, tag, stunde, minute, sekunde, ms) / 86_400_000 + 2440587.5;
}

/**
 * Zeitpunkte rund um die Rundungsgrenze (30 s) und zwei Kalendersprünge —
 * genau die Fälle, an denen ein Runden statt Abschneiden (oder ein
 * Kalendersprung beim Abschneiden selbst) sichtbar würde.
 */
const RUNDREISE_ZEITPUNKTE: readonly { name: string; jd: number }[] = [
  { name: '0 s', jd: jdVon(2024, 2, 1, 12, 0, 0) },
  { name: '10 s', jd: jdVon(2024, 2, 1, 12, 0, 10) },
  { name: '30 s (die frühere Rundungsgrenze selbst)', jd: jdVon(2024, 2, 1, 12, 0, 30) },
  { name: '45 s', jd: jdVon(2024, 2, 1, 12, 0, 45) },
  { name: '59,9 s', jd: jdVon(2024, 2, 1, 12, 0, 59, 900) },
  { name: 'Tageswechsel, 23:59:45', jd: jdVon(2024, 2, 1, 23, 59, 45) },
  { name: 'Jahreswechsel, 31.12. 23:59:45', jd: jdVon(2024, 11, 31, 23, 59, 45) },
];

describe('lesbarerLink: Rundreise unabhängig von den Sekunden innerhalb der Minute', () => {
  const pruefeRundreise = (jd: number, paused: boolean): void => {
    const state = structuredClone(DEFAULT_STATE);
    state.time.jd = jd;
    state.time.paused = paused;
    const link = lesbarerLink(state, ORT);
    const ergebnis = fragmentAuswerten(fragmentTeil(link));
    const zurueck = fromShareable(ergebnis?.patch ?? {});
    expect(zurueck.time.jd).toBe(jd);
    expect(zurueck.time.paused).toBe(paused);
  };

  it.each(RUNDREISE_ZEITPUNKTE)('$name, laufende Uhr (paused: false)', ({ jd }) => {
    pruefeRundreise(jd, false);
  });

  it.each(RUNDREISE_ZEITPUNKTE)('$name, angehalten (paused: true)', ({ jd }) => {
    pruefeRundreise(jd, true);
  });
});

describe('einbettCode', () => {
  it('erzeugt den iframe-Code exakt: SRC von orrery3d.de mit &amp; zwischen den Parametern, Titel maskiert', () => {
    const state = structuredClone(DEFAULT_STATE);
    const code = einbettCode(state, 'A & B "C" <D>');
    expect(code).toBe(
      '<iframe src="https://orrery3d.de/#date=2000-01-01T12:00Z&amp;p=e30" width="800" height="450" '
      + 'style="max-width:100%;border:0" allow="fullscreen" loading="lazy" '
      + 'title="A &amp; B &quot;C&quot; &lt;D&gt;"></iframe>',
    );
  });

  it('übernimmt einen englischen Titel unverändert (unmaskierte Zeichen bleiben stehen)', () => {
    const state = structuredClone(DEFAULT_STATE);
    const code = einbettCode(state, 'Orrery – Solar System in 3D');
    expect(code).toContain('title="Orrery – Solar System in 3D"');
    expect(code.startsWith('<iframe src="https://orrery3d.de/#date=')).toBe(true);
  });

  it('nimmt SRC über denselben lesbarerLink wie der Knopf zurück (feste Adresse orrery3d.de, Pfad /)', () => {
    const state = structuredClone(DEFAULT_STATE);
    state.camera = { ...state.camera, mode: 'attached', targetId: 'mars' };
    const code = einbettCode(state, 'Titel');
    const erwarteterLink = lesbarerLink(state, { origin: 'https://orrery3d.de', pathname: '/' });
    expect(code).toContain(`src="${erwarteterLink.replace(/&/g, '&amp;')}"`);
  });
});

describe('Deep Link — view=geo', () => {
  const ort = { origin: 'https://orrery3d.de', pathname: '/' };

  it('öffnet den Blick von der Erde auf einen Körper zu einem Datum', () => {
    const e = fragmentAuswerten('#date=2027-02-19&view=geo&body=mars')!;
    const kamera = e.patch!.camera as Record<string, unknown>;
    expect(kamera.mode).toBe('geozentrisch');
    expect(kamera.targetId).toBe('mars');
    const jd = dateToJd(new Date(Date.UTC(2027, 1, 19, 12)));
    const soll = richtungZuWinkeln(geozentrischeRichtung('mars', bodyIndex, jd));
    const geo = kamera.geo as { yaw: number; pitch: number };
    expect(geo.yaw).toBeCloseTo(soll.yaw, 12);
    expect(geo.pitch).toBeCloseTo(soll.pitch, 12);
  });

  it('gilt allein als gültiger Link', () => {
    const e = fragmentAuswerten('#view=geo')!;
    expect((e.patch!.camera as Record<string, unknown>).mode).toBe('geozentrisch');
  });

  it('zeigt ohne body und ohne Blick in p zur Gegensonne des wirksamen Zeitpunkts', () => {
    const e = fragmentAuswerten('#date=2027-02-19&view=geo')!;
    const geo = (e.patch!.camera as Record<string, unknown>).geo as { yaw: number; pitch: number };
    const jd = dateToJd(new Date(Date.UTC(2027, 1, 19, 12)));
    const soll = richtungZuWinkeln(positionAt('earth', bodyIndex, jd));
    expect(geo.yaw).toBeCloseTo(soll.yaw, 12);
    expect(geo.pitch).toBeCloseTo(soll.pitch, 12);
  });

  it('lässt einen Blick aus p unberührt', () => {
    const p = encodePatch({ camera: { geo: { yaw: 2.6, pitch: 0.07, fovDeg: 24 } } });
    const e = fragmentAuswerten(`#view=geo&p=${p}`)!;
    expect((e.patch!.camera as Record<string, unknown>).geo).toEqual({ yaw: 2.6, pitch: 0.07, fovDeg: 24 });
  });

  it('verwirft andere Werte', () => {
    expect(fragmentAuswerten('#view=mond')!.patch).toBeNull();
  });

  it('tritt hinter scene zurück', () => {
    const e = fragmentAuswerten('#scene=mondfinsternis&view=geo')!;
    expect(e.szeneId).toBe('mondfinsternis');
    expect(e.patch?.camera).toBeUndefined();
  });

  it('setzt bei body=earth nur das Ziel', () => {
    const e = fragmentAuswerten('#view=geo&body=earth')!;
    const kamera = e.patch!.camera as Record<string, unknown>;
    expect(kamera.targetId).toBe('earth');
    expect(kamera.geo).toBeUndefined();
  });

  it('schreibt view=geo und body und liest den eigenen Link verlustfrei zurück', () => {
    const state = structuredClone(DEFAULT_STATE);
    state.time.jd = 2461456.25;
    state.camera = { ...state.camera, mode: 'geozentrisch', targetId: 'mars', geo: { yaw: 2.6, pitch: 0.07, fovDeg: 24, lupe: 1 } };
    const link = lesbarerLink(state, ort);
    expect(link).toContain('view=geo&body=mars&p=');
    const e = fragmentAuswerten(link.slice(link.indexOf('#')))!;
    expect(fromShareable(e.patch!).camera).toEqual(state.camera);
  });

  it('trägt die Lupe über den Knopf-Link hin und zurück', () => {
    const s = structuredClone(DEFAULT_STATE);
    s.camera.mode = 'geozentrisch';
    s.camera.targetId = 'jupiter';
    s.camera.geo = { yaw: 1.2, pitch: 0.05, fovDeg: 5, lupe: 25 };
    const link = lesbarerLink(s, { origin: 'https://orrery3d.de', pathname: '/' });
    const e = fragmentAuswerten(link.slice(link.indexOf('#')))!;
    const kamera = (e.patch as { camera: { geo: { lupe: number } } }).camera;
    expect(kamera.geo.lupe).toBe(25);
  });
});

describe('fragmentAuswerten: event', () => {
  const kennung = 'sofi-2027-08-02';

  it('gültige Kennung liefert die Ereignis-Kennung ohne Szene', () => {
    const e = fragmentAuswerten(`#event=${kennung}`);
    expect(e?.ereignisId).toBe(kennung);
    expect(e?.szeneId).toBeNull();
  });

  it('lang gilt neben dem Ereignis', () => {
    const e = fragmentAuswerten(`#event=${kennung}&lang=en`);
    expect(e?.ereignisId).toBe(kennung);
    expect((e?.patch?.ui as { language?: string }).language).toBe('en');
  });

  it('date und body bleiben ohne Wirkung', () => {
    const e = fragmentAuswerten(`#event=${kennung}&date=2024-03-01&body=mars`);
    expect(e?.ereignisId).toBe(kennung);
    expect(e?.patch?.time).toBeUndefined();
    expect(e?.patch?.camera).toBeUndefined();
  });

  it('gültige Szene geht vor dem Ereignis', () => {
    const e = fragmentAuswerten(`#scene=systemblick&event=${kennung}`);
    expect(e?.szeneId).toBe('systemblick');
    expect(e?.ereignisId).toBeNull();
  });

  it('unbekannte Kennung wird ignoriert, body gilt normal', () => {
    const e = fragmentAuswerten('#event=gibtsnicht&body=mars');
    expect(e?.ereignisId).toBeNull();
    expect((e?.patch?.camera as { targetId?: string }).targetId).toBe('mars');
  });

  it('nur eine unbekannte Kennung ergibt kein Fragment', () => {
    expect(fragmentAuswerten('#event=gibtsnicht')).toEqual({ patch: null, szeneId: null, ereignisId: null });
  });

  it('leere Kennung ergibt kein Ereignis und kein Fragment', () => {
    expect(fragmentAuswerten('#event=')).toEqual({ patch: null, szeneId: null, ereignisId: null });
  });

  it('Großschreibung der Kennung wird ignoriert', () => {
    expect(fragmentAuswerten('#event=SOFI-2027-08-02')).toEqual({ patch: null, szeneId: null, ereignisId: null });
  });

  it('view=geo bleibt neben einem Ereignis ohne Wirkung', () => {
    const e = fragmentAuswerten(`#event=${kennung}&view=geo`);
    expect(e?.ereignisId).toBe(kennung);
    expect(e?.patch?.camera).toBeUndefined();
  });

  it('ui=off wirkt neben dem Ereignis', () => {
    const e = fragmentAuswerten(`#event=${kennung}&ui=off`);
    expect(e?.ereignisId).toBe(kennung);
    expect(e?.patch).toEqual({ ui: { hidden: true } });
  });

  it('Rundlauf: ereignisFragment wird für jedes Ereignis gelesen', () => {
    for (const ereignis of EREIGNISSE) {
      const e = fragmentAuswerten(ereignisFragment(ereignis.kennung, 'de'));
      expect(e?.ereignisId).toBe(ereignis.kennung);
    }
  });
});

describe('fragmentAuswerten: Start mit der übergebenen Zeit', () => {
  const HEUTE = 2461396.5;
  const lesen = (hash: string) => fragmentAuswerten(hash, HEUTE)!;
  const zustand = (hash: string) => fromShareable(lesen(hash).patch ?? {});

  it.each(['#body=saturn', '#lang=en', '#ui=off', '#scene=systemblick', '#p=!!!nicht-base64!!!&lang=en'])(
    '%s beginnt heute mit laufender Uhr', (hash) => {
      expect(zustand(hash).time.jd).toBe(HEUTE);
      expect(zustand(hash).time.paused).toBe(false);
    },
  );

  it('date geht der übergebenen Zeit vor und hält an', () => {
    const z = zustand('#date=2024-03-01');
    expect(z.time.jd).toBe(Date.UTC(2024, 2, 1, 12) / 86_400_000 + 2440587.5);
    expect(z.time.paused).toBe(true);
  });

  it('p ohne time.jd bleibt bei J2000, auch zusammen mit body', () => {
    const p = encodePatch({ scale: { sizeScale: 3 } });
    expect(zustand(`#p=${p}`).time.jd).toBe(J2000);
    expect(zustand(`#p=${p}&body=mars`).time.jd).toBe(J2000);
    expect(zustand('#p=').time.jd).toBe(J2000);
  });

  it('view=geo mit body richtet den Blick auf den Körper zur übergebenen Zeit', () => {
    const z = zustand('#view=geo&body=mars');
    expect(z.time.jd).toBe(HEUTE);
    expect(z.camera.geo).toMatchObject(richtungZuWinkeln(geozentrischeRichtung('mars', bodyIndex, HEUTE)));
  });

  it('view=geo ohne body blickt zur Gegensonne der übergebenen Zeit', () => {
    const z = zustand('#view=geo');
    expect(z.camera.geo).toMatchObject(richtungZuWinkeln(positionAt('earth', bodyIndex, HEUTE)));
  });

  it('die Zeit allein macht kein Fragment gültig', () => {
    expect(lesen('#xyz=1').patch).toBeNull();
    expect(lesen('#p=!!!nicht-base64!!!').patch).toBeNull();
    expect(lesen('#').patch).toBeNull();
  });

  it('außerhalb des Zeitbereichs gilt J2000', () => {
    const z = fromShareable(fragmentAuswerten('#body=mars', JD_MAX + 1)!.patch ?? {});
    expect(z.time.jd).toBe(J2000);
  });
});

describe('fragmentAuswerten: Grenzfälle von Werten und Datum', () => {
  const UNGUELTIG = { patch: null, szeneId: null, ereignisId: null };

  it('ein sehr langer Wert aus Satzzeichen kostet keine Wartezeit', () => {
    expect(fragmentAuswerten('#body=' + '!'.repeat(200_000) + 'a')).toEqual(UNGUELTIG);
  }, 2000);

  it.each(['saturn).', 'saturn“', 'saturn%20'])('body=%s ergibt Saturn', (wert) => {
    const kamera = fragmentAuswerten(`#body=${wert}`)?.patch?.camera as { targetId: string };
    expect(kamera.targetId).toBe('saturn');
  });

  it.each(['2026-02-30', '2026-01-01T24:00Z', '0000-05-05'])('date=%s ist ungültig', (wert) => {
    expect(fragmentAuswerten(`#date=${wert}`)).toEqual(UNGUELTIG);
  });

  it('date=0050-06-15 liegt im Jahr 50, nicht 1950', () => {
    const zeit = fragmentAuswerten('#date=0050-06-15')?.patch?.time as { jd: number };
    expect(jdToDate(zeit.jd).getUTCFullYear()).toBe(50);
  });

  it('der Link auf 12:00:58,9 nennt T12:00Z', () => {
    const state = structuredClone(DEFAULT_STATE);
    state.time.jd = jdVon(2024, 2, 1, 12, 0, 58, 900);
    expect(fragmentTeil(lesbarerLink(state, ORT))).toContain('#date=2024-03-01T12:00Z&');
  });
});
