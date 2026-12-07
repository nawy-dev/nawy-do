import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTask, type Selection, type Task } from '@/core/model';
import { I18nProvider } from '@/ui/i18n';
import { TaskList } from '@/ui/tasks';

// Which celebration a tap asks for tells which row the list marked as the last open one.
const celebration = vi.hoisted(() => ({ cheer: vi.fn(), warm: vi.fn() }));
vi.mock('@/ui/celebrate', () => ({
  cheer: celebration.cheer,
  useWarmCelebration: celebration.warm,
}));

const TODAY = '2026-11-03';
const task = (id: string, patch: Partial<Task> = {}): Task => ({
  ...createTask(id, `نية ${id}`, 100),
  ...patch,
});

function show(tasks: Task[], view: Selection | 'search') {
  render(
    <I18nProvider lang="ar">
      <TaskList
        tasks={tasks}
        today={TODAY}
        view={view}
        onToggle={vi.fn()}
        onStar={vi.fn()}
        onOpen={vi.fn()}
        sort="manual"
        onMove={vi.fn()}
      />
    </I18nProvider>,
  );
}

/** Taps the circle of `id` and says which celebration that asked for. */
function finish(id: string): unknown {
  celebration.cheer.mockClear();
  fireEvent.click(screen.getByRole('checkbox', { name: `إنجاز: نية ${id}` }));
  return celebration.cheer.mock.calls.at(-1)?.[0];
}

beforeEach(() => celebration.cheer.mockClear());
afterEach(cleanup);

describe('the last open task of a view', () => {
  it('warms the celebration up once a list is on screen', () => {
    show([task('a')], 'main');
    expect(celebration.warm).toHaveBeenCalled();
  });

  it('is the big moment on «نواياي», however many done ones sit below it', () => {
    show([task('a'), task('b', { status: 'done', doneAt: 200 })], 'main');
    expect(finish('a')).toBe('all');
  });

  it('is the small one while another open task is still there', () => {
    show([task('a'), task('b')], 'main');
    expect(finish('a')).toBe('done');
    expect(finish('b')).toBe('done');
  });

  it('is the big moment in a list of its own', () => {
    show([task('a', { listId: 'work' })], 'list:work');
    expect(finish('a')).toBe('all');
  });

  it('counts only the favourites in «المفضلة»', () => {
    show([task('a', { starred: true }), task('b')], 'starred');
    expect(finish('a')).toBe('all');
  });

  it('is never the big moment in a search: that is not a list', () => {
    show([task('a')], 'search');
    expect(finish('a')).toBe('done');
  });
});

describe('the last task due', () => {
  it('«اليوم» is clear when the only one left is finished', () => {
    show([task('a', { due: TODAY })], 'today');
    expect(finish('a')).toBe('all');
  });

  it('«اليوم» is not clear while something overdue is left', () => {
    show([task('a', { due: TODAY }), task('b', { due: '2026-11-01' })], 'today');
    expect(finish('a')).toBe('done');
    expect(finish('b')).toBe('done');
  });

  it('«نية اليوم» counts with the rest of the day', () => {
    show([task('a', { due: TODAY }), task('p', { intendedOn: TODAY })], 'today');
    expect(finish('p')).toBe('done');
    expect(finish('a')).toBe('done');
  });

  it('«نية اليوم» alone is the last one, and so is the only task due once it is done', () => {
    show([task('p', { intendedOn: TODAY })], 'today');
    expect(finish('p')).toBe('all');
    cleanup();
    show(
      [task('p', { intendedOn: TODAY, status: 'done', doneAt: 200 }), task('a', { due: TODAY })],
      'today',
    );
    expect(finish('a')).toBe('all');
  });

  it('«مجدولة» counts what is due later too', () => {
    const later = task('b', { due: '2026-11-09' });
    show([task('a', { due: TODAY }), later], 'scheduled');
    expect(finish('a')).toBe('done');
    cleanup();
    show([later], 'scheduled');
    expect(finish('b')).toBe('all');
  });
});
