import { describe, expect, it } from 'vitest';
import {
  buildEnvelope,
  clampFuture,
  createList,
  createTask,
  MAX_FUTURE_MS,
  parseEnvelope,
  parseTask,
  tombstoneTask,
} from '@/core/model';

const t = createTask('a', 'x', 100);
const text = (o: unknown) => JSON.stringify(o);

describe('parseTask', () => {
  it('accepts a valid task and drops unknown fields', () => {
    const r = parseTask({ ...t, evil: 1 });
    expect(r.ok && r.value).toEqual(t);
  });
  it.each([
    [{ ...t, id: '' }, 'id'],
    [{ ...t, status: 'x' }, 'status'],
    [{ ...t, due: '2026-13-01' }, 'due'],
    [{ ...t, due: '2026-02-31' }, 'due'],
    [{ ...t, updatedAt: -1 }, 'updatedAt'],
    [{ ...t, title: 5 }, 'title'],
    [{ ...t, archivedAt: 'x' }, 'archivedAt'],
    [{ ...t, archivedAt: -5 }, 'archivedAt'],
  ])('rejects %j', (raw, field) => {
    const r = parseTask(raw);
    expect(!r.ok && r.error).toBe(field);
  });
});

describe('envelope', () => {
  it('round-trips', () => {
    const r = parseEnvelope(text(buildEnvelope([t], [], 5)));
    expect(r.ok && r.value.tasks).toEqual([t]);
  });
  it('upgrades a version-10 file: tasks without archivedAt stay out of the archive', () => {
    const v10 = { app: 'nawy-do', schemaVersion: 10, exportedAt: 1, tasks: [t], lists: [] };
    const r = parseEnvelope(text(v10));
    expect(r.ok && r.value.schemaVersion).toBe(12);
    expect(r.ok && r.value.tasks).toEqual([t]);
  });

  it('keeps intendedOn through a round trip, and rejects a bad date', () => {
    const pinned = { ...t, intendedOn: '2026-12-02' };
    const r = parseEnvelope(text(buildEnvelope([pinned], [], 5)));
    expect(r.ok && r.value.tasks).toEqual([pinned]);
    const bad = (intendedOn: unknown) => parseTask({ ...t, intendedOn });
    expect(bad('2026-02-31')).toEqual({ ok: false, error: 'intendedOn' });
    expect(bad(5)).toEqual({ ok: false, error: 'intendedOn' });
  });

  it('keeps archivedAt through a round trip', () => {
    const archived = { ...t, archivedAt: 150 };
    const r = parseEnvelope(text(buildEnvelope([archived], [], 5)));
    expect(r.ok && r.value.tasks).toEqual([archived]);
  });

  it('rejects non-JSON, other apps, newer versions, bad records and duplicates', () => {
    const base = buildEnvelope([t], [], 5);
    expect(parseEnvelope('{')).toEqual({ ok: false, error: { code: 'not-json' } });
    const wrong = parseEnvelope(text({ ...base, app: 'nawy-today' }));
    expect(!wrong.ok && wrong.error.code).toBe('wrong-app');
    const newer = parseEnvelope(text({ ...base, schemaVersion: 13 }));
    expect(!newer.ok && newer.error.code).toBe('newer-version');
    const bad = parseEnvelope(text({ ...base, tasks: [{ ...t, status: 'zzz' }] }));
    expect(!bad.ok && bad.error).toEqual({ code: 'invalid-record', index: 0, reason: 'status' });
    const dup = parseEnvelope(text({ ...base, tasks: [t, t] }));
    expect(!dup.ok && dup.error.code).toBe('duplicate-id');
  });
  it('limits the record count', () => {
    const r = parseEnvelope(text(buildEnvelope([t, createTask('b', 'b', 1)], [], 5)), {
      maxRecords: 1,
    });
    expect(!r.ok && r.error.code).toBe('too-many-records');
  });
  it('migrates an older file step by step, and fails if a step is missing', () => {
    const old = { app: 'nawy-do', schemaVersion: 1, exportedAt: 1, items: [t] };
    const migrations = {
      1: (e: Record<string, unknown>) => ({ ...e, tasks: e['items'], lists: [] }),
    };
    const ok = parseEnvelope(text(old), { currentVersion: 2, migrations });
    expect(ok.ok && ok.value.tasks).toEqual([t]);
    const missing = parseEnvelope(text(old), { currentVersion: 2, migrations: {} });
    expect(!missing.ok && missing.error).toEqual({ code: 'no-migration', from: 1 });
  });
});

describe('envelope with lists (version 2)', () => {
  const list = createList('L', 'العمل', 10);

  it('round-trips lists and requires the field', () => {
    const file = text(buildEnvelope([t], [list], 5));
    const r = parseEnvelope(file);
    expect(r.ok && r.value.lists).toEqual([list]);
    const withoutLists = JSON.parse(file) as Record<string, unknown>;
    delete withoutLists['lists'];
    const missing = parseEnvelope(text(withoutLists));
    expect(!missing.ok && missing.error.code).toBe('not-an-envelope');
  });

  it('upgrades a real version-1 file with the shipped migration (no lists, tasks kept)', () => {
    const v1 = { app: 'nawy-do', schemaVersion: 1, exportedAt: 1, tasks: [t] };
    const r = parseEnvelope(text(v1));
    expect(r.ok && r.value.schemaVersion).toBe(12);
    expect(r.ok && r.value.tasks).toEqual([t]);
    expect(r.ok && r.value.lists).toEqual([]);
  });

  it('rejects an invalid or duplicate list', () => {
    const base = buildEnvelope([t], [list], 5);
    const bad = parseEnvelope(text({ ...base, lists: [{ ...list, name: 5 }] }));
    expect(!bad.ok && bad.error).toEqual({ code: 'invalid-list', index: 0, reason: 'name' });
    const dup = parseEnvelope(text({ ...base, lists: [list, list] }));
    expect(!dup.ok && dup.error.code).toBe('duplicate-id');
  });

  it('a task keeps its listId through parse, and a bad one is rejected', () => {
    const ok = parseTask({ ...t, listId: 'L' });
    expect(ok.ok && ok.value.listId).toBe('L');
    const bad = parseTask({ ...t, listId: 5 });
    expect(!bad.ok && bad.error).toBe('listId');
  });
});

describe('records from the future', () => {
  const NOW = 1_700_000_000_000;
  const limit = NOW + MAX_FUTURE_MS;

  it('clampFuture leaves normal records alone and pulls future ones back', () => {
    const normal = createTask('a', 'x', NOW);
    expect(clampFuture(normal, limit)).toBe(normal);
    const far = { ...normal, updatedAt: 4_102_444_800_000 }; // year 2100
    expect(clampFuture(far, limit).updatedAt).toBe(limit);
    const gone = tombstoneTask(createTask('b', 'x', 1), 4_102_444_800_000);
    const fixed = clampFuture(gone, limit);
    expect([fixed.updatedAt, fixed.deletedAt]).toEqual([limit, limit]);
  });

  it('parseEnvelope clamps tasks and lists only when it is told the time', () => {
    const far = 4_102_444_800_000;
    const file = text({
      app: 'nawy-do',
      schemaVersion: 2,
      exportedAt: far,
      tasks: [{ ...createTask('a', 'x', 1), updatedAt: far }],
      lists: [{ ...createList('L', 'ق', 1), updatedAt: far }],
    });
    const clamped = parseEnvelope(file, { now: NOW });
    expect(clamped.ok && clamped.value.tasks[0]?.updatedAt).toBe(limit);
    expect(clamped.ok && clamped.value.lists[0]?.updatedAt).toBe(limit);
    const raw = parseEnvelope(file);
    expect(raw.ok && raw.value.tasks[0]?.updatedAt).toBe(far);
  });
});

describe('version 3 (repeating tasks)', () => {
  it('round-trips a repeating task and still reads a version-2 file', () => {
    const rep = { ...t, due: '2026-11-03', repeat: 'weekly' as const };
    const back = parseEnvelope(JSON.stringify(buildEnvelope([rep], [], 5)));
    expect(back.ok && back.value.tasks[0]?.repeat).toBe('weekly');
    const v2 = { app: 'nawy-do', schemaVersion: 2, exportedAt: 1, tasks: [t], lists: [] };
    const r = parseEnvelope(JSON.stringify(v2));
    expect(r.ok && r.value.tasks).toEqual([t]);
  });
});

describe('version 4 (time of day)', () => {
  it('round-trips a timed task and still reads version 2 and 3 files', () => {
    const timed = { ...t, due: '2026-11-03', dueTime: '09:30' };
    const back = parseEnvelope(JSON.stringify(buildEnvelope([timed], [], 5)));
    expect(back.ok && back.value.tasks[0]?.dueTime).toBe('09:30');
    for (const schemaVersion of [2, 3]) {
      const old = { app: 'nawy-do', schemaVersion, exportedAt: 1, tasks: [t], lists: [] };
      const r = parseEnvelope(JSON.stringify(old));
      expect(r.ok && r.value.tasks).toEqual([t]);
    }
  });
});
