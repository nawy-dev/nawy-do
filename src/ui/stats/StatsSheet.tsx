import { useMemo } from 'react';
import { computeStats, type Task } from '@/core/model';
import { useI18n } from '../i18n';
import { Illustration } from '../illustrations';
import { CloseIcon, IconButton } from '../primitives';
import { Sheet } from '../sheet';

interface Props {
  /** The tasks in the lists. */
  tasks: Task[];
  archived: Task[];
  today: string;
  dayOf: (ms: number) => string;
  onClose: () => void;
}

/** What was achieved: this month against last, the share done, the run of days, the week. */
export function StatsSheet({ tasks, archived, today, dayOf, onClose }: Props) {
  const { t, num } = useI18n();
  const s = useMemo(
    () => computeStats({ tasks, archived, today, dayOf }),
    [tasks, archived, today, dayOf],
  );
  const diff = s.thisMonth - s.lastMonth;
  const tallest = Math.max(1, ...s.week.map((d) => d.count));

  return (
    <Sheet label={t('stats.title')} onClose={onClose}>
      <div className="sheet-head">
        <h2 className="sheet-heading">{t('stats.title')}</h2>
        <IconButton label={t('common.close')} onClick={onClose}>
          <CloseIcon />
        </IconButton>
      </div>
      {s.total === 0 ? (
        <div className="empty" role="status">
          <Illustration name="done" />
          <p>{t('stats.empty')}</p>
        </div>
      ) : (
        <>
          <section className="stats-hero" aria-label={t('stats.thisMonth')}>
            <p className="stats-big">{num(s.thisMonth)}</p>
            <p className="stats-label">{t('stats.thisMonth')}</p>
            <p className="stats-delta">
              {diff === 0
                ? t('stats.deltaFlat')
                : t(diff > 0 ? 'stats.deltaUp' : 'stats.deltaDown', { count: num(Math.abs(diff)) })}
            </p>
          </section>
          <ul className="stats-cards">
            <li>
              <span className="stats-num">{num(s.active)}</span>
              {t('stats.active')}
            </li>
            <li>
              <span className="stats-num">{`${num(s.completionRate)}%`}</span>
              {t('stats.rate')}
            </li>
            <li>
              <span className="stats-num">{num(s.streak)}</span>
              {t('stats.streak')}
            </li>
          </ul>
          <h3 className="stats-h">{t('stats.week')}</h3>
          <ul className="stats-week">
            {s.week.map((d) => (
              <li
                key={d.day}
                className={d.day === today ? 'now' : undefined}
                aria-label={`${t(`stats.dayLong${d.weekday}`)}: ${num(d.count)}`}
              >
                <span className="stats-count" aria-hidden="true">
                  {num(d.count)}
                </span>
                <span
                  className="stats-bar"
                  aria-hidden="true"
                  style={{ blockSize: `${Math.max(6, Math.round((d.count / tallest) * 100))}%` }}
                />
                <span aria-hidden="true">{t(`stats.day${d.weekday}`)}</span>
              </li>
            ))}
          </ul>
          {s.top && (
            <>
              <h3 className="stats-h">{t('stats.top')}</h3>
              <div className="stats-top">
                <p className="stats-top-title">{s.top.title}</p>
                <p className="hint">{t('stats.topCount', { count: num(s.top.count) })}</p>
              </div>
            </>
          )}
        </>
      )}
      <p className="hint">{t('stats.hint')}</p>
    </Sheet>
  );
}
