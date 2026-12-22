import { describe, it, expect } from 'vitest';
import css from '../../index.css?raw';
import { RAND_PX } from '../fenster';
import { BOGEN_BREITE_ANTEIL, BOGEN_BREITE_REM, BOGEN_HOEHE_ANTEIL, LEISTENHOEHE_PX } from './spalte';
import { GROB_ABFRAGE, QUER_ABFRAGE, SCHMAL_ABFRAGE } from './konstanten';

describe('Medienabfragen und ihre Zwillinge in src/index.css', () => {
  it('Kompaktmodus: Breite unter 900 px oder Höhe unter 500 px', () => {
    expect(SCHMAL_ABFRAGE).toBe('(max-width: 899px), (max-height: 499px)');
    expect(css).toContain(`@media ${SCHMAL_ABFRAGE}`);
  });

  it('Querformat: jeder Teil des Kompaktmodus mit der Lage verbunden', () => {
    const teile = SCHMAL_ABFRAGE.split(', ').map((t) => `${QUER_ABFRAGE} and ${t}`);
    expect(css).toContain(`@media ${teile.join(', ')}`);
  });

  it('grober Zeiger', () => {
    expect(css).toContain(`@media ${GROB_ABFRAGE}`);
  });
});

describe('Maße und ihre Zwillinge in src/index.css', () => {
  /** Alle Regeln `.bogen { … }`: im Hochformat unten, im Querformat links. */
  const boegen = [...css.matchAll(/\.bogen(?:,[^{]*)? \{([^}]*)\}/g)].map((m) => m[1]!);

  it('Bogen unten: Höhe über der Werkzeugleiste', () => {
    expect(boegen.some((b) => b.includes(`height: ${Math.round(BOGEN_HOEHE_ANTEIL * 100)}vh`)
      && b.includes('bottom: var(--leistenhoehe)'))).toBe(true);
    expect(css).toContain(`--leistenhoehe: ${LEISTENHOEHE_PX}px`);
  });

  it('Bogen links: Breite', () => {
    expect(boegen.some((b) => b.includes(`width: min(${BOGEN_BREITE_REM}rem, ${Math.round(BOGEN_BREITE_ANTEIL * 100)}vw)`))).toBe(true);
  });

  it('Abstand der Fenster zum Rand', () => {
    expect(css).toContain(`--spacing-rand: ${RAND_PX}px`);
  });
});
