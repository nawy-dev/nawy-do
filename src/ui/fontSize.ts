export type FontSize = 'normal' | 'large' | 'larger';
export const FONT_SIZES: readonly FontSize[] = ['normal', 'large', 'larger'];
const KEY = 'nawy-do:font';

/** The text size chosen on this device; «normal» until the person picks one. */
export function loadFontSize(): FontSize {
  try {
    const v = window.localStorage.getItem(KEY);
    return v === 'large' || v === 'larger' ? v : 'normal';
  } catch {
    return 'normal';
  }
}

/**
 * Applies and remembers a choice. It scales the root size (`html[data-font]` in base.css), so every
 * rem-based size follows; index.html applies the saved one before the first paint.
 */
export function setFontSize(size: FontSize): void {
  const root = document.documentElement;
  if (size === 'normal') root.removeAttribute('data-font');
  else root.setAttribute('data-font', size);
  try {
    if (size === 'normal') window.localStorage.removeItem(KEY);
    else window.localStorage.setItem(KEY, size);
  } catch {
    // Not remembered: the next visit starts at the normal size.
  }
}
