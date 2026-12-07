'use client';

import React, { useState } from 'react';
import dynamic from 'next/dynamic';
import { useFinance } from '@/lib/context/FinanceContext';
import { formatCurrency, formatPercent, formatDate } from '@/lib/formatters';
import { Loan } from '@/types';
import { calculateDebtFreedomForecast, calculateDebtPayoffStrategies } from '@/lib/calculations';
import {
  CreditCard,
  Plus,
  Calendar,
  CheckCircle2,
  Clock,
  Edit2,
  Trash2,
  Calculator,
  Sparkles,
  Zap,
} from 'lucide-react';

const LoanModal = dynamic(
  () => import('@/components/loans/LoanModal').then((m) => m.LoanModal),
  { ssr: false }
);
const LoanAmortizationModal = dynamic(
  () => import('@/components/loans/LoanAmortizationModal').then((m) => m.LoanAmortizationModal),
  { ssr: false }
);

export default function LoansPage() {
  const {
    loans,
    totalLoansOutstanding,
    totalMonthlyEmi,
    settings,
    addLoan,
    editLoan,
    payLoanEmi,
    removeLoan,
  } = useFinance();

  const currency = settings.currencySymbol || '₹';
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingLoan, setEditingLoan] = useState<Loan | null>(null);
  const [amortizationLoan, setAmortizationLoan] = useState<Loan | null>(null);
  const [extraMonthlyPrepayment, setExtraMonthlyPrepayment] = useState<number>(0);
  const [payoffStrategy, setPayoffStrategy] = useState<'avalanche' | 'snowball'>('avalanche');
  const [payingLoanId, setPayingLoanId] = useState<string | null>(null);

  const forecast = React.useMemo(
    () => calculateDebtFreedomForecast(loans, extraMonthlyPrepayment),
    [loans, extraMonthlyPrepayment]
  );

  const debtStrategies = React.useMemo(
    () => calculateDebtPayoffStrategies(loans),
    [loans]
  );

  // Aggregate metrics
  const totalEmisRemainingCount = loans.reduce((sum, l) => sum + l.emisRemaining, 0);
  const totalEstimatedRemainingAmount = loans.reduce((sum, l) => sum + l.monthlyEmi * l.emisRemaining, 0);
  const totalOriginalSanctioned = loans.reduce((sum, l) => sum + (l.originalAmount ?? l.outstandingAmount), 0);
  const totalRepaidAmount = Math.max(0, totalOriginalSanctioned - totalLoansOutstanding);
  const overallRepaidPercent = totalOriginalSanctioned > 0 ? (totalRepaidAmount / totalOriginalSanctioned) * 100 : 0;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
            Loan & Debt Tracker
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Monitor debt obligations, monthly EMI impact, and exact pending installments until debt freedom.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingLoan(null);
            setIsModalOpen(true);
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white shadow-sm shadow-amber-600/30 transition-all self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Add Loan Record</span>
        </button>
      </div>

      {/* Aggregate Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">Total Outstanding</span>
          <div className="text-2xl sm:text-3xl font-black text-rose-600 dark:text-rose-400 mt-1">
            {formatCurrency(totalLoansOutstanding, { symbol: settings.currencySymbol, compact: true })}
          </div>
          <span className="text-xs text-slate-400 mt-1 block">
            {formatCurrency(totalLoansOutstanding, { symbol: settings.currencySymbol })} remaining debt
          </span>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">Monthly EMI Burden</span>
          <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white mt-1">
            {formatCurrency(totalMonthlyEmi, { symbol: settings.currencySymbol, compact: true })}
          </div>
          <span className="text-xs text-slate-400 mt-1 block">
            {formatCurrency(totalMonthlyEmi, { symbol: settings.currencySymbol })}/month across {loans.length} loans
          </span>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">Total EMIs Pending</span>
          <div className="text-2xl sm:text-3xl font-black text-amber-600 dark:text-amber-400 mt-1">
            {totalEmisRemainingCount}
          </div>
          <span className="text-xs text-slate-400 mt-1 block">
            Estimated ~{formatCurrency(totalEstimatedRemainingAmount, { symbol: settings.currencySymbol, compact: true })} total cash outflow
          </span>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">Repaid Progress</span>
          <div className="text-2xl sm:text-3xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
            {formatPercent(overallRepaidPercent, 1)}
          </div>
          <span className="text-xs text-slate-400 mt-1 block">
            {formatCurrency(totalRepaidAmount, { symbol: settings.currencySymbol, compact: true })} paid off
          </span>
        </div>
      </div>

      {/* Debt Freedom & Prepayment Acceleration Forecaster Card */}
      {loans.length > 0 && (
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                <Clock className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-black text-slate-900 dark:text-white">
                    Debt Freedom Milestone & Prepayment Forecaster
                  </h3>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                    Target: {forecast.projectedDebtFreeDate}
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Portfolio-level debt payoff trajectory: shows when your final loan installment ends and how extra prepayments accelerate freedom.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-slate-500">Accelerate payoff:</span>
              {[
                { label: 'Baseline', val: 0 },
                { label: '+10% EMI', val: Math.round(totalMonthlyEmi * 0.1) },
                { label: `+${currency}5k`, val: 5000 },
                { label: `+${currency}10k`, val: 10000 },
              ].map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => setExtraMonthlyPrepayment(opt.val)}
                  className={`px-2.5 py-1 rounded-xl text-xs font-bold transition-all ${
                    extraMonthlyPrepayment === opt.val
                      ? 'bg-amber-600 text-white shadow-sm'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
              <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1">
                <span className="text-[11px] font-bold text-slate-400">+{currency}</span>
                <input
                  type="number"
                  min="0"
                  step="500"
                  aria-label="Custom extra prepayment per month"
                  value={extraMonthlyPrepayment || ''}
                  onChange={(e) => {
                    const parsed = parseFloat(e.target.value);
                    setExtraMonthlyPrepayment(Number.isFinite(parsed) && parsed >= 0 ? parsed : 0);
                  }}
                  placeholder="Custom"
                  className="w-20 bg-transparent text-xs font-bold text-slate-900 dark:text-white focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                Debt Free Date
              </span>
              <span className="text-base sm:text-lg font-black text-emerald-600 dark:text-emerald-400">
                {forecast.withPrepayment?.acceleratedDebtFreeDate || forecast.projectedDebtFreeDate}
              </span>
              <span className="text-[10px] text-slate-400 block mt-0.5">
                {forecast.withPrepayment ? `${forecast.withPrepayment.acceleratedMonths} mos remaining` : `${forecast.monthsToFreedom} mos remaining`}
              </span>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                Portfolio Interest Rate
              </span>
              <span className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                {forecast.weightedInterestRate.toFixed(1)}% p.a.
              </span>
              <span className="text-[10px] text-slate-400 block mt-0.5">
                Weighted average rate
              </span>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                Monthly Debt Outflow
              </span>
              <span className="text-base sm:text-lg font-black text-rose-600 dark:text-rose-400">
                {formatCurrency(totalMonthlyEmi + extraMonthlyPrepayment, { symbol: settings.currencySymbol })}
              </span>
              <span className="text-[10px] text-slate-400 block mt-0.5">
                {extraMonthlyPrepayment > 0 ? `Includes +${formatCurrency(extraMonthlyPrepayment, { symbol: settings.currencySymbol })} extra` : 'Mandatory monthly EMI'}
              </span>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                Active Obligations
              </span>
              <span className="text-base sm:text-lg font-black text-amber-600 dark:text-amber-400">
                {forecast.activeLoansCount} {forecast.activeLoansCount === 1 ? 'Loan' : 'Loans'}
              </span>
              <span className="text-[10px] text-slate-400 block mt-0.5">
                {formatCurrency(totalLoansOutstanding, { symbol: settings.currencySymbol, compact: true })} outstanding
              </span>
            </div>
          </div>

          {forecast.withPrepayment && forecast.withPrepayment.monthsSaved > 0 ? (
            <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-500/10 via-sky-500/5 to-transparent border border-emerald-200 dark:border-emerald-900/60 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <Zap className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-xs font-black text-slate-900 dark:text-white">
                    Prepayment Acceleration Active (+{formatCurrency(forecast.withPrepayment.extraMonthly, { symbol: settings.currencySymbol })}/mo)
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                    Shaves off <strong>{forecast.withPrepayment.monthsSaved} months</strong> of debt and saves approximately <strong>{formatCurrency(forecast.withPrepayment.estimatedInterestSaved, { symbol: settings.currencySymbol })}</strong> in future interest charges!
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setExtraMonthlyPrepayment(0)}
                className="text-[11px] font-bold text-slate-500 hover:text-slate-800 dark:hover:text-white underline shrink-0"
              >
                Reset
              </button>
            </div>
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400 flex items-start gap-1.5 pt-1">
              <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
              <span>
                Tip: Contributing just 1 extra EMI each year or prepaying high-interest personal loans first (Debt Avalanche) can significantly pull forward your debt-free milestone.
              </span>
            </p>
          )}

          {/* Payoff Priority Strategy (Avalanche vs. Snowball) */}
          {debtStrategies.avalanche.length > 0 && (
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-wider">
                    Payoff Priority Strategy
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {payoffStrategy === 'avalanche'
                      ? 'Avalanche: targets highest interest rate first to minimize total interest cost.'
                      : 'Snowball: targets smallest balance first for quick momentum and freed cashflow.'}
                  </p>
                </div>
                <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-[11px] font-bold self-start sm:self-auto">
                  <button
                    type="button"
                    aria-pressed={payoffStrategy === 'avalanche'}
                    onClick={() => setPayoffStrategy('avalanche')}
                    className={`px-3 py-1 rounded-lg transition-all ${
                      payoffStrategy === 'avalanche'
                        ? 'bg-white dark:bg-slate-900 text-amber-600 dark:text-amber-400 shadow-sm'
                        : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
                    }`}
                  >
                    Avalanche (Max Savings)
                  </button>
                  <button
                    type="button"
                    aria-pressed={payoffStrategy === 'snowball'}
                    onClick={() => setPayoffStrategy('snowball')}
                    className={`px-3 py-1 rounded-lg transition-all ${
                      payoffStrategy === 'snowball'
                        ? 'bg-white dark:bg-slate-900 text-sky-600 dark:text-sky-400 shadow-sm'
                        : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
                    }`}
                  >
                    Snowball (Quick Wins)
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {(payoffStrategy === 'avalanche' ? debtStrategies.avalanche : debtStrategies.snowball).map((item, idx) => (
                  <div
                    key={item.id}
                    className={`p-3 rounded-2xl border text-xs flex items-center justify-between gap-2 ${
                      idx === 0
                        ? 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/80'
                        : 'bg-slate-50 dark:bg-slate-800/40 border-slate-100 dark:border-slate-800'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className={`text-[10px] font-black px-1.5 py-0.5 rounded ${
                          idx === 0
                            ? 'bg-amber-600 text-white'
                            : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                        }`}>
                          #{idx + 1}
                        </span>
                        <span className="font-bold text-slate-900 dark:text-white truncate">{item.name}</span>
                      </div>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">
                        {item.interestRate.toFixed(1)}% p.a. • {item.emisRemaining} EMIs left
                      </span>
                    </div>
                    <span className="font-black text-rose-600 dark:text-rose-400 shrink-0">
                      {formatCurrency(item.outstandingAmount, { symbol: settings.currencySymbol, compact: true })}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Loans List / Empty State */}
      {loans.length === 0 ? (
        <div className="p-12 text-center rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950 flex items-center justify-center text-amber-600 dark:text-amber-400 mx-auto mb-3">
            <CreditCard className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white mb-1">No loan data</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto mb-4">
            Add a loan to track outstanding balance, interest obligations, and see how many EMIs are left until debt freedom.
          </p>
          <button
            type="button"
            onClick={() => {
              setEditingLoan(null);
              setIsModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>Add Your First Loan</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {loans.map((loan) => {
            const original = loan.originalAmount ?? loan.outstandingAmount;
            const repaidAmount = Math.max(0, original - loan.outstandingAmount);
            const repaidPercent = original > 0 ? (repaidAmount / original) * 100 : 0;
            const estimatedPayable = loan.monthlyEmi * loan.emisRemaining;
            const isPaying = payingLoanId === loan.id;

            return (
              <div
                key={loan.id}
                className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm hover:shadow-md transition-all flex flex-col justify-between space-y-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400">
                      {loan.type}
                    </span>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label={`Edit loan ${loan.name}`}
                        onClick={() => {
                          setEditingLoan(loan);
                          setIsModalOpen(true);
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                        title="Edit loan"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete loan ${loan.name}`}
                        onClick={() => {
                          if (confirm(`Remove loan "${loan.name}"?`)) {
                            removeLoan(loan.id);
                          }
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                        title="Delete loan"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <h3 className="text-base font-black text-slate-900 dark:text-white leading-snug">{loan.name}</h3>

                  {loan.notes && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">{loan.notes}</p>
                  )}
                </div>

                {/* Key Numbers Grid */}
                <div className="grid grid-cols-2 gap-3 pt-2 text-xs">
                  <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60">
                    <span className="text-slate-400 block text-[11px]">Outstanding</span>
                    <span className="text-base font-black text-rose-600 dark:text-rose-400">
                      {formatCurrency(loan.outstandingAmount, { symbol: settings.currencySymbol })}
                    </span>
                  </div>

                  <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60">
                    <span className="text-slate-400 block text-[11px]">Monthly EMI</span>
                    <span className="text-base font-black text-slate-900 dark:text-white">
                      {formatCurrency(loan.monthlyEmi, { symbol: settings.currencySymbol })}
                    </span>
                  </div>
                </div>

                {/* Mandatory EMIs Remaining Badge */}
                <div className="p-3.5 bg-amber-50 dark:bg-amber-950/40 rounded-2xl border border-amber-200 dark:border-amber-900/50 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                    <div>
                      <span className="text-xs font-black text-amber-900 dark:text-amber-200 block">
                        {loan.emisRemaining} EMIs remaining
                      </span>
                      <span className="text-[10px] text-amber-700 dark:text-amber-400">
                        Est. total: {formatCurrency(estimatedPayable, { symbol: settings.currencySymbol })}
                      </span>
                    </div>
                  </div>

                  {loan.emisRemaining === 0 || loan.outstandingAmount === 0 ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                      <CheckCircle2 className="w-3 h-3" /> Fully Repaid
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={isPaying}
                      onClick={async () => {
                        setPayingLoanId(loan.id);
                        try {
                          await payLoanEmi(loan.id);
                        } finally {
                          setPayingLoanId(null);
                        }
                      }}
                      className="px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold rounded-lg shadow-sm disabled:opacity-50"
                      title="Record that you paid this month's installment"
                    >
                      {isPaying ? 'Saving...' : 'Paid EMI'}
                    </button>
                  )}
                </div>

                {/* Repayment Progress */}
                <div className="space-y-1.5">
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-slate-500">Repaid Progress</span>
                    <span className="font-bold text-emerald-600 dark:text-emerald-400">
                      {formatPercent(repaidPercent, 1)} repaid
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 rounded-full transition-all duration-500"
                      style={{ width: `${Math.min(100, repaidPercent)}%` }}
                    />
                  </div>
                </div>

                {/* Next EMI Date and Interest */}
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex justify-between items-center text-xs text-slate-500">
                  <span>Rate: {(loan.interestRate ?? 0) > 0 ? `${loan.interestRate}% p.a.` : 'Not set'}</span>
                  {loan.emisRemaining === 0 || loan.outstandingAmount === 0 ? (
                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">Status: Loan Settled</span>
                  ) : loan.nextEmiDate ? (
                    <span className="flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-300">
                      <Calendar className="w-3.5 h-3.5 text-sky-500" />
                      Next: {formatDate(loan.nextEmiDate)}
                    </span>
                  ) : (
                    <span>Next: Active</span>
                  )}
                </div>

                {/* Amortization & Prepayment Simulator Trigger */}
                <button
                  type="button"
                  onClick={() => setAmortizationLoan(loan)}
                  className="w-full py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-indigo-500/50 hover:bg-indigo-50/50 dark:hover:bg-indigo-950/30 text-indigo-600 dark:text-indigo-400 text-xs font-bold flex items-center justify-center gap-1.5 transition-all"
                >
                  <Calculator className="w-3.5 h-3.5" />
                  <span>Amortization & Prepayment</span>
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Loan Modal */}
      <LoanModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingLoan(null);
        }}
        initialData={editingLoan}
        onSave={async (data) => {
          if (editingLoan) {
            await editLoan({ ...editingLoan, ...data });
          } else {
            await addLoan(data);
          }
        }}
      />

      {/* Loan Amortization & Prepayment Modal */}
      <LoanAmortizationModal
        isOpen={Boolean(amortizationLoan)}
        onClose={() => setAmortizationLoan(null)}
        loan={amortizationLoan}
      />
    </div>
  );
}
