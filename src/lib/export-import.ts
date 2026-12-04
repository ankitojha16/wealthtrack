import { ExportPayload, exportAllData, importAllData } from './db';
import { Transaction, Investment, Loan, Goal, MonthlySnapshot } from '@/types';
import { sanitizeCSVCell } from './csv-parser';

export { sanitizeCSVCell };

/**
 * Trigger file download in browser
 */
export function downloadFile(content: string, filename: string, contentType: string) {
  const blob = new Blob([content], { type: contentType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Export complete JSON backup
 */
export async function downloadJSONBackup() {
  const payload = await exportAllData();
  const jsonStr = JSON.stringify(payload, null, 2);
  const dateStr = new Date().toISOString().split('T')[0];
  downloadFile(jsonStr, `wealthtrack-backup-${dateStr}.json`, 'application/json');
}

/**
 * Export Transactions as CSV
 */
export function exportTransactionsCSV(transactions: Transaction[]) {
  const headers = ['Date', 'Type', 'Category', 'Amount', 'Payment Method', 'Description', 'Recurring'];
  const rows = transactions.map((t) => [
    sanitizeCSVCell(t.date),
    sanitizeCSVCell(t.type),
    sanitizeCSVCell(t.category || 'Other'),
    t.amount ?? 0,
    sanitizeCSVCell(t.paymentMethod || 'Other'),
    sanitizeCSVCell(t.description || ''),
    t.isRecurring ? 'Yes' : 'No',
  ]);

  const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const dateStr = new Date().toISOString().split('T')[0];
  downloadFile(csv, `wealthtrack-transactions-${dateStr}.csv`, 'text/csv');
}

/**
 * Export Investments as CSV
 */
export function exportInvestmentsCSV(investments: Investment[]) {
  const headers = ['Name', 'Type', 'Invested Amount', 'Current Value', 'Gain/Loss', 'Return %', 'Last Updated', 'Notes'];
  const rows = investments.map((inv) => {
    const invested = inv.investedAmount ?? 0;
    const current = inv.currentValue ?? 0;
    const gain = current - invested;
    const ret = invested > 0 ? ((gain / invested) * 100).toFixed(2) : '0';
    return [
      sanitizeCSVCell(inv.name),
      sanitizeCSVCell(inv.type),
      invested,
      current,
      gain,
      `"${ret}%"`,
      sanitizeCSVCell(inv.lastUpdatedAt || ''),
      sanitizeCSVCell(inv.notes || ''),
    ];
  });

  const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const dateStr = new Date().toISOString().split('T')[0];
  downloadFile(csv, `wealthtrack-investments-${dateStr}.csv`, 'text/csv');
}

/**
 * Export Loans as CSV
 */
export function exportLoansCSV(loans: Loan[]) {
  const headers = ['Loan Name', 'Type', 'Original Amount', 'Outstanding Balance', 'Monthly EMI', 'EMIs Remaining', 'Interest Rate %', 'Next EMI Date'];
  const rows = loans.map((l) => [
    sanitizeCSVCell(l.name),
    sanitizeCSVCell(l.type),
    l.originalAmount ?? l.outstandingAmount ?? 0,
    l.outstandingAmount ?? 0,
    l.monthlyEmi ?? 0,
    l.emisRemaining ?? 0,
    l.interestRate ?? 0,
    sanitizeCSVCell(l.nextEmiDate || ''),
  ]);

  const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const dateStr = new Date().toISOString().split('T')[0];
  downloadFile(csv, `wealthtrack-loans-${dateStr}.csv`, 'text/csv');
}

/**
 * Export Financial Goals as CSV
 */
export function exportGoalsCSV(goals: Goal[]) {
  const headers = ['Goal Name', 'Category', 'Target Amount', 'Current Amount', 'Remaining', 'Progress %', 'Target Date', 'Monthly Contribution'];
  const rows = goals.map((g) => {
    const target = g.targetAmount ?? 0;
    const current = g.currentAmount ?? 0;
    const remaining = Math.max(0, target - current);
    const progress = target > 0 ? ((current / target) * 100).toFixed(1) : '0';
    return [
      sanitizeCSVCell(g.name),
      sanitizeCSVCell(g.category),
      target,
      current,
      remaining,
      `"${progress}%"`,
      sanitizeCSVCell(g.targetDate || ''),
      g.monthlyContribution || 0,
    ];
  });

  const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const dateStr = new Date().toISOString().split('T')[0];
  downloadFile(csv, `wealthtrack-goals-${dateStr}.csv`, 'text/csv');
}

/**
 * Export Monthly Snapshots / Net Worth Trajectory as CSV
 */
export function exportSnapshotsCSV(snapshots: MonthlySnapshot[]) {
  const headers = ['Month', 'Net Worth', 'Total Assets', 'Total Liabilities', 'Investments Value', 'Outstanding Loans', 'Monthly Income', 'Monthly Expenses', 'Monthly Savings'];
  const rows = snapshots.map((s) => [
    sanitizeCSVCell(s.monthYear),
    s.netWorth ?? 0,
    s.totalAssets ?? 0,
    s.totalLiabilities ?? 0,
    s.totalInvestmentsValue ?? s.totalInvestments ?? 0,
    s.totalLoans ?? 0,
    s.income ?? 0,
    s.expenses ?? 0,
    s.savings ?? 0,
  ]);

  const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const dateStr = new Date().toISOString().split('T')[0];
  downloadFile(csv, `wealthtrack-networth-history-${dateStr}.csv`, 'text/csv');
}

export {
  parseCSVLine,
  standardizeDate,
  parseTransactionsCSV,
  autoCategorizeMerchant,
  partitionDuplicateTransactions,
  type CSVParseResult,
} from './csv-parser';

/**
 * Read and validate uploaded JSON backup file
 */
export function readUploadedJSON(file: File): Promise<ExportPayload> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        const parsed = JSON.parse(text);
        if (!parsed.data || typeof parsed.data !== 'object') {
          throw new Error('Invalid backup file: Missing "data" section.');
        }
        resolve(parsed);
      } catch (err) {
        reject(err instanceof Error ? err : new Error('Invalid JSON file format.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read file.'));
    reader.readAsText(file);
  });
}

