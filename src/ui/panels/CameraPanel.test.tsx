// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { act, render, screen, fireEvent } from '@testing-library/react';
import { CameraPanel } from './CameraPanel';
import { useStore, DEFAULT_STATE } from '../../store';
import * as THREE from 'three';
import { createCameraController, letztePose } from '../../render/camera/controller';
import { laenge } from '../../render/camera/flug';
import { formatZahl } from '../format';
import { t } from '../i18n';
import { blendeSofort, useBlende } from '../blende';
import { starteEreignis } from '../ereignisse/ablauf';
import { fokusAbstand } from '../../sim/scale';
import { bodyIndex } from '../../data';
import { SCENES } from '../../data/scenes';

/** Ein gerechnetes Bild, damit letztePose() eine gezeigte Lage kennt. */
function einBild(): void {
  const c = createCameraController(new THREE.PerspectiveCamera(50, 1, 0.001, 1e12));
  const s = useStore.getState();
  c.update(s, s.time.jd, 1 / 60, s.scale);
}

beforeEach(() => { useStore.getState().replaceAll(structuredClone(DEFAULT_STATE)); });

describe('CameraPanel', () => {
  it('bietet die drei Modi an', () => {
    render(<CameraPanel />);
    for (const name of ['Frei', 'Geheftet', 'Verfolgung']) {
      expect(screen.getByRole('button', { name })).toBeTruthy();
    }
  });

  it('wechselt den Modus', () => {
    render(<CameraPanel />);
    fireEvent.click(screen.getByRole('button', { name: 'Verfolgung' }));
    expect(useStore.getState().camera.mode).toBe('follow');
  });

  it('Moduswechsel aus der Ereignisansicht setzt den Abstand des eigenen Maßstabs', () => {
    starteEreignis('sofi-2027-08-02');
    render(<CameraPanel />);
    fireEvent.click(screen.getByRole('button', { name: 'Geheftet' }));
    expect(useBlende.getState().phase).toBe('aus');
    fireEvent.click(screen.getByRole('button', { name: 'Verfolgung' }));
    expect(useStore.getState().ui.ereignis).not.toBeNull();
    act(() => { blendeSofort(); });
    const s = useStore.getState();
    expect(s.ui.ereignis).toBeNull();
    expect(s.camera.mode).toBe('follow');
    expect(s.camera.distance).toBe(fokusAbstand(bodyIndex['earth']!, s.scale));
  });

  it('setzt die Draufsicht auf die Ekliptik', () => {
    useStore.getState().setCamera({ elevation: 0 });
    render(<CameraPanel />);
    fireEvent.click(screen.getByRole('button', { name: /Draufsicht/ }));
    expect(useStore.getState().camera.elevation).toBeCloseTo(Math.PI / 2, 3);
  });

  it('bietet den Flug an und startet ihn an der gezeigten Lage', () => {
    einBild();
    render(<CameraPanel />);
    fireEvent.click(screen.getByRole('button', { name: 'Flug' }));
    const { camera } = useStore.getState();
    expect(camera.mode).toBe('fly');
    expect(camera.fly.refId).toBe('sun');
  });

  it('beendet den Flug über die Blickwinkel in Geheftet um das Ziel', () => {
    einBild();
    render(<CameraPanel />);
    fireEvent.click(screen.getByRole('button', { name: 'Flug' }));
    fireEvent.click(screen.getByRole('button', { name: /Draufsicht/ }));
    const { camera } = useStore.getState();
    expect(camera.mode).toBe('attached');
    expect(camera.targetId).toBe('sun');
    expect(camera.elevation).toBeCloseTo(Math.PI / 2, 3);
  });

  it('zeigt im Flug den Abstand der gezeigten Lage zum Ziel', () => {
    einBild();
    const pose = letztePose()!;
    useStore.getState().setCamera({ distance: 5e9 });
    render(<CameraPanel />);
    fireEvent.click(screen.getByRole('button', { name: 'Flug' }));
    // Ziel ist die Sonne im Ursprung.
    expect(screen.getByText(`${formatZahl(laenge(pose.positionKm) / 1e6)} ${t('unit.millionKm')}`)).toBeTruthy();
  });
});

describe('CameraPanel — Von der Erde', () => {
  it('schaltet in den Himmelsmodus und zeigt den Bildwinkel statt des Abstands', () => {
    render(<CameraPanel />);
    fireEvent.click(screen.getByRole('button', { name: 'Von der Erde' }));
    expect(useStore.getState().camera.mode).toBe('geozentrisch');
    expect(screen.getByLabelText(/Bildwinkel/)).toBeTruthy();
    expect(screen.queryByLabelText(/Abstand/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Draufsicht' })).toBeNull();
  });

  it('setzt mit dem Regler den Bildwinkel logarithmisch zwischen 1° und 90°', () => {
    useStore.getState().setCamera({ mode: 'geozentrisch' });
    render(<CameraPanel />);
    fireEvent.change(screen.getByLabelText(/Bildwinkel/), { target: { value: '0' } });
    expect(useStore.getState().camera.geo.fovDeg).toBeCloseTo(1, 9);
    fireEvent.change(screen.getByLabelText(/Bildwinkel/), { target: { value: '1' } });
    expect(useStore.getState().camera.geo.fovDeg).toBeCloseTo(90, 9);
  });

  it('verlässt den Himmelsmodus über einen anderen Modusknopf', () => {
    useStore.getState().setCamera({ mode: 'geozentrisch', targetId: 'earth' });
    render(<CameraPanel />);
    fireEvent.click(screen.getByRole('button', { name: 'Geheftet' }));
    expect(useStore.getState().camera.mode).toBe('attached');
  });

  it('zeigt im Himmelsmodus immer auch die Lupe und stellt sie bis 50', () => {
    useStore.getState().setCamera({ mode: 'geozentrisch' });
    render(<CameraPanel />);
    fireEvent.change(screen.getByLabelText('Scheiben vergrößern'), { target: { value: '1' } });
    expect(useStore.getState().camera.geo.lupe).toBeCloseTo(50, 6);
    expect(useStore.getState().scale).toEqual(DEFAULT_STATE.scale);
  });

  it('zeigt außerhalb des Himmelsmodus keine Lupe, auch nicht in einer Himmelsszene des Kinos', () => {
    const { unmount } = render(<CameraPanel />);
    expect(screen.queryByLabelText('Scheiben vergrößern')).toBeNull();
    unmount();
    useStore.getState().setCinema({ nummer: SCENES.findIndex((s) => s.path === 'himmel'), shuffle: false });
    useStore.getState().setCamera({ mode: 'cinema' });
    render(<CameraPanel />);
    expect(screen.queryByLabelText('Scheiben vergrößern')).toBeNull();
  });
});
