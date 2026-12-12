export type Accent = 'blue' | 'green' | 'purple' | 'teal' | 'rose';
export const ACCENTS: readonly Accent[] = ['blue', 'green', 'purple', 'teal', 'rose'];
const KEY = 'nawy-do:accent';

/** The accent colour chosen on this device; blue (the brand colour) until the person picks one. */
export function loadAccent(): Accent {
  try {
    const v = window.localStorage.getItem(KEY);
    return ACCENTS.find((a) => a === v && a !== 'blue') ?? 'blue';
  } catch {
    return 'blue';
  }
}

/**
 * Applies and remembers a choice: `html[data-accent]` swaps the --acc-* tokens (accents.css) in every
 * theme. index.html applies the saved one before the first paint.
 */
export function setAccent(accent: Accent): void {
  const root = document.documentElement;
  if (accent === 'blue') root.removeAttribute('data-accent');
  else root.setAttribute('data-accent', accent);
  try {
    if (accent === 'blue') window.localStorage.removeItem(KEY);
    else window.localStorage.setItem(KEY, accent);
  } catch {
    // Not remembered: the next visit starts blue.
  }
}
