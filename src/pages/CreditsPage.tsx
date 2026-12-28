import React, { useCallback, useMemo, useState } from 'react';
import {
  Plus,
  Trash,
  PencilSimple,
  X,
  MagnifyingGlass,
  CheckCircle,
  Clock,
  CreditCard,
  Warning,
} from '@phosphor-icons/react';
import { useSalonData } from '../context/SalonDataContext';
import { useLanguage } from '../context/LanguageContext';
import type { Credit } from '../types';
import { getLocalDateString } from '../lib/periods';
import { Toast } from '../components/Toast';
import { useConfirm } from '../components/ConfirmProvider';
import { useEscapeKey } from '../hooks/useEscapeKey';
import { formatActionError, useToast } from '../hooks/useToast';

type CreditStatusFilter = 'all' | 'pending' | 'paid';

export const CreditsPage: React.FC = () => {
  const { credits, creditsLocalFallback, saveCredit, toggleCreditPaid, deleteCredit } =
    useSalonData();
  const { language, t, formatDZD } = useLanguage();
  const confirm = useConfirm();
  const { toast, showError } = useToast();

  const [searchQuery, setSearchQuery] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<CreditStatusFilter>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Credit | null>(null);
  const [clientName, setClientName] = useState('');
  const [amount, setAmount] = useState('');
  const [creditDate, setCreditDate] = useState(() => getLocalDateString());
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const closeModal = useCallback(() => {
    if (!saving) setModalOpen(false);
  }, [saving]);
  useEscapeKey(modalOpen, closeModal);

  const totals = useMemo(() => {
    const pendingList = credits.filter((c) => !c.is_paid);
    const paidList = credits.filter((c) => c.is_paid);
    return {
      pendingAmount: pendingList.reduce((s, c) => s + Number(c.amount), 0),
      paidAmount: paidList.reduce((s, c) => s + Number(c.amount), 0),
      pendingCount: pendingList.length,
    };
  }, [credits]);

  const filteredCredits = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return credits
      .filter((c) => {
        if (statusFilter === 'pending' && c.is_paid) return false;
        if (statusFilter === 'paid' && !c.is_paid) return false;
        if (dateFilter && c.credit_date !== dateFilter) return false;
        if (q && !c.client_name.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => {
        if (a.is_paid !== b.is_paid) return a.is_paid ? 1 : -1;
        return b.credit_date.localeCompare(a.credit_date);
      });
  }, [credits, searchQuery, dateFilter, statusFilter]);

  const openCreate = () => {
    setEditing(null);
    setClientName('');
    setAmount('');
    setCreditDate(getLocalDateString());
    setNotes('');
    setErrorMsg(null);
    setModalOpen(true);
  };

  const openEdit = (credit: Credit) => {
    setEditing(credit);
    setClientName(credit.client_name);
    setAmount(String(credit.amount));
    setCreditDate(credit.credit_date);
    setNotes(credit.notes ?? '');
    setErrorMsg(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const numAmount = Number(amount);
    if (!clientName.trim() || Number.isNaN(numAmount) || numAmount < 0 || !creditDate) {
      setErrorMsg(t('credits.invalidInput'));
      return;
    }

    setSaving(true);
    const res = await saveCredit({
      id: editing?.id,
      client_name: clientName,
      amount: numAmount,
      credit_date: creditDate,
      notes,
    });
    setSaving(false);

    if (res.error) {
      setErrorMsg(res.error);
      return;
    }
    setModalOpen(false);
  };

  const handleTogglePaid = async (credit: Credit) => {
    const res = await toggleCreditPaid(credit);
    if (res.error) {
      showError(formatActionError(res.error, t('app.actionError'), t('app.networkError')));
    }
  };

  const handleDelete = async (credit: Credit) => {
    const accepted = await confirm({
      message: `${t('credits.deleteConfirm')} (${credit.client_name})`,
      tone: 'danger',
      confirmLabel: t('app.delete'),
    });
    if (!accepted) return;
    const res = await deleteCredit(credit.id);
    if (res.error) {
      showError(formatActionError(res.error, t('app.actionError'), t('app.networkError')));
    }
  };

  return (
    <div className="space-y-6">
      <Toast message={toast?.message ?? null} tone={toast?.tone} />
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-ink">
            {t('credits.title')}
          </h2>
          <p className="text-sm text-ink-3 mt-1">{t('credits.subtitle')}</p>
        </div>
        <button
          onClick={openCreate}
          className="lux-btn inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-brass hover:bg-brass-hover text-brass-ink font-bold text-sm transition cursor-pointer self-start"
        >
          <Plus weight="bold" className="w-4 h-4" />
          <span>{t('credits.addCredit')}</span>
        </button>
      </div>

      {creditsLocalFallback && (
        <div className="flex items-start gap-2.5 px-4 py-3 rounded-xl bg-surface border border-line-strong text-warning text-xs">
          <Warning weight="fill" className="w-4 h-4 shrink-0 text-brass mt-0.5" />
          <span>{t('credits.sqlSyncNotice')}</span>
        </div>
      )}

      {/* 3 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="surface-card atelier-card-featured rounded-2xl border border-brass/30 p-5">
          <p className="text-xs font-semibold text-ink-3">{t('credits.totalPending')}</p>
          <p className="text-2xl font-bold text-brass mt-2">
            {formatDZD(totals.pendingAmount)}
          </p>
        </div>
        <div className="surface-card atelier-card rounded-2xl border border-line p-5">
          <p className="text-xs font-semibold text-ink-3">{t('credits.totalPaid')}</p>
          <p className="text-2xl font-bold text-success mt-2">
            {formatDZD(totals.paidAmount)}
          </p>
        </div>
        <div className="surface-card atelier-card rounded-2xl border border-line p-5">
          <p className="text-xs font-semibold text-ink-3">{t('credits.pendingCount')}</p>
          <p className="text-2xl font-bold text-ink mt-2">{totals.pendingCount}</p>
        </div>
      </div>

      {/* Filters: Search by name + Date + Status */}
      <div className="rounded-2xl bg-surface-2 border border-line p-4 flex flex-col lg:flex-row gap-3 lg:items-center lg:justify-between">
        <div className="flex flex-col sm:flex-row gap-3 flex-1">
          <div className="relative flex-1">
            <MagnifyingGlass weight="regular" className="w-4 h-4 text-ink-3 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('credits.searchByName')}
              aria-label={t('credits.searchByName')}
              className="w-full bg-surface border border-line focus:border-brass rounded-control ps-10 pe-3.5 py-2.5 text-base sm:text-sm text-ink placeholder:text-ink-3 outline-none"
            />
          </div>
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              aria-label={t('app.date')}
              className="bg-surface border border-line focus:border-brass rounded-control px-3.5 py-2.5 text-base sm:text-sm text-ink outline-none"
            />
            {dateFilter && (
              <button
                type="button"
                onClick={() => setDateFilter('')}
                className="p-2.5 rounded-control bg-surface hover:bg-line-strong text-ink-2 cursor-pointer"
                title={t('app.close')}
                aria-label={t('app.close')}
              >
                <X weight="bold" className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        <div className="lux-seg inline-flex gap-1 self-start lg:self-auto">
          {(['all', 'pending', 'paid'] as CreditStatusFilter[]).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              aria-pressed={statusFilter === st}
              className={`lux-seg-item px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                statusFilter === st ? 'lux-seg-item-active' : ''
              }`}
            >
              {t(`credits.filter.${st}`)}
            </button>
          ))}
        </div>
      </div>

      {/* Credits List */}
      <div className="atelier-card rounded-2xl border border-line overflow-hidden">
        <div className="divide-y divide-line">
          {filteredCredits.map((credit) => (
            <div
              key={credit.id}
              className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 hover:bg-surface transition ${
                credit.is_paid ? 'opacity-70' : ''
              }`}
            >
              <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    credit.is_paid
                      ? 'bg-success-soft text-success'
                      : 'bg-surface text-brass'
                  }`}
                >
                  <CreditCard weight="regular" className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-semibold text-sm sm:text-base text-ink truncate">
                      {credit.client_name}
                    </p>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold ${
                        credit.is_paid
                          ? 'bg-success-soft text-success'
                          : 'bg-surface text-brass'
                      }`}
                    >
                      {credit.is_paid ? (
                        <>
                          <CheckCircle weight="fill" className="w-3 h-3" />
                          {t('credits.paidBadge')}
                        </>
                      ) : (
                        <>
                          <Clock weight="regular" className="w-3 h-3" />
                          {t('credits.pendingBadge')}
                        </>
                      )}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-ink-3">
                    <span>
                      {new Date(credit.credit_date + 'T12:00:00').toLocaleDateString(
                        language === 'ar' ? 'ar-DZ' : 'fr-FR',
                        { day: '2-digit', month: '2-digit', year: 'numeric' }
                      )}
                    </span>
                    {credit.notes && <span>• {credit.notes}</span>}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
                <span
                  className={`font-bold text-base sm:text-lg ${
                    credit.is_paid ? 'text-success line-through' : 'text-brass'
                  }`}
                >
                  {formatDZD(credit.amount)}
                </span>

                <button
                  onClick={() => void handleTogglePaid(credit)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    credit.is_paid
                      ? 'bg-surface hover:bg-line-strong text-ink-2'
                      : 'bg-success-soft hover:bg-success-line text-success border border-success-line'
                  }`}
                >
                  {credit.is_paid ? t('credits.markUnpaid') : t('credits.markPaid')}
                </button>

                <button
                  onClick={() => openEdit(credit)}
                  className="lux-btn-secondary p-2 cursor-pointer"
                  title={t('app.edit')}
                  aria-label={`${t('app.edit')} — ${credit.client_name}`}
                >
                  <PencilSimple weight="regular" className="w-4 h-4" />
                </button>

                <button
                  onClick={() => void handleDelete(credit)}
                  className="lux-btn-danger p-2 cursor-pointer"
                  title={t('app.delete')}
                  aria-label={`${t('app.delete')} — ${credit.client_name}`}
                >
                  <Trash weight="regular" className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
          {filteredCredits.length === 0 && (
            <p className="text-sm text-ink-3 text-center py-10">{t('app.noData')}</p>
          )}
        </div>
      </div>

      {/* Modal Add / Edit */}
      {modalOpen && (
        <div
          className="lux-modal-backdrop fixed inset-0 z-50 bg-black/75 flex items-end sm:items-center justify-center p-4"
          onClick={closeModal}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="credit-modal-title"
            className="lux-modal-panel w-full max-w-md max-h-[90vh] overflow-y-auto rounded-t-modal sm:rounded-modal bg-surface-2 border border-line p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 mb-5">
              <h3 id="credit-modal-title" className="font-bold text-lg text-ink">
                {editing ? t('credits.editCredit') : t('credits.addCredit')}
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

            <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
              <div>
                <label htmlFor="credit-client" className="block text-xs font-semibold text-ink-2 mb-1">
                  {t('credits.clientName')}
                </label>
                <input
                  id="credit-client"
                  type="text"
                  required
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder={t('credits.clientNamePlaceholder')}
                  className="w-full bg-surface border border-line focus:border-brass rounded-control px-3.5 py-2.5 text-base sm:text-sm text-ink placeholder:text-ink-3 outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="credit-amount" className="block text-xs font-semibold text-ink-2 mb-1">
                    {t('credits.amount')}
                  </label>
                  <input
                    id="credit-amount"
                    type="number"
                    min={0}
                    step="50"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full bg-surface border border-line focus:border-brass rounded-control px-3.5 py-2.5 text-base sm:text-sm text-ink outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="credit-date" className="block text-xs font-semibold text-ink-2 mb-1">
                    {t('app.date')}
                  </label>
                  <input
                    id="credit-date"
                    type="date"
                    required
                    value={creditDate}
                    onChange={(e) => setCreditDate(e.target.value)}
                    className="w-full bg-surface border border-line focus:border-brass rounded-control px-3.5 py-2.5 text-base sm:text-sm text-ink outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="credit-notes" className="block text-xs font-semibold text-ink-2 mb-1">
                  {t('expenses.notes')}
                </label>
                <input
                  id="credit-notes"
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={t('credits.notesPlaceholder')}
                  className="w-full bg-surface border border-line focus:border-brass rounded-control px-3.5 py-2.5 text-base sm:text-sm text-ink placeholder:text-ink-3 outline-none"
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
