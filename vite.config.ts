import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import type { Plugin } from 'vite';
import paket from './package.json';

/**
 * Ergänzt in der Vorschau den Schrägstrich bei den statischen Seiten (`/wissen` → `/wissen/`), wie
 * es Apache auf dem Webspace tut. Ohne ihn lieferte Vite dort die Anwendung statt der Sprachwahl.
 */
const ordnerMitSchraegstrich: Plugin = {
  name: 'ordner-mit-schraegstrich',
  configurePreviewServer(server) {
    server.middlewares.use((req, res, next) => {
      const [pfad = '', ...frage] = (req.originalUrl ?? '').split('?');
      if (!/^\/Orrery\/(wissen|ereignisse|doku)(\/[\w-]+)*$/.test(pfad)) return next();
      res.writeHead(302, { Location: [`${pfad}/`, ...frage].join('?') });
      res.end();
    });
  },
};

export default defineConfig(({ command }) => ({
  // Der Build nutzt relative Pfade: Dieselben Dateien laufen unter
  // www.jensfricke.com/Orrery/ und in der Wurzel von orrery3d.de. Der
  // Entwicklungsserver bleibt unter /Orrery/ (Sichtprüfungen verweisen darauf).
  base: command === 'build' ? './' : '/Orrery/',
  // Versionsnummer für die Info-Karte (ui/infokarte/version.ts).
  define: { __ORRERY_VERSION__: JSON.stringify(paket.version) },
  plugins: [react(), tailwindcss(), ordnerMitSchraegstrich],
  server: {
    watch: {
      ignored: [
        // scripts/doku-bauen.test.ts legt hier kurz Seiten an; sonst lüde der Server jede offene
        // und auch die nächste geöffnete Anwendung neu.
        '**/doku-rel-*/**',
        // Renderläufe (scripts/video) schreiben Tausende Bilder nach .video/; am
        // 23.10.2026 brach der Watcher dabei mit „UNKNOWN: scandir“ ab.
        '**/.video/**',
        // Werkzeuge und Quellen der Bauskripte, Zehntausende Dateien: Der Server antwortete nach
        // dem Start rund 30 s lang nur stockend (30.12.2026).
        '**/.cache/**',
      ],
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.ts'],
    // Räumt nach Komponententests den DOM auf; für die node-Tests folgenlos.
    setupFiles: ['src/test/setup.ts'],
    // Vitest ersetzt CSS-Importe sonst durch einen leeren Text (auch mit
    // ?raw): ui/info/konstanten.test.ts liest src/index.css als Zwillingsprüfung
    // der Medienabfragen und braucht dafür den echten Inhalt.
    css: { include: [/index\.css/] },
  },
}));
