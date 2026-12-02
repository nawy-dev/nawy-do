import { describe, expect, it } from 'vitest';
import { isNawyBackup, mergeRecords, nawyToEnvelope, parseEnvelopeValue } from '@/core/model';

// The shape the old app's export writes (nawy: src/core/nawy-data.ts → buildExport).
const record = (id: string, text: string, extra: Record<string, unknown> = {}) => ({
  id,
  text,
  status: 'active',
  starred: false,
  createdAt: 100,
  updatedAt: 100,
  achievedAt: null,
  sortOrder: 0,
  ...extra,
});

const backup = {
  app: 'nawy',
  version: 2,
  schemaVersion: 2,
  exportedAt: '2026-11-30T10:00:00.000Z',
  tasks: [
    record('second', 'أقرأ ورد', { sortOrder: 1 }),
    record('first', 'أكلم أمي', { sortOrder: 0, starred: true }),
    record('done', 'أمشي', {
      sortOrder: 2,
      status: 'achieved',
      achievedAt: 300,
      updatedAt: 300,
    }),
    record('long', 'مشروع الكتاب\nالفصل الأول', { sortOrder: 3 }),
    record('empty', '   ', { sortOrder: 4 }),
  ],
  archive: [
    record('old', 'أتعلم الخط', { archivedAt: 500, updatedAt: 500 }),
    record('older', 'أرتب المكتب', {
      status: 'achieved',
      achievedAt: 200,
      archivedAt: 250,
      updatedAt: 250,
    }),
  ],
  settings: { todayIntentionId: 'first' },
  deletedIds: [],
};

const convert = (raw: unknown) => {
  const result = nawyToEnvelope(raw, 1000);
  if (!result.ok) throw new Error(result.error);
  return result.value;
};

const byId = (raw: unknown) => new Map(convert(raw).tasks.map((t) => [t.id, t]));

describe('importing the old Nawy', () => {
  it('knows its backup files, with or without the app field, and nothing else', () => {
    expect(isNawyBackup(backup)).toBe(true);
    expect(isNawyBackup({ tasks: [], archive: [], settings: {} })).toBe(true);
    expect(isNawyBackup({ app: 'nawy-do', tasks: [], lists: [] })).toBe(false);
    expect(isNawyBackup({ app: 'nawy', data: { notes: [] } })).toBe(false);
    expect(isNawyBackup([])).toBe(false);
    expect(nawyToEnvelope({ app: 'other' }, 1)).toEqual({ ok: false, error: 'not-nawy' });
  });

  it('refuses a file from a newer old app rather than guessing', () => {
    expect(nawyToEnvelope({ ...backup, schemaVersion: 3 }, 1)).toEqual({
      ok: false,
      error: 'newer-version',
    });
  });

  it('writes an envelope the normal import accepts', () => {
    const parsed = parseEnvelopeValue(convert(backup), { now: 1000 });
    expect(parsed.ok).toBe(true);
    expect(parsed.ok && parsed.value.tasks).toHaveLength(6); // the blank record is skipped
  });

  it('keeps the order, the star, the state and the times', () => {
    const tasks = byId(backup);
    const shown = [...tasks.values()]
      .filter((t) => t.archivedAt === undefined)
      .sort((a, b) => b.sortOrder - a.sortOrder)
      .map((t) => t.id);
    expect(shown).toEqual(['n-first', 'n-second', 'n-done', 'n-long']);
    expect(tasks.get('n-first')).toMatchObject({
      title: 'أكلم أمي',
      starred: true,
      status: 'open',
    });
    expect(tasks.get('n-done')).toMatchObject({ status: 'done', doneAt: 300, createdAt: 100 });
  });

  it('keeps the whole text of an intention longer than one line', () => {
    expect(byId(backup).get('n-long')).toMatchObject({
      title: 'مشروع الكتاب',
      notes: 'مشروع الكتاب\nالفصل الأول',
    });
    const huge = 'ا'.repeat(1500);
    const task = byId({ ...backup, tasks: [record('h', huge)] }).get('n-h');
    expect(task?.title).toHaveLength(1000);
    expect(task?.notes).toBe(huge);
  });

  it('puts the archive in the archive, newest first, keeping each state, never in the trash', () => {
    const envelope = convert(backup);
    expect(envelope.lists).toEqual([]);
    const archived = envelope.tasks
      .filter((t) => t.archivedAt !== undefined)
      .sort((a, b) => (b.archivedAt ?? 0) - (a.archivedAt ?? 0));
    expect(archived.map((t) => [t.id, t.status, t.archivedAt])).toEqual([
      ['n-old', 'open', 500],
      ['n-older', 'done', 250],
    ]);
    expect(archived.every((t) => t.listId === undefined)).toBe(true);
    expect(envelope.tasks.every((t) => t.deletedAt === undefined)).toBe(true);
    expect(envelope.tasks.filter((t) => t.archivedAt === undefined)).toHaveLength(4);
  });

  it('an archived record without archivedAt is still archived, stamped with its last change', () => {
    const task = byId({ ...backup, tasks: [], archive: [record('z', 'x', { updatedAt: 70 })] });
    expect(task.get('n-z')).toMatchObject({ archivedAt: 101, updatedAt: 101 });
  });

  it('merges a second import instead of duplicating, and never undoes a later change', () => {
    const once = convert(backup);
    expect(mergeRecords(once.tasks, convert(backup).tasks)).toHaveLength(once.tasks.length);

    const edited = once.tasks.map((t) =>
      t.id === 'n-first' ? { ...t, title: 'اتعدلت هنا', updatedAt: 900 } : t,
    );
    const again = mergeRecords(edited, convert(backup).tasks);
    expect(again.find((t) => t.id === 'n-first')?.title).toBe('اتعدلت هنا');
  });

  it('a record restored from the archive here is not put back by a second import', () => {
    const once = convert(backup);
    const restored = once.tasks.map((t) => {
      if (t.id !== 'n-old') return t;
      const back = { ...t, updatedAt: 900 };
      delete back.archivedAt;
      return back;
    });
    const again = mergeRecords(restored, convert(backup).tasks);
    expect(again.find((t) => t.id === 'n-old')?.archivedAt).toBeUndefined();
  });

  it('beats the copy an earlier version of this import left in a list', () => {
    const old = { ...convert(backup).tasks.find((t) => t.id === 'n-old')! };
    delete old.archivedAt;
    const listed = { ...old, listId: 'n-archive', updatedAt: 500 };
    const merged = mergeRecords([listed], convert(backup).tasks);
    expect(merged.find((t) => t.id === 'n-old')?.archivedAt).toBe(500);
    expect(merged.find((t) => t.id === 'n-old')?.listId).toBeUndefined();
  });

  it('keeps one copy of a record found in both stores: the later one', () => {
    const tasks = byId({
      ...backup,
      tasks: [record('x', 'نية', { updatedAt: 100 })],
      archive: [record('x', 'نية', { archivedAt: 400, updatedAt: 400 })],
    });
    expect([...tasks.keys()]).toEqual(['n-x']);
    expect(tasks.get('n-x')?.archivedAt).toBe(400);
  });

  it('gives a record without an id the same id every time, and tolerates junk', () => {
    const raw = {
      tasks: [{ text: 'بلا معرف', createdAt: 7 }, null, 5, { text: 3 }],
      archive: [],
      settings: {},
    };
    const [first] = convert(raw).tasks;
    expect(convert(raw).tasks).toEqual([first]);
    expect(first?.id).toMatch(/^n-7-/);
    expect(first).toMatchObject({ status: 'open', starred: false, updatedAt: 7 });
  });
});
