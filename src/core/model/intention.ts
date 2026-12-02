import { nextUpdatedAt } from './task';
import type { Task } from './types';

// «نية اليوم» (ADR 0053): one task pinned for one day. The pin is the date itself, so the next day
// it simply no longer matches and nothing has to be cleared.

/** The task pinned as the intention of `day`, if any (the newest pin if a merge left several). */
export function intentionOf(tasks: readonly Task[], day: string): Task | undefined {
  let found: Task | undefined;
  for (const t of tasks) {
    if (t.intendedOn !== day || t.deletedAt !== undefined || t.archivedAt !== undefined) continue;
    if (!found || t.updatedAt > found.updatedAt) found = t;
  }
  return found;
}

/** Pins a task as the intention of `day`. The caller unpins the day's previous one. */
export function pinIntention(task: Task, day: string, now: number): Task {
  if (task.intendedOn === day) return task;
  return { ...task, intendedOn: day, updatedAt: nextUpdatedAt(task.updatedAt, now) };
}

export function unpinIntention(task: Task, now: number): Task {
  if (task.intendedOn === undefined) return task;
  const next: Task = { ...task, updatedAt: nextUpdatedAt(task.updatedAt, now) };
  delete next.intendedOn;
  return next;
}
