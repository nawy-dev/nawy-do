import { useEffect, useRef, useState, type ChangeEvent, type MouseEvent } from 'react';
import { dueState, stepProgress, type Task } from '@/core/model';
import { cheer } from '../celebrate';
import { formatDue, formatTime } from '../i18n/format';
import { useI18n } from '../i18n';
import { repeatLabel } from '../i18n/repeatLabel';
import {
  CalendarIcon,
  ChecklistIcon,
  GripIcon,
  MoreIcon,
  RepeatIcon,
  StarIcon,
} from '../primitives';
import type { SortState } from '../sortable';
import { useLongPress } from './useLongPress';
import { tick } from '../haptics';

interface Props {
  task: Task;
  today: string;
  onToggle: (task: Task) => void;
  onStar: (task: Task) => void;
  onOpen: (task: Task) => void;
  /** Long press starts selection with this task picked. */
  onLongPress?: (task: Task) => void;
  /** Present only when the row can be re-ordered. */
  sort?: SortState;
  /** Selection mode: the row is picked instead of completed, starred or opened. */
  pick?: { on: boolean; onToggle: () => void };
  /** The row's quick-action menu was asked for (right click, Menu key or «⋯»), at this place. */
  onMenu?: ((task: Task, x: number, y: number) => void) | undefined;
  /** Its details are open beside the list. */
  open?: boolean;
  /** The last open task the view shows: finishing it clears the view, which earns the big moment. */
  last?: boolean;
}

/** How long the completing animation runs before the task is really completed: keep it equal to
 *  `row-leave` in tasks.css. */
const LEAVE_MS = 560;

/** One intention: circle to complete, the text opens the details, the star marks it. */
export function TaskRow({
  task,
  today,
  onToggle,
  onStar,
  onOpen,
  onLongPress,
  sort,
  pick,
  onMenu,
  open,
  last,
}: Props) {
  const i18n = useI18n();
  const { t } = i18n;
  const done = task.status === 'done';
  const state = task.due ? dueState(task.due, today) : undefined;
  const progress = stepProgress(task);
  const hasMeta = Boolean(task.due) || progress !== undefined;
  const repeatText = repeatLabel(task, t, i18n.num);
  // Completing plays a short animation (the circle fills, the tick draws, a line runs through the
  // title) and then a fade-and-collapse before the row moves to «Completed».
  // Tied to the version of the task it started on: when the task changes (a repeating one moves to
  // its next date and stays in the list) the row comes back instead of staying collapsed.
  const [leavingFor, setLeavingFor] = useState<number | null>(null);
  const leaving = leavingFor === task.updatedAt;
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const complete = (e: ChangeEvent<HTMLInputElement>) => {
    if (leaving) return; // already on its way out: a second press (the keyboard can) changes nothing
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? true;
    // A repeating task stays in its list, so finishing it never clears the view.
    if (!done) cheer(last && !task.repeat ? 'all' : 'done', e.currentTarget);
    if (done || calm) return onToggle(task);
    setLeavingFor(task.updatedAt);
    timer.current = window.setTimeout(() => onToggle(task), LEAVE_MS);
  };
  const press = useLongPress(onLongPress && !pick ? () => onLongPress(task) : undefined);
  // A right click or the Menu key opens the quick-action menu; a touch long press is selection's.
  const contextMenu = (e: MouseEvent<HTMLElement>) => {
    const touch = (e.nativeEvent as globalThis.PointerEvent).pointerType === 'touch';
    if (!onMenu || pick || touch) return press.onContextMenu(e);
    e.preventDefault();
    // The Menu key reports no pointer position: open under the focused part of the row.
    const box = (e.target as Element).getBoundingClientRect();
    const keyboard = e.clientX === 0 && e.clientY === 0;
    onMenu(task, keyboard ? box.left + 16 : e.clientX, keyboard ? box.bottom : e.clientY);
  };
  return (
    <li
      ref={sort?.rowRef}
      style={sort?.style}
      aria-current={open ? 'true' : undefined}
      className={[
        'row',
        done && 'done',
        leaving && 'leaving',
        sort?.dragging && 'dragging',
        open && 'open',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="row-slide" {...press} onContextMenu={contextMenu}>
        {pick ? (
          <label className="hit">
            <input
              type="checkbox"
              className="circle pick"
              checked={pick.on}
              onChange={() => {
                tick();
                pick.onToggle();
              }}
              aria-label={t('row.select', { title: task.title })}
            />
          </label>
        ) : (
          <label className="hit">
            <input
              type="checkbox"
              className="circle"
              checked={done || leaving}
              onChange={complete}
              aria-label={t(done ? 'row.reopen' : 'row.complete', { title: task.title })}
            />
            {leaving && (
              <svg className="tick" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M5.5 12.5l4.2 4.2 8.8-9" pathLength={1} />
              </svg>
            )}
          </label>
        )}
        <button
          type="button"
          className="body"
          aria-label={t('row.details', { title: task.title })}
          onClick={() => {
            if (pick) {
              tick();
              pick.onToggle();
            } else onOpen(task);
          }}
        >
          <span className="title">
            {leaving ? <span className="strike">{task.title}</span> : task.title}
          </span>
          {task.notes && <span className="snippet">{task.notes}</span>}
          {hasMeta && (
            <span className="meta">
              {task.due && (
                <span className={done ? 'chip' : `chip ${state ?? ''}`}>
                  <CalendarIcon />
                  {formatDue(task.due, today, i18n)}
                  {task.dueTime && ` · ${formatTime(task.dueTime, i18n)}`}
                </span>
              )}
              {repeatText && !done && (
                <span className="chip">
                  <RepeatIcon />
                  {repeatText}
                </span>
              )}
              {progress && (
                <span className="chip">
                  <ChecklistIcon />
                  {t('row.steps', { done: progress.done, total: progress.total })}
                </span>
              )}
            </span>
          )}
        </button>
        {onMenu && !pick && (
          <button
            type="button"
            className="row-more"
            aria-haspopup="menu"
            aria-label={t('row.more', { title: task.title })}
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              onMenu(task, r.left, r.bottom);
            }}
          >
            <MoreIcon />
          </button>
        )}
        {!pick && (
          <button
            type="button"
            className={task.starred ? 'star on' : 'star'}
            aria-label={t('row.star', { title: task.title })}
            aria-pressed={task.starred}
            onClick={() => {
              tick();
              onStar(task);
            }}
          >
            <StarIcon on={task.starred} />
          </button>
        )}
        {sort && !pick && (
          <button
            type="button"
            className="grip"
            data-no-press
            aria-label={t('row.move', { title: task.title })}
            {...sort.handle}
          >
            <GripIcon />
          </button>
        )}
      </div>
    </li>
  );
}
