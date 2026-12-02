import {
  archiveTask,
  cleanListName,
  completeTask,
  createList,
  createTask,
  isArchived,
  pinIntention,
  unpinIntention,
  isDeleted,
  liveLists,
  MAX_LISTS,
  nextUpdatedAt,
  parseEnvelope,
  updateList,
  reopenTask,
  restoreList,
  restoreTask,
  tombstoneList,
  trashTask,
  trashList,
  untrashList,
  isTrashedList,
  unarchiveTask,
  untrashTask,
  isTrashed,
  tombstoneTask,
  updateTask,
  buildEnvelope,
  mergeTask,
  mergeRecord,
  type Task,
  type TaskList,
} from '@/core/model';
import type { Repositories, Watch } from '@/core/ports';

/**
 * An in-memory implementation of the storage ports, for tests. It reuses the core rules (so it
 * behaves like the real adapter) but has no IndexedDB, no async scheduling and no browser: a hook
 * test that passes with this and with Dexie proves the hook only depends on the port.
 */
export function createMemoryRepositories(): Repositories & {
  /** Every record including tombstones, to assert on what was stored. */
  dump: () => { tasks: Task[]; lists: TaskList[] };
} {
  const tasks = new Map<string, Task>();
  const lists = new Map<string, TaskList>();
  const taskSubs = new Set<() => void>();
  const listSubs = new Set<() => void>();
  const copies: {
    id: number;
    createdAt: number;
    fromVersion: number;
    json: string;
    kind: 'upgrade' | 'daily';
  }[] = [];

  const liveTasks = () =>
    [...tasks.values()]
      .filter((t) => !isDeleted(t) && !isArchived(t))
      .sort((a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id));
  const watchOf =
    <T>(subs: Set<() => void>, read: () => T[]): Watch<T> =>
    (onChange) => {
      const push = () => onChange(read());
      subs.add(push);
      queueMicrotask(push);
      return () => subs.delete(push);
    };
  const putTask = (t: Task) => {
    tasks.set(t.id, t);
    taskSubs.forEach((f) => f());
    return t;
  };
  const putList = (l: TaskList) => {
    lists.set(l.id, l);
    listSubs.forEach((f) => f());
    return l;
  };
  const liveTask = (id: string) => {
    const t = tasks.get(id);
    return t && !isDeleted(t) ? t : undefined;
  };
  const changeMany = async (ids: readonly string[], fn: (t: Task) => Task) => {
    let n = 0;
    for (const id of new Set(ids)) {
      const t = liveTask(id);
      if (!t) continue;
      const next = fn(t);
      if (next !== t) {
        tasks.set(id, next);
        n++;
      }
    }
    taskSubs.forEach((f) => f());
    return n;
  };

  return {
    dump: () => ({ tasks: [...tasks.values()], lists: [...lists.values()] }),
    tasks: {
      watch: watchOf(taskSubs, liveTasks),
      watchArchive: watchOf(taskSubs, () =>
        [...tasks.values()]
          .filter(isArchived)
          .sort((a, b) => (b.archivedAt ?? 0) - (a.archivedAt ?? 0) || a.id.localeCompare(b.id)),
      ),
      setIntention: async (id, day, now) => {
        const current = tasks.get(id);
        if (!current || isDeleted(current) || isArchived(current)) return false;
        if (day === undefined) {
          putTask(unpinIntention(current, now));
          return true;
        }
        for (const other of [...tasks.values()]) {
          if (other.id !== id && other.intendedOn === day && !isDeleted(other)) {
            putTask(unpinIntention(other, now));
          }
        }
        putTask(pinIntention(current, day, now));
        return true;
      },
      archiveMany: (ids, now) => changeMany(ids, (t) => archiveTask(t, now)),
      unarchiveMany: (ids, now) => changeMany(ids, (t) => unarchiveTask(t, now)),
      add: async (id, title, now, options = {}) => {
        const t = createTask(id, title, now);
        if (options.listId) t.listId = options.listId;
        if (options.starred) t.starred = true;
        if (options.due) t.due = options.due;
        if (options.due && options.dueTime) t.dueTime = options.dueTime;
        if (options.due && options.repeat) t.repeat = options.repeat;
        if (t.dueTime && options.remindBefore) t.remindBefore = options.remindBefore;
        if (t.repeat && options.repeatEvery) t.repeatEvery = options.repeatEvery;
        if (t.repeat && options.repeatUntil) t.repeatUntil = options.repeatUntil;
        else if (t.repeat && options.repeatTimes) t.repeatTimes = options.repeatTimes;
        if (options.notes?.trim()) t.notes = options.notes;
        if (options.steps?.length) t.steps = options.steps;
        return putTask(t);
      },
      edit: async (id, patch, now) => {
        const t = liveTask(id);
        return t ? putTask(updateTask(t, patch, now)) : undefined;
      },
      complete: async (id, now, today) => {
        const t = liveTask(id);
        return t ? putTask(completeTask(t, now, today)) : undefined;
      },
      reopen: async (id, now) => {
        const t = liveTask(id);
        return t ? putTask(reopenTask(t, now)) : undefined;
      },
      remove: async (id, now) => {
        const t = liveTask(id);
        return t ? putTask(trashTask(t, now)) : undefined;
      },
      restore: async (previous, now) => {
        const current = tasks.get(previous.id);
        if (!current || !isDeleted(current)) return undefined;
        return putTask(restoreTask(previous, current, now));
      },
      saveOrder: async (changes, now) => {
        let n = 0;
        for (const c of changes) {
          const t = liveTask(c.id);
          if (!t) continue;
          tasks.set(c.id, updateTask(t, { sortOrder: c.sortOrder }, now));
          n++;
        }
        taskSubs.forEach((f) => f());
        return n;
      },
      moveToList: (ids, listId, now) =>
        changeMany(ids, (t) => updateTask(t, { listId: listId ?? '' }, now)),
      completeMany: (ids, now, today) =>
        changeMany(ids, (t) => (t.status === 'open' ? completeTask(t, now, today) : t)),
      removeMany: (ids, now) => changeMany(ids, (t) => trashTask(t, now)),
      watchTrash: watchOf(taskSubs, () =>
        [...tasks.values()]
          .filter(isTrashed)
          .sort((a, b) => (b.deletedAt ?? 0) - (a.deletedAt ?? 0)),
      ),
      restoreFromTrash: async (id, now) => {
        const t = tasks.get(id);
        return t && isTrashed(t) ? putTask(untrashTask(t, now)) : undefined;
      },
      deleteForever: async (ids, now) => {
        let n = 0;
        for (const id of ids) {
          const t = tasks.get(id);
          if (t && isTrashed(t)) {
            tasks.set(id, tombstoneTask(t, now));
            n++;
          }
        }
        taskSubs.forEach((f) => f());
        return n;
      },
      tidy: async () => {},
    },
    lists: {
      watch: watchOf(listSubs, () => liveLists([...lists.values()])),
      add: async (id, name, now, color) => {
        if (cleanListName(name) === '') return { ok: false, reason: 'empty' };
        const live = liveLists([...lists.values()]);
        if (live.length >= MAX_LISTS) return { ok: false, reason: 'limit' };
        const last = live.at(-1)?.sortOrder ?? 0;
        return { ok: true, list: putList(createList(id, name, Math.max(now, last + 1), color)) };
      },
      edit: async (id, patch, now) => {
        const l = lists.get(id);
        return l && l.deletedAt === undefined ? putList(updateList(l, patch, now)) : undefined;
      },
      remove: async (id, now) => {
        const l = lists.get(id);
        return l && l.deletedAt === undefined ? putList(trashList(l, now)) : undefined;
      },
      restore: async (previous, now) => {
        const current = lists.get(previous.id);
        if (!current || current.deletedAt === undefined) return undefined;
        return putList(restoreList(previous, current, now));
      },
      saveOrder: async (changes, now) => {
        let n = 0;
        for (const c of changes) {
          const l = lists.get(c.id);
          if (!l || l.deletedAt !== undefined) continue;
          lists.set(c.id, {
            ...l,
            sortOrder: c.sortOrder,
            updatedAt: nextUpdatedAt(l.updatedAt, now),
          });
          n++;
        }
        listSubs.forEach((f) => f());
        return n;
      },
      watchTrash: watchOf(listSubs, () =>
        [...lists.values()]
          .filter(isTrashedList)
          .sort((a, b) => (b.deletedAt ?? 0) - (a.deletedAt ?? 0)),
      ),
      restoreFromTrash: async (id, now) => {
        const l = lists.get(id);
        if (!l || !isTrashedList(l)) return undefined;
        const live = liveLists([...lists.values()]);
        if (live.length >= MAX_LISTS) return undefined;
        return putList(untrashList(l, (live.at(-1)?.sortOrder ?? 0) + 1, now));
      },
      deleteForever: async (ids, now) => {
        let n = 0;
        for (const id of ids) {
          const l = lists.get(id);
          if (l && isTrashedList(l)) {
            lists.set(id, tombstoneList(l, now));
            n++;
          }
        }
        listSubs.forEach((f) => f());
        return n;
      },
    },
    backup: {
      export: async (now) =>
        JSON.stringify(buildEnvelope([...tasks.values()], [...lists.values()], now)),
      import: async (text, options) => {
        const parsed = parseEnvelope(text, options);
        if (!parsed.ok) return parsed;
        let listsChanged = 0;
        let changed = 0;
        for (const l of parsed.value.lists) {
          const e = lists.get(l.id);
          const w = e ? mergeRecord(e, l) : l;
          if (w !== e) {
            lists.set(l.id, w);
            listsChanged++;
          }
        }
        for (const t of parsed.value.tasks) {
          const e = tasks.get(t.id);
          const w = e ? mergeTask(e, t) : t;
          if (w !== e) {
            tasks.set(t.id, w);
            changed++;
          }
        }
        taskSubs.forEach((f) => f());
        listSubs.forEach((f) => f());
        return {
          ok: true,
          value: {
            total: parsed.value.tasks.length,
            changed,
            lists: parsed.value.lists.length,
            listsChanged,
          },
        };
      },
      safetyCopies: async () => [...copies],
      autoSnapshot: async () => 'skipped' as const,
    },
  };
}
