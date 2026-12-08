// The sounds are made with the Web Audio API, so there is no audio file to download: a soft,
// glass-like note or two. Nothing here is called unless the person left the sound on.

let context: AudioContext | undefined;

/** The audio context, made on first use; undefined where the browser has none. */
function audio(): AudioContext | undefined {
  try {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return undefined;
    context ??= new Ctor();
    if (context.state === 'suspended') void context.resume();
    return context;
  } catch {
    return undefined;
  }
}

/** Everything goes through one gentle low-pass, so no note is ever sharp. */
function voice(c: AudioContext): AudioNode {
  const soften = c.createBiquadFilter();
  soften.type = 'lowpass';
  soften.frequency.value = 5200;
  soften.connect(c.destination);
  return soften;
}

/** One note: a sine with a faint octave above it, a soft attack and a long smooth decay. */
function note(c: AudioContext, out: AudioNode, hz: number, at: number, peak: number, ring: number) {
  const gain = c.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(peak, at + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + ring);
  gain.connect(out);
  for (const [times, level] of [
    [1, 1],
    [2, 0.22],
  ] as const) {
    const osc = c.createOscillator();
    const part = c.createGain();
    part.gain.value = level;
    osc.type = 'sine';
    osc.frequency.value = hz * times;
    osc.connect(part);
    part.connect(gain);
    osc.start(at);
    osc.stop(at + ring + 0.03);
  }
}

/** Finishing one intention: a quick rising pair, quiet. */
export function playDone(): void {
  const c = audio();
  if (!c) return;
  const out = voice(c);
  const at = c.currentTime + 0.01;
  note(c, out, 880, at, 0.1, 0.34);
  note(c, out, 1318.51, at + 0.075, 0.09, 0.5);
}

/** Finishing the last one: a small rising arpeggio that rings out. */
export function playAllDone(): void {
  const c = audio();
  if (!c) return;
  const out = voice(c);
  const at = c.currentTime + 0.01;
  [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((hz, i) =>
    note(c, out, hz, at + i * 0.085, 0.085, 0.9 - i * 0.05),
  );
}
