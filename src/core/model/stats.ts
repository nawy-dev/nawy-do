import { addDays, daysFromCivil } from './civil';
import type { Task } from './types';

// Statistics (ADR 0057), after the old Nawy's: what was achieved this month and last, how much of
// everything is achieved, the run of days in a row, the last seven days, and the intention
// achieved most often. All of it is derived from the tasks that exist: nothing is stored for it.

/** 0 = Sunday … 6 = Saturday. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface DayCount {
  /** The civil date. */
  day: string;
  weekday: Weekday;
  /** Intentions achieved that day. */
  count: number;
}

export interface Stats {
  /** Achieved intentions altogether (in the lists or the archive). */
  total: number;
  thisMonth: number;
  lastMonth: number;
  /** Open tasks in the lists (archived ones are put away, so they do not count). */
  active: number;
  /** Achieved out of achieved + open, as a whole percent; 0 when there is nothing. */
  completionRate: number;
  /** Days in a row, ending today (or yesterday while today has none yet), with something achieved. */
  streak: number;
  /** The last seven days, oldest first, today last. */
  week: DayCount[];
  /** The intention achieved more than once, most often (ties: the most recent), if there is one. */
  top?: { title: string; count: number };
}

export interface StatsInput {
  /** The tasks in the lists (live, not archived). */
  tasks: readonly Task[];
  /** The archive. */
  archived: readonly Task[];
  today: string;
  /** The civil day of a timestamp in the device's time zone: injected, the core reads no zone (D-005). */
  dayOf: (ms: number) => string;
}

const monthOf = (day: string): string => day.slice(0, 7);

function previousMonth(month: string): string {
  const year = Number(month.slice(0, 4));
  const m = Number(month.slice(5, 7));
  const [y, mm] = m === 1 ? [year - 1, 12] : [year, m - 1];
  return `${String(y).padStart(4, '0')}-${String(mm).padStart(2, '0')}`;
}

/** 0 = Sunday: 1970-01-01 was a Thursday. */
const weekdayOf = (day: string): Weekday =>
  (((((daysFromCivil(day) ?? 0) + 4) % 7) + 7) % 7) as Weekday;

const normalize = (title: string): string => title.trim().replace(/\s+/g, ' ').toLowerCase();

export function computeStats({ tasks, archived, today, dayOf }: StatsInput): Stats {
  const live = (t: Task) => t.deletedAt === undefined;
  // An achieved intention needs the time it was achieved: that is what puts it on a day.
  const achieved = [...tasks, ...archived].filter(
    (t) => live(t) && t.status === 'done' && t.doneAt !== undefined && t.doneAt > 0,
  );
  const active = tasks.filter((t) => live(t) && t.status === 'open').length;

  const perDay = new Map<string, number>();
  const titles = new Map<string, { title: string; count: number; last: number }>();
  for (const t of achieved) {
    const at = t.doneAt ?? 0;
    const day = dayOf(at);
    perDay.set(day, (perDay.get(day) ?? 0) + 1);
    const key = normalize(t.title);
    if (key === '') continue;
    const seen = titles.get(key);
    if (!seen) titles.set(key, { title: t.title, count: 1, last: at });
    else {
      seen.count += 1;
      // The sample shown is the most recent one's wording.
      if (at > seen.last) Object.assign(seen, { title: t.title, last: at });
    }
  }

  const month = monthOf(today);
  const before = previousMonth(month);
  let thisMonth = 0;
  let lastMonth = 0;
  for (const [day, count] of perDay) {
    if (monthOf(day) === month) thisMonth += count;
    else if (monthOf(day) === before) lastMonth += count;
  }

  let streak = 0;
  let cursor = perDay.has(today) ? today : addDays(today, -1);
  while (perDay.has(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }

  const week: DayCount[] = [];
  for (let back = 6; back >= 0; back--) {
    const day = addDays(today, -back);
    week.push({ day, weekday: weekdayOf(day), count: perDay.get(day) ?? 0 });
  }

  let top: Stats['top'];
  let topLast = 0;
  for (const seen of titles.values()) {
    if (seen.count < 2) continue;
    if (!top || seen.count > top.count || (seen.count === top.count && seen.last > topLast)) {
      top = { title: seen.title, count: seen.count };
      topLast = seen.last;
    }
  }

  const everything = active + achieved.length;
  const stats: Stats = {
    total: achieved.length,
    thisMonth,
    lastMonth,
    active,
    completionRate: everything > 0 ? Math.round((achieved.length / everything) * 100) : 0,
    streak,
    week,
  };
  if (top) stats.top = top;
  return stats;
}
