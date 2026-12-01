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
  const result = nawyToEnvelope(raw, 1000, 'أرشيف ناوي');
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
    expect(nawyToEnvelope({ app: 'other' }, 1, 'x')).toEqual({ ok: false, error: 'not-nawy' });
  });

  it('refuses a file from a newer old app rather than guessing', () => {
    expect(nawyToEnvelope({ ...backup, schemaVersion: 3 }, 1, 'x')).toEqual({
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
      .filter((t) => t.listId === undefined)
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

  it('puts the archive in its own list, newest first, keeping each state, never in the trash', () => {
    const envelope = convert(backup);
    expect(envelope.lists).toEqual([
      expect.objectContaining({ id: 'n-archive', name: 'أرشيف ناوي' }),
    ]);
    const archived = envelope.tasks
      .filter((t) => t.listId === 'n-archive')
      .sort((a, b) => b.sortOrder - a.sortOrder);
    expect(archived.map((t) => [t.id, t.status])).toEqual([
      ['n-old', 'open'],
      ['n-older', 'done'],
    ]);
    expect(envelope.tasks.every((t) => t.deletedAt === undefined)).toBe(true);
    expect(convert({ ...backup, archive: [] }).lists).toEqual([]);
  });

  it('merges a second import instead of duplicating, and never undoes a later change', () => {
    const once = convert(backup);
    expect(mergeRecords(once.tasks, convert(backup).tasks)).toHaveLength(once.tasks.length);

    const edited = once.tasks.map((t) =>
      t.id === 'n-first' ? { ...t, title: 'اتعدلت هنا', updatedAt: 900 } : t,
    );
    const again = mergeRecords(edited, convert(backup).tasks);
    expect(again.find((t) => t.id === 'n-first')?.title).toBe('اتعدلت هنا');

    const renamed = once.lists.map((l) => ({ ...l, name: 'قديم', updatedAt: 900 }));
    expect(mergeRecords(renamed, convert(backup).lists)[0]?.name).toBe('قديم');
  });

  it('keeps one copy of a record found in both stores: the later one', () => {
    const tasks = byId({
      ...backup,
      tasks: [record('x', 'نية', { updatedAt: 100 })],
      archive: [record('x', 'نية', { archivedAt: 400, updatedAt: 400 })],
    });
    expect([...tasks.keys()]).toEqual(['n-x']);
    expect(tasks.get('n-x')?.listId).toBe('n-archive');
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
