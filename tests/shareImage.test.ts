import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ShareCard } from '@/core/model';
import { renderShareCard, shareCardImage } from '@/app/shareImage';

const card: ShareCard = {
  brand: 'ناوي تو دو',
  caption: 'نية اليوم',
  title: 'أكلم أمي وأسألها عن الدوا',
  detail: 'بكرة 5:00 م',
  footer: 'todo.nawy.app',
  rtl: true,
};

// jsdom has no canvas: a recording stand-in is enough to see what gets drawn.
function stubCanvas(blob: Blob | null = new Blob(['png'], { type: 'image/png' })) {
  const drawn: string[] = [];
  const ctx = new Proxy(
    { measureText: (s: string) => ({ width: s.length * 10 }) },
    {
      get: (target, key) =>
        key in target
          ? (target as Record<string | symbol, unknown>)[key]
          : key === 'fillText'
            ? (text: string) => drawn.push(text)
            : () => undefined,
      set: () => true,
    },
  );
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    ctx as unknown as CanvasRenderingContext2D,
  );
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((cb) => cb(blob));
  return drawn;
}

// The icon never loads in jsdom: say so at once, and the card is drawn without it.
function failIconLoad(this: HTMLImageElement) {
  queueMicrotask(() => this.onerror?.(new Event('error')));
}

beforeEach(() => {
  vi.spyOn(HTMLImageElement.prototype, 'src', 'set').mockImplementation(failIconLoad);
});
afterEach(() => {
  vi.restoreAllMocks();
  Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true });
});

describe('the picture of an intention', () => {
  it('writes the name, what it is, the intention, when, and where the app lives', async () => {
    const drawn = stubCanvas();
    const blob = await renderShareCard(card);
    expect(blob?.type).toBe('image/png');
    expect(drawn).toEqual(
      expect.arrayContaining([
        'ناوي تو دو',
        'نية اليوم',
        'أكلم أمي وأسألها عن الدوا',
        'بكرة 5:00 م',
      ]),
    );
    expect(drawn).toContain('todo.nawy.app');
  });

  it('is null where there is no canvas', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    expect(await renderShareCard(card)).toBeNull();
  });

  it('is handed to the share sheet when the browser can share files', async () => {
    stubCanvas();
    const share = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'canShare', { value: () => true, configurable: true });
    Object.defineProperty(navigator, 'share', { value: share, configurable: true });
    expect(await shareCardImage(card)).toBe('shared');
    const arg = share.mock.calls[0]?.[0] as { files: File[] };
    expect(arg.files[0]).toMatchObject({ name: 'nawy-intention.png', type: 'image/png' });
  });

  it('says nothing when the person closes the share sheet', async () => {
    stubCanvas();
    Object.defineProperty(navigator, 'canShare', { value: () => true, configurable: true });
    Object.defineProperty(navigator, 'share', {
      value: () => Promise.reject(new DOMException('closed', 'AbortError')),
      configurable: true,
    });
    expect(await shareCardImage(card)).toBe('cancelled');
  });

  it('downloads the picture where the browser cannot share files', async () => {
    stubCanvas();
    URL.createObjectURL = vi.fn(() => 'blob:x');
    URL.revokeObjectURL = vi.fn();
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click');
    click.mockImplementation(() => undefined);
    expect(await shareCardImage(card)).toBe('saved');
    expect(click).toHaveBeenCalledOnce();
  });

  it('fails plainly when the picture cannot be made', async () => {
    stubCanvas(null);
    expect(await shareCardImage(card)).toBe('failed');
  });
});
