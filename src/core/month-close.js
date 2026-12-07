import { createMissingFixedExpenseOccurrences } from './fixed-expenses.js';
import { summarizeCreditInvoice } from './credit-cards.js';

const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

export function summarizeMonthClose(state, month, asOfDate = new Date()) {
  if (!MONTH_PATTERN.test(month || '')) throw new RangeError('Mês de referência inválido.');
  const [year, monthNumber] = month.split('-').map(Number);
  const monthDate = new Date(year, monthNumber - 1, 1);
  const referenceDate = asOfDate instanceof Date
    ? `${asOfDate.getFullYear()}-${String(asOfDate.getMonth() + 1).padStart(2, '0')}-${String(asOfDate.getDate()).padStart(2, '0')}`
    : String(asOfDate).slice(0, 10);
  const transactions = Array.isArray(state?.transactions) ? state.transactions : [];
  const pendingTransactions = transactions.filter((item) => (
    item.date?.startsWith(month)
    && ['pending', 'scheduled'].includes(item.status)
    && item.sourceType !== 'creditPurchase'
    && item.sourceType !== 'creditInvoicePayment'
  ));
  const missingFixedExpenses = createMissingFixedExpenseOccurrences(
    Array.isArray(state?.fixedExpenses) ? state.fixedExpenses : [],
    transactions,
    monthDate,
    (index) => `month-close-preview-${index}`,
    referenceDate
  );
  const invoices = (Array.isArray(state?.creditInvoices) ? state.creditInvoices : [])
    .map((invoice) => summarizeCreditInvoice(invoice, state?.creditInstallments || [], referenceDate))
    .filter((invoice) => invoice.remainingCents > 0
      && (invoice.invoiceMonth === month || invoice.dueDate?.startsWith(month)))
    .sort((left, right) => left.dueDate.localeCompare(right.dueDate));
  const cofferMovements = transactions.filter((item) => (
    item.date?.startsWith(month) && (item.cofferId || item.cofferOperation)
  ));

  return {
    month,
    pendingTransactions,
    missingFixedExpenses,
    invoices,
    cofferMovements,
    cofferYieldCents: cofferMovements.reduce((sum, item) => sum + (item.cofferYieldDeltaCents || 0), 0)
  };
}
