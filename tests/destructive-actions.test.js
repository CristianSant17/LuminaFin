import { describe, expect, it, vi } from 'vitest';
import { applyAfterSynchronousBackup } from '../src/core/destructive-actions.js';

describe('Synchronous backup guard', () => {
  it('stores the snapshot before applying a destructive change', () => {
    const events = [];
    const storage = {
      setItem(key, value) {
        events.push(['backup', key, JSON.parse(value)]);
      }
    };
    const apply = vi.fn(() => {
      events.push(['apply']);
      return 'done';
    });

    expect(applyAfterSynchronousBackup(storage, 'before-reset', { transactions: [1] }, apply)).toBe('done');
    expect(events).toEqual([
      ['backup', 'before-reset', { transactions: [1] }],
      ['apply']
    ]);
  });

  it('does not apply the change if synchronous backup storage fails', () => {
    const apply = vi.fn();
    const storage = { setItem: () => { throw new Error('quota exceeded'); } };

    expect(() => applyAfterSynchronousBackup(storage, 'before-reset', {}, apply))
      .toThrow('quota exceeded');
    expect(apply).not.toHaveBeenCalled();
  });
});
