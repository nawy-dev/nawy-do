import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '@/ui/i18n';
import { ShellHeader } from '@/ui/shell/ShellHeader';

afterEach(cleanup);

function header(today: { count: number; shown: boolean }) {
  const fns = { onMenu: vi.fn(), onSearch: vi.fn(), onOpen: vi.fn() };
  render(
    <I18nProvider lang="ar">
      <ShellHeader
        onMenu={fns.onMenu}
        onSearch={fns.onSearch}
        searchOn={false}
        today={{ ...today, onOpen: fns.onOpen }}
      />
    </I18nProvider>,
  );
  return fns;
}

describe('the phone app bar', () => {
  it('shows today with its open count and jumps to it', () => {
    const f = header({ count: 3, shown: false });
    const chip = screen.getByRole('button', { name: 'نوايا اليوم: 3' });
    expect(chip.textContent).toContain('3');
    fireEvent.click(chip);
    expect(f.onOpen).toHaveBeenCalledTimes(1);
  });

  it('hides the chip when today is empty or already showing', () => {
    header({ count: 0, shown: false });
    expect(screen.queryByRole('button', { name: /نوايا اليوم/ })).toBeNull();
    cleanup();
    header({ count: 4, shown: true });
    expect(screen.queryByRole('button', { name: /نوايا اليوم/ })).toBeNull();
  });

  it('opens the menu and search from the bar', () => {
    const f = header({ count: 0, shown: false });
    fireEvent.click(screen.getByRole('button', { name: 'بحث في كل النوايا' }));
    expect(f.onSearch).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getAllByRole('button')[0]!);
    expect(f.onMenu).toHaveBeenCalledTimes(1);
  });
});
