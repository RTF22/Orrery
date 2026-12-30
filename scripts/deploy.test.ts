import { describe, expect, it, vi } from 'vitest';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  MARKE,
  dateienUnter,
  einstiegUmbenennen,
  entfernenFallsDa,
  groesse,
  hochladeFolge,
  istNetzfehler,
  konfigLesen,
  markeLesen,
  markeText,
  mitWiederholung,
  ordnerFuer,
  schalterLesen,
  uebersichtZeilen,
  veralteteNamen,
  verschluesselungPruefen,
  zielAuflisten,
  zielStand,
  zuLoeschendeAssets,
} from './deploy.ts';

const voll = {
  DEPLOY_HOST: 'ftp.example.org',
  DEPLOY_USER: 'w0123456',
  DEPLOY_PASSWORD: 'geheim',
  DEPLOY_DIR: '/example.org/Orrery',
};

const ftpFehler = (code: number): Error => Object.assign(new Error(`${code} nicht da`), { code });

describe('konfigLesen', () => {
  it('liest alle vier Pflichtfelder', () => {
    expect(konfigLesen(voll)).toEqual({
      host: 'ftp.example.org',
      port: 21,
      user: 'w0123456',
      password: 'geheim',
      dir: '/example.org/Orrery',
      secure: true,
    });
  });

  it('nennt jedes fehlende Feld beim Namen', () => {
    expect(() => konfigLesen({ DEPLOY_HOST: 'h' })).toThrow(
      /DEPLOY_USER, DEPLOY_PASSWORD, DEPLOY_DIR/,
    );
  });

  it('behandelt leere Werte wie fehlende', () => {
    expect(() => konfigLesen({ ...voll, DEPLOY_PASSWORD: '  ' })).toThrow(/DEPLOY_PASSWORD/);
  });

  it('verlangt ein absolutes Zielverzeichnis', () => {
    expect(() => konfigLesen({ ...voll, DEPLOY_DIR: 'Orrery' })).toThrow(/DEPLOY_DIR/);
  });

  it('lehnt die Wurzel als Ziel ab', () => {
    expect(() => konfigLesen({ ...voll, DEPLOY_DIR: '/' })).toThrow(/DEPLOY_DIR/);
  });

  it('nimmt einen abweichenden Port an und lehnt Unsinn ab', () => {
    expect(konfigLesen({ ...voll, DEPLOY_PORT: '2121' }).port).toBe(2121);
    expect(() => konfigLesen({ ...voll, DEPLOY_PORT: 'einundzwanzig' })).toThrow(/DEPLOY_PORT/);
    expect(() => konfigLesen({ ...voll, DEPLOY_PORT: '0' })).toThrow(/DEPLOY_PORT/);
  });

  it('schaltet TLS nur mit DEPLOY_SECURE=false ab', () => {
    expect(konfigLesen({ ...voll, DEPLOY_SECURE: 'false' }).secure).toBe(false);
    expect(konfigLesen({ ...voll, DEPLOY_SECURE: 'nein' }).secure).toBe(true);
  });
});

describe('veralteteNamen', () => {
  it('liefert die entfernten Namen, die lokal fehlen', () => {
    expect(
      veralteteNamen(['index-alt.js', 'index-neu.js', 'index-alt.css'], ['index-neu.js']),
    ).toEqual(['index-alt.js', 'index-alt.css']);
  });

  it('ist leer, wenn alles übereinstimmt', () => {
    expect(veralteteNamen(['a.js'], ['a.js'])).toEqual([]);
  });
});

describe('dateienUnter', () => {
  it('liefert alle Dateien rekursiv, mit Schrägstrich-Pfaden und Größen, alphabetisch', () => {
    const wurzel = mkdtempSync(join(tmpdir(), 'orrery-dist-'));
    try {
      mkdirSync(join(wurzel, 'textures', 'earth'), { recursive: true });
      writeFileSync(join(wurzel, 'index.html'), 'x'.repeat(10));
      writeFileSync(join(wurzel, 'textures', 'earth', 'albedo-1024.ktx2'), 'y'.repeat(2500));
      writeFileSync(join(wurzel, '.htaccess'), 'z');
      expect(dateienUnter(wurzel)).toEqual([
        { pfad: '.htaccess', bytes: 1 },
        { pfad: 'index.html', bytes: 10 },
        { pfad: 'textures/earth/albedo-1024.ktx2', bytes: 2500 },
      ]);
    } finally {
      rmSync(wurzel, { recursive: true, force: true });
    }
  });

  it('liefert für einen leeren Ordner eine leere Liste', () => {
    const wurzel = mkdtempSync(join(tmpdir(), 'orrery-dist-'));
    try {
      expect(dateienUnter(wurzel)).toEqual([]);
    } finally {
      rmSync(wurzel, { recursive: true, force: true });
    }
  });
});

describe('istNetzfehler', () => {
  it('erkennt bekannte Netzwerk-Fehlercodes', () => {
    expect(istNetzfehler(Object.assign(new Error('x'), { code: 'ECONNRESET' }))).toBe(true);
  });

  it('erkennt FTP-Antwortcodes 421 und 425/426', () => {
    expect(istNetzfehler(Object.assign(new Error('x'), { code: 425 }))).toBe(true);
    expect(istNetzfehler(Object.assign(new Error('x'), { code: 426 }))).toBe(true);
    expect(istNetzfehler(Object.assign(new Error('x'), { code: 421 }))).toBe(true);
  });

  it('erkennt eine geschlossene Verbindung an der Meldung', () => {
    expect(istNetzfehler(new Error('Client is closed'))).toBe(true);
  });

  it('erkennt eine Zeitüberschreitung an der Meldung', () => {
    expect(istNetzfehler(new Error('Timeout (control socket)'))).toBe(true);
  });

  it('lehnt FTP-Fehler ohne Netz-Code ab', () => {
    expect(istNetzfehler(new Error('550 No such file'))).toBe(false);
  });

  it('lehnt Nicht-Fehler-Werte ab', () => {
    expect(istNetzfehler('text')).toBe(false);
  });
});

describe('mitWiederholung', () => {
  it('gibt bei Erfolg im ersten Versuch das Ergebnis zurück, ohne neu zu verbinden', async () => {
    const neuVerbinden = vi.fn(async () => {});
    const ergebnis = await mitWiederholung(async () => 'ok', neuVerbinden);
    expect(ergebnis).toBe('ok');
    expect(neuVerbinden).not.toHaveBeenCalled();
  });

  it('versucht nach zwei Netzfehlern ein drittes Mal erfolgreich', async () => {
    const neuVerbinden = vi.fn(async () => {});
    let versuch = 0;
    const aktion = vi.fn(async () => {
      versuch += 1;
      if (versuch <= 2) throw Object.assign(new Error('x'), { code: 'ECONNRESET' });
      return 'ok';
    });
    const ergebnis = await mitWiederholung(aktion, neuVerbinden);
    expect(ergebnis).toBe('ok');
    expect(neuVerbinden).toHaveBeenCalledTimes(2);
  });

  it('wirft nach drei Netzfehlern den letzten Fehler und verbindet nur zweimal neu', async () => {
    const neuVerbinden = vi.fn(async () => {});
    const fehler3 = Object.assign(new Error('dritter'), { code: 'ECONNRESET' });
    const aktion = vi
      .fn()
      .mockRejectedValueOnce(Object.assign(new Error('erster'), { code: 'ECONNRESET' }))
      .mockRejectedValueOnce(Object.assign(new Error('zweiter'), { code: 'ECONNRESET' }))
      .mockRejectedValueOnce(fehler3);
    await expect(mitWiederholung(aktion, neuVerbinden)).rejects.toBe(fehler3);
    expect(neuVerbinden).toHaveBeenCalledTimes(2);
  });

  it('wirft andere Fehler sofort weiter, ohne neu zu verbinden', async () => {
    const neuVerbinden = vi.fn(async () => {});
    const fehler = new Error('550 No such file');
    const aktion = vi.fn().mockRejectedValueOnce(fehler);
    await expect(mitWiederholung(aktion, neuVerbinden)).rejects.toBe(fehler);
    expect(neuVerbinden).not.toHaveBeenCalled();
  });
});

describe('ordnerFuer', () => {
  it('liefert die vorab anzulegenden Ordner, sortiert, ohne Wurzel', () => {
    const dateien = ['index.html', 'assets/a.js', 'textures/earth/x.ktx2', 'textures/sun/y.ktx2'].map(
      (pfad) => ({ pfad, bytes: 0 }),
    );
    expect(ordnerFuer(dateien)).toEqual(['assets', 'textures', 'textures/earth', 'textures/sun']);
  });

  it('liefert eine leere Liste ohne Unterordner', () => {
    expect(ordnerFuer([{ pfad: 'index.html', bytes: 0 }])).toEqual([]);
  });
});

describe('groesse', () => {
  it('schreibt Bytes, kB, MB und GB in Zehnerpotenzen mit Komma', () => {
    expect(groesse(999)).toBe('999 B');
    expect(groesse(1000)).toBe('1,00 kB');
    expect(groesse(1_529_670)).toBe('1,53 MB');
    expect(groesse(176_000_000)).toBe('176,00 MB');
    expect(groesse(2_500_000_000)).toBe('2,50 GB');
  });
});

describe('uebersichtZeilen', () => {
  const dateien = [
    { pfad: '.htaccess', bytes: 500 },
    { pfad: 'assets/index-abc.js', bytes: 1_529_670 },
    { pfad: 'textures/earth/albedo-1024.ktx2', bytes: 300_000 },
    { pfad: 'textures/sun/albedo-1024.ktx2', bytes: 200_000 },
  ];

  it('nennt jede Datei, Summen je Ordner und am Ende die Gesamtgröße', () => {
    const zeilen = uebersichtZeilen(dateien);
    expect(zeilen).toContain('  assets/index-abc.js  1,53 MB');
    expect(zeilen).toContain('  (Stamm)  1 Datei, 500 B');
    expect(zeilen).toContain('  textures/  2 Dateien, 500,00 kB');
    expect(zeilen.at(-1)).toBe('Gesamt: 4 Dateien, 2,03 MB');
  });

  it('weist auf Stücke aus public/musik/ hin, die mit hochgeladen würden', () => {
    const zeilen = uebersichtZeilen([...dateien, { pfad: 'musik/stuecke.json', bytes: 50 }]);
    expect(zeilen.some((zeile) => zeile.includes('public/musik/'))).toBe(true);
    expect(zeilen.at(-1)).toBe('Gesamt: 5 Dateien, 2,03 MB');
  });

  it('erwähnt ohne musik/ keine Musik', () => {
    expect(uebersichtZeilen(dateien).some((zeile) => zeile.includes('musik'))).toBe(false);
  });
});

describe('zielStand', () => {
  it('erkennt einen leeren Zielordner', () => {
    expect(zielStand([])).toBe('leer');
  });

  it('erkennt den eigenen, markierten Zielordner', () => {
    expect(zielStand(['index.html', 'assets', MARKE])).toBe('markiert');
  });

  it('hält einen belegten Ordner ohne Markierung für fremd (etwa DEPLOY_DIR eine Ebene zu hoch)', () => {
    expect(zielStand(['index.html', 'assets', 'Orrery'])).toBe('fremd');
    expect(zielStand(['bilder'])).toBe('fremd');
  });
});

describe('Markierungsdatei', () => {
  it('trägt die Assets des Deploys und liest sie wieder', () => {
    const text = markeText(['index-AAAAAAAA.js', 'index-BBBBBBBB.css']);
    expect(markeLesen(text)).toEqual(['index-AAAAAAAA.js', 'index-BBBBBBBB.css']);
  });

  it('liest eine leere oder fremde Markierung als „keine Assets“', () => {
    expect(markeLesen('')).toEqual([]);
    expect(markeLesen('kein JSON')).toEqual([]);
    expect(markeLesen('{"assets": "falsch"}')).toEqual([]);
  });
});

describe('zuLoeschendeAssets', () => {
  it('behält die Assets des vorigen Deploys eine Version lang', () => {
    const server = ['alt-1.js', 'vorig-1.js', 'neu-1.js'];
    expect(zuLoeschendeAssets(server, ['neu-1.js'], ['vorig-1.js'])).toEqual(['alt-1.js']);
  });

  it('löscht ohne bekannte Vorgänger wie bisher alles, was lokal fehlt', () => {
    expect(zuLoeschendeAssets(['a.js', 'b.js'], ['b.js'], [])).toEqual(['a.js']);
  });
});

describe('hochladeFolge', () => {
  const dateien = [
    { pfad: 'assets/index-AAAAAAAA.js', bytes: 10 },
    { pfad: 'index.html', bytes: 1 },
    { pfad: 'musik/stuecke.json', bytes: 2 },
    { pfad: 'robots.txt', bytes: 3 },
  ];

  it('stellt index.html ans Ende und lässt musik/ ohne Schalter aus', () => {
    const folge = hochladeFolge(dateien, false);
    expect(folge.vorher.map((d) => d.pfad)).toEqual(['assets/index-AAAAAAAA.js', 'robots.txt']);
    expect(folge.einstieg?.pfad).toBe('index.html');
    expect(folge.musikAusgelassen).toBe(1);
  });

  it('nimmt musik/ mit dem Schalter mit', () => {
    const folge = hochladeFolge(dateien, true);
    expect(folge.vorher.map((d) => d.pfad)).toContain('musik/stuecke.json');
    expect(folge.musikAusgelassen).toBe(0);
  });
});

describe('schalterLesen und verschluesselungPruefen', () => {
  it('liest die Schalter aus der Befehlszeile', () => {
    expect(schalterLesen(['node', 'deploy.ts'])).toEqual(
      { trocken: false, markieren: false, mitMusik: false, unsicher: false },
    );
    expect(schalterLesen(['node', 'deploy.ts', '--trocken', '--markieren', '--mit-musik', '--unsicher'])).toEqual(
      { trocken: true, markieren: true, mitMusik: true, unsicher: true },
    );
  });

  it('verlangt für unverschlüsseltes FTP zusätzlich --unsicher', () => {
    const offen = konfigLesen({ ...voll, DEPLOY_SECURE: 'false' });
    expect(() => verschluesselungPruefen(offen, false)).toThrow(/--unsicher/);
    expect(() => verschluesselungPruefen(offen, true)).not.toThrow();
    expect(() => verschluesselungPruefen(konfigLesen(voll), false)).not.toThrow();
  });
});

describe('entfernenFallsDa', () => {
  it('meldet true, wenn die Datei entfernt wurde', async () => {
    const remove = vi.fn(async () => undefined);
    await expect(entfernenFallsDa({ remove }, '/Orrery/assets/a.js')).resolves.toBe(true);
    expect(remove).toHaveBeenCalledWith('/Orrery/assets/a.js');
  });

  it('nimmt eine schon verschwundene Datei (550) hin, statt abzubrechen', async () => {
    const remove = vi.fn(async () => { throw ftpFehler(550); });
    await expect(entfernenFallsDa({ remove }, '/Orrery/assets/a.js')).resolves.toBe(false);
  });

  it('wirft andere Fehler weiter', async () => {
    const remove = vi.fn(async () => { throw ftpFehler(530); });
    await expect(entfernenFallsDa({ remove }, '/Orrery/assets/a.js')).rejects.toThrow('530');
  });
});

describe('zielAuflisten', () => {
  it('liefert null nur, wenn der Ordner fehlt (550)', async () => {
    await expect(zielAuflisten({ list: async () => { throw ftpFehler(550); } }, '/o')).resolves.toBeNull();
  });
  it.each([421, 450, 530])('wirft den Fehler %i weiter', async (code) => {
    await expect(zielAuflisten({ list: async () => { throw ftpFehler(code); } }, '/o')).rejects.toThrow(String(code));
  });
});

describe('einstiegUmbenennen', () => {
  const fake = (namen: string[], rename: () => Promise<void>) => ({
    rename: vi.fn(rename), remove: vi.fn(async () => undefined), list: vi.fn(async () => namen.map((name) => ({ name }))),
  });
  it('löscht nichts, wenn ein früherer Versuch schon umbenannt hat', async () => {
    const c = fake(['index.html', 'assets'], async () => { throw ftpFehler(550); });
    await einstiegUmbenennen(c, '/o');
    expect(c.remove).not.toHaveBeenCalled();
  });
  it('ersetzt die alte Datei, wenn der Server nicht darüber umbenennt', async () => {
    let versuch = 0;
    const c = fake(['index.html', 'index.html.neu'], async () => { versuch += 1; if (versuch === 1) throw ftpFehler(553); });
    await einstiegUmbenennen(c, '/o');
    expect(c.remove).toHaveBeenCalledWith('/o/index.html', true);
    expect(c.rename).toHaveBeenCalledTimes(2);
  });
  it('reicht einen Netzfehler weiter, ohne zu löschen', async () => {
    const c = fake(['index.html', 'index.html.neu'], async () => { throw ftpFehler(421); });
    await expect(einstiegUmbenennen(c, '/o')).rejects.toThrow('421');
    expect(c.remove).not.toHaveBeenCalled();
  });
  it('reicht einen Fehler ohne Code weiter, ohne nachzusehen oder zu löschen', async () => {
    const fehler = new Error('kein FTP-Fehler');
    const c = fake(['index.html', 'index.html.neu'], async () => { throw fehler; });
    await expect(einstiegUmbenennen(c, '/o')).rejects.toBe(fehler);
    expect(c.list).not.toHaveBeenCalled();
    expect(c.remove).not.toHaveBeenCalled();
  });
  it('wirft, wenn beide Dateien fehlen', async () => {
    const c = fake(['assets'], async () => { throw ftpFehler(550); });
    await expect(einstiegUmbenennen(c, '/o')).rejects.toThrow('550');
  });
});
