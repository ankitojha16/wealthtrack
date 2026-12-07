import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { calculateDebtPayoffStrategies } from '../src/lib/calculations/index.ts';

test('Upgrade 2.12 - calculateDebtPayoffStrategies ranks Avalanche vs Snowball accurately and excludes settled loans', () => {
  const strategies = calculateDebtPayoffStrategies([
    {
      id: 'home',
      name: 'Home Loan',
      type: 'Home Loan',
      outstandingAmount: 2500000,
      monthlyEmi: 22000,
      emisRemaining: 180,
      interestRate: 8.5,
      createdAt: 0,
      updatedAt: 0,
    },
    {
      id: 'personal',
      name: 'Personal Loan',
      type: 'Personal Loan',
      outstandingAmount: 200000,
      monthlyEmi: 6500,
      emisRemaining: 36,
      interestRate: 14.2,
      createdAt: 0,
      updatedAt: 0,
    },
    {
      id: 'auto',
      name: 'Auto Loan',
      type: 'Car Loan',
      outstandingAmount: 150000,
      monthlyEmi: 8000,
      emisRemaining: 20,
      interestRate: 9.8,
      createdAt: 0,
      updatedAt: 0,
    },
    {
      id: 'settled',
      name: 'Old Bike Loan',
      type: 'Other',
      outstandingAmount: 0,
      monthlyEmi: 3000,
      emisRemaining: 0,
      interestRate: 11.0,
      createdAt: 0,
      updatedAt: 0,
    },
  ]);

  assert.equal(strategies.avalanche.length, 3);
  assert.deepEqual(
    strategies.avalanche.map((l) => l.id),
    ['personal', 'auto', 'home']
  );
  assert.equal(strategies.topAvalancheLoan?.id, 'personal');

  assert.deepEqual(
    strategies.snowball.map((l) => l.id),
    ['auto', 'personal', 'home']
  );
  assert.equal(strategies.topSnowballLoan?.id, 'auto');

  const empty = calculateDebtPayoffStrategies([]);
  assert.equal(empty.topAvalancheLoan, null);
  assert.equal(empty.topSnowballLoan, null);
  assert.deepEqual(empty.avalanche, []);
});

test('Upgrade 2.12 - verify BalanceSheetManager, custom prepayment input, and Avalanche/Snowball strategy UI wiring', () => {
  const rootDir = process.cwd();

  const bsmPath = path.join(rootDir, 'src/components/reports/BalanceSheetManager.tsx');
  assert.ok(fs.existsSync(bsmPath), 'BalanceSheetManager.tsx must exist');
  const bsm = fs.readFileSync(bsmPath, 'utf8');
  assert.ok(bsm.includes('addAsset') && bsm.includes('addLiability'), 'BalanceSheetManager must support adding assets and liabilities');
  assert.ok(bsm.includes('editAsset') && bsm.includes('removeAsset'), 'BalanceSheetManager must support editing and deleting assets');

  const reports = fs.readFileSync(path.join(rootDir, 'src/app/reports/page.tsx'), 'utf8');
  assert.ok(reports.includes('BalanceSheetManager'), 'Reports page must integrate BalanceSheetManager');

  const loans = fs.readFileSync(path.join(rootDir, 'src/app/loans/page.tsx'), 'utf8');
  assert.ok(loans.includes('calculateDebtPayoffStrategies'), 'Loans page must use calculateDebtPayoffStrategies');
  assert.ok(loans.includes('Payoff Priority Strategy'), 'Loans page must display strategy selector');
  assert.ok(loans.includes('Custom extra prepayment'), 'Loans page must allow custom monthly prepayment input');
});
