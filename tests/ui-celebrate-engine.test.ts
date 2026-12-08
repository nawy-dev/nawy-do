import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// A recording stand-in for the browser's audio: what matters is which notes are started, and when.
const played: { hz: number; at: number }[] = [];
const contexts: FakeAudio[] = [];

class FakeAudio {
  state = 'running';
  currentTime = 1;
  destination = {};
  resume = vi.fn(() => Promise.resolve());
  constructor() {
    contexts.push(this);
  }
  createBiquadFilter() {
    return { type: '', frequency: { value: 0 }, connect: vi.fn() };
  }
  createGain() {
    return {
      gain: { value: 1, setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
      connect: vi.fn(),
    };
  }
  createOscillator() {
    const osc = {
      type: '',
      frequency: { value: 0 },
      connect: vi.fn(),
      start: (at: number) => {
        played.push({ hz: osc.frequency.value, at });
      },
      stop: vi.fn(),
    };
    return osc;
  }
}

/** The sound and engine modules as new copies, so the audio context they keep starts empty. */
async function fresh() {
  vi.resetModules();
  const sound = await import('@/ui/celebrate/sound');
  const engine = await import('@/ui/celebrate/engine');
  return { sound, engine };
}

beforeEach(() => {
  played.length = 0;
  contexts.length = 0;
  localStorage.clear();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('the sounds', () => {
  it('one finished task: a quick rising pair, each note with a faint octave above it', async () => {
    vi.stubGlobal('AudioContext', FakeAudio);
    const { sound } = await fresh();
    sound.playDone();
    expect(played.map((p) => p.hz)).toEqual([880, 1760, 1318.51, 2637.02]);
    const [first, , second] = played.map((p) => p.at);
    expect((second ?? 0) - (first ?? 0)).toBeCloseTo(0.075, 5);
  });

  it('the last one: a rising arpeggio of five notes', async () => {
    vi.stubGlobal('AudioContext', FakeAudio);
    const { sound } = await fresh();
    sound.playAllDone();
    const notes = played.filter((_, i) => i % 2 === 0); // the others are the octaves
    expect(notes.map((p) => p.hz)).toEqual([523.25, 659.25, 783.99, 1046.5, 1318.51]);
    const times = notes.map((p) => p.at);
    expect(times).toEqual([...times].sort((a, b) => a - b));
    expect(new Set(times).size).toBe(5);
  });

  it('makes its audio context once, and wakes it when the browser put it to sleep', async () => {
    vi.stubGlobal('AudioContext', FakeAudio);
    const { sound } = await fresh();
    sound.playDone();
    expect(contexts).toHaveLength(1);
    const [context] = contexts;
    if (context) context.state = 'suspended';
    sound.playDone();
    expect(contexts).toHaveLength(1);
    expect(context?.resume).toHaveBeenCalledTimes(1);
  });

  it('knows the older webkit name too', async () => {
    vi.stubGlobal('webkitAudioContext', FakeAudio);
    const { sound } = await fresh();
    sound.playDone();
    expect(played).toHaveLength(4);
  });

  it('is silent, and never throws, with no audio or when the browser refuses it', async () => {
    const { sound } = await fresh(); // jsdom has no audio
    expect(() => {
      sound.playDone();
      sound.playAllDone();
    }).not.toThrow();
    vi.stubGlobal(
      'AudioContext',
      class {
        constructor() {
          throw new Error('blocked');
        }
      },
    );
    const refused = await fresh();
    expect(() => refused.sound.playAllDone()).not.toThrow();
    expect(played).toHaveLength(0);
  });
});

describe('celebrate', () => {
  const at = { x: 10, y: 20 };
  const motion = (reduce: boolean) =>
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: reduce, media: q }));
  let vibrate: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.stubGlobal('AudioContext', FakeAudio);
    vi.stubGlobal('requestAnimationFrame', () => 1); // the confetti is drawn elsewhere (see ui-celebrate)
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      new Proxy({}, { get: () => () => undefined, set: () => true }) as CanvasRenderingContext2D,
    );
    vibrate = vi.fn();
    Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true });
  });
  afterEach(() => {
    delete (navigator as unknown as Record<string, unknown>)['vibrate'];
    document.body.innerHTML = '';
  });

  it('one finished task: the soft pair and a short buzz, and no confetti', async () => {
    motion(false);
    const { engine } = await fresh();
    engine.celebrate('done', at);
    expect(played).toHaveLength(4);
    expect(vibrate).toHaveBeenCalledWith(12);
    expect(document.querySelector('canvas')).toBeNull();
  });

  it('the last task: the arpeggio, a longer buzz and the confetti', async () => {
    motion(false);
    const { engine } = await fresh();
    engine.celebrate('all', at);
    expect(played).toHaveLength(10);
    expect(vibrate).toHaveBeenCalledWith([14, 40, 26]);
    expect(document.querySelector('canvas')).not.toBeNull();
  });

  it('with «reduce motion» the sound and the buzz stay but the confetti goes', async () => {
    motion(true);
    const { engine } = await fresh();
    engine.celebrate('all', at);
    expect(played).toHaveLength(10);
    expect(vibrate).toHaveBeenCalledTimes(1);
    expect(document.querySelector('canvas')).toBeNull();
  });

  it('counts a browser that cannot tell as one that wants less motion', async () => {
    const { engine } = await fresh(); // jsdom has no matchMedia
    engine.celebrate('all', at);
    expect(played).toHaveLength(10);
    expect(document.querySelector('canvas')).toBeNull();
  });

  it('does nothing at all once the person has turned it off', async () => {
    localStorage.setItem('nawy-do:celebrate', 'off');
    motion(false);
    const { engine } = await fresh();
    engine.celebrate('all', at);
    expect(played).toHaveLength(0);
    expect(vibrate).not.toHaveBeenCalled();
    expect(document.querySelector('canvas')).toBeNull();
  });

  it('plays the sound on a device that cannot vibrate', async () => {
    delete (navigator as unknown as Record<string, unknown>)['vibrate'];
    motion(false);
    const { engine } = await fresh();
    engine.celebrate('done', at);
    expect(played).toHaveLength(4);
  });

  it('never throws, whatever the browser does', async () => {
    vi.stubGlobal('matchMedia', () => {
      throw new Error('no');
    });
    const { engine } = await fresh();
    expect(() => engine.celebrate('all', at)).not.toThrow();
  });
});
