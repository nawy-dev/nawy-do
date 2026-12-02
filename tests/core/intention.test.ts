import { describe, expect, it } from 'vitest';
import {
  archiveTask,
  completeTask,
  countsFor,
  createTask,
  intentionOf,
  pinIntention,
  tasksIn,
  trashTask,
  unpinIntention,
  updateTask,
} from '@/core/model';

const DAY = '2026-12-02';
const make = (id: string) => createTask(id, id, 100);

describe('intention of the day', () => {
  it('pins for one day, stamped newer, and pinning again changes nothing', () => {
    const pinned = pinIntention(make('a'), DAY, 200);
    expect(pinned).toMatchObject({ intendedOn: DAY, updatedAt: 200 });
    expect(pinIntention(pinned, DAY, 300)).toBe(pinned);
    expect(pinIntention(make('b'), DAY, 50).updatedAt).toBe(101);
  });

  it('unpins, leaving no field behind; unpinning a plain task changes nothing', () => {
    const back = unpinIntention(pinIntention(make('a'), DAY, 200), 300);
    expect('intendedOn' in back).toBe(false);
    expect(back.updatedAt).toBe(300);
    const plain = make('b');
    expect(unpinIntention(plain, 300)).toBe(plain);
  });

  it('finds the intention of that day only, never a deleted or archived one', () => {
    const a = pinIntention(make('a'), DAY, 200);
    expect(intentionOf([a, make('b')], DAY)?.id).toBe('a');
    expect(intentionOf([a], '2026-12-03')).toBeUndefined();
    expect(intentionOf([trashTask(a, 300)], DAY)).toBeUndefined();
    expect(intentionOf([archiveTask(a, 300)], DAY)).toBeUndefined();
  });

  it('after a merge left two, the newest pin wins', () => {
    const a = pinIntention(make('a'), DAY, 200);
    const b = pinIntention(make('b'), DAY, 300);
    expect(intentionOf([a, b], DAY)?.id).toBe('b');
    expect(intentionOf([b, a], DAY)?.id).toBe('b');
  });

  it('shows in «اليوم» without a date, open or done, and not the next day', () => {
    const open = pinIntention(make('a'), DAY, 200);
    const done = completeTask(open, 300, DAY);
    const other = make('b');
    expect(tasksIn([open, other], [], 'today', DAY).map((t) => t.id)).toEqual(['a']);
    expect(tasksIn([done], [], 'today', DAY).map((t) => t.id)).toEqual(['a']);
    expect(tasksIn([open], [], 'today', '2026-12-03')).toEqual([]);
  });

  it('counts an open intention in «اليوم» once, with or without a date', () => {
    const undated = pinIntention(make('a'), DAY, 200);
    const dated = pinIntention(updateTask(make('b'), { due: DAY }, 150), DAY, 200);
    expect(countsFor([undated], [], DAY).today).toBe(1);
    expect(countsFor([dated], [], DAY).today).toBe(1);
    expect(countsFor([completeTask(undated, 300, DAY)], [], DAY).today).toBe(0);
    expect(countsFor([undated], [], '2026-12-03').today).toBe(0);
  });

  it('a repeating task that is completed moves on: the pin was for that occurrence', () => {
    const daily = updateTask(make('r'), { due: DAY, repeat: 'daily' }, 150);
    const next = completeTask(pinIntention(daily, DAY, 200), 300, DAY);
    expect(next.status).toBe('open');
    expect('intendedOn' in next).toBe(false);
  });
});
