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

describe('argsVerbinden', () => {
  const clips = [
    { datei: 'a.mp4', dauer: 4, uebergang: 'schnitt' as const },
    { datei: 'b.mp4', dauer: 4, uebergang: 'blende' as const },
  ];
  it('nutzt xfade für Blenden', () => {
    const a = argsVerbinden({ clips, aus: 'x.mp4' }).join(' ');
    expect(a).toContain('xfade=transition=fade:duration=1:offset=3');
    expect(a).not.toContain('ass=');
  });
  it('hängt die Untertitel an', () => {
    expect(argsVerbinden({ clips, ass: 'untertitel-de.ass', aus: 'x.mp4' }).join(' ')).toContain('ass=untertitel-de.ass');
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
