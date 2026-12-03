import { useEffect, useState } from 'react';
import { dueSummary, type DueSummary, type Selection } from '@/core/model';
import type { TasksApi } from '@/features/tasks';

/** What the «overdue and due today» notice on screen needs; absent while it is not to be shown. */
export interface DueNotice {
  overdue: number;
  today: number;
  onShow: () => void;
  onLater: () => void;
}

/**
 * What needed attention when the app opened, counted once so that adding a task later does not pop
 * the notice up mid-session. Hidden in «اليوم» itself and after «بعدين» or «اعرضها».
 */
export function useDueNotice(
  tasks: Pick<TasksApi, 'ready' | 'failed' | 'tasks'>,
  selection: Selection,
  today: () => string,
  showToday: () => void,
): DueNotice | undefined {
  const [due, setDue] = useState<DueSummary | undefined>(undefined);
  const [later, setLater] = useState(false);
  const { ready, tasks: all } = tasks;
  useEffect(() => {
    if (ready && due === undefined) setDue(dueSummary(all, today()));
  }, [ready, all, due, today]);

  if (due === undefined || tasks.failed || later || selection === 'today') return undefined;
  if (due.overdue + due.today === 0) return undefined;
  return {
    overdue: due.overdue,
    today: due.today,
    onShow: () => {
      showToday();
      setLater(true);
    },
    onLater: () => setLater(true),
  };
}
