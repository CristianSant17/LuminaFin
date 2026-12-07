import { describe, expect, it } from 'vitest';
import { resolveAppShortcut } from '../src/ui/shortcuts.js';

describe('Keyboard shortcuts', () => {
  it('maps unmodified desktop keys and ignores editable fields', () => {
    expect(resolveAppShortcut({ key: 'n' })).toBe('new-transaction');
    expect(resolveAppShortcut({ key: 'B' })).toBe('pocket-check');
    expect(resolveAppShortcut({
      key: 'n',
      target: { closest: (selector) => selector.includes('input') }
    })).toBeNull();
    expect(resolveAppShortcut({ key: 'b' }, false)).toBeNull();
    expect(resolveAppShortcut({ key: 'n', ctrlKey: true })).toBeNull();
  });

  it('keeps Escape available while typing', () => {
    expect(resolveAppShortcut({
      key: 'Escape',
      target: { closest: () => ({}) }
    }, false)).toBe('escape');
  });
});
