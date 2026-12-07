import { describe, expect, it } from 'vitest';
import { summarizeMonthClose } from '../src/core/month-close.js';
import { createEmptyState } from '../src/storage/schema.js';

describe('Monthly close assistant data', () => {
  it('summarizes unsettled items, missing fixed expenses, invoices and coffer movements by month', () => {
    const state = createEmptyState();
    state.transactions = [
      { id: 'pending', date: '2026-03-05', status: 'pending', type: 'expense' },
      { id: 'scheduled', date: '2026-03-12', status: 'scheduled', type: 'income' },
      { id: 'paid', date: '2026-03-10', status: 'paid', type: 'expense' },
      { id: 'card-purchase', date: '2026-03-08', status: 'pending', sourceType: 'creditPurchase', type: 'expense' },
      { id: 'fixed-created', date: '2026-03-10', status: 'pending', sourceType: 'fixedExpense', sourceId: 'already-launched', sourceMonth: '2026-03' },
      { id: 'yield', date: '2026-03-14', status: 'paid', cofferId: 'reserve', cofferOperation: 'yield', cofferYieldDeltaCents: 75 }
    ];
    state.fixedExpenses = [
      { id: 'missing-fixed', active: true, type: 'fixed', day: 18, valueCents: 2500, description: 'Internet' },
      { id: 'already-launched', active: true, type: 'fixed', day: 10, valueCents: 1000, description: 'Energia' },
      { id: 'inactive', active: false, type: 'fixed', day: 20, valueCents: 1000, description: 'Inativa' }
    ];
    state.creditInvoices = [{
      id: 'invoice-march',
      cardId: 'card',
      invoiceMonth: '2026-03',
      closingDate: '2026-03-20',
      dueDate: '2026-03-28',
      totalCents: 1000,
      paidCents: 250
    }];
    state.creditInstallments = [{
      id: 'installment',
      invoiceId: 'invoice-march',
      cardId: 'card',
      amountCents: 1000,
      paidCents: 250
    }];

    const result = summarizeMonthClose(state, '2026-03', '2026-03-31');

    expect(result.pendingTransactions.map((item) => item.id)).toEqual(['pending', 'scheduled', 'fixed-created']);
    expect(result.missingFixedExpenses.map((item) => item.sourceId)).toEqual(['missing-fixed']);
    expect(result.invoices).toHaveLength(1);
    expect(result.invoices[0]).toMatchObject({ remainingCents: 750, paidCents: 250, status: 'closed' });
    expect(result.cofferMovements.map((item) => item.id)).toEqual(['yield']);
    expect(result.cofferYieldCents).toBe(75);
  });

  it('rejects invalid month references', () => {
    expect(() => summarizeMonthClose(createEmptyState(), '2026-13')).toThrow(/mês/i);
  });
});
