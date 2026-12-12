import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import type { Task } from '@/core/model';
import { useI18n, type MessageKey } from '../i18n';
import type { TasksScreenProps } from './types';
import type { ScreenState } from './useScreenState';

interface Props {
  task: Task;
  /** Where it opens: the pointer, or the row's «⋯» button (viewport pixels). */
  at: { x: number; y: number };
  p: TasksScreenProps;
  ui: ScreenState;
}

/** The viewport edge the menu keeps clear of. */
const MARGIN = 8;

/**
 * The menu of one task's quick actions, opened by a right click or the Menu key on its row, or by
 * the row's «⋯» button. Arrow keys move, Enter picks, Escape or a click elsewhere closes it, and
 * focus goes back to the row. Delete is not asked about: the undo toast is the way back.
 */
export function RowMenu({ task, at, p, ui }: Props) {
  const { t } = useI18n();
  const root = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState(at);
  const { setRowMenu } = ui;
  const opener = useRef(document.activeElement);
  const close = () => setRowMenu(null);

  // Opens at the pointer, kept inside the screen (measured once it is drawn).
  useLayoutEffect(() => {
    const box = root.current?.getBoundingClientRect();
    if (!box) return;
    setPos({
      x: Math.max(MARGIN, Math.min(at.x, window.innerWidth - box.width - MARGIN)),
      y: Math.max(MARGIN, Math.min(at.y, window.innerHeight - box.height - MARGIN)),
    });
  }, [at.x, at.y]);

  useEffect(() => {
    root.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
  }, []);
  useEffect(() => {
    const shut = () => setRowMenu(null);
    const away = (e: Event) => {
      if (!root.current?.contains(e.target as Node)) shut();
    };
    document.addEventListener('pointerdown', away);
    window.addEventListener('resize', shut);
    window.addEventListener('scroll', shut, true);
    return () => {
      document.removeEventListener('pointerdown', away);
      window.removeEventListener('resize', shut);
      window.removeEventListener('scroll', shut, true);
    };
  }, [setRowMenu]);

  const items: { key: MessageKey; run: () => void; danger?: boolean }[] = [
    { key: 'rowmenu.open', run: () => p.onOpen(task) },
    {
      key: task.status === 'done' ? 'rowmenu.reopen' : 'rowmenu.complete',
      run: () => p.onToggle(task),
    },
    { key: task.starred ? 'rowmenu.unstar' : 'rowmenu.star', run: () => p.onStar(task) },
    ...(task.status === 'open'
      ? [
          {
            key: (task.intendedOn === p.today
              ? 'card.intentionOff'
              : 'card.intention') as MessageKey,
            run: () => p.onIntention(task, task.intendedOn !== p.today),
          },
        ]
      : []),
    { key: 'card.duplicate', run: () => p.onDuplicate(task) },
    { key: 'card.archive', run: () => p.onArchive([task.id]) },
    { key: 'card.delete', run: () => p.onRemove(task), danger: true },
  ];

  const onKeyDown = (e: KeyboardEvent) => {
    const buttons = [...(root.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
    const now = buttons.indexOf(document.activeElement as HTMLElement);
    const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (step !== 0) {
      e.preventDefault();
      buttons[(now + step + buttons.length) % buttons.length]?.focus();
    } else if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      buttons[e.key === 'Home' ? 0 : buttons.length - 1]?.focus();
    } else if (e.key === 'Escape' || e.key === 'Tab') {
      e.preventDefault();
      e.stopPropagation();
      close();
      if (opener.current instanceof HTMLElement) opener.current.focus();
    }
  };

  return (
    <div
      className="row-menu"
      role="menu"
      aria-label={task.title}
      ref={root}
      style={{ left: pos.x, top: pos.y }}
      onKeyDown={onKeyDown}
    >
      {items.map((item) => (
        <button
          key={item.key}
          type="button"
          role="menuitem"
          className={item.danger ? 'danger' : undefined}
          onClick={() => {
            close();
            item.run();
          }}
        >
          {t(item.key)}
        </button>
      ))}
    </div>
  );
}
