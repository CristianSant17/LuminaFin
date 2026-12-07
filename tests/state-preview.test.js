import { describe, expect, it } from 'vitest';
import { buildStateChangePreview } from '../src/core/state-preview.js';
import { createEmptyState } from '../src/storage/schema.js';

function category(id, name) {
  return { id, name, type: 'expense', icon: '•', limitCents: 0 };
}

describe('State change preview', () => {
  it('counts added, updated and removed records by selected section', () => {
    const current = createEmptyState();
    current.transactions = [
      { id: 'existing', date: '2026-01-01', valueCents: 100, description: 'Old' },
      { id: 'removed', date: '2026-01-01', valueCents: 200 }
    ];
    current.categories = [category('old-category', 'Old')];
    const next = createEmptyState();
    next.transactions = [
      { id: 'existing', date: '2026-01-01', valueCents: 150, description: 'Updated' },
      { id: 'new', date: '2026-01-02', valueCents: 300 }
    ];
    next.categories = [category('new-category', 'New')];

    const preview = buildStateChangePreview(current, next, {
      mode: 'replace-selected',
      sections: ['transactions']
    });

    expect(preview.rows.map((row) => row.id)).toEqual(['transactions', 'initialBalances']);
    expect(preview.rows[0]).toMatchObject({ before: 2, after: 2, added: 1, updated: 1, removed: 1 });
    expect(preview.totals).toEqual({ added: 1, updated: 1, removed: 1 });
    expect(preview.mode).toBe('replace-selected');
  });

  it('summarizes payment links and config changes as part of their sections', () => {
    const current = createEmptyState();
    current.settings.theme = 'light';
    current.settings.themeMode = 'light';
    current.creditCards = [{ id: 'card', name: 'Local' }];
    current.transactions = [{ id: 'payment', sourceType: 'creditInvoicePayment', creditInvoiceId: 'invoice-a' }];
    const next = createEmptyState();
    next.creditCards = [{ id: 'card', name: 'Remote' }];
    next.transactions = [{ id: 'payment', sourceType: 'creditInvoicePayment', creditInvoiceId: 'invoice-b' }];
    next.settings.theme = 'dark';

    const preview = buildStateChangePreview(current, next, {
      mode: 'merge',
      sections: ['creditCards', 'settings']
    });

    expect(preview.rows).toHaveLength(2);
    expect(preview.rows.find((row) => row.id === 'creditCards')).toMatchObject({ updated: 2 });
    expect(preview.rows.find((row) => row.id === 'settings')).toMatchObject({ updated: 1 });
  });
});
