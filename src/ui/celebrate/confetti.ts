// A short burst of confetti on a canvas of its own, drawn by hand (no library): small pieces in
// the app's colours, fanned upward from where the person tapped, falling softly and fading out.

export interface Piece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
  /** How fast it turns over, like paper. */
  flutter: number;
  size: number;
  /** 0 a square, 1 a dot, 2 a streamer. */
  shape: 0 | 1 | 2;
  color: string;
  age: number;
  life: number;
}

const GRAVITY = 760; // px/s²
const KEEP = 0.22; // share of its speed a piece still has after a second (air drag)

/** The pieces of one burst from (x, y). `random` comes in so a burst can be reproduced. */
export function makePieces(
  x: number,
  y: number,
  colors: readonly string[],
  random: () => number,
  count = 40,
): Piece[] {
  return Array.from({ length: count }, (_, i) => {
    const heading = -Math.PI / 2 + (random() - 0.5) * 2.3; // upward, about 66° either side
    const speed = 320 + random() * 420;
    return {
      x,
      y,
      vx: Math.cos(heading) * speed,
      vy: Math.sin(heading) * speed,
      angle: random() * Math.PI * 2,
      spin: (random() - 0.5) * 12,
      flutter: 6 + random() * 8,
      size: 5 + random() * 4,
      shape: (i % 3) as 0 | 1 | 2,
      color: colors[i % colors.length] ?? '#3d7bff',
      age: 0,
      life: 1.5 + random() * 0.6,
    };
  });
}

/** Moves a piece on by `dt` seconds. */
export function step(p: Piece, dt: number): void {
  const keep = KEEP ** dt;
  p.vx *= keep;
  p.vy = p.vy * keep + GRAVITY * dt;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.angle += p.spin * dt;
  p.age += dt;
}

/** Fully visible for the first part of its life, then fades to nothing. */
export function opacity(p: Piece): number {
  const t = p.age / p.life;
  return t < 0.6 ? 1 : Math.max(0, 1 - (t - 0.6) / 0.4);
}

/** Still worth drawing: not faded out and not fallen below the screen. */
export const alive = (p: Piece, height: number): boolean => p.age < p.life && p.y < height + 40;

function draw(g: CanvasRenderingContext2D, p: Piece): void {
  g.save();
  g.globalAlpha = opacity(p);
  g.translate(p.x, p.y);
  g.rotate(p.angle);
  g.fillStyle = p.color;
  if (p.shape === 1) {
    g.beginPath();
    g.arc(0, 0, p.size * 0.38, 0, Math.PI * 2);
    g.fill();
  } else {
    const turn = Math.abs(Math.cos(p.age * p.flutter));
    const w = p.size * (p.shape === 2 ? 1.5 : 1);
    const h = Math.max(0.8, p.size * (p.shape === 2 ? 0.3 : 0.55) * turn);
    g.fillRect(-w / 2, -h / 2, w, h);
  }
  g.restore();
}

/** Plays one burst on a canvas laid over the page, then removes the canvas. */
export function burst(x: number, y: number, colors: readonly string[]): void {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * ratio);
  canvas.height = Math.round(h * ratio);
  canvas.setAttribute('aria-hidden', 'true');
  Object.assign(canvas.style, {
    position: 'fixed',
    inset: '0',
    inlineSize: '100%',
    blockSize: '100%',
    pointerEvents: 'none',
    zIndex: '1000',
  });
  const g = canvas.getContext('2d');
  if (!g) return;
  g.scale(ratio, ratio);
  document.body.append(canvas);
  const pieces = makePieces(x, y, colors, Math.random);
  let last = 0;
  const frame = (now: number) => {
    const dt = last === 0 ? 1 / 60 : Math.min(0.05, (now - last) / 1000);
    last = now;
    g.clearRect(0, 0, w, h);
    let live = 0;
    for (const p of pieces) {
      step(p, dt);
      if (!alive(p, h)) continue;
      draw(g, p);
      live++;
    }
    if (live > 0) requestAnimationFrame(frame);
    else canvas.remove();
  };
  requestAnimationFrame(frame);
  // A hidden tab pauses animation frames: do not leave the canvas behind.
  window.setTimeout(() => canvas.remove(), 4000);
}
