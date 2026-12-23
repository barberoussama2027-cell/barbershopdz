import React, { useMemo, useState } from 'react';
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

type CreditStatusFilter = 'all' | 'pending' | 'paid';

export const CreditsPage: React.FC = () => {
  const { credits, creditsLocalFallback, saveCredit, toggleCreditPaid, deleteCredit } =
    useSalonData();
  const { language, t, formatDZD } = useLanguage();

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

  const handleDelete = async (credit: Credit) => {
    if (!window.confirm(t('credits.deleteConfirm'))) return;
    await deleteCredit(credit.id);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F8FAFC]">
            {t('credits.title')}
          </h2>
          <p className="text-sm text-[#64748B] mt-1">{t('credits.subtitle')}</p>
        </div>
        <button
          onClick={openCreate}
          className="lux-btn inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-[#2563EB] hover:bg-[#3B82F6] text-[#F8FAFC] font-bold text-sm transition cursor-pointer self-start"
        >
          <Plus weight="bold" className="w-4 h-4" />
          <span>{t('credits.addCredit')}</span>
        </button>
      </div>

      {creditsLocalFallback && (
        <div className="flex items-start gap-2.5 px-4 py-3 rounded-xl bg-[#13161D] border border-[#363D4F] text-[#F59E0B] text-xs">
          <Warning weight="fill" className="w-4 h-4 shrink-0 text-[#3B82F6] mt-0.5" />
          <span>{t('credits.sqlSyncNotice')}</span>
        </div>
      )}

      {/* 3 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="premium-card rounded-2xl border border-[#262B38] p-5">
          <p className="text-xs font-semibold text-[#64748B]">{t('credits.totalPending')}</p>
          <p className="text-2xl font-bold text-[#3B82F6] mt-2">
            {formatDZD(totals.pendingAmount)}
          </p>
        </div>
        <div className="premium-card rounded-2xl border border-[#262B38] p-5">
          <p className="text-xs font-semibold text-[#64748B]">{t('credits.totalPaid')}</p>
          <p className="text-2xl font-bold text-[#34D399] mt-2">
            {formatDZD(totals.paidAmount)}
          </p>
        </div>
        <div className="premium-card rounded-2xl border border-[#262B38] p-5">
          <p className="text-xs font-semibold text-[#64748B]">{t('credits.pendingCount')}</p>
          <p className="text-2xl font-bold text-[#F8FAFC] mt-2">{totals.pendingCount}</p>
        </div>
      </div>

      {/* Filters: Search by name + Date + Status */}
      <div className="rounded-2xl bg-[#181B23] border border-[#262B38] p-4 flex flex-col lg:flex-row gap-3 lg:items-center lg:justify-between">
        <div className="flex flex-col sm:flex-row gap-3 flex-1">
          <div className="relative flex-1">
            <MagnifyingGlass weight="regular" className="w-4 h-4 text-[#64748B] absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('credits.searchByName')}
              className="w-full bg-[#13161D] border border-[#262B38] focus:border-[#3B82F6] rounded-xl ps-10 pe-3.5 py-2.5 text-sm text-[#F8FAFC] outline-none"
            />
          </div>
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="bg-[#13161D] border border-[#262B38] focus:border-[#3B82F6] rounded-xl px-3.5 py-2.5 text-sm text-[#F8FAFC] outline-none"
            />
            {dateFilter && (
              <button
                onClick={() => setDateFilter('')}
                className="px-2.5 py-2 rounded-xl bg-[#13161D] hover:bg-[#363D4F] text-xs text-[#CBD5E1] cursor-pointer"
                title={t('app.close')}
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
              onClick={() => setStatusFilter(st)}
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
      <div className="rounded-2xl bg-[#181B23] border border-[#262B38] overflow-hidden">
        <div className="divide-y divide-[#262B38]">
          {filteredCredits.map((credit) => (
            <div
              key={credit.id}
              className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 hover:bg-[#13161D] transition ${
                credit.is_paid ? 'opacity-70' : ''
              }`}
            >
              <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    credit.is_paid
                      ? 'bg-[#0D231E] text-[#34D399]'
                      : 'bg-[#13161D] text-[#3B82F6]'
                  }`}
                >
                  <CreditCard weight="regular" className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-semibold text-sm sm:text-base text-[#F8FAFC] truncate">
                      {credit.client_name}
                    </p>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                        credit.is_paid
                          ? 'bg-[#0D231E] text-[#34D399]'
                          : 'bg-[#13161D] text-[#3B82F6]'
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
                  <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-[#64748B]">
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
                    credit.is_paid ? 'text-[#34D399] line-through' : 'text-[#3B82F6]'
                  }`}
                >
                  {formatDZD(credit.amount)}
                </span>

                <button
                  onClick={() => void toggleCreditPaid(credit)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    credit.is_paid
                      ? 'bg-[#13161D] hover:bg-[#363D4F] text-[#CBD5E1]'
                      : 'bg-[#0D231E] hover:bg-[#112E26] text-[#34D399] border border-[#1B4B3E]'
                  }`}
                >
                  {credit.is_paid ? t('credits.markUnpaid') : t('credits.markPaid')}
                </button>

                <button
                  onClick={() => openEdit(credit)}
                  className="lux-btn-secondary p-2 cursor-pointer"
                  title={t('app.edit')}
                >
                  <PencilSimple weight="regular" className="w-4 h-4" />
                </button>

                <button
                  onClick={() => void handleDelete(credit)}
                  className="lux-btn-danger p-2 cursor-pointer"
                  title={t('app.delete')}
                >
                  <Trash weight="regular" className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
          {filteredCredits.length === 0 && (
            <p className="text-sm text-[#64748B] text-center py-10">{t('app.noData')}</p>
          )}
        </div>
      </div>

      {/* Modal Add / Edit */}
      {modalOpen && (
        <div className="lux-modal-backdrop fixed inset-0 z-50 bg-black/75 flex items-end sm:items-center justify-center p-4">
          <div className="lux-modal-panel w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl bg-[#181B23] border border-[#262B38] p-6 shadow-xl">
            <div className="flex items-center justify-between mb-5">
              <h3 className="font-bold text-lg text-[#F8FAFC]">
                {editing ? t('credits.editCredit') : t('credits.addCredit')}
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-[#64748B] hover:text-[#F8FAFC] hover:bg-[#13161D] cursor-pointer"
              >
                <X weight="bold" className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#CBD5E1] mb-1">
                  {t('credits.clientName')}
                </label>
                <input
                  type="text"
                  required
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder={t('credits.clientNamePlaceholder')}
                  className="w-full bg-[#13161D] border border-[#262B38] focus:border-[#3B82F6] rounded-xl px-3.5 py-2.5 text-sm text-[#F8FAFC] outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#CBD5E1] mb-1">
                    {t('credits.amount')}
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="50"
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
                    value={creditDate}
                    onChange={(e) => setCreditDate(e.target.value)}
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
                  placeholder={t('credits.notesPlaceholder')}
                  className="w-full bg-[#13161D] border border-[#262B38] focus:border-[#3B82F6] rounded-xl px-3.5 py-2.5 text-sm text-[#F8FAFC] outline-none"
                />
              </div>

              {errorMsg && (
                <div className="rounded-xl bg-[#27131A] border border-[#5B1D2D] px-3 py-2 text-xs text-[#FB7185]">
                  {errorMsg}
                </div>
              )}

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
