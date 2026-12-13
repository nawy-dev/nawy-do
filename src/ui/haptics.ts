import { loadCelebrate } from './celebrate/prefs';

/**
 * A very short buzz that confirms a tap on a phone (a star, a selection). It follows the same
 * «sound and vibration» switch as finishing a task, so turning that off silences it too. Never
 * throws; browsers without vibration (desktop, iOS) simply do nothing.
 */
export function tick(ms = 8): void {
  try {
    if (loadCelebrate()) navigator.vibrate?.(ms);
  } catch {
    // A buzz is never worth an error.
  }
}
