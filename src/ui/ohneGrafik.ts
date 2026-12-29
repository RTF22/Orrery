import { create } from 'zustand';

/**
 * Zeichnet der Browser keine 3D-Grafik (kein WebGL, etwa auch bei Suchmaschinen)?
 * Dann gibt es weder Szene noch Bildschleife; gesetzt wird das einmal beim Start
 * (ohneGrafikAbbruch.ts). Ohne weitere Importe, damit Blende und Demo fragen können.
 */
export const useGrafik = create<{ fehlt: boolean }>(() => ({ fehlt: false }));
