import { useEffect, useRef } from 'react';
import { isNativeApp } from './env';

// Tapping a task's alert opens that task (ADR 0055). Each alert carries its task's id in `extra`
// (scheduler.ts); the plugin reports the tap both when the app was closed (it holds the event until
// a listener exists) and when it is already open.

/**
 * Calls `onTap` with the id of the task whose alert was tapped, from now on. Returns the function
 * that stops listening. Never throws: without the plugin nothing happens.
 */
export async function watchNotificationTaps(onTap: (taskId: string) => void): Promise<() => void> {
  try {
    const { LocalNotifications } = await import('@capacitor/local-notifications');
    const listener = await LocalNotifications.addListener(
      'localNotificationActionPerformed',
      (e) => {
        const id: unknown = e.notification.extra?.taskId;
        if (typeof id === 'string' && id !== '') onTap(id);
      },
    );
    return () => void listener.remove();
  } catch {
    return () => undefined;
  }
}

/** In the Android app, `onOpen` gets the id of the task whose alert the person tapped. */
export function useNotificationTaps(onOpen: (taskId: string) => void): void {
  const latest = useRef(onOpen);
  latest.current = onOpen;
  useEffect(() => {
    if (!isNativeApp()) return;
    let stopped = false;
    let stop: (() => void) | undefined;
    void watchNotificationTaps((id) => latest.current(id)).then((off) => {
      if (stopped) off();
      else stop = off;
    });
    return () => {
      stopped = true;
      stop?.();
    };
  }, []);
}
