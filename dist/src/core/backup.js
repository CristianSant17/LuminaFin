import { createEmptyState, migrateState, SCHEMA_VERSION } from '../storage/schema.js';
import { validateStateShape } from './validation.js';
import { toCents } from './money.js';
import { buildCreditInstallmentSchedule, getCreditInvoiceDates } from './credit-cards.js';

export const BACKUP_SECTIONS = Object.freeze([
  { id: 'transactions', label: 'Lançamentos e saldos iniciais' },
  { id: 'creditCards', label: 'Cartões e faturas' },
  { id: 'coffers', label: 'Cofrinhos e histórico' },
  { id: 'fixedExpenses', label: 'Gastos fixos' },
  { id: 'categories', label: 'Categorias' },
  { id: 'planning', label: 'Metas e cenários' },
  { id: 'settings', label: 'Configurações e preferências' }
]);

const SECTION_IDS = new Set(BACKUP_SECTIONS.map(({ id }) => id));
const CREDIT_TRANSACTION = (transaction) => (
  transaction?.sourceType === 'creditPurchase'
  || transaction?.sourceType === 'creditInvoicePayment'
);
const COFFER_TRANSACTION = (transaction) => Boolean(transaction?.cofferId || transaction?.cofferOperation);
const FIXED_TRANSACTION = (transaction) => transaction?.sourceType === 'fixedExpense';
const ORDINARY_TRANSACTION = (transaction) => (
  !CREDIT_TRANSACTION(transaction) && !COFFER_TRANSACTION(transaction) && !FIXED_TRANSACTION(transaction)
);

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function dateOnly(value, fallback = new Date().toISOString().slice(0, 10)) {
  const date = typeof value === 'string' ? value.slice(0, 10) : '';
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(`${date}T00:00:00`) : null;
  return parsed && !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date
    ? date
    : fallback;
}

function monthOnly(value) {
  return typeof value === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(value) ? value : '';
}

function centsFrom(record, centsKeys, valueKeys) {
  for (const key of centsKeys) {
    if (Number.isSafeInteger(record?.[key])) return record[key];
    if (record?.[key] !== undefined && Number.isSafeInteger(Number(record[key]))) return Number(record[key]);
  }
  for (const key of valueKeys) {
    if (Number.isFinite(Number(record?.[key]))) return toCents(Number(record[key]));
  }
  return 0;
}

const COLLECTION_KEYS = [
  'categories', 'transactions', 'fixedExpenses', 'initialBalances', 'goals',
  'savingsGoals', 'scenarios', 'coffers', 'creditCards', 'creditInvoices',
  'creditInstallments', 'fxRates', 'notifications', 'deletedItems'
];

function createUniqueId(usedIds, preferred, prefix) {
  const candidate = typeof preferred === 'string' ? preferred.trim() : '';
  if (candidate && candidate.length <= 128 && !usedIds.has(candidate)) {
    usedIds.add(candidate);
    return candidate;
  }
  let suffix = 1;
  let id = `${prefix}-${suffix}`;
  while (usedIds.has(id)) {
    suffix += 1;
    id = `${prefix}-${suffix}`;
  }
  usedIds.add(id);
  return id;
}

function allIds(state) {
  return new Set(COLLECTION_KEYS.flatMap((key) => (
    Array.isArray(state[key]) ? state[key].map((item) => item?.id).filter(Boolean) : []
  )));
}

function ensureCategory(state, reference, fallbackName = '') {
  const rawId = typeof reference === 'string' ? reference.trim() : '';
  if (!rawId) return '';
  let category = state.categories.find((item) => item.id === rawId);
  if (!category) {
    category = state.categories.find((item) => item.name.toLocaleLowerCase() === rawId.toLocaleLowerCase());
  }
  if (!category) {
    const name = Array.from(String(fallbackName || rawId))
      .filter((character) => {
        const code = character.charCodeAt(0);
        return code > 31 && code !== 127 && character !== '<' && character !== '>';
      })
      .join('')
      .trim()
      .slice(0, 60) || 'Importada';
    const usedIds = allIds(state);
    const id = createUniqueId(usedIds, rawId, 'legacy-category');
    const timestamp = new Date().toISOString();
    category = {
      id,
      name,
      type: 'both',
      icon: '•',
      subcategories: [],
      limit: 0,
      limitCents: 0,
      preset: false,
      createdAt: timestamp,
      updatedAt: timestamp,
      deletedAt: null,
      version: 1
    };
    state.categories.push(category);
  }
  if (category.type !== 'both') category.type = 'both';
  return category.id;
}

function repairCategoryReferences(state) {
  for (const transaction of state.transactions) {
    if (transaction.category) {
      const original = transaction.category;
      transaction.category = ensureCategory(state, original, transaction.categoryName || original);
    }
  }
  for (const expense of state.fixedExpenses) {
    const original = expense.category || expense.categoryId || expense.categoryName || 'legacy-fixed-expense';
    expense.category = ensureCategory(state, String(original), expense.categoryName || original);
    if (!expense.description?.trim()) expense.description = expense.name || expense.title || 'Gasto fixo importado';
    if (!Number.isSafeInteger(expense.valueCents) || expense.valueCents <= 0) {
      expense.valueCents = centsFrom(expense, ['amountCents'], ['amount', 'value']);
      expense.value = expense.valueCents / 100;
    }
    if (!Number.isInteger(expense.day) || expense.day < 1 || expense.day > 31) {
      expense.day = Number.isInteger(expense.dueDay) ? Math.min(31, Math.max(1, expense.dueDay)) : 1;
    }
    if (expense.type === 'variable') {
      expense.startMonth = monthOnly(expense.startMonth) || monthOnly(expense.startDate?.slice?.(0, 7))
        || dateOnly(expense.date).slice(0, 7);
      if (!Number.isInteger(expense.duration) || expense.duration < 1) expense.duration = 1;
    }
    expense.active = expense.active !== false;
  }
  for (const transaction of state.transactions) {
    if (transaction.cofferOperation === 'purchase' && !transaction.category) continue;
    if (transaction.type === 'income' || transaction.type === 'expense') {
      if (transaction.category) {
        const category = state.categories.find((item) => item.id === transaction.category);
        if (category && category.type !== 'both' && category.type !== transaction.type) category.type = 'both';
      }
    }
  }
}

const COFFER_OPERATION_ALIASES = new Map([
  ['opening', 'opening'], ['open', 'opening'], ['abertura', 'opening'], ['saldo-inicial', 'opening'],
  ['deposit', 'deposit'], ['deposito', 'deposit'], ['depósito', 'deposit'], ['aporte', 'deposit'],
  ['withdrawal', 'withdrawal'], ['withdraw', 'withdrawal'], ['resgate', 'withdrawal'], ['saque', 'withdrawal'],
  ['purchase', 'purchase'], ['pagamento', 'purchase'], ['compra', 'purchase'],
  ['yield', 'yield'], ['interest', 'yield'], ['rendimento', 'yield'], ['rendimento-diario', 'yield']
]);

function repairCoffers(state) {
  const usedIds = allIds(state);
  const ensureCoffer = (reference, name = '') => {
    const key = typeof reference === 'string' ? reference.trim() : '';
    let coffer = key ? state.coffers.find((item) => item.id === key) : null;
    if (!coffer && name) coffer = state.coffers.find((item) => item.name === name);
    if (coffer) return coffer;
    const timestamp = new Date().toISOString();
    const id = createUniqueId(usedIds, key, 'legacy-coffer');
    coffer = {
      id,
      name: (name || 'Cofrinho importado').slice(0, 60),
      type: 'common',
      icon: '💰',
      color: '#38bdf8',
      active: true,
      principalCents: 0,
      yieldCents: 0,
      goalCents: 0,
      monthlyDepositGoalCents: 0,
      depositLimitCents: 0,
      bonusCdiBps: 10000,
      bonusCapCents: null,
      excessCdiBps: 10000,
      monthlyRateBps: null,
      promoStartDate: null,
      promoEndDate: null,
      promoAfter: 'standard',
      accrualMode: 'business',
      paymentEnabled: false,
      allowWithdrawalWithoutYieldLoss: false,
      createdAt: timestamp,
      updatedAt: timestamp,
      deletedAt: null,
      version: 1
    };
    state.coffers.push(coffer);
    return coffer;
  };

  const aliases = new Map([
    ['coffer-deposit', 'deposit'], ['coffer-withdrawal', 'withdrawal'],
    ['coffer-yield', 'yield'], ['coffer-purchase', 'purchase'],
    ['coffer-opening', 'opening']
  ]);
  for (const transaction of state.transactions) {
    const candidate = String(transaction.cofferOperation || transaction.cofferAction || transaction.operation || '').toLowerCase();
    let operation = COFFER_OPERATION_ALIASES.get(candidate) || aliases.get(candidate);
    const linked = Boolean(transaction.cofferId || transaction.sourceType === 'coffer' || operation);
    if (!linked) continue;
    if (!operation) operation = transaction.type === 'income' ? 'yield' : 'deposit';
    transaction.cofferOperation = operation;
    transaction.sourceType = 'coffer';
    const coffer = ensureCoffer(
      transaction.cofferId || transaction.savingsId,
      transaction.cofferName || transaction.savingsName || ''
    );
    transaction.cofferId = coffer.id;
    transaction.date = dateOnly(transaction.date || transaction.createdAt);
    const amountCents = Math.abs(centsFrom(transaction, ['valueCents', 'amountCents'], ['value', 'amount']));
    if (!Number.isSafeInteger(transaction.cofferPrincipalDeltaCents)) {
      transaction.cofferPrincipalDeltaCents = ['opening', 'deposit'].includes(operation)
        ? amountCents
        : ['withdrawal', 'purchase'].includes(operation) ? -amountCents : 0;
    }
    if (!Number.isSafeInteger(transaction.cofferYieldDeltaCents)) {
      transaction.cofferYieldDeltaCents = operation === 'yield' ? amountCents : 0;
    }
    if (!Number.isSafeInteger(transaction.accountImpactCents)) {
      transaction.accountImpactCents = operation === 'deposit'
        ? -amountCents
        : operation === 'withdrawal' ? amountCents : 0;
    }
    if (operation === 'yield') transaction.type = 'income';
    if (operation === 'purchase') transaction.type = 'expense';
  }

  for (const coffer of state.coffers) {
    coffer.type = 'common';
    if (!coffer.name?.trim()) coffer.name = 'Cofrinho importado';
    const events = state.transactions.filter((item) => item.cofferId === coffer.id);
    const hasLegacyBalance = coffer.balance !== undefined || coffer.balanceCents !== undefined;
    if (hasLegacyBalance && coffer.principal === undefined && coffer.principalCents === 0) {
      const balanceCents = Math.max(0, centsFrom(coffer, ['balanceCents'], ['balance']));
      const yieldCents = Math.max(0, centsFrom(coffer, ['interestCents', 'yieldCents'], ['interest', 'yield']));
      const principalEvents = events.reduce((sum, item) => sum + item.cofferPrincipalDeltaCents, 0);
      const yieldEvents = events.reduce((sum, item) => sum + item.cofferYieldDeltaCents, 0);
      coffer.principalCents = Math.max(0, balanceCents - yieldCents - principalEvents);
      coffer.yieldCents = Math.max(0, yieldCents - yieldEvents);
    }
  }
}

function repairCreditReferences(state) {
  const usedIds = allIds(state);
  const cardAliases = new Map();
  const fallbackCardKey = '__legacy_missing_card__';
  const findInvoice = (reference) => state.creditInvoices.find((invoice) => invoice.id === reference);
  for (const card of state.creditCards) {
    if (!card.name?.trim()) card.name = 'Cartão importado';
    cardAliases.set(card.id, card.id);
    if (!Number.isInteger(card.closingDay) || card.closingDay < 1 || card.closingDay > 31) card.closingDay = 1;
    if (!Number.isInteger(card.dueDay) || card.dueDay < 1 || card.dueDay > 31) card.dueDay = 10;
    if (typeof card.active !== 'boolean') card.active = true;
  }

  const ensureCard = (reference, name = '') => {
    const key = typeof reference === 'string' && reference.trim() ? reference.trim() : fallbackCardKey;
    if (cardAliases.has(key)) return cardAliases.get(key);
    const existing = state.creditCards.find((item) => item.id === key);
    if (existing) {
      cardAliases.set(key, existing.id);
      return existing.id;
    }
    if (name) {
      const named = state.creditCards.find((item) => item.name === name);
      if (named) {
        cardAliases.set(key, named.id);
        return named.id;
      }
    }
    const timestamp = new Date().toISOString();
    const id = createUniqueId(usedIds, key === fallbackCardKey ? '' : key, 'legacy-card');
    state.creditCards.push({
      id,
      name: (name || 'Cartão importado').slice(0, 60),
      icon: '💳',
      color: '#2563eb',
      limitCents: 1,
      closingDay: 1,
      dueDay: 10,
      active: false,
      createdAt: timestamp,
      updatedAt: timestamp,
      deletedAt: null,
      version: 1
    });
    cardAliases.set(key, id);
    return id;
  };

  for (const transaction of state.transactions) {
    const legacyMethod = String(transaction.paymentMethod || transaction.payment || '').toLowerCase();
    const hasInstallments = state.creditInstallments.some((item) => item.purchaseId === transaction.id);
    if (transaction.sourceType === 'creditPurchase'
      || transaction.sourceType === 'credit'
      || transaction.creditCardId
      || transaction.cardId
      || hasInstallments
      || legacyMethod.includes('credit') || legacyMethod.includes('crédito')) {
      if (transaction.sourceType !== 'creditInvoicePayment') transaction.sourceType = 'creditPurchase';
      if (transaction.sourceType === 'creditPurchase') {
        const linkedInstallmentCard = state.creditInstallments
          .find((item) => item.purchaseId === transaction.id)?.cardId;
        transaction.creditCardId = ensureCard(
          transaction.creditCardId || transaction.cardId || linkedInstallmentCard,
          transaction.cardName
        );
        transaction.type = 'expense';
        transaction.status = 'pending';
        transaction.affectsAccountBalance = false;
        const count = Number(transaction.installmentCount || transaction.installments || 1);
        transaction.installmentCount = Number.isInteger(count) ? Math.min(24, Math.max(1, count)) : 1;
      }
    }
  }

  const invoiceCard = (invoice) => state.creditInstallments.find((item) => item.invoiceId === invoice.id)?.cardId;
  for (const invoice of state.creditInvoices) {
    invoice.cardId = ensureCard(invoice.cardId || invoiceCard(invoice), invoice.cardName);
    invoice.invoiceMonth = monthOnly(invoice.invoiceMonth)
      || monthOnly(invoice.closingDate?.slice?.(0, 7))
      || monthOnly(invoice.dueDate?.slice?.(0, 7))
      || monthOnly(state.creditInstallments.find((item) => item.invoiceId === invoice.id)?.invoiceMonth)
      || new Date().toISOString().slice(0, 7);
    const card = state.creditCards.find((item) => item.id === invoice.cardId);
    const dates = getCreditInvoiceDates(invoice.invoiceMonth, card.closingDay, card.dueDay);
    invoice.closingDate = dateOnly(invoice.closingDate, dates.closingDate);
    invoice.dueDate = dateOnly(invoice.dueDate, dates.dueDate);
  }

  for (const installment of state.creditInstallments) {
    const invoice = findInvoice(installment.invoiceId);
    const purchase = state.transactions.find((item) => item.id === installment.purchaseId);
    installment.cardId = ensureCard(
      installment.cardId || invoice?.cardId || purchase?.creditCardId,
      installment.cardName
    );
    installment.purchaseDate = dateOnly(installment.purchaseDate || purchase?.date || installment.createdAt);
    installment.invoiceMonth = monthOnly(installment.invoiceMonth)
      || monthOnly(invoice?.invoiceMonth)
      || installment.purchaseDate.slice(0, 7);
    if (!Number.isSafeInteger(installment.amountCents)) {
      installment.amountCents = centsFrom(installment, ['valueCents'], ['value', 'amount']);
    }
    if (!Number.isSafeInteger(installment.paidCents)) {
      installment.paidCents = centsFrom(installment, ['paidAmountCents'], ['paid', 'paidAmount']);
    }
    installment.paidCents = Math.min(installment.amountCents, Math.max(0, installment.paidCents));
  }

  const ensureInvoice = (cardId, invoiceMonth, preferredId = '') => {
    let invoice = preferredId ? findInvoice(preferredId) : null;
    if (invoice && (invoice.cardId !== cardId || invoice.invoiceMonth !== invoiceMonth)) invoice = null;
    if (!invoice) invoice = state.creditInvoices.find((item) => (
      item.cardId === cardId && item.invoiceMonth === invoiceMonth
    ));
    if (invoice) return invoice;
    const card = state.creditCards.find((item) => item.id === cardId);
    const dates = getCreditInvoiceDates(invoiceMonth, card.closingDay, card.dueDay);
    const timestamp = new Date().toISOString();
    const id = createUniqueId(usedIds, preferredId || `${cardId}:${invoiceMonth}`, 'legacy-invoice');
    invoice = {
      id,
      cardId,
      invoiceMonth,
      ...dates,
      installmentIds: [],
      totalCents: 0,
      paidCents: 0,
      status: 'open',
      createdAt: timestamp,
      updatedAt: timestamp,
      deletedAt: null,
      version: 1
    };
    state.creditInvoices.push(invoice);
    return invoice;
  };

  for (const installment of state.creditInstallments) {
    let invoice = findInvoice(installment.invoiceId);
    if (!invoice || invoice.cardId !== installment.cardId || invoice.invoiceMonth !== installment.invoiceMonth) {
      invoice = ensureInvoice(installment.cardId, installment.invoiceMonth, installment.invoiceId);
    }
    installment.invoiceId = invoice.id;
  }

  const createTransactionForPurchase = (purchaseId, cardId, items) => {
    const timestamp = new Date().toISOString();
    const id = createUniqueId(usedIds, purchaseId, 'legacy-purchase');
    const valueCents = items.reduce((sum, item) => sum + item.amountCents, 0);
    const purchaseDate = dateOnly(items[0]?.purchaseDate);
    const transaction = {
      id,
      date: purchaseDate,
      type: 'expense',
      category: '',
      valueCents,
      value: valueCents / 100,
      description: items[0]?.description || 'Compra importada no cartão',
      payment: 'Cartão de crédito',
      status: 'pending',
      sourceType: 'creditPurchase',
      creditCardId: cardId,
      installmentCount: items.length,
      affectsAccountBalance: false,
      createdAt: timestamp,
      updatedAt: timestamp,
      deletedAt: null,
      version: 1
    };
    state.transactions.push(transaction);
    for (const item of items) item.purchaseId = id;
    return transaction;
  };

  const transactionById = () => new Map(state.transactions.map((transaction) => [transaction.id, transaction]));
  let purchases = transactionById();
  for (const installment of state.creditInstallments) {
    if (!installment.purchaseId || !purchases.has(installment.purchaseId)) {
      const oldId = installment.purchaseId;
      const group = oldId
        ? state.creditInstallments.filter((item) => item.purchaseId === oldId)
        : [installment];
      createTransactionForPurchase(oldId, installment.cardId, group);
      purchases = transactionById();
    } else {
      const transaction = purchases.get(installment.purchaseId);
      transaction.sourceType = 'creditPurchase';
      transaction.creditCardId = installment.cardId;
      transaction.type = 'expense';
      transaction.status = 'pending';
      transaction.affectsAccountBalance = false;
    }
  }

  purchases = transactionById();
  for (const transaction of state.transactions.filter((item) => item.sourceType === 'creditPurchase')) {
    const card = state.creditCards.find((item) => item.id === transaction.creditCardId)
      || state.creditCards.find((item) => item.id === ensureCard(transaction.creditCardId));
    transaction.creditCardId = card.id;
    transaction.date = dateOnly(transaction.date || transaction.createdAt);
    transaction.installmentCount = Math.min(24, Math.max(1, Number(transaction.installmentCount) || 1));
    let items = state.creditInstallments.filter((item) => item.purchaseId === transaction.id);
    if (items.length === 0) {
      const generated = buildCreditInstallmentSchedule({
        card,
        purchaseId: transaction.id,
        purchaseDate: transaction.date,
        amountCents: transaction.valueCents,
        installmentCount: transaction.installmentCount,
        createId: (index) => createUniqueId(usedIds, '', `legacy-installment-${transaction.id}-${index}`)
      });
      for (const item of generated) {
        const invoice = ensureInvoice(card.id, item.invoiceMonth, item.invoiceId);
        item.invoiceId = invoice.id;
        state.creditInstallments.push(item);
      }
      items = state.creditInstallments.filter((item) => item.purchaseId === transaction.id);
    }
    items.sort((left, right) => left.installmentNumber - right.installmentNumber);
    const itemTotal = items.reduce((sum, item) => sum + item.amountCents, 0);
    if (itemTotal > 0 && transaction.valueCents !== itemTotal) {
      transaction.originalValueCents = transaction.valueCents;
      transaction.valueCents = itemTotal;
      transaction.value = itemTotal / 100;
    }
    transaction.installmentCount = items.length;
    items.forEach((item, index) => {
      item.installmentNumber = index + 1;
      item.installmentCount = items.length;
      item.cardId = transaction.creditCardId;
      item.purchaseDate = dateOnly(item.purchaseDate || transaction.date);
      item.status = item.paidCents >= item.amountCents ? 'paid' : item.paidCents > 0 ? 'partial' : 'open';
    });
  }

  for (const invoice of state.creditInvoices) {
    const items = state.creditInstallments.filter((item) => item.invoiceId === invoice.id);
    const currentTotal = items.reduce((sum, item) => sum + item.amountCents, 0);
    const missingTotal = Math.max(0, invoice.totalCents - currentTotal);
    if (missingTotal > 0) {
      const card = state.creditCards.find((item) => item.id === invoice.cardId);
      const purchaseId = createUniqueId(usedIds, '', `legacy-invoice-purchase-${invoice.id}`);
      const timestamp = new Date().toISOString();
      const purchaseDate = dateOnly(invoice.closingDate);
      const purchase = {
        id: purchaseId,
        date: purchaseDate,
        type: 'expense',
        category: '',
        valueCents: missingTotal,
        value: missingTotal / 100,
        description: 'Compra importada da fatura',
        payment: 'Cartão de crédito',
        status: 'pending',
        sourceType: 'creditPurchase',
        creditCardId: card.id,
        installmentCount: 1,
        affectsAccountBalance: false,
        createdAt: timestamp,
        updatedAt: timestamp,
        deletedAt: null,
        version: 1
      };
      const itemId = createUniqueId(usedIds, '', `legacy-invoice-item-${invoice.id}`);
      const paidCents = Math.min(missingTotal, Math.max(0, invoice.paidCents - items.reduce((sum, item) => sum + item.paidCents, 0)));
      state.transactions.push(purchase);
      state.creditInstallments.push({
        id: itemId,
        cardId: card.id,
        purchaseId,
        invoiceId: invoice.id,
        purchaseDate,
        invoiceMonth: invoice.invoiceMonth,
        installmentNumber: 1,
        installmentCount: 1,
        amountCents: missingTotal,
        paidCents,
        status: paidCents === missingTotal ? 'paid' : paidCents > 0 ? 'partial' : 'open',
        createdAt: timestamp,
        updatedAt: timestamp,
        deletedAt: null,
        version: 1
      });
    }
  }

  const invoicePaymentTotals = new Map();
  for (const transaction of state.transactions) {
    if (transaction.sourceType !== 'creditInvoicePayment') continue;
    const invoice = findInvoice(transaction.creditInvoiceId);
    if (!invoice) {
      delete transaction.sourceType;
      delete transaction.creditInvoiceId;
      delete transaction.creditCardId;
      continue;
    }
    transaction.type = 'transfer';
    transaction.status = 'paid';
    transaction.category = '';
    if (!Number.isSafeInteger(transaction.accountImpactCents)) {
      const paidFromCoffer = transaction.paymentSource === 'coffer' || transaction.cofferOperation === 'purchase';
      transaction.accountImpactCents = paidFromCoffer ? 0 : -Math.abs(transaction.valueCents);
      transaction.affectsAccountBalance = !paidFromCoffer;
    }
    invoicePaymentTotals.set(
      invoice.id,
      (invoicePaymentTotals.get(invoice.id) || 0) + transaction.valueCents
    );
  }
  for (const invoice of state.creditInvoices) {
    invoice.paidCents = Math.max(invoice.paidCents, invoicePaymentTotals.get(invoice.id) || 0);
  }

  for (const invoice of state.creditInvoices) {
    const items = state.creditInstallments.filter((item) => item.invoiceId === invoice.id);
    const declaredPaid = Math.max(0, invoice.paidCents || 0);
    let currentPaid = items.reduce((sum, item) => sum + item.paidCents, 0);
    let remainingDeclared = Math.max(0, declaredPaid - currentPaid);
    for (const item of items) {
      const extraPaid = Math.min(remainingDeclared, item.amountCents - item.paidCents);
      item.paidCents += extraPaid;
      remainingDeclared -= extraPaid;
      item.status = item.paidCents === item.amountCents ? 'paid' : item.paidCents > 0 ? 'partial' : 'open';
    }
    currentPaid = items.reduce((sum, item) => sum + item.paidCents, 0);
    invoice.installmentIds = items.map((item) => item.id);
    invoice.totalCents = items.reduce((sum, item) => sum + item.amountCents, 0);
    invoice.paidCents = currentPaid;
    invoice.status = invoice.totalCents > 0 && invoice.paidCents >= invoice.totalCents ? 'paid' : 'open';
    invoice.updatedAt = invoice.updatedAt || new Date().toISOString();
  }

  for (const card of state.creditCards) {
    const usedCents = state.creditInstallments
      .filter((item) => item.cardId === card.id)
      .reduce((sum, item) => sum + Math.max(0, item.amountCents - item.paidCents), 0);
    if (!Number.isSafeInteger(card.limitCents) || card.limitCents <= 0) {
      card.limitCents = Math.max(1, usedCents);
      card.active = false;
    }
  }
}

export function normalizeBackupEnvelope(input) {
  let envelope = input;
  if (typeof envelope === 'string') {
    try {
      envelope = JSON.parse(envelope);
    } catch {
      throw new TypeError('O arquivo não contém um JSON válido.');
    }
  }
  if (!envelope || typeof envelope !== 'object' || Array.isArray(envelope)) {
    throw new TypeError('O backup precisa ser um objeto JSON.');
  }
  if (Object.hasOwn(envelope, 'state')
    && (!envelope.state || typeof envelope.state !== 'object' || Array.isArray(envelope.state))) {
    throw new TypeError('A seção de dados do backup está vazia ou malformada.');
  }
  const backupVersion = envelope.backupVersion === undefined ? 1 : Number(envelope.backupVersion);
  if (!Number.isInteger(backupVersion) || backupVersion < 1) {
    throw new TypeError('A versão do backup é inválida.');
  }
  if (backupVersion > 4) {
    throw new TypeError('Este backup foi criado por uma versão mais recente do LuminaFin.');
  }
  const rawState = envelope.state || envelope;
  for (const key of COLLECTION_KEYS) {
    if (rawState[key] === null || rawState[key] === undefined) continue;
    if (!Array.isArray(rawState[key])) {
      throw new TypeError(`A seção "${key}" do backup precisa ser uma lista.`);
    }
    if (rawState[key].some((item) => !item || typeof item !== 'object' || Array.isArray(item))) {
      throw new TypeError(`A seção "${key}" contém um item inválido.`);
    }
  }
  for (const key of ['settings', 'cofferSettings']) {
    const value = rawState[key];
    if (value !== null && value !== undefined
      && (typeof value !== 'object' || Array.isArray(value))) {
      throw new TypeError(`A seção "${key}" do backup está malformada.`);
    }
  }
  const rawSchemaVersion = Number(envelope.schemaVersion ?? rawState.schemaVersion ?? 1);
  if (!Number.isInteger(rawSchemaVersion) || rawSchemaVersion < 1) {
    throw new TypeError('A versão dos dados do backup é inválida.');
  }
  if (rawSchemaVersion > SCHEMA_VERSION) {
    throw new TypeError('O schema deste backup é mais recente que o suportado por esta versão do LuminaFin.');
  }

  const includedSections = getBackupSections(envelope);
  const state = migrateState(rawState);
  repairBackupState(state);
  const issues = validateStateShape(state);
  if (issues.length > 0) {
    throw new TypeError(`Os dados do backup não puderam ser recuperados: ${issues.slice(0, 4).join('; ')}.`);
  }
  const included = new Set(includedSections);
  return {
    backupVersion: 4,
    schemaVersion: SCHEMA_VERSION,
    exportedAt: typeof envelope.exportedAt === 'string' && !Number.isNaN(Date.parse(envelope.exportedAt))
      ? envelope.exportedAt
      : new Date().toISOString(),
    includedSections,
    includedSectionLabels: Object.fromEntries(
      BACKUP_SECTIONS.filter(({ id }) => included.has(id)).map(({ id, label }) => [id, label])
    ),
    state
  };
}

function repairBackupState(state) {
  const today = new Date().toISOString().slice(0, 10);
  state.transactions = state.transactions.map((transaction) => ({
    ...transaction,
    date: dateOnly(transaction.date || transaction.createdAt, today),
    description: typeof transaction.description === 'string' ? transaction.description.slice(0, 200) : ''
  }));
  state.initialBalances = state.initialBalances.map((balance) => ({
    ...balance,
    date: dateOnly(balance.date || balance.createdAt, today)
  }));
  repairCategoryReferences(state);
  repairCoffers(state);
  repairCreditReferences(state);
  for (const scenario of state.scenarios) {
    scenario.name = String(scenario.name || scenario.title || 'Cenário importado').trim().slice(0, 100)
      || 'Cenário importado';
    scenario.description = typeof scenario.description === 'string'
      ? scenario.description.slice(0, 500)
      : '';
    scenario.date = dateOnly(scenario.date || scenario.createdAt, today);
    const rawData = scenario.data && typeof scenario.data === 'object' && !Array.isArray(scenario.data)
      ? scenario.data
      : {};
    const snapshot = migrateState(rawData);
    scenario.data = {
      categories: snapshot.categories,
      transactions: snapshot.transactions.map((transaction) => ({
        ...transaction,
        date: dateOnly(transaction.date || transaction.createdAt, today)
      })),
      fixedExpenses: snapshot.fixedExpenses,
      settings: { ...state.settings, ...snapshot.settings }
    };
    repairCategoryReferences(scenario.data);
  }
  for (const category of state.categories) {
    if (!category.name?.trim()) category.name = category.label || 'Categoria importada';
    category.name = category.name.slice(0, 60);
    category.type = ['income', 'expense', 'both'].includes(category.type) ? category.type : 'both';
    if (!Number.isSafeInteger(category.limitCents) || category.limitCents < 0) category.limitCents = 0;
    category.limit = category.limitCents / 100;
    if (typeof category.icon !== 'string' || Array.from(category.icon).length > 8 || /[<>]/.test(category.icon)) {
      category.icon = '•';
    }
  }
  const settings = state.settings;
  if (!/^[A-Z]{3}$/.test(settings.currency || '')) settings.currency = 'BRL';
  if (!/^[A-Z]{3}$/.test(settings.baseCurrency || '')) settings.baseCurrency = 'BRL';
  if (!['light', 'dark', 'system'].includes(settings.theme)) settings.theme = 'light';
  if (!Number.isInteger(settings.annualInflationBps)
    || settings.annualInflationBps < 0 || settings.annualInflationBps > 10000) {
    settings.annualInflationBps = 0;
  }
  for (const transaction of state.transactions) {
    if (!['income', 'expense', 'transfer'].includes(transaction.type)) transaction.type = 'expense';
    if (!['paid', 'pending', 'scheduled'].includes(transaction.status)) transaction.status = 'paid';
    if (!Number.isSafeInteger(transaction.valueCents) || transaction.valueCents <= 0) {
      transaction.valueCents = centsFrom(transaction, ['amountCents'], ['amount', 'value']);
      transaction.value = transaction.valueCents / 100;
    }
  }
}

function normalizeSections(sections) {
  if (!Array.isArray(sections)) throw new TypeError('Selecione ao menos uma seção para o backup.');
  const selected = [...new Set(sections)];
  if (selected.length === 0 || selected.some((section) => !SECTION_IDS.has(section))) {
    throw new TypeError('A seleção de seções do backup é inválida.');
  }
  return selected;
}

function mergeUniqueById(target, items) {
  const byId = new Map(target.map((item) => [item.id, item]));
  for (const item of items) byId.set(item.id, item);
  return [...byId.values()];
}

function getCategoryDependencies(state, transactions, fixedExpenses = []) {
  const ids = new Set([
    ...transactions.map((item) => item.category),
    ...fixedExpenses.map((item) => item.category)
  ].filter(Boolean));
  return state.categories.filter((category) => ids.has(category.id));
}

export function createSelectiveBackup(state, sections, exportedAt = new Date().toISOString()) {
  const selected = normalizeSections(sections);
  const included = new Set(selected);
  const backupState = createEmptyState();
  const transactions = [];
  let fixedExpenses = [];

  if (included.has('transactions')) {
    transactions.push(...state.transactions.filter(ORDINARY_TRANSACTION));
    backupState.initialBalances = clone(state.initialBalances);
  }
  if (included.has('creditCards')) {
    backupState.creditCards = clone(state.creditCards);
    backupState.creditInvoices = clone(state.creditInvoices);
    backupState.creditInstallments = clone(state.creditInstallments);
    transactions.push(...state.transactions.filter(CREDIT_TRANSACTION));
  }
  if (included.has('coffers')) {
    backupState.coffers = clone(state.coffers);
    backupState.cofferSettings = clone(state.cofferSettings);
    transactions.push(...state.transactions.filter(COFFER_TRANSACTION));
  }
  if (included.has('fixedExpenses')) {
    fixedExpenses = clone(state.fixedExpenses);
    backupState.fixedExpenses = fixedExpenses;
    transactions.push(...state.transactions.filter(FIXED_TRANSACTION));
  }
  if (included.has('categories')) backupState.categories = clone(state.categories);
  if (included.has('planning')) {
    backupState.goals = clone(state.goals);
    backupState.savingsGoals = clone(state.savingsGoals);
    backupState.scenarios = clone(state.scenarios);
  }
  if (included.has('settings')) {
    for (const key of [
      'settings', 'sort', 'pagination', 'filters', 'reportYear', 'fxRates',
      'notifications', 'deletedItems', 'missions'
    ]) {
      backupState[key] = clone(state[key]);
    }
  }

  backupState.transactions = mergeUniqueById([], transactions);
  if (!included.has('categories')) {
    backupState.categories = getCategoryDependencies(state, backupState.transactions, fixedExpenses);
  }

  return {
    schemaVersion: state.schemaVersion,
    backupVersion: 4,
    exportedAt,
    includedSections: selected,
    includedSectionLabels: Object.fromEntries(
      BACKUP_SECTIONS
        .filter(({ id }) => included.has(id))
        .map(({ id, label }) => [id, label])
    ),
    state: backupState
  };
}

export function getBackupSections(envelope) {
  if (!Array.isArray(envelope?.includedSections)) {
    return BACKUP_SECTIONS.map(({ id }) => id);
  }
  return normalizeSections(envelope.includedSections);
}

function replaceTransactionGroup(current, incoming, predicate) {
  return [
    ...current.filter((transaction) => !predicate(transaction)),
    ...incoming.filter(predicate)
  ];
}

export function restoreBackupSections(currentState, importedState, sections) {
  const selected = new Set(normalizeSections(sections));
  const result = clone(currentState);

  if (selected.has('transactions')) {
    result.transactions = replaceTransactionGroup(result.transactions, importedState.transactions, ORDINARY_TRANSACTION);
    result.initialBalances = clone(importedState.initialBalances);
  }
  if (selected.has('creditCards')) {
    for (const key of ['creditCards', 'creditInvoices', 'creditInstallments']) {
      result[key] = clone(importedState[key]);
    }
    result.transactions = replaceTransactionGroup(result.transactions, importedState.transactions, CREDIT_TRANSACTION);
  }
  if (selected.has('coffers')) {
    result.coffers = clone(importedState.coffers);
    result.cofferSettings = clone(importedState.cofferSettings);
    result.transactions = replaceTransactionGroup(result.transactions, importedState.transactions, COFFER_TRANSACTION);
  }
  if (selected.has('fixedExpenses')) {
    result.fixedExpenses = clone(importedState.fixedExpenses);
    result.transactions = replaceTransactionGroup(result.transactions, importedState.transactions, FIXED_TRANSACTION);
  }
  if (selected.has('categories')) result.categories = clone(importedState.categories);
  if (selected.has('planning')) {
    for (const key of ['goals', 'savingsGoals', 'scenarios']) result[key] = clone(importedState[key]);
  }
  if (selected.has('settings')) {
    for (const key of [
      'settings', 'sort', 'pagination', 'filters', 'reportYear', 'fxRates',
      'notifications', 'deletedItems', 'missions'
    ]) {
      result[key] = clone(importedState[key]);
    }
  }

  if (!selected.has('categories')) {
    const categoryIds = new Set(result.categories.map((category) => category.id));
    for (const dependency of importedState.categories) {
      if (!categoryIds.has(dependency.id)) {
        result.categories.push(clone(dependency));
        categoryIds.add(dependency.id);
      }
    }
  }
  return result;
}

export function prepareBackupRestore(currentState, input, requestedSections) {
  const backup = normalizeBackupEnvelope(input);
  const selectedSections = requestedSections === undefined
    ? backup.includedSections
    : normalizeSections(requestedSections)
      .filter((section) => backup.includedSections.includes(section));
  if (selectedSections.length === 0) {
    throw new TypeError('Nenhuma das seções selecionadas está presente neste backup.');
  }
  const candidate = migrateState(restoreBackupSections(currentState, backup.state, selectedSections));
  const issues = validateStateShape(candidate);
  if (issues.length > 0) {
    throw new TypeError(`Os dados restaurados não passaram pela validação: ${issues.slice(0, 4).join('; ')}.`);
  }
  return candidate;
}

export function getBackupReminder({
  lastBackupAt,
  lastBackupStateUpdatedAt,
  stateUpdatedAt,
  snoozedUntil,
  now = Date.now(),
  reminderDays = 30
}) {
  if (Number.isFinite(Date.parse(snoozedUntil)) && Date.parse(snoozedUntil) > now) return null;
  if (!Number.isFinite(Date.parse(lastBackupAt))) {
    return 'Você ainda não fez um backup. Exporte uma cópia para proteger seus dados.';
  }
  if (Number.isFinite(Date.parse(stateUpdatedAt))
    && Number.isFinite(Date.parse(lastBackupStateUpdatedAt))
    && Date.parse(stateUpdatedAt) > Date.parse(lastBackupStateUpdatedAt)) {
    return 'Há alterações desde o último backup. Salve uma cópia atualizada dos seus dados.';
  }
  if (now - Date.parse(lastBackupAt) >= reminderDays * 24 * 60 * 60 * 1000) {
    return 'Já faz um tempo desde o último backup. Salve uma cópia atualizada dos seus dados.';
  }
  return null;
}
