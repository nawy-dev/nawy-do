import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createTask, type Task } from '@/core/model';
import { SnoozeRow } from '@/ui/details/SnoozeRow';
import { I18nProvider } from '@/ui/i18n';

afterEach(cleanup);

const today = '2026-11-03';
const timed = (): Task => ({ ...createTask('a', 'دواء', 1), due: today, dueTime: '14:00' });

function show(task: Task, nowTime: string, onSave = vi.fn()) {
  render(
    <I18nProvider lang="ar">
      <SnoozeRow task={task} today={today} nowTime={nowTime} onSave={onSave} />
    </I18nProvider>,
  );
  return onSave;
}

describe('SnoozeRow', () => {
  it('saves the new time and a reminder at the time when «in an hour» is tapped', () => {
    const onSave = show({ ...timed(), remindBefore: 60 }, '10:15');
    fireEvent.click(screen.getByRole('button', { name: 'بعد ساعة' }));
    expect(onSave).toHaveBeenCalledWith({ due: today, dueTime: '11:15', remindBefore: 0 });
  });
  it('shows the time on the choices that need one', () => {
    show(timed(), '10:15');
    expect(screen.getByRole('button', { name: /^بكرة · 9:00/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^الليلة · 8:00/ })).toBeTruthy();
  });
  it('moves a task with only a date to tomorrow, leaving the time alone', () => {
    const onSave = show({ ...createTask('b', 'x', 1), due: today }, '10:15');
    fireEvent.click(screen.getByRole('button', { name: 'بكرة' }));
    expect(onSave).toHaveBeenCalledWith({ due: '2026-11-04' });
  });
  it('renders nothing for a task without a date', () => {
    show(createTask('c', 'x', 1), '10:15');
    expect(screen.queryByRole('group')).toBeNull();
  });
});
