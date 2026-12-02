import { useCallback, useEffect, useState } from 'react';
import type { Task } from '@/core/model';
import type { TaskRepository } from '@/core/ports';

export interface ArchiveApi {
  /** The archived tasks, the most recently archived first. */
  items: Task[];
  archive: (ids: readonly string[]) => Promise<void>;
  /** Takes tasks back out of the archive, where they were. */
  restore: (ids: readonly string[]) => Promise<void>;
  /** Moves tasks from the archive to the trash (the trash is the way back). */
  remove: (ids: readonly string[]) => Promise<void>;
}

/** The archive: tasks put away without deleting them. Time is injected (D-005). */
export function useArchive(repo: TaskRepository, now: () => number): ArchiveApi {
  const [items, setItems] = useState<Task[]>([]);
  useEffect(() => repo.watchArchive(setItems, () => setItems([])), [repo]);

  const archive = useCallback(
    async (ids: readonly string[]) => {
      await repo.archiveMany(ids, now()).catch(() => undefined);
    },
    [repo, now],
  );
  const restore = useCallback(
    async (ids: readonly string[]) => {
      await repo.unarchiveMany(ids, now()).catch(() => undefined);
    },
    [repo, now],
  );
  const remove = useCallback(
    async (ids: readonly string[]) => {
      await repo.removeMany(ids, now()).catch(() => undefined);
    },
    [repo, now],
  );
  return { items, archive, restore, remove };
}
