import type { ReactNode } from 'react';
import { ArchiveSheet, BackupSheet, TrashSheet } from './lazySheets';
import type { TasksScreenProps } from './types';
import type { ScreenState } from './useScreenState';

interface Props {
  p: TasksScreenProps;
  ui: ScreenState;
}

/** The sheets behind the side menu: the archive, the trash and «بياناتي». Rendered inside a Suspense. */
export function StorageSheets({ p, ui }: Props): ReactNode {
  return (
    <>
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
    </>
  );
}
