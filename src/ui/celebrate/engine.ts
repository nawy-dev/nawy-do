import { burst } from './confetti';
import { loadCelebrate } from './prefs';
import { playAllDone, playDone } from './sound';

/** `done`: one intention finished. `all`: the last one the view showed, so the view is clear. */
export type Kind = 'done' | 'all';

export interface Plan {
  sound: boolean;
  buzz: boolean;
  confetti: boolean;
}

/**
 * What a celebration does. The person's switch decides the sound and the buzz; confetti is motion,
 * so the system's «reduce motion» setting also turns it off, and only the last intention gets it.
 */
export function planFor(kind: Kind, enabled: boolean, calm: boolean): Plan {
  return { sound: enabled, buzz: enabled, confetti: enabled && kind === 'all' && !calm };
}

/** A colour mixed with white: confetti in the brand's own shades looks like part of the app. */
export function tint(hex: string, amount: number): string {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return hex;
  const [, digits = ''] = m;
  const n = parseInt(digits, 16);
  const mix = (c: number) => Math.round(c + (255 - c) * amount);
  return `#${[n >> 16, (n >> 8) & 255, n & 255].map((c) => mix(c).toString(16).padStart(2, '0')).join('')}`;
}

function palette(): string[] {
  const brand =
    getComputedStyle(document.documentElement).getPropertyValue('--brand').trim() || '#3d7bff';
  return [brand, tint(brand, 0.5), '#fbbc04', '#5ad1a4'];
}

/** Plays the celebration for `kind`; the burst starts at `at` (screen pixels). Never throws. */
export function celebrate(kind: Kind, at: { x: number; y: number }): void {
  try {
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? true;
    const plan = planFor(kind, loadCelebrate(), calm);
    if (plan.sound) (kind === 'all' ? playAllDone : playDone)();
    if (plan.buzz && 'vibrate' in navigator) navigator.vibrate(kind === 'all' ? [14, 40, 26] : 12);
    if (plan.confetti) burst(at.x, at.y, palette());
  } catch {
    // A celebration is never worth an error.
  }
}
