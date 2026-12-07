const PREVIEW_ROWS = [
  { sectionId: 'transactions', id: 'transactions', label: 'Lançamentos', collections: ['transactions'] },
  { sectionId: 'transactions', id: 'initialBalances', label: 'Saldos iniciais', collections: ['initialBalances'] },
  { sectionId: 'creditCards', id: 'creditCards', label: 'Cartões, faturas e parcelas', collections: ['creditCards', 'creditInvoices', 'creditInstallments'] },
  { sectionId: 'coffers', id: 'coffers', label: 'Cofrinhos e movimentações', collections: ['coffers'] },
  { sectionId: 'fixedExpenses', id: 'fixedExpenses', label: 'Gastos fixos', collections: ['fixedExpenses'] },
  { sectionId: 'categories', id: 'categories', label: 'Categorias', collections: ['categories'] },
  { sectionId: 'planning', id: 'planning', label: 'Metas e cenários', collections: ['goals', 'savingsGoals', 'scenarios'] },
  { sectionId: 'settings', id: 'settings', label: 'Configurações e preferências', collections: [] }
];

function stableStringify(value) {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

function sectionEntities(state, row) {
  const entities = row.collections.flatMap((collection) => (
    Array.isArray(state?.[collection])
      ? state[collection].map((item) => [`${collection}:${item.id}`, item])
      : []
  ));
  if (row.id === 'transactions') {
    return entities.filter(([, item]) => !item.cofferId && !item.cofferOperation
      && !['creditPurchase', 'creditInvoicePayment', 'fixedExpense'].includes(item.sourceType));
  }
  if (row.id === 'coffers') {
    return [
      ...entities,
      ['coffers:settings', state?.cofferSettings || {}],
      ...(state?.transactions || [])
        .filter((item) => item.cofferId || item.cofferOperation)
        .map((item) => [`cofferTransaction:${item.id}`, item])
    ];
  }
  if (row.id === 'fixedExpenses') {
    return [
      ...entities,
      ...(state?.transactions || [])
        .filter((item) => item.sourceType === 'fixedExpense')
        .map((item) => [`fixedTransaction:${item.id}`, item])
    ];
  }
  if (row.id === 'creditCards') {
    return [
      ...entities,
      ...(state?.transactions || [])
        .filter((item) => ['creditPurchase', 'creditInvoicePayment'].includes(item.sourceType))
        .map((item) => [`creditTransaction:${item.id}`, item])
    ];
  }
  if (row.id === 'settings') {
    return [['settings:preferences', {
      settings: state?.settings || {},
      cofferSettings: state?.cofferSettings || {},
      sort: state?.sort || {},
      pagination: state?.pagination || {},
      filters: state?.filters || {},
      reportYear: state?.reportYear ?? null,
      missions: state?.missions || {}
    }]];
  }
  return entities;
}

function compareSection(before, after) {
  const beforeMap = new Map(before);
  const afterMap = new Map(after);
  let updated = 0;
  for (const [id, value] of afterMap) {
    if (beforeMap.has(id) && stableStringify(beforeMap.get(id)) !== stableStringify(value)) updated += 1;
  }
  const added = [...afterMap.keys()].filter((id) => !beforeMap.has(id)).length;
  const removed = [...beforeMap.keys()].filter((id) => !afterMap.has(id)).length;
  return { before: beforeMap.size, after: afterMap.size, added, updated, removed };
}

export function buildStateChangePreview(currentState, nextState, {
  mode = 'replace',
  sections = PREVIEW_ROWS.map((row) => row.sectionId)
} = {}) {
  const selectedSections = new Set(sections);
  const rows = PREVIEW_ROWS
    .filter((row) => selectedSections.has(row.sectionId))
    .map((row) => ({
      id: row.id,
      sectionId: row.sectionId,
      label: row.label,
      ...compareSection(sectionEntities(currentState, row), sectionEntities(nextState, row))
    }));
  return {
    mode,
    sections: [...selectedSections],
    rows,
    totals: rows.reduce((totals, row) => ({
      added: totals.added + row.added,
      updated: totals.updated + row.updated,
      removed: totals.removed + row.removed
    }), { added: 0, updated: 0, removed: 0 })
  };
}

export const STATE_PREVIEW_LABELS = Object.freeze({
  merge: 'Mesclagem: mantém itens locais e aplica itens novos/atualizados.',
  replace: 'Substituição: os dados atuais das seções selecionadas serão trocados.',
  'replace-selected': 'Restauração seletiva: apenas as seções escolhidas serão substituídas.'
});
