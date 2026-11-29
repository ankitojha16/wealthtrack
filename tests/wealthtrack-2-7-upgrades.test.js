import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { detectSubscriptions, calculateEmergencyRunway } from '../src/lib/calculations/index.ts';
import { convertCurrency, getExchangeRate, getAllCrossRates, SUPPORTED_CURRENCIES } from '../src/lib/data/currencies.ts';

test('WealthTrack 2.7 - detectSubscriptions identifies explicit and keyword-detected recurring expenses', () => {
  const transactions = [
    {
      id: 'tx_1',
      type: 'expense',
      amount: 649,
      category: 'Entertainment',
      description: 'Netflix Premium 4K Plan',
      date: '2026-11-05',
      isRecurring: true,
    },
    {
      id: 'tx_2',
      type: 'expense',
      amount: 119,
      category: 'Entertainment',
      description: 'Spotify Individual',
      date: '2026-11-10',
      isRecurring: false, // Detected via keyword
    },
    {
      id: 'tx_3',
      type: 'expense',
      amount: 999,
      category: 'Bills',
      description: 'Airtel Fiber Broadband Wifi',
      date: '2026-11-15',
    },
    {
      id: 'tx_4',
      type: 'expense',
      amount: 35000,
      category: 'Housing',
      description: 'Apartment Monthly Rent',
      date: '2026-11-01',
    },
    {
      id: 'tx_5',
      type: 'expense',
      amount: 1500,
      category: 'Food',
      description: 'Dinner at Italian Restaurant',
      date: '2026-11-12', // One-off discretionary expense (should NOT be detected)
    },
    {
      id: 'tx_6',
      type: 'income',
      amount: 150000,
      category: 'Salary',
      description: 'Tech Monthly Salary',
      date: '2026-11-01',
    },
  ];

  const summary = detectSubscriptions(transactions);

  assert.equal(summary.count, 4);
  assert.equal(summary.totalMonthlyBurn, 649 + 119 + 999 + 35000);
  assert.equal(summary.totalAnnualCost, (649 + 119 + 999 + 35000) * 12);

  // Highest amount subscription is sorted first
  assert.equal(summary.subscriptions[0].name, 'Apartment Monthly Rent');
  assert.equal(summary.subscriptions[0].amount, 35000);
});

test('WealthTrack 2.7 - detectSubscriptions handles duplicate series and empty state gracefully', () => {
  // Empty state
  const emptySummary = detectSubscriptions([]);
  assert.equal(emptySummary.count, 0);
  assert.equal(emptySummary.totalMonthlyBurn, 0);
  assert.equal(emptySummary.totalAnnualCost, 0);
  assert.deepEqual(emptySummary.subscriptions, []);

  // Duplicate series across two months (should keep latest transaction and increment count)
  const txHistory = [
    {
      id: 'tx_oct',
      type: 'expense',
      amount: 199,
      category: 'Bills',
      description: 'ChatGPT Plus Subscription',
      date: '2026-10-15',
      isRecurring: true,
    },
    {
      id: 'tx_nov',
      type: 'expense',
      amount: 199,
      category: 'Bills',
      description: 'ChatGPT Plus Subscription',
      date: '2026-11-15',
      isRecurring: true,
    },
  ];

  const seriesSummary = detectSubscriptions(txHistory);
  assert.equal(seriesSummary.count, 1);
  assert.equal(seriesSummary.subscriptions[0].id, 'tx_nov');
  assert.equal(seriesSummary.subscriptions[0].count, 2);
  assert.equal(seriesSummary.totalMonthlyBurn, 199);
});

test('WealthTrack 2.7 - calculateEmergencyRunway accurately assesses survival runway and safety tiers', () => {
  // Scenario 1: Rock Solid Buffer (Liquid Assets >= 6x Monthly Living + EMIs)
  // Living expenses: 40,000 + Loan EMI: 10,000 = True Burn: 50,000/mo. Liquid cash: 350,000 (7.0 months)
  const solid = calculateEmergencyRunway(350000, 40000, 10000);
  assert.equal(solid.trueMonthlyBurn, 50000);
  assert.equal(solid.runwayMonths, 7);
  assert.equal(solid.tier, 'rock_solid');
  assert.equal(solid.target3Months, 150000);
  assert.equal(solid.target6Months, 300000);
  assert.equal(solid.gapTo6Months, 0);

  // Scenario 2: Adequate Buffer (3 to 6 months)
  // True burn: 60,000/mo. Liquid cash: 240,000 (4.0 months)
  const adequate = calculateEmergencyRunway(240000, 50000, 10000);
  assert.equal(adequate.runwayMonths, 4);
  assert.equal(adequate.tier, 'adequate');
  assert.equal(adequate.gapTo6Months, 120000); // Needs 120,000 to reach 360,000 (6 mos)

  // Scenario 3: Tight Reserve (1 to 3 months)
  // True burn: 50,000/mo. Liquid cash: 75,000 (1.5 months)
  const tight = calculateEmergencyRunway(75000, 50000, 0);
  assert.equal(tight.runwayMonths, 1.5);
  assert.equal(tight.tier, 'tight');
  assert.equal(tight.gapTo3Months, 75000);

  // Scenario 4: Critical Risk (< 1 month)
  // True burn: 80,000/mo. Liquid cash: 30,000 (0.4 months)
  const critical = calculateEmergencyRunway(30000, 60000, 20000);
  assert.equal(critical.runwayMonths, 0.4);
  assert.equal(critical.tier, 'critical');

  // Scenario 5: Zero Burn Edge Case
  const zeroBurn = calculateEmergencyRunway(100000, 0, 0);
  assert.equal(zeroBurn.trueMonthlyBurn, 0);
  assert.equal(zeroBurn.runwayMonths, 99);
});

test('WealthTrack 2.7 - Currency Conversion Engine provides accurate cross-rates and denominations', () => {
  // Verify supported currencies count
  assert.equal(SUPPORTED_CURRENCIES.length, 9);

  // USD to INR conversion
  const inrResult = convertCurrency(100, 'USD', 'INR');
  assert.equal(inrResult, 8650); // 100 * 86.50

  // INR to USD conversion (8650 / 86.50 = 100.00)
  const usdResult = convertCurrency(8650, 'INR', 'USD');
  assert.equal(usdResult, 100);

  // USD to JPY (whole yen rounding)
  const jpyResult = convertCurrency(10, 'USD', 'JPY');
  assert.equal(jpyResult, 1520); // 10 * 152.0

  // Exchange rate reciprocals
  const rateUsdEur = getExchangeRate('USD', 'EUR');
  const rateEurUsd = getExchangeRate('EUR', 'USD');
  const product = rateUsdEur * rateEurUsd;
  assert.ok(Math.abs(product - 1) < 0.001, 'Exchange rate reciprocals must multiply to ~1');

  // All cross-rates against GBP
  const gbpCrossRates = getAllCrossRates('GBP');
  assert.equal(gbpCrossRates.length, 9);
  const selfGbp = gbpCrossRates.find((c) => c.currency.code === 'GBP');
  assert.equal(Math.round(selfGbp.rate), 1);
});

test('WealthTrack 2.7 - Verify all new components, routes, and navigation items exist', () => {
  const rootDir = process.cwd();

  // 1. RecurringBurnCard component
  const burnCardPath = path.join(rootDir, 'src/components/budget/RecurringBurnCard.tsx');
  assert.ok(fs.existsSync(burnCardPath), 'RecurringBurnCard.tsx must exist');
  const burnCardContent = fs.readFileSync(burnCardPath, 'utf8');
  assert.ok(burnCardContent.includes('detectSubscriptions'), 'RecurringBurnCard must invoke detectSubscriptions');
  assert.ok(burnCardContent.includes('onOpenSubscriptionsManager'), 'RecurringBurnCard must provide modal trigger');

  // 2. Multi-Currency Converter Tool
  const converterPagePath = path.join(rootDir, 'src/app/tools/currency-converter/page.tsx');
  assert.ok(fs.existsSync(converterPagePath), 'currency-converter/page.tsx must exist');
  const converterContent = fs.readFileSync(converterPagePath, 'utf8');
  assert.ok(converterContent.includes('SUPPORTED_CURRENCIES'), 'Converter must use SUPPORTED_CURRENCIES');
  assert.ok(converterContent.includes('handleSwap'), 'Converter must include swap feature');
  assert.ok(converterContent.includes('denominationList'), 'Converter must include denomination table');

  // 3. Currency data engine
  const currencyDataPath = path.join(rootDir, 'src/lib/data/currencies.ts');
  assert.ok(fs.existsSync(currencyDataPath), 'currencies.ts must exist');

  // 4. Tools and Calculators Catalog integrations
  const toolsPageContent = fs.readFileSync(path.join(rootDir, 'src/app/tools/page.tsx'), 'utf8');
  assert.ok(toolsPageContent.includes('/tools/currency-converter'), 'Tools catalog must link to currency converter');

  const calcPageContent = fs.readFileSync(path.join(rootDir, 'src/app/calculators/page.tsx'), 'utf8');
  assert.ok(calcPageContent.includes('/tools/currency-converter'), 'Calculators catalog must feature currency converter');

  // 5. CommandPalette and MobileNav integrations
  const cmdPaletteContent = fs.readFileSync(path.join(rootDir, 'src/components/common/CommandPalette.tsx'), 'utf8');
  assert.ok(cmdPaletteContent.includes('/tools/currency-converter'), 'CommandPalette must include currency converter');
  assert.ok(cmdPaletteContent.includes('Emergency Runway & Cash Cushion'), 'CommandPalette must include Emergency Runway');

  const mobileNavContent = fs.readFileSync(path.join(rootDir, 'src/components/common/MobileNav.tsx'), 'utf8');
  assert.ok(mobileNavContent.includes('/tools/currency-converter'), 'MobileNav must include currency converter');

  // 6. FinanceContext exports liquidAssets
  const contextContent = fs.readFileSync(path.join(rootDir, 'src/lib/context/FinanceContext.tsx'), 'utf8');
  assert.ok(contextContent.includes('liquidAssets: number;'), 'FinanceContextType must define liquidAssets');
});
