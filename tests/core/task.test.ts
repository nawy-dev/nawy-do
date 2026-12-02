import { describe, expect, it } from 'vitest';
import {
  completeTask,
  archiveTask,
  createTask,
  duplicateOptions,
  isArchived,
  isDeleted,
  nextUpdatedAt,
  reopenTask,
  tombstoneTask,
  trashTask,
  unarchiveTask,
  updateTask,
} from '@/core/model';

describe('task model', () => {
  it('creates an open task with a trimmed title', () => {
    const t = createTask('a', '  اشتري خبز  ', 100);
    expect(t).toMatchObject({ id: 'a', title: 'اشتري خبز', status: 'open', updatedAt: 100 });
  });

  it('updatedAt is strictly increasing even with the same or an earlier clock', () => {
    expect(nextUpdatedAt(100, 100)).toBe(101);
    expect(nextUpdatedAt(100, 50)).toBe(101);
    expect(nextUpdatedAt(100, 500)).toBe(500);
  });

  it('completes and reopens', () => {
    const t = createTask('a', 'x', 100);
    const done = completeTask(t, 200, '2026-11-03');
    expect(done).toMatchObject({ status: 'done', doneAt: 200, updatedAt: 200 });
    expect(completeTask(done, 300, '2026-11-03')).toBe(done);
    const back = reopenTask(done, 300);
    expect(back.status).toBe('open');
    expect('doneAt' in back).toBe(false);
    expect(reopenTask(t, 300)).toBe(t);
  });

  it('updates fields and trims the title', () => {
    const t = updateTask(createTask('a', 'x', 100), { title: ' y ', due: '2026-11-01' }, 100);
    expect(t).toMatchObject({ title: 'y', due: '2026-11-01', updatedAt: 101 });
  });

  it('a tombstone keeps no content', () => {
    const t = updateTask(createTask('a', 'سر', 100), { notes: 'خاص' }, 110);
    const dead = tombstoneTask(t, 120);
    expect(isDeleted(dead)).toBe(true);
    expect(dead.title).toBe('');
    expect(dead.notes).toBeUndefined();
    expect(dead.deletedAt).toBe(dead.updatedAt);
  });
});

describe('duplicateOptions', () => {
  it('keeps the content and unchecks the steps', () => {
    const t = {
      ...createTask('a', 'x', 1),
      listId: 'l',
      starred: true,
      due: '2026-11-20',
      repeat: 'daily' as const,
      notes: 'n',
      steps: [{ id: 's', title: 'خطوة', done: true }],
    };
    const o = duplicateOptions(t);
    expect(o.listId).toBe('l');
    expect(o.due).toBe('2026-11-20');
    expect(o.repeat).toBe('daily');
    expect(o.notes).toBe('n');
    expect(o.steps?.[0]?.done).toBe(false);
  });

  it('keeps nothing extra for a bare task', () => {
    expect(duplicateOptions(createTask('a', 'x', 1))).toEqual({});
  });
});

describe('repeatEvery', () => {
  it('is kept with a repeat, dropped when the repeat goes or is 1', () => {
    const base = createTask('a', 'x', 1);
    const a = updateTask(base, { due: '2026-11-20', repeat: 'daily', repeatEvery: 3 }, 2);
    expect(a.repeatEvery).toBe(3);
    expect(updateTask(a, { repeatEvery: 1 }, 3).repeatEvery).toBeUndefined();
    expect(updateTask(a, { repeat: '' }, 3).repeatEvery).toBeUndefined();
    expect(updateTask(a, { repeat: 'workdays' }, 3).repeatEvery).toBeUndefined();
  });

  describe('archive', () => {
    it('archives a task: stamped, kept as it was, and archiving twice changes nothing', () => {
      const t = completeTask(createTask('a', 'x', 100), 150, '2026-11-03');
      const a = archiveTask(t, 200);
      expect(a).toMatchObject({ status: 'done', archivedAt: 200, updatedAt: 200, doneAt: 150 });
      expect(isArchived(a)).toBe(true);
      expect(archiveTask(a, 300)).toBe(a);
    });

    it('the stamp is strictly newer than the last change, even with an earlier clock', () => {
      const a = archiveTask(createTask('a', 'x', 500), 100);
      expect(a.updatedAt).toBe(501);
      expect(a.archivedAt).toBe(501);
    });

    it('restores a task as it was, leaving no archivedAt behind', () => {
      const t = createTask('a', 'x', 100);
      const back = unarchiveTask(archiveTask(t, 200), 300);
      expect(back).toEqual({ ...t, updatedAt: 300 });
      expect('archivedAt' in back).toBe(false);
      expect(isArchived(back)).toBe(false);
      expect(unarchiveTask(t, 400)).toBe(t);
    });

    it('a deleted task is not in the archive, but keeps its place for when it is restored', () => {
      const trashed = trashTask(archiveTask(createTask('a', 'x', 100), 200), 300);
      expect(isArchived(trashed)).toBe(false);
      expect(trashed.archivedAt).toBe(200);
    });
  });
});
