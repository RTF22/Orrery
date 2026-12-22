// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { linkWechselAnhaengen } from './linkwechsel';

const JD = 2461397;
let loesen: () => void = () => undefined;
afterEach(() => { loesen(); history.replaceState(null, '', location.pathname); });

const wechsle = (hash: string): void => {
  history.replaceState(null, '', `${location.pathname}${hash}`);
  window.dispatchEvent(new Event('hashchange'));
};

describe('Link in einem offenen Tab', () => {
  it.each([
    ['#event=sofi-2026-08-12', 1], ['#date=2026-08-12&body=mars', 1], ['#view=geo', 1], ['#lang=en', 1],
    ['#event=vulcan', 0], ['#abschnitt', 0], ['', 0],
  ])('%s lädt %d-mal neu', (hash, mal) => {
    const neuLaden = vi.fn();
    loesen = linkWechselAnhaengen(window, JD, neuLaden);
    wechsle(hash);
    expect(neuLaden).toHaveBeenCalledTimes(mal);
  });

  it('derselbe Link wirkt ein zweites Mal; gelöst wirkt keiner', () => {
    const neuLaden = vi.fn();
    loesen = linkWechselAnhaengen(window, JD, neuLaden);
    wechsle('#body=mars');
    wechsle('');
    wechsle('#body=mars');
    expect(neuLaden).toHaveBeenCalledTimes(2);
    loesen();
    wechsle('#body=mars');
    expect(neuLaden).toHaveBeenCalledTimes(2);
  });
});
