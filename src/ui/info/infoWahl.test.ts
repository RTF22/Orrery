// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { infoOffenJetzt, infoOeffnen, infoSchliessen, infoUmschalten, useInfoWahl } from './infoWahl';
import { infoOffen, SCHMAL_ABFRAGE } from './konstanten';
import { verweisAusfuehren } from './verweisAusfuehren';
import { fahreZu, fahreZuSystem, fahrtAbbrechen } from '../kamerafahrt';
import { useWerkzeug } from '../werkzeug';
import { useStore, DEFAULT_STATE } from '../../store';

const panelInfo = () => useStore.getState().ui.panels.info;
const gewaehlt = () => useInfoWahl.getState().gewaehlt;

beforeEach(() => {
  useStore.getState().replaceAll(structuredClone(DEFAULT_STATE));
  useInfoWahl.setState({ gewaehlt: false, fokusWunsch: null });
});
afterEach(() => {
  fahrtAbbrechen();
  vi.unstubAllGlobals();
  useWerkzeug.getState().schliessen();
});

describe('infoOffen: ist der Infotext offen?', () => {
  it.each([
    // gespeichert, gewählt, Vorstellung → offen
    [undefined, false, false, false],
    [undefined, false, true, false],
    [undefined, true, false, true],
    [undefined, true, true, false],
    [true, false, false, true],
    [true, false, true, true],
    [true, true, false, true],
    [true, true, true, true],
    [false, false, false, false],
    [false, false, true, false],
    [false, true, false, false],
    [false, true, true, false],
  ])('gespeichert %s, gewählt %s, Vorstellung %s → %s', (gespeichert, wahl, vorstellung, offen) => {
    expect(infoOffen(gespeichert === undefined ? {} : { info: gespeichert }, wahl, vorstellung)).toBe(offen);
  });
});

describe('gewaehlt', () => {
  it('wird wahr durch die Fahrt zu einem Körper und falsch durch „Ganzes System“', () => {
    fahreZu('vulcan');
    expect(gewaehlt()).toBe(false);
    fahreZu('mars');
    expect([gewaehlt(), infoOffenJetzt()]).toEqual([true, true]);
    fahreZuSystem();
    expect([gewaehlt(), infoOffenJetzt()]).toEqual([false, false]);
  });

  it('wird wahr durch das Ausrichten in der Himmelsansicht und durch Verweise auf Objekt und Thema', () => {
    useStore.getState().setCamera({ mode: 'geozentrisch' });
    fahreZu('saturn');
    expect(gewaehlt()).toBe(true);
    for (const v of [{ art: 'objekt', kennung: 'mars' }, { art: 'thema', kennung: 'ringe' }] as const) {
      useInfoWahl.setState({ gewaehlt: false });
      verweisAusfuehren(v, { hebeHervor: () => {} });
      expect(gewaehlt()).toBe(true);
    }
  });

  it('öffnet weder im Kino, auch im angehaltenen, noch in der Ereignisansicht', () => {
    useInfoWahl.setState({ gewaehlt: true });
    useStore.getState().setCinema({ running: true });
    expect(infoOffenJetzt()).toBe(false);
    useStore.getState().setCinema({ running: false });
    expect(infoOffenJetzt()).toBe(true);
    useStore.getState().setCamera({ mode: 'cinema' });
    expect(infoOffenJetzt()).toBe(false);
    useStore.getState().setCamera({ mode: 'attached' });
    useStore.getState().setUi({ ereignis: { kennung: 'sofi-2027-08-02', stopJd: null, ansicht: 'all', blick: null, tempoDavor: 1 } });
    expect(infoOffenJetzt()).toBe(false);
    infoUmschalten();
    expect([infoOffenJetzt(), panelInfo()]).toEqual([true, true]);
  });
});

describe('Öffnen und Schließen von Hand', () => {
  it('Schließen gilt bis zum Öffnen, auch über weitere Fahrten', () => {
    fahreZu('mars');
    infoSchliessen();
    expect(panelInfo()).toBe(false);
    fahreZu('moon');
    expect(infoOffenJetzt()).toBe(false);
    infoOeffnen();
    expect([panelInfo(), infoOffenJetzt()]).toEqual([true, true]);
  });

  it('bei ausgeblendeter Oberfläche bleibt kein Fokuswunsch für später stehen', () => {
    useStore.getState().setUi({ hidden: true });
    infoUmschalten();
    expect(infoOffenJetzt()).toBe(true);
    expect(useInfoWahl.getState().fokusWunsch).toBeNull();
    useStore.getState().setUi({ hidden: false });
    infoSchliessen();
    infoOeffnen();
    expect(useInfoWahl.getState().fokusWunsch).toBe('text');
  });

  it('im Kompaktmodus kippt nur der Bogen; eine Fahrt öffnet ihn nicht', () => {
    vi.stubGlobal('matchMedia', (a: string) => ({ matches: a === SCHMAL_ABFRAGE }));
    fahreZu('mars');
    expect(infoOffenJetzt()).toBe(false);
    infoOeffnen();
    infoOeffnen();
    expect(useWerkzeug.getState().infoBogen).toBe(true);
    infoSchliessen();
    infoSchliessen();
    expect(useWerkzeug.getState().infoBogen).toBe(false);
    expect(panelInfo()).toBeUndefined();
  });
});
