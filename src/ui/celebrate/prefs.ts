const KEY = 'nawy-do:celebrate';

/** Whether finishing an intention plays its sound and buzz (and the confetti): on until turned off. */
export function loadCelebrate(): boolean {
  try {
    return window.localStorage.getItem(KEY) !== 'off';
  } catch {
    return true;
  }
}

/** Remembers the choice on this device. */
export function setCelebrate(on: boolean): void {
  try {
    if (on) window.localStorage.removeItem(KEY);
    else window.localStorage.setItem(KEY, 'off');
  } catch {
    // Not remembered: it is on again next visit.
  }
}
