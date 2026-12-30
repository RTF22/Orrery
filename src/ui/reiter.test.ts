import { describe, expect, it } from 'vitest';
import { reiterZiel } from './reiter';

describe('reiterZiel', () => {
  const ids = ['a', 'b', 'c'];

  it('läuft mit den Pfeilen im Kreis', () => {
    expect(reiterZiel('ArrowRight', ids, 'c')).toBe('a');
    expect(reiterZiel('ArrowLeft', ids, 'a')).toBe('c');
  });

  it('springt mit Pos1 und Ende an die Enden', () => {
    expect(reiterZiel('Home', ids, 'b')).toBe('a');
    expect(reiterZiel('End', ids, 'a')).toBe('c');
  });

  it('wertet ↑ und ↓ nur bei senkrechter Leiste aus', () => {
    expect(reiterZiel('ArrowDown', ids, 'a')).toBeNull();
    expect(reiterZiel('ArrowDown', ids, 'a', true)).toBe('b');
    expect(reiterZiel('ArrowUp', ids, 'a', true)).toBe('c');
  });

  it('kennt andere Tasten nicht', () => {
    expect(reiterZiel('x', ids, 'a', true)).toBeNull();
  });
});
