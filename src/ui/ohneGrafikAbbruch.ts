import { blendeSofort } from './blende';
import { cinemaAktiv, stopCinema } from './cinemaControl';
import { demoOhneBild } from './demo/ablauf';
import { beendeEreignis } from './ereignisse/ablauf';
import { useGrafik } from './ohneGrafik';

/**
 * Ohne WebGL beendet sich alles, was auf Bilder wartet oder die Oberfläche
 * ausblendet: Blende, Demo samt Vorhang, Kino und Ereignisansicht.
 */
export function ohneGrafikAbfangen(): void {
  useGrafik.setState({ fehlt: true });
  blendeSofort();
  demoOhneBild();
  if (cinemaAktiv()) stopCinema();
  beendeEreignis();
}
