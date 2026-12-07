'use client';

import React, { useState } from 'react';
import { useFinance } from '@/lib/context/FinanceContext';
import { Modal } from '@/components/common/Modal';
import { formatCurrency } from '@/lib/formatters';
import { Asset, AssetCategory, Liability } from '@/types';
import {
  Landmark,
  Wallet,
  CreditCard,
  Plus,
  Edit2,
  Trash2,
} from 'lucide-react';

const FINANCIAL_SUBCATEGORIES = ['Bank Account', 'Cash', 'Emergency Savings', 'Treasury / Bonds', 'Other'];
const PHYSICAL_SUBCATEGORIES = ['Real Estate', 'Gold & Jewelry', 'Vehicle', 'Collectibles', 'Other'];
const LIABILITY_CATEGORIES = ['Credit Card', 'Personal Debt', 'Tax Payable', 'Medical / Utility Due', 'Other'];

export const BalanceSheetManager: React.FC = () => {
  const {
    assets,
    liabilities,
    liquidAssets,
    settings,
    addAsset,
    editAsset,
    removeAsset,
    addLiability,
    editLiability,
    removeLiability,
  } = useFinance();

  const sym = settings.currencySymbol || '₹';

  // Asset modal state
  const [assetModalOpen, setAssetModalOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState<Asset | null>(null);
  const [assetName, setAssetName] = useState('');
  const [assetCategory, setAssetCategory] = useState<AssetCategory>('Financial');
  const [assetSubcategory, setAssetSubcategory] = useState('Bank Account');
  const [assetValue, setAssetValue] = useState('');
  const [assetNotes, setAssetNotes] = useState('');
  const [isSavingAsset, setIsSavingAsset] = useState(false);

  // Liability modal state
  const [liabModalOpen, setLiabModalOpen] = useState(false);
  const [editingLiab, setEditingLiab] = useState<Liability | null>(null);
  const [liabName, setLiabName] = useState('');
  const [liabCategory, setLiabCategory] = useState('Credit Card');
  const [liabAmount, setLiabAmount] = useState('');
  const [liabMonthly, setLiabMonthly] = useState('');
  const [liabNotes, setLiabNotes] = useState('');
  const [isSavingLiab, setIsSavingLiab] = useState(false);

  const openAddAsset = () => {
    setEditingAsset(null);
    setAssetName('');
    setAssetCategory('Financial');
    setAssetSubcategory('Bank Account');
    setAssetValue('');
    setAssetNotes('');
    setAssetModalOpen(true);
  };

  const openEditAsset = (asset: Asset) => {
    setEditingAsset(asset);
    setAssetName(asset.name);
    setAssetCategory(asset.category);
    setAssetSubcategory(asset.subcategory || 'Bank Account');
    setAssetValue(asset.estimatedValue.toString());
    setAssetNotes(asset.notes || '');
    setAssetModalOpen(true);
  };

  const handleSaveAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(assetValue);
    if (!assetName.trim() || !Number.isFinite(val) || val < 0) return;

    setIsSavingAsset(true);
    try {
      if (editingAsset) {
        await editAsset({
          ...editingAsset,
          name: assetName.trim(),
          category: assetCategory,
          subcategory: assetSubcategory,
          estimatedValue: val,
          notes: assetNotes.trim() || undefined,
        });
      } else {
        await addAsset({
          name: assetName.trim(),
          category: assetCategory,
          subcategory: assetSubcategory,
          estimatedValue: val,
          notes: assetNotes.trim() || undefined,
        });
      }
      setAssetModalOpen(false);
    } finally {
      setIsSavingAsset(false);
    }
  };

  const openAddLiability = () => {
    setEditingLiab(null);
    setLiabName('');
    setLiabCategory('Credit Card');
    setLiabAmount('');
    setLiabMonthly('');
    setLiabNotes('');
    setLiabModalOpen(true);
  };

  const openEditLiability = (liab: Liability) => {
    setEditingLiab(liab);
    setLiabName(liab.name);
    setLiabCategory(liab.category || 'Credit Card');
    setLiabAmount(liab.amount.toString());
    setLiabMonthly(liab.monthlyPayment ? liab.monthlyPayment.toString() : '');
    setLiabNotes(liab.notes || '');
    setLiabModalOpen(true);
  };

  const handleSaveLiability = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(liabAmount);
    const monthly = parseFloat(liabMonthly);
    if (!liabName.trim() || !Number.isFinite(amt) || amt < 0) return;

    setIsSavingLiab(true);
    try {
      if (editingLiab) {
        await editLiability({
          ...editingLiab,
          name: liabName.trim(),
          category: liabCategory,
          amount: amt,
          monthlyPayment: Number.isFinite(monthly) && monthly >= 0 ? monthly : undefined,
          notes: liabNotes.trim() || undefined,
        });
      } else {
        await addLiability({
          name: liabName.trim(),
          category: liabCategory,
          amount: amt,
          monthlyPayment: Number.isFinite(monthly) && monthly >= 0 ? monthly : undefined,
          notes: liabNotes.trim() || undefined,
        });
      }
      setLiabModalOpen(false);
    } finally {
      setIsSavingLiab(false);
    }
  };

  const totalExplicitAssets = assets.reduce((sum, a) => sum + (a.estimatedValue || 0), 0);
  const totalExplicitLiabilities = liabilities.reduce((sum, l) => sum + (l.amount || 0), 0);
  const subcategoryOptions = assetCategory === 'Financial' ? FINANCIAL_SUBCATEGORIES : PHYSICAL_SUBCATEGORIES;

  return (
    <>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Custom Assets (Cash, Bank & Physical Property) */}
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <Landmark className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Cash, Bank &amp; Physical Assets
                </h3>
                <p className="text-xs text-slate-500">
                  Total {formatCurrency(totalExplicitAssets, { symbol: sym })} • Liquid Cash Pool {formatCurrency(liquidAssets, { symbol: sym })}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={openAddAsset}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-sky-600 hover:bg-sky-700 text-white shadow-sm transition-all"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Asset</span>
            </button>
          </div>

          {assets.length === 0 ? (
            <div className="py-8 text-center space-y-2 border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl">
              <Wallet className="w-6 h-6 text-slate-400 mx-auto" />
              <p className="text-xs text-slate-500 max-w-xs mx-auto">
                Add savings accounts, cash reserves, real estate, or vehicles to complete your net worth and emergency runway.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80 max-h-72 overflow-y-auto pr-1">
              {assets.map((asset) => (
                <div key={asset.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {asset.name}
                      </span>
                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        {asset.subcategory}
                      </span>
                    </div>
                    {asset.notes && (
                      <p className="text-[11px] text-slate-400 truncate mt-0.5">{asset.notes}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs font-black text-emerald-600 dark:text-emerald-400">
                      {formatCurrency(asset.estimatedValue, { symbol: sym })}
                    </span>
                    <button
                      type="button"
                      onClick={() => openEditAsset(asset)}
                      aria-label={`Edit asset ${asset.name}`}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-950/60 transition-colors"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeAsset(asset.id)}
                      aria-label={`Delete asset ${asset.name}`}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/60 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Non-Loan Liabilities */}
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                <CreditCard className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Non-Loan Liabilities
                </h3>
                <p className="text-xs text-slate-500">
                  Total {formatCurrency(totalExplicitLiabilities, { symbol: sym })} • Credit cards &amp; personal dues
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={openAddLiability}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/40 transition-all"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Liability</span>
            </button>
          </div>

          {liabilities.length === 0 ? (
            <div className="py-8 text-center space-y-2 border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl">
              <CreditCard className="w-6 h-6 text-slate-400 mx-auto" />
              <p className="text-xs text-slate-500 max-w-xs mx-auto">
                Track revolving credit card balances, informal debt, or unpaid tax dues separately from amortized bank loans.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80 max-h-72 overflow-y-auto pr-1">
              {liabilities.map((liab) => (
                <div key={liab.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {liab.name}
                      </span>
                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        {liab.category}
                      </span>
                    </div>
                    {(liab.notes || liab.monthlyPayment) && (
                      <p className="text-[11px] text-slate-400 truncate mt-0.5">
                        {liab.monthlyPayment ? `${formatCurrency(liab.monthlyPayment, { symbol: sym })}/mo` : ''}
                        {liab.monthlyPayment && liab.notes ? ' • ' : ''}
                        {liab.notes || ''}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs font-black text-rose-600 dark:text-rose-400">
                      {formatCurrency(liab.amount, { symbol: sym })}
                    </span>
                    <button
                      type="button"
                      onClick={() => openEditLiability(liab)}
                      aria-label={`Edit liability ${liab.name}`}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-950/60 transition-colors"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeLiability(liab.id)}
                      aria-label={`Delete liability ${liab.name}`}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/60 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Add / Edit Asset Modal */}
      <Modal
        isOpen={assetModalOpen}
        onClose={() => setAssetModalOpen(false)}
        title={editingAsset ? 'Edit Asset' : 'Add Cash or Physical Asset'}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSaveAsset} className="space-y-4">
          <div>
            <label htmlFor="bs-asset-name" className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Asset Name
            </label>
            <input
              id="bs-asset-name"
              type="text"
              required
              value={assetName}
              onChange={(e) => setAssetName(e.target.value)}
              placeholder="e.g. HDFC Savings Account, Home Equity"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="bs-asset-category" className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Asset Class
              </label>
              <select
                id="bs-asset-category"
                value={assetCategory}
                onChange={(e) => {
                  const nextCat = e.target.value as AssetCategory;
                  setAssetCategory(nextCat);
                  setAssetSubcategory(nextCat === 'Financial' ? 'Bank Account' : 'Real Estate');
                }}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white"
              >
                <option value="Financial">Financial (Liquid / Debt)</option>
                <option value="Physical">Physical Property</option>
              </select>
            </div>

            <div>
              <label htmlFor="bs-asset-sub" className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Subcategory
              </label>
              <select
                id="bs-asset-sub"
                value={assetSubcategory}
                onChange={(e) => setAssetSubcategory(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white"
              >
                {subcategoryOptions.map((sub) => (
                  <option key={sub} value={sub}>
                    {sub}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="bs-asset-val" className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Estimated Value ({sym})
            </label>
            <input
              id="bs-asset-val"
              type="number"
              min="0"
              step="any"
              required
              value={assetValue}
              onChange={(e) => setAssetValue(e.target.value)}
              placeholder="e.g. 250000"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-sm font-bold text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label htmlFor="bs-asset-notes" className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Notes (Optional)
            </label>
            <input
              id="bs-asset-notes"
              type="text"
              value={assetNotes}
              onChange={(e) => setAssetNotes(e.target.value)}
              placeholder="Emergency reserve / joint account"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAssetModalOpen(false)}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSavingAsset}
              className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-50"
            >
              {isSavingAsset ? 'Saving...' : editingAsset ? 'Update Asset' : 'Save Asset'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Add / Edit Liability Modal */}
      <Modal
        isOpen={liabModalOpen}
        onClose={() => setLiabModalOpen(false)}
        title={editingLiab ? 'Edit Liability' : 'Add Non-Loan Liability'}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSaveLiability} className="space-y-4">
          <div>
            <label htmlFor="bs-liab-name" className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Liability Name
            </label>
            <input
              id="bs-liab-name"
              type="text"
              required
              value={liabName}
              onChange={(e) => setLiabName(e.target.value)}
              placeholder="e.g. HDFC Regalia Statement Due"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label htmlFor="bs-liab-cat" className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Category
            </label>
            <select
              id="bs-liab-cat"
              value={liabCategory}
              onChange={(e) => setLiabCategory(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white"
            >
              {LIABILITY_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="bs-liab-amt" className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Outstanding ({sym})
              </label>
              <input
                id="bs-liab-amt"
                type="number"
                min="0"
                step="any"
                required
                value={liabAmount}
                onChange={(e) => setLiabAmount(e.target.value)}
                placeholder="e.g. 32000"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-sm font-bold text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="bs-liab-monthly" className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Monthly Payment ({sym})
              </label>
              <input
                id="bs-liab-monthly"
                type="number"
                min="0"
                step="any"
                value={liabMonthly}
                onChange={(e) => setLiabMonthly(e.target.value)}
                placeholder="Optional"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div>
            <label htmlFor="bs-liab-notes" className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Notes (Optional)
            </label>
            <input
              id="bs-liab-notes"
              type="text"
              value={liabNotes}
              onChange={(e) => setLiabNotes(e.target.value)}
              placeholder="Due date or payoff notes"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setLiabModalOpen(false)}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSavingLiab}
              className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50"
            >
              {isSavingLiab ? 'Saving...' : editingLiab ? 'Update Liability' : 'Save Liability'}
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
};
