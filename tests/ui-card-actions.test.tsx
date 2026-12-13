import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createTask, type Task } from '@/core/model';
import { CardActions } from '@/ui/details/CardActions';
import { I18nProvider } from '@/ui/i18n';

afterEach(cleanup);

const mk = (extra: Partial<Task> = {}): Task => ({ ...createTask('a', 'دواء', 100), ...extra });

function actions(task: Task, share = true) {
  const f = {
    onEdit: vi.fn(),
    onDuplicate: vi.fn(),
    onArchive: vi.fn(),
    onIntention: vi.fn(),
    onRemove: vi.fn(),
    onCalendar: vi.fn(),
    onShareImage: vi.fn(() => Promise.resolve('shared' as const)),
    onCopy: vi.fn(() => Promise.resolve(true)),
    onSave: vi.fn(),
    onNote: vi.fn(),
  };
  render(
    <I18nProvider lang="ar">
      <CardActions
        task={task}
        today="2026-12-10"
        skip={null}
        text={() => 'نص'}
        onShare={share ? () => Promise.resolve(true) : undefined}
        {...f}
      />
    </I18nProvider>,
  );
  return f;
}
const names = () => screen.getAllByRole('button').map((b) => b.textContent);

describe('the card actions on a phone', () => {
  it('show the few used most and keep the rest behind «More actions»', () => {
    actions(mk({ due: '2026-12-12' }));
    expect(names()).toEqual(['تعديل', 'نية اليوم', 'مشاركة', 'نسخ', 'إجراءات أكتر']);
    const more = screen.getByRole('button', { name: 'إجراءات أكتر' });
    expect(more.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(more);
    expect(names()).toEqual([
      'تعديل',
      'نية اليوم',
      'مشاركة',
      'نسخ',
      'تكرار النية',
      'إضافة للتقويم',
      'أرشفة',
      'مشاركة كصورة',
      'حذف',
      'إجراءات أقل',
    ]);
    expect(screen.getByRole('button', { name: 'إجراءات أقل' }).getAttribute('aria-expanded')).toBe(
      'true',
    );
    fireEvent.click(screen.getByRole('button', { name: 'إجراءات أقل' }));
    expect(names()).toHaveLength(5);
  });

  it('a finished task has no «today» action, and a browser without share has no share', () => {
    actions(mk({ status: 'done' }), false);
    expect(names()).toEqual(['تعديل', 'نسخ', 'إجراءات أكتر']);
  });

  it('actions behind «More actions» still work; delete asks first', () => {
    const f = actions(mk());
    fireEvent.click(screen.getByRole('button', { name: 'إجراءات أكتر' }));
    fireEvent.click(screen.getByRole('button', { name: 'تكرار النية' }));
    expect(f.onDuplicate).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'حذف' }));
    expect(f.onRemove).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'تأكيد الحذف' }));
    expect(f.onRemove).toHaveBeenCalledTimes(1);
  });
});
