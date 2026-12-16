const FONT_SCALE_KEY = 'kavachkosh.fontScale';
const HIGH_CONTRAST_KEY = 'kavachkosh.highContrast';

export const FONT_SCALES = {
  sm: 90,
  md: 100,
  lg: 115,
};

const VALID_SCALES = new Set([90, 100, 115]);

export function normalizeFontScale(value) {
  if (typeof value === 'string' && value in FONT_SCALES) {
    return FONT_SCALES[value];
  }
  const num = Number(value);
  if (VALID_SCALES.has(num)) return num;
  return FONT_SCALES.md;
}

function readStorage(key) {
  try {
    return globalThis.localStorage?.getItem?.(key) ?? null;
  } catch {
    return null;
  }
}

function writeStorage(key, value) {
  try {
    globalThis.localStorage?.setItem?.(key, String(value));
  } catch {
    /* ignore storage failures in private browsing */
  }
}

export function getFontScale() {
  return normalizeFontScale(readStorage(FONT_SCALE_KEY));
}

export function setFontScale(scale) {
  const next = normalizeFontScale(scale);
  writeStorage(FONT_SCALE_KEY, next);
  return next;
}

export function isHighContrast() {
  return readStorage(HIGH_CONTRAST_KEY) === 'true';
}

export function setHighContrast(enabled) {
  const next = Boolean(enabled);
  writeStorage(HIGH_CONTRAST_KEY, next ? 'true' : 'false');
  return next;
}

export function toggleHighContrast() {
  return setHighContrast(!isHighContrast());
}

/**
 * Applies GIGW 3.0 accessibility settings directly to <html>:
 * - Root font-size scaling (`90%`, `100%`, `115%`)
 * - `.kk-hc` high-contrast class toggle
 * - `<html lang>` attribute (`hi` vs `en`) for Devanagari line-height rules
 */
export function applyA11yPrefs(
  { fontScale = FONT_SCALES.md, highContrast = false, lang = 'hi-IN' } = {},
  root = typeof document !== 'undefined' ? document.documentElement : null
) {
  if (!root) return;
  const pct = normalizeFontScale(fontScale);
  if (root.style) {
    root.style.fontSize = `${pct}%`;
  }
  if (root.classList) {
    root.classList.toggle('kk-hc', Boolean(highContrast));
  }
  root.lang = lang === 'en-IN' ? 'en' : 'hi';
}
