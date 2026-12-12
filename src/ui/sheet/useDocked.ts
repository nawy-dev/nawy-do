import { useEffect, useState } from 'react';

/** Wide enough for the list and a details pane side by side: keep in step with `details.css`. */
export const DOCK_QUERY = '(min-width: 1024px)';

/**
 * Whether a sheet that asked to be docked (`enabled`) is shown as a side pane right now: on a wide
 * screen, yes; on a phone it stays the bottom sheet. Follows the window being resized or rotated.
 * Without `matchMedia` (a test, an old browser) the answer is no: the modal sheet is the safe one.
 */
export function useDocked(enabled: boolean): boolean {
  const query = () => enabled && (window.matchMedia?.(DOCK_QUERY).matches ?? false);
  const [docked, setDocked] = useState(query);
  useEffect(() => {
    const media = enabled ? window.matchMedia?.(DOCK_QUERY) : undefined;
    setDocked(Boolean(media?.matches));
    if (!media?.addEventListener) return undefined;
    const change = (e: MediaQueryListEvent) => setDocked(e.matches);
    media.addEventListener('change', change);
    return () => media.removeEventListener('change', change);
  }, [enabled]);
  return docked;
}
