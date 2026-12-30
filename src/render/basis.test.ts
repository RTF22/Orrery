import { describe, expect, it } from 'vitest';

describe('Basis-Transcoder', () => {
  it('wird vom Webspace mit passenden Typen, Cache und Kompression ausgeliefert', async () => {
    // @ts-expect-error -- 'node:fs' hat ohne @types/node keine Typdeklaration (wie in src/data/index.test.ts).
    const { readFileSync } = await import('node:fs');
    const htaccess = readFileSync('public/.htaccess', 'utf8') as string;
    expect(htaccess).toContain('AddType image/ktx2 .ktx2');
    expect(htaccess).toContain('AddType application/wasm .wasm');
    expect(htaccess).toMatch(/FilesMatch "\\\.\(jpg\|jpeg\|png\|webp\|ktx2\|mp3\)\$"/);
    expect(htaccess).toMatch(/DEFLATE[^\n]*application\/wasm/);
  });
});
