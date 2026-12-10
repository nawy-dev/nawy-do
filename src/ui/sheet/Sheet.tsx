import { useEffect, useRef, type FormEvent, type ReactNode } from 'react';
import { useBackClose } from './useBackClose';
import { useDocked } from './useDocked';
import { useFocusTrap } from './useFocusTrap';
import { useSwipeClose } from './useSwipeClose';

interface Props {
  /** Accessible name of the dialog. */
  label: string;
  onClose: () => void;
  /** When given, the content is a `<form>` and this is its submit handler (default prevented). */
  onSubmit?: () => void;
  /** On a wide screen this sheet is a pane beside the list, not a modal on top of it. */
  dock?: boolean;
  children: ReactNode;
}

/**
 * The one bottom sheet (a centred card on wide screens). Closes on backdrop tap, Escape, the
 * system Back button, or a drag down from the handle. A `dock` sheet on a very wide screen is a pane
 * beside the list instead: not modal, so the list stays usable, and no focus trap.
 */
export function Sheet({ label, onClose, onSubmit, dock = false, children }: Props) {
  const docked = useDocked(dock);
  useBackClose(onClose);
  const { sheet, grab } = useSwipeClose(onClose);
  const trap = useFocusTrap<HTMLDivElement>();
  const self = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      // Sheets stack (the palette over the details pane): Escape closes only the topmost.
      const all = document.querySelectorAll('.sheet');
      if (all[all.length - 1] === self.current) onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const body = onSubmit ? (
    <form
      className="grid gap-3"
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        onSubmit();
      }}
    >
      {children}
    </form>
  ) : (
    <div className="grid gap-3">{children}</div>
  );

  return (
    <div
      className="backdrop"
      data-dock={docked ? '' : undefined}
      onClick={docked ? undefined : onClose}
    >
      <div
        ref={(node) => {
          self.current = node;
          sheet.current = node;
          trap.ref.current = node;
        }}
        className="sheet"
        tabIndex={-1}
        onKeyDown={docked ? undefined : trap.onKeyDown}
        role="dialog"
        aria-modal={!docked}
        aria-label={label}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-grab" aria-hidden="true" {...grab}>
          <span />
        </div>
        {body}
      </div>
    </div>
  );
}
