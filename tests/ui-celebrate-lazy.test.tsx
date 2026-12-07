import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

// The sounds and the confetti are a chunk of their own. Here the engine is a stand-in, so what is
// checked is when it is asked for, not what it does (see ui-celebrate-engine for that).
const engine = vi.hoisted(() => ({ loaded: vi.fn(), celebrate: vi.fn() }));

/** The entry point as a new copy (it remembers whether the engine arrived), with a stand-in engine. */
async function fresh() {
  vi.resetModules();
  engine.loaded.mockClear();
  engine.celebrate.mockClear();
  vi.doMock('@/ui/celebrate/engine', () => {
    engine.loaded();
    return { celebrate: engine.celebrate };
  });
  return import('@/ui/celebrate');
}

afterEach(() => {
  cleanup();
  vi.doUnmock('@/ui/celebrate/engine');
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('loading the celebration', () => {
  it('is not part of what is loaded up front', async () => {
    await fresh();
    expect(engine.loaded).not.toHaveBeenCalled();
  });

  it('is fetched once the app is idle, and not before', async () => {
    const idle: (() => void)[] = [];
    vi.stubGlobal('requestIdleCallback', (cb: () => void) => idle.push(cb));
    vi.stubGlobal('cancelIdleCallback', vi.fn());
    const { useWarmCelebration } = await fresh();
    renderHook(() => useWarmCelebration());
    expect(engine.loaded).not.toHaveBeenCalled();
    idle[0]?.();
    await vi.waitFor(() => expect(engine.loaded).toHaveBeenCalledTimes(1));
  });

  it('is not fetched for a list that was closed before the idle moment', async () => {
    const cancel = vi.fn();
    vi.stubGlobal('requestIdleCallback', () => 7);
    vi.stubGlobal('cancelIdleCallback', cancel);
    const { useWarmCelebration } = await fresh();
    renderHook(() => useWarmCelebration()).unmount();
    expect(cancel).toHaveBeenCalledWith(7);
  });

  it('uses a short timer where the browser has no idle callback', async () => {
    const { useWarmCelebration } = await fresh();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const view = renderHook(() => useWarmCelebration());
    vi.advanceTimersByTime(1499);
    expect(engine.loaded).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    vi.useRealTimers();
    await vi.waitFor(() => expect(engine.loaded).toHaveBeenCalledTimes(1));
    view.unmount();
  });
});

describe('cheering', () => {
  it('plays at the middle of what was tapped, as soon as the engine is there', async () => {
    const { cheer } = await fresh();
    const tapped = document.createElement('div');
    tapped.getBoundingClientRect = () => ({ left: 10, top: 20, width: 30, height: 40 }) as DOMRect;
    cheer('all', tapped);
    await vi.waitFor(() => expect(engine.celebrate).toHaveBeenCalledWith('all', { x: 25, y: 40 }));
    // From then on it plays inside the tap itself, with nothing to wait for.
    cheer('done');
    expect(engine.celebrate).toHaveBeenLastCalledWith('done', {
      x: window.innerWidth / 2,
      y: window.innerHeight / 2,
    });
  });

  it('raises nothing when the engine cannot be fetched (offline): it just stays quiet', async () => {
    vi.resetModules();
    vi.doMock('@/ui/celebrate/engine', () => {
      throw new Error('offline');
    });
    const { cheer, useWarmCelebration } = await import('@/ui/celebrate');
    expect(() => cheer('done')).not.toThrow();
    vi.stubGlobal('requestIdleCallback', (cb: () => void) => void setTimeout(cb, 0));
    vi.stubGlobal('cancelIdleCallback', vi.fn());
    renderHook(() => useWarmCelebration());
    // An unhandled rejection from either would fail the whole run: give both time to settle.
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(engine.celebrate).not.toHaveBeenCalled();
  });
});
