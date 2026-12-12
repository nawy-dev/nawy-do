import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '@/ui/i18n';
import { LoadState } from '@/ui/shell/LoadState';
import { Empty } from '@/ui/tasks/Empty';

afterEach(cleanup);

const ar = (ui: React.ReactNode) => render(<I18nProvider lang="ar">{ui}</I18nProvider>);

describe('the card while loading', () => {
  it('shows grey rows, says it is loading to a screen reader, and is marked busy', () => {
    ar(<LoadState header={<h1>نواياي</h1>} failed={false} />);
    expect(screen.getByRole('status').textContent).toBe('جاري التحميل…');
    expect(document.querySelector('.card')?.getAttribute('aria-busy')).toBe('true');
    expect(document.querySelectorAll('.skeleton li').length).toBeGreaterThan(2);
    expect(document.querySelector('.skeleton')?.getAttribute('aria-hidden')).toBe('true');
    expect(screen.getByRole('heading', { name: 'نواياي' })).toBeTruthy();
  });

  it('when storage cannot open: the reason as an alert and a retry that reloads', () => {
    const reload = vi.fn();
    vi.stubGlobal('location', { ...window.location, reload });
    ar(<LoadState header={null} failed />);
    expect(screen.getByRole('alert').textContent).toMatch(/مش قادر أفتح التخزين/);
    expect(document.querySelector('.card')?.getAttribute('aria-busy')).toBe('false');
    fireEvent.click(screen.getByRole('button', { name: 'جرّب تاني' }));
    expect(reload).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });
});

describe('an empty view', () => {
  it('offers a button to add where adding makes sense, and it adds', () => {
    const onAdd = vi.fn();
    ar(<Empty kind="empty" text="مفيش نوايا لسه. ابدأ بأول نية." onAdd={onAdd} />);
    fireEvent.click(screen.getByRole('button', { name: 'أضف نية' }));
    expect(onAdd).toHaveBeenCalledTimes(1);
  });

  it('has no button where it does not (starred, search)', () => {
    ar(<Empty kind="search" text="مفيش نتايج. جرّب كلمة تانية." />);
    expect(screen.queryByRole('button')).toBeNull();
  });
});
