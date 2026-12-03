// The picture of an intention for sharing (ADR 0054): what is written on it, and how its text is cut
// into lines. Drawing it needs a canvas, so that part lives in `app/shareImage.ts`.

/** What the picture says. All texts are already in the person's language. */
export interface ShareCard {
  /** The product name, at the top. */
  brand: string;
  /** What this is: «نية» or «نية اليوم». */
  caption: string;
  /** The intention itself. */
  title: string;
  /** A line under it (when it is due), if there is one. */
  detail?: string;
  /** Where the app lives, at the bottom. */
  footer: string;
  /** Right to left text (Arabic). */
  rtl: boolean;
}

/** How a share ended. `cancelled` is the person backing out of the system sheet: say nothing. */
export type ShareImageResult = 'shared' | 'saved' | 'cancelled' | 'failed';

/**
 * Cuts `text` into lines no wider than `maxWidth` as `measure` sees it. A word wider than the
 * line is cut by characters rather than overflowing; at most `maxLines` lines come back and the
 * last one ends with «…» when text was left out.
 */
export function wrapText(
  text: string,
  maxWidth: number,
  measure: (candidate: string) => number,
  maxLines = Infinity,
): string[] {
  const lines: string[] = [];
  let line = '';
  const push = (next: string) => {
    lines.push(line);
    line = next;
  };
  for (const word of text.split(/\s+/).filter((w) => w !== '')) {
    const candidate = line === '' ? word : `${line} ${word}`;
    if (measure(candidate) <= maxWidth) {
      line = candidate;
      continue;
    }
    if (line !== '') push('');
    // A long word starts a fresh line, and is cut by characters where even that is too wide.
    line = '';
    for (const char of word) {
      if (line !== '' && measure(line + char) > maxWidth) push('');
      line += char;
    }
  }
  if (line !== '') lines.push(line);
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  const last = kept[maxLines - 1] ?? '';
  kept[maxLines - 1] = `${last.trimEnd()}…`;
  return kept;
}
