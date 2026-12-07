'use client';

import React, { useState, useMemo, useEffect, Suspense } from 'react';
import dynamic from 'next/dynamic';
import { useSearchParams } from 'next/navigation';
import { useFinance } from '@/lib/context/FinanceContext';
import { formatCurrency, formatPercent, formatDate, formatMonthYear, getCurrentMonthYearString } from '@/lib/formatters';
import { LineTrendChart } from '@/components/charts/LineTrendChart';
import { DonutChart } from '@/components/charts/DonutChart';
import { BarComparisonChart } from '@/components/charts/BarComparisonChart';
import { calculateEmergencyRunway, computeMonthlyCashflowHistory } from '@/lib/calculations';
import {
  FileBarChart2,
  Calendar,
  ShieldCheck,
  TrendingUp,
  Printer,
  ArrowUpRight,
  ArrowDownRight,
  CheckCircle2,
  AlertTriangle,
  Info,
  DollarSign,
  Landmark,
  CreditCard,
  Target,
} from 'lucide-react';

const TaxRegimeComparator = dynamic(
  () => import('@/components/reports/TaxRegimeComparator').then((m) => m.TaxRegimeComparator),
  { ssr: false }
);
const BalanceSheetManager = dynamic(
  () => import('@/components/reports/BalanceSheetManager').then((m) => m.BalanceSheetManager),
  { ssr: false }
);

const CHART_PALETTE = [
  '#0284c7',
  '#10b981',
  '#8b5cf6',
  '#f59e0b',
  '#ec4899',
  '#06b6d4',
  '#ef4444',
  '#14b8a6',
  '#6366f1',
  '#eab308',
];

type ReportTab = 'overview' | 'monthly' | 'health' | 'tax';

function isValidReportTab(tab: string | null): tab is ReportTab {
  return tab === 'overview' || tab === 'monthly' || tab === 'health' || tab === 'tax';
}

function ReportsPageContent() {
  const searchParams = useSearchParams();
  const {
    transactions,
    investments,
    loans,
    goals,
    snapshots,
    totalAssets,
    totalLiabilities,
    netWorth,
    totalInvested,
    totalInvestmentValue,
    totalInvestmentGain,
    totalLoansOutstanding,
    totalMonthlyEmi,
    monthlyIncome,
    monthlyExpenses,
    monthlySavings,
    liquidAssets,
    financialHealth,
    settings,
    recordCurrentSnapshot,
  } = useFinance();

  const emergencyRunway = useMemo(
    () => calculateEmergencyRunway(liquidAssets, monthlyExpenses, totalMonthlyEmi),
    [liquidAssets, monthlyExpenses, totalMonthlyEmi]
  );

  const tabParam = searchParams?.get('tab') ?? null;
  const [activeTab, setActiveTab] = useState<ReportTab>(
    isValidReportTab(tabParam) ? tabParam : 'overview'
  );

  useEffect(() => {
    if (isValidReportTab(tabParam)) {
      setActiveTab(tabParam);
    }
  }, [tabParam]);

  // Month selector for Monthly report
  const currentMonthYear = getCurrentMonthYearString();
  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonthYear);
  const [comparisonMonth, setComparisonMonth] = useState<string>('');

  // Available unique months from transactions & snapshots
  const availableMonths = useMemo(() => {
    const monthsSet = new Set<string>();
    monthsSet.add(currentMonthYear);
    transactions.forEach((t) => {
      if (t.date && t.date.length >= 7) {
        monthsSet.add(t.date.substring(0, 7));
      }
    });
    snapshots.forEach((s) => {
      if (s.monthYear) monthsSet.add(s.monthYear);
    });
    return Array.from(monthsSet).sort().reverse();
  }, [transactions, snapshots, currentMonthYear]);

  // Selected month calculations
  const { monthTransactions, selectedIncome, selectedExpenses, netCashFlow } = useMemo(() => {
    const list = transactions.filter((t) => t.date && t.date.startsWith(selectedMonth));
    let income = 0;
    let expenses = 0;
    for (const t of list) {
      if (t.type === 'income') income += t.amount;
      else if (t.type === 'expense') expenses += t.amount;
    }
    return {
      monthTransactions: list,
      selectedIncome: income,
      selectedExpenses: expenses,
      netCashFlow: income - expenses - totalMonthlyEmi,
    };
  }, [transactions, selectedMonth, totalMonthlyEmi]);

  // Comparison month calculations if selected
  const { compIncome, compExpenses, compNetCashFlow } = useMemo(() => {
    if (!comparisonMonth) return { compIncome: 0, compExpenses: 0, compNetCashFlow: 0 };
    let income = 0;
    let expenses = 0;
    for (const t of transactions) {
      if (!t.date || !t.date.startsWith(comparisonMonth)) continue;
      if (t.type === 'income') income += t.amount;
      else if (t.type === 'expense') expenses += t.amount;
    }
    return { compIncome: income, compExpenses: expenses, compNetCashFlow: income - expenses - totalMonthlyEmi };
  }, [transactions, comparisonMonth, totalMonthlyEmi]);

  // Authentic Snapshots for trend chart
  const trendData = useMemo(
    () =>
      snapshots.map((s) => ({
        label: s.monthYear,
        value: s.netWorth,
      })),
    [snapshots]
  );

  // Trailing 6-month cashflow trend anchored to selectedMonth
  const sixMonthCashflow = useMemo(
    () => computeMonthlyCashflowHistory(transactions, selectedMonth, 6),
    [transactions, selectedMonth]
  );
  const maxSixMonthFlow = useMemo(
    () => Math.max(...sixMonthCashflow.map((m) => Math.max(m.income, m.expenses)), 1),
    [sixMonthCashflow]
  );

  // Investment distribution data
  const invSegments = useMemo(() => {
    const invByType: Record<string, number> = {};
    investments.forEach((inv) => {
      invByType[inv.type] = (invByType[inv.type] || 0) + inv.currentValue;
    });
    return Object.entries(invByType).map(([label, value], idx) => ({
      label,
      value,
      color: CHART_PALETTE[idx % CHART_PALETTE.length],
    }));
  }, [investments]);

  // Expense distribution data
  const expSegments = useMemo(() => {
    const expByCategory: Record<string, number> = {};
    monthTransactions
      .filter((t) => t.type === 'expense')
      .forEach((t) => {
        expByCategory[t.category] = (expByCategory[t.category] || 0) + t.amount;
      });
    return Object.entries(expByCategory).map(([label, value], idx) => ({
      label,
      value,
      color: CHART_PALETTE[(idx + 4) % CHART_PALETTE.length],
    }));
  }, [monthTransactions]);

  const emiPillarScore =
    financialHealth.metrics.emiToIncomeRatio <= 15
      ? 90
      : financialHealth.metrics.emiToIncomeRatio <= 30
        ? 70
        : financialHealth.metrics.emiToIncomeRatio <= 45
          ? 40
          : 20;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fade-in">
      {/* Print-Only Executive Header */}
      <div className="hidden print:block border-b-2 border-slate-900 pb-4 mb-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-black text-slate-900 tracking-tight">
              WEALTHTRACK — EXECUTIVE FINANCIAL STATEMENT
            </h1>
            <p className="text-xs text-slate-600 mt-0.5">
              Personal Wealth Audit, Solvency Analysis & Algorithmic Health Report
            </p>
          </div>
          <div className="text-right text-xs text-slate-600">
            <div>Audit Date: {new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</div>
            <div className="font-bold text-slate-900">Confidential Financial Report</div>
          </div>
        </div>
      </div>

      {/* Print-Only Comprehensive Financial Audit Statement */}
      <div className="hidden print:block space-y-6">
        {/* Master Balance Sheet Table */}
        <div className="border border-slate-300 rounded-xl p-4">
          <h2 className="text-sm font-black uppercase tracking-wider text-slate-800 mb-3 border-b pb-2">
            1. Master Balance Sheet & Solvency Summary
          </h2>
          <div className="grid grid-cols-4 gap-4 text-xs mb-4">
            <div>
              <span className="text-slate-500 block">Total Assets</span>
              <span className="text-sm font-bold">{formatCurrency(totalAssets, { symbol: settings.currencySymbol })}</span>
            </div>
            <div>
              <span className="text-slate-500 block">Total Liabilities</span>
              <span className="text-sm font-bold text-rose-600">{formatCurrency(totalLiabilities, { symbol: settings.currencySymbol })}</span>
            </div>
            <div>
              <span className="text-slate-500 block">Net Worth</span>
              <span className="text-sm font-bold text-sky-700">{formatCurrency(netWorth, { symbol: settings.currencySymbol })}</span>
            </div>
            <div>
              <span className="text-slate-500 block">Debt-to-Asset Ratio</span>
              <span className="text-sm font-bold">
                {totalAssets > 0 ? ((totalLiabilities / totalAssets) * 100).toFixed(1) : '0'}%
              </span>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-4 text-xs pt-2 border-t">
            <div>
              <span className="text-slate-500 block">Monthly Income</span>
              <span className="font-bold">{formatCurrency(monthlyIncome, { symbol: settings.currencySymbol })}</span>
            </div>
            <div>
              <span className="text-slate-500 block">Monthly Expenses</span>
              <span className="font-bold">{formatCurrency(monthlyExpenses, { symbol: settings.currencySymbol })}</span>
            </div>
            <div>
              <span className="text-slate-500 block">Monthly EMI Burden</span>
              <span className="font-bold">{formatCurrency(totalMonthlyEmi, { symbol: settings.currencySymbol })}</span>
            </div>
          </div>
        </div>

        {/* Financial Health Score Audit */}
        <div className="border border-slate-300 rounded-xl p-4">
          <div className="flex items-center justify-between border-b pb-2 mb-3">
            <h2 className="text-sm font-black uppercase tracking-wider text-slate-800">
              2. Algorithmic Financial Health Audit
            </h2>
            <span className="text-xs font-bold px-2.5 py-0.5 rounded bg-slate-100 border text-slate-900">
              Score: {financialHealth.score}/100
            </span>
          </div>
          <div className="grid grid-cols-5 gap-3 text-xs">
            <div className="p-2 border rounded-lg bg-slate-50">
              <span className="text-slate-500 block text-[10px]">Savings Score</span>
              <span className="font-bold">{financialHealth.savingsScore}/100</span>
            </div>
            <div className="p-2 border rounded-lg bg-slate-50">
              <span className="text-slate-500 block text-[10px]">Debt Score</span>
              <span className="font-bold">{financialHealth.debtScore}/100</span>
            </div>
            <div className="p-2 border rounded-lg bg-slate-50">
              <span className="text-slate-500 block text-[10px]">Emergency Reserve</span>
              <span className="font-bold">{financialHealth.emergencyFundScore}/100</span>
            </div>
            <div className="p-2 border rounded-lg bg-slate-50">
              <span className="text-slate-500 block text-[10px]">Goals Velocity</span>
              <span className="font-bold">{financialHealth.goalsScore}/100</span>
            </div>
            <div className="p-2 border rounded-lg bg-slate-50">
              <span className="text-slate-500 block text-[10px]">Investments</span>
              <span className="font-bold">{financialHealth.investmentScore}/100</span>
            </div>
          </div>
        </div>

        {/* Investment & Debt Positions Table */}
        <div className="grid grid-cols-2 gap-4">
          <div className="border border-slate-300 rounded-xl p-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 mb-2 border-b pb-1">
              Investments Portfolio ({investments.length})
            </h3>
            {investments.length === 0 ? (
              <p className="text-xs text-slate-400">No active investments</p>
            ) : (
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-slate-500 border-b">
                    <th className="text-left pb-1">Instrument</th>
                    <th className="text-right pb-1">Invested</th>
                    <th className="text-right pb-1">Current</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {investments.map((inv) => (
                    <tr key={inv.id}>
                      <td className="py-1">{inv.name} <span className="text-[10px] text-slate-400">({inv.type})</span></td>
                      <td className="text-right py-1">{formatCurrency(inv.investedAmount, { symbol: settings.currencySymbol })}</td>
                      <td className="text-right py-1 font-bold">{formatCurrency(inv.currentValue, { symbol: settings.currencySymbol })}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="border border-slate-300 rounded-xl p-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 mb-2 border-b pb-1">
              Active Debt & Liabilities ({loans.length})
            </h3>
            {loans.length === 0 ? (
              <p className="text-xs text-slate-400">No active loans or debts</p>
            ) : (
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-slate-500 border-b">
                    <th className="text-left pb-1">Loan</th>
                    <th className="text-right pb-1">EMI</th>
                    <th className="text-right pb-1">Outstanding</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {loans.map((loan) => (
                    <tr key={loan.id}>
                      <td className="py-1">{loan.name} <span className="text-[10px] text-slate-400">({loan.type})</span></td>
                      <td className="text-right py-1">{formatCurrency(loan.monthlyEmi, { symbol: settings.currencySymbol })}</td>
                      <td className="text-right py-1 font-bold text-rose-600">{formatCurrency(loan.outstandingAmount, { symbol: settings.currencySymbol })}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
            Financial Reports & Audits
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Holistic analysis of your personal balance sheet, month-over-month cash flow, and financial health score.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 shadow-sm"
          >
            <Printer className="w-4 h-4" />
            <span>Print Report</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Financial report sections"
        className="flex p-1.5 bg-slate-100 dark:bg-slate-800/60 rounded-2xl max-w-2xl no-print"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'overview'}
          onClick={() => setActiveTab('overview')}
          className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all ${
            activeTab === 'overview'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          Financial Overview
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'monthly'}
          onClick={() => setActiveTab('monthly')}
          className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all ${
            activeTab === 'monthly'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          Monthly & Comparison
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'health'}
          onClick={() => setActiveTab('health')}
          className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all ${
            activeTab === 'health'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          Health Score Audit
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'tax'}
          onClick={() => setActiveTab('tax')}
          className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all ${
            activeTab === 'tax'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          Tax Optimizer
        </button>
      </div>

      {/* Interactive Tabs Content */}
      <div className="no-print space-y-8">
        {/* ----------------- TAB 1: OVERVIEW ----------------- */}
        {activeTab === 'overview' && (
        <div className="space-y-8 animate-fade-in">
          {/* Complete Financial Overview Grid (as required by Section 16) */}
          <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-6">
            <div className="border-b border-slate-100 dark:border-slate-800 pb-4 flex justify-between items-center">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">Master Balance Sheet</h3>
                <p className="text-xs text-slate-500">Live consolidated position of all assets, liabilities, and cash flow</p>
              </div>
              <span className="text-xs font-bold px-3 py-1 bg-sky-50 dark:bg-sky-950 text-sky-600 dark:text-sky-400 rounded-lg">
                Net Worth: {formatCurrency(netWorth, { symbol: settings.currencySymbol })}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Total Assets</span>
                <span className="text-xl font-black text-slate-900 dark:text-white">
                  {formatCurrency(totalAssets, { symbol: settings.currencySymbol, compact: true })}
                </span>
                <span className="text-[10px] text-slate-400 block mt-0.5">User-entered</span>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Total Liabilities</span>
                <span className="text-xl font-black text-rose-600 dark:text-rose-400">
                  {formatCurrency(totalLiabilities, { symbol: settings.currencySymbol, compact: true })}
                </span>
                <span className="text-[10px] text-slate-400 block mt-0.5">All debts & loans</span>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Net Worth</span>
                <span className="text-xl font-black text-sky-600 dark:text-sky-400">
                  {formatCurrency(netWorth, { symbol: settings.currencySymbol, compact: true })}
                </span>
                <span className="text-[10px] text-slate-400 block mt-0.5">Assets - Liabilities</span>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Investments</span>
                <span className="text-xl font-black text-slate-900 dark:text-white">
                  {formatCurrency(totalInvestmentValue, { symbol: settings.currencySymbol, compact: true })}
                </span>
                <span className="text-[10px] text-emerald-500 font-semibold block mt-0.5">
                  +{formatCurrency(totalInvestmentGain, { symbol: settings.currencySymbol, compact: true })} gain
                </span>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 col-span-2 sm:col-span-1">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Active Loans</span>
                <span className="text-xl font-black text-slate-900 dark:text-white">
                  {formatCurrency(totalLoansOutstanding, { symbol: settings.currencySymbol, compact: true })}
                </span>
                <span className="text-[10px] text-amber-500 font-semibold block mt-0.5">
                  {formatCurrency(totalMonthlyEmi, { symbol: settings.currencySymbol })}/mo EMI
                </span>
              </div>
            </div>
          </div>

          <BalanceSheetManager />

          {/* Report Charts (Section 17) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* 1. Net Worth Trend */}
            <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800 mb-4">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">1. Net Worth Trend</h3>
                  <p className="text-xs text-slate-500">Real snapshots over time (no synthesized history)</p>
                </div>
                <button
                  type="button"
                  onClick={() => recordCurrentSnapshot()}
                  className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline"
                >
                  + Record Snapshot
                </button>
              </div>

              <LineTrendChart
                data={trendData}
                currencySymbol={settings.currencySymbol}
                onRecordSnapshot={() => recordCurrentSnapshot()}
              />
            </div>

            {/* 2. Assets vs Liabilities */}
            <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col justify-between">
              <div className="pb-4 border-b border-slate-100 dark:border-slate-800 mb-4">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">2. Assets vs Liabilities</h3>
                <p className="text-xs text-slate-500">Solvency & Debt Exposure</p>
              </div>

              <BarComparisonChart
                currencySymbol={settings.currencySymbol}
                items={[
                  { label: 'Total Assets', value: totalAssets, color: '#0284c7' },
                  { label: 'Total Liabilities', value: totalLiabilities, color: '#f43f5e' },
                ]}
              />

              <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 flex justify-between items-center text-xs">
                <span className="text-slate-500">Debt-to-Asset Ratio</span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {totalAssets > 0 ? `${((totalLiabilities / totalAssets) * 100).toFixed(1)}%` : '0%'}
                </span>
              </div>
            </div>

            {/* 3. Investment Distribution */}
            <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col justify-between">
              <div className="pb-4 border-b border-slate-100 dark:border-slate-800 mb-4">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">3. Investment Distribution</h3>
                <p className="text-xs text-slate-500">Asset classes breakdown</p>
              </div>

              <DonutChart
                data={invSegments}
                currencySymbol={settings.currencySymbol}
                emptyMessage="No investments added yet."
              />
            </div>

            {/* 4. Expense Distribution */}
            <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col justify-between">
              <div className="pb-4 border-b border-slate-100 dark:border-slate-800 mb-4">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">4. Expense Distribution</h3>
                <p className="text-xs text-slate-500">Spending by category for {formatMonthYear(selectedMonth)}</p>
              </div>

              <DonutChart
                data={expSegments}
                currencySymbol={settings.currencySymbol}
                emptyMessage="No expenses recorded for this period."
              />
            </div>
          </div>
        </div>
      )}

      {/* ----------------- TAB 2: MONTHLY REPORT & COMPARISON (Section 18) ----------------- */}
      {activeTab === 'monthly' && (
        <div className="space-y-8 animate-fade-in">
          {/* Period Selector Controls */}
          <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3 w-full sm:w-auto">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300">Selected Month:</span>
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-xs font-bold text-slate-900 dark:text-white"
              >
                {availableMonths.map((m) => (
                  <option key={m} value={m}>
                    {formatMonthYear(m)}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-3 w-full sm:w-auto">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300">Compare Against:</span>
              <select
                value={comparisonMonth}
                onChange={(e) => setComparisonMonth(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-xs font-bold text-slate-900 dark:text-white"
              >
                <option value="">None (Single Month)</option>
                {availableMonths
                  .filter((m) => m !== selectedMonth)
                  .map((m) => (
                    <option key={m} value={m}>
                      {formatMonthYear(m)}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          {/* Month Cash Flow Statement */}
          <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-6">
            <div className="border-b border-slate-100 dark:border-slate-800 pb-4">
              <h3 className="text-lg font-black uppercase tracking-tight text-slate-900 dark:text-white">
                {formatMonthYear(selectedMonth)} Financial Statement
              </h3>
              <p className="text-xs text-slate-500">Comprehensive monthly cash flow and obligations breakdown</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
              <div className="p-4 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900/40">
                <span className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300 block">Total Income</span>
                <span className="text-2xl font-black text-emerald-600 dark:text-emerald-400">
                  {formatCurrency(selectedIncome, { symbol: settings.currencySymbol })}
                </span>
              </div>

              <div className="p-4 rounded-2xl bg-rose-50/60 dark:bg-rose-950/30 border border-rose-100 dark:border-rose-900/40">
                <span className="text-[11px] font-bold text-rose-800 dark:text-rose-300 block">Living Expenses</span>
                <span className="text-2xl font-black text-rose-600 dark:text-rose-400">
                  {formatCurrency(selectedExpenses, { symbol: settings.currencySymbol })}
                </span>
              </div>

              <div className="p-4 rounded-2xl bg-amber-50/60 dark:bg-amber-950/30 border border-amber-100 dark:border-amber-900/40">
                <span className="text-[11px] font-bold text-amber-800 dark:text-amber-300 block">Loan EMIs</span>
                <span className="text-2xl font-black text-amber-600 dark:text-amber-400">
                  {formatCurrency(totalMonthlyEmi, { symbol: settings.currencySymbol })}
                </span>
              </div>

              <div className="p-4 rounded-2xl bg-sky-50/60 dark:bg-sky-950/30 border border-sky-100 dark:border-sky-900/40">
                <span className="text-[11px] font-bold text-sky-800 dark:text-sky-300 block">Net Free Cash Flow</span>
                <span className={`text-2xl font-black ${netCashFlow >= 0 ? 'text-sky-600 dark:text-sky-400' : 'text-rose-600'}`}>
                  {netCashFlow >= 0 ? '+' : ''}
                  {formatCurrency(netCashFlow, { symbol: settings.currencySymbol })}
                </span>
              </div>
            </div>
          </div>

          {/* 6-Month Cashflow & Savings Trajectory */}
          <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  6-Month Cashflow &amp; Savings Trajectory
                </h3>
                <p className="text-xs text-slate-500">
                  Income vs. expenses trend leading up to {formatMonthYear(selectedMonth)}
                </p>
              </div>
              <div className="flex items-center gap-4 text-[11px] font-bold">
                <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                  Income
                </span>
                <span className="inline-flex items-center gap-1.5 text-rose-600 dark:text-rose-400">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                  Expenses
                </span>
              </div>
            </div>

            <div className="space-y-3">
              {sixMonthCashflow.map((point) => {
                const incomeWidth = Math.min(100, Math.round((point.income / maxSixMonthFlow) * 100));
                const expenseWidth = Math.min(100, Math.round((point.expenses / maxSixMonthFlow) * 100));
                const isSelected = point.monthYear === selectedMonth;
                return (
                  <button
                    key={point.monthYear}
                    type="button"
                    onClick={() => setSelectedMonth(point.monthYear)}
                    className={`w-full text-left p-3 rounded-2xl border transition-all ${
                      isSelected
                        ? 'bg-sky-50/60 dark:bg-sky-950/30 border-sky-200 dark:border-sky-800'
                        : 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-100 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2 text-xs">
                      <span className="font-bold text-slate-900 dark:text-white">
                        {formatMonthYear(point.monthYear)}
                      </span>
                      <div className="flex items-center gap-3 text-[11px] font-bold">
                        <span className="text-emerald-600 dark:text-emerald-400">
                          +{formatCurrency(point.income, { symbol: settings.currencySymbol, compact: true })}
                        </span>
                        <span className="text-rose-600 dark:text-rose-400">
                          -{formatCurrency(point.expenses, { symbol: settings.currencySymbol, compact: true })}
                        </span>
                        <span className={point.netSavings >= 0 ? 'text-sky-600 dark:text-sky-400' : 'text-amber-600 dark:text-amber-400'}>
                          Net {point.netSavings >= 0 ? '+' : ''}
                          {formatCurrency(point.netSavings, { symbol: settings.currencySymbol, compact: true })}
                          {point.income > 0 ? ` (${point.savingsRate}%)` : ''}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="w-full h-2 bg-slate-200/70 dark:bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-emerald-500 rounded-full transition-all duration-500"
                          style={{ width: `${incomeWidth}%` }}
                        />
                      </div>
                      <div className="w-full h-2 bg-slate-200/70 dark:bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-rose-500 rounded-full transition-all duration-500"
                          style={{ width: `${expenseWidth}%` }}
                        />
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Month-over-Month Comparison Table (if comparisonMonth is chosen) */}
          {comparisonMonth ? (
            <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
              <div className="border-b border-slate-100 dark:border-slate-800 pb-4">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Period Comparison: {formatMonthYear(comparisonMonth)} vs {formatMonthYear(selectedMonth)}
                </h3>
                <p className="text-xs text-slate-500">Tracking variance across your cash flows</p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-400 font-bold uppercase text-[10px]">
                    <tr>
                      <th className="p-3.5">Metric</th>
                      <th className="p-3.5">{formatMonthYear(comparisonMonth)}</th>
                      <th className="p-3.5">{formatMonthYear(selectedMonth)}</th>
                      <th className="p-3.5">Net Variance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    <tr>
                      <td className="p-3.5 font-bold">Income</td>
                      <td className="p-3.5">{formatCurrency(compIncome, { symbol: settings.currencySymbol })}</td>
                      <td className="p-3.5 font-semibold text-emerald-600">{formatCurrency(selectedIncome, { symbol: settings.currencySymbol })}</td>
                      <td className="p-3.5 font-bold">
                        {selectedIncome >= compIncome ? '+' : ''}
                        {formatCurrency(selectedIncome - compIncome, { symbol: settings.currencySymbol })}
                      </td>
                    </tr>
                    <tr>
                      <td className="p-3.5 font-bold">Expenses</td>
                      <td className="p-3.5">{formatCurrency(compExpenses, { symbol: settings.currencySymbol })}</td>
                      <td className="p-3.5 font-semibold text-rose-600">{formatCurrency(selectedExpenses, { symbol: settings.currencySymbol })}</td>
                      <td className="p-3.5 font-bold">
                        {selectedExpenses - compExpenses > 0 ? '+' : ''}
                        {formatCurrency(selectedExpenses - compExpenses, { symbol: settings.currencySymbol })}
                      </td>
                    </tr>
                    <tr>
                      <td className="p-3.5 font-bold">Net Cash Flow</td>
                      <td className="p-3.5">{formatCurrency(compNetCashFlow, { symbol: settings.currencySymbol })}</td>
                      <td className="p-3.5 font-semibold text-sky-600">{formatCurrency(netCashFlow, { symbol: settings.currencySymbol })}</td>
                      <td className="p-3.5 font-bold">
                        {netCashFlow - compNetCashFlow >= 0 ? '+' : ''}
                        {formatCurrency(netCashFlow - compNetCashFlow, { symbol: settings.currencySymbol })}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="p-6 rounded-3xl bg-slate-50 dark:bg-slate-900 border border-dashed border-slate-200 dark:border-slate-800 text-center py-8">
              <p className="text-xs text-slate-500">
                Tip: Select a comparison month above to see a detailed month-over-month variance analysis!
              </p>
            </div>
          )}
        </div>
      )}

      {/* ----------------- TAB 3: FINANCIAL HEALTH REPORT (Section 19) ----------------- */}
      {activeTab === 'health' && (
        <div className="space-y-8 animate-fade-in">
          {/* Main Health Card */}
          <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-6">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                  Comprehensive Diagnostic
                </span>
                <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
                  Financial Health & Resilience Audit
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Algorithmically scored across 6 objective financial pillars using your entered balance sheet.
                </p>
              </div>

              <div className="flex items-center gap-3 p-3 bg-sky-50 dark:bg-sky-950/60 rounded-2xl border border-sky-100 dark:border-sky-900">
                <div className="text-3xl font-black text-sky-600 dark:text-sky-400">
                  {financialHealth.score}
                </div>
                <div className="text-[11px] leading-tight text-slate-500">
                  <div>Health Index</div>
                  <strong className="text-slate-900 dark:text-white">Out of 100</strong>
                </div>
              </div>
            </div>

            {/* 6 Pillar Breakdown */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {/* Pillar 1: Savings Rate */}
              <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 space-y-2">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-bold text-slate-800 dark:text-slate-200">1. Savings Rate</span>
                  <span className="font-bold text-sky-600">{financialHealth.savingsScore}/100</span>
                </div>
                <div className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                  <div className="h-full bg-sky-500 rounded-full" style={{ width: `${financialHealth.savingsScore}%` }} />
                </div>
                <p className="text-[11px] text-slate-500">
                  Current savings rate: <strong>{financialHealth.metrics.savingsRate}%</strong> (Target &gt; 20-30%)
                </p>
              </div>

              {/* Pillar 2: Debt Health */}
              <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 space-y-2">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-bold text-slate-800 dark:text-slate-200">2. Debt-to-Asset Health</span>
                  <span className="font-bold text-sky-600">{financialHealth.debtScore}/100</span>
                </div>
                <div className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                  <div className="h-full bg-sky-500 rounded-full" style={{ width: `${financialHealth.debtScore}%` }} />
                </div>
                <p className="text-[11px] text-slate-500">
                  Liabilities are <strong>{financialHealth.metrics.debtToAssetRatio}%</strong> of total assets
                </p>
              </div>

              {/* Pillar 3: Emergency Fund & Runway */}
              <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 space-y-2">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-bold text-slate-800 dark:text-slate-200">3. Emergency Reserve & Runway</span>
                  <span className="font-bold text-sky-600">{financialHealth.emergencyFundScore}/100</span>
                </div>
                <div className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                  <div className="h-full bg-sky-500 rounded-full" style={{ width: `${financialHealth.emergencyFundScore}%` }} />
                </div>
                <p className="text-[11px] text-slate-500">
                  Runway: <strong>{emergencyRunway.runwayMonths.toFixed(1)} months</strong> ({formatCurrency(emergencyRunway.liquidAssets, { symbol: settings.currencySymbol, compact: true })} cash vs {formatCurrency(emergencyRunway.trueMonthlyBurn, { symbol: settings.currencySymbol, compact: true })}/mo burn)
                </p>
              </div>

              {/* Pillar 4: EMI Burden */}
              <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 space-y-2">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-bold text-slate-800 dark:text-slate-200">4. EMI-to-Income Burden</span>
                  <span className="font-bold text-sky-600">{emiPillarScore}/100</span>
                </div>
                <div className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-sky-500 rounded-full"
                    style={{ width: `${emiPillarScore}%` }}
                  />
                </div>
                <p className="text-[11px] text-slate-500">
                  Monthly EMIs consume <strong>{financialHealth.metrics.emiToIncomeRatio}%</strong> of income
                </p>
              </div>

              {/* Pillar 5: Goal Progress */}
              <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 space-y-2">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-bold text-slate-800 dark:text-slate-200">5. Goals Velocity</span>
                  <span className="font-bold text-sky-600">{financialHealth.goalsScore}/100</span>
                </div>
                <div className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                  <div className="h-full bg-sky-500 rounded-full" style={{ width: `${financialHealth.goalsScore}%` }} />
                </div>
                <p className="text-[11px] text-slate-500">
                  Average milestone completion: <strong>{financialHealth.metrics.goalProgressAverage}%</strong>
                </p>
              </div>

              {/* Pillar 6: Investments */}
              <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 space-y-2">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-bold text-slate-800 dark:text-slate-200">6. Investment Allocation</span>
                  <span className="font-bold text-sky-600">{financialHealth.investmentScore}/100</span>
                </div>
                <div className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                  <div className="h-full bg-sky-500 rounded-full" style={{ width: `${financialHealth.investmentScore}%` }} />
                </div>
                <p className="text-[11px] text-slate-500">
                  Portfolio value: <strong>{formatCurrency(totalInvestmentValue, { symbol: settings.currencySymbol, compact: true })}</strong>
                </p>
              </div>
            </div>

            {/* Informational Recommendations (Section 19) */}
            <div className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 space-y-3">
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-2">
                <Info className="w-4 h-4 text-sky-500" />
                Informational Recommendations & Observations
              </h4>

              <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
                {financialHealth.metrics.emiToIncomeRatio > 35 && (
                  <p className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                    <span>
                      Your entered EMI obligations represent {financialHealth.metrics.emiToIncomeRatio}% of your entered
                      monthly income. Financial planners generally recommend keeping debt servicing below 35-40%.
                    </span>
                  </p>
                )}

                <p className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                  <span>
                    Your liquid cash ({formatCurrency(emergencyRunway.liquidAssets, { symbol: settings.currencySymbol })}) provides{' '}
                    <strong>{emergencyRunway.runwayMonths.toFixed(1)} months</strong> of complete survival runway against your true monthly burn ({formatCurrency(emergencyRunway.trueMonthlyBurn, { symbol: settings.currencySymbol })}/mo including living costs and debt EMIs).
                  </span>
                </p>

                {goals.length > 0 && (
                  <p className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-sky-500 shrink-0 mt-0.5" />
                    <span>
                      Across your {goals.length} active financial goals, an average of {financialHealth.metrics.goalProgressAverage}%
                      of the targeted capital has been accumulated.
                    </span>
                  </p>
                )}
              </div>

              <div className="pt-3 border-t border-slate-200/60 dark:border-slate-800 text-[11px] text-slate-400 italic">
                * Legal Disclaimer: WealthTrack is a personal finance tracking tool. Observations and scores are derived
                algorithmically from user-entered figures and must not be construed as registered financial or investment
                advice.
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ----------------- TAB 4: TAX REGIME COMPARATOR (Section 22) ----------------- */}
      {activeTab === 'tax' && <TaxRegimeComparator />}
      </div>
    </div>
  );
}

export default function ReportsPage() {
  return (
    <Suspense fallback={null}>
      <ReportsPageContent />
    </Suspense>
  );
}
