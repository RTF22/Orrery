// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { gemerkterLink, linkMerken, linkWechselAnhaengen, nenntLink } from './linkwechsel';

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
  ])('%s wirkt %d-mal', (hash, mal) => {
    const anwenden = vi.fn();
    loesen = linkWechselAnhaengen(window, JD, anwenden);
    wechsle(hash);
    expect(anwenden.mock.calls).toEqual(mal === 1 ? [[hash]] : []);
  });

  it('derselbe Link wirkt ein zweites Mal; gelöst wirkt keiner', () => {
    const anwenden = vi.fn();
    loesen = linkWechselAnhaengen(window, JD, anwenden);
    wechsle('#body=mars');
    wechsle('');
    wechsle('#body=mars');
    expect(anwenden).toHaveBeenCalledTimes(2);
    loesen();
    wechsle('#body=mars');
    expect(anwenden).toHaveBeenCalledTimes(2);
  });
});

describe('Link nach erneutem Laden', () => {
  it('bleibt im Verlaufseintrag, während die Adresse ihn verliert', () => {
    history.replaceState(null, '', '/Orrery/#event=sofi-2026-08-12');
    expect(gemerkterLink(history)).toBeNull();
    linkMerken(history, { hash: '#event=sofi-2026-08-12', vorstellung: true }, '/Orrery/');
    expect(location.hash).toBe('');
    expect(gemerkterLink(history)).toEqual({ hash: '#event=sofi-2026-08-12', vorstellung: true });
  });

  it.each([null, 'x', {}, { orreryLink: null }, { orreryLink: { hash: 3 } }])('fremder Verlaufszustand %j gilt nicht', (state) => {
    expect(gemerkterLink({ state })).toBeNull();
  });

  it.each([
    ['#event=vulcan', true], ['#lang=en&body=x', true], ['#abschnitt', false], ['#xbody=mars', false], ['', false],
  ])('%s nennt einen Link: %s', (hash, soll) => { expect(nenntLink(hash)).toBe(soll); });
});
