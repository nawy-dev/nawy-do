import { describe, expect, it } from 'vitest';
import {
  addDays,
  completeTask,
  computeStats,
  createTask,
  daysFromCivil,
  type Task,
} from '@/core/model';

const DAY_MS = 86_400_000;
const TODAY = '2026-12-05'; // a Saturday
// The tests live in one time zone (UTC): a civil day is the day count since 1970.
const dayOf = (ms: number) => addDays('1970-01-01', Math.floor(ms / DAY_MS));
const noon = (day: string) => (daysFromCivil(day) ?? 0) * DAY_MS + DAY_MS / 2;

let n = 0;
/** A task achieved on `day` (or open when `day` is undefined). */
function task(title: string, day?: string, extra: Partial<Task> = {}): Task {
  const open = createTask(`t${n++}`, title, 100);
  const base: Task = day === undefined ? open : { ...open, status: 'done', doneAt: noon(day) };
  return { ...base, ...extra };
}

const stats = (tasks: Task[], archived: Task[] = [], today = TODAY) =>
  computeStats({ tasks, archived, today, dayOf });

describe('statistics', () => {
  it('is all zeros with nothing, and still has its seven days', () => {
    const s = stats([]);
    expect(s).toMatchObject({
      total: 0,
      thisMonth: 0,
      lastMonth: 0,
      active: 0,
      completionRate: 0,
      streak: 0,
    });
    expect(s.top).toBeUndefined();
    expect(s.week.map((d) => d.day)).toEqual([
      '2026-11-29',
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
    ]);
    expect(s.week.map((d) => d.weekday)).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  it('counts this month and last month by the day it was achieved', () => {
    const s = stats([
      task('a', '2026-12-01'),
      task('b', '2026-12-05'),
      task('c', '2026-11-30'),
      task('d', '2026-11-01'),
      task('e', '2026-10-31'),
    ]);
    expect(s).toMatchObject({ thisMonth: 2, lastMonth: 2, total: 5 });
  });

  it('last month of January is December of the year before', () => {
    const s = stats([task('a', '2025-12-31'), task('b', '2026-01-02')], [], '2026-01-15');
    expect(s).toMatchObject({ thisMonth: 1, lastMonth: 1 });
  });

  it('counts what is in the archive, but not an archived open task as active', () => {
    const s = stats(
      [task('open'), task('done', '2026-12-04')],
      [
        task('old', '2026-12-02', { archivedAt: 5 }),
        task('put away', undefined, { archivedAt: 5 }),
      ],
    );
    expect(s).toMatchObject({ total: 2, active: 1, thisMonth: 2 });
  });

  it('ignores deleted tasks, and a done task that has no time of its own', () => {
    const noTime = { ...task('x'), status: 'done' as const };
    const s = stats([
      task('gone', '2026-12-04', { deletedAt: 9 }),
      noTime,
      task('ok', '2026-12-04'),
    ]);
    expect(s.total).toBe(1);
    expect(s.active).toBe(0);
  });

  it('the completion rate is achieved out of achieved + open, as a whole percent', () => {
    expect(stats([task('a', '2026-12-04'), task('b'), task('c')]).completionRate).toBe(33);
    expect(
      stats([task('a', '2026-12-04'), task('b', '2026-12-04'), task('c')]).completionRate,
    ).toBe(67);
    expect(stats([task('a', '2026-12-04')]).completionRate).toBe(100);
    expect(stats([task('a')]).completionRate).toBe(0);
  });

  it('the streak counts days in a row ending today', () => {
    const run = ['2026-12-05', '2026-12-04', '2026-12-03'].map((d) => task('x', d));
    expect(stats(run).streak).toBe(3);
    expect(stats([...run, task('y', '2026-12-01')]).streak).toBe(3); // 12-02 is missing
  });

  it('a streak is not lost while today has nothing yet: it ends yesterday', () => {
    const run = ['2026-12-04', '2026-12-03'].map((d) => task('x', d));
    expect(stats(run).streak).toBe(2);
    expect(stats([task('x', '2026-12-03')]).streak).toBe(0); // yesterday has nothing either
  });

  it('several in one day are one day of the streak, and the week shows each count', () => {
    const s = stats([task('a', '2026-12-05'), task('b', '2026-12-05'), task('c', '2026-12-03')]);
    expect(s.streak).toBe(1);
    expect(s.week.map((d) => d.count)).toEqual([0, 0, 0, 0, 1, 0, 2]);
  });

  it('days outside the last seven are not in the week', () => {
    expect(stats([task('old', '2026-11-28')]).week.every((d) => d.count === 0)).toBe(true);
  });

  it('the top intention needs two achievements, and ignores case and spacing', () => {
    expect(stats([task('اقرأ ورد', '2026-12-01')]).top).toBeUndefined();
    const s = stats([
      task('Read  a page', '2026-12-01'),
      task('read a page', '2026-12-02'),
      task(' READ A PAGE ', '2026-12-03'),
      task('walk', '2026-12-01'),
      task('walk', '2026-12-02'),
    ]);
    expect(s.top).toEqual({ title: 'READ A PAGE', count: 3 });
  });

  it('on a tie the top intention is the one achieved most recently', () => {
    const s = stats([
      task('a', '2026-12-01'),
      task('a', '2026-12-02'),
      task('b', '2026-12-03'),
      task('b', '2026-12-04'),
    ]);
    expect(s.top).toEqual({ title: 'b', count: 2 });
  });

  it('a repeating task completed once is not counted: it stays open (known limit)', () => {
    const daily = { ...createTask('r', 'daily', 100), due: '2026-12-05', repeat: 'daily' as const };
    const after = completeTask(daily, noon('2026-12-05'), '2026-12-05');
    expect(stats([after]).total).toBe(0);
  });
});
