// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MusikSteuerung } from './MusikSteuerung';
import { useStore, DEFAULT_STATE } from '../../store';
import { useMusikStand } from '../musikStand';
import { istAbspielbar, klangAblegen, klangEntfernen } from '../klangAblage';

vi.mock('../klangAblage', () => ({
  klaengeLesen: vi.fn(() => Promise.resolve([])),
  istAbspielbar: vi.fn((d: File) => Promise.resolve(!d.name.endsWith('.txt'))),
  klangAblegen: vi.fn((d: File) => Promise.resolve({ id: 7, name: d.name, blob: d })),
  klangEntfernen: vi.fn(() => Promise.resolve()),
}));

beforeEach(() => {
  useStore.getState().replaceAll(structuredClone(DEFAULT_STATE));
  useMusikStand.setState({ bereit: false, verfuegbar: false, gesperrt: false, aktuell: null, eigene: [] });
});

describe('MusikSteuerung', () => {
  it('zeigt ohne verfügbare Musik nichts', () => {
    const { container } = render(<MusikSteuerung />);
    expect(container.innerHTML).toBe('');
  });

  it('schaltet den Modus um und markiert den gewählten', () => {
    useMusikStand.setState({ verfuegbar: true });
    render(<MusikSteuerung />);
    expect(screen.getByRole('button', { name: 'Immer' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Nur Kino' }));
    expect(useStore.getState().ton.modus).toBe('kino');
    expect(screen.getByRole('button', { name: 'Nur Kino' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Aus' }));
    expect(useStore.getState().ton.modus).toBe('aus');
  });

  it('stellt Lautstärke und Stummschaltung ein', () => {
    useMusikStand.setState({ verfuegbar: true });
    render(<MusikSteuerung />);
    fireEvent.change(screen.getByLabelText('Lautstärke'), { target: { value: '0.25' } });
    expect(useStore.getState().ton.lautstaerke).toBe(0.25);
    fireEvent.click(screen.getByRole('switch', { name: 'Stumm (M)' }));
    expect(useStore.getState().ton.stumm).toBe(true);
  });

  it('nennt das laufende Stück mit Titel und Urheber, verlinkt, wenn ein Link da ist', () => {
    useMusikStand.setState({
      verfuegbar: true,
      aktuell: { datei: 'a.mp3', titel: 'Morgen', urheber: 'Jemand', link: 'https://example.org/a' },
    });
    render(<MusikSteuerung />);
    const verweis = screen.getByRole('link', { name: /Morgen — Jemand/ });
    expect(verweis.getAttribute('href')).toBe('https://example.org/a');
    expect(verweis.getAttribute('target')).toBe('_blank');
    expect(verweis.getAttribute('rel')).toContain('noopener');
  });

  it('nennt ohne Titel den Dateinamen und ohne Link keinen Verweis', () => {
    useMusikStand.setState({ verfuegbar: true, aktuell: { datei: 'abend.mp3' } });
    render(<MusikSteuerung />);
    expect(screen.getByText(/abend\.mp3/)).toBeTruthy();
    expect(screen.queryByRole('link')).toBeNull();
  });
});

describe('Eigene Klänge', () => {
  const waehle = async (...namen: string[]): Promise<void> => {
    const files = namen.map((n) => new File(['x'], n, { type: 'audio/mpeg' }));
    await act(async () => {
      fireEvent.change(screen.getByTestId('klangwahl'), { target: { files } });
      await new Promise((r) => { setTimeout(r, 0); });
    });
  };

  it('lassen sich auch ohne Musik des Betreibers hinzufügen; Regler gibt es dann noch nicht', () => {
    useMusikStand.setState({ bereit: true });
    render(<MusikSteuerung />);
    expect(screen.getByRole('button', { name: 'Dateien hinzufügen …' })).toBeTruthy();
    expect(screen.queryByLabelText('Lautstärke')).toBeNull();
    expect(screen.queryByRole('switch', { name: 'Nur eigene Klänge spielen' })).toBeNull();
  });

  it('nimmt abspielbare Dateien auf, nennt die anderen und entfernt wieder', async () => {
    useMusikStand.setState({ bereit: true, verfuegbar: true });
    render(<MusikSteuerung />);
    await waehle('regen.mp3', 'notiz.txt');
    expect(screen.getByText('regen.mp3')).toBeTruthy();
    expect(screen.getByRole('status').textContent).toBe('Dieser Browser kann das nicht abspielen: notiz.txt');
    expect(klangAblegen).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('switch', { name: 'Nur eigene Klänge spielen' }));
    expect(useStore.getState().ton.nurEigene).toBe(true);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Entfernen: regen.mp3' })); await Promise.resolve(); });
    expect(klangEntfernen).toHaveBeenCalledWith(7);
    expect(screen.queryByText('regen.mp3')).toBeNull();
  });

  it('meldet, wenn der Browser nicht speichern lässt', async () => {
    vi.mocked(klangAblegen).mockRejectedValueOnce(new Error('voll'));
    useMusikStand.setState({ bereit: true, verfuegbar: true });
    render(<MusikSteuerung />);
    await waehle('gross.mp3');
    expect(istAbspielbar).toHaveBeenCalled();
    expect(screen.getByRole('status').textContent).toBe('Konnte nicht gespeichert werden: gross.mp3');
    expect(useMusikStand.getState().eigene).toEqual([]);
  });
});
