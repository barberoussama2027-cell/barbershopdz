import React, { useCallback, useMemo, useState } from 'react';
import { UserPlus, PencilSimple, Trash, X, Percent, MinusCircle } from '@phosphor-icons/react';
import { useSalonData } from '../context/SalonDataContext';
import { useLanguage } from '../context/LanguageContext';
import type { AdvanceAmount, Profile } from '../types';
import { getBarberPeriodEarnings } from '../lib/periods';
import { Toast } from '../components/Toast';
import { useConfirm } from '../components/ConfirmProvider';
import { useEscapeKey } from '../hooks/useEscapeKey';
import { useSalonDayKey } from '../hooks/useSalonDayKey';
import { formatActionError, useToast } from '../hooks/useToast';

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
  const confirm = useConfirm();
  useSalonDayKey();
  const { toast, showToast, showError } = useToast();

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
  const [saving, setSaving] = useState(false);

  const closeModal = useCallback(() => {
    if (!saving) setModalOpen(false);
  }, [saving]);
  useEscapeKey(modalOpen, closeModal);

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
    const accepted = await confirm({
      message: t('barbers.deleteConfirm'),
      tone: 'danger',
      confirmLabel: t('app.delete'),
    });
    if (!accepted) return;
    const res = await deleteBarber(b.id);
    if (res.error) {
      showError(formatActionError(res.error, t('app.actionError'), t('app.networkError')));
      return;
    }
    showToast(t('barbers.deletedSuccess'));
  };

  const handleQuickAdvance = async (barber: Profile, amount: AdvanceAmount) => {
    const confirmMsg = t('advances.confirmForBarber')
      .replace('{amount}', String(amount))
      .replace('{name}', barber.full_name);
    const accepted = await confirm({ message: confirmMsg });
    if (!accepted) return;
    const res = await recordAdvance(amount, barber.id);
    if (res.error) {
      showError(formatActionError(res.error, t('app.actionError'), t('app.networkError')));
      return;
    }
    showToast(t('advances.addedToast').replace('{amount}', String(amount)));
  };

  const handleDeleteAdvance = async (id: string) => {
    const accepted = await confirm({
      message: t('advances.deleteConfirm'),
      tone: 'danger',
      confirmLabel: t('app.delete'),
    });
    if (!accepted) return;
    const res = await deleteAdvance(id);
    if (res.error) {
      showError(formatActionError(res.error, t('app.actionError'), t('app.networkError')));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-ink">
            {t('barbers.title')}
          </h2>
          <p className="text-sm text-ink-3 mt-1">{t('barbers.subtitle')}</p>
        </div>
        <button
          onClick={openCreate}
          className="lux-btn inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-brass hover:bg-brass-hover text-brass-ink font-bold text-sm transition cursor-pointer self-start"
        >
          <UserPlus weight="regular" className="w-4 h-4" />
          <span>{t('barbers.addBarber')}</span>
        </button>
      </div>

      <Toast message={toast?.message ?? null} tone={toast?.tone} />

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {barbers.map((b) => {
          const txs = transactions.filter((tx) => tx.barber_id === b.id);
          const totalRev = txs.reduce((s, tx) => s + Number(tx.amount), 0);
          const salonPart = txs.reduce((s, tx) => s + Number(tx.salon_share), 0);
          const pStats = getBarberPeriodEarnings(transactions, b.id, advances);

          return (
            <div
              key={b.id}
              className={`rounded-2xl bg-surface-2 border p-5 space-y-4 transition ${
                b.is_active ? 'border-line' : 'border-danger-line opacity-75'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-bold text-lg text-ink truncate">{b.full_name}</h3>
                    {b.role === 'gerant' && (
                      <span className="text-xs uppercase tracking-wider bg-surface text-brass px-1.5 py-0.5 rounded-md font-bold">
                        {t('roles.gerant')}
                      </span>
                    )}
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                        b.is_active
                          ? 'bg-success-soft text-success'
                          : 'bg-danger-soft text-danger'
                      }`}
                    >
                      {b.is_active ? t('app.active') : t('app.inactive')}
                    </span>
                  </div>
                  <p className="text-xs text-brass font-medium mt-0.5">
                    {b.station_name || '-'}
                  </p>
                  <p className="text-xs text-ink-3 truncate mt-0.5">{b.email}</p>
                </div>

                <div className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-surface border border-line-strong text-brass font-bold text-sm shrink-0">
                  <Percent weight="bold" className="w-3.5 h-3.5" />
                  <span>{b.commission_rate}</span>
                </div>
              </div>

              {/* Gains Périodiques : Jour (01h-01h), Semaine, Mois */}
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-line text-center">
                <div className="p-2 rounded-xl bg-surface border border-success-line">
                  <p className="text-xs text-ink-3 font-medium">{t('periods.day')}</p>
                  <p className="text-xs sm:text-sm font-bold text-success mt-0.5">
                    {formatDZD(pStats.day.barberShare)}
                  </p>
                  <p className="text-xs text-ink-3 leading-snug">
                    CA: {formatDZD(pStats.day.revenue)}
                  </p>
                  {pStats.day.advances > 0 && (
                    <p className="text-xs text-danger font-semibold">
                      -{formatDZD(pStats.day.advances)}
                    </p>
                  )}
                  <p className="text-xs text-ink-3 leading-snug">
                    {pStats.day.cuts} {t('barbers.cutsCount').toLowerCase()}
                  </p>
                </div>
                <div className="p-2 rounded-xl bg-surface border border-line-strong">
                  <p className="text-xs text-ink-3 font-medium">{t('periods.week')}</p>
                  <p className="text-xs sm:text-sm font-bold text-brass mt-0.5">
                    {formatDZD(pStats.week.barberShare)}
                  </p>
                  <p className="text-xs text-ink-3 leading-snug">
                    CA: {formatDZD(pStats.week.revenue)}
                  </p>
                  {pStats.week.advances > 0 && (
                    <p className="text-xs text-danger font-semibold">
                      -{formatDZD(pStats.week.advances)}
                    </p>
                  )}
                  <p className="text-xs text-ink-3 leading-snug">
                    {pStats.week.cuts} {t('barbers.cutsCount').toLowerCase()}
                  </p>
                </div>
                <div className="p-2 rounded-xl bg-surface border border-info/30">
                  <p className="text-xs text-ink-3 font-medium">{t('periods.month')}</p>
                  <p className="text-xs sm:text-sm font-bold text-info mt-0.5">
                    {formatDZD(pStats.month.barberShare)}
                  </p>
                  <p className="text-xs text-ink-3 leading-snug">
                    CA: {formatDZD(pStats.month.revenue)}
                  </p>
                  {pStats.month.advances > 0 && (
                    <p className="text-xs text-danger font-semibold">
                      -{formatDZD(pStats.month.advances)}
                    </p>
                  )}
                  <p className="text-xs text-ink-3 leading-snug">
                    {pStats.month.cuts} {t('barbers.cutsCount').toLowerCase()}
                  </p>
                </div>
              </div>

              {/* Boutons Acomptes Fixes (-100, -200, -500 DA) — Coiffeurs uniquement */}
              {b.role !== 'gerant' && (
                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-xs text-ink-3 flex items-center gap-1">
                    <MinusCircle weight="regular" className="w-3.5 h-3.5 text-danger" />
                    {t('advances.shortLabel')}:
                  </span>
                  <div className="lux-seg flex items-center gap-1">
                    {([100, 200, 500] as AdvanceAmount[]).map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => void handleQuickAdvance(b, amt)}
                        aria-label={`${t('advances.shortLabel')} -${amt} DZD — ${b.full_name}`}
                        className="lux-seg-item px-2.5 py-1 text-xs font-bold hover:text-danger cursor-pointer lux-nums"
                      >
                        -{amt}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Total cumulé */}
              <div className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded-lg bg-surface text-ink-3">
                <span>Total CA: <strong className="text-ink">{formatDZD(totalRev)}</strong></span>
                <span>Part Salon: <strong className="text-success">{formatDZD(salonPart)}</strong></span>
              </div>

              <div className="flex items-center justify-between pt-2">
                <span className="text-xs text-ink-3">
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
                      aria-label={`${t('app.delete')} — ${b.full_name}`}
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
      <div className="rounded-2xl bg-surface-2 border border-line p-5 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
          <h3 className="font-semibold text-ink flex items-center gap-2">
            <MinusCircle weight="regular" className="w-4 h-4 text-danger" />
            {t('advances.historyTitle')}
          </h3>
          <span className="text-xs text-ink-3">{t('advances.deductNotice')}</span>
        </div>

        <div className="space-y-2 max-h-72 overflow-y-auto pe-1">
          {advances.map((adv) => {
            const barber = profiles.find((p) => p.id === adv.barber_id);
            return (
              <div
                key={adv.id}
                className="flex items-center justify-between p-3 rounded-xl bg-surface border border-line text-sm"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-ink truncate">
                    {barber?.full_name ?? 'Coiffeur'}{' '}
                    <span className="text-xs font-normal text-brass">
                      ({barber?.station_name || '-'})
                    </span>
                  </p>
                  <p className="text-xs text-ink-3">
                    {new Date(adv.created_at).toLocaleString(
                      language === 'ar' ? 'ar-DZ' : 'fr-FR',
                      { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <span className="font-bold text-danger">-{formatDZD(adv.amount)}</span>
                  <button
                    onClick={() => void handleDeleteAdvance(adv.id)}
                    className="lux-btn-danger p-1.5 cursor-pointer"
                    title={t('app.delete')}
                    aria-label={`${t('app.delete')} ${t('advances.shortLabel').toLowerCase()} -${formatDZD(adv.amount)}`}
                  >
                    <Trash weight="regular" className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
          {advances.length === 0 && (
            <p className="text-sm text-ink-3 text-center py-6">{t('app.noData')}</p>
          )}
        </div>
      </div>

      {/* Modal Création / Édition */}
      {modalOpen && (
        <div
          className="lux-modal-backdrop fixed inset-0 z-50 bg-black/75 flex items-end sm:items-center justify-center p-4"
          onClick={closeModal}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="barber-modal-title"
            className="lux-modal-panel w-full max-w-md max-h-[90vh] overflow-y-auto rounded-t-modal sm:rounded-modal bg-surface-2 border border-line p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 mb-5">
              <h3 id="barber-modal-title" className="font-bold text-lg text-ink">
                {editing ? t('barbers.editBarber') : t('barbers.addBarber')}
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
                <label htmlFor="barber-fullname" className="block text-xs font-semibold text-ink-2 mb-1">
                  {t('barbers.fullName')}
                </label>
                <input
                  id="barber-fullname"
                  type="text"
                  required
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full bg-surface border border-line focus:border-brass rounded-control px-3.5 py-2.5 text-base sm:text-sm text-ink outline-none"
                />
              </div>

              <div>
                <label htmlFor="barber-station" className="block text-xs font-semibold text-ink-2 mb-1">
                  {t('barbers.stationName')}
                </label>
                <input
                  id="barber-station"
                  type="text"
                  value={stationName}
                  onChange={(e) => setStationName(e.target.value)}
                  className="w-full bg-surface border border-line focus:border-brass rounded-control px-3.5 py-2.5 text-base sm:text-sm text-ink outline-none"
                />
              </div>

              {!editing && (
                <>
                  <div>
                    <label htmlFor="barber-email" className="block text-xs font-semibold text-ink-2 mb-1">
                      {t('barbers.email')}
                    </label>
                    <input
                      id="barber-email"
                      type="email"
                      required
                      autoComplete="off"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full bg-surface border border-line focus:border-brass rounded-control px-3.5 py-2.5 text-base sm:text-sm text-ink outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="barber-password" className="block text-xs font-semibold text-ink-2 mb-1">
                      {t('barbers.password')}
                    </label>
                    <input
                      id="barber-password"
                      type="password"
                      required
                      minLength={6}
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={t('barbers.passwordHint')}
                      className="w-full bg-surface border border-line focus:border-brass rounded-control px-3.5 py-2.5 text-base sm:text-sm text-ink placeholder:text-ink-3 outline-none"
                    />
                  </div>
                </>
              )}

              <div>
                <label htmlFor="barber-rate" className="block text-xs font-semibold text-ink-2 mb-1">
                  {t('barbers.commissionRate')}
                </label>
                <input
                  id="barber-rate"
                  type="number"
                  min={0}
                  max={100}
                  step="1"
                  required
                  value={commissionRate}
                  onChange={(e) => setCommissionRate(e.target.value)}
                  className="w-full bg-surface border border-line focus:border-brass rounded-control px-3.5 py-2.5 text-base sm:text-sm text-ink outline-none"
                />
              </div>

              {editing && (
                <label className="flex items-center gap-2.5 text-sm text-ink-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="rounded accent-brass w-4 h-4"
                  />
                  <span>{t('barbers.toggleActive')}</span>
                </label>
              )}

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
