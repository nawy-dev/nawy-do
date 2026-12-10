import { useEffect, useId, useState, type KeyboardEvent } from 'react';
import { useI18n } from '../i18n';
import { Sheet } from '../sheet';
import { paletteGroups } from './paletteItems';
import type { TasksScreenProps } from './types';
import type { ScreenState } from './useScreenState';

interface Props {
  p: TasksScreenProps;
  ui: ScreenState;
}

/**
 * «Ctrl+K»: one box to get anywhere. Type to find a task or a command (a view, a list, a new
 * intention, the archive…), Up/Down to choose, Enter to go, Escape to leave. A combobox: focus
 * stays in the field while the list shows which option is active.
 */
export function CommandPalette({ p, ui }: Props) {
  const { t } = useI18n();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const base = useId();
  const close = () => ui.setPaletteOpen(false);
  // Closes first, then does it: a sheet the action opens must not be closed along with the palette.
  const go = (run: () => void) => () => {
    close();
    run();
  };
  const groups = paletteGroups(query, {
    t,
    tasks: p.tasks,
    lists: p.lists,
    actions: {
      onNew: () => ui.setAdding(true),
      onSearch: () => ui.query === null && ui.toggleSearch(),
      onSelect: (s) => {
        ui.reset();
        p.onSelect(s);
      },
      onMenu: (target) => {
        if (target === 'data') {
          p.data.onOpen();
          ui.setDataOpen(true);
        } else ui.openMenuSheet(target);
      },
      onOpenTask: p.onOpen,
    },
  });
  const items = groups.flatMap((g) => g.items);
  const current = Math.min(active, items.length - 1);
  const optionId = (i: number) => `${base}-${i}`;

  useEffect(() => {
    document.getElementById(optionId(current))?.scrollIntoView?.({ block: 'nearest' });
  });

  const chosen = items[current];
  const onKeyDown = (e: KeyboardEvent) => {
    const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (step !== 0 && items.length > 0) {
      e.preventDefault();
      setActive((current + step + items.length) % items.length);
    } else if (e.key === 'Enter' && chosen) {
      e.preventDefault();
      go(chosen.run)();
    }
  };

  let index = -1;
  return (
    <Sheet label={t('palette.title')} onClose={close}>
      <div className="palette">
        <input
          className="palette-input"
          type="text"
          role="combobox"
          aria-expanded="true"
          aria-controls={`${base}-list`}
          aria-activedescendant={items.length > 0 ? optionId(current) : undefined}
          aria-label={t('palette.title')}
          placeholder={t('palette.placeholder')}
          value={query}
          autoFocus
          autoComplete="off"
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
        />
        <div className="palette-list" id={`${base}-list`} role="listbox">
          {items.length === 0 && <p className="palette-empty">{t('palette.empty')}</p>}
          {groups.map((g) => (
            <div key={g.id} role="group" aria-label={t(`palette.${g.id}`)}>
              <p className="palette-group" aria-hidden="true">
                {t(`palette.${g.id}`)}
              </p>
              {g.items.map((item) => {
                const i = ++index;
                return (
                  <div
                    key={item.id}
                    id={optionId(i)}
                    role="option"
                    aria-selected={i === current}
                    className="palette-item"
                    onMouseMove={() => setActive(i)}
                    onClick={go(item.run)}
                  >
                    <span className="palette-label">{item.label}</span>
                    {item.hint && <span className="palette-hint">{item.hint}</span>}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </Sheet>
  );
}
