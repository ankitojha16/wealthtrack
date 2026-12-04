'use client';

import React, { useState, useMemo } from 'react';
import dynamic from 'next/dynamic';
import { useFinance } from '@/lib/context/FinanceContext';
import { formatCurrency, formatPercent, formatDate, getCurrentDateString, parseDateSafe } from '@/lib/formatters';
import { calculateXIRR } from '@/lib/calculations';
import { DonutChart } from '@/components/charts/DonutChart';
import { Investment, InvestmentType } from '@/types';
import { INVESTMENT_TYPES } from '@/lib/data/categories';
import { fetchStockQuote } from '@/lib/stocks';
import {
  Plus,
  Search,
  LineChart,
  Clock,
  Edit2,
  Trash2,
  RefreshCw,
  Sparkles,
  Scale,
} from 'lucide-react';

const InvestmentModal = dynamic(
  () => import('@/components/investments/InvestmentModal').then((m) => m.InvestmentModal),
  { ssr: false }
);
const ValueUpdateModal = dynamic(
  () => import('@/components/investments/ValueUpdateModal').then((m) => m.ValueUpdateModal),
  { ssr: false }
);
const InvestmentDetailsModal = dynamic(
  () => import('@/components/investments/InvestmentDetailsModal').then((m) => m.InvestmentDetailsModal),
  { ssr: false }
);
const PortfolioRebalanceModal = dynamic(
  () => import('@/components/investments/PortfolioRebalanceModal').then((m) => m.PortfolioRebalanceModal),
  { ssr: false }
);

const TYPE_COLORS: Record<string, string> = {
  SIP: '#0284c7',
  Lumpsum: '#0ea5e9',
  FD: '#10b981',
  'Mutual Fund': '#0284c7',
  'Fixed Deposit': '#10b981',
  'Recurring Deposit': '#059669',
  PPF: '#8b5cf6',
  EPF: '#a855f7',
  NPS: '#f59e0b',
  Gold: '#eab308',
  Bonds: '#6366f1',
  Stocks: '#06b6d4',
  Other: '#ec4899',
  'Fixed Deposit (FD)': '#10b981',
  'Recurring Deposit (RD)': '#059669',
};

export default function InvestmentsPage() {
  const {
    investments,
    totalInvested,
    totalInvestmentValue,
    totalInvestmentGain,
    investmentReturnPercent,
    settings,
    addInvestment,
    editInvestment,
    updateInvestmentCurrentValue,
    removeInvestment,
  } = useFinance();

  const [isManualModalOpen, setIsManualModalOpen] = useState(false);
  const [isRebalanceModalOpen, setIsRebalanceModalOpen] = useState(false);
  const [editingInvestment, setEditingInvestment] = useState<Investment | null>(null);
  const [newInvestmentType, setNewInvestmentType] = useState<InvestmentType>('SIP');
  const [updateValTarget, setUpdateValTarget] = useState<Investment | null>(null);
  const [detailsTarget, setDetailsTarget] = useState<Investment | null>(null);
  const [filterType, setFilterType] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [isRefreshingStocks, setIsRefreshingStocks] = useState(false);
  const [refreshNotice, setRefreshNotice] = useState<{ type: 'success' | 'warning'; text: string } | null>(null);

  const openAddInvestment = (type: InvestmentType = 'SIP') => {
    setEditingInvestment(null);
    setNewInvestmentType(type);
    setIsManualModalOpen(true);
  };

  const availableFilterTypes = useMemo(() => {
    const set = new Set<string>(INVESTMENT_TYPES);
    investments.forEach((inv) => {
      if (inv.type) set.add(inv.type);
    });
    return Array.from(set);
  }, [investments]);

  const filtered = useMemo(() => {
    const query = search.toLowerCase();
    return investments.filter((inv) => {
      const matchType = filterType === 'all' || inv.type === filterType;
      const matchSearch =
        !search ||
        inv.name.toLowerCase().includes(query) ||
        inv.type.toLowerCase().includes(query) ||
        (inv.symbol && inv.symbol.toLowerCase().includes(query)) ||
        (inv.notes && inv.notes.toLowerCase().includes(query));
      return matchType && matchSearch;
    });
  }, [investments, filterType, search]);

  const {
    stocksInvestments,
    stocksValuation,
    mfValuation,
    fdValuation,
    goldValuation,
    donutSegments,
  } = useMemo(() => {
    const stocks: Investment[] = [];
    let sVal = 0;
    let mVal = 0;
    let fVal = 0;
    let gVal = 0;
    const byType: Record<string, number> = {};

    for (const inv of investments) {
      if (inv.type === 'Stocks') {
        stocks.push(inv);
        sVal += inv.currentValue;
      } else if (inv.type === 'SIP' || inv.type === 'Lumpsum' || inv.type === 'Mutual Fund') {
        mVal += inv.currentValue;
      } else if (inv.type === 'FD' || inv.type === 'Fixed Deposit' || inv.type === 'Fixed Deposit (FD)') {
        fVal += inv.currentValue;
      } else if (inv.type === 'Gold') {
        gVal += inv.currentValue;
      }

      let cleanType = inv.type as string;
      if (cleanType === 'FD' || cleanType === 'Fixed Deposit (FD)') cleanType = 'Fixed Deposit';
      if (cleanType === 'RD') cleanType = 'Recurring Deposit';
      if (cleanType === 'Other Investment') cleanType = 'Other';
      byType[cleanType] = (byType[cleanType] || 0) + inv.currentValue;
    }

    const segments = Object.entries(byType).map(([label, value]) => ({
      label,
      value,
      color: TYPE_COLORS[label] || '#0284c7',
    }));

    return {
      stocksInvestments: stocks,
      stocksValuation: sVal,
      mfValuation: mVal,
      fdValuation: fVal,
      goldValuation: gVal,
      donutSegments: segments,
    };
  }, [investments]);

  const portfolioXirr = useMemo(() => {
    const todayStr = getCurrentDateString();
    const todayTime = parseDateSafe(todayStr).getTime();

    const timedHoldings = investments
      .map((inv) => {
        let holdingDate = inv.investmentDate || '';
        if (!holdingDate && Number.isFinite(inv.createdAt) && inv.createdAt > 0) {
          const d = new Date(inv.createdAt);
          holdingDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        }
        const dt = holdingDate ? parseDateSafe(holdingDate).getTime() : Number.NaN;
        return { inv, holdingDate, time: dt };
      })
      .filter(({ inv, holdingDate, time }) => inv.investedAmount > 0 && Boolean(holdingDate) && Number.isFinite(time) && time < todayTime)
      .sort((a, b) => a.time - b.time);

    if (timedHoldings.length === 0) {
      return { xirr: 0, status: 'failed' as const, count: 0 };
    }

    const totalTimedValue = timedHoldings.reduce(
      (sum, { inv }) => sum + Math.max(0, inv.currentValue),
      0
    );

    if (totalTimedValue <= 0) {
      return { xirr: 0, status: 'failed' as const, count: timedHoldings.length };
    }

    const result = calculateXIRR([
      ...timedHoldings.map(({ inv, holdingDate }) => ({ amount: -inv.investedAmount, date: holdingDate })),
      { amount: totalTimedValue, date: todayStr },
    ]);

    return { ...result, count: timedHoldings.length };
  }, [investments]);

  // Manual stock price refresh handler (parallelized)
  const handleRefreshStockPrices = async () => {
    if (isRefreshingStocks || stocksInvestments.length === 0) return;
    setIsRefreshingStocks(true);
    setRefreshNotice(null);

    try {
      const results = await Promise.allSettled(
        stocksInvestments.map(async (stock) => {
          if (!stock.symbol) return false;
          const quote = await fetchStockQuote(stock.symbol, stock.exchange || 'NSE');
          if (quote.status === 'success' && quote.price > 0 && stock.quantity) {
            const newCurrentVal = Math.round(stock.quantity * quote.price);
            await editInvestment({
              ...stock,
              currentPrice: quote.price,
              currentValue: newCurrentVal,
              priceSource: 'api',
              apiProvider: quote.provider || stock.apiProvider,
              apiLastUpdated: new Date().toISOString(),
              apiStatus: 'success',
            });
            return true;
          }
          return false;
        })
      );

      const updatedCount = results.filter((r) => r.status === 'fulfilled' && r.value).length;
      const totalWithSymbol = stocksInvestments.filter((s) => Boolean(s.symbol)).length;
      if (updatedCount > 0) {
        setRefreshNotice({
          type: updatedCount === totalWithSymbol ? 'success' : 'warning',
          text:
            updatedCount === totalWithSymbol
              ? `Refreshed live prices for ${updatedCount} stock position${updatedCount > 1 ? 's' : ''}.`
              : `Updated ${updatedCount} of ${totalWithSymbol} stocks. Some live quotes were unavailable.`,
        });
      } else {
        setRefreshNotice({
          type: 'warning',
          text: 'Live stock quotes are currently unavailable. You can still update prices manually.',
        });
      }
    } finally {
      setIsRefreshingStocks(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
            Investment Portfolio
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Holistic portfolio manager supporting both manual valuations and API-powered stock tracking.
          </p>
        </div>

        {/* Quick Action Bar */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openAddInvestment()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-sky-600 hover:bg-sky-700 text-white shadow-sm shadow-sky-600/30 transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>Add Investment</span>
          </button>

          <button
            type="button"
            onClick={() => openAddInvestment('Stocks')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-900 hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 text-white border border-slate-700 shadow-sm transition-all"
          >
            <LineChart className="w-4 h-4 text-sky-400" />
            <span>Add Stock</span>
          </button>

          <button
            type="button"
            onClick={() => setIsRebalanceModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80 shadow-sm transition-all"
          >
            <Scale className="w-3.5 h-3.5 text-sky-500" />
            <span>Rebalance Portfolio</span>
          </button>

          {stocksInvestments.length > 0 && (
            <button
              type="button"
              onClick={handleRefreshStockPrices}
              disabled={isRefreshingStocks}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 shadow-sm disabled:opacity-50"
              title="Refresh stock quotes via API"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingStocks ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh Stocks</span>
            </button>
          )}
        </div>
      </div>

      {/* Portfolio Overview Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">Total Invested</span>
          <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white mt-1">
            {formatCurrency(totalInvested, { symbol: settings.currencySymbol, compact: true })}
          </div>
          <span className="text-xs text-slate-400 mt-1 block">
            {formatCurrency(totalInvested, { symbol: settings.currencySymbol })} cost basis
          </span>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">Current Value</span>
          <div className="text-2xl sm:text-3xl font-black text-sky-600 dark:text-sky-400 mt-1">
            {formatCurrency(totalInvestmentValue, { symbol: settings.currencySymbol, compact: true })}
          </div>
          <span className="text-xs text-slate-400 mt-1 block">
            {formatCurrency(totalInvestmentValue, { symbol: settings.currencySymbol })} total valuation
          </span>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">Total Gain / Loss</span>
          <div className={`text-2xl sm:text-3xl font-black mt-1 ${totalInvestmentGain >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600'}`}>
            {totalInvestmentGain >= 0 ? '+' : ''}
            {formatCurrency(totalInvestmentGain, { symbol: settings.currencySymbol, compact: true })}
          </div>
          <span className="text-xs text-slate-400 mt-1 block">
            {totalInvestmentGain >= 0 ? '+' : ''}{formatCurrency(totalInvestmentGain, { symbol: settings.currencySymbol })}
          </span>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Overall Return</span>
            {portfolioXirr.status === 'converged' && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 border border-sky-200/70 dark:border-sky-800/70">
                XIRR {portfolioXirr.xirr >= 0 ? '+' : ''}{formatPercent(portfolioXirr.xirr, 1)}
              </span>
            )}
          </div>
          <div className={`text-2xl sm:text-3xl font-black mt-1 ${investmentReturnPercent >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600'}`}>
            {investmentReturnPercent >= 0 ? '+' : ''}
            {formatPercent(investmentReturnPercent, 2)}
          </div>
          <span className="text-xs text-slate-400 mt-1 block">
            Across {investments.length} holdings
            {portfolioXirr.status === 'converged' ? ` • Annualized (${portfolioXirr.count} timed)` : ''}
          </span>
        </div>
      </div>

      {/* Distinct Valuation Category Cards (Prompt Section 9) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {/* Stocks Card */}
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-800 dark:text-slate-200">Stocks</span>
            <span className="w-2 h-2 rounded-full bg-emerald-500" title="API-ready" />
          </div>
          <div className="text-lg font-black text-slate-900 dark:text-white">
            {formatCurrency(stocksValuation, { symbol: settings.currencySymbol, compact: true })}
          </div>
          <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 block">
            Live value
          </span>
        </div>

        {/* Mutual Funds Card */}
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-800 dark:text-slate-200">Mutual Funds</span>
            <span className="w-2 h-2 rounded-full bg-sky-500" />
          </div>
          <div className="text-lg font-black text-slate-900 dark:text-white">
            {formatCurrency(mfValuation, { symbol: settings.currencySymbol, compact: true })}
          </div>
          <span className="text-[10px] font-semibold text-sky-600 dark:text-sky-400 block">
            User-updated value
          </span>
        </div>

        {/* FD Card */}
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-800 dark:text-slate-200">Fixed Deposits</span>
            <span className="w-2 h-2 rounded-full bg-amber-500" />
          </div>
          <div className="text-lg font-black text-slate-900 dark:text-white">
            {formatCurrency(fdValuation, { symbol: settings.currencySymbol, compact: true })}
          </div>
          <span className="text-[10px] font-semibold text-slate-500 block">
            User-entered value
          </span>
        </div>

        {/* Gold Card */}
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-800 dark:text-slate-200">Gold & Commodities</span>
            <span className="w-2 h-2 rounded-full bg-yellow-500" />
          </div>
          <div className="text-lg font-black text-slate-900 dark:text-white">
            {formatCurrency(goldValuation, { symbol: settings.currencySymbol, compact: true })}
          </div>
          <span className="text-[10px] font-semibold text-slate-500 block">
            User-entered value
          </span>
        </div>
      </div>

      {/* Holdings Ledger & Distribution Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Holdings List (8 cols) */}
        <div className="lg:col-span-8 space-y-4">
          {/* Controls: Search and Filter Pills */}
          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 flex flex-col sm:flex-row items-center gap-3">
            <div className="relative flex-1 w-full">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search holdings, ticker symbols, notes..."
                className="w-full pl-9 pr-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="w-full sm:w-auto px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              <option value="all">All Instruments ({investments.length})</option>
              {INVESTMENT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          {/* Holdings List / Empty State */}
          {investments.length === 0 ? (
            <div className="p-12 text-center rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
              <div className="w-12 h-12 rounded-2xl bg-sky-50 dark:bg-sky-950 flex items-center justify-center text-sky-600 dark:text-sky-400 mx-auto mb-3">
                <LineChart className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white mb-1">No investments yet</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto mb-4">
                Add your first investment to see your investment dashboard. Track Fixed Deposits, Mutual Funds, Stocks,
                PPF, Gold, and Retirement corpus.
              </p>
              <div className="flex justify-center gap-3">
                <button
                  type="button"
                  onClick={() => openAddInvestment()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-sky-600 hover:bg-sky-700 text-white shadow-sm"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Investment</span>
                </button>
                <button
                  type="button"
                  onClick={() => openAddInvestment('Stocks')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-slate-900 text-white border border-slate-700 shadow-sm"
                >
                  <LineChart className="w-4 h-4 text-sky-400" />
                  <span>Add Stock</span>
                </button>
              </div>
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-8 text-center rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-500">
              No holdings found matching &quot;{search}&quot;.
            </div>
          ) : (
            <div className="space-y-3">
              {filtered.map((inv) => {
                const isStock = inv.type === 'Stocks';
                const gain = inv.currentValue - inv.investedAmount;
                const returnPercent = inv.investedAmount > 0 ? (gain / inv.investedAmount) * 100 : 0;
                const isPositive = gain >= 0;

                return (
                  <div
                    key={inv.id}
                    onClick={() => setDetailsTarget(inv)}
                    className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm hover:shadow-md hover:border-sky-300 dark:hover:border-sky-800 transition-all space-y-3 cursor-pointer group"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider text-white"
                          style={{ backgroundColor: TYPE_COLORS[inv.type] || '#0284c7' }}
                        >
                          {inv.type}
                        </span>
                        <div>
                          <h4 className="text-sm font-black text-slate-900 dark:text-white group-hover:text-sky-600 transition-colors">
                            {inv.name}
                          </h4>
                          {isStock && inv.symbol && (
                            <span className="text-[11px] font-mono text-slate-400">
                              {inv.symbol} • {inv.exchange || 'NSE'} • {inv.quantity || 0} Shares
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 self-end sm:self-auto" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => setUpdateValTarget(inv)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-950/60 hover:bg-sky-100 transition-colors"
                          title="Update current value"
                        >
                          <RefreshCw className="w-3 h-3" />
                          <span>Update Value</span>
                        </button>
                        <button
                          type="button"
                          aria-label={`Edit ${inv.name}`}
                          onClick={() => {
                            setEditingInvestment(inv);
                            setIsManualModalOpen(true);
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                          title="Edit details"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${inv.name}`}
                          onClick={() => {
                            if (confirm(`Remove investment "${inv.name}"?`)) {
                              removeInvestment(inv.id);
                            }
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                          title="Delete holding"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Numbers Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                      <div>
                        <span className="text-slate-400 block text-[11px]">Invested</span>
                        <span className="font-bold text-slate-800 dark:text-slate-200">
                          {formatCurrency(inv.investedAmount, { symbol: settings.currencySymbol })}
                        </span>
                      </div>

                      <div>
                        <span className="text-slate-400 block text-[11px]">Current Value</span>
                        <span className="font-bold text-slate-900 dark:text-white">
                          {formatCurrency(inv.currentValue, { symbol: settings.currencySymbol })}
                        </span>
                      </div>

                      <div>
                        <span className="text-slate-400 block text-[11px]">Gain / Loss</span>
                        <span className={`font-bold ${isPositive ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600'}`}>
                          {isPositive ? '+' : ''}
                          {formatCurrency(gain, { symbol: settings.currencySymbol })}
                        </span>
                      </div>

                      <div>
                        <span className="text-slate-400 block text-[11px]">Return</span>
                        <span className={`font-bold ${isPositive ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600'}`}>
                          {isPositive ? '+' : ''}
                          {formatPercent(returnPercent, 2)}
                        </span>
                      </div>
                    </div>

                    {/* Metadata & Source Indicator */}
                    <div className="flex flex-wrap items-center justify-between text-[11px] text-slate-400 pt-1">
                      <div className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        <span>Updated: {formatDate(inv.lastUpdatedAt)}</span>
                      </div>

                      {/* Explicit valuation source */}
                      {isStock && inv.priceSource === 'api' ? (
                        <span className="font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1 bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 rounded">
                          <Sparkles className="w-3 h-3" />
                          Live price · TejHQ
                        </span>
                      ) : isStock ? (
                        <span className="font-medium text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 px-2 py-0.5 rounded">
                          Price unavailable · manually updated
                        </span>
                      ) : (
                        <span className="font-medium text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">
                          Value entered by you
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Portfolio Distribution (4 cols) */}
        <div className="lg:col-span-4 p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col justify-between self-start space-y-4">
          <div className="pb-4 border-b border-slate-100 dark:border-slate-800">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Portfolio Distribution</h3>
            <p className="text-xs text-slate-500">Asset allocation across instruments</p>
          </div>

          <DonutChart
            data={donutSegments}
            currencySymbol={settings.currencySymbol}
            emptyMessage="No investments added yet to compute distribution."
          />
        </div>
      </div>

      {/* Manual Investment Modal */}
      <InvestmentModal
        isOpen={isManualModalOpen}
        onClose={() => {
          setIsManualModalOpen(false);
          setEditingInvestment(null);
        }}
        initialData={editingInvestment}
        initialType={newInvestmentType}
        onSave={async (data) => {
          if (editingInvestment) {
            await editInvestment({ ...editingInvestment, ...data });
          } else {
            await addInvestment(data);
          }
        }}
      />

      {/* Fast Value Update Modal */}
      <ValueUpdateModal
        isOpen={!!updateValTarget}
        onClose={() => setUpdateValTarget(null)}
        investment={updateValTarget}
        onUpdate={async (id, val) => {
          await updateInvestmentCurrentValue(id, val);
        }}
      />

      {/* Detailed Investment View Modal */}
      <InvestmentDetailsModal
        isOpen={!!detailsTarget}
        onClose={() => setDetailsTarget(null)}
        investment={detailsTarget}
        onEdit={(inv) => {
          setEditingInvestment(inv);
          if (inv.type === 'Stocks') {
            setIsManualModalOpen(true);
          } else {
            setIsManualModalOpen(true);
          }
        }}
        onUpdateValue={(inv) => setUpdateValTarget(inv)}
        onDelete={(id) => removeInvestment(id)}
      />

      {/* Portfolio Rebalancer & Asset Allocation Modal */}
      <PortfolioRebalanceModal
        isOpen={isRebalanceModalOpen}
        onClose={() => setIsRebalanceModalOpen(false)}
        investments={investments}
      />
    </div>
  );
}
