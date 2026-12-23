import React, { useMemo, useState } from 'react';
import { UserPlus, PencilSimple, Trash, X, Percent, CheckCircle, MinusCircle } from '@phosphor-icons/react';
import { useSalonData } from '../context/SalonDataContext';
import { useLanguage } from '../context/LanguageContext';
import type { AdvanceAmount, Profile } from '../types';
import { getBarberPeriodEarnings } from '../lib/periods';

export const BarbersPage: React.FC = () => {
  const {
    profiles,
    transactions,
    advances,
    createBarber,
    updateBarber,
    deleteBarber,
    recordAdvance,
    deleteAdvance,
  } = useSalonData();
  const { language, t, formatDZD } = useLanguage();

  const barbers = useMemo(
    () =>
      profiles.filter(
        (p) =>
          p.role === 'coiffeur' ||
          (p.role === 'gerant' && transactions.some((tx) => tx.barber_id === p.id))
      ),
    [profiles, transactions]
  );

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Profile | null>(null);

  const [fullName, setFullName] = useState('');
  const [stationName, setStationName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [commissionRate, setCommissionRate] = useState('50');
  const [isActive, setIsActive] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const openCreate = () => {
    const coiffeurCount = barbers.filter((b) => b.role === 'coiffeur').length;
    setEditing(null);
    setFullName('');
    setStationName(`Poste ${coiffeurCount + 1}`);
    setEmail('');
    setPassword('');
    setCommissionRate('50');
    setIsActive(true);
    setErrorMsg(null);
    setModalOpen(true);
  };

  const openEdit = (b: Profile) => {
    setEditing(b);
    setFullName(b.full_name);
    setStationName(b.station_name ?? '');
    setEmail(b.email);
    setPassword('');
    setCommissionRate(String(b.commission_rate));
    setIsActive(b.is_active);
    setErrorMsg(null);
    setModalOpen(true);
  };

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const rate = Number(commissionRate);
    if (Number.isNaN(rate) || rate < 0 || rate > 100) {
      setErrorMsg('Commission entre 0 et 100%');
      return;
    }

    setSaving(true);
    if (editing) {
      const res = await updateBarber({
        id: editing.id,
        full_name: fullName,
        station_name: stationName,
        commission_rate: rate,
        is_active: isActive,
      });
      setSaving(false);
      if (res.error) {
        setErrorMsg(res.error);
        return;
      }
      setModalOpen(false);
      showToast(t('barbers.updatedSuccess'));
    } else {
      if (password.length < 6) {
        setSaving(false);
        setErrorMsg(t('barbers.passwordHint'));
        return;
      }
      const res = await createBarber({
        full_name: fullName,
        station_name: stationName,
        email,
        password,
        commission_rate: rate,
      });
      setSaving(false);
      if (res.error) {
        setErrorMsg(res.error);
        return;
      }
      setModalOpen(false);
      showToast(t('barbers.createdSuccess'));
    }
  };

  const handleDelete = async (b: Profile) => {
    if (!window.confirm(t('barbers.deleteConfirm'))) return;
    const res = await deleteBarber(b.id);
    if (!res.error) showToast(t('barbers.deletedSuccess'));
  };

  const handleQuickAdvance = async (barber: Profile, amount: AdvanceAmount) => {
    const confirmMsg = t('advances.confirmForBarber')
      .replace('{amount}', String(amount))
      .replace('{name}', barber.full_name);
    if (!window.confirm(confirmMsg)) return;
    const res = await recordAdvance(amount, barber.id);
    if (!res.error) {
      showToast(t('advances.addedToast').replace('{amount}', String(amount)));
    }
  };

  const handleDeleteAdvance = async (id: string) => {
    if (!window.confirm(t('advances.deleteConfirm'))) return;
    await deleteAdvance(id);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F8FAFC]">
            {t('barbers.title')}
          </h2>
          <p className="text-sm text-[#64748B] mt-1">{t('barbers.subtitle')}</p>
        </div>
        <button
          onClick={openCreate}
          className="lux-btn inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-[#2563EB] hover:bg-[#3B82F6] text-[#F8FAFC] font-bold text-sm transition cursor-pointer self-start"
        >
          <UserPlus weight="regular" className="w-4 h-4" />
          <span>{t('barbers.addBarber')}</span>
        </button>
      </div>

      {toast && (
        <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-[#0D231E] border border-[#1B4B3E] text-[#34D399] text-sm">
          <CheckCircle weight="fill" className="w-4 h-4" />
          <span>{toast}</span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {barbers.map((b) => {
          const txs = transactions.filter((tx) => tx.barber_id === b.id);
          const totalRev = txs.reduce((s, tx) => s + Number(tx.amount), 0);
          const salonPart = txs.reduce((s, tx) => s + Number(tx.salon_share), 0);
          const pStats = getBarberPeriodEarnings(transactions, b.id, advances);

          return (
            <div
              key={b.id}
              className={`rounded-2xl bg-[#181B23] border p-5 space-y-4 transition ${
                b.is_active ? 'border-[#262B38]' : 'border-[#5B1D2D] opacity-75'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-bold text-lg text-[#F8FAFC] truncate">{b.full_name}</h3>
                    {b.role === 'gerant' && (
                      <span className="text-[10px] uppercase tracking-wider bg-[#13161D] text-[#3B82F6] px-1.5 py-0.5 rounded-md font-bold">
                        {t('roles.gerant')}
                      </span>
                    )}
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                        b.is_active
                          ? 'bg-[#0D231E] text-[#34D399]'
                          : 'bg-[#27131A] text-[#FB7185]'
                      }`}
                    >
                      {b.is_active ? t('app.active') : t('app.inactive')}
                    </span>
                  </div>
                  <p className="text-xs text-[#3B82F6] font-medium mt-0.5">
                    {b.station_name || '-'}
                  </p>
                  <p className="text-xs text-[#64748B] truncate mt-0.5">{b.email}</p>
                </div>

                <div className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#13161D] border border-[#363D4F] text-[#3B82F6] font-bold text-sm shrink-0">
                  <Percent weight="bold" className="w-3.5 h-3.5" />
                  <span>{b.commission_rate}</span>
                </div>
              </div>

              {/* Gains Périodiques : Jour (01h-01h), Semaine, Mois */}
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#262B38] text-center">
                <div className="p-2 rounded-xl bg-[#13161D] border border-[#1B4B3E]">
                  <p className="text-[10px] text-[#64748B] font-medium">{t('periods.day')}</p>
                  <p className="text-xs sm:text-sm font-bold text-[#34D399] mt-0.5">
                    {formatDZD(pStats.day.barberShare)}
                  </p>
                  <p className="text-[9px] text-[#64748B]">
                    CA: {formatDZD(pStats.day.revenue)}
                  </p>
                  {pStats.day.advances > 0 && (
                    <p className="text-[9px] text-[#FB7185] font-semibold">
                      -{formatDZD(pStats.day.advances)}
                    </p>
                  )}
                  <p className="text-[9px] text-[#64748B]">
                    {pStats.day.cuts} {t('barbers.cutsCount').toLowerCase()}
                  </p>
                </div>
                <div className="p-2 rounded-xl bg-[#13161D] border border-[#363D4F]">
                  <p className="text-[10px] text-[#64748B] font-medium">{t('periods.week')}</p>
                  <p className="text-xs sm:text-sm font-bold text-[#3B82F6] mt-0.5">
                    {formatDZD(pStats.week.barberShare)}
                  </p>
                  <p className="text-[9px] text-[#64748B]">
                    CA: {formatDZD(pStats.week.revenue)}
                  </p>
                  {pStats.week.advances > 0 && (
                    <p className="text-[9px] text-[#FB7185] font-semibold">
                      -{formatDZD(pStats.week.advances)}
                    </p>
                  )}
                  <p className="text-[9px] text-[#64748B]">
                    {pStats.week.cuts} {t('barbers.cutsCount').toLowerCase()}
                  </p>
                </div>
                <div className="p-2 rounded-xl bg-[#13161D] border border-[#253D63]">
                  <p className="text-[10px] text-[#64748B] font-medium">{t('periods.month')}</p>
                  <p className="text-xs sm:text-sm font-bold text-[#38BDF8] mt-0.5">
                    {formatDZD(pStats.month.barberShare)}
                  </p>
                  <p className="text-[9px] text-[#64748B]">
                    CA: {formatDZD(pStats.month.revenue)}
                  </p>
                  {pStats.month.advances > 0 && (
                    <p className="text-[9px] text-[#FB7185] font-semibold">
                      -{formatDZD(pStats.month.advances)}
                    </p>
                  )}
                  <p className="text-[9px] text-[#64748B]">
                    {pStats.month.cuts} {t('barbers.cutsCount').toLowerCase()}
                  </p>
                </div>
              </div>

              {/* Boutons Acomptes Fixes (-100, -200, -500 DA) — Coiffeurs uniquement */}
              {b.role !== 'gerant' && (
                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] text-[#64748B] flex items-center gap-1">
                    <MinusCircle weight="regular" className="w-3.5 h-3.5 text-[#FB7185]" />
                    {t('advances.shortLabel')}:
                  </span>
                  <div className="lux-seg flex items-center gap-1">
                    {([100, 200, 500] as AdvanceAmount[]).map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => void handleQuickAdvance(b, amt)}
                        className="lux-seg-item px-2.5 py-1 text-[11px] font-bold hover:text-[#FB7185] cursor-pointer lux-nums"
                      >
                        -{amt}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Total cumulé */}
              <div className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded-lg bg-[#13161D] text-[#64748B]">
                <span>Total CA: <strong className="text-[#F8FAFC]">{formatDZD(totalRev)}</strong></span>
                <span>Part Salon: <strong className="text-[#34D399]">{formatDZD(salonPart)}</strong></span>
              </div>

              <div className="flex items-center justify-between pt-2">
                <span className="text-xs text-[#64748B]">
                  {txs.length} {t('barbers.cutsCount').toLowerCase()}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => openEdit(b)}
                    className="lux-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium cursor-pointer"
                  >
                    <PencilSimple weight="regular" className="w-3.5 h-3.5" />
                    <span>{t('app.edit')}</span>
                  </button>
                  {b.role !== 'gerant' && (
                    <button
                      onClick={() => void handleDelete(b)}
                      className="lux-btn-danger p-1.5 cursor-pointer"
                      title={t('app.delete')}
                    >
                      <Trash weight="regular" className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Historique complet des acomptes pour le Gérant */}
      <div className="rounded-2xl bg-[#181B23] border border-[#262B38] p-5 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
          <h3 className="font-semibold text-[#F8FAFC] flex items-center gap-2">
            <MinusCircle weight="regular" className="w-4 h-4 text-[#FB7185]" />
            {t('advances.historyTitle')}
          </h3>
          <span className="text-xs text-[#64748B]">{t('advances.deductNotice')}</span>
        </div>

        <div className="space-y-2 max-h-72 overflow-y-auto pe-1">
          {advances.map((adv) => {
            const barber = profiles.find((p) => p.id === adv.barber_id);
            return (
              <div
                key={adv.id}
                className="flex items-center justify-between p-3 rounded-xl bg-[#13161D] border border-[#262B38] text-sm"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-[#F8FAFC] truncate">
                    {barber?.full_name ?? 'Coiffeur'}{' '}
                    <span className="text-xs font-normal text-[#3B82F6]">
                      ({barber?.station_name || '-'})
                    </span>
                  </p>
                  <p className="text-xs text-[#64748B]">
                    {new Date(adv.created_at).toLocaleString(
                      language === 'ar' ? 'ar-DZ' : 'fr-FR',
                      { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <span className="font-bold text-[#FB7185]">-{formatDZD(adv.amount)}</span>
                  <button
                    onClick={() => void handleDeleteAdvance(adv.id)}
                    className="lux-btn-danger p-1.5 cursor-pointer"
                    title={t('app.delete')}
                  >
                    <Trash weight="regular" className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
          {advances.length === 0 && (
            <p className="text-sm text-[#64748B] text-center py-6">{t('app.noData')}</p>
          )}
        </div>
      </div>

      {/* Modal Création / Édition */}
      {modalOpen && (
        <div className="lux-modal-backdrop fixed inset-0 z-50 bg-black/75 flex items-end sm:items-center justify-center p-4">
          <div className="lux-modal-panel w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl bg-[#181B23] border border-[#262B38] p-6 shadow-xl">
            <div className="flex items-center justify-between mb-5">
              <h3 className="font-bold text-lg text-[#F8FAFC]">
                {editing ? t('barbers.editBarber') : t('barbers.addBarber')}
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
                  {t('barbers.fullName')}
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full bg-[#13161D] border border-[#262B38] focus:border-[#3B82F6] rounded-xl px-3.5 py-2.5 text-sm text-[#F8FAFC] outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#CBD5E1] mb-1">
                  {t('barbers.stationName')}
                </label>
                <input
                  type="text"
                  value={stationName}
                  onChange={(e) => setStationName(e.target.value)}
                  className="w-full bg-[#13161D] border border-[#262B38] focus:border-[#3B82F6] rounded-xl px-3.5 py-2.5 text-sm text-[#F8FAFC] outline-none"
                />
              </div>

              {!editing && (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-[#CBD5E1] mb-1">
                      {t('barbers.email')}
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full bg-[#13161D] border border-[#262B38] focus:border-[#3B82F6] rounded-xl px-3.5 py-2.5 text-sm text-[#F8FAFC] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#CBD5E1] mb-1">
                      {t('barbers.password')}
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={t('barbers.passwordHint')}
                      className="w-full bg-[#13161D] border border-[#262B38] focus:border-[#3B82F6] rounded-xl px-3.5 py-2.5 text-sm text-[#F8FAFC] outline-none"
                    />
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#CBD5E1] mb-1">
                  {t('barbers.commissionRate')}
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="1"
                  required
                  value={commissionRate}
                  onChange={(e) => setCommissionRate(e.target.value)}
                  className="w-full bg-[#13161D] border border-[#262B38] focus:border-[#3B82F6] rounded-xl px-3.5 py-2.5 text-sm text-[#F8FAFC] outline-none"
                />
              </div>

              {editing && (
                <label className="flex items-center gap-2.5 text-sm text-[#CBD5E1] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="rounded accent-[#3B82F6] w-4 h-4"
                  />
                  <span>{t('barbers.toggleActive')}</span>
                </label>
              )}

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
