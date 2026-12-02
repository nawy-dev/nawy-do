import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  addTask,
  archiveTasksByIds,
  createDb,
  listTasks,
  removeTasksByIds,
  setIntentionById,
  type NawyDoDb,
} from '@/data';

let db: NawyDoDb;
let n = 0;
beforeEach(() => {
  db = createDb(`intention-${n++}`);
});

const pinned = async (day: string) =>
  (await listTasks(db)).filter((t) => t.intendedOn === day).map((t) => t.id);

describe('intention of the day (store)', () => {
  it('pins one task per day: pinning another unpins the first', async () => {
    await addTask(db, 'a', 'one', 100);
    await addTask(db, 'b', 'two', 100);
    expect(await setIntentionById(db, 'a', '2026-12-02', 200)).toBe(true);
    expect(await pinned('2026-12-02')).toEqual(['a']);
    expect(await setIntentionById(db, 'b', '2026-12-02', 300)).toBe(true);
    expect(await pinned('2026-12-02')).toEqual(['b']);
  });

  it('another day is untouched, and unpinning removes the pin', async () => {
    await addTask(db, 'a', 'one', 100);
    await addTask(db, 'b', 'two', 100);
    await setIntentionById(db, 'a', '2026-12-01', 200);
    await setIntentionById(db, 'b', '2026-12-02', 300);
    expect(await pinned('2026-12-01')).toEqual(['a']);
    expect(await setIntentionById(db, 'b', undefined, 400)).toBe(true);
    expect(await pinned('2026-12-02')).toEqual([]);
  });

  it('refuses a missing, deleted or archived task and changes nothing', async () => {
    await addTask(db, 'a', 'one', 100);
    await addTask(db, 'b', 'two', 100);
    await addTask(db, 'c', 'three', 100);
    await setIntentionById(db, 'c', '2026-12-02', 150);
    await removeTasksByIds(db, ['a'], 200);
    await archiveTasksByIds(db, ['b'], 200);
    expect(await setIntentionById(db, 'nope', '2026-12-02', 300)).toBe(false);
    expect(await setIntentionById(db, 'a', '2026-12-02', 300)).toBe(false);
    expect(await setIntentionById(db, 'b', '2026-12-02', 300)).toBe(false);
    expect(await pinned('2026-12-02')).toEqual(['c']);
  });
});
