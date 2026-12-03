import { snoozeOptions, snoozePatch, type Task, type TaskPatch } from '@/core/model';
import { useI18n } from '../i18n';
import { formatTime } from '../i18n/format';
import { Chip } from '../primitives';

interface Props {
  task: Task;
  today: string;
  nowTime: string;
  onSave: (patch: TaskPatch) => void;
}

/** The choices that need a time of day to mean anything; «in an hour» is already a moment. */
const SHOWS_TIME = new Set(['tonight', 'tomorrow', 'nextWeek']);

/**
 * One-tap postponing on a task card: «in 10 minutes», «in an hour», «tonight», «tomorrow»,
 * «next week». Shown only for an open, dated, non-repeating task. The card stays open, so the date
 * chip above it shows where the task went.
 */
export function SnoozeRow({ task, today, nowTime, onSave }: Props) {
  const i18n = useI18n();
  const options = snoozeOptions(task, today, nowTime);
  if (options.length === 0) return null;
  return (
    <div className="snooze">
      <span className="snooze-label">{i18n.t('snooze.title')}</span>
      <span className="chips" role="group" aria-label={i18n.t('snooze.title')}>
        {options.map((o) => (
          <Chip key={o.key} onClick={() => onSave(snoozePatch(o))}>
            {i18n.t(`snooze.${o.key}`)}
            {SHOWS_TIME.has(o.key) && o.dueTime !== '' ? ` · ${formatTime(o.dueTime, i18n)}` : ''}
          </Chip>
        ))}
      </span>
    </div>
  );
}
