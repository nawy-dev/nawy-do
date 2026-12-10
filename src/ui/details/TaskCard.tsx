import { useState } from 'react';
import {
  listOf,
  skipPatch,
  type ShareImageResult,
  type Task,
  type TaskList,
  type TaskPatch,
} from '@/core/model';
import { useI18n } from '../i18n';
import { repeatLabel } from '../i18n/repeatLabel';
import { formatDue, formatTime } from '../i18n/format';
import {
  ArchiveIcon,
  CalendarIcon,
  CloseIcon,
  CopyIcon,
  DuplicateIcon,
  EditIcon,
  IconButton,
  ListIcon,
  RepeatIcon,
  ShareIcon,
  StarIcon,
  TodayIcon,
  TrashIcon,
} from '../primitives';
import { Sheet } from '../sheet';
import { ConfirmDelete } from './ConfirmDelete';
import { SnoozeRow } from './SnoozeRow';
import { taskText } from './taskText';

interface Props {
  task: Task;
  lists: TaskList[];
  today: string;
  /** The time of day now (`HH:MM`): what «snooze» counts from. */
  nowTime: string;
  onSave: (patch: TaskPatch) => void;
  onEdit: () => void;
  onRemove: () => void;
  onDuplicate: () => void;
  onArchive: () => void;
  /** Pins the task as today's intention, or unpins it when it already is. */
  onIntention: () => void;
  onClose: () => void;
  /** Copies text to the clipboard; resolves to whether it worked. */
  onCopy: (text: string) => Promise<boolean>;
  /** Present where the browser can share text. */
  /** Offered only for a task with a date. */
  onCalendar: () => void;
  onShare?: ((title: string, text: string) => Promise<boolean>) | undefined;
  /** Draws the task as a picture and shares or saves it. */
  onShareImage: () => Promise<ShareImageResult>;
}

type Note = 'card.copied' | 'card.imageShared' | 'card.imageSaved' | 'card.imageFailed';
const IMAGE_NOTE: Record<ShareImageResult, Note | null> = {
  shared: 'card.imageShared',
  saved: 'card.imageSaved',
  failed: 'card.imageFailed',
  cancelled: null,
};

/**
 * What a tap on a task opens: the task as it is, with quick actions (edit, copy, share, delete).
 * Only the star and the steps can be changed here; everything else is behind «Edit».
 */
export function TaskCard({
  task,
  lists,
  today,
  nowTime,
  onSave,
  onEdit,
  onRemove,
  onDuplicate,
  onArchive,
  onIntention,
  onClose,
  onCopy,
  onCalendar,
  onShare,
  onShareImage,
}: Props) {
  const i18n = useI18n();
  const { t } = i18n;
  const [note, setNote] = useState<Note | null>(null);
  const [confirming, setConfirming] = useState(false);
  const listId = listOf(task, lists);
  const skip = skipPatch(task, today);
  const list = lists.find((l) => l.id === listId);
  const text = () => taskText(task, today, i18n, list?.name);

  return (
    <Sheet label={t('card.title')} onClose={onClose} dock>
      <div className="sheet-head">
        <IconButton label={t('common.close')} onClick={onClose}>
          <CloseIcon />
        </IconButton>
        <button
          type="button"
          className={task.starred ? 'star on' : 'star'}
          aria-label={t('details.starred')}
          aria-pressed={task.starred}
          onClick={() => onSave({ starred: !task.starred })}
        >
          <StarIcon on={task.starred} />
        </button>
      </div>

      <h2
        className={task.status === 'done' ? 'card-title done-title' : 'card-title'}
        data-selectable
      >
        {task.title}
      </h2>

      {(list || task.due) && (
        <div className="card-meta">
          {list && (
            <span className="meta-chip" data-list-color={list.color}>
              <ListIcon />
              {list.name}
            </span>
          )}
          {task.due && (
            <span className="meta-chip">
              <CalendarIcon />
              {formatDue(task.due, today, i18n)}
              {task.dueTime ? ` · ${formatTime(task.dueTime, i18n)}` : ''}
              {task.repeat ? ` · ${repeatLabel(task, t, i18n.num)}` : ''}
            </span>
          )}
        </div>
      )}

      <SnoozeRow task={task} today={today} nowTime={nowTime} onSave={onSave} />

      {task.notes && (
        <p className="card-notes" data-selectable>
          {task.notes}
        </p>
      )}

      {task.steps && task.steps.length > 0 && (
        <ul className="card-steps" aria-label={t('steps.title')}>
          {task.steps.map((s) => (
            <li key={s.id} data-level={s.level}>
              <label>
                <input
                  type="checkbox"
                  checked={s.done}
                  onChange={() =>
                    onSave({
                      steps: task.steps!.map((x) => (x.id === s.id ? { ...x, done: !x.done } : x)),
                    })
                  }
                />
                <span className={s.done ? 'done-title' : undefined}>{s.title}</span>
              </label>
            </li>
          ))}
        </ul>
      )}

      {confirming ? (
        <ConfirmDelete onConfirm={onRemove} onCancel={() => setConfirming(false)} />
      ) : (
        <div className="card-actions" role="group" aria-label={t('card.actions')}>
          <button type="button" onClick={onEdit}>
            <EditIcon />
            {t('card.edit')}
          </button>
          <button type="button" onClick={onDuplicate}>
            <DuplicateIcon />
            {t('card.duplicate')}
          </button>
          <button
            type="button"
            onClick={() =>
              void onCopy(text()).then((ok) => {
                setNote(ok ? 'card.copied' : null);
              })
            }
          >
            <CopyIcon />
            {t('card.copy')}
          </button>
          {skip && (
            <button type="button" onClick={() => onSave(skip)}>
              <RepeatIcon />
              {t('card.skip')}
            </button>
          )}
          {task.due && (
            <button type="button" onClick={onCalendar}>
              <CalendarIcon />
              {t('card.calendar')}
            </button>
          )}
          {onShare && (
            <button type="button" onClick={() => void onShare(task.title, text())}>
              <ShareIcon />
              {t('card.share')}
            </button>
          )}
          {task.status === 'open' && (
            <button type="button" onClick={onIntention}>
              <TodayIcon />
              {t(task.intendedOn === today ? 'card.intentionOff' : 'card.intention')}
            </button>
          )}
          <button type="button" onClick={onArchive}>
            <ArchiveIcon />
            {t('card.archive')}
          </button>
          <button
            type="button"
            onClick={() => void onShareImage().then((r) => setNote(IMAGE_NOTE[r]))}
          >
            <ShareIcon />
            {t('card.shareImage')}
          </button>
          <button type="button" className="danger" onClick={() => setConfirming(true)}>
            <TrashIcon />
            {t('card.delete')}
          </button>
        </div>
      )}
      <p className="hint" role="status">
        {note ? t(note) : ''}
      </p>
    </Sheet>
  );
}
