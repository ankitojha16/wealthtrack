'use client';

import React, { useMemo } from 'react';
import { Transaction } from '@/types';
import { detectSubscriptions } from '@/lib/calculations';
import { formatCurrency, formatPercent } from '@/lib/formatters';
import {
  Repeat,
  Tv,
  Wifi,
  Zap,
  Home,
  Shield,
  Dumbbell,
  ArrowRight,
  Sparkles,
  Calendar,
  AlertCircle,
} from 'lucide-react';

interface RecurringBurnCardProps {
  transactions: Transaction[];
  monthlyIncome: number;
  currencySymbol: string;
  onOpenSubscriptionsManager: () => void;
}

export const RecurringBurnCard: React.FC<RecurringBurnCardProps> = ({
  transactions,
  monthlyIncome,
  currencySymbol,
  onOpenSubscriptionsManager,
}) => {
  const summary = useMemo(() => detectSubscriptions(transactions), [transactions]);
  const { subscriptions, totalMonthlyBurn, totalAnnualCost, count } = summary;

  const incomePercent = monthlyIncome > 0 ? (totalMonthlyBurn / monthlyIncome) * 100 : 0;

  const getServiceIcon = (name: string) => {
    const n = name.toLowerCase();
    if (n.includes('netflix') || n.includes('prime') || n.includes('youtube') || n.includes('tv') || n.includes('hotstar') || n.includes('disney') || n.includes('hulu')) {
      return <Tv className="w-3.5 h-3.5 text-rose-500" />;
    }
    if (n.includes('wifi') || n.includes('broadband') || n.includes('internet') || n.includes('fiber')) {
      return <Wifi className="w-3.5 h-3.5 text-sky-500" />;
    }
    if (n.includes('electricity') || n.includes('power') || n.includes('water') || n.includes('gas') || n.includes('utility')) {
      return <Zap className="w-3.5 h-3.5 text-amber-500" />;
    }
    if (n.includes('rent') || n.includes('maintenance') || n.includes('housing')) {
      return <Home className="w-3.5 h-3.5 text-emerald-500" />;
    }
    if (n.includes('gym') || n.includes('fitness') || n.includes('cult')) {
      return <Dumbbell className="w-3.5 h-3.5 text-indigo-500" />;
    }
    if (n.includes('insurance') || n.includes('policy') || n.includes('lic')) {
      return <Shield className="w-3.5 h-3.5 text-purple-500" />;
    }
    return <Repeat className="w-3.5 h-3.5 text-slate-500" />;
  };

  const getImpactBadge = () => {
    if (incomePercent === 0) return null;
    if (incomePercent <= 20) {
      return (
        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
          Healthy ({formatPercent(incomePercent, 1)} of income)
        </span>
      );
    }
    if (incomePercent <= 40) {
      return (
        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
          Moderate ({formatPercent(incomePercent, 1)} of income)
        </span>
      );
    }
    return (
      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
        High Commitment ({formatPercent(incomePercent, 1)} of income)
      </span>
    );
  };

  if (count === 0) {
    return (
      <div className="p-5 rounded-3xl bg-gradient-to-r from-purple-500/5 via-sky-500/5 to-transparent border border-purple-200/60 dark:border-purple-900/40 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-2xl bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
            <Repeat className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                Recurring Commitments & Subscriptions
              </h3>
              <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-purple-100 dark:bg-purple-950/80 text-purple-700 dark:text-purple-300">
                Auto-Detection
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Prevent subscription creep. Track recurring services like Netflix, Rent, Broadband, and Gym.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenSubscriptionsManager}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-purple-600 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/60 border border-purple-200 dark:border-purple-800 hover:bg-purple-100 dark:hover:bg-purple-900/60 transition-all shrink-0"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Manage Subscriptions</span>
        </button>
      </div>
    );
  }

  return (
    <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
            <Repeat className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                Recurring Commitments & Subscriptions
              </h3>
              {getImpactBadge()}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Fixed monthly overhead locked into auto-debits, recurring bills, and memberships.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenSubscriptionsManager}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-purple-600 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/60 border border-purple-200 dark:border-purple-800 hover:bg-purple-100 dark:hover:bg-purple-900/60 transition-all self-start sm:self-auto"
        >
          <span>Manage All ({count})</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Aggregate Metrics Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
            Committed Monthly
          </span>
          <span className="text-base sm:text-lg font-black text-rose-600 dark:text-rose-400">
            {formatCurrency(totalMonthlyBurn, { symbol: currencySymbol })}
          </span>
        </div>

        <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
            Annual Commitment
          </span>
          <span className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
            {formatCurrency(totalAnnualCost, { symbol: currencySymbol })}
          </span>
        </div>

        <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
            Active Subscriptions
          </span>
          <span className="text-base sm:text-lg font-black text-purple-600 dark:text-purple-400">
            {count} {count === 1 ? 'Service' : 'Services'}
          </span>
        </div>

        <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
            Income Locked
          </span>
          <span className="text-base sm:text-lg font-black text-sky-600 dark:text-sky-400">
            {monthlyIncome > 0 ? formatPercent(incomePercent, 1) : 'N/A'}
          </span>
        </div>
      </div>

      {/* Preview Chips of Top Subscriptions */}
      <div className="pt-2">
        <div className="flex items-center gap-1.5 text-xs text-slate-500 mb-2 font-medium">
          <Calendar className="w-3.5 h-3.5 text-slate-400" />
          <span>Active commitments preview:</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {subscriptions.slice(0, 6).map((sub) => (
            <div
              key={sub.id}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/60 text-xs shadow-2xs"
            >
              <div className="w-5 h-5 rounded-lg bg-white dark:bg-slate-900 flex items-center justify-center shrink-0 border border-slate-200/50 dark:border-slate-700">
                {getServiceIcon(sub.name)}
              </div>
              <span className="font-bold text-slate-800 dark:text-slate-200 capitalize">
                {sub.name}
              </span>
              <span className="font-extrabold text-slate-900 dark:text-white">
                {formatCurrency(sub.amount, { symbol: currencySymbol })}/mo
              </span>
            </div>
          ))}

          {count > 6 && (
            <button
              type="button"
              onClick={onOpenSubscriptionsManager}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors"
            >
              <span>+{count - 6} more</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
