import React from 'react';
import { describe, expect, it } from 'vitest';
import { getTextileMaterial } from './materials';
import { World } from './index';
import { normalizeChapter } from './types';

describe('World environment module', () => {
  it('normalizes chapter indices safely to 0..6', () => {
    expect(normalizeChapter(-5)).toBe(0);
    expect(normalizeChapter(0)).toBe(0);
    expect(normalizeChapter(3.9)).toBe(3);
    expect(normalizeChapter(6)).toBe(6);
    expect(normalizeChapter(42)).toBe(6);
    expect(normalizeChapter(Number.NaN)).toBe(0);
  });

  it('creates valid React elements for all 7 chapters across time values', () => {
    for (let chapter = 0; chapter <= 6; chapter++) {
      const el = World({ chapter, time: 1.5 + chapter * 0.35 }) as React.ReactElement<{ time: number }>;
      expect(React.isValidElement(el)).toBe(true);
      expect(el.props.time).toBeCloseTo(1.5 + chapter * 0.35);
    }
  });

  it('handles non-finite time safely and creates cached textile materials cleanly', () => {
    const el = World({ chapter: 0, time: Number.NaN }) as React.ReactElement<{ time: number }>;
    expect(el.props.time).toBe(0);

    const matA = getTextileMaterial('test:felt', { color: '#facc15', bump: 'felt' });
    const matB = getTextileMaterial('test:felt', { color: '#facc15', bump: 'felt' });
    expect(matA).toBe(matB);
  });
});
