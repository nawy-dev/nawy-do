import { useEffect } from 'react';
import type { Kind } from './engine';

type Engine = typeof import('./engine');

// The celebration code (sounds and confetti) is a separate chunk: it is not part of what a first
// visit downloads. It is fetched once the app is idle, so that the first tap finds it loaded and
// plays inside the tap itself, which is the only moment browsers let a page start a sound.
let engine: Engine | undefined;
const load = () => import('./engine').then((m) => (engine = m));
/** A chunk that cannot be fetched (offline, say) only means no celebration: never an error. */
const skip = () => undefined;

export function useWarmCelebration(): void {
  useEffect(() => {
    if (engine) return;
    if (window.requestIdleCallback) {
      const id = window.requestIdleCallback(() => void load().catch(skip));
      return () => window.cancelIdleCallback(id);
    }
    const id = window.setTimeout(() => void load().catch(skip), 1500);
    return () => window.clearTimeout(id);
  }, []);
}

/** Celebrates now: the burst (if any) starts at the centre of `from`, else the middle of the screen. */
export function cheer(kind: Kind, from?: Element): void {
  const r = from?.getBoundingClientRect();
  const at = r
    ? { x: r.left + r.width / 2, y: r.top + r.height / 2 }
    : { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  if (engine) engine.celebrate(kind, at);
  else void load().then((e) => e.celebrate(kind, at), skip);
}
