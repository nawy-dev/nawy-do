import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createTask, type Task } from '@/core/model';
import { I18nProvider } from '@/ui/i18n';
import { RowMenu } from '@/ui/shell/RowMenu';
import { TaskRow } from '@/ui/tasks/TaskRow';

afterEach(cleanup);

const TODAY = '2026-12-10';
const mk = (extra: Partial<Task> = {}): Task => ({ ...createTask('a', 'دواء', 100), ...extra });

function menu(task: Task) {
  const p = {
    today: TODAY,
    onOpen: vi.fn(),
    onToggle: vi.fn(),
    onStar: vi.fn(),
    onIntention: vi.fn(),
    onDuplicate: vi.fn(),
    onArchive: vi.fn(),
    onRemove: vi.fn(),
  };
  const ui = { setRowMenu: vi.fn() };
  render(
    <I18nProvider lang="ar">
      <button type="button">opener</button>
      <RowMenu task={task} at={{ x: 20, y: 30 }} p={p as never} ui={ui as never} />
    </I18nProvider>,
  );
  return { p, ui };
}
const names = () => screen.getAllByRole('menuitem').map((b) => b.textContent);

describe('the row menu', () => {
  it('offers the open task its actions, the first one focused', () => {
    menu(mk());
    expect(names()).toEqual([
      'فتح التفاصيل',
      'إنجاز',
      'تمييز بنجمة',
      'نية اليوم',
      'تكرار النية',
      'أرشفة',
      'حذف',
    ]);
    expect(document.activeElement?.textContent).toBe('فتح التفاصيل');
    expect(screen.getByRole('menu').getAttribute('aria-label')).toBe('دواء');
  });

  it('adapts to the task: a done one can be reopened (and has no intention), a starred one unstarred', () => {
    menu(mk({ status: 'done', starred: true }));
    expect(names()).toEqual([
      'فتح التفاصيل',
      'إلغاء الإنجاز',
      'إزالة النجمة',
      'تكرار النية',
      'أرشفة',
      'حذف',
    ]);
  });

  it('an intention already set for today offers to cancel it, and picking it turns it off', () => {
    const { p } = menu(mk({ intendedOn: TODAY }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'إلغاء نية اليوم' }));
    expect(p.onIntention).toHaveBeenCalledWith(expect.objectContaining({ id: 'a' }), false);
  });

  it('a pick closes the menu first and then does the action', () => {
    const { p, ui } = menu(mk());
    fireEvent.click(screen.getByRole('menuitem', { name: 'حذف' }));
    expect(ui.setRowMenu).toHaveBeenCalledWith(null);
    expect(p.onRemove).toHaveBeenCalledTimes(1);
    expect(p.onArchive).not.toHaveBeenCalled();
  });

  it('arrow keys move through the items and wrap; Escape closes and returns focus', () => {
    const opener = document.createElement('button');
    document.body.append(opener);
    opener.focus();
    const { ui } = menu(mk());
    const bar = screen.getByRole('menu');
    fireEvent.keyDown(bar, { key: 'ArrowUp' });
    expect(document.activeElement?.textContent).toBe('حذف');
    fireEvent.keyDown(bar, { key: 'ArrowDown' });
    expect(document.activeElement?.textContent).toBe('فتح التفاصيل');
    fireEvent.keyDown(bar, { key: 'End' });
    expect(document.activeElement?.textContent).toBe('حذف');
    fireEvent.keyDown(bar, { key: 'Escape' });
    expect(ui.setRowMenu).toHaveBeenCalledWith(null);
    expect(document.activeElement).toBe(opener);
    opener.remove();
  });

  it('a press outside closes it', () => {
    const { ui } = menu(mk());
    fireEvent.pointerDown(document.body);
    expect(ui.setRowMenu).toHaveBeenCalledWith(null);
  });
});

describe('a row asking for its menu', () => {
  const row = (onMenu?: (t: Task, x: number, y: number) => void) =>
    render(
      <I18nProvider lang="ar">
        <ul>
          <TaskRow
            task={mk()}
            today={TODAY}
            onToggle={() => {}}
            onStar={() => {}}
            onOpen={() => {}}
            onLongPress={() => {}}
            onMenu={onMenu}
          />
        </ul>
      </I18nProvider>,
    );

  it('a right click opens it at the pointer, instead of the browser menu', () => {
    const onMenu = vi.fn();
    row(onMenu);
    const allowed = fireEvent.contextMenu(screen.getByRole('button', { name: /تفاصيل/ }), {
      clientX: 120,
      clientY: 80,
    });
    expect(allowed).toBe(false);
    expect(onMenu).toHaveBeenCalledWith(expect.objectContaining({ id: 'a' }), 120, 80);
  });

  it('the «⋯» button opens it under the button', () => {
    const onMenu = vi.fn();
    row(onMenu);
    fireEvent.click(screen.getByRole('button', { name: 'خيارات: دواء' }));
    expect(onMenu).toHaveBeenCalledTimes(1);
  });

  it('without a menu there is no «⋯» and the browser menu is left alone', () => {
    row();
    expect(screen.queryByRole('button', { name: 'خيارات: دواء' })).toBeNull();
  });
});
