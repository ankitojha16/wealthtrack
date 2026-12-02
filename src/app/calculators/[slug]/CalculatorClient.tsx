'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { CalculatorMeta, LearnArticle } from '@/types';
import * as calcEngine from '@/lib/calculations';
import { formatCurrency } from '@/lib/formatters';
import { useFinance } from '@/lib/context/FinanceContext';
import {
  HelpCircle,
  BookOpen,
  ArrowRight,
  Sparkles,
  ChevronDown,
  ChevronUp,
  CreditCard,
  Layers,
} from 'lucide-react';

interface Props {
  calc: CalculatorMeta;
  relatedCalcs: CalculatorMeta[];
  relatedArticles: LearnArticle[];
}

export default function CalculatorClient({ calc, relatedCalcs, relatedArticles }: Props) {
  const { settings } = useFinance();
  const currency = settings.currencySymbol || '₹';
  const fmt = (value: number) => formatCurrency(value, { symbol: currency });

  // 1. EMI
  const [emiPrincipal, setEmiPrincipal] = useState(1000000);
  const [emiRate, setEmiRate] = useState(8.5);
  const [emiTenureYears, setEmiTenureYears] = useState(10);

  // 2. SIP
  const [sipMonthly, setSipMonthly] = useState(10000);
  const [sipRate, setSipRate] = useState(12);
  const [sipYears, setSipYears] = useState(10);

  // 3. Lumpsum
  const [lumpAmount, setLumpAmount] = useState(500000);
  const [lumpRate, setLumpRate] = useState(12);
  const [lumpYears, setLumpYears] = useState(10);

  // 4. Compound Interest
  const [ciPrincipal, setCiPrincipal] = useState(200000);
  const [ciRate, setCiRate] = useState(8);
  const [ciYears, setCiYears] = useState(5);
  const [ciFreq, setCiFreq] = useState<1 | 2 | 4 | 12>(4);

  // 5. Simple Interest
  const [siPrincipal, setSiPrincipal] = useState(100000);
  const [siRate, setSiRate] = useState(7.5);
  const [siYears, setSiYears] = useState(3);

  // 6. FD
  const [fdPrincipal, setFdPrincipal] = useState(300000);
  const [fdRate, setFdRate] = useState(7.25);
  const [fdYears, setFdYears] = useState(3);

  // 7. SWP
  const [swpCorpus, setSwpCorpus] = useState(1000000);
  const [swpAmount, setSwpAmount] = useState(15000);
  const [swpRate, setSwpRate] = useState(8);
  const [swpYears, setSwpYears] = useState(5);

  // 8. RD
  const [rdMonthly, setRdMonthly] = useState(5000);
  const [rdRate, setRdRate] = useState(7.0);
  const [rdMonths, setRdMonths] = useState(24);

  // 9. PPF
  const [ppfDeposit, setPpfDeposit] = useState(150000);
  const [ppfYears, setPpfYears] = useState(15);
  const [ppfRate, setPpfRate] = useState(7.1);

  // 10. CAGR
  const [cagrStart, setCagrStart] = useState(200000);
  const [cagrEnd, setCagrEnd] = useState(550000);
  const [cagrYears, setCagrYears] = useState(6);

  // 11. Inflation
  const [infAmount, setInfAmount] = useState(50000);
  const [infRate, setInfRate] = useState(6.5);
  const [infYears, setInfYears] = useState(10);

  // 12. Loan Prepayment
  const [prepPrincipal, setPrepPrincipal] = useState(3000000);
  const [prepRate, setPrepRate] = useState(8.5);
  const [prepTenure, setPrepTenure] = useState(240);
  const [prepAmount, setPrepAmount] = useState(200000);
  const [prepMonth, setPrepMonth] = useState(12);

  // 13. Savings Goal
  const [savTarget, setSavTarget] = useState(1500000);
  const [savCurrent, setSavCurrent] = useState(200000);
  const [savRate, setSavRate] = useState(8);
  const [savYears, setSavYears] = useState(5);

  // 14. Emergency Fund
  const [emgExpenses, setEmgExpenses] = useState(45000);
  const [emgMonths, setEmgMonths] = useState(6);

  // 15. Net Worth
  const [nwAssets, setNwAssets] = useState(2500000);
  const [nwDebts, setNwDebts] = useState(800000);

  // 16. 50/30/20
  const [bIncome, setBIncome] = useState(80000);

  // 17. Percentage
  const [pctValA, setPctValA] = useState(15);
  const [pctValB, setPctValB] = useState(2500);
  const [pctMode, setPctMode] = useState<'percent_of' | 'is_what_percent' | 'percent_change'>('percent_of');

  // 18. Discount
  const [discPrice, setDiscPrice] = useState(4999);
  const [discPct, setDiscPct] = useState(25);
  const [discTax, setDiscTax] = useState(0);

  // 19. GST
  const [gstAmount, setGstAmount] = useState(10000);
  const [gstRate, setGstRate] = useState(18);
  const [gstInclusive, setGstInclusive] = useState(false);

  // 20. XIRR
  const [xirrFlows, setXirrFlows] = useState<string>('-100000, 2024-01-01\n-50000, 2024-06-01\n185000, 2026-01-01');

  const xirrComputed = useMemo(() => {
    const parsed: { amount: number; date: string }[] = [];
    for (const rawLine of xirrFlows.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line) continue;
      const parts = line.split(/[,\s]+/).filter(Boolean);
      if (parts.length < 2) continue;
      const amt = Number(parts[0].replace(/,/g, ''));
      const dateStr = parts[1];
      if (Number.isFinite(amt) && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
        parsed.push({ amount: amt, date: dateStr });
      }
    }
    const res = calcEngine.calculateXIRR(parsed);
    const totalOutflow = parsed.filter((f) => f.amount < 0).reduce((s, f) => s + Math.abs(f.amount), 0);
    const totalInflow = parsed.filter((f) => f.amount > 0).reduce((s, f) => s + f.amount, 0);
    return { parsed, res, totalOutflow, totalInflow };
  }, [xirrFlows]);

  // FAQ open/close state
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  // Render specific inputs and computed results based on calc.slug
  const renderCalculatorEngine = () => {
    switch (calc.slug) {
      case 'emi': {
        const res = calcEngine.calculateEMI(emiPrincipal, emiRate, emiTenureYears * 12);
        const totalPayable = res.totalPayment || (emiPrincipal + res.totalInterest);
        const principalPct = totalPayable > 0 ? (emiPrincipal / totalPayable) * 100 : 0;
        const interestPct = totalPayable > 0 ? (res.totalInterest / totalPayable) * 100 : 0;

        const loanPresets = [
          { label: 'Home Loan', amount: 5000000, rate: 8.5, tenure: 20 },
          { label: 'Car Loan', amount: 1000000, rate: 9.2, tenure: 5 },
          { label: 'Personal Loan', amount: 300000, rate: 12.0, tenure: 3 },
          { label: 'Education Loan', amount: 1500000, rate: 10.0, tenure: 7 },
        ];

        return (
          <div className="space-y-6">
            {/* Quick Loan Presets */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 shrink-0">
                Loan Presets:
              </span>
              {loanPresets.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setEmiPrincipal(preset.amount);
                    setEmiRate(preset.rate);
                    setEmiTenureYears(preset.tenure);
                  }}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-sky-50 dark:hover:bg-sky-950/40 hover:border-sky-300 dark:hover:border-sky-800 text-slate-700 dark:text-slate-300 transition-all shrink-0"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-6 space-y-5">
                <div>
                  <div className="flex justify-between items-center text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    <span>Loan Principal Amount</span>
                    <input
                      type="number"
                      min="10000"
                      max="100000000"
                      step="10000"
                      value={emiPrincipal}
                      onChange={(e) => setEmiPrincipal(Math.max(0, Number(e.target.value)))}
                      className="w-28 px-2 py-1 text-xs font-black text-right rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sky-600 dark:text-sky-400"
                    />
                  </div>
                  <input
                    type="range"
                    min="50000"
                    max="20000000"
                    step="50000"
                    value={emiPrincipal}
                    onChange={(e) => setEmiPrincipal(Number(e.target.value))}
                    className="w-full accent-sky-600"
                  />
                  <div className="flex justify-between text-[10px] text-slate-400 mt-0.5">
                    <span>{fmt(50000)}</span>
                    <span>{fmt(20000000)}</span>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between items-center text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    <span>Interest Rate (% p.a.)</span>
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        min="1"
                        max="40"
                        step="0.1"
                        value={emiRate}
                        onChange={(e) => setEmiRate(Math.max(0.1, Number(e.target.value)))}
                        className="w-16 px-2 py-1 text-xs font-black text-right rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sky-600 dark:text-sky-400"
                      />
                      <span className="text-xs font-bold text-slate-400">%</span>
                    </div>
                  </div>
                  <input
                    type="range"
                    min="5"
                    max="25"
                    step="0.1"
                    value={emiRate}
                    onChange={(e) => setEmiRate(Number(e.target.value))}
                    className="w-full accent-sky-600"
                  />
                  <div className="flex justify-between text-[10px] text-slate-400 mt-0.5">
                    <span>5%</span>
                    <span>25%</span>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between items-center text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    <span>Loan Tenure</span>
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        min="1"
                        max="35"
                        step="1"
                        value={emiTenureYears}
                        onChange={(e) => setEmiTenureYears(Math.max(1, Number(e.target.value)))}
                        className="w-16 px-2 py-1 text-xs font-black text-right rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sky-600 dark:text-sky-400"
                      />
                      <span className="text-xs font-bold text-slate-400">Yrs</span>
                    </div>
                  </div>
                  <input
                    type="range"
                    min="1"
                    max="30"
                    step="1"
                    value={emiTenureYears}
                    onChange={(e) => setEmiTenureYears(Number(e.target.value))}
                    className="w-full accent-sky-600"
                  />
                  <div className="flex justify-between text-[10px] text-slate-400 mt-0.5">
                    <span>1 Year</span>
                    <span>30 Years ({emiTenureYears * 12} Months)</span>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6 p-6 rounded-3xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 flex flex-col justify-between space-y-4">
                <div className="space-y-4">
                  <div className="text-center p-4 rounded-2xl bg-white dark:bg-slate-900 shadow-sm border border-slate-100 dark:border-slate-800">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block">Monthly Loan EMI</span>
                    <span className="text-3xl sm:text-4xl font-black text-sky-600 dark:text-sky-400 mt-1 block">
                      {fmt(res.monthlyEmi)}
                    </span>
                    <span className="text-[11px] text-slate-400 block mt-1">
                      For {emiTenureYears * 12} monthly installments
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="p-3 bg-white dark:bg-slate-900 rounded-xl">
                      <span className="text-slate-400 block">Principal</span>
                      <span className="font-bold text-slate-800 dark:text-slate-200">{fmt(emiPrincipal)}</span>
                      <span className="text-[10px] text-slate-400 block mt-0.5">({principalPct.toFixed(0)}% of total)</span>
                    </div>
                    <div className="p-3 bg-white dark:bg-slate-900 rounded-xl">
                      <span className="text-slate-400 block">Total Interest</span>
                      <span className="font-bold text-rose-600 dark:text-rose-400">{fmt(res.totalInterest)}</span>
                      <span className="text-[10px] text-slate-400 block mt-0.5">({interestPct.toFixed(0)}% of total)</span>
                    </div>
                  </div>

                  <div className="p-3 bg-white dark:bg-slate-900 rounded-xl flex justify-between items-center text-xs">
                    <span className="font-semibold text-slate-600 dark:text-slate-400">Total Amount Payable</span>
                    <span className="font-black text-slate-900 dark:text-white">{fmt(res.totalPayment)}</span>
                  </div>

                  {/* Ratio bar */}
                  <div className="space-y-1">
                    <div className="w-full h-2.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden flex">
                      <div style={{ width: `${principalPct}%` }} className="h-full bg-sky-500" title="Principal" />
                      <div style={{ width: `${interestPct}%` }} className="h-full bg-rose-500" title="Interest" />
                    </div>
                    <div className="flex justify-between text-[10px] font-semibold text-slate-400">
                      <span className="flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full bg-sky-500 inline-block" /> Principal ({principalPct.toFixed(0)}%)
                      </span>
                      <span className="flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full bg-rose-500 inline-block" /> Interest ({interestPct.toFixed(0)}%)
                      </span>
                    </div>
                  </div>

                  {/* Quick links to Loan Manager and Prepayment Calculator */}
                  <div className="pt-2 border-t border-slate-200/60 dark:border-slate-800 flex items-center justify-between text-xs">
                    <Link
                      href="/calculators/loan-prepayment"
                      className="text-sky-600 dark:text-sky-400 font-bold hover:underline inline-flex items-center gap-1 text-[11px]"
                    >
                      <span>Prepayment Calculator</span>
                      <ArrowRight className="w-3 h-3" />
                    </Link>
                    <Link
                      href="/loans"
                      className="text-amber-600 dark:text-amber-400 font-bold hover:underline inline-flex items-center gap-1 text-[11px]"
                    >
                      <CreditCard className="w-3 h-3" />
                      <span>Open Loan Tracker</span>
                    </Link>
                  </div>
                </div>
              </div>
            </div>

            {/* Amortization Schedule Preview */}
            {res.breakdown && res.breakdown.length > 0 && (
              <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-sky-500" />
                    <span>Amortization Schedule (First 12 Months Preview)</span>
                  </h4>
                  <span className="text-[11px] text-slate-400">
                    Total {emiTenureYears * 12} Installments
                  </span>
                </div>

                <div className="border border-slate-100 dark:border-slate-800 rounded-2xl overflow-hidden max-h-56 overflow-y-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 font-bold sticky top-0">
                      <tr>
                        <th className="p-2.5">Month #</th>
                        <th className="p-2.5">EMI</th>
                        <th className="p-2.5 text-emerald-600 dark:text-emerald-400">Principal</th>
                        <th className="p-2.5 text-amber-600 dark:text-amber-400">Interest</th>
                        <th className="p-2.5 text-right">Remaining Balance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
                      {res.breakdown.slice(0, 12).map((row) => (
                        <tr key={row.month} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                          <td className="p-2.5 font-bold text-slate-600 dark:text-slate-400">
                            Month {row.month}
                          </td>
                          <td className="p-2.5 font-bold text-slate-900 dark:text-white">
                            {fmt(res.monthlyEmi)}
                          </td>
                          <td className="p-2.5 font-semibold text-emerald-600 dark:text-emerald-400">
                            {fmt(row.principal)}
                          </td>
                          <td className="p-2.5 font-semibold text-amber-600 dark:text-amber-400">
                            {fmt(row.interest)}
                          </td>
                          <td className="p-2.5 text-right font-bold text-slate-800 dark:text-slate-200">
                            {fmt(row.balance)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        );
      }

      case 'sip': {
        const res = calcEngine.calculateSIP(sipMonthly, sipRate, sipYears);
        return (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-6 space-y-5">
              <div>
                <div className="flex justify-between text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  <span>Monthly SIP Installment</span>
                  <span className="text-sky-600 font-black">{fmt(sipMonthly)}</span>
                </div>
                <input
                  type="range"
                  min="500"
                  max="200000"
                  step="500"
                  value={sipMonthly}
                  onChange={(e) => setSipMonthly(Number(e.target.value))}
                  className="w-full accent-sky-600"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  <span>Expected Return Rate (% p.a.)</span>
                  <span className="text-sky-600 font-black">{sipRate}%</span>
                </div>
                <input
                  type="range"
                  min="1"
                  max="30"
                  step="0.5"
                  value={sipRate}
                  onChange={(e) => setSipRate(Number(e.target.value))}
                  className="w-full accent-sky-600"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  <span>Time Horizon (Years)</span>
                  <span className="text-sky-600 font-black">{sipYears} Years</span>
                </div>
                <input
                  type="range"
                  min="1"
                  max="40"
                  step="1"
                  value={sipYears}
                  onChange={(e) => setSipYears(Number(e.target.value))}
                  className="w-full accent-sky-600"
                />
              </div>
            </div>

            <div className="lg:col-span-6 p-6 rounded-3xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 flex flex-col justify-between space-y-4">
              <div className="space-y-4">
                <div className="text-center p-4 rounded-2xl bg-white dark:bg-slate-900 shadow-sm border border-slate-100 dark:border-slate-800">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block">Estimated Maturity Value</span>
                  <span className="text-3xl sm:text-4xl font-black text-emerald-600 dark:text-emerald-400 mt-1 block">
                    {fmt(res.totalValue)}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-3 bg-white dark:bg-slate-900 rounded-xl">
                    <span className="text-slate-400 block">Total Invested</span>
                    <span className="font-bold text-slate-800 dark:text-slate-200">{fmt(res.totalInvested)}</span>
                  </div>
                  <div className="p-3 bg-white dark:bg-slate-900 rounded-xl">
                    <span className="text-slate-400 block">Wealth Gain</span>
                    <span className="font-bold text-emerald-600 dark:text-emerald-400">+{fmt(res.estimatedReturns)}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      }

      case 'swp': {
        const res = calcEngine.calculateSWP({
          initialCorpus: swpCorpus,
          monthlyWithdrawal: swpAmount,
          annualRate: swpRate,
          years: swpYears,
        });

        return (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-6 space-y-5">
              <div>
                <div className="flex justify-between text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  <span>Initial Corpus</span>
                  <span className="text-sky-600 font-black">{fmt(swpCorpus)}</span>
                </div>
                <input
                  type="range"
                  min="100000"
                  max="20000000"
                  step="50000"
                  value={swpCorpus}
                  onChange={(e) => setSwpCorpus(Number(e.target.value))}
                  className="w-full accent-sky-600"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  <span>Monthly Withdrawal</span>
                  <span className="text-sky-600 font-black">{fmt(swpAmount)}</span>
                </div>
                <input
                  type="range"
                  min="2000"
                  max="200000"
                  step="1000"
                  value={swpAmount}
                  onChange={(e) => setSwpAmount(Number(e.target.value))}
                  className="w-full accent-sky-600"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  <span>Expected Return Rate (% p.a.)</span>
                  <span className="text-sky-600 font-black">{swpRate}%</span>
                </div>
                <input
                  type="range"
                  min="1"
                  max="20"
                  step="0.5"
                  value={swpRate}
                  onChange={(e) => setSwpRate(Number(e.target.value))}
                  className="w-full accent-sky-600"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  <span>Plan Duration (Years)</span>
                  <span className="text-sky-600 font-black">{swpYears} Years</span>
                </div>
                <input
                  type="range"
                  min="1"
                  max="30"
                  step="1"
                  value={swpYears}
                  onChange={(e) => setSwpYears(Number(e.target.value))}
                  className="w-full accent-sky-600"
                />
              </div>
            </div>

            <div className="lg:col-span-6 p-6 rounded-3xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 flex flex-col justify-between space-y-4">
              <div className="space-y-4">
                <div className="text-center p-4 rounded-2xl bg-white dark:bg-slate-900 shadow-sm border border-slate-100 dark:border-slate-800">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block">Estimated Remaining Corpus</span>
                  <span className="text-3xl sm:text-4xl font-black text-emerald-600 dark:text-emerald-400 mt-1 block">
                    {fmt(res.remainingValue)}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-3 bg-white dark:bg-slate-900 rounded-xl">
                    <span className="text-slate-400 block">Total Withdrawn</span>
                    <span className="font-bold text-slate-800 dark:text-slate-200">{fmt(res.totalWithdrawn)}</span>
                  </div>
                  <div className="p-3 bg-white dark:bg-slate-900 rounded-xl">
                    <span className="text-slate-400 block">Interest Earned</span>
                    <span className="font-bold text-emerald-600 dark:text-emerald-400">+{fmt(res.totalInterest)}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      }

      case 'cagr': {
        const res = calcEngine.calculateCAGR(cagrStart, cagrEnd, cagrYears);
        return (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-6 space-y-4 text-xs font-bold">
              <div>
                <label htmlFor="cagr-start" className="block mb-1 text-slate-700 dark:text-slate-300">Initial Beginning Value ({currency})</label>
                <input
                  id="cagr-start"
                  type="number"
                  min="1"
                  value={cagrStart}
                  onChange={(e) => setCagrStart(Math.max(0, Number(e.target.value)))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                />
              </div>
              <div>
                <label htmlFor="cagr-end" className="block mb-1 text-slate-700 dark:text-slate-300">Final Terminal Value ({currency})</label>
                <input
                  id="cagr-end"
                  type="number"
                  min="1"
                  value={cagrEnd}
                  onChange={(e) => setCagrEnd(Math.max(0, Number(e.target.value)))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                />
              </div>
              <div>
                <label htmlFor="cagr-years" className="block mb-1 text-slate-700 dark:text-slate-300">Time Duration (Years)</label>
                <input
                  id="cagr-years"
                  type="number"
                  min="0.1"
                  step="0.5"
                  value={cagrYears}
                  onChange={(e) => setCagrYears(Math.max(0.1, Number(e.target.value)))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                />
              </div>
            </div>

            <div className="lg:col-span-6 p-6 rounded-3xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 flex flex-col justify-center text-center space-y-3">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Compound Annual Growth Rate</span>
              <span className="text-4xl font-black text-sky-600 dark:text-sky-400">{res.cagr}%</span>
              <span className="text-xs text-slate-500">
                Absolute Gain: {fmt(res.absoluteGain)} ({res.absoluteReturnPercent}%)
              </span>
            </div>
          </div>
        );
      }

      case 'lumpsum': {
        const res = calcEngine.calculateLumpsum(lumpAmount, lumpRate, lumpYears);
        return (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-6 space-y-4 text-xs font-bold">
              <div>
                <label htmlFor="lump-amount" className="block mb-1 text-slate-700 dark:text-slate-300">Investment Amount ({currency})</label>
                <input
                  id="lump-amount"
                  type="number"
                  min="0"
                  value={lumpAmount}
                  onChange={(e) => setLumpAmount(Math.max(0, Number(e.target.value)))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                />
              </div>
              <div>
                <label htmlFor="lump-rate" className="block mb-1 text-slate-700 dark:text-slate-300">Expected Annual Return (%)</label>
                <input
                  id="lump-rate"
                  type="number"
                  step="0.5"
                  value={lumpRate}
                  onChange={(e) => setLumpRate(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                />
              </div>
              <div>
                <label htmlFor="lump-years" className="block mb-1 text-slate-700 dark:text-slate-300">Duration (Years)</label>
                <input
                  id="lump-years"
                  type="number"
                  min="0.5"
                  step="0.5"
                  value={lumpYears}
                  onChange={(e) => setLumpYears(Math.max(0.5, Number(e.target.value)))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                />
              </div>
            </div>
            <div className="lg:col-span-6 p-6 rounded-3xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 flex flex-col justify-center space-y-4 text-center">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Projected Value</span>
              <span className="text-4xl font-black text-emerald-600 dark:text-emerald-400 block">{fmt(res.totalValue)}</span>
              <div className="grid grid-cols-2 gap-3 text-xs pt-2">
                <div className="p-3 bg-white dark:bg-slate-900 rounded-xl">
                  <span className="text-slate-400 block">Invested</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">{fmt(res.totalInvested)}</span>
                </div>
                <div className="p-3 bg-white dark:bg-slate-900 rounded-xl">
                  <span className="text-slate-400 block">Estimated Returns</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">+{fmt(res.estimatedReturns)}</span>
                </div>
              </div>
            </div>
          </div>
        );
      }

      case 'compound-interest': {
        const res = calcEngine.calculateCompoundInterest(ciPrincipal, ciRate, ciYears, ciFreq);
        return (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-6 space-y-4 text-xs font-bold">
              <div>
                <label htmlFor="ci-principal" className="block mb-1 text-slate-700 dark:text-slate-300">Principal Amount ({currency})</label>
                <input id="ci-principal" type="number" min="0" value={ciPrincipal} onChange={(e) => setCiPrincipal(Math.max(0, Number(e.target.value)))} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900" />
              </div>
              <div>
                <label htmlFor="ci-rate" className="block mb-1 text-slate-700 dark:text-slate-300">Annual Interest Rate (%)</label>
                <input id="ci-rate" type="number" min="0" step="0.25" value={ciRate} onChange={(e) => setCiRate(Math.max(0, Number(e.target.value)))} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ci-years" className="block mb-1 text-slate-700 dark:text-slate-300">Years</label>
                  <input id="ci-years" type="number" min="0.5" step="0.5" value={ciYears} onChange={(e) => setCiYears(Math.max(0.5, Number(e.target.value)))} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900" />
                </div>
                <div>
                  <label htmlFor="ci-freq" className="block mb-1 text-slate-700 dark:text-slate-300">Compounding</label>
                  <select id="ci-freq" value={ciFreq} onChange={(e) => setCiFreq(Number(e.target.value) as 1 | 2 | 4 | 12)} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                    <option value={1}>Annually (1x)</option>
                    <option value={2}>Half-Yearly (2x)</option>
                    <option value={4}>Quarterly (4x)</option>
                    <option value={12}>Monthly (12x)</option>
                  </select>
                </div>
              </div>
            </div>
            <div className="lg:col-span-6 p-6 rounded-3xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 flex flex-col justify-center space-y-4 text-center">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Future Maturity Value</span>
              <span className="text-4xl font-black text-sky-600 dark:text-sky-400 block">{fmt(res.futureValue)}</span>
              <div className="grid grid-cols-2 gap-3 text-xs pt-2">
                <div className="p-3 bg-white dark:bg-slate-900 rounded-xl">
                  <span className="text-slate-400 block">Principal</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">{fmt(res.totalInvested)}</span>
                </div>
                <div className="p-3 bg-white dark:bg-slate-900 rounded-xl">
                  <span className="text-slate-400 block">Compound Interest</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">+{fmt(res.totalInterest)}</span>
                </div>
              </div>
            </div>
          </div>
        );
      }

      case 'simple-interest': {
        const res = calcEngine.calculateSimpleInterest(siPrincipal, siRate, siYears);
        return (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-6 space-y-4 text-xs font-bold">
              <div>
                <label htmlFor="si-principal" className="block mb-1 text-slate-700 dark:text-slate-300">Principal Amount ({currency})</label>
                <input id="si-principal" type="number" min="0" value={siPrincipal} onChange={(e) => setSiPrincipal(Math.max(0, Number(e.target.value)))} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900" />
              </div>
              <div>
                <label htmlFor="si-rate" className="block mb-1 text-slate-700 dark:text-slate-300">Annual Interest Rate (%)</label>
                <input id="si-rate" type="number" min="0" step="0.25" value={siRate} onChange={(e) => setSiRate(Math.max(0, Number(e.target.value)))} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900" />
              </div>
              <div>
                <label htmlFor="si-years" className="block mb-1 text-slate-700 dark:text-slate-300">Duration (Years)</label>
                <input id="si-years" type="number" min="0.5" step="0.5" value={siYears} onChange={(e) => setSiYears(Math.max(0.5, Number(e.target.value)))} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900" />
              </div>
            </div>
            <div className="lg:col-span-6 p-6 rounded-3xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 flex flex-col justify-center space-y-4 text-center">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Total Maturity Amount</span>
              <span className="text-4xl font-black text-sky-600 dark:text-sky-400 block">{fmt(res.totalAmount)}</span>
              <div className="grid grid-cols-2 gap-3 text-xs pt-2">
                <div className="p-3 bg-white dark:bg-slate-900 rounded-xl">
                  <span className="text-slate-400 block">Principal</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">{fmt(res.totalInvested)}</span>
                </div>
                <div className="p-3 bg-white dark:bg-slate-900 rounded-xl">
                  <span className="text-slate-400 block">Simple Interest</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">+{fmt(res.simpleInterest)}</span>
                </div>
              </div>
            </div>
          </div>
        );
      }

      case 'fd': {
        const res = calcEngine.calculateFD(fdPrincipal, fdRate, fdYears);
        return (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-6 space-y-4 text-xs font-bold">
              <div>
                <label htmlFor="fd-principal" className="block mb-1 text-slate-700 dark:text-slate-300">Deposit Principal ({currency})</label>
                <input id="fd-principal" type="number" min="0" value={fdPrincipal} onChange={(e) => setFdPrincipal(Math.max(0, Number(e.target.value)))} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900" />
              </div>
              <div>
                <label htmlFor="fd-rate" className="block mb-1 text-slate-700 dark:text-slate-300">Annual Interest Rate (%)</label>
                <input id="fd-rate" type="number" min="0" step="0.25" value={fdRate} onChange={(e) => setFdRate(Math.max(0, Number(e.target.value)))} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900" />
              </div>
              <div>
                <label htmlFor="fd-years" className="block mb-1 text-slate-700 dark:text-slate-300">Tenure (Years)</label>
                <input id="fd-years" type="number" min="0.5" step="0.5" value={fdYears} onChange={(e) => setFdYears(Math.max(0.5, Number(e.target.value)))} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900" />
              </div>
            </div>
            <div className="lg:col-span-6 p-6 rounded-3xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 flex flex-col justify-center space-y-4 text-center">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">FD Maturity Proceeds</span>
              <span className="text-4xl font-black text-sky-600 dark:text-sky-400 block">{fmt(res.maturityValue)}</span>
              <div className="grid grid-cols-2 gap-3 text-xs pt-2">
                <div className="p-3 bg-white dark:bg-slate-900 rounded-xl">
                  <span className="text-slate-400 block">Deposited</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">{fmt(res.investedAmount)}</span>
                </div>
                <div className="p-3 bg-white dark:bg-slate-900 rounded-xl">
                  <span className="text-slate-400 block">Interest Earned</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">+{fmt(res.totalInterest)}</span>
                </div>
              </div>
            </div>
          </div>
        );
      }

      case 'rd': {
        const res = calcEngine.calculateRD(rdMonthly, rdRate, rdMonths);
        return (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-6 space-y-4 text-xs font-bold">
              <div>
                <label htmlFor="rd-monthly" className="block mb-1 text-slate-700 dark:text-slate-300">Monthly Deposit ({currency})</label>
                <input id="rd-monthly" type="number" min="100" step="500" value={rdMonthly} onChange={(e) => setRdMonthly(Math.max(0, Number(e.target.value)))} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900" />
              </div>
              <div>
                <label htmlFor="rd-rate" className="block mb-1 text-slate-700 dark:text-slate-300">Annual Interest Rate (%)</label>
                <input id="rd-rate" type="number" min="0" step="0.25" value={rdRate} onChange={(e) => setRdRate(Math.max(0, Number(e.target.value)))} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900" />
              </div>
              <div>
                <label htmlFor="rd-months" className="block mb-1 text-slate-700 dark:text-slate-300">Tenure (Months)</label>
                <input id="rd-months" type="number" min="3" max="120" step="3" value={rdMonths} onChange={(e) => setRdMonths(Math.max(1, Number(e.target.value)))} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900" />
              </div>
            </div>
            <div className="lg:col-span-6 p-6 rounded-3xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 flex flex-col justify-center space-y-4 text-center">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">RD Maturity Value</span>
              <span className="text-4xl font-black text-sky-600 dark:text-sky-400 block">{fmt(res.maturityValue)}</span>
              <div className="grid grid-cols-2 gap-3 text-xs pt-2">
                <div className="p-3 bg-white dark:bg-slate-900 rounded-xl">
                  <span className="text-slate-400 block">Total Deposited</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">{fmt(res.totalInvested)}</span>
                </div>
                <div className="p-3 bg-white dark:bg-slate-900 rounded-xl">
                  <span className="text-slate-400 block">Interest Earned</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">+{fmt(res.totalInterest)}</span>
                </div>
              </div>
            </div>
          </div>
        );
      }

      case 'ppf': {
        const res = calcEngine.calculatePPF(ppfDeposit, ppfYears, ppfRate);
        return (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-6 space-y-4 text-xs font-bold">
              <div>
                <label htmlFor="ppf-deposit" className="block mb-1 text-slate-700 dark:text-slate-300">Annual Contribution ({currency}, max 1,50,000)</label>
                <input id="ppf-deposit" type="number" min="500" max="150000" step="5000" value={ppfDeposit} onChange={(e) => setPpfDeposit(Math.max(500, Math.min(150000, Number(e.target.value))))} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ppf-years" className="block mb-1 text-slate-700 dark:text-slate-300">Duration (Years)</label>
                  <input id="ppf-years" type="number" min="15" max="50" step="5" value={ppfYears} onChange={(e) => setPpfYears(Math.max(1, Number(e.target.value)))} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900" />
                </div>
                <div>
                  <label htmlFor="ppf-rate" className="block mb-1 text-slate-700 dark:text-slate-300">Interest Rate (% p.a.)</label>
                  <input id="ppf-rate" type="number" min="1" max="15" step="0.1" value={ppfRate} onChange={(e) => setPpfRate(Math.max(0, Number(e.target.value)))} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900" />
                </div>
              </div>
              <p className="text-[11px] font-medium text-slate-400">PPF qualifies for tax-free compounding with a minimum 15-year lock-in (extendable in 5-year blocks).</p>
            </div>
            <div className="lg:col-span-6 p-6 rounded-3xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 flex flex-col justify-center space-y-4 text-center">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Tax-Free Maturity Value</span>
              <span className="text-4xl font-black text-emerald-600 dark:text-emerald-400 block">{fmt(res.maturityValue)}</span>
              <div className="grid grid-cols-2 gap-3 text-xs pt-2">
                <div className="p-3 bg-white dark:bg-slate-900 rounded-xl">
                  <span className="text-slate-400 block">Total Deposited</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">{fmt(res.totalInvested)}</span>
                </div>
                <div className="p-3 bg-white dark:bg-slate-900 rounded-xl">
                  <span className="text-slate-400 block">Interest Earned</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">+{fmt(res.totalInterest)}</span>
                </div>
              </div>
            </div>
          </div>
        );
      }

      case 'inflation': {
        const res = calcEngine.calculateInflation(infAmount, infRate, infYears);
        return (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-6 space-y-4 text-xs font-bold">
              <div>
                <label htmlFor="inf-amount" className="block mb-1 text-slate-700 dark:text-slate-300">Current Expense / Amount ({currency})</label>
                <input id="inf-amount" type="number" min="0" value={infAmount} onChange={(e) => setInfAmount(Math.max(0, Number(e.target.value)))} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900" />
              </div>
              <div>
                <label htmlFor="inf-rate" className="block mb-1 text-slate-700 dark:text-slate-300">Expected Inflation Rate (%)</label>
                <input id="inf-rate" type="number" step="0.5" value={infRate} onChange={(e) => setInfRate(Number(e.target.value))} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900" />
              </div>
              <div>
                <label htmlFor="inf-years" className="block mb-1 text-slate-700 dark:text-slate-300">Years into Future</label>
                <input id="inf-years" type="number" min="1" value={infYears} onChange={(e) => setInfYears(Math.max(1, Number(e.target.value)))} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900" />
              </div>
            </div>
            <div className="lg:col-span-6 p-6 rounded-3xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 flex flex-col justify-center space-y-4 text-center">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Future Required Cost</span>
              <span className="text-4xl font-black text-rose-600 dark:text-rose-400 block">{fmt(res.futureCost)}</span>
              <div className="grid grid-cols-2 gap-3 text-xs pt-2">
                <div className="p-3 bg-white dark:bg-slate-900 rounded-xl">
                  <span className="text-slate-400 block">Cost Increase</span>
                  <span className="font-bold text-rose-600 dark:text-rose-400">+{fmt(res.increaseAmount)}</span>
                </div>
                <div className="p-3 bg-white dark:bg-slate-900 rounded-xl">
                  <span className="text-slate-400 block">Purchasing Power</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">{fmt(res.purchasingPower)}</span>
                </div>
              </div>
            </div>
          </div>
        );
      }

      case 'loan-prepayment': {
        const res = calcEngine.calculateLoanPrepayment(prepPrincipal, prepRate, prepTenure, prepAmount, prepMonth);
        return (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-6 space-y-4 text-xs font-bold">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="prep-principal" className="block mb-1 text-slate-700 dark:text-slate-300">Loan Balance ({currency})</label>
                  <input id="prep-principal" type="number" min="1000" step="10000" value={prepPrincipal} onChange={(e) => setPrepPrincipal(Math.max(0, Number(e.target.value)))} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900" />
                </div>
                <div>
                  <label htmlFor="prep-rate" className="block mb-1 text-slate-700 dark:text-slate-300">Interest Rate (% p.a.)</label>
                  <input id="prep-rate" type="number" min="0" step="0.1" value={prepRate} onChange={(e) => setPrepRate(Math.max(0, Number(e.target.value)))} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="prep-tenure" className="block mb-1 text-slate-700 dark:text-slate-300">Remaining Months</label>
                  <input id="prep-tenure" type="number" min="1" max="600" value={prepTenure} onChange={(e) => setPrepTenure(Math.max(1, Number(e.target.value)))} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900" />
                </div>
                <div>
                  <label htmlFor="prep-month" className="block mb-1 text-slate-700 dark:text-slate-300">Prepay at Month #</label>
                  <input id="prep-month" type="number" min="1" max={prepTenure} value={prepMonth} onChange={(e) => setPrepMonth(Math.max(1, Number(e.target.value)))} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900" />
                </div>
              </div>
              <div>
                <label htmlFor="prep-amount" className="block mb-1 text-slate-700 dark:text-slate-300">Lump-Sum Prepayment ({currency})</label>
                <input id="prep-amount" type="number" min="0" step="10000" value={prepAmount} onChange={(e) => setPrepAmount(Math.max(0, Number(e.target.value)))} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900" />
              </div>
            </div>
            <div className="lg:col-span-6 p-6 rounded-3xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 flex flex-col justify-center space-y-4 text-center">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Total Interest Saved</span>
              <span className="text-4xl font-black text-emerald-600 dark:text-emerald-400 block">{fmt(res.interestSaved)}</span>
              <div className="grid grid-cols-3 gap-2 text-xs pt-2">
                <div className="p-3 bg-white dark:bg-slate-900 rounded-xl">
                  <span className="text-slate-400 block text-[11px]">Tenure Cut</span>
                  <span className="font-bold text-indigo-600 dark:text-indigo-400">{res.monthsReduced} mos</span>
                </div>
                <div className="p-3 bg-white dark:bg-slate-900 rounded-xl">
                  <span className="text-slate-400 block text-[11px]">Monthly EMI</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">{fmt(res.originalEmi)}</span>
                </div>
                <div className="p-3 bg-white dark:bg-slate-900 rounded-xl">
                  <span className="text-slate-400 block text-[11px]">New Interest</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">{fmt(res.newTotalInterest)}</span>
                </div>
              </div>
            </div>
          </div>
        );
      }

      case 'savings': {
        const res = calcEngine.calculateSavings(savTarget, savCurrent, savRate, savYears);
        return (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-6 space-y-4 text-xs font-bold">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="sav-target" className="block mb-1 text-slate-700 dark:text-slate-300">Target Goal ({currency})</label>
                  <input id="sav-target" type="number" min="0" step="10000" value={savTarget} onChange={(e) => setSavTarget(Math.max(0, Number(e.target.value)))} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900" />
                </div>
                <div>
                  <label htmlFor="sav-current" className="block mb-1 text-slate-700 dark:text-slate-300">Current Savings ({currency})</label>
                  <input id="sav-current" type="number" min="0" step="10000" value={savCurrent} onChange={(e) => setSavCurrent(Math.max(0, Number(e.target.value)))} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="sav-rate" className="block mb-1 text-slate-700 dark:text-slate-300">Expected Return (% p.a.)</label>
                  <input id="sav-rate" type="number" min="0" step="0.5" value={savRate} onChange={(e) => setSavRate(Math.max(0, Number(e.target.value)))} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900" />
                </div>
                <div>
                  <label htmlFor="sav-years" className="block mb-1 text-slate-700 dark:text-slate-300">Timeline (Years)</label>
                  <input id="sav-years" type="number" min="0.5" step="0.5" value={savYears} onChange={(e) => setSavYears(Math.max(0.5, Number(e.target.value)))} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900" />
                </div>
              </div>
            </div>
            <div className="lg:col-span-6 p-6 rounded-3xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 flex flex-col justify-center space-y-4 text-center">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Required Monthly Saving</span>
              <span className="text-4xl font-black text-sky-600 dark:text-sky-400 block">{fmt(res.requiredMonthlySavings)}</span>
              <div className="grid grid-cols-2 gap-3 text-xs pt-2">
                <div className="p-3 bg-white dark:bg-slate-900 rounded-xl">
                  <span className="text-slate-400 block">Total Principal Put In</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">{fmt(res.totalInvested)}</span>
                </div>
                <div className="p-3 bg-white dark:bg-slate-900 rounded-xl">
                  <span className="text-slate-400 block">Current Savings Future Val</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">{fmt(res.futureCurrentSavingsValue)}</span>
                </div>
              </div>
            </div>
          </div>
        );
      }

      case 'emergency-fund': {
        const res = calcEngine.calculateEmergencyFund(emgExpenses, emgMonths);
        return (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-6 space-y-4 text-xs font-bold">
              <div>
                <label htmlFor="emg-expenses" className="block mb-1 text-slate-700 dark:text-slate-300">Essential Monthly Expenses ({currency})</label>
                <input id="emg-expenses" type="number" min="0" step="1000" value={emgExpenses} onChange={(e) => setEmgExpenses(Math.max(0, Number(e.target.value)))} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900" />
              </div>
              <div>
                <div className="flex justify-between mb-1 text-slate-700 dark:text-slate-300">
                  <label htmlFor="emg-months">Target Runway Coverage</label>
                  <span className="text-sky-600 font-black">{emgMonths} Months</span>
                </div>
                <input id="emg-months" type="range" min="3" max="18" step="1" value={emgMonths} onChange={(e) => setEmgMonths(Number(e.target.value))} className="w-full accent-sky-600" />
              </div>
            </div>
            <div className="lg:col-span-6 p-6 rounded-3xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 flex flex-col justify-center space-y-4 text-center">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Recommended Reserve ({emgMonths} mos)</span>
              <span className="text-4xl font-black text-emerald-600 dark:text-emerald-400 block">{fmt(res.recommendedEmergencyFund)}</span>
              <div className="grid grid-cols-2 gap-3 text-xs pt-2">
                <div className="p-3 bg-white dark:bg-slate-900 rounded-xl">
                  <span className="text-slate-400 block">Minimum (3 mos)</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">{fmt(res.minimumFund)}</span>
                </div>
                <div className="p-3 bg-white dark:bg-slate-900 rounded-xl">
                  <span className="text-slate-400 block">Robust (12 mos)</span>
                  <span className="font-bold text-sky-600 dark:text-sky-400">{fmt(res.robustFund)}</span>
                </div>
              </div>
            </div>
          </div>
        );
      }

      case 'net-worth': {
        const res = calcEngine.calculateNetWorth([{ value: nwAssets }], [{ value: nwDebts }]);
        return (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-6 space-y-4 text-xs font-bold">
              <div>
                <label htmlFor="nw-assets" className="block mb-1 text-slate-700 dark:text-slate-300">Total Assets Value ({currency})</label>
                <input id="nw-assets" type="number" min="0" step="10000" value={nwAssets} onChange={(e) => setNwAssets(Math.max(0, Number(e.target.value)))} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900" />
              </div>
              <div>
                <label htmlFor="nw-debts" className="block mb-1 text-slate-700 dark:text-slate-300">Total Liabilities &amp; Debt ({currency})</label>
                <input id="nw-debts" type="number" min="0" step="10000" value={nwDebts} onChange={(e) => setNwDebts(Math.max(0, Number(e.target.value)))} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900" />
              </div>
            </div>
            <div className="lg:col-span-6 p-6 rounded-3xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 flex flex-col justify-center space-y-4 text-center">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Net Worth</span>
              <span className={`text-4xl font-black block ${res.netWorth >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                {fmt(res.netWorth)}
              </span>
              <div className="p-3 bg-white dark:bg-slate-900 rounded-xl text-xs">
                <span className="text-slate-400">Debt-to-Asset Ratio: </span>
                <span className="font-black text-slate-800 dark:text-slate-200">{res.debtToAssetRatio}%</span>
              </div>
            </div>
          </div>
        );
      }

      case 'budget-50-30-20': {
        const res = calcEngine.calculate503020(bIncome);
        return (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-6 space-y-4 text-xs font-bold">
              <div>
                <label htmlFor="budget-income" className="block mb-1 text-slate-700 dark:text-slate-300">Monthly Net Take-Home Income ({currency})</label>
                <input id="budget-income" type="number" min="0" value={bIncome} onChange={(e) => setBIncome(Math.max(0, Number(e.target.value)))} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900" />
              </div>
            </div>
            <div className="lg:col-span-6 p-6 rounded-3xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 flex flex-col justify-center space-y-3">
              <div className="p-3 bg-white dark:bg-slate-900 rounded-xl flex justify-between items-center text-xs">
                <span className="font-bold text-sky-600">Needs (50%)</span>
                <span className="font-black text-slate-900 dark:text-white">{fmt(res.needs)}</span>
              </div>
              <div className="p-3 bg-white dark:bg-slate-900 rounded-xl flex justify-between items-center text-xs">
                <span className="font-bold text-purple-600">Wants (30%)</span>
                <span className="font-black text-slate-900 dark:text-white">{fmt(res.wants)}</span>
              </div>
              <div className="p-3 bg-white dark:bg-slate-900 rounded-xl flex justify-between items-center text-xs">
                <span className="font-bold text-emerald-600">Savings &amp; Debt (20%)</span>
                <span className="font-black text-slate-900 dark:text-white">{fmt(res.savingsAndDebt)}</span>
              </div>
            </div>
          </div>
        );
      }

      case 'percentage': {
        const res = calcEngine.calculatePercentage(pctValA, pctValB, pctMode);
        const modeLabel =
          pctMode === 'percent_of'
            ? `${pctValA}% of ${pctValB}`
            : pctMode === 'is_what_percent'
              ? `${pctValA} is what % of ${pctValB}`
              : `% change from ${pctValA} to ${pctValB}`;
        return (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-6 space-y-4 text-xs font-bold">
              <div>
                <label htmlFor="pct-mode" className="block mb-1 text-slate-700 dark:text-slate-300">Calculation Mode</label>
                <select id="pct-mode" value={pctMode} onChange={(e) => setPctMode(e.target.value as 'percent_of' | 'is_what_percent' | 'percent_change')} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                  <option value="percent_of">What is A% of B?</option>
                  <option value="is_what_percent">A is what % of B?</option>
                  <option value="percent_change">% Change from A to B</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="pct-a" className="block mb-1 text-slate-700 dark:text-slate-300">{pctMode === 'percent_of' ? 'Percentage A (%)' : 'Value A'}</label>
                  <input id="pct-a" type="number" step="any" value={pctValA} onChange={(e) => setPctValA(Number(e.target.value))} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900" />
                </div>
                <div>
                  <label htmlFor="pct-b" className="block mb-1 text-slate-700 dark:text-slate-300">Value B</label>
                  <input id="pct-b" type="number" step="any" value={pctValB} onChange={(e) => setPctValB(Number(e.target.value))} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900" />
                </div>
              </div>
            </div>
            <div className="lg:col-span-6 p-6 rounded-3xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 flex flex-col justify-center space-y-2 text-center">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">{modeLabel}</span>
              <span className="text-4xl font-black text-sky-600 dark:text-sky-400 block">
                {pctMode === 'percent_of' ? res.toLocaleString() : `${res}%`}
              </span>
            </div>
          </div>
        );
      }

      case 'discount': {
        const res = calcEngine.calculateDiscount(discPrice, discPct, discTax);
        return (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-6 space-y-4 text-xs font-bold">
              <div>
                <label htmlFor="disc-price" className="block mb-1 text-slate-700 dark:text-slate-300">Original Listed Price ({currency})</label>
                <input id="disc-price" type="number" min="0" value={discPrice} onChange={(e) => setDiscPrice(Math.max(0, Number(e.target.value)))} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="disc-pct" className="block mb-1 text-slate-700 dark:text-slate-300">Discount (%)</label>
                  <input id="disc-pct" type="number" min="0" max="100" step="1" value={discPct} onChange={(e) => setDiscPct(Math.max(0, Math.min(100, Number(e.target.value))))} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900" />
                </div>
                <div>
                  <label htmlFor="disc-tax" className="block mb-1 text-slate-700 dark:text-slate-300">Extra Tax (%)</label>
                  <input id="disc-tax" type="number" min="0" max="100" step="1" value={discTax} onChange={(e) => setDiscTax(Math.max(0, Number(e.target.value)))} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900" />
                </div>
              </div>
            </div>
            <div className="lg:col-span-6 p-6 rounded-3xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 flex flex-col justify-center space-y-4 text-center">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Final Payable Price</span>
              <span className="text-4xl font-black text-emerald-600 dark:text-emerald-400 block">{fmt(res.finalPrice)}</span>
              <div className="grid grid-cols-2 gap-3 text-xs pt-2">
                <div className="p-3 bg-white dark:bg-slate-900 rounded-xl">
                  <span className="text-slate-400 block">You Save</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">{fmt(res.savedAmount)}</span>
                </div>
                <div className="p-3 bg-white dark:bg-slate-900 rounded-xl">
                  <span className="text-slate-400 block">Tax Added</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">{fmt(res.taxAmount)}</span>
                </div>
              </div>
            </div>
          </div>
        );
      }

      case 'gst': {
        const res = calcEngine.calculateGST(gstAmount, gstRate, gstInclusive);
        return (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-6 space-y-4 text-xs font-bold">
              <div>
                <label htmlFor="gst-amount" className="block mb-1 text-slate-700 dark:text-slate-300">Amount ({currency})</label>
                <input id="gst-amount" type="number" min="0" value={gstAmount} onChange={(e) => setGstAmount(Math.max(0, Number(e.target.value)))} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900" />
              </div>
              <div>
                <label htmlFor="gst-rate" className="block mb-1 text-slate-700 dark:text-slate-300">GST Slab (%)</label>
                <select id="gst-rate" value={gstRate} onChange={(e) => setGstRate(Number(e.target.value))} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                  {[3, 5, 12, 18, 28].map((slab) => (
                    <option key={slab} value={slab}>{slab}% GST</option>
                  ))}
                </select>
              </div>
              <div className="flex p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
                <button type="button" onClick={() => setGstInclusive(false)} className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all ${!gstInclusive ? 'bg-sky-600 text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'}`}>
                  GST Exclusive (+Tax)
                </button>
                <button type="button" onClick={() => setGstInclusive(true)} className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all ${gstInclusive ? 'bg-sky-600 text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'}`}>
                  GST Inclusive (Reverse)
                </button>
              </div>
            </div>
            <div className="lg:col-span-6 p-6 rounded-3xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 flex flex-col justify-center space-y-4 text-center">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                {gstInclusive ? 'Base Pre-GST Amount' : 'Total Invoice Amount'}
              </span>
              <span className="text-4xl font-black text-sky-600 dark:text-sky-400 block">
                {fmt(gstInclusive ? res.originalAmount : res.totalAmount)}
              </span>
              <div className="grid grid-cols-3 gap-2 text-xs pt-2">
                <div className="p-3 bg-white dark:bg-slate-900 rounded-xl">
                  <span className="text-slate-400 block text-[11px]">Total GST</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">{fmt(res.gstAmount)}</span>
                </div>
                <div className="p-3 bg-white dark:bg-slate-900 rounded-xl">
                  <span className="text-slate-400 block text-[11px]">CGST ({gstRate / 2}%)</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">{fmt(res.cgstAmount)}</span>
                </div>
                <div className="p-3 bg-white dark:bg-slate-900 rounded-xl">
                  <span className="text-slate-400 block text-[11px]">SGST ({gstRate / 2}%)</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">{fmt(res.sgstAmount)}</span>
                </div>
              </div>
            </div>
          </div>
        );
      }

      case 'xirr':
      default: {
        const { parsed, res, totalOutflow, totalInflow } = xirrComputed;
        return (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-6 space-y-3 text-xs font-bold">
              <label htmlFor="xirr-flows" className="block text-slate-700 dark:text-slate-300">
                Enter Cash Flows (Amount, YYYY-MM-DD per line):
              </label>
              <textarea
                id="xirr-flows"
                rows={5}
                value={xirrFlows}
                onChange={(e) => setXirrFlows(e.target.value)}
                className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-mono"
              />
              <span className="text-[11px] font-normal text-slate-400 block">
                Negative numbers represent outflows (investments); positive numbers represent inflows or current valuation ({parsed.length} valid entries).
              </span>
            </div>
            <div className="lg:col-span-6 p-6 rounded-3xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 flex flex-col justify-center space-y-4 text-center">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Calculated XIRR</span>
              {res.status === 'converged' ? (
                <>
                  <span className={`text-4xl font-black block ${res.xirr >= 0 ? 'text-sky-600 dark:text-sky-400' : 'text-rose-600 dark:text-rose-400'}`}>
                    {res.xirr.toFixed(2)}%
                  </span>
                  <div className="grid grid-cols-2 gap-3 text-xs pt-2">
                    <div className="p-3 bg-white dark:bg-slate-900 rounded-xl">
                      <span className="text-slate-400 block">Total Outflow</span>
                      <span className="font-bold text-slate-800 dark:text-slate-200">{fmt(totalOutflow)}</span>
                    </div>
                    <div className="p-3 bg-white dark:bg-slate-900 rounded-xl">
                      <span className="text-slate-400 block">Total Inflow</span>
                      <span className="font-bold text-emerald-600 dark:text-emerald-400">{fmt(totalInflow)}</span>
                    </div>
                  </div>
                </>
              ) : (
                <p className="text-xs font-semibold text-amber-600 dark:text-amber-400">
                  Enter at least one negative investment and one positive return with valid YYYY-MM-DD dates to compute XIRR.
                </p>
              )}
            </div>
          </div>
        );
      }
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12 animate-fade-in">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-xs text-slate-400">
        <Link href="/" className="hover:text-slate-900 dark:hover:text-white transition-colors">
          Home
        </Link>
        <span>/</span>
        <Link href="/calculators" className="hover:text-slate-900 dark:hover:text-white transition-colors">
          Calculators
        </Link>
        <span>/</span>
        <span className="text-slate-700 dark:text-slate-200 font-bold">{calc.title}</span>
      </nav>

      {/* Header */}
      <div className="space-y-3">
        <span className="text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-lg bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 inline-block">
          {calc.category} Calculator
        </span>
        <h1 className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tight">
          {calc.title}
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 max-w-2xl leading-relaxed">
          {calc.description}
        </p>
      </div>

      {/* Calculator Interactive Box */}
      <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm">
        {renderCalculatorEngine()}
      </div>

      {/* Formula & How it works */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="p-6 rounded-3xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 space-y-3">
          <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-sky-500" />
            Mathematical Formula
          </h3>
          <div className="p-3 bg-white dark:bg-slate-950 rounded-xl border border-slate-200/60 dark:border-slate-800 font-mono text-xs font-bold text-sky-600 dark:text-sky-400">
            {calc.formula}
          </div>
          <p className="text-xs text-slate-500 leading-relaxed">{calc.formulaExplanation}</p>
        </div>

        <div className="p-6 rounded-3xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 space-y-3">
          <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-purple-500" />
            Practical Worked Example
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{calc.example}</p>
        </div>
      </div>

      {/* Frequently Asked Questions */}
      {calc.faqs && calc.faqs.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-xl font-black text-slate-900 dark:text-white flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-sky-500" />
            Frequently Asked Questions
          </h2>

          <div className="divide-y divide-slate-200/80 dark:divide-slate-800 border-y border-slate-200/80 dark:border-slate-800">
            {calc.faqs.map((faq, idx) => {
              const isOpen = openFaqIndex === idx;

              return (
                <div key={idx} className="py-4">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                    className="w-full flex items-center justify-between text-left gap-4 text-sm font-bold text-slate-900 dark:text-white hover:text-sky-600 transition-colors"
                  >
                    <span>{faq.question}</span>
                    {isOpen ? <ChevronUp className="w-4 h-4 shrink-0 text-slate-400" /> : <ChevronDown className="w-4 h-4 shrink-0 text-slate-400" />}
                  </button>
                  {isOpen && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 leading-relaxed animate-fade-in">
                      {faq.answer}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Related Calculators & Educational Guides */}
      <div className="pt-6 border-t border-slate-200/80 dark:border-slate-800 space-y-6">
        {relatedCalcs.length > 0 && (
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3">Related Calculators</h3>
            <div className="flex flex-wrap gap-2">
              {relatedCalcs.map((rc) => (
                <Link
                  key={rc.slug}
                  href={`/calculators/${rc.slug}`}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:border-sky-300 hover:text-sky-600 transition-all"
                >
                  {rc.title}
                </Link>
              ))}
            </div>
          </div>
        )}

        {relatedArticles.length > 0 && (
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3">Educational Articles</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {relatedArticles.map((art) => (
                <Link
                  key={art.slug}
                  href={`/learn/${art.slug}`}
                  className="p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-sky-300 flex items-center justify-between text-xs font-bold text-slate-800 dark:text-slate-200 group"
                >
                  <span className="group-hover:text-sky-600 transition-colors truncate">{art.title}</span>
                  <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-sky-600 shrink-0 ml-2" />
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
