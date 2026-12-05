import type { ShareCard, Task } from '@/core/model';
import { formatDue, formatTime } from '../i18n/format';
import type { I18n } from '../i18n';

/** What the shared picture of a task says, in the person's language. */
export function shareCardOf(task: Task, today: string, i18n: I18n): ShareCard {
  const { t, lang } = i18n;
  const card: ShareCard = {
    brand: t('app.name'),
    caption: t(task.intendedOn === today ? 'share.todayIntention' : 'share.intention'),
    title: task.title,
    footer: 'todo.nawy.app',
    rtl: lang === 'ar',
  };
  if (task.due) {
    const time = task.dueTime ? ` ${formatTime(task.dueTime, i18n)}` : '';
    card.detail = `${formatDue(task.due, today, i18n)}${time}`;
  }
  return card;
}
