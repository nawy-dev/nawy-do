import { describe, expect, it } from 'vitest';
import { createTask, snoozeOptions, snoozePatch, type Task } from '@/core/model';

const today = '2026-12-31';
const timed = (): Task => ({ ...createTask('a', 'دواء', 1), due: today, dueTime: '14:00' });
const keys = (task: Task, now: string) => snoozeOptions(task, today, now).map((o) => o.key);

describe('snoozeOptions', () => {
  it('offers the full set to a task with a time, in the afternoon without «tonight»', () => {
    expect(keys(timed(), '12:00')).toEqual(['min10', 'hour1', 'tonight', 'tomorrow', 'nextWeek']);
    expect(keys(timed(), '18:00')).toEqual(['min10', 'hour1', 'tomorrow', 'nextWeek']);
  });
  it('adds minutes to the time now and rolls over midnight and the year', () => {
    const [ten, hour] = snoozeOptions(timed(), today, '23:55');
    expect(ten).toEqual({ key: 'min10', due: '2027-01-01', dueTime: '00:05' });
    expect(hour).toEqual({ key: 'hour1', due: '2027-01-01', dueTime: '00:55' });
    const [early] = snoozeOptions(timed(), today, '09:30');
    expect(early).toEqual({ key: 'min10', due: today, dueTime: '09:40' });
  });
  it('sends tomorrow and next week to the morning', () => {
    const all = snoozeOptions(timed(), today, '10:00');
    expect(all.find((o) => o.key === 'tomorrow')).toEqual({
      key: 'tomorrow',
      due: '2027-01-01',
      dueTime: '09:00',
    });
    expect(all.find((o) => o.key === 'nextWeek')?.due).toBe('2027-01-07');
  });
  it('gives a task with a date only just the day choices, with no time', () => {
    const dated: Task = { ...createTask('b', 'x', 1), due: today };
    expect(snoozeOptions(dated, today, '10:00')).toEqual([
      { key: 'tomorrow', due: '2027-01-01', dueTime: '' },
      { key: 'nextWeek', due: '2027-01-07', dueTime: '' },
    ]);
  });
  it('leaves out the minute choices when the time now is unknown', () => {
    expect(keys(timed(), '')).toEqual(['tomorrow', 'nextWeek']);
  });
  it('offers nothing for done, undated or repeating tasks', () => {
    expect(snoozeOptions({ ...timed(), status: 'done' }, today, '10:00')).toEqual([]);
    expect(snoozeOptions(createTask('c', 'x', 1), today, '10:00')).toEqual([]);
    expect(snoozeOptions({ ...timed(), repeat: 'daily' }, today, '10:00')).toEqual([]);
    expect(snoozeOptions(timed(), 'nonsense', '10:00')).toEqual([]);
  });
});

describe('snoozePatch', () => {
  it('sets the date and time and resets «remind me before» so the alert is not in the past', () => {
    expect(snoozePatch({ key: 'min10', due: today, dueTime: '14:10' })).toEqual({
      due: today,
      dueTime: '14:10',
      remindBefore: 0,
    });
  });
  it('changes only the date for a task without a time', () => {
    expect(snoozePatch({ key: 'tomorrow', due: '2027-01-01', dueTime: '' })).toEqual({
      due: '2027-01-01',
    });
  });
});
