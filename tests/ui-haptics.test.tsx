import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTask } from '@/core/model';
import { setCelebrate } from '@/ui/celebrate/prefs';
import { tick } from '@/ui/haptics';
import { I18nProvider } from '@/ui/i18n';
import { TaskRow } from '@/ui/tasks/TaskRow';

const vibrate = vi.fn();

beforeEach(() => {
  window.localStorage.clear();
  vibrate.mockClear();
  Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true });
});
afterEach(cleanup);

describe('haptic tick', () => {
  it('buzzes briefly, and not at all once sound and vibration are off', () => {
    tick();
    expect(vibrate).toHaveBeenCalledWith(8);
    setCelebrate(false);
    vibrate.mockClear();
    tick();
    expect(vibrate).not.toHaveBeenCalled();
  });

  it('never throws where vibration is missing', () => {
    Object.defineProperty(navigator, 'vibrate', { value: undefined, configurable: true });
    expect(() => tick()).not.toThrow();
  });

  it('a star tap on a row ticks and stars', () => {
    const onStar = vi.fn();
    render(
      <I18nProvider lang="ar">
        <TaskRow
          task={createTask('a', 'دواء', 100)}
          today="2026-12-10"
          onToggle={vi.fn()}
          onStar={onStar}
          onOpen={vi.fn()}
        />
      </I18nProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'تمييز: دواء' }));
    expect(onStar).toHaveBeenCalledTimes(1);
    expect(vibrate).toHaveBeenCalledTimes(1);
  });
});
