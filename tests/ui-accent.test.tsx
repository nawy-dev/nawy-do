import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { loadAccent, setAccent } from '@/ui/accent';
import { I18nProvider } from '@/ui/i18n';
import { AccentPicker } from '@/ui/shell/AccentPicker';

const reset = () => {
  window.localStorage.clear();
  document.documentElement.removeAttribute('data-accent');
};

describe('accent colour', () => {
  beforeEach(reset);
  afterEach(cleanup);

  it('starts blue; a choice sets the attribute and is remembered', () => {
    expect(loadAccent()).toBe('blue');
    setAccent('teal');
    expect(document.documentElement.getAttribute('data-accent')).toBe('teal');
    expect(loadAccent()).toBe('teal');
  });

  it('blue clears the attribute and the saved choice; garbage is ignored', () => {
    setAccent('rose');
    setAccent('blue');
    expect(document.documentElement.hasAttribute('data-accent')).toBe(false);
    window.localStorage.setItem('nawy-do:accent', 'neon');
    expect(loadAccent()).toBe('blue');
  });

  it('the picker is a radio group that applies the swatch pressed', () => {
    render(
      <I18nProvider lang="ar">
        <AccentPicker />
      </I18nProvider>,
    );
    const radios = screen.getAllByRole('radio');
    expect(radios).toHaveLength(5);
    expect(radios.filter((r) => r.getAttribute('aria-checked') === 'true')).toHaveLength(1);
    fireEvent.click(radios[1]!);
    expect(document.documentElement.getAttribute('data-accent')).toBe('green');
    expect(radios[1]!.getAttribute('aria-checked')).toBe('true');
  });
});

/** WCAG relative luminance contrast of two #rrggbb colours. */
function ratio(a: string, b: string): number {
  const lum = (h: string) => {
    const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
    const [r, g, bl] = c.map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * bl!;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

describe('accent palettes keep text contrast ≥ 4.5:1', () => {
  const css = readFileSync('src/ui/styles/accents.css', 'utf8');
  const blocks = [...css.matchAll(/data-accent='(\w+)'\] \{([^}]*)\}/g)];
  const read = (body: string, name: string) =>
    new RegExp(`--${name}: (#[0-9a-f]{6})`).exec(body)![1]!;

  it('defines every non-blue accent', () => {
    expect(blocks.map((m) => m[1])).toEqual(['green', 'purple', 'teal', 'rose']);
  });

  it.each(blocks.map((m) => [m[1]!, m[2]!] as const))('%s', (_name, body) => {
    const [b, soft] = [read(body, 'acc-brand'), read(body, 'acc-soft')];
    const [db, dsoft, don] = [
      read(body, 'acc-d-brand'),
      read(body, 'acc-d-soft'),
      read(body, 'acc-d-on'),
    ];
    for (const bg of ['#ffffff', '#f7f8fa', soft]) expect(ratio(b, bg)).toBeGreaterThanOrEqual(4.5);
    expect(ratio('#ffffff', b)).toBeGreaterThanOrEqual(4.5);
    for (const bg of ['#1e1f20', '#121212', '#131314', dsoft])
      expect(ratio(db, bg)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(don, db)).toBeGreaterThanOrEqual(4.5);
    expect(ratio('#e3e3e3', dsoft)).toBeGreaterThanOrEqual(4.5);
  });
});
