import type { ReactNode } from 'react';
import {
  canReorder,
  groupScheduled,
  groupTasks,
  intentionOf,
  isSortable,
  sortOpen,
  type SortMode,
  selectedListId,
  type Selection,
  type Task,
} from '@/core/model';
import { useWarmCelebration } from '../celebrate';
import { Illustration, type IllustrationName } from '../illustrations';
import { useI18n } from '../i18n';
import { ChevronIcon } from '../primitives';
import { SortableItem, SortableList, type SortState } from '../sortable';
import { TaskRow } from './TaskRow';

interface Props {
  tasks: Task[];
  today: string;
  view: Selection | 'search';
  onToggle: (task: Task) => void;
  onStar: (task: Task) => void;
  onOpen: (task: Task) => void;
  sort: SortMode;
  onLongPress?: (task: Task) => void;
  onMove: (id: string, toIndex: number, shown: readonly string[]) => void;
  /** Dropping a row on a list in the navigation: the task id and the target (`main` or a list id). */
  onDropOnList?: (id: string, target: string) => void;
  /** Selection mode when present. */
  picked?: ReadonlySet<string>;
  onPick?: (id: string) => void;
  /** The title bar (and search field): drawn at the top of the first card. */
  header?: ReactNode;
  /** The task whose details are open beside the list (marked in the list). */
  openId?: string | undefined;
  /** A row's quick-action menu was asked for, at this place on the screen. */
  onMenu?: (task: Task, x: number, y: number) => void;
}

export function TaskList({
  tasks,
  today,
  view,
  onToggle,
  onStar,
  onOpen,
  sort,
  onLongPress,
  onMove,
  onDropOnList,
  picked,
  onPick,
  header,
  openId,
  onMenu,
}: Props) {
  const { t, num } = useI18n();
  useWarmCelebration();
  const grouped = groupTasks(view === 'starred' ? tasks.filter((t) => t.starred) : tasks);
  const openSorted = isSortable(view) ? sortOpen(grouped.open, sort) : grouped.open;
  const canSort = !picked && canReorder(view, grouped.open.length, sort);

  const card = (children: ReactNode) => (
    <div className="card">
      {header}
      {children}
    </div>
  );

  // The only open task this view still shows, if there is just one: finishing it clears the view.
  let lastId: string | undefined;

  const row = (t: Task, sort?: SortState) => (
    <TaskRow
      key={t.id}
      last={t.id === lastId}
      task={t}
      today={today}
      onToggle={onToggle}
      onStar={onStar}
      onOpen={onOpen}
      onLongPress={onLongPress}
      onMenu={onMenu}
      sort={sort}
      open={t.id === openId}
      pick={picked && onPick ? { on: picked.has(t.id), onToggle: () => onPick(t.id) } : undefined}
    />
  );

  const rows = (list: Task[], label: string) => (
    <ul className="list" aria-label={label}>
      {list.map((t) => row(t))}
    </ul>
  );

  const sortableRows = (list: Task[], label: string) => {
    const byId = new Map(list.map((t) => [t.id, t]));
    return (
      <SortableList
        ids={list.map((t) => t.id)}
        ariaLabel={label}
        describe={(id) => byId.get(id)?.title ?? ''}
        onMove={(id, to) =>
          onMove(
            id,
            to,
            list.map((t) => t.id),
          )
        }
        onDropOnList={onDropOnList}
        currentTarget={selectedListId(view) ?? 'main'}
      >
        {(ordered) =>
          ordered.map((id) => {
            const t = byId.get(id);
            return t ? (
              <SortableItem key={id} id={id}>
                {(sort) => row(t, sort)}
              </SortableItem>
            ) : null;
          })
        }
      </SortableList>
    );
  };

  if (view === 'scheduled' || view === 'today') {
    // «نية اليوم» sits on top on its own, and is not repeated in the groups below it.
    const pinned = view === 'today' ? intentionOf(tasks, today) : undefined;
    const g = groupScheduled(pinned ? tasks.filter((x) => x.id !== pinned.id) : tasks, today);
    const left = [
      ...(pinned?.status === 'open' ? [pinned] : []),
      ...g.overdue,
      ...g.today,
      ...g.upcoming,
    ];
    lastId = left.length === 1 ? left[0]?.id : undefined;
    if (!pinned && g.overdue.length + g.today.length + g.upcoming.length === 0) {
      return card(<Empty kind="inbox" text={t(`empty.${view}`)} />);
    }
    return card(
      <>
        {pinned && (
          <section className="intention">
            <h2>{t('group.intention')}</h2>
            {rows([pinned], t('group.intention'))}
          </section>
        )}
        {g.overdue.length > 0 && (
          <section>
            <h2>{t('group.overdue')}</h2>
            {rows(g.overdue, t('group.overdue'))}
          </section>
        )}
        {g.today.length > 0 && (
          <section>
            <h2>{t('group.today')}</h2>
            {rows(g.today, t('group.today'))}
          </section>
        )}
        {g.upcoming.length > 0 && (
          <section>
            <h2>{t('group.upcoming')}</h2>
            {rows(g.upcoming, t('group.upcoming'))}
          </section>
        )}
      </>,
    );
  }

  const { done } = grouped;
  const open = openSorted;
  if (view !== 'search' && open.length === 1) lastId = open[0]?.id;
  return (
    <>
      {card(
        open.length === 0 && done.length === 0 ? (
          <Empty
            kind={view === 'search' ? 'search' : 'empty'}
            text={t(
              `empty.${selectedListId(view) !== undefined ? 'list' : (view as 'main' | 'starred' | 'search')}`,
            )}
          />
        ) : open.length > 0 ? (
          canSort ? (
            sortableRows(open, t('group.tasks'))
          ) : (
            rows(open, t('group.tasks'))
          )
        ) : done.length > 0 && view !== 'search' ? (
          <Empty kind="done" text={t('empty.allDone')} sub={t('empty.allDoneSub')} />
        ) : null,
      )}
      {done.length > 0 && (
        <details className="done-section">
          <summary>
            <span className="chev">
              <ChevronIcon />
            </span>
            {t('group.doneCount', { count: num(done.length) })}
          </summary>
          {rows(done, t('group.done'))}
        </details>
      )}
    </>
  );
}

function Empty({ kind, text, sub }: { kind: IllustrationName; text: string; sub?: string }) {
  return (
    <div className={kind === 'done' ? 'empty cleared' : 'empty'}>
      <Illustration name={kind} />
      <p className={sub ? 'empty-title' : undefined}>{text}</p>
      {sub && <p>{sub}</p>}
    </div>
  );
}
