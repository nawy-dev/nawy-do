import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createTask } from '@/core/model';
import { I18nProvider } from '@/ui/i18n';
import { Sheet } from '@/ui/sheet';
import { TaskRow } from '@/ui/tasks/TaskRow';

const wide = (on: boolean) => {
  window.matchMedia = ((q: string) => ({
    matches: on,
    media: q,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
};

afterEach(() => {
  cleanup();
  // @ts-expect-error: tests run without matchMedia unless they set it
  delete window.matchMedia;
});

describe('a docked sheet', () => {
  it('is an ordinary modal on a phone: backdrop tap closes it', () => {
    wide(false);
    const onClose = vi.fn();
    render(
      <Sheet label="x" onClose={onClose} dock>
        <p>body</p>
      </Sheet>,
    );
    const dialog = screen.getByRole('dialog');
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(document.querySelector('.backdrop')?.hasAttribute('data-dock')).toBe(false);
    fireEvent.click(document.querySelector('.backdrop')!);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('is a pane beside the list on a wide screen: not modal, the backdrop does not close it, Escape does', () => {
    wide(true);
    const onClose = vi.fn();
    render(
      <Sheet label="x" onClose={onClose} dock>
        <p>body</p>
      </Sheet>,
    );
    expect(screen.getByRole('dialog').getAttribute('aria-modal')).toBe('false');
    expect(document.querySelector('.backdrop')?.hasAttribute('data-dock')).toBe(true);
    fireEvent.click(document.querySelector('.backdrop')!);
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('stays modal on a wide screen when it did not ask to dock (the add sheet)', () => {
    wide(true);
    render(
      <Sheet label="x" onClose={() => {}}>
        <p>body</p>
      </Sheet>,
    );
    expect(screen.getByRole('dialog').getAttribute('aria-modal')).toBe('true');
    expect(document.querySelector('.backdrop')?.hasAttribute('data-dock')).toBe(false);
  });
});

describe('Escape with sheets stacked', () => {
  it('closes only the top one', () => {
    wide(true);
    const below = vi.fn();
    const above = vi.fn();
    render(
      <>
        <Sheet label="below" onClose={below} dock>
          <p>a</p>
        </Sheet>
        <Sheet label="above" onClose={above}>
          <p>b</p>
        </Sheet>
      </>,
    );
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(above).toHaveBeenCalledTimes(1);
    expect(below).not.toHaveBeenCalled();
  });
});

describe('the open task in the list', () => {
  it('is marked, and only that one', () => {
    const row = (open: boolean) => (
      <I18nProvider lang="ar">
        <ul>
          <TaskRow
            task={createTask('a', 'دواء', 100)}
            today="2026-11-03"
            onToggle={() => {}}
            onStar={() => {}}
            onOpen={() => {}}
            open={open}
          />
        </ul>
      </I18nProvider>
    );
    const { rerender } = render(row(false));
    expect(document.querySelector('li.row')?.getAttribute('aria-current')).toBeNull();
    rerender(row(true));
    expect(document.querySelector('li.row')?.getAttribute('aria-current')).toBe('true');
    expect(document.querySelector('li.row')?.classList.contains('open')).toBe(true);
  });
});
