import { useI18n } from '../i18n';
import { IconButton, MenuIcon, SearchIcon } from '../primitives';

interface Props {
  onMenu: () => void;
  onSearch: () => void;
  searchOn: boolean;
  /** Open tasks for today, and how to jump to that view; the chip hides when there is nothing to show. */
  today: { count: number; shown: boolean; onOpen: () => void };
}

/**
 * The app bar on a phone: the menu, the name, and two shortcuts that work from any list — search
 * and «today» with how many are still open. The wide layout has the side nav and the title bar for
 * both, so the shortcuts are hidden there (shell.css).
 */
export function ShellHeader({ onMenu, onSearch, searchOn, today }: Props) {
  const { t } = useI18n();
  return (
    <header className="side-head">
      <IconButton label={t('menu.drawer')} aria-haspopup="dialog" onClick={onMenu}>
        <MenuIcon />
      </IconButton>
      <p className="brand">{t('app.name')}</p>
      <span className="quick">
        {today.count > 0 && !today.shown && (
          <button
            type="button"
            className="today-chip"
            aria-label={t('header.today', { n: today.count })}
            onClick={today.onOpen}
          >
            {t('view.today')}
            <b>{today.count}</b>
          </button>
        )}
        <IconButton label={t('header.search')} aria-pressed={searchOn} onClick={onSearch}>
          <SearchIcon />
        </IconButton>
      </span>
    </header>
  );
}
