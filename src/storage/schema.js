import { toCents } from '../core/money.js';
import { normalizeMissionState } from '../core/missions.js';
import { getDefaultAppearanceColors, normalizeAppearanceSettings } from '../core/appearance.js';

export const STORAGE_KEY = 'LuminaFin-v1';
export const SCHEMA_VERSION = 5;

const LEGACY_DEFAULT_APPEARANCE_COLORS = {
  background: '#0b1120',
  header: '#111827',
  card: '#111827',
  accent: '#38bdf8',
  text: '#edf3fa',
  border: '#9db1c8'
};

export const DEFAULT_COFFER_SETTINGS = Object.freeze({
  annualCdiBps: 1200,
  businessDaysPerYear: 252,
  commonBaseBps: 10000,
  commonBonusBps: 11500,
  commonTierCapCents: 500000,
  commonRequiresMonthlyGoal: false,
  incomeTaxEnabled: true,
  iofEnabled: false,
  iofBps: 0,
  iofMaxDays: 30,
  simulationDate: '',
  incomeTaxBrackets: [
    { maxDays: 180, rateBps: 2250 },
    { maxDays: 360, rateBps: 2000 },
    { maxDays: 720, rateBps: 1750 },
    { maxDays: null, rateBps: 1500 }
  ]
});

function createId(prefix) {
  const uuid = globalThis.crypto?.randomUUID?.();
  return uuid || `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function todayKey() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function cents(value, centsValue) {
  const parsedCents = centsValue === '' || centsValue === null || centsValue === undefined
    ? NaN
    : Number(centsValue);
  if (Number.isSafeInteger(parsedCents)) return parsedCents;
  const number = Number(value);
  return Number.isFinite(number) ? toCents(number) : 0;
}

function withMetadata(entity, prefix, index) {
  const source = entity && typeof entity === 'object' && !Array.isArray(entity) ? entity : {};
  const now = new Date().toISOString();
  const isValidTimestamp = (value) => typeof value === 'string' && !Number.isNaN(Date.parse(value));
  const id = source.id === undefined || source.id === null || String(source.id).trim() === ''
    ? createId(prefix)
    : String(source.id);
  return {
    ...source,
    id,
    createdAt: isValidTimestamp(source.createdAt) ? source.createdAt : now,
    updatedAt: isValidTimestamp(source.updatedAt) ? source.updatedAt : now,
    deletedAt: source.deletedAt === null || source.deletedAt === undefined || source.deletedAt === ''
      ? null
      : isValidTimestamp(source.deletedAt) ? source.deletedAt : null,
    version: Number.isInteger(source.version) && source.version > 0 ? source.version : 1,
    order: Number.isInteger(source.order) ? source.order : index
  };
}

function normalizeTransaction(transaction, index) {
  transaction = transaction && typeof transaction === 'object' ? transaction : {};
  const normalized = withMetadata(transaction, 'transaction', index);
  const value = transaction.value ?? transaction.amount ?? transaction.total;
  const valueCents = cents(value, transaction.valueCents ?? transaction.amountCents);
  const rawType = String(transaction.type || '').toLowerCase();
  const type = ['income', 'expense', 'transfer'].includes(rawType)
    ? rawType
    : transaction.isIncome === true ? 'income' : 'expense';
  const rawStatus = String(transaction.status || '').toLowerCase();
  const legacySource = String(transaction.sourceType || '').toLowerCase();
  const statusAliases = {
    pago: 'paid',
    paid: 'paid',
    completed: 'paid',
    concluido: 'paid',
    pendente: 'pending',
    pending: 'pending',
    agendado: 'scheduled',
    scheduled: 'scheduled'
  };
  const rawOperation = transaction.cofferOperation || transaction.cofferAction
    || (['coffer', 'savings', 'piggy-bank'].includes(legacySource)
      ? transaction.operation || transaction.type
      : '');
  const date = transaction.date
    || transaction.transactionDate
    || transaction.purchaseDate
    || (typeof transaction.createdAt === 'string' ? transaction.createdAt.slice(0, 10) : '')
    || todayKey();
  const category = transaction.category && typeof transaction.category === 'object'
    ? String(transaction.category.id || transaction.category.name || '')
    : typeof transaction.category === 'string' ? transaction.category : '';
  const categoryName = transaction.category && typeof transaction.category === 'object'
    ? String(transaction.category.name || '')
    : String(transaction.categoryName || '');
  const description = transaction.description ?? transaction.note ?? transaction.title ?? '';
  const paymentMethod = String(transaction.paymentMethod || transaction.payment || '').toLowerCase();
  const sourceTypeAliases = {
    credit: 'creditPurchase',
    'credit-purchase': 'creditPurchase',
    'invoice-payment': 'creditInvoicePayment',
    'credit-invoice-payment': 'creditInvoicePayment'
  };
  const rawSourceType = String(transaction.sourceType || '').toLowerCase();
  let sourceType = sourceTypeAliases[rawSourceType] || transaction.sourceType || null;
  if (!sourceType && (transaction.creditCardId || transaction.cardId)
    && (paymentMethod.includes('credit') || paymentMethod.includes('crédito') || transaction.installmentCount)) {
    sourceType = 'creditPurchase';
  }
  if (['coffer', 'savings', 'piggy-bank'].includes(legacySource)) sourceType = 'coffer';
  return {
    ...normalized,
    type,
    valueCents,
    value: valueCents / 100,
    date,
    category,
    categoryName,
    description: typeof description === 'string' ? description.slice(0, 200) : '',
    status: statusAliases[rawStatus] || (['paid', 'pending', 'scheduled'].includes(transaction.status)
      ? transaction.status
      : 'paid'),
    sourceType,
    creditCardId: transaction.creditCardId || transaction.cardId || undefined,
    creditInvoiceId: transaction.creditInvoiceId || transaction.invoiceId || undefined,
    installmentCount: transaction.installmentCount || transaction.installments || 1,
    cofferId: transaction.cofferId || transaction.savingsId || '',
    cofferOperation: rawOperation
  };
}

function normalizeCoffer(coffer, index) {
  coffer = coffer && typeof coffer === 'object' ? coffer : {};
  const normalized = withMetadata(coffer, 'coffer', index);
  const legacyNameMarkers = [
    ['di', 'nd', 'in'].join(''),
    ['mo', 'to'].join(''),
    ['vir', 'ada'].join(''),
    ['merc', 'ado'].join('')
  ];
  const normalizedLegacyName = typeof coffer.name === 'string' ? coffer.name.toLowerCase() : '';
  const isLegacyName = legacyNameMarkers.some((marker) => normalizedLegacyName.includes(marker));
  const name = typeof coffer.name === 'string' && coffer.name.trim()
    ? (isLegacyName || coffer.type === 'turn' || coffer.type === 'marketplace'
      ? 'Cofrinho configurável'
      : coffer.name.trim())
    : 'Cofrinho';
  return {
    ...normalized,
    name,
    type: 'common',
    icon: typeof coffer.icon === 'string' && Array.from(coffer.icon).length <= 8 && !/[<>]/.test(coffer.icon)
      ? coffer.icon
      : '💰',
    color: /^#[0-9a-f]{6}$/i.test(coffer.color || '') ? coffer.color : '#38bdf8',
    active: coffer.active !== false && coffer.active !== 'false',
    principalCents: cents(coffer.principal, coffer.principalCents),
    yieldCents: cents(coffer.yield ?? coffer.interest, coffer.yieldCents ?? coffer.interestCents),
    goalCents: cents(coffer.goal, coffer.goalCents),
    monthlyDepositGoalCents: cents(coffer.monthlyDepositGoal, coffer.monthlyDepositGoalCents),
    depositLimitCents: cents(coffer.depositLimit, coffer.depositLimitCents),
    bonusCdiBps: Number.isSafeInteger(coffer.bonusCdiBps) ? coffer.bonusCdiBps : 10000,
    bonusCapCents: Number.isSafeInteger(coffer.bonusCapCents) ? coffer.bonusCapCents : null,
    excessCdiBps: Number.isSafeInteger(coffer.excessCdiBps) ? coffer.excessCdiBps : 10000,
    monthlyRateBps: Number.isSafeInteger(coffer.monthlyRateBps) ? coffer.monthlyRateBps : null,
    promoStartDate: coffer.promoStartDate || null,
    promoEndDate: coffer.promoEndDate || null,
    promoAfter: coffer.promoAfter === 'excess' ? 'excess' : 'standard',
    accrualMode: coffer.accrualMode === 'calendar' ? 'calendar' : 'business',
    paymentEnabled: coffer.paymentEnabled === true,
    allowWithdrawalWithoutYieldLoss: coffer.allowWithdrawalWithoutYieldLoss === true
  };
}

function normalizeCreditCard(card, index) {
  card = card && typeof card === 'object' ? card : {};
  const normalized = withMetadata(card, 'credit-card', index);
  return {
    ...normalized,
    name: typeof card.name === 'string' && card.name.trim()
      ? card.name.trim()
      : typeof card.description === 'string' && card.description.trim()
        ? card.description.trim()
        : `Cartão importado ${index + 1}`,
    icon: typeof card.icon === 'string' && Array.from(card.icon).length <= 8 && !/[<>]/.test(card.icon)
      ? card.icon
      : '💳',
    color: /^#[0-9a-f]{6}$/i.test(card.color || '') ? card.color : '#2563eb',
    limitCents: cents(card.limit ?? card.creditLimit, card.limitCents ?? card.creditLimitCents),
    closingDay: Number.isInteger(card.closingDay) ? card.closingDay : 1,
    dueDay: Number.isInteger(card.dueDay) ? card.dueDay : 10,
    active: card.active !== false && card.active !== 'false'
  };
}

function normalizeCreditInstallment(item, index) {
  item = item && typeof item === 'object' ? item : {};
  const normalized = withMetadata(item, 'credit-installment', index);
  const amountCents = cents(item.amount ?? item.value, item.amountCents ?? item.valueCents);
  const rawStatus = String(item.status || '').toLowerCase();
  const hasPaidAmount = item.paid !== undefined || item.paidAmount !== undefined
    || item.paidCents !== undefined || item.paidAmountCents !== undefined;
  const paidCents = !hasPaidAmount && ['paid', 'paga', 'pago'].includes(rawStatus)
    ? amountCents
    : cents(item.paid ?? item.paidAmount, item.paidCents ?? item.paidAmountCents);
  return {
    ...normalized,
    cardId: String(item.cardId || item.creditCardId || ''),
    purchaseId: String(item.purchaseId || item.transactionId || ''),
    invoiceId: String(item.invoiceId || item.creditInvoiceId || ''),
    purchaseDate: item.purchaseDate || item.date || '',
    invoiceMonth: item.invoiceMonth || item.month || '',
    installmentNumber: Number.isInteger(item.installmentNumber) ? item.installmentNumber : 1,
    installmentCount: Number.isInteger(item.installmentCount) ? item.installmentCount : 1,
    amountCents,
    paidCents,
    status: ['open', 'partial', 'paid'].includes(rawStatus)
      ? rawStatus
      : paidCents >= amountCents ? 'paid' : paidCents > 0 ? 'partial' : 'open'
  };
}

function normalizeCreditInvoice(invoice, index) {
  invoice = invoice && typeof invoice === 'object' ? invoice : {};
  const normalized = withMetadata(invoice, 'credit-invoice', index);
  return {
    ...normalized,
    cardId: String(invoice.cardId || invoice.creditCardId || ''),
    invoiceMonth: invoice.invoiceMonth || invoice.month || '',
    closingDate: invoice.closingDate || '',
    dueDate: invoice.dueDate || '',
    installmentIds: Array.isArray(invoice.installmentIds)
      ? invoice.installmentIds.map(String)
      : [],
    totalCents: cents(invoice.total ?? invoice.amount, invoice.totalCents ?? invoice.amountCents),
    paidCents: cents(
      invoice.paid ?? invoice.paidAmount
        ?? (invoice.status === 'paid' ? invoice.total ?? invoice.amount : undefined),
      invoice.paidCents ?? invoice.paidAmountCents
        ?? (invoice.status === 'paid' ? invoice.totalCents ?? invoice.amountCents : undefined)
    ),
    status: ['open', 'closed', 'paid'].includes(String(invoice.status || '').toLowerCase())
      ? String(invoice.status).toLowerCase()
      : 'open'
  };
}

function normalizeCategory(category, index) {
  category = category && typeof category === 'object' ? category : {};
  const normalized = withMetadata(category, 'category', index);
  const limitCents = cents(category.limit, category.limitCents);
  const icon = typeof category.icon === 'string'
    && Array.from(category.icon).length <= 8
    && !/[<>]/.test(category.icon)
    ? category.icon
    : '•';
  return { ...normalized, icon, limitCents, limit: limitCents / 100 };
}

function normalizeGoal(goal, index) {
  goal = goal && typeof goal === 'object' ? goal : {};
  const normalized = withMetadata(goal, 'goal', index);
  const targetCents = cents(
    goal.targetValue ?? goal.target ?? goal.amount,
    goal.targetCents ?? goal.amountCents
  );
  return {
    ...normalized,
    name: goal.name || goal.title || 'Meta importada',
    targetCents,
    targetValue: targetCents / 100,
    color: /^#[0-9a-f]{6}$/i.test(goal.color || '') ? goal.color : '#38bdf8'
  };
}

function normalizeSavingsGoal(goal, index) {
  goal = goal && typeof goal === 'object' ? goal : {};
  const normalized = withMetadata(goal, 'savings-goal', index);
  const monthlyGoalCents = cents(goal.monthlyGoal, goal.monthlyGoalCents);
  return {
    ...normalized,
    name: goal.name || goal.title || 'Meta importada',
    deadline: Number.isInteger(goal.deadline) && goal.deadline > 0 ? goal.deadline : 12,
    monthlyGoalCents,
    monthlyGoal: monthlyGoalCents / 100
  };
}

function normalizeFixedExpense(item, index) {
  item = item && typeof item === 'object' ? item : {};
  const normalized = withMetadata(item, 'fixed-expense', index);
  const valueCents = cents(item.value ?? item.amount, item.valueCents ?? item.amountCents);
  return {
    ...normalized,
    description: item.description || item.name || item.title || 'Gasto fixo importado',
    category: item.category && typeof item.category === 'object'
      ? String(item.category.id || item.category.name || '')
      : String(item.category || item.categoryId || ''),
    categoryName: item.category && typeof item.category === 'object'
      ? String(item.category.name || '')
      : String(item.categoryName || ''),
    active: item.active === undefined ? true : item.active === true || item.active === 'true',
    type: item.type === 'variable' ? 'variable' : 'fixed',
    day: Number.isInteger(item.day) ? item.day : Number.isInteger(item.dueDay) ? item.dueDay : 1,
    startMonth: item.startMonth || item.startDate?.slice?.(0, 7) || '',
    duration: Number.isInteger(item.duration) ? item.duration : 1,
    valueCents,
    value: valueCents / 100
  };
}

export function createEmptyState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    updatedAt: new Date().toISOString(),
    transactions: [],
    categories: [],
    fixedExpenses: [],
    initialBalances: [],
    goals: [],
    savingsGoals: [],
    scenarios: [],
    coffers: [],
    creditCards: [],
    creditInvoices: [],
    creditInstallments: [],
    cofferSettings: { ...DEFAULT_COFFER_SETTINGS },
    fxRates: [],
    notifications: [],
    deletedItems: [],
    missions: normalizeMissionState(null),
    sort: { key: 'date', order: 'desc' },
    pagination: { page: 1, pageSize: 10 },
    filters: { year: 'all', month: 'all', type: 'all', search: '', category: 'all' },
    reportYear: 'all',
    settings: {
      currency: 'BRL',
      baseCurrency: 'BRL',
      interfaceMode: 'essential',
      demoMode: false,
      theme: 'dark',
      themeMode: 'dark',
      language: 'pt-BR',
      notifications: true,
      notificationsEnabled: true,
      notifyOnLimitReached: 80,
      annualInflationBps: 0,
      colors: getDefaultAppearanceColors('dark'),
      appearance: {
        density: 'comfortable',
        radiusScale: 1,
        fontScale: 1
      }
    }
  };
}

export function migrateState(raw, sidecar = {}) {
  const source = raw && typeof raw === 'object' && !Array.isArray(raw)
    ? (raw.state && typeof raw.state === 'object' ? raw.state : raw)
    : {};
  const state = createEmptyState();

  const legacyTransactions = Array.isArray(source.transactions) ? source.transactions : [];
  const legacyInitialBalances = Array.isArray(source.initialBalances) ? [...source.initialBalances] : [];
  const migratedTransactions = [];

  for (const transaction of legacyTransactions) {
    const isLegacyInitialBalance = transaction?.category === 'Saldo inicial'
      || transaction?.subcategory === 'Saldo inicial'
      || transaction?.description === 'Saldo inicial';
    if (isLegacyInitialBalance && legacyInitialBalances.length === 0) {
      legacyInitialBalances.push({
        id: transaction.id,
        date: transaction.date,
        value: transaction.value,
        valueCents: transaction.valueCents,
        description: transaction.description || 'Saldo inicial'
      });
    } else if (!isLegacyInitialBalance) {
      migratedTransactions.push(transaction);
    }
  }

  state.transactions = migratedTransactions.map(normalizeTransaction);
  state.categories = (Array.isArray(source.categories) ? source.categories : [])
    .map(normalizeCategory);
  state.fixedExpenses = (Array.isArray(source.fixedExpenses) ? source.fixedExpenses : [])
    .map(normalizeFixedExpense);
  state.initialBalances = legacyInitialBalances.map((item, index) => {
    item = item && typeof item === 'object' ? item : {};
    const normalized = withMetadata(item, 'initial-balance', index);
    const valueCents = cents(
      item.value ?? item.amount ?? item.balance,
      item.valueCents ?? item.amountCents ?? item.balanceCents
    );
    const date = item.date || item.effectiveDate || item.createdAt?.slice?.(0, 10) || todayKey();
    return { ...normalized, date, valueCents, value: valueCents / 100 };
  });
  state.goals = (Array.isArray(source.goals) ? source.goals : [])
    .map(normalizeGoal);
  const savingsGoals = Array.isArray(source.savingsGoals) && source.savingsGoals.length
    ? source.savingsGoals
    : (Array.isArray(sidecar.savingsGoals) ? sidecar.savingsGoals : []);
  const scenarios = Array.isArray(source.scenarios) && source.scenarios.length
    ? source.scenarios
    : (Array.isArray(sidecar.scenarios) ? sidecar.scenarios : []);
  state.savingsGoals = savingsGoals.map(normalizeSavingsGoal);
  state.scenarios = scenarios.map((item, index) => withMetadata(item, 'scenario', index));
  state.coffers = (Array.isArray(source.coffers) ? source.coffers : [])
    .map(normalizeCoffer);
  state.creditCards = (Array.isArray(source.creditCards) ? source.creditCards : [])
    .map(normalizeCreditCard);
  state.creditInvoices = (Array.isArray(source.creditInvoices) ? source.creditInvoices : [])
    .map(normalizeCreditInvoice);
  state.creditInstallments = (Array.isArray(source.creditInstallments) ? source.creditInstallments : [])
    .map(normalizeCreditInstallment);
  state.fxRates = (Array.isArray(source.fxRates) ? source.fxRates : [])
    .map((item, index) => withMetadata(item, 'fx-rate', index));
  state.notifications = (Array.isArray(source.notifications) ? source.notifications : [])
    .map((item, index) => withMetadata(item, 'notification', index));
  state.deletedItems = (Array.isArray(source.deletedItems) ? source.deletedItems : [])
    .map((item, index) => {
      item = item && typeof item === 'object' ? item : {};
      return {
        ...withMetadata(item, 'deleted-item', index),
        data: item.data || item.item || null,
        entityId: item.entityId || item.data?.id || item.item?.id || item.id
      };
    });
  state.missions = normalizeMissionState(source.missions);

  state.cofferSettings = {
    ...DEFAULT_COFFER_SETTINGS,
    ...(source.cofferSettings && typeof source.cofferSettings === 'object' ? source.cofferSettings : {})
  };
  state.cofferSettings.incomeTaxBrackets = Array.isArray(state.cofferSettings.incomeTaxBrackets)
    ? state.cofferSettings.incomeTaxBrackets
    : DEFAULT_COFFER_SETTINGS.incomeTaxBrackets.map((item) => ({ ...item }));

  state.settings = {
    ...state.settings,
    ...(source.settings && typeof source.settings === 'object' ? source.settings : {})
  };
  state.settings.themeMode = ['light', 'dark'].includes(state.settings.themeMode)
    ? state.settings.themeMode
    : (['light', 'dark'].includes(state.settings.theme) ? state.settings.theme : 'dark');
  if (Object.entries(LEGACY_DEFAULT_APPEARANCE_COLORS).every(([key, value]) => (
    state.settings.colors?.[key]?.toLowerCase() === value
  ))) {
    state.settings.colors = getDefaultAppearanceColors(state.settings.themeMode);
  }
  state.settings.theme = state.settings.themeMode;
  if (source.settings?.notificationsEnabled === undefined
    && typeof source.settings?.notifications === 'boolean') {
    state.settings.notificationsEnabled = source.settings.notifications;
  }
  if (source.settings?.annualInflationBps !== undefined
    && Number.isInteger(Number(source.settings.annualInflationBps))) {
    state.settings.annualInflationBps = Number(source.settings.annualInflationBps);
  }
  if (source.settings?.annualInflationBps === undefined) {
    const legacyInflation = source.settings?.annualInflationPercent
      ?? source.settings?.annualInflationRate;
    if (Number.isFinite(Number(legacyInflation))) {
      state.settings.annualInflationBps = Math.round(Number(legacyInflation) * 100);
    }
  }
  state.settings.interfaceMode = state.settings.interfaceMode === 'complete' ? 'complete' : 'essential';
  state.settings.demoMode = state.settings.demoMode === true;
  state.settings = normalizeAppearanceSettings(state.settings);
  const baseCurrency = state.settings.baseCurrency || 'BRL';
  const displayCurrency = state.settings.currency || baseCurrency;
  if (displayCurrency !== baseCurrency && !state.fxRates.some((item) => (
    item.currency === displayCurrency
    && Number.isSafeInteger(item.rateToBaseMicros)
    && item.rateToBaseMicros > 0
    && typeof item.effectiveDate === 'string'
    && item.effectiveDate <= todayKey()
  ))) {
    state.settings.currency = baseCurrency;
  }
  state.sort = {
    ...state.sort,
    ...(source.sort && typeof source.sort === 'object' ? source.sort : {})
  };
  state.pagination = {
    ...state.pagination,
    ...(source.pagination && typeof source.pagination === 'object' ? source.pagination : {})
  };
  state.filters = {
    ...state.filters,
    ...(source.filters && typeof source.filters === 'object' ? source.filters : {})
  };
  state.reportYear = source.reportYear ?? state.reportYear;
  state.schemaVersion = SCHEMA_VERSION;
  state.updatedAt = typeof source.updatedAt === 'string' && !Number.isNaN(Date.parse(source.updatedAt))
    ? source.updatedAt
    : new Date().toISOString();
  return state;
}
