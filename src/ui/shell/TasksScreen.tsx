import { Suspense, useRef } from 'react';
import {
  countsFor,
  isSortable,
  resolveSelection,
  searchTasks,
  selectedListId,
  tasksIn,
} from '@/core/model';
import { useI18n } from '../i18n';
import { IconButton, MenuIcon } from '../primitives';
import { AddButton, AddSheet, TaskList as Tasks } from '../tasks';
import '../styles/index.css';
import { ClearDoneSheet } from './ClearDoneSheet';
import { Drawer } from './Drawer';
import { ArchiveSheet, BackupSheet, ExportSheet, TrashSheet } from './lazySheets';
import { RemovedToast } from './RemovedToast';
import { InputBar } from './InputBar';
import { Notices } from './Notices';
import { TaskSheets } from './TaskSheets';
import { ListSheets } from './ListSheets';
import { Nav, navOrder } from './Nav';
import { TitleBar } from './TitleBar';
import type { TasksScreenProps } from './types';
import { usePageSwipe } from './usePageSwipe';
import { useScreenState } from './useScreenState';

export type { ArchiveProps, DataProps, TasksScreenProps, TrashProps } from './types';

/** The whole screen as a function of its props: easy to test and to preview without a database. */
export function TasksScreen(p: TasksScreenProps) {
  const { t } = useI18n();
  const ui = useScreenState(p.focusAdd === true, p.addRequest);
  const selection = resolveSelection(p.selection, p.lists);
  const list = p.lists.find((l) => l.id === selectedListId(selection));
  const visible =
    ui.searching && ui.query !== null
      ? searchTasks(p.tasks, ui.query)
      : tasksIn(p.tasks, p.lists, selection, p.today);
  const doneIds = ui.searching ? [] : visible.filter((x) => x.status === 'done').map((x) => x.id);
  const { editing } = p;
  const viewTitle = list
    ? list.name
    : t(`view.${selection as 'main' | 'today' | 'starred' | 'scheduled'}`);

  const openData = () => {
    p.data.onOpen();
    ui.setDataOpen(true);
  };
  const order = navOrder(p.lists);
  const main = useRef<HTMLElement>(null);
  const pager = useRef<HTMLDivElement>(null);
  usePageSwipe(main, pager, {
    canStep: (delta) => order[order.indexOf(selection) + delta] !== undefined,
    onStep: (delta) => {
      ui.reset();
      p.onSelect(order[order.indexOf(selection) + delta]!);
    },
    enabled: ui.picked === null && ui.query === null,
  });

  const header = (
    <>
      <TitleBar
        title={viewTitle}
        searchOn={ui.query !== null}
        selecting={ui.picked !== null}
        onSearch={ui.toggleSearch}
        onSelect={ui.toggleSelecting}
        onClearDone={doneIds.length > 0 ? () => ui.setClearIds(doneIds) : undefined}
        onArchiveDone={doneIds.length > 0 ? () => p.onArchive(doneIds) : undefined}
        onExport={visible.length > 0 ? () => ui.setExportOpen(true) : undefined}
        sort={
          isSortable(selection) && !ui.searching ? { mode: p.sort, onChange: p.onSort } : undefined
        }
        onListOptions={list ? () => ui.setSheet({ mode: 'edit', id: list.id }) : undefined}
      />
      <InputBar
        lists={p.lists}
        picked={ui.picked}
        query={ui.query}
        onQuery={ui.setQuery}
        onMoveMany={p.onMoveMany}
        onCompleteMany={p.onCompleteMany}
        onDone={ui.stopSelecting}
        onCancel={ui.stopSelecting}
      />
    </>
  );

  return (
    <div className="shell">
      <header className="side-head">
        <IconButton
          label={t('menu.drawer')}
          aria-haspopup="dialog"
          onClick={() => ui.setMenuOpen(true)}
        >
          <MenuIcon />
        </IconButton>
        <p className="brand">{t('app.name')}</p>
      </header>
      <Nav
        selection={selection}
        counts={countsFor(p.tasks, p.lists, p.today)}
        lists={p.lists}
        onSelect={(s) => {
          ui.reset();
          p.onSelect(s);
        }}
        onNewList={() => ui.setSheet({ mode: 'create' })}
      />
      <main className="main" ref={main}>
        <Notices p={p} onOpenData={openData} />
        <div className="pager" ref={pager}>
          {p.failed ? (
            <div className="card">
              {header}
              <p className="status" role="alert">
                {t('notice.storageFailed')}
              </p>
            </div>
          ) : !p.ready ? (
            <div className="card">
              {header}
              <p className="status">{t('notice.loading')}</p>
            </div>
          ) : (
            <Tasks
              tasks={visible}
              today={p.today}
              view={ui.searching ? 'search' : selection}
              onToggle={p.onToggle}
              onStar={p.onStar}
              onOpen={p.onOpen}
              sort={p.sort}
              onLongPress={(t) => ui.startSelecting(t.id)}
              onMove={p.onMove}
              onDropOnList={(id, target) =>
                p.onMoveMany([id], target === 'main' ? undefined : target)
              }
              picked={ui.picked ?? undefined}
              onPick={ui.pick}
              header={header}
            />
          )}
        </div>
      </main>
      {ui.picked === null && ui.query === null && <AddButton onClick={() => ui.setAdding(true)} />}
      {ui.menuOpen && (
        <Drawer
          onClose={() => ui.setMenuOpen(false)}
          offers={p.offers}
          onData={openData}
          onArchive={() => ui.setArchiveOpen(true)}
          archiveCount={p.archive.items.length}
          onTrash={() => ui.setTrashOpen(true)}
          trashCount={p.trash.items.length}
        />
      )}
      {ui.adding && (
        <AddSheet
          today={p.today}
          lists={p.lists}
          onAdd={p.onAdd}
          onClose={() => ui.setAdding(false)}
        />
      )}
      {editing && (
        <TaskSheets
          key={editing.id}
          task={editing}
          lists={p.lists}
          today={p.today}
          newId={p.newId}
          onSave={(patch) => p.onSave(editing, patch)}
          onRemove={() => p.onRemove(editing)}
          onArchive={() => p.onArchive([editing.id])}
          onDuplicate={() => p.onDuplicate(editing)}
          onClose={p.onClose}
          onCopy={p.onCopy}
          onCalendar={() => p.onCalendar(editing)}
          onShare={p.onShare}
        />
      )}
      <ListSheets
        sheet={ui.sheet}
        lists={p.lists}
        onClose={() => ui.setSheet(null)}
        onSelect={p.onSelect}
        onAdd={p.onAddList}
        onEdit={p.onEditList}
        onDelete={p.onDeleteList}
        onMove={p.onMoveList}
      />
      <Suspense fallback={null}>
        {ui.archiveOpen && (
          <ArchiveSheet
            items={p.archive.items}
            now={p.archive.now}
            onRestore={p.archive.onRestore}
            onDelete={p.archive.onDelete}
            onClose={() => ui.setArchiveOpen(false)}
          />
        )}
        {ui.trashOpen && (
          <TrashSheet
            items={p.trash.items}
            now={p.trash.now}
            listsFull={p.trash.listsFull}
            onRestore={p.trash.onRestore}
            onDelete={p.trash.onDelete}
            onClose={() => ui.setTrashOpen(false)}
          />
        )}
        {ui.dataOpen && <BackupSheet {...p.data} onClose={() => ui.setDataOpen(false)} />}
        {ui.clearIds && (
          <ClearDoneSheet
            count={ui.clearIds.length}
            onConfirm={() => {
              p.onRemoveMany(ui.clearIds ?? []);
              ui.setClearIds(null);
            }}
            onClose={() => ui.setClearIds(null)}
          />
        )}
        <RemovedToast p={p} />
        {ui.exportOpen && (
          <ExportSheet
            p={p}
            title={viewTitle}
            tasks={visible}
            onClose={() => ui.setExportOpen(false)}
          />
        )}
      </Suspense>
    </div>
  );
}
