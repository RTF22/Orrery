import { describe, expect, it } from 'vitest';
import { nachInclude } from './shaderEinbau';

describe('nachInclude', () => {
  it('setzt den Text in eine neue Zeile nach dem Baustein', () => {
    expect(nachInclude('a\n#include <common>\nb', 'common', 'x')).toBe('a\n#include <common>\nx\nb');
  });

  it('lässt den Text gleich, wenn der Baustein fehlt', () => {
    expect(nachInclude('a\nb', 'common', 'x')).toBe('a\nb');
  });

  it('setzt nur nach dem ersten Vorkommen ein', () => {
    expect(nachInclude('#include <common>\n#include <common>', 'common', 'x'))
      .toBe('#include <common>\nx\n#include <common>');
  });

  it('setzt den Text wörtlich ein, auch mit Dollarzeichen', () => {
    expect(nachInclude('#include <common>', 'common', '$& $1 $$')).toBe('#include <common>\n$& $1 $$');
  });
});
