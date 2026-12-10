import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createTask, type Task, type TaskList } from '@/core/model';
import { I18nProvider } from '@/ui/i18n';
import { CommandPalette } from '@/ui/shell/CommandPalette';
import { paletteGroups, type PaletteActions } from '@/ui/shell/paletteItems';

afterEach(cleanup);

const t = (k: string) =>
  ({
    'shortcuts.new': 'نية جديدة',
    'menu.search': 'بحث',
    'view.main': 'نواياي',
    'view.today': 'اليوم',
    'view.starred': 'المفضلة',
    'view.scheduled': 'مجدولة',
    'menu.stats': 'الإحصائيات',
    'menu.archive': 'الأرشيف',
    'menu.trash': 'سلة المحذوفات',
    'menu.data': 'بياناتي',
  })[k] ?? k;

const actions = (): PaletteActions => ({
  onNew: vi.fn(),
  onSearch: vi.fn(),
  onSelect: vi.fn(),
  onMenu: vi.fn(),
  onOpenTask: vi.fn(),
});
const mk = (id: string, title: string, extra: Partial<Task> = {}): Task => ({
  ...createTask(id, title, 100),
  ...extra,
});
const list = (id: string, name: string): TaskList => ({ id, name }) as TaskList;
const tasks = [mk('1', 'أكلم أمي'), mk('2', 'شراء خبز', { listId: 'L' }), mk('3', 'اتصال بالبنك')];
const lists = [list('L', 'البيت')];
const ids = (q: string) =>
  paletteGroups(q, { t: t as never, tasks, lists, actions: actions() }).map((g) => [
    g.id,
    g.items.map((i) => i.id),
  ]);

describe('paletteGroups', () => {
  it('offers every command and no task before anything is typed', () => {
    const groups = ids('');
    expect(groups).toHaveLength(1);
    expect(groups[0]?.[1]).toEqual([
      'new',
      'search',
      'view-main',
      'view-today',
      'view-starred',
      'view-scheduled',
      'list-L',
      'menu-stats',
      'menu-archive',
      'menu-trash',
      'menu-data',
    ]);
  });

  it('finds a view by its name and a list by its name', () => {
    expect(ids('اليوم')).toEqual([['commands', ['view-today']]]);
    expect(ids('بيت')).toEqual([['commands', ['list-L']]]);
  });

  it('finds tasks, with their list as a hint, and folds spellings (أ and ا)', () => {
    const groups = paletteGroups('اكلم', { t: t as never, tasks, lists, actions: actions() });
    expect(groups.map((g) => g.id)).toEqual(['tasks']);
    const bread = paletteGroups('خبز', { t: t as never, tasks, lists, actions: actions() });
    expect(bread[0]?.items[0]).toMatchObject({ label: 'شراء خبز', hint: 'البيت' });
  });

  it('says nothing when nothing matches, and runs the chosen action', () => {
    expect(ids('zzz')).toEqual([]);
    const a = actions();
    const g = paletteGroups('أرشيف', { t: t as never, tasks, lists, actions: a });
    g[0]?.items[0]?.run();
    expect(a.onMenu).toHaveBeenCalledWith('archive');
  });
});

function palette() {
  const p = {
    tasks,
    lists,
    onSelect: vi.fn(),
    onOpen: vi.fn(),
    data: { onOpen: vi.fn() },
  };
  const ui = {
    setPaletteOpen: vi.fn(),
    setAdding: vi.fn(),
    reset: vi.fn(),
    query: null,
    toggleSearch: vi.fn(),
    openMenuSheet: vi.fn(),
    setDataOpen: vi.fn(),
  };
  render(
    <I18nProvider lang="ar">
      <CommandPalette p={p as never} ui={ui as never} />
    </I18nProvider>,
  );
  return { p, ui, box: screen.getByRole('combobox') };
}

describe('the command palette', () => {
  it('is a combobox over a listbox, with the first option active', () => {
    const { box } = palette();
    const options = screen.getAllByRole('option');
    expect(options.length).toBeGreaterThan(5);
    expect(options[0]?.getAttribute('aria-selected')).toBe('true');
    expect(box.getAttribute('aria-activedescendant')).toBe(options[0]?.id);
  });

  it('Down then Enter runs the second option and closes the palette first', () => {
    const { box, p, ui } = palette();
    fireEvent.keyDown(box, { key: 'ArrowDown' });
    fireEvent.keyDown(box, { key: 'Enter' });
    expect(ui.setPaletteOpen).toHaveBeenCalledWith(false);
    expect(ui.toggleSearch).toHaveBeenCalledTimes(1);
    expect(p.onSelect).not.toHaveBeenCalled();
  });

  it('typing finds a task, and Enter opens it', () => {
    const { box, p } = palette();
    fireEvent.change(box, { target: { value: 'خبز' } });
    expect(screen.getAllByRole('option')).toHaveLength(1);
    fireEvent.keyDown(box, { key: 'Enter' });
    expect(p.onOpen).toHaveBeenCalledWith(tasks[1]);
  });

  it('a click on a view goes there and leaves search and selection', () => {
    const { p, ui } = palette();
    fireEvent.click(screen.getByRole('option', { name: 'اليوم' }));
    expect(ui.reset).toHaveBeenCalled();
    expect(p.onSelect).toHaveBeenCalledWith('today');
  });

  it('says so when nothing matches', () => {
    const { box } = palette();
    fireEvent.change(box, { target: { value: 'zzzz' } });
    expect(screen.queryAllByRole('option')).toHaveLength(0);
    expect(screen.getByText('مفيش نتايج')).toBeTruthy();
  });
});
