'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useFinance } from '@/lib/context/FinanceContext';
import {
  SUPPORTED_CURRENCIES,
  getCurrencyInfo,
  getExchangeRate,
  convertCurrency,
  getAllCrossRates,
} from '@/lib/data/currencies';
import {
  Coins,
  ArrowRightLeft,
  Globe2,
  CheckCircle2,
  Settings,
  ArrowLeft,
} from 'lucide-react';

export default function CurrencyConverterPage() {
  const { settings, updateSettings, loading } = useFinance();

  const initialBase = settings.currency || 'USD';
  const initialTarget = initialBase === 'USD' ? 'INR' : 'USD';

  const [fromCode, setFromCode] = useState<string>(initialBase);
  const [toCode, setToCode] = useState<string>(initialTarget);
  const [amountStr, setAmountStr] = useState<string>('100');
  const [appliedNotice, setAppliedNotice] = useState<string>('');

  const hasChangedRef = useRef(false);
  useEffect(() => {
    if (!loading && !hasChangedRef.current && settings.currency) {
      const nextFrom = settings.currency;
      setFromCode(nextFrom);
      setToCode(nextFrom === 'USD' ? 'INR' : 'USD');
    }
  }, [loading, settings.currency]);

  const amount = parseFloat(amountStr) || 0;
  const fromInfo = getCurrencyInfo(fromCode);
  const toInfo = getCurrencyInfo(toCode);

  const rate = getExchangeRate(fromCode, toCode);
  const inverseRate = getExchangeRate(toCode, fromCode);
  const convertedAmount = convertCurrency(amount, fromCode, toCode);

  const crossRates = getAllCrossRates(fromCode);

  const handleSwap = () => {
    hasChangedRef.current = true;
    const temp = fromCode;
    setFromCode(toCode);
    setToCode(temp);
  };

  const handleApplyAsPrimary = async (code: string) => {
    const target = getCurrencyInfo(code);
    await updateSettings({
      currency: target.code,
      currencySymbol: target.symbol,
      numberFormat: target.code === 'INR' ? 'indian' : 'international',
    });
    setAppliedNotice(`WealthTrack primary currency updated to ${target.name} (${target.symbol})`);
    setTimeout(() => setAppliedNotice(''), 4000);
  };

  const denominationList = [1, 5, 10, 25, 50, 100, 250, 500, 1000, 5000, 10000];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8 animate-fade-in">
      {/* Breadcrumb Navigation */}
      <div className="flex items-center justify-between">
        <Link
          href="/tools"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Financial Tools</span>
        </Link>
        <div className="flex items-center gap-2">
          <Link
            href="/calculators"
            className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline"
          >
            All 20 Calculators
          </Link>
        </div>
      </div>

      {/* Header Banner */}
      <div className="text-center max-w-2xl mx-auto space-y-3">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-xs font-bold text-amber-600 dark:text-amber-400">
          <Coins className="w-3.5 h-3.5" />
          <span>Real-Time Reference Rates</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tight">
          Multi-Currency Exchange Converter
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
          Accurate mid-market exchange conversion across 9 global reserve currencies. Plan international trips, cross-border remittances, or portfolio allocations.
        </p>
      </div>

      {/* Notification Banner when applied */}
      {appliedNotice && (
        <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-bold flex items-center justify-between animate-fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
            <span>{appliedNotice}</span>
          </div>
          <Link href="/settings" className="underline font-black hover:opacity-80">
            View Settings
          </Link>
        </div>
      )}

      {/* Main Interactive Converter Box */}
      <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-8">
        <div className="grid grid-cols-1 lg:grid-cols-11 gap-4 items-center">
          {/* Source Currency & Input (5 cols) */}
          <div className="lg:col-span-5 p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <label htmlFor="from-currency-select" className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                You Send / Base Amount
              </label>
              <select
                id="from-currency-select"
                value={fromCode}
                onChange={(e) => {
                  hasChangedRef.current = true;
                  setFromCode(e.target.value);
                }}
                className="text-xs font-bold px-2.5 py-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white cursor-pointer focus:outline-none"
              >
                {SUPPORTED_CURRENCIES.map((curr) => (
                  <option key={curr.code} value={curr.code} className="dark:bg-slate-900">
                    {curr.flag} {curr.code} - {curr.name} ({curr.symbol})
                  </option>
                ))}
              </select>
            </div>

            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-lg font-bold text-slate-400">
                {fromInfo.symbol}
              </span>
              <input
                type="number"
                aria-label="Amount to convert"
                min="0"
                step="any"
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                placeholder="0.00"
                className="w-full pl-9 pr-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xl sm:text-2xl font-black text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            {/* Quick preset amount chips */}
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              {[10, 50, 100, 500, 1000, 5000].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setAmountStr(preset.toString())}
                  className={`px-2 py-0.5 rounded-lg text-[10px] font-bold transition-all ${
                    amount === preset
                      ? 'bg-sky-600 text-white'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200/80 dark:border-slate-700 hover:border-sky-400'
                  }`}
                >
                  {fromInfo.symbol}{preset.toLocaleString()}
                </button>
              ))}
            </div>
          </div>

          {/* Swap Button (1 col) */}
          <div className="lg:col-span-1 flex justify-center py-2">
            <button
              type="button"
              aria-label="Swap currencies"
              onClick={handleSwap}
              title="Swap currencies"
              className="w-12 h-12 rounded-2xl bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 text-sky-600 dark:text-sky-300 hover:scale-110 hover:bg-sky-100 transition-all flex items-center justify-center shadow-sm"
            >
              <ArrowRightLeft className="w-5 h-5" />
            </button>
          </div>

          {/* Target Currency & Result (5 cols) */}
          <div className="lg:col-span-5 p-5 rounded-2xl bg-gradient-to-br from-sky-500/5 via-indigo-500/5 to-transparent border border-sky-200/80 dark:border-sky-900/60 space-y-3">
            <div className="flex items-center justify-between">
              <label htmlFor="to-currency-select" className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                You Receive / Converted
              </label>
              <select
                id="to-currency-select"
                value={toCode}
                onChange={(e) => {
                  hasChangedRef.current = true;
                  setToCode(e.target.value);
                }}
                className="text-xs font-bold px-2.5 py-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white cursor-pointer focus:outline-none"
              >
                {SUPPORTED_CURRENCIES.map((curr) => (
                  <option key={curr.code} value={curr.code} className="dark:bg-slate-900">
                    {curr.flag} {curr.code} - {curr.name} ({curr.symbol})
                  </option>
                ))}
              </select>
            </div>

            <div className="py-2.5 px-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 flex items-baseline justify-between">
              <span className="text-xl sm:text-2xl font-black text-emerald-600 dark:text-emerald-400">
                {toInfo.symbol} {convertedAmount.toLocaleString(undefined, { minimumFractionDigits: toCode === 'JPY' ? 0 : 2, maximumFractionDigits: 2 })}
              </span>
              <span className="text-xs font-bold text-slate-400">
                {toCode}
              </span>
            </div>

            <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
              <span>
                1 {fromCode} = <strong>{rate.toFixed(4)} {toCode}</strong>
              </span>
              <span>
                1 {toCode} = <strong>{inverseRate.toFixed(4)} {fromCode}</strong>
              </span>
            </div>
          </div>
        </div>

        {/* Currency Details & Quick Actions Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4 border-t border-slate-100 dark:border-slate-800 text-xs">
          <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
            <Globe2 className="w-4 h-4 text-sky-500 shrink-0" />
            <span>
              Rates benchmarked against mid-market FX rates. Updated for all 9 WealthTrack currencies.
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleApplyAsPrimary(toCode)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold hover:bg-slate-100 dark:hover:bg-slate-700/80 transition-all text-xs"
            >
              <Settings className="w-3.5 h-3.5" />
              <span>Set {toCode} as App Primary</span>
            </button>
          </div>
        </div>
      </div>

      {/* Grid: Cross-Rates Matrix & Denominations Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Cross-Rates Matrix (7 cols) */}
        <div className="lg:col-span-7 p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Globe2 className="w-4 h-4 text-sky-500" />
                Cross-Rates Matrix: 1 {fromCode}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Instant value of 1 {fromInfo.name} across all global currencies
              </p>
            </div>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500">
              9 Currencies
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {crossRates.map(({ currency, rate: cRate }) => {
              const isBase = currency.code === fromCode;
              return (
                <div
                  key={currency.code}
                  className={`p-3 rounded-2xl border flex items-center justify-between transition-all ${
                    isBase
                      ? 'border-sky-500/50 bg-sky-50/50 dark:bg-sky-950/30'
                      : 'border-slate-100 dark:border-slate-800/80 bg-slate-50/40 dark:bg-slate-800/30 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className="text-lg">{currency.flag}</span>
                    <div>
                      <span className="text-xs font-bold text-slate-900 dark:text-white block">
                        {currency.code}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {currency.name}
                      </span>
                    </div>
                  </div>

                  <div className="text-right">
                    <span className="text-xs font-black text-slate-900 dark:text-white block">
                      {currency.symbol} {cRate.toFixed(currency.code === 'JPY' ? 1 : 4)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setToCode(currency.code)}
                      className="text-[10px] text-sky-600 dark:text-sky-400 font-bold hover:underline"
                    >
                      Convert to
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Quick Denomination Conversion Table (5 cols) */}
        <div className="lg:col-span-5 p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
          <div className="pb-3 border-b border-slate-100 dark:border-slate-800">
            <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Coins className="w-4 h-4 text-amber-500" />
              Denomination Lookup Table
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Quick reference for standard travel and cash amounts
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-[10px] uppercase font-bold text-slate-400">
                  <th className="py-2">{fromCode} Amount</th>
                  <th className="py-2 text-right">{toCode} Converted</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
                {denominationList.map((val) => {
                  const converted = convertCurrency(val, fromCode, toCode);
                  return (
                    <tr
                      key={val}
                      tabIndex={0}
                      role="button"
                      aria-label={`Convert ${val.toLocaleString()} ${fromCode}`}
                      onClick={() => setAmountStr(val.toString())}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setAmountStr(val.toString());
                        }
                      }}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/40 focus:outline-none focus:bg-slate-50 dark:focus:bg-slate-800/40 cursor-pointer transition-colors"
                      title="Click to load into converter"
                    >
                      <td className="py-2 text-slate-700 dark:text-slate-300 font-bold">
                        {fromInfo.symbol} {val.toLocaleString()}
                      </td>
                      <td className="py-2 text-right font-black text-slate-900 dark:text-white">
                        {toInfo.symbol} {converted.toLocaleString(undefined, { minimumFractionDigits: toCode === 'JPY' ? 0 : 2, maximumFractionDigits: 2 })}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
