import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { alive, burst, makePieces, opacity, step, type Piece } from '@/ui/celebrate/confetti';
import { planFor, tint, type Kind, type Plan } from '@/ui/celebrate/engine';
import { loadCelebrate, setCelebrate } from '@/ui/celebrate/prefs';

const KEY = 'nawy-do:celebrate';

describe('the celebration switch', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it('is on until it is turned off, and is remembered on this device', () => {
    expect(loadCelebrate()).toBe(true);
    setCelebrate(false);
    expect(localStorage.getItem(KEY)).toBe('off');
    expect(loadCelebrate()).toBe(false);
    setCelebrate(true);
    expect(localStorage.getItem(KEY)).toBeNull();
    expect(loadCelebrate()).toBe(true);
  });

  it('stays usable when the browser will not store anything', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full');
    });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(loadCelebrate()).toBe(true);
    expect(() => setCelebrate(false)).not.toThrow();
    expect(() => setCelebrate(true)).not.toThrow();
  });
});

const plans: [Kind, boolean, boolean, Plan][] = [
  ['done', true, false, { sound: true, buzz: true, confetti: false }],
  ['all', true, false, { sound: true, buzz: true, confetti: true }],
  // «Reduce motion» takes away the confetti, not the person's own choice of sound.
  ['all', true, true, { sound: true, buzz: true, confetti: false }],
  ['done', true, true, { sound: true, buzz: true, confetti: false }],
  // The switch turned off takes away everything.
  ['all', false, false, { sound: false, buzz: false, confetti: false }],
  ['done', false, true, { sound: false, buzz: false, confetti: false }],
];

describe('what a celebration does', () => {
  it.each(plans)('%s, switch on: %s, reduced motion: %s', (kind, enabled, calm, plan) => {
    expect(planFor(kind, enabled, calm)).toEqual(plan);
  });
});

describe('tint', () => {
  it('mixes a colour with white', () => {
    expect(tint('#000000', 0.5)).toBe('#808080');
    expect(tint('#3d7bff', 0.5)).toBe('#9ebdff');
    expect(tint('#3d7bff', 0)).toBe('#3d7bff');
    expect(tint('#3d7bff', 1)).toBe('#ffffff');
  });

  it('accepts capitals and answers in small letters', () => {
    expect(tint('#3D7BFF', 0)).toBe('#3d7bff');
  });

  it('leaves anything that is not #rrggbb as it was', () => {
    expect(tint('rgb(1, 2, 3)', 0.5)).toBe('rgb(1, 2, 3)');
    expect(tint('#fff', 0.5)).toBe('#fff');
    expect(tint('', 0.5)).toBe('');
  });
});

const piece = (over: Partial<Piece> = {}): Piece => ({
  x: 0,
  y: 0,
  vx: 100,
  vy: -100,
  angle: 0,
  spin: 2,
  flutter: 8,
  size: 6,
  shape: 0,
  color: '#fff',
  age: 0,
  life: 2,
  ...over,
});

/** A repeatable stand-in for Math.random that still covers the whole 0..1 range. */
const spread = () => {
  let n = 0;
  return () => (n++ * 0.37) % 1;
};

describe('confetti pieces', () => {
  it('makes as many as asked, all starting where the person tapped', () => {
    const pieces = makePieces(100, 200, ['#111', '#222'], () => 0.5, 12);
    expect(pieces).toHaveLength(12);
    for (const p of pieces) {
      expect([p.x, p.y]).toEqual([100, 200]);
      expect(p.age).toBe(0);
    }
  });

  it('makes 40 by default', () => {
    expect(makePieces(0, 0, ['#111'], () => 0.5)).toHaveLength(40);
  });

  it('fans them upward, at a speed that is neither a crawl nor a rocket', () => {
    for (const p of makePieces(0, 0, ['#111'], spread(), 300)) {
      const speed = Math.hypot(p.vx, p.vy);
      expect(speed).toBeGreaterThanOrEqual(319.9);
      expect(speed).toBeLessThanOrEqual(740.1);
      expect(p.vy).toBeLessThan(0); // within 66° of straight up: always rising at first
      expect(p.life).toBeGreaterThanOrEqual(1.5);
      expect(p.life).toBeLessThanOrEqual(2.1);
    }
  });

  it('uses every shape and every colour in turn', () => {
    const pieces = makePieces(0, 0, ['#a', '#b'], () => 0.3, 6);
    expect(pieces.map((p) => p.shape)).toEqual([0, 1, 2, 0, 1, 2]);
    expect(pieces.map((p) => p.color)).toEqual(['#a', '#b', '#a', '#b', '#a', '#b']);
  });

  it('is the same burst for the same random numbers', () => {
    expect(makePieces(5, 6, ['#111', '#222'], spread(), 20)).toEqual(
      makePieces(5, 6, ['#111', '#222'], spread(), 20),
    );
  });

  it('falls back to the brand blue when it is given no colours', () => {
    expect(makePieces(0, 0, [], () => 0.5, 1)[0]?.color).toBe('#3d7bff');
  });

  it('slows down in the air, is pulled down, turns and ages', () => {
    const p = piece();
    step(p, 1);
    expect(p.vx).toBeCloseTo(22, 5); // 100 × 0.22 of speed left after a second
    expect(p.vy).toBeCloseTo(738, 5); // -100 × 0.22, then 760 of gravity
    expect(p.x).toBeCloseTo(22, 5);
    expect(p.y).toBeCloseTo(738, 5);
    expect(p.angle).toBeCloseTo(2, 5);
    expect(p.age).toBe(1);
  });

  it('rises first and then falls, like paper thrown up', () => {
    const [p] = makePieces(0, 100, ['#111'], () => 0.5, 1);
    if (!p) throw new Error('no piece');
    const heights: number[] = [];
    for (let i = 0; i < 90; i++) {
      step(p, 1 / 60);
      heights.push(p.y);
    }
    expect(Math.min(...heights)).toBeLessThan(100); // it went up above where it started
    expect(heights.at(-1)).toBeGreaterThan(Math.min(...heights)); // and is coming down by 1.5 s
  });

  it('is fully visible for most of its life, then fades to nothing', () => {
    expect(opacity(piece({ age: 0 }))).toBe(1);
    expect(opacity(piece({ age: 1 }))).toBe(1);
    expect(opacity(piece({ age: 1.6 }))).toBeCloseTo(0.5, 5);
    expect(opacity(piece({ age: 2 }))).toBe(0);
    expect(opacity(piece({ age: 3 }))).toBe(0);
  });

  it('is worth drawing until it has faded or fallen below the screen', () => {
    expect(alive(piece({ age: 1 }), 800)).toBe(true);
    expect(alive(piece({ age: 2 }), 800)).toBe(false);
    expect(alive(piece({ y: 839 }), 800)).toBe(true);
    expect(alive(piece({ y: 840 }), 800)).toBe(false);
  });
});

// jsdom has no canvas: a recording stand-in is enough to see that a burst draws and cleans up.
function stubCanvas(): string[] {
  const calls: string[] = [];
  const ctx = new Proxy({} as Record<string, unknown>, {
    get: (target, key) =>
      key in target
        ? target[key as string]
        : () => {
            calls.push(String(key));
          },
    set: (target, key, value) => {
      target[key as string] = value;
      return true;
    },
  });
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    ctx as unknown as CanvasRenderingContext2D,
  );
  return calls;
}

describe('a burst', () => {
  let frames: FrameRequestCallback[];
  beforeEach(() => {
    frames = [];
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => frames.push(cb));
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.useRealTimers();
    document.body.innerHTML = '';
    Object.defineProperty(window, 'devicePixelRatio', { value: 1, configurable: true });
  });

  it('lays a canvas over the page that nobody can see or touch, and takes it away when done', () => {
    const calls = stubCanvas();
    burst(100, 200, ['#fff']);
    const canvas = document.querySelector('canvas');
    expect(canvas?.getAttribute('aria-hidden')).toBe('true');
    expect(canvas?.style.pointerEvents).toBe('none');
    let now = 0;
    for (let i = 0; i < 100 && document.querySelector('canvas'); i++) frames.shift()?.((now += 50));
    expect(document.querySelector('canvas')).toBeNull();
    expect(calls).toContain('fillRect');
  });

  it('is sharp on dense screens, but never more than twice over', () => {
    stubCanvas();
    Object.defineProperty(window, 'devicePixelRatio', { value: 3, configurable: true });
    burst(0, 0, ['#fff']);
    const canvas = document.querySelector('canvas');
    expect(canvas?.width).toBe(window.innerWidth * 2);
    expect(canvas?.height).toBe(window.innerHeight * 2);
  });

  it('does nothing where the browser cannot draw', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    burst(0, 0, ['#fff']);
    expect(document.querySelector('canvas')).toBeNull();
    expect(frames).toHaveLength(0);
  });

  it('leaves no canvas behind in a tab that never gets an animation frame', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    stubCanvas();
    burst(0, 0, ['#fff']);
    expect(document.querySelector('canvas')).not.toBeNull();
    vi.advanceTimersByTime(4000);
    expect(document.querySelector('canvas')).toBeNull();
  });
});
