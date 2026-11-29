import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  autoCategorizeMerchant,
  parseTransactionsCSV,
} from '../src/lib/csv-parser.ts';
import {
  calculateGoalsPace,
  calculateDebtFreedomForecast,
} from '../src/lib/calculations/index.ts';

test('WealthTrack 2.8 - autoCategorizeMerchant classifies common merchants accurately', () => {
  // Food & Dining
  assert.equal(autoCategorizeMerchant('Swiggy Order #12345', 'expense'), 'Food');
  assert.equal(autoCategorizeMerchant('Zomato Limited Bangalore', 'expense'), 'Food');
  assert.equal(autoCategorizeMerchant('Starbucks Coffee Airport', 'expense'), 'Food');
  assert.equal(autoCategorizeMerchant('Blinkit instant grocery delivery', 'expense'), 'Food');

  // Transport & Fuel
  assert.equal(autoCategorizeMerchant('Uber Trip Help.uber.com', 'expense'), 'Transport');
  assert.equal(autoCategorizeMerchant('Shell Petrol Pump Fuel', 'expense'), 'Transport');
  assert.equal(autoCategorizeMerchant('IRCTC Train ticket booking', 'expense'), 'Transport');
  assert.equal(autoCategorizeMerchant('IndiGo Air Passenger ticket', 'expense'), 'Transport');

  // Housing & Rent
  assert.equal(autoCategorizeMerchant('Monthly Apartment Rent Payment', 'expense'), 'Housing');
  assert.equal(autoCategorizeMerchant('Society Maintenance Charges', 'expense'), 'Housing');

  // Entertainment
  assert.equal(autoCategorizeMerchant('Netflix Subscription Mumbai', 'expense'), 'Entertainment');
  assert.equal(autoCategorizeMerchant('Spotify Premium Family', 'expense'), 'Entertainment');
  assert.equal(autoCategorizeMerchant('BookMyShow PVR Cinema tickets', 'expense'), 'Entertainment');

  // Shopping
  assert.equal(autoCategorizeMerchant('Amazon India Marketplace', 'expense'), 'Shopping');
  assert.equal(autoCategorizeMerchant('Flipkart Internet Private Limited', 'expense'), 'Shopping');
  assert.equal(autoCategorizeMerchant('Zara Fashion Store Phoenix Mall', 'expense'), 'Shopping');

  // Bills & Utilities
  assert.equal(autoCategorizeMerchant('Airtel Broadband Wifi bill payment', 'expense'), 'Bills');
  assert.equal(autoCategorizeMerchant('BESCOM Electricity Bill', 'expense'), 'Bills');
  assert.equal(autoCategorizeMerchant('Tata Play DTH recharge', 'expense'), 'Bills');

  // Healthcare
  assert.equal(autoCategorizeMerchant('Apollo Pharmacy medicines', 'expense'), 'Healthcare');
  assert.equal(autoCategorizeMerchant('Cult.fit annual gym membership', 'expense'), 'Healthcare');

  // Income sources
  assert.equal(autoCategorizeMerchant('TCS Monthly Salary Transfer', 'income'), 'Salary');
  assert.equal(autoCategorizeMerchant('Infosys Dividend Payment', 'income'), 'Investments');
  assert.equal(autoCategorizeMerchant('Upwork Client Freelance Payout', 'income'), 'Freelance');
});

test('WealthTrack 2.8 - parseTransactionsCSV auto-categorizes uncategorized merchant rows', () => {
  const csv = `Date,Type,Amount,Description
2026-11-01,expense,450.00,Swiggy food order
2026-11-02,expense,890.00,Uber cab ride
2026-11-03,expense,649.00,Netflix subscription
2026-11-04,expense,12000.00,Unknown miscellaneous store
2026-11-05,income,95000.00,Company Tech Salary`;

  const result = parseTransactionsCSV(csv);
  assert.equal(result.transactions.length, 5);
  assert.equal(result.autoCategorizedCount, 4); // Swiggy, Uber, Netflix, Salary

  assert.equal(result.transactions[0].category, 'Food');
  assert.equal(result.transactions[1].category, 'Transport');
  assert.equal(result.transactions[2].category, 'Entertainment');
  assert.equal(result.transactions[3].category, 'Other'); // Unrecognized goes to Other
  assert.equal(result.transactions[4].category, 'Salary');
});

test('WealthTrack 2.8 - calculateGoalsPace computes milestone feasibility and savings surplus/deficit', () => {
  const goals = [
    {
      id: 'g_1',
      name: 'Emergency Fund',
      category: 'Emergency Fund',
      targetAmount: 300000,
      currentAmount: 180000, // 120,000 remaining
      targetDate: '2027-11-30', // ~12 months left -> 10,000/mo
      monthlyContribution: 10000,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    },
    {
      id: 'g_2',
      name: 'New Laptop',
      category: 'Personal',
      targetAmount: 120000,
      currentAmount: 60000, // 60,000 remaining
      targetDate: '2027-05-31', // ~6 months left -> 10,000/mo
      monthlyContribution: 10000,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    },
  ];

  // Scenario 1: Ahead of Pace (Savings of 30,000/mo vs ~20,000/mo required)
  const ahead = calculateGoalsPace(goals, 30000);
  assert.equal(ahead.activeGoalsCount, 2);
  assert.equal(ahead.completedGoalsCount, 0);
  assert.equal(ahead.totalRemainingAmount, 180000);
  assert.ok(ahead.totalRequiredMonthly > 0);
  assert.equal(ahead.status, 'ahead');
  assert.ok(ahead.netSurplusOrDeficit > 0);

  // Scenario 2: Deficit (Savings of 5,000/mo vs ~20,000/mo required)
  const deficit = calculateGoalsPace(goals, 5000);
  assert.equal(deficit.status, 'deficit');
  assert.ok(deficit.netSurplusOrDeficit < 0);

  // Scenario 3: All Goals Achieved
  const completedGoals = [
    {
      id: 'g_comp',
      name: 'Achieved Goal',
      category: 'Personal',
      targetAmount: 50000,
      currentAmount: 50000,
      targetDate: '2026-11-30',
      monthlyContribution: 0,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    },
  ];
  const allAchieved = calculateGoalsPace(completedGoals, 10000);
  assert.equal(allAchieved.status, 'all_achieved');
  assert.equal(allAchieved.completedGoalsCount, 1);
  assert.equal(allAchieved.activeGoalsCount, 0);
});

test('WealthTrack 2.8 - calculateDebtFreedomForecast computes weighted interest, debt-free date, and prepayment savings', () => {
  const loans = [
    {
      id: 'loan_1',
      name: 'Home Loan',
      type: 'Home Loan',
      outstandingAmount: 2500000,
      monthlyEmi: 25000,
      emisRemaining: 120, // 10 years
      interestRate: 8.5,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    },
    {
      id: 'loan_2',
      name: 'Car Loan',
      type: 'Car Loan',
      outstandingAmount: 500000,
      monthlyEmi: 15000,
      emisRemaining: 36, // 3 years
      interestRate: 9.5,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    },
  ];

  // Baseline forecast
  const baseline = calculateDebtFreedomForecast(loans);
  assert.equal(baseline.activeLoansCount, 2);
  assert.equal(baseline.totalOutstanding, 3000000);
  assert.equal(baseline.totalMonthlyEmi, 40000);
  assert.equal(baseline.maxEmisRemaining, 120);
  // Weighted interest rate: ((2,500,000 * 8.5) + (500,000 * 9.5)) / 3,000,000 = (21,250,000 + 4,750,000) / 3M = 8.67% -> 8.7%
  assert.equal(baseline.weightedInterestRate, 8.7);
  assert.ok(baseline.projectedDebtFreeDate.length > 0);

  // Accelerated prepayment forecast (+5,000/mo extra)
  const accelerated = calculateDebtFreedomForecast(loans, 5000);
  assert.ok(accelerated.withPrepayment);
  assert.equal(accelerated.withPrepayment.extraMonthly, 5000);
  assert.ok(accelerated.withPrepayment.monthsSaved > 0);
  assert.ok(accelerated.withPrepayment.acceleratedMonths < baseline.maxEmisRemaining);
  assert.ok(accelerated.withPrepayment.estimatedInterestSaved > 0);

  // Zero-loan edge case
  const emptyLoans = calculateDebtFreedomForecast([]);
  assert.equal(emptyLoans.activeLoansCount, 0);
  assert.equal(emptyLoans.monthsToFreedom, 0);
  assert.equal(emptyLoans.projectedDebtFreeDate, 'Debt Free Today');
});

test('WealthTrack 2.8 - Verify updated UI components and functionality exist', () => {
  const rootDir = process.cwd();

  // CSVImportModal must render interactive category select and smart auto-categorization badge
  const csvModalContent = fs.readFileSync(path.join(rootDir, 'src/components/budget/CSVImportModal.tsx'), 'utf8');
  assert.ok(csvModalContent.includes('handleUpdateRowCategory'), 'CSV modal must contain handleUpdateRowCategory');
  assert.ok(csvModalContent.includes('Smart Auto-categorized'), 'CSV modal must display auto-categorized alert');
  assert.ok(csvModalContent.includes('parsedTransactions'), 'CSV modal must manage parsedTransactions state');

  // GoalsPage must contain Goal Pace & Feasibility Banner
  const goalsContent = fs.readFileSync(path.join(rootDir, 'src/app/goals/page.tsx'), 'utf8');
  assert.ok(goalsContent.includes('calculateGoalsPace'), 'Goals page must invoke calculateGoalsPace');
  assert.ok(goalsContent.includes('Goal Milestone Feasibility & Savings Pace'), 'Goals page must render feasibility banner');

  // LoansPage must contain Debt Freedom & Prepayment Acceleration Forecaster Card
  const loansContent = fs.readFileSync(path.join(rootDir, 'src/app/loans/page.tsx'), 'utf8');
  assert.ok(loansContent.includes('calculateDebtFreedomForecast'), 'Loans page must invoke calculateDebtFreedomForecast');
  assert.ok(loansContent.includes('Debt Freedom Milestone & Prepayment Forecaster'), 'Loans page must render debt freedom card');
  assert.ok(loansContent.includes('extraMonthlyPrepayment'), 'Loans page must support extra prepayment simulations');
});
