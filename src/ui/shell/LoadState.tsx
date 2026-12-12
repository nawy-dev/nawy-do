import type { ReactNode } from 'react';
import { useT } from '../i18n';
import { Button } from '../primitives';

/** How wide each placeholder line is (a share of the row), so the rows look like different titles. */
const LINES = [72, 54, 80, 46];

/**
 * What the list card shows before there are tasks to show: grey rows where the tasks will be (so
 * the card keeps its height and nothing jumps when they arrive) while the database opens, or the
 * reason and a retry if it could not be opened.
 */
export function LoadState({ header, failed }: { header: ReactNode; failed: boolean }) {
  const t = useT();
  return (
    <div className="card" aria-busy={!failed}>
      {header}
      {failed ? (
        <div className="empty">
          <p role="alert">{t('notice.storageFailed')}</p>
          <Button onClick={() => window.location.reload()}>{t('notice.retry')}</Button>
        </div>
      ) : (
        <>
          <p className="sr-only" role="status">
            {t('notice.loading')}
          </p>
          <ul className="skeleton" aria-hidden="true">
            {LINES.map((w) => (
              <li key={w}>
                <span className="sk-dot" />
                <span className="sk-line" style={{ inlineSize: `${w}%` }} />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
