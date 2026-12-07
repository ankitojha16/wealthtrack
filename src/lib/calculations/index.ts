import type { FinancialHealthBreakdown, Transaction, Goal, Loan } from '../../types/index.ts';
import { parseDateSafe } from '../formatters/index.ts';

function isFinitePositive(...values: number[]): boolean {
  return values.every((v) => Number.isFinite(v) && v > 0);
}

/**
 * 1. EMI Calculator
 * E = P * r * (1 + r)^n / ((1 + r)^n - 1)
 */
export function calculateEMI(principal: number, annualRate: number, tenureMonths: number): {
  monthlyEmi: number;
  totalInterest: number;
  totalPayment: number;
  breakdown: { month: number; principal: number; interest: number; balance: number }[];
} {
  if (!isFinitePositive(principal, tenureMonths) || !Number.isFinite(annualRate)) {
    return { monthlyEmi: 0, totalInterest: 0, totalPayment: 0, breakdown: [] };
  }

  const maxMonths = Math.min(Math.round(tenureMonths), 600);

  if (annualRate <= 0) {
    const rawMonthlyEmi = principal / tenureMonths;
    const breakdown: { month: number; principal: number; interest: number; balance: number }[] = [];
    let balance = principal;
    for (let m = 1; m <= maxMonths; m++) {
      const paid = Math.min(balance, rawMonthlyEmi);
      balance = Math.max(0, balance - paid);
      if (balance < 0.01) balance = 0;
      breakdown.push({
        month: m,
        principal: Math.round(paid * 100) / 100,
        interest: 0,
        balance: Math.round(balance * 100) / 100,
      });
    }
    return {
      monthlyEmi: Math.round(rawMonthlyEmi),
      totalInterest: 0,
      totalPayment: Math.round(principal),
      breakdown,
    };
  }

  const monthlyRate = annualRate / (12 * 100);
  const factor = Math.pow(1 + monthlyRate, tenureMonths);
  const monthlyEmi = Number.isFinite(factor)
    ? (principal * monthlyRate * factor) / (factor - 1)
    : principal * monthlyRate;
  const totalPayment = monthlyEmi * tenureMonths;
  const totalInterest = Math.max(0, totalPayment - principal);

  // Generate complete amortization schedule breakdown (capped at 600 months / 50 years)
  const breakdown: { month: number; principal: number; interest: number; balance: number }[] = [];
  let balance = principal;
  for (let m = 1; m <= maxMonths; m++) {
    const interestForMonth = balance * monthlyRate;
    const principalForMonth = Math.min(balance, Math.max(0, monthlyEmi - interestForMonth));
    balance = Math.max(0, balance - principalForMonth);
    if (balance < 0.01) balance = 0;
    breakdown.push({
      month: m,
      principal: Math.round(principalForMonth * 100) / 100,
      interest: Math.round(interestForMonth * 100) / 100,
      balance: Math.round(balance * 100) / 100,
    });
  }

  return {
    monthlyEmi: Math.round(monthlyEmi),
    totalInterest: Math.round(totalInterest),
    totalPayment: Math.round(totalPayment),
    breakdown,
  };
}

/**
 * 2. SIP Calculator
 * M = P * ((1 + i)^n - 1) * (1 + i) / i
 */
export function calculateSIP(monthlyInvestment: number, expectedReturnRate: number, tenureYears: number): {
  totalInvested: number;
  estimatedReturns: number;
  totalValue: number;
  yearlyData: { year: number; invested: number; totalValue: number }[];
} {
  if (!isFinitePositive(monthlyInvestment, tenureYears) || !Number.isFinite(expectedReturnRate)) {
    return { totalInvested: 0, estimatedReturns: 0, totalValue: 0, yearlyData: [] };
  }

  const months = Math.round(tenureYears * 12);
  const i = Math.max(0, expectedReturnRate) / (12 * 100);
  const totalInvested = monthlyInvestment * months;

  let totalValue = 0;
  if (i === 0) {
    totalValue = totalInvested;
  } else {
    totalValue = monthlyInvestment * ((Math.pow(1 + i, months) - 1) / i) * (1 + i);
  }

  const estimatedReturns = Math.max(0, totalValue - totalInvested);

  // Yearly projection
  const yearlyData: { year: number; invested: number; totalValue: number }[] = [];
  const fullYears = Math.ceil(tenureYears);
  for (let y = 1; y <= fullYears; y++) {
    const yMonths = Math.min(months, y * 12);
    const yInvested = monthlyInvestment * yMonths;
    const yVal = i === 0 ? yInvested : monthlyInvestment * ((Math.pow(1 + i, yMonths) - 1) / i) * (1 + i);
    yearlyData.push({
      year: y,
      invested: Math.round(yInvested),
      totalValue: Math.round(yVal),
    });
  }

  return {
    totalInvested: Math.round(totalInvested),
    estimatedReturns: Math.round(estimatedReturns),
    totalValue: Math.round(totalValue),
    yearlyData,
  };
}

/**
 * 3. Lumpsum Calculator
 * A = P * (1 + r)^n
 */
export function calculateLumpsum(investmentAmount: number, expectedReturnRate: number, tenureYears: number): {
  totalInvested: number;
  estimatedReturns: number;
  totalValue: number;
  yearlyData: { year: number; invested: number; totalValue: number }[];
} {
  if (!isFinitePositive(investmentAmount, tenureYears) || !Number.isFinite(expectedReturnRate)) {
    return { totalInvested: 0, estimatedReturns: 0, totalValue: 0, yearlyData: [] };
  }

  const r = Math.max(-0.99, expectedReturnRate / 100);
  const totalValue = investmentAmount * Math.pow(1 + r, tenureYears);
  const estimatedReturns = Math.max(0, totalValue - investmentAmount);

  const yearlyData: { year: number; invested: number; totalValue: number }[] = [];
  const fullYears = Math.ceil(tenureYears);
  for (let y = 1; y <= fullYears; y++) {
    const t = Math.min(tenureYears, y);
    yearlyData.push({
      year: y,
      invested: Math.round(investmentAmount),
      totalValue: Math.round(investmentAmount * Math.pow(1 + r, t)),
    });
  }

  return {
    totalInvested: Math.round(investmentAmount),
    estimatedReturns: Math.round(estimatedReturns),
    totalValue: Math.round(totalValue),
    yearlyData,
  };
}

/**
 * 4. Compound Interest Calculator
 * A = P * (1 + r/n)^(n*t)
 */
export function calculateCompoundInterest(
  principal: number,
  annualRate: number,
  years: number,
  compoundingFrequency: 1 | 2 | 4 | 12 = 1
): {
  totalInvested: number;
  totalInterest: number;
  futureValue: number;
} {
  if (!isFinitePositive(principal, years) || !Number.isFinite(annualRate)) {
    return { totalInvested: 0, totalInterest: 0, futureValue: 0 };
  }

  const r = Math.max(0, annualRate) / 100;
  const n = compoundingFrequency;
  const futureValue = principal * Math.pow(1 + r / n, n * years);
  const totalInterest = futureValue - principal;

  return {
    totalInvested: Math.round(principal),
    totalInterest: Math.round(totalInterest),
    futureValue: Math.round(futureValue),
  };
}

/**
 * 5. Simple Interest Calculator
 * SI = (P * R * T) / 100
 */
export function calculateSimpleInterest(principal: number, annualRate: number, years: number): {
  totalInvested: number;
  simpleInterest: number;
  totalAmount: number;
} {
  if (!isFinitePositive(principal, years) || !Number.isFinite(annualRate)) {
    return { totalInvested: 0, simpleInterest: 0, totalAmount: 0 };
  }

  const simpleInterest = (principal * Math.max(0, annualRate) * years) / 100;
  const totalAmount = principal + simpleInterest;

  return {
    totalInvested: Math.round(principal),
    simpleInterest: Math.round(simpleInterest),
    totalAmount: Math.round(totalAmount),
  };
}

/**
 * 6. FD Calculator (Quarterly Compounding standard in Indian Banks)
 */
export function calculateFD(principal: number, annualRate: number, years: number): {
  investedAmount: number;
  maturityValue: number;
  totalInterest: number;
} {
  const res = calculateCompoundInterest(principal, annualRate, years, 4);
  return {
    investedAmount: res.totalInvested,
    maturityValue: res.futureValue,
    totalInterest: res.totalInterest,
  };
}

/**
 * 7. SWP Calculator (Systematic Withdrawal Plan)
 */
export function calculateSWP({
  initialCorpus,
  monthlyWithdrawal,
  annualRate,
  years,
}: {
  initialCorpus: number;
  monthlyWithdrawal: number;
  annualRate: number;
  years: number;
}): {
  initialCorpus: number;
  totalWithdrawn: number;
  totalInterest: number;
  remainingValue: number;
} {
  if (!isFinitePositive(initialCorpus, monthlyWithdrawal, years) || !Number.isFinite(annualRate)) {
    return { initialCorpus: 0, totalWithdrawn: 0, totalInterest: 0, remainingValue: 0 };
  }

  const months = Math.round(years * 12);
  const monthlyRate = Math.max(0, annualRate) / (12 * 100);
  let balance = initialCorpus;
  let totalWithdrawn = 0;
  let totalInterest = 0;

  for (let i = 0; i < months; i++) {
    if (balance <= 0) break;
    const interest = balance * monthlyRate;
    balance += interest;
    totalInterest += interest;
    const actualWithdrawal = Math.min(balance, monthlyWithdrawal);
    balance -= actualWithdrawal;
    totalWithdrawn += actualWithdrawal;
    if (balance < 0.01) balance = 0;
  }

  return {
    initialCorpus: Math.round(initialCorpus),
    totalWithdrawn: Math.round(totalWithdrawn),
    totalInterest: Math.round(totalInterest),
    remainingValue: Math.round(balance),
  };
}

/**
 * 8. RD Calculator (Recurring Deposit with quarterly compounding)
 */
export function calculateRD(monthlyDeposit: number, annualRate: number, months: number): {
  totalInvested: number;
  maturityValue: number;
  totalInterest: number;
} {
  if (!isFinitePositive(monthlyDeposit, months) || !Number.isFinite(annualRate)) {
    return { totalInvested: 0, maturityValue: 0, totalInterest: 0 };
  }

  const safeMonths = Math.round(months);
  const totalInvested = monthlyDeposit * safeMonths;
  const r = Math.max(0, annualRate) / (4 * 100); // quarterly rate
  let maturityValue = 0;

  for (let m = 0; m < safeMonths; m++) {
    const quartersRemaining = (safeMonths - m) / 3;
    maturityValue += monthlyDeposit * Math.pow(1 + r, quartersRemaining);
  }

  return {
    totalInvested: Math.round(totalInvested),
    maturityValue: Math.round(maturityValue),
    totalInterest: Math.round(maturityValue - totalInvested),
  };
}

/**
 * 8. PPF Calculator (15-year tenure default, annual compounding, max 1.5L/yr)
 */
export function calculatePPF(annualDeposit: number, years: number = 15, annualRate: number = 7.1): {
  totalInvested: number;
  maturityValue: number;
  totalInterest: number;
  yearlyBreakdown: { year: number; opening: number; deposited: number; interest: number; closing: number }[];
} {
  if (!isFinitePositive(annualDeposit, years) || !Number.isFinite(annualRate)) {
    return { totalInvested: 0, maturityValue: 0, totalInterest: 0, yearlyBreakdown: [] };
  }

  const deposit = Math.min(Math.max(500, annualDeposit), 150000);
  const safeYears = Math.min(Math.round(years), 50);
  let balance = 0;
  const yearlyBreakdown: { year: number; opening: number; deposited: number; interest: number; closing: number }[] = [];

  for (let y = 1; y <= safeYears; y++) {
    const opening = balance;
    balance += deposit;
    const interest = balance * (Math.max(0, annualRate) / 100);
    balance += interest;
    yearlyBreakdown.push({
      year: y,
      opening: Math.round(opening),
      deposited: Math.round(deposit),
      interest: Math.round(interest),
      closing: Math.round(balance),
    });
  }

  const totalInvested = deposit * safeYears;
  const maturityValue = balance;

  return {
    totalInvested: Math.round(totalInvested),
    maturityValue: Math.round(maturityValue),
    totalInterest: Math.round(maturityValue - totalInvested),
    yearlyBreakdown,
  };
}

/**
 * 9. CAGR Calculator
 * CAGR = ((EV / BV)^(1/n) - 1) * 100
 */
export function calculateCAGR(beginningValue: number, endingValue: number, tenureYears: number): {
  cagr: number;
  absoluteGain: number;
  absoluteReturnPercent: number;
} {
  if (!isFinitePositive(beginningValue, endingValue, tenureYears)) {
    return { cagr: 0, absoluteGain: 0, absoluteReturnPercent: 0 };
  }

  const cagr = (Math.pow(endingValue / beginningValue, 1 / tenureYears) - 1) * 100;
  const absoluteGain = endingValue - beginningValue;
  const absoluteReturnPercent = (absoluteGain / beginningValue) * 100;

  return {
    cagr: Math.round(cagr * 100) / 100,
    absoluteGain: Math.round(absoluteGain),
    absoluteReturnPercent: Math.round(absoluteReturnPercent * 100) / 100,
  };
}

/**
 * 10. XIRR Calculator
 * Exact root finding using Newton-Raphson with dynamic bisection fallback.
 */
export function calculateXIRR(
  cashFlows: { amount: number; date: string }[]
): {
  xirr: number;
  status: 'converged' | 'failed';
} {
  if (!Array.isArray(cashFlows) || cashFlows.length < 2) {
    return { xirr: 0, status: 'failed' };
  }

  const validFlows = cashFlows.filter(
    (cf) => Number.isFinite(cf.amount) && cf.amount !== 0 && !isNaN(parseDateSafe(cf.date).getTime())
  );
  if (validFlows.length < 2) {
    return { xirr: 0, status: 'failed' };
  }

  const hasNegative = validFlows.some((c) => c.amount < 0);
  const hasPositive = validFlows.some((c) => c.amount > 0);
  if (!hasNegative || !hasPositive) {
    return { xirr: 0, status: 'failed' };
  }

  const d0 = parseDateSafe(validFlows[0].date).getTime();
  const flows = validFlows.map((cf) => ({
    amount: cf.amount,
    dt: (parseDateSafe(cf.date).getTime() - d0) / (1000 * 60 * 60 * 24 * 365),
  }));

  const f = (rate: number) => {
    let sum = 0;
    for (const cf of flows) {
      sum += cf.amount / Math.pow(1 + rate, cf.dt);
    }
    return sum;
  };

  const df = (rate: number) => {
    let sum = 0;
    for (const cf of flows) {
      sum += (-cf.dt * cf.amount) / Math.pow(1 + rate, cf.dt + 1);
    }
    return sum;
  };

  // Newton-Raphson iteration
  let rate = 0.1; // 10% initial guess
  let converged = false;
  for (let i = 0; i < 100; i++) {
    const val = f(rate);
    const deriv = df(rate);
    if (!Number.isFinite(val) || !Number.isFinite(deriv) || Math.abs(deriv) < 1e-12) break;
    const nextRate = rate - val / deriv;
    if (!Number.isFinite(nextRate)) break;
    if (Math.abs(nextRate - rate) < 1e-6 && nextRate > -0.999) {
      rate = nextRate;
      converged = true;
      break;
    }
    rate = nextRate <= -0.999 ? -0.99 : nextRate;
  }

  // Dynamic bisection fallback if not converged
  if (!converged) {
    let low = -0.99;
    let high = 10.0;
    let fLow = f(low);
    let fHigh = f(high);

    while (Number.isFinite(fLow) && Number.isFinite(fHigh) && fLow * fHigh > 0 && high < 1e6) {
      high *= 2;
      fHigh = f(high);
    }

    if (Number.isFinite(fLow) && Number.isFinite(fHigh) && fLow * fHigh <= 0) {
      for (let i = 0; i < 120; i++) {
        const mid = (low + high) / 2;
        const fMid = f(mid);
        if (!Number.isFinite(fMid)) break;
        if (Math.abs(fMid) < 1e-6 || Math.abs(high - low) < 1e-6) {
          rate = mid;
          converged = true;
          break;
        }
        if (fLow * fMid < 0) {
          high = mid;
          fHigh = fMid;
        } else {
          low = mid;
          fLow = fMid;
        }
      }
    }
  }

  if (converged && Number.isFinite(rate)) {
    return { xirr: Math.round(rate * 10000) / 100, status: 'converged' };
  }

  return { xirr: 0, status: 'failed' };
}

/**
 * 11. Inflation Calculator
 */
export function calculateInflation(
  currentAmount: number,
  inflationRate: number,
  tenureYears: number
): {
  futureCost: number;
  purchasingPower: number;
  increaseAmount: number;
} {
  if (!isFinitePositive(currentAmount, tenureYears) || !Number.isFinite(inflationRate)) {
    return { futureCost: 0, purchasingPower: 0, increaseAmount: 0 };
  }

  const r = Math.max(-0.99, inflationRate / 100);
  const futureCost = currentAmount * Math.pow(1 + r, tenureYears);
  const purchasingPower = currentAmount / Math.pow(1 + r, tenureYears);

  return {
    futureCost: Math.round(futureCost),
    purchasingPower: Math.round(purchasingPower),
    increaseAmount: Math.round(futureCost - currentAmount),
  };
}

/**
 * 12. Loan Prepayment Calculator
 */
export function calculateLoanPrepayment(
  principal: number,
  annualRate: number,
  tenureMonths: number,
  prepaymentAmount: number,
  prepaymentMonth: number = 12
): {
  originalTotalInterest: number;
  newTotalInterest: number;
  interestSaved: number;
  monthsReduced: number;
  originalEmi: number;
} {
  const safeRate = Number.isFinite(annualRate) ? Math.max(0, annualRate) : 0;
  const orig = calculateEMI(principal, safeRate, tenureMonths);
  if (orig.monthlyEmi === 0 || !Number.isFinite(prepaymentAmount) || prepaymentAmount <= 0) {
    return {
      originalTotalInterest: orig.totalInterest,
      newTotalInterest: orig.totalInterest,
      interestSaved: 0,
      monthsReduced: 0,
      originalEmi: orig.monthlyEmi,
    };
  }

  const monthlyRate = safeRate / (12 * 100);
  const factor = monthlyRate > 0 ? Math.pow(1 + monthlyRate, tenureMonths) : 1;
  const exactEmi = monthlyRate > 0 && Number.isFinite(factor)
    ? (principal * monthlyRate * factor) / (factor - 1)
    : principal / tenureMonths;
  const targetMonth = Math.max(1, Math.round(Number.isFinite(prepaymentMonth) ? prepaymentMonth : 1));

  let balance = principal;
  let totalInterestNew = 0;
  let monthsCount = 0;

  while (balance > 0 && monthsCount < 600) {
    monthsCount++;
    if (monthsCount === targetMonth) {
      balance = Math.max(0, balance - prepaymentAmount);
      if (balance <= 0) {
        monthsCount--;
        break;
      }
    }

    const interest = balance * monthlyRate;
    totalInterestNew += interest;
    const principalPaid = Math.max(0, exactEmi - interest);
    balance = Math.max(0, balance - principalPaid);
    if (balance < 0.01) break;
  }

  const interestSaved = Math.max(0, orig.totalInterest - totalInterestNew);
  const monthsReduced = Math.max(0, Math.round(tenureMonths) - monthsCount);

  return {
    originalTotalInterest: orig.totalInterest,
    newTotalInterest: Math.round(totalInterestNew),
    interestSaved: Math.round(interestSaved),
    monthsReduced,
    originalEmi: orig.monthlyEmi,
  };
}

/**
 * 13. Savings Calculator
 */
export function calculateSavings(
  targetAmount: number,
  currentSavings: number,
  expectedReturnRate: number,
  targetYears: number
): {
  requiredMonthlySavings: number;
  totalInvested: number;
  futureCurrentSavingsValue: number;
} {
  if (!Number.isFinite(targetAmount) || !Number.isFinite(currentSavings) || !Number.isFinite(expectedReturnRate) || !isFinitePositive(targetYears)) {
    return { requiredMonthlySavings: 0, totalInvested: 0, futureCurrentSavingsValue: 0 };
  }

  const safeTarget = Math.max(0, targetAmount);
  const safeCurrent = Math.max(0, currentSavings);
  const safeRate = Math.max(0, expectedReturnRate);
  const months = Math.round(targetYears * 12);
  const i = safeRate / (12 * 100);
  const futureCurrentSavingsValue = safeCurrent * Math.pow(1 + safeRate / 100, targetYears);
  const remainingTarget = Math.max(0, safeTarget - futureCurrentSavingsValue);

  let requiredMonthlySavings = 0;
  if (remainingTarget > 0 && months > 0) {
    if (i === 0) {
      requiredMonthlySavings = remainingTarget / months;
    } else {
      requiredMonthlySavings = (remainingTarget * i) / ((Math.pow(1 + i, months) - 1) * (1 + i));
    }
  }

  return {
    requiredMonthlySavings: Math.round(requiredMonthlySavings),
    totalInvested: Math.round(safeCurrent + requiredMonthlySavings * months),
    futureCurrentSavingsValue: Math.round(futureCurrentSavingsValue),
  };
}

/**
 * 14. Emergency Fund Calculator
 */
export function calculateEmergencyFund(
  monthlyExpenses: number,
  targetMonths: number = 6
): {
  recommendedEmergencyFund: number;
  minimumFund: number;
  robustFund: number;
} {
  const safeExp = Number.isFinite(monthlyExpenses) ? Math.max(0, monthlyExpenses) : 0;
  const safeMonths = Number.isFinite(targetMonths) ? Math.max(1, targetMonths) : 6;
  return {
    recommendedEmergencyFund: Math.round(safeExp * safeMonths),
    minimumFund: Math.round(safeExp * 3),
    robustFund: Math.round(safeExp * 12),
  };
}

/**
 * 15. Net Worth Calculator
 */
export function calculateNetWorth(
  assets: { value: number }[],
  liabilities: { value: number }[]
): {
  totalAssets: number;
  totalLiabilities: number;
  netWorth: number;
  debtToAssetRatio: number;
} {
  const totalAssets = assets.reduce((sum, a) => sum + (Number.isFinite(a.value) ? Math.max(0, a.value) : 0), 0);
  const totalLiabilities = liabilities.reduce((sum, l) => sum + (Number.isFinite(l.value) ? Math.max(0, l.value) : 0), 0);
  const netWorth = totalAssets - totalLiabilities;
  const debtToAssetRatio = totalAssets > 0 ? (totalLiabilities / totalAssets) * 100 : 0;

  return {
    totalAssets: Math.round(totalAssets),
    totalLiabilities: Math.round(totalLiabilities),
    netWorth: Math.round(netWorth),
    debtToAssetRatio: Math.round(debtToAssetRatio * 10) / 10,
  };
}

/**
 * 16. 50/30/20 Budget Rule Calculator
 */
export function calculate503020(monthlyNetIncome: number): {
  needs: number;
  wants: number;
  savingsAndDebt: number;
} {
  const safeIncome = Number.isFinite(monthlyNetIncome) ? Math.max(0, monthlyNetIncome) : 0;
  return {
    needs: Math.round(safeIncome * 0.5),
    wants: Math.round(safeIncome * 0.3),
    savingsAndDebt: Math.round(safeIncome * 0.2),
  };
}

/**
 * 17. Percentage Calculator
 */
export function calculatePercentage(valA: number, valB: number, type: 'percent_of' | 'is_what_percent' | 'percent_change'): number {
  if (!Number.isFinite(valA) || !Number.isFinite(valB)) return 0;
  if (type === 'percent_of') {
    return Math.round((valA / 100) * valB * 100) / 100;
  } else if (type === 'is_what_percent') {
    if (valB === 0) return 0;
    return Math.round((valA / valB) * 10000) / 100;
  } else {
    // percent_change from valA to valB
    if (valA === 0) return 0;
    return Math.round(((valB - valA) / valA) * 10000) / 100;
  }
}

/**
 * 18. Discount Calculator
 */
export function calculateDiscount(originalPrice: number, discountPercent: number, taxPercent: number = 0): {
  savedAmount: number;
  priceAfterDiscount: number;
  taxAmount: number;
  finalPrice: number;
} {
  if (!Number.isFinite(originalPrice) || !Number.isFinite(discountPercent) || !Number.isFinite(taxPercent) || originalPrice < 0) {
    return { savedAmount: 0, priceAfterDiscount: 0, taxAmount: 0, finalPrice: 0 };
  }
  const safeDiscount = Math.min(100, Math.max(0, discountPercent));
  const safeTax = Math.max(0, taxPercent);
  const savedAmount = (originalPrice * safeDiscount) / 100;
  const priceAfterDiscount = originalPrice - savedAmount;
  const taxAmount = (priceAfterDiscount * safeTax) / 100;
  const finalPrice = priceAfterDiscount + taxAmount;

  return {
    savedAmount: Math.round(savedAmount * 100) / 100,
    priceAfterDiscount: Math.round(priceAfterDiscount * 100) / 100,
    taxAmount: Math.round(taxAmount * 100) / 100,
    finalPrice: Math.round(finalPrice * 100) / 100,
  };
}

/**
 * 19. GST Calculator
 */
export function calculateGST(amount: number, gstRate: number, isInclusive: boolean = false): {
  originalAmount: number;
  gstAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  totalAmount: number;
} {
  if (!Number.isFinite(amount) || !Number.isFinite(gstRate) || amount < 0 || gstRate < 0) {
    return { originalAmount: 0, gstAmount: 0, cgstAmount: 0, sgstAmount: 0, totalAmount: 0 };
  }
  if (isInclusive) {
    const originalAmount = (amount * 100) / (100 + gstRate);
    const gstAmount = amount - originalAmount;
    return {
      originalAmount: Math.round(originalAmount * 100) / 100,
      gstAmount: Math.round(gstAmount * 100) / 100,
      cgstAmount: Math.round((gstAmount / 2) * 100) / 100,
      sgstAmount: Math.round((gstAmount / 2) * 100) / 100,
      totalAmount: Math.round(amount * 100) / 100,
    };
  } else {
    const gstAmount = (amount * gstRate) / 100;
    const totalAmount = amount + gstAmount;
    return {
      originalAmount: Math.round(amount * 100) / 100,
      gstAmount: Math.round(gstAmount * 100) / 100,
      cgstAmount: Math.round((gstAmount / 2) * 100) / 100,
      sgstAmount: Math.round((gstAmount / 2) * 100) / 100,
      totalAmount: Math.round(totalAmount * 100) / 100,
    };
  }
}

/**
 * TRANSPARENT FINANCIAL HEALTH SCORING ENGINE (0 - 100)
 * Evaluates 6 pillars strictly using user-entered data.
 * Does not synthesize or guess missing data.
 */
export function calculateFinancialHealthScore(params: {
  monthlyIncome: number;
  monthlyExpenses: number;
  totalMonthlyEmi: number;
  liquidAssets: number;
  totalAssets: number;
  totalLiabilities: number;
  totalInvestments: number;
  activeGoals: { currentAmount: number; targetAmount: number }[];
}): FinancialHealthBreakdown {
  const {
    monthlyIncome,
    monthlyExpenses,
    totalMonthlyEmi,
    liquidAssets,
    totalAssets,
    totalLiabilities,
    totalInvestments,
    activeGoals,
  } = params;

  const factors: { type: 'positive' | 'warning' | 'neutral'; message: string }[] = [];

  // 1. Savings Rate Score (Max 20 points, scaled to 0-100)
  const monthlySavings = Math.max(0, monthlyIncome - monthlyExpenses - totalMonthlyEmi);
  const savingsRate = monthlyIncome > 0 ? (monthlySavings / monthlyIncome) * 100 : 0;
  let savingsScore = 50;
  if (monthlyIncome > 0) {
    if (savingsRate >= 30) {
      savingsScore = 95;
      factors.push({ type: 'positive', message: `Savings rate is healthy at ${savingsRate.toFixed(0)}% of monthly income` });
    } else if (savingsRate >= 20) {
      savingsScore = 80;
      factors.push({ type: 'positive', message: `Good savings rate of ${savingsRate.toFixed(0)}% (recommended >= 20%)` });
    } else if (savingsRate >= 10) {
      savingsScore = 60;
      factors.push({ type: 'neutral', message: `Moderate savings rate of ${savingsRate.toFixed(0)}%` });
    } else {
      savingsScore = 30;
      factors.push({ type: 'warning', message: `Savings rate is low (${savingsRate.toFixed(0)}%), aim for at least 20%` });
    }
  } else {
    factors.push({ type: 'neutral', message: 'Add monthly income to evaluate savings health' });
  }

  // 2. Debt & Liability Score (Max 20 points, scaled to 0-100)
  const debtToAssetRatio = totalAssets > 0 ? (totalLiabilities / totalAssets) * 100 : totalLiabilities > 0 ? 100 : 0;
  let debtScore = 70;
  if (totalLiabilities === 0) {
    debtScore = 98;
    factors.push({ type: 'positive', message: 'Debt-free profile: No outstanding liabilities reported' });
  } else if (debtToAssetRatio <= 25) {
    debtScore = 88;
    factors.push({ type: 'positive', message: `Low debt-to-asset ratio (${debtToAssetRatio.toFixed(0)}%)` });
  } else if (debtToAssetRatio <= 50) {
    debtScore = 70;
    factors.push({ type: 'neutral', message: `Moderate debt obligations (${debtToAssetRatio.toFixed(0)}% of assets)` });
  } else {
    debtScore = 40;
    factors.push({ type: 'warning', message: `High debt burden (${debtToAssetRatio.toFixed(0)}% of total assets)` });
  }

  // 3. Emergency Fund Score (Max 20 points, scaled to 0-100)
  const emergencyFundMonths = monthlyExpenses > 0 ? liquidAssets / monthlyExpenses : 0;
  let emergencyFundScore = 40;
  if (monthlyExpenses > 0) {
    if (emergencyFundMonths >= 6) {
      emergencyFundScore = 95;
      factors.push({ type: 'positive', message: `Emergency fund covers ${emergencyFundMonths.toFixed(1)} months of expenses` });
    } else if (emergencyFundMonths >= 3) {
      emergencyFundScore = 75;
      factors.push({ type: 'positive', message: `Adequate emergency fund (${emergencyFundMonths.toFixed(1)} months coverage)` });
    } else if (emergencyFundMonths >= 1) {
      emergencyFundScore = 55;
      factors.push({ type: 'neutral', message: `Emergency fund covers ${emergencyFundMonths.toFixed(1)} months (target: 3-6 months)` });
    } else {
      emergencyFundScore = 30;
      factors.push({ type: 'warning', message: 'Emergency reserve is below 1 month of living expenses' });
    }
  } else {
    factors.push({ type: 'neutral', message: 'Record monthly expenses to calculate emergency runway' });
  }

  // 4. EMI to Income Ratio Score (Max 15 points, scaled to 0-100)
  const emiToIncomeRatio = monthlyIncome > 0 ? (totalMonthlyEmi / monthlyIncome) * 100 : totalMonthlyEmi > 0 ? 100 : 0;
  let emiScore = 90;
  if (totalMonthlyEmi > 0 && monthlyIncome <= 0) {
    emiScore = 40;
    factors.push({ type: 'warning', message: 'Active loan EMIs reported with no recorded monthly income' });
  } else if (totalMonthlyEmi > 0 && monthlyIncome > 0) {
    if (emiToIncomeRatio <= 25) {
      emiScore = 90;
      factors.push({ type: 'positive', message: `Comfortable EMI burden (${emiToIncomeRatio.toFixed(0)}% of income)` });
    } else if (emiToIncomeRatio <= 40) {
      emiScore = 70;
      factors.push({ type: 'neutral', message: `Manageable EMI burden (${emiToIncomeRatio.toFixed(0)}% of income)` });
    } else {
      emiScore = 40;
      factors.push({ type: 'warning', message: `EMI obligations are high (${emiToIncomeRatio.toFixed(0)}% of monthly income)` });
    }
  }

  // 5. Goals Progress Score (Max 15 points, scaled to 0-100)
  let goalProgressAverage = 0;
  let goalsScore = 50;
  if (activeGoals.length > 0) {
    const totalTarget = activeGoals.reduce((sum, g) => sum + g.targetAmount, 0);
    const totalCurrent = activeGoals.reduce((sum, g) => sum + g.currentAmount, 0);
    goalProgressAverage = totalTarget > 0 ? (totalCurrent / totalTarget) * 100 : 0;
    if (goalProgressAverage >= 60) {
      goalsScore = 90;
      factors.push({ type: 'positive', message: `Goals are progressing strongly (${goalProgressAverage.toFixed(0)}% funded)` });
    } else if (goalProgressAverage >= 25) {
      goalsScore = 75;
      factors.push({ type: 'positive', message: `Active progress across ${activeGoals.length} financial goals` });
    } else {
      goalsScore = 55;
      factors.push({ type: 'neutral', message: `Goals are underway (${goalProgressAverage.toFixed(0)}% completed)` });
    }
  } else {
    goalsScore = 50;
    factors.push({ type: 'neutral', message: 'No financial goals added yet' });
  }

  // 6. Investment Allocation Score (Max 10 points, scaled to 0-100)
  let investmentScore = 50;
  if (totalInvestments > 0) {
    investmentScore = 85;
    factors.push({ type: 'positive', message: 'Active investment portfolio established' });
  } else {
    investmentScore = 40;
    factors.push({ type: 'warning', message: 'No investments recorded yet to build long-term wealth' });
  }

  const netWorthScore = totalAssets > totalLiabilities ? 85 : totalAssets === 0 ? 50 : 35;

  // Composite weighted score (0 - 100)
  // Weights: Savings (20%), Debt (20%), Emergency (20%), EMI (15%), Goals (15%), Investments (10%)
  const compositeScore = Math.round(
    savingsScore * 0.2 +
      debtScore * 0.2 +
      emergencyFundScore * 0.2 +
      emiScore * 0.15 +
      goalsScore * 0.15 +
      investmentScore * 0.1
  );

  return {
    score: Math.min(100, Math.max(10, compositeScore)),
    savingsScore: Math.round(savingsScore),
    debtScore: Math.round(debtScore),
    emergencyFundScore: Math.round(emergencyFundScore),
    goalsScore: Math.round(goalsScore),
    investmentScore: Math.round(investmentScore),
    netWorthScore: Math.round(netWorthScore),
    factors,
    metrics: {
      savingsRate: Math.round(savingsRate),
      emergencyFundMonths: Math.round(emergencyFundMonths * 10) / 10,
      debtToAssetRatio: Math.round(debtToAssetRatio),
      emiToIncomeRatio: Math.round(emiToIncomeRatio),
      goalProgressAverage: Math.round(goalProgressAverage),
    },
  };
}

/**
 * 21. Portfolio Rebalancing Calculator
 */
export interface AssetAllocationMap {
  equity: number;
  debt: number;
  gold: number;
  cash: number;
}

export interface RebalanceTrade {
  assetClass: 'equity' | 'debt' | 'gold' | 'cash';
  label: string;
  currentAmount: number;
  currentPct: number;
  targetPct: number;
  targetAmount: number;
  driftPct: number;
  action: 'buy' | 'sell' | 'hold';
  actionAmount: number;
}

export function calculatePortfolioRebalance(
  currentHoldings: AssetAllocationMap,
  targetPercentages: AssetAllocationMap
): {
  totalValue: number;
  trades: RebalanceTrade[];
  maxDriftPct: number;
  isRebalanceNeeded: boolean;
} {
  const totalValue =
    currentHoldings.equity +
    currentHoldings.debt +
    currentHoldings.gold +
    currentHoldings.cash;

  const assetClasses: { key: keyof AssetAllocationMap; label: string }[] = [
    { key: 'equity', label: 'Equity (Stocks & Mutual Funds)' },
    { key: 'debt', label: 'Debt (Fixed Income & Bonds)' },
    { key: 'gold', label: 'Gold & Commodities' },
    { key: 'cash', label: 'Cash & Liquid Savings' },
  ];

  if (totalValue <= 0) {
    return {
      totalValue: 0,
      trades: assetClasses.map((ac) => ({
        assetClass: ac.key,
        label: ac.label,
        currentAmount: 0,
        currentPct: 0,
        targetPct: targetPercentages[ac.key] || 0,
        targetAmount: 0,
        driftPct: 0,
        action: 'hold',
        actionAmount: 0,
      })),
      maxDriftPct: 0,
      isRebalanceNeeded: false,
    };
  }

  let maxDriftPct = 0;
  const trades: RebalanceTrade[] = assetClasses.map((ac) => {
    const curVal = currentHoldings[ac.key] || 0;
    const curPct = (curVal / totalValue) * 100;
    const tgtPct = targetPercentages[ac.key] || 0;
    const tgtVal = (tgtPct / 100) * totalValue;
    const driftPct = curPct - tgtPct;
    if (Math.abs(driftPct) > maxDriftPct) {
      maxDriftPct = Math.abs(driftPct);
    }

    const diff = tgtVal - curVal;
    let action: 'buy' | 'sell' | 'hold' = 'hold';
    if (Math.abs(driftPct) >= 1.5) {
      action = diff > 0 ? 'buy' : 'sell';
    }

    return {
      assetClass: ac.key,
      label: ac.label,
      currentAmount: Math.round(curVal),
      currentPct: Math.round(curPct * 10) / 10,
      targetPct: tgtPct,
      targetAmount: Math.round(tgtVal),
      driftPct: Math.round(driftPct * 10) / 10,
      action,
      actionAmount: Math.round(Math.abs(diff)),
    };
  });

  return {
    totalValue: Math.round(totalValue),
    trades,
    maxDriftPct: Math.round(maxDriftPct * 10) / 10,
    isRebalanceNeeded: maxDriftPct >= 5, // Alert if drift exceeds 5%
  };
}

/**
 * 22. Indian Income Tax Regime Comparator (FY 2024-25 & FY 2025-26)
 */
export interface TaxRegimeBreakdown {
  grossIncome: number;
  standardDeduction: number;
  exemptionsAndDeductions: number;
  taxableIncome: number;
  taxBeforeCess: number;
  rebate87A: number;
  cess: number;
  totalTax: number;
  effectiveRate: number;
}

export function calculateTaxRegimes(
  annualIncome: number,
  deductions: {
    section80C?: number;
    section80D?: number;
    homeLoanInterest24b?: number;
    otherDeductions?: number;
  } = {}
): {
  oldRegime: TaxRegimeBreakdown;
  newRegime: TaxRegimeBreakdown;
  recommendedRegime: 'new' | 'old' | 'equal';
  taxSavings: number;
} {
  const gross = Math.max(0, annualIncome);

  // --- 1. Old Tax Regime ---
  const oldStdDeduction = 50000;
  const ded80C = Math.min(150000, Math.max(0, deductions.section80C || 0));
  const ded80D = Math.min(50000, Math.max(0, deductions.section80D || 0));
  const ded24b = Math.min(200000, Math.max(0, deductions.homeLoanInterest24b || 0));
  const otherDed = Math.max(0, deductions.otherDeductions || 0);
  const totalOldDeductions = oldStdDeduction + ded80C + ded80D + ded24b + otherDed;

  const oldTaxable = Math.max(0, gross - totalOldDeductions);
  let oldTax = 0;
  if (oldTaxable > 1000000) {
    oldTax += (oldTaxable - 1000000) * 0.3 + 500000 * 0.2 + 250000 * 0.05;
  } else if (oldTaxable > 500000) {
    oldTax += (oldTaxable - 500000) * 0.2 + 250000 * 0.05;
  } else if (oldTaxable > 250000) {
    oldTax += (oldTaxable - 250000) * 0.05;
  }

  // Section 87A rebate for Old Regime (up to 5L taxable income)
  let oldRebate = 0;
  if (oldTaxable <= 500000) {
    oldRebate = oldTax;
    oldTax = 0;
  }
  const oldCess = Math.round(oldTax * 0.04);
  const oldTotal = Math.round(oldTax + oldCess);

  // --- 2. New Tax Regime (FY 2024-25 & 2025-26) ---
  const newStdDeduction = 75000;
  const newTaxable = Math.max(0, gross - newStdDeduction);
  let newTax = 0;
  if (newTaxable > 1500000) {
    newTax += (newTaxable - 1500000) * 0.3 + 300000 * 0.2 + 200000 * 0.15 + 300000 * 0.1 + 400000 * 0.05;
  } else if (newTaxable > 1200000) {
    newTax += (newTaxable - 1200000) * 0.2 + 200000 * 0.15 + 300000 * 0.1 + 400000 * 0.05;
  } else if (newTaxable > 1000000) {
    newTax += (newTaxable - 1000000) * 0.15 + 300000 * 0.1 + 400000 * 0.05;
  } else if (newTaxable > 700000) {
    newTax += (newTaxable - 700000) * 0.1 + 400000 * 0.05;
  } else if (newTaxable > 300000) {
    newTax += (newTaxable - 300000) * 0.05;
  }

  // Section 87A rebate for New Regime (up to 7L taxable income, effectively 7.75L gross)
  let newRebate = 0;
  if (newTaxable <= 700000) {
    newRebate = newTax;
    newTax = 0;
  }
  const newCess = Math.round(newTax * 0.04);
  const newTotal = Math.round(newTax + newCess);

  let recommendedRegime: 'new' | 'old' | 'equal' = 'equal';
  let taxSavings = 0;
  if (newTotal < oldTotal) {
    recommendedRegime = 'new';
    taxSavings = oldTotal - newTotal;
  } else if (oldTotal < newTotal) {
    recommendedRegime = 'old';
    taxSavings = newTotal - oldTotal;
  }

  return {
    oldRegime: {
      grossIncome: Math.round(gross),
      standardDeduction: oldStdDeduction,
      exemptionsAndDeductions: totalOldDeductions - oldStdDeduction,
      taxableIncome: Math.round(oldTaxable),
      taxBeforeCess: Math.round(oldTax),
      rebate87A: Math.round(oldRebate),
      cess: oldCess,
      totalTax: oldTotal,
      effectiveRate: gross > 0 ? Math.round((oldTotal / gross) * 1000) / 10 : 0,
    },
    newRegime: {
      grossIncome: Math.round(gross),
      standardDeduction: newStdDeduction,
      exemptionsAndDeductions: 0,
      taxableIncome: Math.round(newTaxable),
      taxBeforeCess: Math.round(newTax),
      rebate87A: Math.round(newRebate),
      cess: newCess,
      totalTax: newTotal,
      effectiveRate: gross > 0 ? Math.round((newTotal / gross) * 1000) / 10 : 0,
    },
    recommendedRegime,
    taxSavings: Math.round(taxSavings),
  };
}

/**
 * 23. FIRE (Financial Independence, Retire Early) Calculator
 */
export interface FIRETrajectoryPoint {
  age: number;
  year: number;
  netWorth: number;
  annualExpense: number;
  status: 'accumulating' | 'financial_independence' | 'retired';
}

export function calculateFIRE(
  currentAge: number,
  retirementAge: number,
  currentNetWorth: number,
  monthlyExpenses: number,
  monthlySavings: number,
  expectedReturnRate: number,
  inflationRate: number,
  safeWithdrawalRate: number = 4
): {
  fireNumber: number;
  leanFireNumber: number;
  fatFireNumber: number;
  yearsToRetirement: number;
  yearsToFire: number;
  fireReached: boolean;
  targetMonthlyExpenseAtRetirement: number;
  trajectory: FIRETrajectoryPoint[];
  canRetireNow: boolean;
} {
  const curAge = Math.max(18, Math.min(84, Number.isFinite(currentAge) ? currentAge : 30));
  const retAge = Math.max(curAge, Math.min(85, Number.isFinite(retirementAge) ? retirementAge : 50));
  const yearsToRet = retAge - curAge;

  const safeExpenses = Number.isFinite(monthlyExpenses) ? Math.max(0, monthlyExpenses) : 0;
  const safeSavings = Number.isFinite(monthlySavings) ? Math.max(0, monthlySavings) : 0;
  const safeNetWorth = Number.isFinite(currentNetWorth) ? currentNetWorth : 0;
  const safeReturn = Number.isFinite(expectedReturnRate) ? expectedReturnRate : 0;
  const safeInflation = Number.isFinite(inflationRate) ? inflationRate : 0;

  const annualExpensesCurrent = safeExpenses * 12;
  const infFactor = Math.pow(1 + safeInflation / 100, yearsToRet);
  const annualExpensesAtRetirement = annualExpensesCurrent * infFactor;

  const swr = Number.isFinite(safeWithdrawalRate) && safeWithdrawalRate > 0 ? safeWithdrawalRate / 100 : 0.04;
  const fireNumber = Math.round(annualExpensesAtRetirement / swr);
  const leanFireNumber = Math.round(fireNumber * 0.75);
  const fatFireNumber = Math.round(fireNumber * 1.5);

  const canRetireNow = safeNetWorth >= fireNumber;

  // Simulate trajectory till age 85
  const trajectory: FIRETrajectoryPoint[] = [];
  let balance = safeNetWorth;
  const r = safeReturn / 100;
  const inf = safeInflation / 100;
  const currentYear = new Date().getFullYear();

  let yearsToFire = -1;

  for (let age = curAge; age <= 85; age++) {
    const yearOffset = age - curAge;
    const year = currentYear + yearOffset;
    const expenseThisYear = annualExpensesCurrent * Math.pow(1 + inf, yearOffset);

    if (balance >= fireNumber && yearsToFire === -1) {
      yearsToFire = yearOffset;
    }

    let status: 'accumulating' | 'financial_independence' | 'retired' = 'accumulating';
    if (age >= retAge) {
      status = 'retired';
    } else if (balance >= fireNumber) {
      status = 'financial_independence';
    }

    trajectory.push({
      age,
      year,
      netWorth: Math.round(balance),
      annualExpense: Math.round(expenseThisYear),
      status,
    });

    if (age < retAge) {
      // Accumulation phase: returns on existing corpus + new annual savings
      const annualSavings = safeSavings * 12 * Math.pow(1 + inf, yearOffset);
      balance = balance * (1 + r) + annualSavings;
    } else {
      // Decumulation / Retirement phase: returns minus living expenses
      balance = Math.max(0, balance * (1 + r) - expenseThisYear);
    }
  }

  const fireReached = yearsToFire !== -1;

  return {
    fireNumber,
    leanFireNumber,
    fatFireNumber,
    yearsToRetirement: yearsToRet,
    yearsToFire: fireReached ? yearsToFire : -1,
    fireReached,
    targetMonthlyExpenseAtRetirement: Math.round(annualExpensesAtRetirement / 12),
    trajectory,
    canRetireNow,
  };
}

/**
 * 23. Subscriptions & Recurring Commitments Detector
 */
export interface DetectedSubscription {
  id: string;
  name: string;
  amount: number;
  annualAmount: number;
  category: string;
  isExplicit: boolean;
  frequency: 'monthly';
  latestDate: string;
  count: number;
}

export interface SubscriptionsSummary {
  subscriptions: DetectedSubscription[];
  totalMonthlyBurn: number;
  totalAnnualCost: number;
  count: number;
}

export const SUBSCRIPTION_KEYWORD_REGEX =
  /\b(netflix|spotify|prime|youtube|hotstar|gym|wifi|broadband|rent|electricity|water|gas|insurance|icloud|google|adobe|patreon|sip|duolingo|aws|chatgpt|openai|hulu|disney|apple)\b/i;

export function detectSubscriptions(transactions: Transaction[]): SubscriptionsSummary {
  const seriesMap = new Map<string, { latestTx: Transaction; count: number; isExplicit: boolean }>();

  transactions
    .filter((t) => t.type === 'expense' && t.amount > 0)
    .forEach((t) => {
      const cleanDesc = (t.description || '').trim();
      const descLower = (cleanDesc || t.category || '').toLowerCase();
      const isExplicit = Boolean(t.isRecurring);
      const hasKeyword = SUBSCRIPTION_KEYWORD_REGEX.test(descLower);

      if (isExplicit || hasKeyword) {
        // Group distinct recurring series by description; keep empty-description entries separate by id
        const key = cleanDesc ? cleanDesc.toLowerCase() : `${(t.category || 'other').toLowerCase()}:${t.id}`;
        const existing = seriesMap.get(key);
        if (!existing || parseDateSafe(t.date).getTime() > parseDateSafe(existing.latestTx.date).getTime()) {
          seriesMap.set(key, {
            latestTx: t,
            count: (existing?.count || 0) + 1,
            isExplicit: isExplicit || Boolean(existing?.isExplicit),
          });
        } else {
          existing.count += 1;
          if (isExplicit) existing.isExplicit = true;
        }
      }
    });

  const subscriptions: DetectedSubscription[] = Array.from(seriesMap.entries())
    .map(([_, { latestTx, count, isExplicit }]) => ({
      id: latestTx.id,
      name: latestTx.description?.trim() || latestTx.category,
      amount: latestTx.amount,
      annualAmount: latestTx.amount * 12,
      category: latestTx.category,
      isExplicit,
      frequency: 'monthly' as const,
      latestDate: latestTx.date,
      count,
    }))
    .sort((a, b) => b.amount - a.amount);

  const totalMonthlyBurn = subscriptions.reduce((sum, s) => sum + s.amount, 0);

  return {
    subscriptions,
    totalMonthlyBurn,
    totalAnnualCost: totalMonthlyBurn * 12,
    count: subscriptions.length,
  };
}

/**
 * 24. Emergency Runway & Cash Cushion Analysis
 * Calculates true survival runway: Liquid Assets / (Monthly Expenses + Monthly Loan EMIs)
 */
export type EmergencyRunwayTier = 'critical' | 'tight' | 'adequate' | 'rock_solid';

export interface EmergencyRunwayAnalysis {
  liquidAssets: number;
  monthlyExpenses: number;
  monthlyEmi: number;
  trueMonthlyBurn: number;
  runwayMonths: number;
  target3Months: number;
  target6Months: number;
  gapTo3Months: number;
  gapTo6Months: number;
  tier: EmergencyRunwayTier;
  tierLabel: string;
  tierColor: string;
  recommendation: string;
}

export function calculateEmergencyRunway(
  liquidAssets: number,
  monthlyExpenses: number,
  monthlyEmi: number = 0
): EmergencyRunwayAnalysis {
  const safeLiquid = Math.max(0, liquidAssets || 0);
  const safeExpenses = Math.max(0, monthlyExpenses || 0);
  const safeEmi = Math.max(0, monthlyEmi || 0);
  const trueMonthlyBurn = safeExpenses + safeEmi;

  let runwayMonths = 0;
  if (trueMonthlyBurn > 0) {
    runwayMonths = Math.round((safeLiquid / trueMonthlyBurn) * 10) / 10;
  } else if (safeLiquid > 0) {
    runwayMonths = 99;
  }

  const target3Months = Math.round(trueMonthlyBurn * 3);
  const target6Months = Math.round(trueMonthlyBurn * 6);
  const gapTo3Months = Math.max(0, target3Months - safeLiquid);
  const gapTo6Months = Math.max(0, target6Months - safeLiquid);

  let tier: EmergencyRunwayTier = 'critical';
  let tierLabel = 'Critical Risk (< 1 Mo)';
  let tierColor = 'text-rose-500';
  let recommendation =
    'Your liquid reserve covers less than 1 month of living expenses + loan EMIs. Prioritize saving an emergency buffer immediately.';

  if (runwayMonths >= 6) {
    tier = 'rock_solid';
    tierLabel = 'Rock Solid Safety Cushion (6+ Mos)';
    tierColor = 'text-emerald-500';
    recommendation =
      'Excellent financial cushion! Your reserves fully protect against job loss, health emergencies, or unexpected market shocks.';
  } else if (runwayMonths >= 3) {
    tier = 'adequate';
    tierLabel = 'Adequate Runway (3-6 Mos)';
    tierColor = 'text-sky-500';
    recommendation =
      'Good foundation covering essential living expenses. Aim to gradually build towards a full 6-month buffer for total security.';
  } else if (runwayMonths >= 1) {
    tier = 'tight';
    tierLabel = 'Tight Cash Cushion (1-3 Mos)';
    tierColor = 'text-amber-500';
    recommendation =
      'Buffer is below the recommended 3-month threshold. Channel discretionary savings into high-yield liquid funds to bolster reserves.';
  }

  return {
    liquidAssets: safeLiquid,
    monthlyExpenses: safeExpenses,
    monthlyEmi: safeEmi,
    trueMonthlyBurn,
    runwayMonths,
    target3Months,
    target6Months,
    gapTo3Months,
    gapTo6Months,
    tier,
    tierLabel,
    tierColor,
    recommendation,
  };
}

/**
 * 25. Goal Pace & Monthly Savings Feasibility Engine
 */
export type GoalPaceStatus = 'ahead' | 'on_track' | 'deficit' | 'all_achieved';

export interface GoalPaceItem {
  id: string;
  name: string;
  remainingAmount: number;
  monthsLeft: number;
  isOverdue: boolean;
  requiredMonthly: number;
  progressPercent: number;
}

export interface GoalsPaceAnalysis {
  activeGoalsCount: number;
  completedGoalsCount: number;
  totalTargetAmount: number;
  totalSavedAmount: number;
  totalRemainingAmount: number;
  totalRequiredMonthly: number;
  monthlySavings: number;
  netSurplusOrDeficit: number;
  status: GoalPaceStatus;
  statusLabel: string;
  statusBadgeColor: string;
  summaryMessage: string;
  items: GoalPaceItem[];
}

export function calculateGoalsPace(goals: Goal[], monthlySavings: number = 0): GoalsPaceAnalysis {
  const safeSavings = Math.max(0, monthlySavings || 0);
  const now = new Date();

  let completedGoalsCount = 0;
  let totalTargetAmount = 0;
  let totalSavedAmount = 0;
  let totalRemainingAmount = 0;
  let totalRequiredMonthly = 0;

  const items: GoalPaceItem[] = [];

  for (const g of goals) {
    const target = Math.max(0, g.targetAmount || 0);
    const current = Math.max(0, g.currentAmount || 0);
    const remaining = Math.max(0, target - current);
    const progressPercent = target > 0 ? Math.min(100, Math.round((current / target) * 100)) : 0;

    totalTargetAmount += target;
    totalSavedAmount += current;

    if (current >= target && target > 0) {
      completedGoalsCount++;
      continue;
    }

    totalRemainingAmount += remaining;

    const parsedDate = g.targetDate ? parseDateSafe(g.targetDate) : null;
    const tDate = parsedDate && !isNaN(parsedDate.getTime())
      ? parsedDate
      : new Date(now.getFullYear() + 1, now.getMonth(), 1);
    const rawMonths = (tDate.getFullYear() - now.getFullYear()) * 12 + (tDate.getMonth() - now.getMonth());
    const isOverdue = rawMonths < 0;
    const monthsLeft = Math.max(1, rawMonths);
    const requiredMonthly = remaining > 0 ? Math.ceil(remaining / monthsLeft) : 0;

    totalRequiredMonthly += requiredMonthly;

    items.push({
      id: g.id,
      name: g.name,
      remainingAmount: remaining,
      monthsLeft,
      isOverdue,
      requiredMonthly,
      progressPercent,
    });
  }

  const activeGoalsCount = items.length;
  const netSurplusOrDeficit = safeSavings - totalRequiredMonthly;

  let status: GoalPaceStatus = 'on_track';
  let statusLabel = 'On Pace';
  let statusBadgeColor = 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300 border-sky-200 dark:border-sky-800';
  let summaryMessage = '';

  if (activeGoalsCount === 0) {
    status = 'all_achieved';
    statusLabel = 'All Goals Achieved';
    statusBadgeColor = 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';
    summaryMessage = 'All created milestones are 100% funded! Create a new financial goal to channel your savings.';
  } else if (netSurplusOrDeficit >= totalRequiredMonthly * 0.1 || (totalRequiredMonthly === 0 && safeSavings > 0)) {
    status = 'ahead';
    statusLabel = 'Ahead of Pace';
    statusBadgeColor = 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';
    summaryMessage = `Your net monthly savings exceeds your required goal contributions by a comfortable surplus of ${Math.round(netSurplusOrDeficit)}/mo.`;
  } else if (netSurplusOrDeficit >= 0) {
    status = 'on_track';
    statusLabel = 'On Pace';
    statusBadgeColor = 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300 border-sky-200 dark:border-sky-800';
    summaryMessage = 'Your monthly savings matches your milestone requirements. Keep up disciplined monthly contributions.';
  } else {
    status = 'deficit';
    statusLabel = 'Pace Deficit';
    statusBadgeColor = 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-800';
    summaryMessage = `There is a gap of ${Math.round(Math.abs(netSurplusOrDeficit))}/mo between current savings and required goal pace. Consider extending target dates or trimming non-essential expenses.`;
  }

  return {
    activeGoalsCount,
    completedGoalsCount,
    totalTargetAmount,
    totalSavedAmount,
    totalRemainingAmount,
    totalRequiredMonthly,
    monthlySavings: safeSavings,
    netSurplusOrDeficit,
    status,
    statusLabel,
    statusBadgeColor,
    summaryMessage,
    items,
  };
}

/**
 * 26. Debt Freedom & Prepayment Forecaster
 */
export interface DebtFreedomForecast {
  activeLoansCount: number;
  totalOutstanding: number;
  totalMonthlyEmi: number;
  weightedInterestRate: number;
  maxEmisRemaining: number;
  projectedDebtFreeDate: string;
  projectedDebtFreeYear: number;
  monthsToFreedom: number;
  withPrepayment?: {
    extraMonthly: number;
    acceleratedMonths: number;
    monthsSaved: number;
    acceleratedDebtFreeDate: string;
    estimatedInterestSaved: number;
  };
}

export function calculateDebtFreedomForecast(
  loans: Loan[],
  extraMonthlyPrepayment: number = 0
): DebtFreedomForecast {
  const activeLoans = loans.filter((l) => (l.outstandingAmount || 0) > 0 && (l.emisRemaining || 0) > 0);

  if (activeLoans.length === 0) {
    const currentYear = new Date().getFullYear();
    return {
      activeLoansCount: 0,
      totalOutstanding: 0,
      totalMonthlyEmi: 0,
      weightedInterestRate: 0,
      maxEmisRemaining: 0,
      projectedDebtFreeDate: 'Debt Free Today',
      projectedDebtFreeYear: currentYear,
      monthsToFreedom: 0,
    };
  }

  const totalOutstanding = activeLoans.reduce((sum, l) => sum + (l.outstandingAmount || 0), 0);
  const totalMonthlyEmi = activeLoans.reduce((sum, l) => sum + (l.monthlyEmi || 0), 0);
  const maxEmisRemaining = Math.max(...activeLoans.map((l) => l.emisRemaining || 0));

  // Weighted average annual interest rate
  let weightedInterestRate = 0;
  if (totalOutstanding > 0) {
    const weightedSum = activeLoans.reduce(
      (sum, l) => sum + (l.outstandingAmount || 0) * (l.interestRate ?? 10.5),
      0
    );
    weightedInterestRate = Math.round((weightedSum / totalOutstanding) * 10) / 10;
  }

  const now = new Date();
  const targetDate = new Date(now.getFullYear(), now.getMonth() + maxEmisRemaining, 1);
  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  const projectedDebtFreeDate = `${monthNames[targetDate.getMonth()]} ${targetDate.getFullYear()}`;
  const projectedDebtFreeYear = targetDate.getFullYear();

  let withPrepayment: DebtFreedomForecast['withPrepayment'] = undefined;

  const extra = Number.isFinite(extraMonthlyPrepayment) ? Math.max(0, extraMonthlyPrepayment) : 0;
  if (extra > 0 && totalMonthlyEmi > 0 && totalOutstanding > 0) {
    const monthlyRate = Math.max(0, weightedInterestRate) / (12 * 100);
    const newMonthlyPayment = totalMonthlyEmi + extra;

    let baselineMonths = maxEmisRemaining;
    let acceleratedMonths = maxEmisRemaining;
    if (monthlyRate > 0 && newMonthlyPayment > totalOutstanding * monthlyRate) {
      // Amortization duration: n = -ln(1 - (P*r / M)) / ln(1+r)
      const denominator = Math.log(1 + monthlyRate);
      if (totalMonthlyEmi > totalOutstanding * monthlyRate) {
        const baseNum = -Math.log(1 - (totalOutstanding * monthlyRate) / totalMonthlyEmi);
        baselineMonths = Math.max(1, Math.ceil(baseNum / denominator));
      }
      const numerator = -Math.log(1 - (totalOutstanding * monthlyRate) / newMonthlyPayment);
      acceleratedMonths = Math.min(maxEmisRemaining, Math.max(1, Math.ceil(numerator / denominator)));
    } else {
      // Flat approximation when rate is 0% or EMI doesn't cover monthly interest
      acceleratedMonths = Math.min(
        maxEmisRemaining,
        Math.max(1, Math.round((totalMonthlyEmi / newMonthlyPayment) * maxEmisRemaining))
      );
    }

    const monthsSaved = Math.max(0, maxEmisRemaining - acceleratedMonths);
    const acceleratedDate = new Date(now.getFullYear(), now.getMonth() + acceleratedMonths, 1);
    const acceleratedDebtFreeDate = `${monthNames[acceleratedDate.getMonth()]} ${acceleratedDate.getFullYear()}`;

    let estimatedInterestSaved = 0;
    if (monthlyRate > 0) {
      const baselineInterest = Math.max(0, totalMonthlyEmi * baselineMonths - totalOutstanding);
      const acceleratedInterest = Math.max(0, newMonthlyPayment * acceleratedMonths - totalOutstanding);
      estimatedInterestSaved = Math.max(0, Math.round(baselineInterest - acceleratedInterest));
    }

    withPrepayment = {
      extraMonthly: extra,
      acceleratedMonths,
      monthsSaved,
      acceleratedDebtFreeDate,
      estimatedInterestSaved,
    };
  }

  return {
    activeLoansCount: activeLoans.length,
    totalOutstanding: Math.round(totalOutstanding),
    totalMonthlyEmi: Math.round(totalMonthlyEmi),
    weightedInterestRate,
    maxEmisRemaining,
    projectedDebtFreeDate,
    projectedDebtFreeYear,
    monthsToFreedom: maxEmisRemaining,
    withPrepayment,
  };
}

/**
 * 27. Multi-Month Cashflow & Savings Trajectory Engine
 */
export interface MonthlyCashflowPoint {
  monthYear: string;
  income: number;
  expenses: number;
  netSavings: number;
  savingsRate: number;
}

export function computeMonthlyCashflowHistory(
  transactions: Pick<Transaction, 'type' | 'amount' | 'date'>[],
  anchorMonthYear?: string,
  monthsCount: number = 6
): MonthlyCashflowPoint[] {
  const safeCount = Number.isFinite(monthsCount) ? Math.max(1, Math.min(24, Math.round(monthsCount))) : 6;
  const now = new Date();
  let anchorYear = now.getFullYear();
  let anchorMonthIndex = now.getMonth();

  if (anchorMonthYear) {
    const match = anchorMonthYear.trim().match(/^(\d{4})-(\d{2})$/);
    if (match) {
      const y = Number(match[1]);
      const m = Number(match[2]);
      if (m >= 1 && m <= 12) {
        anchorYear = y;
        anchorMonthIndex = m - 1;
      }
    }
  }

  const buckets = new Map<string, { income: number; expenses: number }>();
  const monthKeys: string[] = [];

  for (let offset = safeCount - 1; offset >= 0; offset--) {
    const d = new Date(anchorYear, anchorMonthIndex - offset, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    monthKeys.push(key);
    buckets.set(key, { income: 0, expenses: 0 });
  }

  for (const tx of transactions) {
    if (!tx.date || tx.date.length < 7) continue;
    const bucket = buckets.get(tx.date.substring(0, 7));
    if (!bucket) continue;
    const amt = Number.isFinite(tx.amount) ? Math.max(0, tx.amount) : 0;
    if (tx.type === 'income') bucket.income += amt;
    else if (tx.type === 'expense') bucket.expenses += amt;
  }

  return monthKeys.map((monthYear) => {
    const bucket = buckets.get(monthYear)!;
    const income = Math.round(bucket.income);
    const expenses = Math.round(bucket.expenses);
    const netSavings = income - expenses;
    const savingsRate = income > 0 ? Math.round((netSavings / income) * 1000) / 10 : 0;
    return {
      monthYear,
      income,
      expenses,
      netSavings,
      savingsRate,
    };
  });
}

/**
 * 28. Debt Payoff Priority Strategies (Avalanche vs. Snowball)
 */
export interface DebtPayoffStrategyItem {
  id: string;
  name: string;
  outstandingAmount: number;
  interestRate: number;
  monthlyEmi: number;
  emisRemaining: number;
}

export interface DebtPayoffStrategies {
  avalanche: DebtPayoffStrategyItem[];
  snowball: DebtPayoffStrategyItem[];
  topAvalancheLoan: DebtPayoffStrategyItem | null;
  topSnowballLoan: DebtPayoffStrategyItem | null;
}

export function calculateDebtPayoffStrategies(loans: Loan[]): DebtPayoffStrategies {
  const active: DebtPayoffStrategyItem[] = loans
    .filter((l) => (l.outstandingAmount || 0) > 0 && (l.emisRemaining || 0) > 0)
    .map((l) => ({
      id: l.id,
      name: l.name,
      outstandingAmount: l.outstandingAmount,
      interestRate: Number.isFinite(l.interestRate) ? Math.max(0, l.interestRate!) : 0,
      monthlyEmi: l.monthlyEmi || 0,
      emisRemaining: l.emisRemaining || 0,
    }));

  if (active.length === 0) {
    return {
      avalanche: [],
      snowball: [],
      topAvalancheLoan: null,
      topSnowballLoan: null,
    };
  }

  // Avalanche: highest interest rate first; tie-break by smallest balance for faster momentum
  const avalanche = [...active].sort((a, b) => {
    if (b.interestRate !== a.interestRate) return b.interestRate - a.interestRate;
    return a.outstandingAmount - b.outstandingAmount;
  });

  // Snowball: smallest balance first; tie-break by highest interest rate
  const snowball = [...active].sort((a, b) => {
    if (a.outstandingAmount !== b.outstandingAmount) return a.outstandingAmount - b.outstandingAmount;
    return b.interestRate - a.interestRate;
  });

  return {
    avalanche,
    snowball,
    topAvalancheLoan: avalanche[0] || null,
    topSnowballLoan: snowball[0] || null,
  };
}


