import { describe, expect, it } from 'vitest';
import { argsClip, argsSchluss, argsStapeln, argsVerbinden } from './schnitt.ts';

describe('argsStapeln', () => {
  it('stapelt zwei Videos mit vstack', () => {
    const a = argsStapeln('o.mp4', 'u.mp4', 's.mp4');
    expect(a.join(' ')).toContain('vstack=inputs=2');
    expect(a.slice(0, 5)).toEqual(['-y', '-i', 'o.mp4', '-i', 'u.mp4']);
    expect(a[a.length - 1]).toBe('s.mp4');
  });
});

describe('argsClip', () => {
  it('baut den Clip-Aufruf', () => {
    expect(argsClip({ bilder: 'a/%05d.png', fps: 30, aus: 'a.mp4' })).toEqual([
      '-y', '-framerate', '30', '-i', 'a/%05d.png', '-c:v', 'libx264', '-preset', 'fast', '-crf', '23',
      '-pix_fmt', 'yuv420p', 'a.mp4',
    ]);
  });
});

describe('argsClip mit Ausgabegröße', () => {
  it('skaliert per area und schreibt fast verlustfrei', () => {
    const a = argsClip({ bilder: 'a/%05d.jpg', fps: 60, aus: 'a.mp4', ausgabe: { breite: 2560, hoehe: 1440 } });
    expect(a.join(' ')).toContain('-vf scale=2560:1440:flags=area');
    // Eine Seitenaufnahme kann eine Pixelzeile kürzer sein; ungleiche Pixelverhältnisse lassen sich nicht verbinden.
    expect(a.join(' ')).toContain('out_range=tv,setsar=1');
    expect(a.join(' ')).toContain('-crf 10');
    expect(a.join(' ')).not.toContain('-crf 23');
  });
});

describe('argsVerbinden', () => {
  it('Endfassung: crf 15, slow, High, BT.709, faststart', () => {
    const c = [{ datei: 'a.mp4', dauer: 4, uebergang: 'schnitt' as const }];
    const a = argsVerbinden({ clips: c, aus: 'x.mp4', fassung: 'ende', fps: 60 }).join(' ');
    expect(a).toContain('-crf 15');
    expect(a).toContain('-preset slow');
    expect(a).toContain('-profile:v high');
    expect(a).toContain('-colorspace bt709');
    expect(a).toContain('-color_primaries bt709');
    expect(a).toContain('-color_trc bt709');
    expect(a).toContain('+faststart');
  });
  it('ohne Fassung wie bisher', () => {
    const c = [{ datei: 'a.mp4', dauer: 4, uebergang: 'schnitt' as const }];
    const a = argsVerbinden({ clips: c, aus: 'x.mp4' }).join(' ');
    expect(a).toContain('-crf 20');
    expect(a).toContain('-preset fast');
    expect(a).not.toContain('faststart');
  });
  const clips = [
    { datei: 'a.mp4', dauer: 4, uebergang: 'schnitt' as const },
    { datei: 'b.mp4', dauer: 4, uebergang: 'blende' as const },
  ];
  it('nutzt xfade für Blenden', () => {
    const a = argsVerbinden({ clips, aus: 'x.mp4' }).join(' ');
    expect(a).toContain('xfade=transition=fade:duration=1:offset=3');
    expect(a).not.toContain('ass=');
  });
  it('brennt die Bildtexte ein', () => {
    expect(argsVerbinden({ clips, ass: 'bildtexte-de.ass', aus: 'x.mp4' }).join(' ')).toContain('ass=bildtexte-de.ass');
  });
  it('nutzt concat bei reinen Schnitten', () => {
    const a = argsVerbinden({ clips: [clips[0]!, { ...clips[1]!, uebergang: 'schnitt' }], aus: 'x.mp4' }).join(' ');
    expect(a).toContain('concat');
    expect(a).not.toContain('xfade');
  });
  it('rechnet den Versatz über mehrere Blenden fort', () => {
    const drei = [...clips, { datei: 'c.mp4', dauer: 4, uebergang: 'blende' as const }];
    expect(argsVerbinden({ clips: drei, aus: 'x.mp4' }).join(' ')).toContain('offset=6');
  });
});

describe('argsSchluss', () => {
  const a = argsSchluss({
    hintergrund: 'hg.png', desktop: 'd/%05d.png', handy: 'h/%05d.png',
    rechtecke: { monitor: { x: 60, y: 50, w: 518, h: 292 }, handy: { x: 710, y: 50, w: 136, h: 302 } },
    fps: 30, dauer: 10, aus: 's.mp4',
  });
  const filter = a[a.indexOf('-filter_complex') + 1]!;
  it('legt Monitor und Handy per overlay auf den Hintergrund', () => {
    expect(filter.match(/overlay=/g)).toHaveLength(2);
    expect(filter).toContain('overlay=60:50');
    expect(filter).toContain('overlay=710:50');
  });
  it('skaliert beide Bildfolgen auf ihr Rechteck', () => {
    expect(filter).toContain('[1:v]scale=518:292');
    expect(filter).toContain('[2:v]scale=136:302');
  });
  it('nimmt Hintergrund und beide Bildfolgen als Eingänge und kürzt auf die Dauer', () => {
    expect(a.filter((x) => x === '-i')).toHaveLength(3);
    expect(a[a.indexOf('-t') + 1]).toBe('10');
    expect(a[a.length - 1]).toBe('s.mp4');
  });
});
