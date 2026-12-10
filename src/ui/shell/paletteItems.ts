import {
  foldText,
  listSelection,
  searchTasks,
  type Selection,
  type Task,
  type TaskList,
} from '@/core/model';
import type { MessageKey } from '../i18n';

export interface PaletteItem {
  id: string;
  label: string;
  /** A quiet second piece of text: the list a task is in. */
  hint?: string;
  run: () => void;
}

export interface PaletteGroup {
  id: 'commands' | 'tasks';
  items: PaletteItem[];
}

export type MenuTarget = 'stats' | 'archive' | 'trash' | 'data';

/** What the palette can do: the screen supplies these, the list below only decides what to offer. */
export interface PaletteActions {
  onNew: () => void;
  onSearch: () => void;
  onSelect: (selection: Selection) => void;
  onMenu: (target: MenuTarget) => void;
  onOpenTask: (task: Task) => void;
}

interface Source {
  t: (key: MessageKey) => string;
  tasks: readonly Task[];
  lists: readonly TaskList[];
  actions: PaletteActions;
}

/** With a query, only a few of each kind: the palette is for getting somewhere in a keystroke or two. */
const COMMANDS_WITH_QUERY = 5;
const TASKS_SHOWN = 8;

const VIEWS = ['main', 'today', 'starred', 'scheduled'] as const;
const MENUS: [MenuTarget, MessageKey][] = [
  ['stats', 'menu.stats'],
  ['archive', 'menu.archive'],
  ['trash', 'menu.trash'],
  ['data', 'menu.data'],
];

/** Every word of the query is in the label (spellings folded, as in search). */
function matches(label: string, words: string[]): boolean {
  const hay = foldText(label);
  return words.every((w) => hay.includes(w));
}

/**
 * The palette's content for what was typed: the commands that match (go to a view or a list, add,
 * search, open a menu sheet) and the tasks that match. Nothing typed offers every command and no
 * task. Pure.
 */
export function paletteGroups(query: string, { t, tasks, lists, actions }: Source): PaletteGroup[] {
  const words = foldText(query).split(/\s+/).filter(Boolean);
  const commands: PaletteItem[] = [
    { id: 'new', label: t('shortcuts.new'), run: actions.onNew },
    { id: 'search', label: t('menu.search'), run: actions.onSearch },
    ...VIEWS.map((v) => ({
      id: `view-${v}`,
      label: t(`view.${v}`),
      run: () => actions.onSelect(v),
    })),
    ...lists.map((l) => ({
      id: `list-${l.id}`,
      label: l.name,
      run: () => actions.onSelect(listSelection(l.id)),
    })),
    ...MENUS.map(([target, key]) => ({
      id: `menu-${target}`,
      label: t(key),
      run: () => actions.onMenu(target),
    })),
  ].filter((c) => matches(c.label, words));
  const found = words.length === 0 ? [] : searchTasks(tasks, query).slice(0, TASKS_SHOWN);
  const listName = (task: Task) => lists.find((l) => l.id === task.listId)?.name;
  const shown = words.length === 0 ? commands : commands.slice(0, COMMANDS_WITH_QUERY);
  const groups: PaletteGroup[] = [
    { id: 'commands', items: shown },
    {
      id: 'tasks',
      items: found.map((task) => {
        const hint = listName(task);
        return {
          id: `task-${task.id}`,
          label: task.title,
          ...(hint ? { hint } : {}),
          run: () => actions.onOpenTask(task),
        };
      }),
    },
  ];
  return groups.filter((g) => g.items.length > 0);
}
