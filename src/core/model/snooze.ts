import { addDays, isCivilDate, isCivilTime } from './civil';
import type { TaskPatch } from './task';
import type { Task } from './types';

// Snoozing: pushing a task to a later moment with one tap. Pure: the caller passes today's date
// and the time now (D-005), so nothing here reads the clock.

export type SnoozeKey = 'min10' | 'hour1' | 'tonight' | 'tomorrow' | 'nextWeek';

export interface Snooze {
  /** Which choice it is; the words for it belong to the interface. */
  key: SnoozeKey;
  due: string;
  /** `''` for a task that has a date but no time. */
  dueTime: string;
}

/** The evening choice is offered only while it is still at least two hours away. */
const TONIGHT = '20:00';
const TONIGHT_LATEST_NOW = '18:00';
const MORNING = '09:00';

const toMinutes = (time: string): number => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
const hhmm = (minutes: number): string =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

/** `minutes` after `date` `time`, rolling over midnight into the next day(s). */
function plusMinutes(
  date: string,
  time: string,
  minutes: number,
): { due: string; dueTime: string } {
  const total = toMinutes(time) + minutes;
  return { due: addDays(date, Math.floor(total / 1440)), dueTime: hhmm(total % 1440) };
}

/**
 * The postponements a task can take, nearest first. A task with a time gets «in 10 minutes»,
 * «in an hour», «tonight» (while it is before 18:00), «tomorrow morning» and «next week»; a task
 * with only a date gets «tomorrow» and «next week». Done, undated and repeating tasks get none:
 * a repeating one has «skip this time», and moving its time would shift the whole series.
 */
export function snoozeOptions(task: Task, today: string, nowTime: string): Snooze[] {
  if (task.status !== 'open' || task.due === undefined || task.repeat !== undefined) return [];
  if (!isCivilDate(today)) return [];
  const timed = !!task.dueTime;
  if (!timed) {
    return [
      { key: 'tomorrow', due: addDays(today, 1), dueTime: '' },
      { key: 'nextWeek', due: addDays(today, 7), dueTime: '' },
    ];
  }
  const out: Snooze[] = [];
  if (isCivilTime(nowTime)) {
    out.push({ key: 'min10', ...plusMinutes(today, nowTime, 10) });
    out.push({ key: 'hour1', ...plusMinutes(today, nowTime, 60) });
    if (nowTime < TONIGHT_LATEST_NOW) {
      out.push({ key: 'tonight', due: today, dueTime: TONIGHT });
    }
  }
  out.push({ key: 'tomorrow', due: addDays(today, 1), dueTime: MORNING });
  out.push({ key: 'nextWeek', due: addDays(today, 7), dueTime: MORNING });
  return out;
}

/**
 * The change that applies a postponement. The reminder is set to «at the time»: a «remind me an
 * hour before» left on a task moved to ten minutes from now would already be in the past and
 * never ring.
 */
export function snoozePatch(option: Snooze): TaskPatch {
  const patch: TaskPatch = { due: option.due };
  if (option.dueTime !== '') {
    patch.dueTime = option.dueTime;
    patch.remindBefore = 0;
  }
  return patch;
}
