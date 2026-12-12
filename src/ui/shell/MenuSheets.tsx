import type { ReactNode } from 'react';
import {
  ArchiveSheet,
  BackupSheet,
  CommandPalette,
  RowMenu,
  StatsSheet,
  TrashSheet,
} from './lazySheets';
import type { TasksScreenProps } from './types';
import type { ScreenState } from './useScreenState';

interface Props {
  p: TasksScreenProps;
  ui: ScreenState;
}

/** The sheets behind the side menu (statistics, the archive, the trash, «بياناتي») and the palette. Inside a Suspense. */
export function MenuSheets({ p, ui }: Props): ReactNode {
  const menuTask = ui.rowMenu && p.tasks.find((x) => x.id === ui.rowMenu?.taskId);
  return (
    <>
      {ui.statsOpen && (
        <StatsSheet
          tasks={p.tasks}
          archived={p.stats.archived}
          today={p.today}
          dayOf={p.stats.dayOf}
          onClose={() => ui.setStatsOpen(false)}
        />
      )}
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
      {ui.paletteOpen && <CommandPalette p={p} ui={ui} />}
      {ui.rowMenu && menuTask && <RowMenu task={menuTask} at={ui.rowMenu} p={p} ui={ui} />}
      {ui.dataOpen && <BackupSheet {...p.data} onClose={() => ui.setDataOpen(false)} />}
    </>
  );
}
