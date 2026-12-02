'use client';

import React, { useState } from 'react';
import dynamic from 'next/dynamic';
import { useFinance } from '@/lib/context/FinanceContext';
import { formatCurrency, formatPercent, formatMonthYear, parseDateSafe } from '@/lib/formatters';
import { Goal } from '@/types';
import { calculateGoalsPace } from '@/lib/calculations';
import {
  Target,
  Plus,
  Calendar,
  Sparkles,
  Edit2,
  Trash2,
  DollarSign,
  CheckCircle2,
} from 'lucide-react';

const GoalModal = dynamic(
  () => import('@/components/goals/GoalModal').then((m) => m.GoalModal),
  { ssr: false }
);
const ContributeModal = dynamic(
  () => import('@/components/goals/ContributeModal').then((m) => m.ContributeModal),
  { ssr: false }
);

export default function GoalsPage() {
  const {
    goals,
    monthlySavings,
    settings,
    addGoal,
    editGoal,
    contributeToGoal,
    removeGoal,
  } = useFinance();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  const [contributeTarget, setContributeTarget] = useState<Goal | null>(null);

  // Aggregate metrics
  const totalTarget = goals.reduce((sum, g) => sum + g.targetAmount, 0);
  const totalSaved = goals.reduce((sum, g) => sum + g.currentAmount, 0);
  const totalRemaining = Math.max(0, totalTarget - totalSaved);
  const overallProgress = totalTarget > 0 ? (totalSaved / totalTarget) * 100 : 0;
  const completedGoalsCount = goals.filter((g) => g.targetAmount > 0 && g.currentAmount >= g.targetAmount).length;

  const paceAnalysis = React.useMemo(
    () => calculateGoalsPace(goals, monthlySavings),
    [goals, monthlySavings]
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
            Financial Goals
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Turn dreams into structured monthly milestones. Track emergency funds, education, gadgets, and homes.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingGoal(null);
            setIsModalOpen(true);
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-sky-600 hover:bg-sky-700 text-white shadow-sm shadow-sky-600/30 transition-all self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Create New Goal</span>
        </button>
      </div>

      {/* Aggregate Progress Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">Total Target</span>
          <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white mt-1">
            {formatCurrency(totalTarget, { symbol: settings.currencySymbol, compact: true })}
          </div>
          <span className="text-xs text-slate-400 mt-1 block">
            Across {goals.length} active financial goals
          </span>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">Total Saved</span>
          <div className="text-2xl sm:text-3xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
            {formatCurrency(totalSaved, { symbol: settings.currencySymbol, compact: true })}
          </div>
          <span className="text-xs text-slate-400 mt-1 block">
            {formatCurrency(totalSaved, { symbol: settings.currencySymbol })} accumulated
          </span>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">Remaining Balance</span>
          <div className="text-2xl sm:text-3xl font-black text-sky-600 dark:text-sky-400 mt-1">
            {formatCurrency(totalRemaining, { symbol: settings.currencySymbol, compact: true })}
          </div>
          <span className="text-xs text-slate-400 mt-1 block">
            {formatCurrency(totalRemaining, { symbol: settings.currencySymbol })} to reach 100%
          </span>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">Goal Success</span>
          <div className="text-2xl sm:text-3xl font-black text-purple-600 dark:text-purple-400 mt-1">
            {formatPercent(overallProgress, 1)}
          </div>
          <span className="text-xs text-slate-400 mt-1 block">
            {completedGoalsCount} of {goals.length} goals achieved
          </span>
        </div>
      </div>

      {/* Goal Pace & Savings Feasibility Banner */}
      {goals.length > 0 && (
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                <Target className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-black text-slate-900 dark:text-white">
                    Goal Milestone Feasibility & Savings Pace
                  </h3>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${paceAnalysis.statusBadgeColor}`}>
                    {paceAnalysis.statusLabel}
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Algorithmic feasibility check: compares your required goal velocity against authentic net monthly savings.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                Required Goal Inflow
              </span>
              <span className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                {formatCurrency(paceAnalysis.totalRequiredMonthly, { symbol: settings.currencySymbol })}/mo
              </span>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                Monthly Savings Available
              </span>
              <span className="text-base sm:text-lg font-black text-emerald-600 dark:text-emerald-400">
                {formatCurrency(monthlySavings, { symbol: settings.currencySymbol })}/mo
              </span>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                Monthly Pace Status
              </span>
              <span className={`text-base sm:text-lg font-black ${
                paceAnalysis.netSurplusOrDeficit >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
              }`}>
                {paceAnalysis.netSurplusOrDeficit >= 0 ? '+' : '-'}
                {formatCurrency(Math.abs(paceAnalysis.netSurplusOrDeficit), { symbol: settings.currencySymbol })}/mo
              </span>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                Milestones In Progress
              </span>
              <span className="text-base sm:text-lg font-black text-purple-600 dark:text-purple-400">
                {paceAnalysis.activeGoalsCount} {paceAnalysis.activeGoalsCount === 1 ? 'Goal' : 'Goals'}
              </span>
            </div>
          </div>

          <p className="text-xs text-slate-600 dark:text-slate-400 flex items-start gap-2 pt-1">
            <Sparkles className="w-3.5 h-3.5 text-sky-500 shrink-0 mt-0.5" />
            <span>{paceAnalysis.summaryMessage}</span>
          </p>
        </div>
      )}

      {/* Goals Grid */}
      {goals.length === 0 ? (
        <div className="p-12 text-center rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
          <div className="w-12 h-12 rounded-2xl bg-purple-50 dark:bg-purple-950 flex items-center justify-center text-purple-600 dark:text-purple-400 mx-auto mb-3">
            <Target className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white mb-1">No goals created yet</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto mb-4">
            Create a goal to calculate required monthly savings. Common goals include a 6-Month Emergency Fund, Laptop
            Upgrade, Car Down Payment, or Vacation.
          </p>
          <button
            type="button"
            onClick={() => {
              setEditingGoal(null);
              setIsModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-sky-600 hover:bg-sky-700 text-white shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>Create Your First Goal</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {goals.map((goal) => {
            const percent = goal.targetAmount > 0 ? (goal.currentAmount / goal.targetAmount) * 100 : 0;
            const remaining = Math.max(0, goal.targetAmount - goal.currentAmount);
            const isCompleted = goal.targetAmount > 0 && goal.currentAmount >= goal.targetAmount;

            // Compute remaining months & overdue state
            const tDate = parseDateSafe(goal.targetDate);
            const now = new Date();
            const rawMonthsDiff = !isNaN(tDate.getTime())
              ? (tDate.getFullYear() - now.getFullYear()) * 12 + (tDate.getMonth() - now.getMonth())
              : 1;
            const isOverdue = !isCompleted && rawMonthsDiff < 0;
            const monthsLeft = Math.max(1, rawMonthsDiff);
            const reqMonthly = remaining > 0 ? Math.ceil(remaining / monthsLeft) : 0;

            return (
              <div
                key={goal.id}
                className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm hover:shadow-md transition-all flex flex-col justify-between space-y-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400">
                      {goal.category}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label={`Edit goal ${goal.name}`}
                        onClick={() => {
                          setEditingGoal(goal);
                          setIsModalOpen(true);
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                        title="Edit goal"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete goal ${goal.name}`}
                        onClick={() => {
                          if (confirm(`Delete goal "${goal.name}"?`)) {
                            removeGoal(goal.id);
                          }
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                        title="Delete goal"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <h3 className="text-base font-black text-slate-900 dark:text-white leading-snug">{goal.name}</h3>

                  {goal.description && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">{goal.description}</p>
                  )}
                </div>

                {/* Progress bar and metrics */}
                <div className="space-y-3 pt-2">
                  <div className="flex justify-between items-baseline text-xs">
                    <span className="font-bold text-slate-900 dark:text-white text-base">
                      {formatCurrency(goal.currentAmount, { symbol: settings.currencySymbol })}
                    </span>
                    <span className="text-slate-400">
                      / {formatCurrency(goal.targetAmount, { symbol: settings.currencySymbol })}
                    </span>
                  </div>

                  <div className="w-full h-3 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        isCompleted ? 'bg-emerald-500' : percent > 60 ? 'bg-sky-500' : 'bg-purple-500'
                      }`}
                      style={{ width: `${Math.min(100, percent)}%` }}
                    />
                  </div>

                  <div className="flex justify-between items-center text-xs font-semibold">
                    <span className={isCompleted ? 'text-emerald-600 font-bold flex items-center gap-1' : 'text-slate-600 dark:text-slate-300'}>
                      {isCompleted ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" /> Goal Achieved!
                        </>
                      ) : (
                        `${formatPercent(percent, 0)} completed`
                      )}
                    </span>
                    <span className="text-slate-400">
                      Remaining: {formatCurrency(remaining, { symbol: settings.currencySymbol })}
                    </span>
                  </div>
                </div>

                {/* Target Timeline and Monthly Contribution */}
                <div className="p-3 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-100 dark:border-slate-800 space-y-1.5 text-xs">
                  <div className="flex justify-between items-center text-slate-500">
                    <span className="flex items-center gap-1 text-[11px]">
                      <Calendar className="w-3 h-3" /> Target Date
                    </span>
                    <div className="flex items-center gap-1.5">
                      {isOverdue && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900/50">
                          Overdue
                        </span>
                      )}
                      <span className="font-bold text-slate-800 dark:text-slate-200">
                        {formatMonthYear(goal.targetDate)}
                      </span>
                    </div>
                  </div>

                  {!isCompleted && (
                    <div className="flex justify-between items-center text-slate-500">
                      <span className="text-[11px]">{isOverdue ? 'Catch-up Required' : 'Required Monthly'}</span>
                      <span className={`font-bold ${isOverdue ? 'text-rose-600 dark:text-rose-400' : 'text-sky-600 dark:text-sky-400'}`}>
                        {formatCurrency(reqMonthly, { symbol: settings.currencySymbol })}/mo
                      </span>
                    </div>
                  )}
                </div>

                {/* Action button */}
                <button
                  type="button"
                  onClick={() => setContributeTarget(goal)}
                  className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-sky-600 dark:hover:bg-sky-700 text-white text-xs font-bold shadow-sm transition-all flex items-center justify-center gap-1.5"
                >
                  <DollarSign className="w-3.5 h-3.5" />
                  <span>Log Contribution</span>
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Goal Modal */}
      <GoalModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingGoal(null);
        }}
        initialData={editingGoal}
        onSave={async (data) => {
          if (editingGoal) {
            await editGoal({ ...editingGoal, ...data });
          } else {
            await addGoal(data);
          }
        }}
      />

      {/* Contribute Modal */}
      <ContributeModal
        isOpen={!!contributeTarget}
        onClose={() => setContributeTarget(null)}
        goal={contributeTarget}
        onContribute={async (id, amt) => {
          await contributeToGoal(id, amt);
        }}
      />
    </div>
  );
}
