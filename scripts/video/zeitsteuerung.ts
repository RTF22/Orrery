/**
 * Virtuelle Uhr für die Bildaufnahme: Die Seite bekommt keine echten
 * Bildzeiten mehr, sondern rückt nur auf Befehl vor. Node-seitig
 * importiert, die Funktion selbst wird als Text in die Seite eingespritzt.
 */

export interface Aufnahmesteuerung { schritt(ms: number): number; jetzt(): number }

export interface ZeitFenster {
  requestAnimationFrame(cb: (t: number) => void): number;
  cancelAnimationFrame(h: number): void;
  performance: { now(): number };
  __aufnahme?: Aufnahmesteuerung;
}

/**
 * Ersetzt rAF, cAF und performance.now durch eine virtuelle Zeit ab 1000 ms.
 * Darf nichts außerhalb des eigenen Rumpfs verwenden: Sie wird per
 * `zeitsteuerungsSkript` als Text in die Seite gespritzt.
 */
export function installiereZeitsteuerung(win: ZeitFenster): void {
  let zeit = 1000;
  let nummer = 0;
  let warteschlange = new Map<number, (t: number) => void>();
  win.requestAnimationFrame = (cb) => {
    nummer += 1;
    warteschlange.set(nummer, cb);
    return nummer;
  };
  win.cancelAnimationFrame = (h) => { warteschlange.delete(h); };
  win.performance.now = () => zeit;
  win.__aufnahme = {
    schritt(ms) {
      zeit += ms;
      const aktuell = warteschlange;
      warteschlange = new Map();
      for (const cb of aktuell.values()) cb(zeit);
      return aktuell.size;
    },
    jetzt: () => zeit,
  };
}

export function zeitsteuerungsSkript(): string {
  return `(${installiereZeitsteuerung.toString()})(window)`;
}
