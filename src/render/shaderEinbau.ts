/**
 * Setzt `glsl` in eine neue Zeile nach dem ersten `#include <baustein>`; fehlt
 * der Baustein, bleibt der Text gleich. Die Ersatzfunktion setzt wörtlich ein:
 * In einer Ersatz-Zeichenkette deutete `replace` Folgen wie `$&` oder `$$`.
 */
export function nachInclude(quelle: string, baustein: string, glsl: string): string {
  const include = `#include <${baustein}>`;
  return quelle.replace(include, () => `${include}\n${glsl}`);
}
