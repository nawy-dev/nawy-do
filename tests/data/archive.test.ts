import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  addTask,
  archiveTasksByIds,
  completeTasksByIds,
  createDb,
  exportBackup,
  importBackup,
  listArchive,
  listTasks,
  listTrash,
  purgeTombstones,
  removeTasksByIds,
  restoreFromTrash,
  unarchiveTasksByIds,
  TOMBSTONE_TTL_MS,
  type NawyDoDb,
} from '@/data';

let db: NawyDoDb;
let n = 0;
beforeEach(() => {
  db = createDb(`archive-${n++}`);
});

describe('archive', () => {
  it('an archived task leaves the task list and shows in the archive, newest first', async () => {
    await addTask(db, 'a', 'one', 100);
    await addTask(db, 'b', 'two', 100);
    await addTask(db, 'c', 'three', 100);
    expect(await archiveTasksByIds(db, ['a'], 200)).toBe(1);
    expect(await archiveTasksByIds(db, ['b'], 300)).toBe(1);
    expect((await listTasks(db)).map((t) => t.id)).toEqual(['c']);
    expect((await listArchive(db)).map((t) => t.id)).toEqual(['b', 'a']);
  });

  it('archiving twice, or a missing or deleted task, changes nothing', async () => {
    await addTask(db, 'a', 'one', 100);
    await addTask(db, 'b', 'two', 100);
    await archiveTasksByIds(db, ['a'], 200);
    await removeTasksByIds(db, ['b'], 250);
    expect(await archiveTasksByIds(db, ['a', 'b', 'nope'], 300)).toBe(0);
    expect((await listArchive(db)).map((t) => [t.id, t.archivedAt])).toEqual([['a', 200]]);
  });

  it('restoring puts the task back as it was, state and date included', async () => {
    await addTask(db, 'a', 'one', 100);
    await completeTasksByIds(db, ['a'], 150, '2026-11-03');
    await archiveTasksByIds(db, ['a'], 200);
    expect(await unarchiveTasksByIds(db, ['a'], 300)).toBe(1);
    expect(await listArchive(db)).toEqual([]);
    const [task] = await listTasks(db);
    expect(task).toMatchObject({ id: 'a', status: 'done', doneAt: 150, updatedAt: 300 });
    expect(task && 'archivedAt' in task).toBe(false);
  });

  it('deleting from the archive goes to the trash, and restoring from there is back to the archive', async () => {
    await addTask(db, 'a', 'one', 100);
    await archiveTasksByIds(db, ['a'], 200);
    await removeTasksByIds(db, ['a'], 300);
    expect(await listArchive(db)).toEqual([]);
    expect(await listTasks(db)).toEqual([]);
    expect((await listTrash(db)).map((t) => t.id)).toEqual(['a']);
    await restoreFromTrash(db, 'a', 400);
    expect((await listArchive(db)).map((t) => t.id)).toEqual(['a']);
    expect(await listTasks(db)).toEqual([]);
  });

  it('the archive is never cleaned up on its own, unlike the trash', async () => {
    await addTask(db, 'a', 'one', 100);
    await archiveTasksByIds(db, ['a'], 200);
    await purgeTombstones(db, 200 + TOMBSTONE_TTL_MS * 10);
    expect((await listArchive(db)).map((t) => t.id)).toEqual(['a']);
  });

  it('travels in a backup and is still archived after importing it', async () => {
    await addTask(db, 'a', 'one', 100);
    await addTask(db, 'b', 'two', 100);
    await archiveTasksByIds(db, ['a'], 200);
    const text = await exportBackup(db, 500);
    const other = createDb(`archive-copy-${n++}`);
    const result = await importBackup(other, text, { now: 600 });
    expect(result.ok).toBe(true);
    expect((await listArchive(other)).map((t) => t.id)).toEqual(['a']);
    expect((await listTasks(other)).map((t) => t.id)).toEqual(['b']);
  });
});
