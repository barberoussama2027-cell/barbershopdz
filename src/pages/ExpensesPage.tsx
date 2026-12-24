import React, { useCallback, useMemo, useState } from 'react';
import { Plus, Trash, X, Receipt } from '@phosphor-icons/react';
import { useSalonData } from '../context/SalonDataContext';
import { useLanguage } from '../context/LanguageContext';
import type { Expense, ExpenseCategory, ExpenseType } from '../types';
import { getSalonDateString } from '../lib/periods';
import { Toast } from '../components/Toast';
import { useConfirm } from '../components/ConfirmProvider';
import { useEscapeKey } from '../hooks/useEscapeKey';
import { formatActionError, useToast } from '../hooks/useToast';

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
  const confirm = useConfirm();

  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('produits');
  const [expenseType, setExpenseType] = useState<ExpenseType>('variable');
  const [amount, setAmount] = useState('');
  const [expenseDate, setExpenseDate] = useState(() => getSalonDateString());
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const { toast, showError } = useToast();

  const closeModal = useCallback(() => {
    if (!saving) setModalOpen(false);
  }, [saving]);
  useEscapeKey(modalOpen, closeModal);

  const openModal = () => {
    setExpenseDate(getSalonDateString());
    setErrorMsg(null);
    setModalOpen(true);
  };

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
    setErrorMsg(null);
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
    if (res.error) {
      setErrorMsg(formatActionError(res.error, t('app.actionError'), t('app.networkError')));
      return;
    }
    setTitle('');
    setAmount('');
    setNotes('');
    setModalOpen(false);
  };

  const handleDelete = async (expense: Expense) => {
    const accepted = await confirm({
      message: `${t('expenses.deleteConfirm')} (${expense.title})`,
      tone: 'danger',
      confirmLabel: t('app.delete'),
    });
    if (!accepted) return;
    const res = await deleteExpense(expense.id);
    if (res.error) {
      showError(formatActionError(res.error, t('app.actionError'), t('app.networkError')));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-ink">
            {t('expenses.title')}
          </h2>
          <p className="text-sm text-ink-3 mt-1">{t('expenses.subtitle')}</p>
        </div>
        <button
          onClick={openModal}
          className="lux-btn inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-brass hover:bg-brass-hover text-brass-ink font-bold text-sm transition cursor-pointer self-start"
        >
          <Plus weight="bold" className="w-4 h-4" />
          <span>{t('expenses.addExpense')}</span>
        </button>
      </div>

      <Toast message={toast?.message ?? null} tone={toast?.tone} />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-surface-2 border border-line p-5">
          <p className="text-xs font-semibold text-ink-3">{t('dashboard.totalExpenses')}</p>
          <p className="text-2xl font-bold text-danger mt-2">{formatDZD(totals.total)}</p>
        </div>
        <div className="rounded-2xl bg-surface-2 border border-line p-5">
          <p className="text-xs font-semibold text-ink-3">{t('expenses.totalFixed')}</p>
          <p className="text-2xl font-bold text-ink mt-2">{formatDZD(totals.fixed)}</p>
        </div>
        <div className="rounded-2xl bg-surface-2 border border-line p-5">
          <p className="text-xs font-semibold text-ink-3">{t('expenses.totalVariable')}</p>
          <p className="text-2xl font-bold text-brass mt-2">{formatDZD(totals.variable)}</p>
        </div>
      </div>

      <div className="rounded-2xl bg-surface-2 border border-line overflow-hidden">
        <div className="divide-y divide-line">
          {expenses.map((exp) => (
            <div
              key={exp.id}
              className="flex items-center justify-between gap-4 p-4 hover:bg-surface transition"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-danger-soft text-danger flex items-center justify-center shrink-0">
                  <Receipt weight="regular" className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="font-semibold text-sm text-ink truncate">{exp.title}</p>
                  <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-ink-3">
                    <span className="px-2 py-0.5 rounded-md bg-surface text-ink-2">
                      {t(`expenses.categories.${exp.category}`)}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-md ${
                        exp.expense_type === 'fixe'
                          ? 'bg-info/10 text-info'
                          : 'bg-surface text-brass'
                      }`}
                    >
                      {exp.expense_type === 'fixe' ? t('expenses.fixed') : t('expenses.variable')}
                    </span>
                    <span>{exp.expense_date}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <span className="font-bold text-danger text-sm sm:text-base">
                  -{formatDZD(exp.amount)}
                </span>
                <button
                  onClick={() => void handleDelete(exp)}
                  className="lux-btn-danger p-2 cursor-pointer"
                  title={t('app.delete')}
                  aria-label={`${t('app.delete')} — ${exp.title}`}
                >
                  <Trash weight="regular" className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
          {expenses.length === 0 && (
            <p className="text-center text-sm text-ink-3 py-10">{t('app.noData')}</p>
          )}
        </div>
      </div>

      {modalOpen && (
        <div
          className="lux-modal-backdrop fixed inset-0 z-50 bg-black/75 flex items-end sm:items-center justify-center p-4"
          onClick={closeModal}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="expense-modal-title"
            className="lux-modal-panel w-full max-w-md max-h-[90vh] overflow-y-auto rounded-t-modal sm:rounded-modal bg-surface-2 border border-line p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 mb-5">
              <h3 id="expense-modal-title" className="font-bold text-lg text-ink">
                {t('expenses.addExpense')}
              </h3>
              <button
                type="button"
                onClick={closeModal}
                aria-label={t('app.close')}
                className="p-1.5 rounded-lg text-ink-3 hover:text-ink hover:bg-surface cursor-pointer"
              >
                <X weight="bold" className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={(e) => void handleAdd(e)} className="space-y-4">
              <div>
                <label htmlFor="expense-title" className="block text-xs font-semibold text-ink-2 mb-1">
                  {t('expenses.expenseTitle')}
                </label>
                <input
                  id="expense-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={t('expenses.expenseTitlePlaceholder')}
                  className="w-full bg-surface border border-line focus:border-brass rounded-control px-3.5 py-2.5 text-base sm:text-sm text-ink placeholder:text-ink-3 outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="expense-category" className="block text-xs font-semibold text-ink-2 mb-1">
                    {t('expenses.category')}
                  </label>
                  <select
                    id="expense-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                    className="w-full bg-surface border border-line focus:border-brass rounded-control px-3 py-2.5 text-base sm:text-sm text-ink outline-none"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {t(`expenses.categories.${c}`)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="expense-type" className="block text-xs font-semibold text-ink-2 mb-1">
                    {t('expenses.type')}
                  </label>
                  <select
                    id="expense-type"
                    value={expenseType}
                    onChange={(e) => setExpenseType(e.target.value as ExpenseType)}
                    className="w-full bg-surface border border-line focus:border-brass rounded-control px-3 py-2.5 text-base sm:text-sm text-ink outline-none"
                  >
                    <option value="variable">{t('expenses.variable')}</option>
                    <option value="fixe">{t('expenses.fixed')}</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="expense-amount" className="block text-xs font-semibold text-ink-2 mb-1">
                    {t('expenses.amount')}
                  </label>
                  <input
                    id="expense-amount"
                    type="number"
                    min={0}
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full bg-surface border border-line focus:border-brass rounded-control px-3.5 py-2.5 text-base sm:text-sm text-ink outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="expense-date" className="block text-xs font-semibold text-ink-2 mb-1">
                    {t('app.date')}
                  </label>
                  <input
                    id="expense-date"
                    type="date"
                    required
                    value={expenseDate}
                    onChange={(e) => setExpenseDate(e.target.value)}
                    className="w-full bg-surface border border-line focus:border-brass rounded-control px-3.5 py-2.5 text-base sm:text-sm text-ink outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="expense-notes" className="block text-xs font-semibold text-ink-2 mb-1">
                  {t('expenses.notes')}
                </label>
                <input
                  id="expense-notes"
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full bg-surface border border-line focus:border-brass rounded-control px-3.5 py-2.5 text-base sm:text-sm text-ink outline-none"
                />
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="rounded-control bg-danger-soft border border-danger-line px-3 py-2 text-xs text-danger"
                >
                  {errorMsg}
                </div>
              )}

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={saving}
                  className="lux-btn-secondary flex-1 py-2.5 text-sm font-semibold cursor-pointer disabled:opacity-60"
                >
                  {t('app.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="lux-btn flex-1 py-2.5 bg-brass hover:bg-brass-hover text-brass-ink text-sm font-bold cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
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
