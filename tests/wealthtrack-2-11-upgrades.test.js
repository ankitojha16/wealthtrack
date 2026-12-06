import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { computeMonthlyCashflowHistory } from '../src/lib/calculations/index.ts';

test('Upgrade 2.11 - computeMonthlyCashflowHistory aggregates trailing 6 months across year boundaries', () => {
  const history = computeMonthlyCashflowHistory(
    [
      { type: 'income', amount: 100000, date: '2025-10-05' },
      { type: 'expense', amount: 40000, date: '2025-10-18' },
      { type: 'income', amount: 120000, date: '2026-01-03' },
      { type: 'expense', amount: 150000, date: '2026-01-20' },
      { type: 'income', amount: 90000, date: '2026-02-01' },
      { type: 'expense', amount: 30000, date: '2026-02-14' },
      // Outside window (too early or future month)
      { type: 'income', amount: 500000, date: '2025-05-01' },
      { type: 'income', amount: 500000, date: '2026-04-01' },
    ],
    '2026-02',
    6
  );

  assert.deepEqual(
    history.map((m) => m.monthYear),
    ['2025-09', '2025-10', '2025-11', '2025-12', '2026-01', '2026-02']
  );

  // Empty month has zeros and 0% savings rate
  assert.deepEqual(history[0], {
    monthYear: '2025-09',
    income: 0,
    expenses: 0,
    netSavings: 0,
    savingsRate: 0,
  });

  // Positive surplus month (Oct 2025: 100k - 40k = 60k -> 60%)
  assert.equal(history[1].netSavings, 60000);
  assert.equal(history[1].savingsRate, 60);

  // Deficit month (Jan 2026: 120k - 150k = -30k -> -25%)
  assert.equal(history[4].netSavings, -30000);
  assert.equal(history[4].savingsRate, -25);

  // Anchor month (Feb 2026: 90k - 30k = 60k -> 66.7%)
  assert.equal(history[5].netSavings, 60000);
  assert.equal(history[5].savingsRate, 66.7);
});

test('Upgrade 2.11 - verify Budget filtered export/summary and Reports 6-month trend integration', () => {
  const rootDir = process.cwd();

  const budgetPage = fs.readFileSync(path.join(rootDir, 'src/app/budget/page.tsx'), 'utf8');
  assert.ok(budgetPage.includes('filteredSummary'), 'Budget page must compute filteredSummary');
  assert.ok(budgetPage.includes('Export CSV'), 'Budget page must expose labeled Export CSV button');
  assert.ok(budgetPage.includes('Export filtered transactions as CSV'), 'Budget CSV button must have accessible aria-label');

  const reportsPage = fs.readFileSync(path.join(rootDir, 'src/app/reports/page.tsx'), 'utf8');
  assert.ok(reportsPage.includes('computeMonthlyCashflowHistory'), 'Reports page must use computeMonthlyCashflowHistory');
  assert.ok(reportsPage.includes('6-Month Cashflow & Savings Trajectory'), 'Reports Monthly tab must render 6-Month Cashflow card');
});
