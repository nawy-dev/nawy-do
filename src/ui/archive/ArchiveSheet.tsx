import type { Task } from '@/core/model';
import { useI18n } from '../i18n';
import { Illustration } from '../illustrations';
import { Button, CloseIcon, IconButton, TrashIcon } from '../primitives';
import { Sheet } from '../sheet';

interface Props {
  /** Newest first. */
  items: Task[];
  /** The current time, for «archived N days ago». */
  now: number;
  onRestore: (ids: string[]) => void;
  onDelete: (ids: string[]) => void;
  onClose: () => void;
}

const DAY = 24 * 60 * 60 * 1000;

/**
 * The archive: tasks put away on purpose. They show in no view and in no search; here each one
 * comes back as it was (list, date, state) or goes to the trash.
 */
export function ArchiveSheet({ items, now, onRestore, onDelete, onClose }: Props) {
  const { t, num } = useI18n();
  return (
    <Sheet label={t('archive.title')} onClose={onClose}>
      <div className="sheet-head">
        <h2 className="sheet-heading">{t('archive.title')}</h2>
        <IconButton label={t('common.close')} onClick={onClose}>
          <CloseIcon />
        </IconButton>
      </div>
      <p className="hint">{t('archive.hint')}</p>
      {items.length === 0 ? (
        <div className="empty" role="status">
          <Illustration name="empty" />
          <p>{t('archive.empty')}</p>
        </div>
      ) : (
        <ul className="trash-list">
          {items.map((task) => {
            const age = Math.max(0, Math.floor((now - (task.archivedAt ?? now)) / DAY));
            return (
              <li key={task.id} className="trash-item">
                <div className="trash-text">
                  <span className={`trash-title${task.status === 'done' ? ' done-title' : ''}`}>
                    {task.title}
                  </span>
                  <span className="trash-meta">
                    {age === 0 ? t('archive.today') : t('archive.ago', { days: num(age) })}
                    {task.status === 'done' && ` · ${t('archive.done')}`}
                  </span>
                </div>
                <Button variant="text" onClick={() => onRestore([task.id])}>
                  {t('archive.restore')}
                </Button>
                <IconButton
                  label={t('archive.deleteOne', { name: task.title })}
                  className="danger-icon"
                  onClick={() => onDelete([task.id])}
                >
                  <TrashIcon />
                </IconButton>
              </li>
            );
          })}
        </ul>
      )}
    </Sheet>
  );
}
