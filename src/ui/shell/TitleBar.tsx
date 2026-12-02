import { Suspense, useCallback, useState } from 'react';
import { createPortal } from 'react-dom';
import { SORT_MODES, type SortMode } from '@/core/model';
import { useI18n } from '../i18n';
import { Button, IconButton, SearchIcon, SortIcon } from '../primitives';
import { ShortcutsSheet } from './lazySheets';
import { MoreMenu, type MenuAction } from './MoreMenu';
import { useHelpKey } from './useShortcuts';

interface Props {
  title: string;
  searchOn: boolean;
  selecting: boolean;
  /** Present when a list is open: its options. */
  onListOptions?: (() => void) | undefined;
  onSearch: () => void;
  onSelect: () => void;
  /** Present when finished tasks are showing: asks to delete them all. */
  onClearDone?: (() => void) | undefined;
  /** Present when finished tasks are showing: puts them all in the archive. */
  onArchiveDone?: (() => void) | undefined;
  /** Present when there is something to export: opens the text export. */
  onExport?: (() => void) | undefined;
  /** Present when the view can be sorted: the current mode and how to change it. */
  sort?: { mode: SortMode; onChange: (mode: SortMode) => void } | undefined;
}

/** The heading, search, the sort arrows and the «more» menu (select, list options). */
export function TitleBar(p: Props) {
  const { t } = useI18n();
  const [help, setHelp] = useState(false);
  const openHelp = useCallback(() => setHelp(true), []);
  useHelpKey(openHelp);
  const actions: MenuAction[] = [{ label: t('menu.select'), onPick: p.onSelect }];
  if (p.onClearDone) actions.push({ label: t('menu.clearDone'), onPick: p.onClearDone });
  if (p.onArchiveDone) actions.push({ label: t('menu.archiveDone'), onPick: p.onArchiveDone });
  if (p.onExport) actions.push({ label: t('menu.export'), onPick: p.onExport });
  if (p.onListOptions) actions.push({ label: t('menu.listOptions'), onPick: p.onListOptions });
  actions.push({ label: t('menu.shortcuts'), onPick: openHelp });
  const sorts: MenuAction[] = SORT_MODES.map((mode) => ({
    label: t(`sort.${mode}`),
    checked: p.sort?.mode === mode,
    onPick: () => p.sort?.onChange(mode),
  }));
  return (
    <div className="title-row">
      <h1>{p.title}</h1>
      <span className="title-actions">
        {p.selecting ? (
          <Button variant="text" onClick={p.onSelect}>
            {t('menu.done')}
          </Button>
        ) : (
          <>
            {p.sort && <MoreMenu label={t('menu.sort')} icon={<SortIcon />} actions={sorts} />}
            <IconButton label={t('menu.search')} aria-pressed={p.searchOn} onClick={p.onSearch}>
              <SearchIcon />
            </IconButton>
            <MoreMenu actions={actions} />
          </>
        )}
      </span>
      {help &&
        createPortal(
          <Suspense fallback={null}>
            <ShortcutsSheet onClose={() => setHelp(false)} />
          </Suspense>,
          document.body,
        )}
    </div>
  );
}
