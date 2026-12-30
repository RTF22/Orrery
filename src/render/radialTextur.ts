import * as THREE from 'three';

/**
 * Weiße Datentextur mit `n` Pixeln Kantenlänge und rundem Deckkraftprofil.
 * `alpha` liefert 0 … 1 zum Abstand `r` von der Mitte (1 am Rand). Datentextur
 * statt Canvas, damit die Schicht auch in node-Tests läuft.
 */
export function radialTextur(n: number, alpha: (r: number) => number): THREE.DataTexture {
  const daten = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const r = Math.hypot(x + 0.5 - n / 2, y + 0.5 - n / 2) / (n / 2);
      const i = (y * n + x) * 4;
      daten[i] = 255; daten[i + 1] = 255; daten[i + 2] = 255;
      daten[i + 3] = Math.round(255 * alpha(r));
    }
  }
  const textur = new THREE.DataTexture(daten, n, n);
  textur.magFilter = THREE.LinearFilter;
  textur.minFilter = THREE.LinearFilter;
  textur.needsUpdate = true;
  return textur;
}
