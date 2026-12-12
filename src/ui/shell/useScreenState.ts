import { useEffect, useState } from 'react';
import type { MenuSheet } from './Drawer';
import { useShortcuts } from './useShortcuts';

/** A list sheet: creating a new one, or the options of an existing one. */
export type ListSheetState = { mode: 'create' } | { mode: 'edit'; id: string } | null;

/**
 * The screen's own transient state: which sheet is open, the search text, the picked tasks.
 * Search and selection are mutually exclusive, and both are cleared when the view changes
 * (a pick never crosses views).
 */
export function useScreenState(startAdding = false, addRequest = 0) {
  const [sheet, setSheet] = useState<ListSheetState>(null);
  const [dataOpen, setDataOpen] = useState(false);
  const [trashOpen, setTrashOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [statsOpen, setStatsOpen] = useState(false);
  /** The finished tasks waiting for «delete all completed» to be confirmed. */
  const [clearIds, setClearIds] = useState<string[] | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [adding, setAdding] = useState(startAdding);
  // The icon shortcut asked for the add sheet while the app was already open.
  useEffect(() => {
    if (addRequest > 0) setAdding(true);
  }, [addRequest]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  /** A task's quick-action menu: which task, and where on the screen it opened. */
  const [rowMenu, setRowMenu] = useState<{ taskId: string; x: number; y: number } | null>(null);
  // `null` is off. While on, results come from ALL tasks, not just the current view.
  const [query, setQuery] = useState<string | null>(null);
  const [picked, setPicked] = useState<ReadonlySet<string> | null>(null);

  const toggleSearch = () => setQuery((q) => (q === null ? '' : null));
  useShortcuts({
    onNew: () => setAdding(true),
    onSearch: toggleSearch,
    onPalette: () => setPaletteOpen(true),
  });
  const openMenuSheet = (name: MenuSheet) =>
    ({ stats: setStatsOpen, archive: setArchiveOpen, trash: setTrashOpen })[name](true);

  return {
    sheet,
    setSheet,
    dataOpen,
    setDataOpen,
    trashOpen,
    clearIds,
    setClearIds,
    setTrashOpen,
    archiveOpen,
    setArchiveOpen,
    statsOpen,
    setStatsOpen,
    openMenuSheet,
    exportOpen,
    setExportOpen,
    adding,
    setAdding,
    menuOpen,
    setMenuOpen,
    paletteOpen,
    setPaletteOpen,
    rowMenu,
    setRowMenu,
    query,
    searching: query !== null && query.trim() !== '',
    picked,
    toggleSearch,
    setQuery,
    toggleSelecting: () => {
      setQuery(null);
      setPicked((cur) => (cur ? null : new Set()));
    },
    stopSelecting: () => setPicked(null),
    /** Long press on a row: selection starts with that row picked (search is left). */
    startSelecting: (id: string) => {
      setQuery(null);
      setPicked(new Set([id]));
    },
    pick: (id: string) =>
      setPicked((cur) => {
        const next = new Set(cur);
        if (!next.delete(id)) next.add(id);
        return next;
      }),
    /** The view changed: leave search and selection. */
    reset: () => {
      setPicked(null);
      setQuery(null);
    },
  };
}

export type ScreenState = ReturnType<typeof useScreenState>;
