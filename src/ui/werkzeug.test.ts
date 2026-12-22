import { describe, it, expect, beforeEach } from 'vitest';
import { useWerkzeug } from './werkzeug';

const z = () => useWerkzeug.getState();
beforeEach(() => { z().schliessen(); });

describe('useWerkzeug', () => {
  it('beginnt ohne Werkzeug und ohne Infobogen', () => {
    expect(z().offen).toBeNull();
    expect(z().infoBogen).toBe(false);
  });

  it('kippen öffnet, ein zweites Mal schließt, ein anderes Werkzeug ersetzt', () => {
    z().kippen('kino');
    expect(z().offen).toBe('kino');
    z().kippen('kamera');
    expect(z().offen).toBe('kamera');
    z().kippen('kamera');
    expect(z().offen).toBeNull();
  });

  it('Werkzeug und Infobogen schließen einander aus', () => {
    z().oeffnen('koerper');
    z().kippenInfo();
    expect(z()).toMatchObject({ offen: null, infoBogen: true });
    z().kippen('teilen');
    expect(z()).toMatchObject({ offen: 'teilen', infoBogen: false });
    z().kippenInfo();
    z().oeffnen('darstellung');
    expect(z()).toMatchObject({ offen: 'darstellung', infoBogen: false });
  });

  it('kippenInfo schließt den Infobogen wieder, schliessen räumt beides ab', () => {
    z().kippenInfo();
    z().kippenInfo();
    expect(z().infoBogen).toBe(false);
    z().kippenInfo();
    z().schliessen();
    expect(z()).toMatchObject({ offen: null, infoBogen: false });
  });
});
