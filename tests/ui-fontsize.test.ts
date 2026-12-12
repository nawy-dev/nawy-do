import { beforeEach, describe, expect, it } from 'vitest';
import { loadFontSize, setFontSize } from '@/ui/fontSize';

describe('text size', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.removeAttribute('data-font');
  });

  it('starts normal and remembers a larger size', () => {
    expect(loadFontSize()).toBe('normal');
    setFontSize('larger');
    expect(document.documentElement.getAttribute('data-font')).toBe('larger');
    expect(loadFontSize()).toBe('larger');
  });

  it('normal clears the attribute and the saved choice', () => {
    setFontSize('large');
    setFontSize('normal');
    expect(document.documentElement.hasAttribute('data-font')).toBe(false);
    expect(window.localStorage.getItem('nawy-do:font')).toBeNull();
  });

  it('ignores a garbage saved value', () => {
    window.localStorage.setItem('nawy-do:font', 'huge');
    expect(loadFontSize()).toBe('normal');
  });
});
