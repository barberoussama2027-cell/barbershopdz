import React, { useMemo, useState } from 'react';
import {
  Plus,
  Trash2,
  Edit3,
  X,
  Search,
  CheckCircle2,
  Clock,
  CreditCard,
  AlertTriangle,
} from 'lucide-react';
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
          <h2 className="font-display text-2xl sm:text-3xl font-bold gold-gradient-text">
            {t('credits.title')}
          </h2>
          <p className="text-sm text-slate-400 mt-1">{t('credits.subtitle')}</p>
        </div>
        <button
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold text-sm shadow-lg shadow-amber-500/20 transition cursor-pointer self-start"
        >
          <Plus className="w-4 h-4" />
          <span>{t('credits.addCredit')}</span>
        </button>
      </div>

      {creditsLocalFallback && (
        <div className="flex items-start gap-2.5 px-4 py-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs">
          <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400 mt-0.5" />
          <span>{t('credits.sqlSyncNotice')}</span>
        </div>
      )}

      {/* 3 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="premium-card rounded-2xl border border-amber-500/25 p-5">
          <p className="text-xs font-semibold text-slate-400">{t('credits.totalPending')}</p>
          <p className="text-2xl font-bold text-amber-400 mt-2">
            {formatDZD(totals.pendingAmount)}
          </p>
        </div>
        <div className="premium-card rounded-2xl border border-emerald-500/20 p-5">
          <p className="text-xs font-semibold text-slate-400">{t('credits.totalPaid')}</p>
          <p className="text-2xl font-bold text-emerald-400 mt-2">
            {formatDZD(totals.paidAmount)}
          </p>
        </div>
        <div className="premium-card rounded-2xl border border-slate-800 p-5">
          <p className="text-xs font-semibold text-slate-400">{t('credits.pendingCount')}</p>
          <p className="text-2xl font-bold text-white mt-2">{totals.pendingCount}</p>
        </div>
      </div>

      {/* Filters: Search by name + Date + Status */}
      <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-4 flex flex-col lg:flex-row gap-3 lg:items-center lg:justify-between">
        <div className="flex flex-col sm:flex-row gap-3 flex-1">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('credits.searchByName')}
              className="w-full bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl ps-10 pe-3.5 py-2.5 text-sm text-white outline-none"
            />
          </div>
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-sm text-white outline-none"
            />
            {dateFilter && (
              <button
                onClick={() => setDateFilter('')}
                className="px-2.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs text-slate-300 cursor-pointer"
                title={t('app.close')}
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        <div className="inline-flex p-1 rounded-xl bg-slate-950 border border-slate-800 self-start lg:self-auto">
          {(['all', 'pending', 'paid'] as CreditStatusFilter[]).map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                statusFilter === st
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {t(`credits.filter.${st}`)}
            </button>
          ))}
        </div>
      </div>

      {/* Credits List */}
      <div className="rounded-2xl bg-slate-900/80 border border-slate-800 overflow-hidden">
        <div className="divide-y divide-slate-800/80">
          {filteredCredits.map((credit) => (
            <div
              key={credit.id}
              className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 hover:bg-slate-800/30 transition ${
                credit.is_paid ? 'opacity-70' : ''
              }`}
            >
              <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    credit.is_paid
                      ? 'bg-emerald-500/15 text-emerald-400'
                      : 'bg-amber-500/15 text-amber-400'
                  }`}
                >
                  <CreditCard className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-semibold text-sm sm:text-base text-white truncate">
                      {credit.client_name}
                    </p>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                        credit.is_paid
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : 'bg-amber-500/15 text-amber-300'
                      }`}
                    >
                      {credit.is_paid ? (
                        <>
                          <CheckCircle2 className="w-3 h-3" />
                          {t('credits.paidBadge')}
                        </>
                      ) : (
                        <>
                          <Clock className="w-3 h-3" />
                          {t('credits.pendingBadge')}
                        </>
                      )}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-slate-400">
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
                    credit.is_paid ? 'text-emerald-400 line-through' : 'text-amber-400'
                  }`}
                >
                  {formatDZD(credit.amount)}
                </span>

                <button
                  onClick={() => void toggleCreditPaid(credit)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    credit.is_paid
                      ? 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                      : 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30'
                  }`}
                >
                  {credit.is_paid ? t('credits.markUnpaid') : t('credits.markPaid')}
                </button>

                <button
                  onClick={() => openEdit(credit)}
                  className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition cursor-pointer"
                  title={t('app.edit')}
                >
                  <Edit3 className="w-4 h-4" />
                </button>

                <button
                  onClick={() => void handleDelete(credit)}
                  className="p-2 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 transition cursor-pointer"
                  title={t('app.delete')}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
          {filteredCredits.length === 0 && (
            <p className="text-sm text-slate-500 text-center py-10">{t('app.noData')}</p>
          )}
        </div>
      </div>

      {/* Modal Add / Edit */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl bg-slate-900 border border-slate-800 p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-5">
              <h3 className="font-bold text-lg text-white">
                {editing ? t('credits.editCredit') : t('credits.addCredit')}
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  {t('credits.clientName')}
                </label>
                <input
                  type="text"
                  required
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder={t('credits.clientNamePlaceholder')}
                  className="w-full bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-sm text-white outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    {t('credits.amount')}
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="50"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-sm text-white outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    {t('app.date')}
                  </label>
                  <input
                    type="date"
                    required
                    value={creditDate}
                    onChange={(e) => setCreditDate(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-sm text-white outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  {t('expenses.notes')}
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={t('credits.notesPlaceholder')}
                  className="w-full bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-sm text-white outline-none"
                />
              </div>

              {errorMsg && (
                <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-3 py-2 text-xs text-rose-300">
                  {errorMsg}
                </div>
              )}

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-sm font-semibold text-slate-200 cursor-pointer"
                >
                  {t('app.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-bold cursor-pointer disabled:opacity-60"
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
