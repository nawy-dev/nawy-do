import { useState, type ReactNode } from 'react';
import type { ShareImageResult, Task, TaskPatch } from '@/core/model';
import { useI18n } from '../i18n';
import {
  ArchiveIcon,
  CalendarIcon,
  ChevronIcon,
  CopyIcon,
  DuplicateIcon,
  EditIcon,
  RepeatIcon,
  ShareIcon,
  TodayIcon,
  TrashIcon,
} from '../primitives';
import { useDocked } from '../sheet/useDocked';
import { ConfirmDelete } from './ConfirmDelete';

export type Note = 'card.copied' | 'card.imageShared' | 'card.imageSaved' | 'card.imageFailed';
const IMAGE_NOTE: Record<ShareImageResult, Note | null> = {
  shared: 'card.imageShared',
  saved: 'card.imageSaved',
  failed: 'card.imageFailed',
  cancelled: null,
};

interface Props {
  task: Task;
  today: string;
  /** The patch that skips a repeating task's next time, when it has one. */
  skip: TaskPatch | null | undefined;
  /** The task as plain text (copy and share). */
  text: () => string;
  onEdit: () => void;
  onDuplicate: () => void;
  onArchive: () => void;
  onIntention: () => void;
  onRemove: () => void;
  onCalendar: () => void;
  onShare?: ((title: string, text: string) => Promise<boolean>) | undefined;
  onShareImage: () => Promise<ShareImageResult>;
  onCopy: (text: string) => Promise<boolean>;
  onSave: (patch: TaskPatch) => void;
  onNote: (note: Note | null) => void;
}

interface Action {
  key: string;
  label: string;
  icon: ReactNode;
  run: () => void;
  danger?: boolean;
}

/**
 * The quick actions of a task card. A phone shows the few used most (edit, today, share, copy) and
 * keeps the rest behind «More actions»; where the details are a side pane there is room, so all show.
 */
export function CardActions(p: Props) {
  const { t } = useI18n();
  const room = useDocked(true);
  const [more, setMore] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const { task } = p;
  const primary: Action[] = [
    { key: 'edit', label: t('card.edit'), icon: <EditIcon />, run: p.onEdit },
  ];
  if (task.status === 'open')
    primary.push({
      key: 'intention',
      label: t(task.intendedOn === p.today ? 'card.intentionOff' : 'card.intention'),
      icon: <TodayIcon />,
      run: p.onIntention,
    });
  if (p.onShare) {
    const share = p.onShare;
    primary.push({
      key: 'share',
      label: t('card.share'),
      icon: <ShareIcon />,
      run: () => void share(task.title, p.text()),
    });
  }
  primary.push({
    key: 'copy',
    label: t('card.copy'),
    icon: <CopyIcon />,
    run: () => void p.onCopy(p.text()).then((ok) => p.onNote(ok ? 'card.copied' : null)),
  });
  const rest: Action[] = [
    { key: 'duplicate', label: t('card.duplicate'), icon: <DuplicateIcon />, run: p.onDuplicate },
  ];
  const { skip } = p;
  if (skip)
    rest.push({
      key: 'skip',
      label: t('card.skip'),
      icon: <RepeatIcon />,
      run: () => p.onSave(skip),
    });
  if (task.due)
    rest.push({
      key: 'calendar',
      label: t('card.calendar'),
      icon: <CalendarIcon />,
      run: p.onCalendar,
    });
  rest.push(
    { key: 'archive', label: t('card.archive'), icon: <ArchiveIcon />, run: p.onArchive },
    {
      key: 'image',
      label: t('card.shareImage'),
      icon: <ShareIcon />,
      run: () => void p.onShareImage().then((r) => p.onNote(IMAGE_NOTE[r])),
    },
    {
      key: 'delete',
      label: t('card.delete'),
      icon: <TrashIcon />,
      run: () => setConfirming(true),
      danger: true,
    },
  );
  if (confirming)
    return <ConfirmDelete onConfirm={p.onRemove} onCancel={() => setConfirming(false)} />;
  const shown = room || more ? [...primary, ...rest] : primary;
  return (
    <div className="card-actions" role="group" aria-label={t('card.actions')}>
      {shown.map((a) => (
        <button
          key={a.key}
          type="button"
          className={a.danger ? 'danger' : undefined}
          onClick={a.run}
        >
          {a.icon}
          {a.label}
        </button>
      ))}
      {!room && (
        <button
          type="button"
          className="more-tile"
          aria-expanded={more}
          onClick={() => setMore(!more)}
        >
          <ChevronIcon />
          {t(more ? 'card.less' : 'card.more')}
        </button>
      )}
    </div>
  );
}
