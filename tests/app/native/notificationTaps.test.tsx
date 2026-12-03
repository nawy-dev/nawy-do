import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const plugin = vi.hoisted(() => ({
  fire: undefined as undefined | ((e: { notification: { extra?: unknown } }) => void),
  remove: vi.fn(),
  fail: false,
}));
vi.mock('@capacitor/local-notifications', () => ({
  LocalNotifications: {
    addListener: vi.fn((name: string, cb: (e: { notification: { extra?: unknown } }) => void) => {
      if (plugin.fail) return Promise.reject(new Error('no plugin'));
      expect(name).toBe('localNotificationActionPerformed');
      plugin.fire = cb;
      return Promise.resolve({ remove: plugin.remove });
    }),
  },
}));

import { useNotificationTaps, watchNotificationTaps } from '@/app/native/notificationTaps';

const inApp = (on: boolean) => {
  const w = window as unknown as Record<string, unknown>;
  if (on) w.Capacitor = { isNativePlatform: () => true };
  else delete w.Capacitor;
};
afterEach(() => {
  inApp(false);
  plugin.fire = undefined;
  plugin.fail = false;
  plugin.remove.mockClear();
});

describe('watchNotificationTaps', () => {
  it('reports the task id of a tapped alert and ignores one without it', async () => {
    const onTap = vi.fn();
    await watchNotificationTaps(onTap);
    plugin.fire?.({ notification: { extra: { taskId: 'a1' } } });
    plugin.fire?.({ notification: { extra: {} } });
    plugin.fire?.({ notification: {} });
    plugin.fire?.({ notification: { extra: { taskId: '' } } });
    expect(onTap).toHaveBeenCalledTimes(1);
    expect(onTap).toHaveBeenCalledWith('a1');
  });
  it('stops listening when told to', async () => {
    const stop = await watchNotificationTaps(vi.fn());
    stop();
    expect(plugin.remove).toHaveBeenCalledTimes(1);
  });
  it('does not throw when the plugin is missing', async () => {
    plugin.fail = true;
    const stop = await watchNotificationTaps(vi.fn());
    expect(() => stop()).not.toThrow();
  });
});

describe('useNotificationTaps', () => {
  it('does nothing in a browser', () => {
    renderHook(() => useNotificationTaps(vi.fn()));
    expect(plugin.fire).toBeUndefined();
  });
  it('hands the latest callback the id, and stops on unmount', async () => {
    inApp(true);
    const first = vi.fn();
    const second = vi.fn();
    const { rerender, unmount } = renderHook(({ cb }) => useNotificationTaps(cb), {
      initialProps: { cb: first },
    });
    await vi.waitFor(() => expect(plugin.fire).toBeDefined());
    rerender({ cb: second });
    plugin.fire?.({ notification: { extra: { taskId: 'z' } } });
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledWith('z');
    unmount();
    await vi.waitFor(() => expect(plugin.remove).toHaveBeenCalled());
  });
});
