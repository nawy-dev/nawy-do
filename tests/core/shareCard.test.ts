import { describe, expect, it } from 'vitest';
import { wrapText } from '@/core/model';

// Every character is 10 wide, a space too.
const measure = (s: string) => s.length * 10;

describe('wrapText', () => {
  it('keeps a short text on one line', () => {
    expect(wrapText('اقرأ ورد', 200, measure)).toEqual(['اقرأ ورد']);
  });

  it('breaks between words, never wider than the line', () => {
    const lines = wrapText('one two three four five six', 100, measure);
    expect(lines).toEqual(['one two', 'three four', 'five six']);
    expect(lines.every((l) => measure(l) <= 100)).toBe(true);
  });

  it('cuts a word that is wider than the line by characters', () => {
    expect(wrapText('abcdefghijkl', 50, measure)).toEqual(['abcde', 'fghij', 'kl']);
    expect(wrapText('a abcdefgh', 50, measure)).toEqual(['a', 'abcde', 'fgh']);
  });

  it('collapses runs of spaces and newlines, and returns nothing for blank text', () => {
    expect(wrapText('a   b\n\nc', 200, measure)).toEqual(['a b c']);
    expect(wrapText('   ', 200, measure)).toEqual([]);
  });

  it('stops at maxLines and marks that text was left out', () => {
    expect(wrapText('one two three four five six', 100, measure, 2)).toEqual([
      'one two',
      'three four…',
    ]);
    expect(wrapText('one two', 100, measure, 2)).toEqual(['one two']);
  });
});
