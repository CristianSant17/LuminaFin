import { describe, expect, it } from 'vitest';
import {
  createSelectiveBackup,
  getBackupReminder,
  getBackupSections,
  normalizeBackupEnvelope,
  prepareBackupRestore,
  restoreBackupSections
} from '../src/core/backup.js';
import { createEmptyState, migrateState } from '../src/storage/schema.js';
import { validateStateShape } from '../src/core/validation.js';
import { normalizeMissionState } from '../src/core/missions.js';

function entity(id, extra = {}) {
  const timestamp = '2026-03-01T00:00:00.000Z';
  return { id, createdAt: timestamp, updatedAt: timestamp, deletedAt: null, version: 1, ...extra };
}

function legacyV3Backup() {
  const invoiceItems = [
    { id: 'item-cash', transactionId: 'purchase-cash', creditCardId: 'old-card', creditInvoiceId: 'invoice-march', date: '2026-03-03', month: '2026-03', installmentNumber: 1, installmentCount: 1, value: 50 },
    { id: 'item-1', transactionId: 'purchase-parts', creditCardId: 'old-card', creditInvoiceId: 'invoice-march', date: '2026-03-04', month: '2026-03', installmentNumber: 1, installmentCount: 3, value: 4, paid: 1 },
    { id: 'item-2', transactionId: 'purchase-parts', creditCardId: 'old-card', creditInvoiceId: 'invoice-april', date: '2026-03-04', month: '2026-04', installmentNumber: 2, installmentCount: 3, value: 4 },
    { id: 'item-3', transactionId: 'purchase-parts', creditCardId: 'old-card', creditInvoiceId: 'invoice-may', date: '2026-03-04', month: '2026-05', installmentNumber: 3, installmentCount: 3, value: 4 }
  ];
  return {
    backupVersion: 3,
    schemaVersion: 4,
    exportedAt: '2026-03-10T12:00:00.000Z',
    state: {
      transactions: [
        { id: 'account-expense', date: '2026-03-02', type: 'expense', category: 'food-old', value: 12.34, description: 'Almoço', status: 'Pago' },
        { id: 'coffer-deposit', date: '2026-03-03', type: 'transfer', sourceType: 'coffer', operation: 'deposit', cofferId: 'old-coffer', value: 50, status: 'Pago' },
        { id: 'coffer-yield', date: '2026-03-04', type: 'income', sourceType: 'coffer', operation: 'rendimento', cofferId: 'old-coffer', value: 1.25, status: 'Pago' },
        { id: 'purchase-cash', date: '2026-03-03', type: 'expense', payment: 'Cartão de crédito', cardId: 'old-card', installments: 1, value: 50, description: 'Compra à vista', status: 'Pendente' },
        { id: 'purchase-parts', date: '2026-03-04', type: 'expense', payment: 'Cartão de crédito', cardId: 'old-card', installments: 3, value: 12, description: 'Compra parcelada', status: 'Pendente' },
        { id: 'payment-march', date: '2026-03-28', type: 'transfer', sourceType: 'invoice-payment', invoiceId: 'invoice-march', value: 1, status: 'Pago' }
      ],
      categories: [],
      coffers: [{ id: 'old-coffer', name: 'Reserva', balance: 61.25, interest: 1.25 }],
      creditCards: [{ id: 'old-card', name: 'Cartão principal', creditLimit: 500, closingDay: 20, dueDay: 28 }],
      creditInvoices: [
        { id: 'invoice-march', cardId: 'old-card', month: '2026-03', closingDate: '2026-03-20', dueDate: '2026-03-28', total: 54 },
        { id: 'invoice-april', cardId: 'old-card', month: '2026-04', closingDate: '2026-04-20', dueDate: '2026-04-28', total: 4 },
        { id: 'invoice-may', cardId: 'old-card', month: '2026-05', closingDate: '2026-05-20', dueDate: '2026-05-28', total: 4 }
      ],
      creditInstallments: invoiceItems,
      fixedExpenses: [{ id: 'fixed-rent', name: 'Conta mensal', value: 20, categoryName: 'Moradia', dueDay: 5 }],
      initialBalances: [{ id: 'opening-balance', effectiveDate: '2026-03-01', balanceCents: '120000' }],
      scenarios: [{
        id: 'scenario-old',
        title: 'Plano antigo',
        date: '2026-03-05',
        data: {
          categories: [],
          transactions: [{ id: 'scenario-expense', date: '2026-03-04', type: 'expense', category: 'scenario-food', amount: 3 }],
          fixedExpenses: [{ id: 'scenario-fixed', name: 'Conta do cenário', categoryName: 'scenario-home', amount: 8, dueDay: 5 }],
          settings: { theme: 'dark' }
        }
      }],
      missions: { completedMissions: ['initial-balance', { id: 'credit-card' }] },
      settings: { theme: 'dark', language: 'pt-BR', notifications: false, annualInflationBps: 500 }
    }
  };
}

describe('Selective backups', () => {
  it('exports selected modules and necessary category dependencies only', () => {
    const state = createEmptyState();
    state.categories = [entity('food', { name: 'Alimentação', type: 'expense', icon: '•', limitCents: 0 })];
    state.transactions = [
      entity('tx-1', { type: 'expense', category: 'food', date: '2026-03-02', status: 'paid', valueCents: 2500, value: 25, sourceType: null }),
      entity('tx-card', { type: 'expense', category: 'food', date: '2026-03-02', status: 'pending', valueCents: 3000, value: 30, sourceType: 'creditPurchase' })
    ];
    state.initialBalances = [entity('balance-1', { date: '2026-03-02', valueCents: 10000, value: 100 })];

    const backup = createSelectiveBackup(state, ['transactions']);
    expect(backup.includedSections).toEqual(['transactions']);
    expect(backup.state.transactions.map((item) => item.id)).toEqual(['tx-1']);
    expect(backup.state.categories.map((item) => item.id)).toEqual(['food']);
    expect(backup.state.initialBalances.map((item) => item.id)).toEqual(['balance-1']);
    expect(backup.state.creditCards).toEqual([]);
    expect(getBackupSections(backup)).toEqual(['transactions']);
    expect(validateStateShape(migrateState(backup.state))).toEqual([]);
  });

  it('restores only selected groups and preserves unselected local data', () => {
    const local = createEmptyState();
    local.transactions = [entity('local-tx', {
      date: '2026-03-01', type: 'expense', status: 'paid', category: '', valueCents: 100, value: 1
    })];
    local.categories = [entity('local-home', { name: 'Moradia', type: 'both', icon: '•', limitCents: 0, limit: 0 })];
    local.fixedExpenses = [entity('local-fixed', {
      description: 'Conta local', category: 'local-home', valueCents: 1000, value: 10,
      day: 1, active: true, type: 'fixed'
    })];
    const imported = createEmptyState();
    imported.transactions = [entity('remote-tx', {
      date: '2026-03-02', type: 'expense', status: 'paid', category: '', valueCents: 200, value: 2
    })];
    imported.fixedExpenses = [entity('remote-fixed')];

    const restored = restoreBackupSections(local, imported, ['transactions']);
    expect(restored.transactions.map((item) => item.id)).toEqual(['remote-tx']);
    expect(restored.fixedExpenses.map((item) => item.id)).toEqual(['local-fixed']);
    const prepared = prepareBackupRestore(local, createSelectiveBackup(imported, ['transactions']));
    expect(prepared.transactions.map((item) => item.id)).toEqual(['remote-tx']);
    expect(prepared.fixedExpenses.map((item) => item.id)).toEqual(['local-fixed']);
  });

  it('treats legacy backups without section metadata as complete', () => {
    expect(getBackupSections({ state: {} })).toHaveLength(7);
  });

  it('migrates a realistic v3 backup and repairs missing and legacy references', () => {
    const legacy = legacyV3Backup();
    const current = createEmptyState();
    current.transactions.push(entity('local-only', { type: 'expense', category: '', valueCents: 500, value: 5 }));
    const currentBeforeRestore = JSON.stringify(current);
    const migrated = normalizeBackupEnvelope(legacy);
    const state = migrated.state;

    expect(migrated.includedSections).toHaveLength(7);
    expect(migrated.includedSectionLabels.settings).toBe('Configurações e preferências');
    expect(validateStateShape(state)).toEqual([]);
    expect(state.transactions.find((item) => item.id === 'account-expense')).toMatchObject({
      valueCents: 1234,
      description: 'Almoço',
      category: 'food-old',
      status: 'paid'
    });
    expect(state.categories.find((item) => item.id === 'food-old').name).toBe('food-old');
    expect(state.initialBalances[0]).toMatchObject({ date: '2026-03-01', valueCents: 120000 });
    expect(state.fixedExpenses[0]).toMatchObject({ category: expect.any(String), valueCents: 2000, day: 5 });
    expect(state.scenarios[0]).toMatchObject({
      name: 'Plano antigo',
      data: {
        transactions: [{ valueCents: 300, category: 'scenario-food' }],
        fixedExpenses: [{ valueCents: 800, category: 'scenario-home', day: 5 }]
      }
    });
    expect(state.coffers[0]).toMatchObject({ id: 'old-coffer', principalCents: 1000, yieldCents: 0 });
    expect(state.coffers[0].principalCents
      + state.coffers[0].yieldCents
      + state.transactions.filter((item) => item.cofferId === 'old-coffer')
        .reduce((sum, item) => sum + item.cofferPrincipalDeltaCents + item.cofferYieldDeltaCents, 0))
      .toBe(6125);
    expect(state.transactions.find((item) => item.id === 'coffer-deposit')).toMatchObject({
      cofferOperation: 'deposit',
      cofferPrincipalDeltaCents: 5000,
      accountImpactCents: -5000
    });
    expect(state.transactions.find((item) => item.id === 'coffer-yield')).toMatchObject({
      cofferOperation: 'yield',
      cofferYieldDeltaCents: 125
    });
    expect(state.creditCards[0].limitCents).toBe(50000);
    expect(state.creditInvoices.find((item) => item.id === 'invoice-march')).toMatchObject({
      totalCents: 5400,
      paidCents: 100,
      status: 'open'
    });
    expect(state.creditInstallments.find((item) => item.id === 'item-1')).toMatchObject({
      paidCents: 100,
      status: 'partial'
    });
    expect(state.transactions.find((item) => item.id === 'payment-march')).toMatchObject({
      sourceType: 'creditInvoicePayment',
      creditInvoiceId: 'invoice-march',
      accountImpactCents: -100,
      affectsAccountBalance: true
    });
    expect(state.creditInstallments).toHaveLength(4);
    expect(state.creditInstallments.find((item) => item.id === 'item-2').invoiceId).toBe('invoice-april');
    expect(state.transactions.find((item) => item.id === 'purchase-parts')).toMatchObject({
      installmentCount: 3,
      valueCents: 1200,
      status: 'pending',
      affectsAccountBalance: false
    });
    expect(state.settings).toMatchObject({
      themeMode: 'dark',
      language: 'pt-BR',
      notificationsEnabled: false,
      annualInflationBps: 500,
      interfaceMode: 'essential',
      demoMode: false
    });
    expect(state.missions.completedIds).toEqual(['initial-balance', 'credit-card']);
    const restored = prepareBackupRestore(current, legacy);
    expect(restored.transactions.some((item) => item.id === 'purchase-parts')).toBe(true);
    expect(restored.transactions.some((item) => item.id === 'local-only')).toBe(false);
    expect(JSON.stringify(current)).toBe(currentBeforeRestore);
  });

  it('accepts minimum and selective legacy backups while rejecting malformed JSON without mutation', () => {
    const minimum = normalizeBackupEnvelope({ backupVersion: 3, schemaVersion: 1, state: {} });
    expect(validateStateShape(minimum.state)).toEqual([]);
    expect(minimum.includedSections).toHaveLength(7);
    expect(normalizeMissionState(['first-transaction']).completedIds).toEqual(['first-transaction']);

    const selective = createSelectiveBackup(createEmptyState(), ['transactions']);
    const normalizedSelective = normalizeBackupEnvelope(selective);
    expect(normalizedSelective.includedSections).toEqual(['transactions']);
    expect(normalizedSelective.includedSectionLabels.transactions).toBe('Lançamentos e saldos iniciais');

    const current = createEmptyState();
    current.transactions.push(entity('keep-this', { type: 'expense', category: '', valueCents: 100, value: 1 }));
    const before = JSON.stringify(current);
    expect(() => prepareBackupRestore(current, '{broken json')).toThrow(/JSON válido/i);
    expect(() => prepareBackupRestore(current, { backupVersion: 3, state: { transactions: 'invalid' } }))
      .toThrow(/transactions/i);
    expect(JSON.stringify(current)).toBe(before);
  });

  it('reminds for missing, stale, or changed backups, but honors snoozing', () => {
    const now = Date.parse('2026-03-31T00:00:00.000Z');
    expect(getBackupReminder({ now })).toMatch(/ainda não fez/i);
    expect(getBackupReminder({
      now,
      lastBackupAt: '2026-03-01T00:00:00.000Z',
      lastBackupStateUpdatedAt: '2026-03-01T00:00:00.000Z',
      stateUpdatedAt: '2026-03-01T00:00:00.000Z'
    })).toMatch(/tempo/i);
    expect(getBackupReminder({
      now,
      lastBackupAt: '2026-03-20T00:00:00.000Z',
      lastBackupStateUpdatedAt: '2026-03-20T00:00:00.000Z',
      stateUpdatedAt: '2026-03-21T00:00:00.000Z'
    })).toMatch(/alterações/i);
    expect(getBackupReminder({
      now,
      lastBackupAt: '2026-03-20T00:00:00.000Z',
      snoozedUntil: '2026-04-01T00:00:00.000Z'
    })).toBeNull();
  });
});
