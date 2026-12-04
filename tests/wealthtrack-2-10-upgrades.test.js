import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { partitionDuplicateTransactions } from '../src/lib/csv-parser.ts';
import { calculateXIRR } from '../src/lib/calculations/index.ts';

test('Upgrade 2.10 - partitionDuplicateTransactions flags matching ledger records and keeps unique rows', () => {
  const existing = [
    {
      date: '2026-11-10',
      type: 'expense',
      amount: 649,
      description: 'Netflix Ultra HD',
    },
    {
      date: '2026-11-15',
      type: 'income',
      amount: 85000,
      description: 'Monthly Tech Salary',
    },
  ];

  const incoming = [
    // Exact duplicate with messy whitespace & mixed case
    { date: '2026-11-10', type: 'expense', amount: 649.0, description: '  netflix   ultra hd ' },
    // Same date/desc, different amount -> NOT a duplicate
    { date: '2026-11-10', type: 'expense', amount: 749, description: 'Netflix Ultra HD' },
    // Different date, same amount/desc -> NOT a duplicate
    { date: '2026-12-10', type: 'expense', amount: 649, description: 'Netflix Ultra HD' },
    // Brand new transaction
    { date: '2026-11-18', type: 'expense', amount: 320, description: 'Metro Smart Card' },
  ];

  const { uniqueTransactions, duplicateIndices } = partitionDuplicateTransactions(incoming, existing);
  assert.deepEqual(duplicateIndices, [0]);
  assert.equal(uniqueTransactions.length, 3);
  assert.equal(uniqueTransactions[0].amount, 749);
  assert.equal(uniqueTransactions[1].date, '2026-12-10');
  assert.equal(uniqueTransactions[2].description, 'Metro Smart Card');
});

test('Upgrade 2.10 - portfolio cashflows compute converged annualized XIRR', () => {
  const result = calculateXIRR([
    { amount: -100000, date: '2025-12-01' },
    { amount: 115000, date: '2026-12-01' },
  ]);

  assert.equal(result.status, 'converged');
  assert.ok(result.xirr > 14.5 && result.xirr < 15.5, `Expected ~15% XIRR, got ${result.xirr}`);
});

test('Upgrade 2.10 - verify UI wiring for CSV duplicate guard, Portfolio XIRR card, and Tax Optimizer deep links', () => {
  const rootDir = process.cwd();

  const csvModal = fs.readFileSync(path.join(rootDir, 'src/components/budget/CSVImportModal.tsx'), 'utf8');
  assert.ok(csvModal.includes('partitionDuplicateTransactions'), 'CSVImportModal must use partitionDuplicateTransactions');
  assert.ok(csvModal.includes('skipDuplicates'), 'CSVImportModal must expose skipDuplicates toggle');
  assert.ok(csvModal.includes('Already in ledger'), 'CSVImportModal preview must badge duplicate rows');

  const invPage = fs.readFileSync(path.join(rootDir, 'src/app/investments/page.tsx'), 'utf8');
  assert.ok(invPage.includes('calculateXIRR'), 'Investments page must import calculateXIRR');
  assert.ok(invPage.includes('portfolioXirr'), 'Investments page must compute portfolioXirr');
  assert.ok(invPage.includes('XIRR'), 'Investments page must render XIRR indicator');

  const reportsPage = fs.readFileSync(path.join(rootDir, 'src/app/reports/page.tsx'), 'utf8');
  assert.ok(reportsPage.includes('useSearchParams'), 'Reports page must support ?tab search param');
  assert.ok(reportsPage.includes('Suspense'), 'Reports page must wrap useSearchParams in Suspense');

  const toolsPage = fs.readFileSync(path.join(rootDir, 'src/app/tools/page.tsx'), 'utf8');
  assert.ok(toolsPage.includes('/reports?tab=tax'), 'Tools page must deep-link to Tax Optimizer');
  assert.ok(toolsPage.includes('/reports?tab=health'), 'Tools page must deep-link to Financial Health Diagnostic');

  const palette = fs.readFileSync(path.join(rootDir, 'src/components/common/CommandPalette.tsx'), 'utf8');
  assert.ok(palette.includes('/reports?tab=tax'), 'CommandPalette must deep-link Tax Optimizer');
});
