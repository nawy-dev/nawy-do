import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useHelpKey, useShortcuts } from '@/ui/shell/useShortcuts';

afterEach(cleanup);

function Probe({
  onNew = () => {},
  onSearch = () => {},
  onHelp = () => {},
  onPalette = () => {},
}) {
  useShortcuts({ onNew, onSearch, onPalette });
  useHelpKey(onHelp);
  return (
    <div>
      <ul>
        {['a', 'b'].map((id) => (
          <li key={id} className="row">
            <input type="checkbox" className="circle" aria-label={`c-${id}`} />
            <button type="button" className="body" aria-label={`b-${id}`} />
            <button type="button" className="star" aria-label={`s-${id}`} />
            <button type="button" className="grip" aria-label={`g-${id}`} />
          </li>
        ))}
      </ul>
      <input aria-label="field" />
    </div>
  );
}

const press = (key: string, init: KeyboardEventInit = {}) =>
  fireEvent.keyDown(window, { key, ...init });
const focused = () => document.activeElement?.getAttribute('aria-label');

describe('keyboard shortcuts', () => {
  it('N and / call their actions', () => {
    const onNew = vi.fn();
    const onSearch = vi.fn();
    render(<Probe onNew={onNew} onSearch={onSearch} />);
    press('n');
    press('/');
    expect([onNew.mock.calls.length, onSearch.mock.calls.length]).toEqual([1, 1]);
  });

  it('arrows move between rows on the same part, and stop at the ends', () => {
    const { getByLabelText } = render(<Probe />);
    getByLabelText('c-a').focus();
    press('ArrowDown');
    expect(focused()).toBe('c-b');
    press('ArrowDown');
    expect(focused()).toBe('c-b');
    getByLabelText('s-b').focus();
    press('ArrowUp');
    expect(focused()).toBe('s-a');
  });

  it('a part that is not one of the three falls back to the title button', () => {
    const { getByLabelText } = render(<Probe />);
    getByLabelText('b-a').focus();
    press('ArrowDown');
    expect(focused()).toBe('b-b');
  });

  it('leaves the arrows alone outside rows, on the drag handle and while typing', () => {
    const { getByLabelText } = render(<Probe />);
    press('ArrowDown');
    expect(focused()).toBe(null);
    getByLabelText('g-a').focus();
    press('ArrowDown');
    expect(focused()).toBe('g-a');
    getByLabelText('field').focus();
    press('ArrowDown');
    expect(focused()).toBe('field');
  });

  it('Ctrl+Z presses the undo of the toast; without one it does nothing', () => {
    render(<Probe />);
    expect(fireEvent.keyDown(window, { key: 'z', ctrlKey: true })).toBe(true);
    const toast = document.createElement('div');
    toast.className = 'toast';
    const undo = document.createElement('button');
    const clicked = vi.fn();
    undo.addEventListener('click', clicked);
    toast.append(undo);
    document.body.append(toast);
    expect(fireEvent.keyDown(window, { key: 'Z', metaKey: true })).toBe(false);
    expect(clicked).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(window, { key: 'z', ctrlKey: true, shiftKey: true });
    expect(clicked).toHaveBeenCalledTimes(1);
    toast.remove();
  });

  it('does nothing while a sheet is open', () => {
    const onNew = vi.fn();
    render(<Probe onNew={onNew} />);
    const dialog = document.createElement('div');
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    document.body.append(dialog);
    press('n');
    expect(onNew).not.toHaveBeenCalled();
    dialog.remove();
  });

  it('keeps working with the details pane open beside the list (a dialog that is not modal)', () => {
    const onNew = vi.fn();
    render(<Probe onNew={onNew} />);
    const pane = document.createElement('div');
    pane.setAttribute('role', 'dialog');
    pane.setAttribute('aria-modal', 'false');
    document.body.append(pane);
    press('n');
    expect(onNew).toHaveBeenCalledTimes(1);
    pane.remove();
  });

  it('Ctrl+K (or Cmd+K) opens the palette, by physical key, even while typing', () => {
    const onPalette = vi.fn();
    const { getByLabelText } = render(<Probe onPalette={onPalette} />);
    expect(fireEvent.keyDown(window, { key: 'k', code: 'KeyK', ctrlKey: true })).toBe(false);
    // An Arabic layout reports the Arabic letter, but the same physical key.
    fireEvent.keyDown(window, { key: 'ل', code: 'KeyK', metaKey: true });
    expect(onPalette).toHaveBeenCalledTimes(2);
    getByLabelText('field').focus();
    fireEvent.keyDown(window, { key: 'k', code: 'KeyK', ctrlKey: true });
    expect(onPalette).toHaveBeenCalledTimes(3);
    // Not a plain K, and not Ctrl+Shift+K (the browser's own).
    fireEvent.keyDown(window, { key: 'k', code: 'KeyK' });
    fireEvent.keyDown(window, { key: 'K', code: 'KeyK', ctrlKey: true, shiftKey: true });
    expect(onPalette).toHaveBeenCalledTimes(3);
  });

  it('Ctrl+K does nothing while a modal sheet is open (the palette itself is one)', () => {
    const onPalette = vi.fn();
    render(<Probe onPalette={onPalette} />);
    const dialog = document.createElement('div');
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    document.body.append(dialog);
    fireEvent.keyDown(window, { key: 'k', code: 'KeyK', ctrlKey: true });
    expect(onPalette).not.toHaveBeenCalled();
    dialog.remove();
  });

  it('? opens the help, but not while typing or with a sheet open', () => {
    const onHelp = vi.fn();
    const { getByLabelText } = render(<Probe onHelp={onHelp} />);
    press('?');
    press('؟');
    expect(onHelp).toHaveBeenCalledTimes(2);
    press('?', { ctrlKey: true });
    getByLabelText('field').focus();
    press('?');
    expect(onHelp).toHaveBeenCalledTimes(2);
    getByLabelText('field').blur();
    const dialog = document.createElement('div');
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    document.body.append(dialog);
    press('?');
    expect(onHelp).toHaveBeenCalledTimes(2);
    dialog.remove();
  });
});
