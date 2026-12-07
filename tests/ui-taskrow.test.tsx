import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTask, type Task } from '@/core/model';
import { I18nProvider } from '@/ui/i18n';
import { TaskRow } from '@/ui/tasks/TaskRow';

// What the row asks the celebration to do is what is checked here; the sound itself is not.
const celebration = vi.hoisted(() => ({ cheer: vi.fn() }));
vi.mock('@/ui/celebrate', () => ({ cheer: celebration.cheer }));

const base = (): Task => ({ ...createTask('a', 'دواء', 100), due: '2026-11-03', repeat: 'daily' });
const plain = (): Task => createTask('b', 'اشتري خبز', 100);

function row(task: Task, onToggle: (t: Task) => void, last = false) {
  return (
    <I18nProvider lang="ar">
      <ul>
        <TaskRow
          task={task}
          today="2026-11-03"
          onToggle={onToggle}
          onStar={() => {}}
          onOpen={() => {}}
          last={last}
        />
      </ul>
    </I18nProvider>
  );
}

const box = () => screen.getByRole('checkbox') as HTMLInputElement;
const li = () => document.querySelector('li.row');

beforeEach(() => {
  vi.useFakeTimers();
  celebration.cheer.mockClear();
  // A phone with animations on: the fade-and-collapse plays before the task is completed.
  window.matchMedia = ((q: string) => ({ matches: false, media: q })) as typeof window.matchMedia;
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  // @ts-expect-error restore the jsdom default (no matchMedia)
  delete window.matchMedia;
});

describe('TaskRow completing', () => {
  it('a repeating task fades out, then comes back once it has moved to its next date', () => {
    const onToggle = vi.fn();
    const task = base();
    const view = render(row(task, onToggle));
    fireEvent.click(box());
    expect(li()?.classList.contains('leaving')).toBe(true);
    act(() => void vi.advanceTimersByTime(600));
    expect(onToggle).toHaveBeenCalledTimes(1);
    // The data layer saved the next occurrence: same task, new date and version.
    view.rerender(row({ ...task, due: '2026-11-04', updatedAt: task.updatedAt + 1 }, onToggle));
    expect(li()?.classList.contains('leaving')).toBe(false);
  });

  it('draws the tick and runs a line through the title only while it is leaving', () => {
    render(row(plain(), vi.fn()));
    expect(document.querySelector('svg.tick')).toBeNull();
    expect(document.querySelector('.strike')).toBeNull();
    fireEvent.click(box());
    expect(document.querySelector('svg.tick')).not.toBeNull();
    expect(document.querySelector('.strike')?.textContent).toBe('اشتري خبز');
    expect(box().checked).toBe(true);
  });

  it('completes when the animation has played, and only once however often it is pressed', () => {
    const onToggle = vi.fn();
    render(row(plain(), onToggle));
    fireEvent.click(box());
    fireEvent.click(box()); // a second press while it leaves (the keyboard can still make one)
    act(() => void vi.advanceTimersByTime(559));
    expect(onToggle).not.toHaveBeenCalled();
    act(() => void vi.advanceTimersByTime(1));
    expect(onToggle).toHaveBeenCalledTimes(1);
    expect(celebration.cheer).toHaveBeenCalledTimes(1);
  });

  it('does not complete a task whose row was removed before the animation ended', () => {
    const onToggle = vi.fn();
    const view = render(row(plain(), onToggle));
    fireEvent.click(box());
    view.unmount();
    act(() => void vi.advanceTimersByTime(1000));
    expect(onToggle).not.toHaveBeenCalled();
  });

  it('completes at once, with no animation, when the system asks for less motion', () => {
    window.matchMedia = ((q: string) => ({ matches: true, media: q })) as typeof window.matchMedia;
    const onToggle = vi.fn();
    render(row(plain(), onToggle));
    fireEvent.click(box());
    expect(onToggle).toHaveBeenCalledTimes(1);
    expect(li()?.classList.contains('leaving')).toBe(false);
    // The sound is the person's own switch, not the motion setting: it is still asked for.
    expect(celebration.cheer).toHaveBeenCalledWith('done', expect.any(HTMLInputElement));
  });
});

describe('TaskRow celebrating', () => {
  it('the last open task of the view earns the big moment', () => {
    render(row(plain(), vi.fn(), true));
    fireEvent.click(box());
    expect(celebration.cheer).toHaveBeenCalledWith('all', box());
  });

  it('any other task earns the small one', () => {
    render(row(plain(), vi.fn(), false));
    fireEvent.click(box());
    expect(celebration.cheer).toHaveBeenCalledWith('done', box());
  });

  it('a repeating task never clears the view, so it is never the big moment', () => {
    render(row(base(), vi.fn(), true));
    fireEvent.click(box());
    expect(celebration.cheer).toHaveBeenCalledWith('done', box());
  });

  it('reopening a completed task celebrates nothing and completes at once', () => {
    const onToggle = vi.fn();
    render(row({ ...plain(), status: 'done', doneAt: 200 }, onToggle, true));
    fireEvent.click(box());
    expect(celebration.cheer).not.toHaveBeenCalled();
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it('selecting rows (selection mode) celebrates nothing', () => {
    const onPick = vi.fn();
    render(
      <I18nProvider lang="ar">
        <ul>
          <TaskRow
            task={plain()}
            today="2026-11-03"
            onToggle={vi.fn()}
            onStar={() => {}}
            onOpen={() => {}}
            pick={{ on: false, onToggle: onPick }}
            last
          />
        </ul>
      </I18nProvider>,
    );
    fireEvent.click(box());
    expect(onPick).toHaveBeenCalledTimes(1);
    expect(celebration.cheer).not.toHaveBeenCalled();
  });
});
