import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  FONT_SCALES,
  normalizeFontScale,
  getFontScale,
  setFontScale,
  isHighContrast,
  setHighContrast,
  toggleHighContrast,
  applyA11yPrefs,
} from '../src/services/a11yPrefs.js';

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    clear: () => store.clear(),
  };
}

describe('a11yPrefs GIGW 3.0 accessibility controls', () => {
  beforeEach(() => {
    globalThis.localStorage = createMemoryStorage();
  });

  it('normalizes and persists A- (90%), A (100%), A+ (115%) font scales', () => {
    expect(getFontScale()).toBe(100);
    expect(setFontScale('sm')).toBe(FONT_SCALES.sm);
    expect(getFontScale()).toBe(90);

    expect(setFontScale(115)).toBe(FONT_SCALES.lg);
    expect(getFontScale()).toBe(115);

    expect(setFontScale('unknown')).toBe(100);
    expect(normalizeFontScale('md')).toBe(100);
  });

  it('persists and toggles High Contrast mode cleanly', () => {
    expect(isHighContrast()).toBe(false);
    expect(toggleHighContrast()).toBe(true);
    expect(isHighContrast()).toBe(true);
    expect(setHighContrast(false)).toBe(false);
    expect(isHighContrast()).toBe(false);
  });

  it('applies fontSize, kk-hc class, and document lang attribute to the DOM root', () => {
    const classes = new Set();
    const mockRoot = {
      lang: 'en',
      style: { fontSize: '' },
      classList: {
        toggle: vi.fn((cls, force) => {
          if (force) classes.add(cls);
          else classes.delete(cls);
        }),
      },
    };

    applyA11yPrefs({ fontScale: 115, highContrast: true, lang: 'hi-IN' }, mockRoot);
    expect(mockRoot.style.fontSize).toBe('115%');
    expect(classes.has('kk-hc')).toBe(true);
    expect(mockRoot.lang).toBe('hi');

    applyA11yPrefs({ fontScale: 90, highContrast: false, lang: 'en-IN' }, mockRoot);
    expect(mockRoot.style.fontSize).toBe('90%');
    expect(classes.has('kk-hc')).toBe(false);
    expect(mockRoot.lang).toBe('en');
  });
});
