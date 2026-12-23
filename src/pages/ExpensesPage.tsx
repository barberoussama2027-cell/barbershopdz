import React, { useMemo, useState } from 'react';
import { Plus, Trash, X, Receipt } from '@phosphor-icons/react';
import { useSalonData } from '../context/SalonDataContext';
import { useLanguage } from '../context/LanguageContext';
import type { ExpenseCategory, ExpenseType } from '../types';
import { getLocalDateString } from '../lib/periods';

const CATEGORIES: ExpenseCategory[] = [
  'loyer',
  'electricite',
  'produits',
  'lames',
  'cafe',
  'equipement',
  'autre',
];

export const ExpensesPage: React.FC = () => {
  const { expenses, addExpense, deleteExpense } = useSalonData();
  const { t, formatDZD } = useLanguage();

  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('produits');
  const [expenseType, setExpenseType] = useState<ExpenseType>('variable');
  const [amount, setAmount] = useState('');
  const [expenseDate, setExpenseDate] = useState(() => getLocalDateString());
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const totals = useMemo(() => {
    const fixed = expenses
      .filter((e) => e.expense_type === 'fixe')
      .reduce((s, e) => s + Number(e.amount), 0);
    const variable = expenses
      .filter((e) => e.expense_type === 'variable')
      .reduce((s, e) => s + Number(e.amount), 0);
    return { fixed, variable, total: fixed + variable };
  }, [expenses]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = Number(amount);
    if (!title.trim() || Number.isNaN(numAmount) || numAmount < 0) return;

    setSaving(true);
    const res = await addExpense({
      title,
      category,
      expense_type: expenseType,
      amount: numAmount,
      expense_date: expenseDate,
      notes,
    });
    setSaving(false);
    if (!res.error) {
      setTitle('');
      setAmount('');
      setNotes('');
      setModalOpen(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F8FAFC]">
            {t('expenses.title')}
          </h2>
          <p className="text-sm text-[#64748B] mt-1">{t('expenses.subtitle')}</p>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="lux-btn inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-[#2563EB] hover:bg-[#3B82F6] text-[#F8FAFC] font-bold text-sm transition cursor-pointer self-start"
        >
          <Plus weight="bold" className="w-4 h-4" />
          <span>{t('expenses.addExpense')}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-[#181B23] border border-[#262B38] p-5">
          <p className="text-xs font-semibold text-[#64748B]">{t('dashboard.totalExpenses')}</p>
          <p className="text-2xl font-bold text-[#FB7185] mt-2">{formatDZD(totals.total)}</p>
        </div>
        <div className="rounded-2xl bg-[#181B23] border border-[#262B38] p-5">
          <p className="text-xs font-semibold text-[#64748B]">{t('expenses.totalFixed')}</p>
          <p className="text-2xl font-bold text-[#F8FAFC] mt-2">{formatDZD(totals.fixed)}</p>
        </div>
        <div className="rounded-2xl bg-[#181B23] border border-[#262B38] p-5">
          <p className="text-xs font-semibold text-[#64748B]">{t('expenses.totalVariable')}</p>
          <p className="text-2xl font-bold text-[#3B82F6] mt-2">{formatDZD(totals.variable)}</p>
        </div>
      </div>

      <div className="rounded-2xl bg-[#181B23] border border-[#262B38] overflow-hidden">
        <div className="divide-y divide-[#262B38]">
          {expenses.map((exp) => (
            <div
              key={exp.id}
              className="flex items-center justify-between gap-4 p-4 hover:bg-[#13161D] transition"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#27131A] text-[#FB7185] flex items-center justify-center shrink-0">
                  <Receipt weight="regular" className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="font-semibold text-sm text-[#F8FAFC] truncate">{exp.title}</p>
                  <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-[#64748B]">
                    <span className="px-2 py-0.5 rounded-md bg-[#13161D] text-[#CBD5E1]">
                      {t(`expenses.categories.${exp.category}`)}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-md ${
                        exp.expense_type === 'fixe'
                          ? 'bg-[#131E33] text-[#38BDF8]'
                          : 'bg-[#13161D] text-[#3B82F6]'
                      }`}
                    >
                      {exp.expense_type === 'fixe' ? t('expenses.fixed') : t('expenses.variable')}
                    </span>
                    <span>{exp.expense_date}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <span className="font-bold text-[#FB7185] text-sm sm:text-base">
                  -{formatDZD(exp.amount)}
                </span>
                <button
                  onClick={() => void deleteExpense(exp.id)}
                  className="lux-btn-danger p-2 cursor-pointer"
                  title={t('app.delete')}
                >
                  <Trash weight="regular" className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
          {expenses.length === 0 && (
            <p className="text-center text-sm text-[#64748B] py-10">{t('app.noData')}</p>
          )}
        </div>
      </div>

      {modalOpen && (
        <div className="lux-modal-backdrop fixed inset-0 z-50 bg-black/75 flex items-end sm:items-center justify-center p-4">
          <div className="lux-modal-panel w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl bg-[#181B23] border border-[#262B38] p-6 shadow-xl">
            <div className="flex items-center justify-between mb-5">
              <h3 className="font-bold text-lg text-[#F8FAFC]">{t('expenses.addExpense')}</h3>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-[#64748B] hover:text-[#F8FAFC] hover:bg-[#13161D] cursor-pointer"
              >
                <X weight="bold" className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={(e) => void handleAdd(e)} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#CBD5E1] mb-1">
                  {t('expenses.expenseTitle')}
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={t('expenses.expenseTitlePlaceholder')}
                  className="w-full bg-[#13161D] border border-[#262B38] focus:border-[#3B82F6] rounded-xl px-3.5 py-2.5 text-sm text-[#F8FAFC] outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#CBD5E1] mb-1">
                    {t('expenses.category')}
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                    className="w-full bg-[#13161D] border border-[#262B38] focus:border-[#3B82F6] rounded-xl px-3 py-2.5 text-sm text-[#F8FAFC] outline-none"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {t(`expenses.categories.${c}`)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#CBD5E1] mb-1">
                    {t('expenses.type')}
                  </label>
                  <select
                    value={expenseType}
                    onChange={(e) => setExpenseType(e.target.value as ExpenseType)}
                    className="w-full bg-[#13161D] border border-[#262B38] focus:border-[#3B82F6] rounded-xl px-3 py-2.5 text-sm text-[#F8FAFC] outline-none"
                  >
                    <option value="variable">{t('expenses.variable')}</option>
                    <option value="fixe">{t('expenses.fixed')}</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#CBD5E1] mb-1">
                    {t('expenses.amount')}
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full bg-[#13161D] border border-[#262B38] focus:border-[#3B82F6] rounded-xl px-3.5 py-2.5 text-sm text-[#F8FAFC] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#CBD5E1] mb-1">
                    {t('app.date')}
                  </label>
                  <input
                    type="date"
                    required
                    value={expenseDate}
                    onChange={(e) => setExpenseDate(e.target.value)}
                    className="w-full bg-[#13161D] border border-[#262B38] focus:border-[#3B82F6] rounded-xl px-3.5 py-2.5 text-sm text-[#F8FAFC] outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#CBD5E1] mb-1">
                  {t('expenses.notes')}
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full bg-[#13161D] border border-[#262B38] focus:border-[#3B82F6] rounded-xl px-3.5 py-2.5 text-sm text-[#F8FAFC] outline-none"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="lux-btn-secondary flex-1 py-2.5 text-sm font-semibold cursor-pointer"
                >
                  {t('app.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="lux-btn flex-1 py-2.5 bg-[#2563EB] hover:bg-[#3B82F6] text-[#F8FAFC] text-sm font-bold cursor-pointer disabled:opacity-60"
                >
                  {t('app.save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
