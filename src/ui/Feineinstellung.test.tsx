// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Feineinstellung } from './Feineinstellung';

describe('Feineinstellung', () => {
  it('ist ein zugeklapptes details mit „Feineinstellung“ als Vorgabe', () => {
    const { container } = render(<Feineinstellung><p>Inhalt</p></Feineinstellung>);
    expect(container.querySelector('details')?.open).toBe(false);
    expect(container.querySelector('summary')?.textContent).toBe('Feineinstellung');
    expect(screen.getByText('Inhalt')).toBeTruthy();
  });

  it('nimmt einen eigenen Titel', () => {
    const { container } = render(<Feineinstellung titel="Mehr">x</Feineinstellung>);
    expect(container.querySelector('summary')?.textContent).toBe('Mehr');
  });
});
