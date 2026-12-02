import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateSWP,
  calculateEMI,
  calculateLoanPrepayment,
  calculateFIRE,
  calculateFinancialHealthScore,
  detectSubscriptions,
  calculateDebtFreedomForecast,
} from '../src/lib/calculations/index.ts';
import {
  parseTransactionsCSV,
  standardizeDate,
  sanitizeCSVCell,
} from '../src/lib/csv-parser.ts';
import { formatIndianNumber } from '../src/lib/formatters/index.ts';
import { convertCurrency } from '../src/lib/data/currencies.ts';

test('Audit 2.9 - calculateSWP caps withdrawal when corpus depletes mid-month', () => {
  const result = calculateSWP({
    initialCorpus: 10000,
    monthlyWithdrawal: 6000,
    annualRate: 0,
    years: 1,
  });

  assert.equal(result.totalWithdrawn, 10000);
  assert.equal(result.remainingValue, 0);
});

test('Audit 2.9 - calculateEMI produces full 0% amortization schedule and guards non-finite inputs', () => {
  const zeroRate = calculateEMI(12000, 0, 4);
  assert.equal(zeroRate.monthlyEmi, 3000);
  assert.equal(zeroRate.totalInterest, 0);
  assert.equal(zeroRate.totalPayment, 12000);
  assert.equal(zeroRate.breakdown.length, 4);
  assert.equal(zeroRate.breakdown[3].balance, 0);

  const invalid = calculateEMI(Number.NaN, 10, 12);
  assert.equal(invalid.monthlyEmi, 0);
  assert.deepEqual(invalid.breakdown, []);
});

test('Audit 2.9 - calculateLoanPrepayment supports month 1, 0% interest, and negative rate clamp', () => {
  const earlyPrepay = calculateLoanPrepayment(100000, 10, 12, 20000, 1);
  assert.ok(earlyPrepay.interestSaved > 0);
  assert.ok(earlyPrepay.monthsReduced >= 2);

  const zeroRatePrepay = calculateLoanPrepayment(120000, 0, 12, 60000, 1);
  assert.equal(zeroRatePrepay.interestSaved, 0);
  assert.equal(zeroRatePrepay.monthsReduced, 6);

  const negRate = calculateLoanPrepayment(120000, -5, 12, 60000, 1);
  assert.equal(negRate.newTotalInterest, 0);
});

test('Audit 2.9 - calculateFIRE signals unreachable FIRE target instead of defaulting to 0 years', () => {
  const unreachable = calculateFIRE(30, 50, 0, 100000, 0, 0, 6, 4);
  assert.equal(unreachable.fireReached, false);
  assert.equal(unreachable.yearsToFire, -1);
  assert.equal(unreachable.canRetireNow, false);
});

test('Audit 2.9 - calculateFinancialHealthScore penalizes active EMIs with zero income', () => {
  const health = calculateFinancialHealthScore({
    monthlyIncome: 0,
    monthlyExpenses: 20000,
    totalMonthlyEmi: 15000,
    liquidAssets: 50000,
    totalAssets: 200000,
    totalLiabilities: 100000,
    totalInvestments: 50000,
    activeGoals: [],
  });

  assert.equal(health.metrics.emiToIncomeRatio, 100);
  assert.ok(health.factors.some((f) => f.type === 'warning' && f.message.includes('Active loan EMIs')));
});

test('Audit 2.9 - detectSubscriptions enforces keyword word boundaries and handles empty descriptions', () => {
  const summary = detectSubscriptions([
    {
      id: 't1',
      type: 'expense',
      amount: 1200,
      category: 'Food',
      description: 'Gastronomy tasting dinner',
      date: '2026-03-01',
      paymentMethod: 'Card',
      isRecurring: false,
      createdAt: '',
      updatedAt: '',
    },
    {
      id: 't2',
      type: 'expense',
      amount: 649,
      category: 'Entertainment',
      description: 'Netflix Ultra HD',
      date: '2026-03-02',
      paymentMethod: 'Card',
      isRecurring: false,
      createdAt: '',
      updatedAt: '',
    },
    {
      id: 't3',
      type: 'expense',
      amount: 1500,
      category: 'Bills',
      description: '',
      date: '2026-03-03',
      paymentMethod: 'UPI',
      isRecurring: true,
      createdAt: '',
      updatedAt: '',
    },
    {
      id: 't4',
      type: 'expense',
      amount: 900,
      category: 'Bills',
      description: '',
      date: '2026-03-04',
      paymentMethod: 'UPI',
      isRecurring: true,
      createdAt: '',
      updatedAt: '',
    },
  ]);

  assert.equal(summary.count, 3);
  assert.equal(summary.subscriptions.some((s) => s.name.includes('Gastronomy')), false);
  assert.equal(summary.totalMonthlyBurn, 649 + 1500 + 900);
});

test('Audit 2.9 - calculateDebtFreedomForecast calculates baseline vs accelerated interest accurately', () => {
  const forecast = calculateDebtFreedomForecast(
    [
      {
        id: 'l1',
        name: 'Home Loan',
        totalAmount: 1000000,
        outstandingAmount: 500000,
        interestRate: 12,
        tenureMonths: 120,
        emisRemaining: 60,
        monthlyEmi: 11122,
        startDate: '2021-01-01',
        createdAt: '',
        updatedAt: '',
      },
    ],
    5000
  );

  assert.ok(forecast.withPrepayment);
  assert.ok(forecast.withPrepayment.acceleratedMonths < 60);
  assert.ok(forecast.withPrepayment.estimatedInterestSaved > 0);
});

test('Audit 2.9 - parseTransactionsCSV parses Rs prefix, multiline quotes, skips date column for amount, and rejects invalid dates', () => {
  const csv = [
    'When,Note,Paid',
    '2025-02-30,"Monthly ""Gym""\nRenewal","Rs. 1,250.50"',
  ].join('\n');

  const parsed = parseTransactionsCSV(csv);
  assert.equal(parsed.errors.length, 0);
  assert.equal(parsed.transactions.length, 1);
  assert.equal(parsed.transactions[0].amount, 1250.5);
  assert.match(parsed.transactions[0].description, /Monthly "Gym"/);
  assert.notEqual(parsed.transactions[0].date, '2025-02-30');

  // Verify standardizeDate keeps valid leap day and rejects non-leap Feb 29
  assert.equal(standardizeDate('2024-02-29'), '2024-02-29');
  assert.notEqual(standardizeDate('2025-02-29'), '2025-02-29');
});

test('Audit 2.9 - sanitizeCSVCell neutralizes spreadsheet formula prefixes (CWE-1236)', () => {
  assert.equal(sanitizeCSVCell('=SUM(A1:A2)'), '"\'=SUM(A1:A2)"');
  assert.equal(sanitizeCSVCell('+cmd|calc'), '"\'+cmd|calc"');
  assert.equal(sanitizeCSVCell('-100'), '"\'-100"');
  assert.equal(sanitizeCSVCell('@HYPERLINK("x")'), '"\'@HYPERLINK(""x"")"');
  assert.equal(sanitizeCSVCell('Coffee'), '"Coffee"');
  assert.equal(sanitizeCSVCell(null), '""');
});

test('Audit 2.9 - formatIndianNumber and convertCurrency handle edge inputs safely', () => {
  assert.equal(formatIndianNumber(1e21), '1e+21');
  assert.equal(formatIndianNumber(125000), '1,25,000');

  assert.equal(convertCurrency(Number.NaN, 'USD', 'INR'), 0);
  assert.equal(convertCurrency(Number.POSITIVE_INFINITY, 'USD', 'INR'), 0);
  assert.equal(convertCurrency(10, 'USD', 'jpy'), 1520);
  assert.equal(convertCurrency(1.236, 'USD', 'jpy'), 188);
});
