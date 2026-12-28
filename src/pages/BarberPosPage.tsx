import React, { useCallback, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Scissors, ShieldCheck, Clock, Percent, X, MinusCircle } from '@phosphor-icons/react';
import { useAuth } from '../context/AuthContext';
import { useSalonData } from '../context/SalonDataContext';
import { useLanguage } from '../context/LanguageContext';
import type { AdvanceAmount, Service } from '../types';
import { LuxNumber } from '../components/LuxNumber';
import { Toast } from '../components/Toast';
import { useConfirm } from '../components/ConfirmProvider';
import { useEscapeKey } from '../hooks/useEscapeKey';
import { getBarberPeriodEarnings } from '../lib/periods';
import { useSalonDayKey } from '../hooks/useSalonDayKey';
import { formatActionError, useToast } from '../hooks/useToast';

export const BarberPosPage: React.FC = () => {
  const { profile } = useAuth();
  const { services, transactions, advances, recordTransaction, recordAdvance } = useSalonData();
  const { language, t, formatDZD } = useLanguage();
  const confirm = useConfirm();
  const salonDayKey = useSalonDayKey();
  const { toast, showToast, showError } = useToast(2800);

  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [advancing, setAdvancing] = useState(false);
  const [earningsPeriod, setEarningsPeriod] = useState<'day' | 'week' | 'month'>('day');

  const closeConfirmModal = useCallback(() => {
    if (!submitting) setSelectedService(null);
  }, [submitting]);
  useEscapeKey(selectedService !== null, closeConfirmModal);

  const isGerant = profile?.role === 'gerant';
  const activeServices = useMemo(() => services.filter((s) => s.is_active), [services]);

  const topServiceIds = useMemo(() => {
    const counts = new Map<string, number>();
    for (const tx of transactions) {
      if (tx.service_id) {
        counts.set(tx.service_id, (counts.get(tx.service_id) ?? 0) + 1);
      }
    }
    return new Set(
      [...counts.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 2)
        .filter(([, count]) => count > 0)
        .map(([id]) => id)
    );
  }, [transactions]);

  // Isolation stricte : uniquement les transactions et acomptes de ce poste
  const myTransactions = useMemo(
    () => transactions.filter((tx) => tx.barber_id === profile?.id),
    [transactions, profile?.id]
  );

  const myAdvances = useMemo(
    () => advances.filter((adv) => adv.barber_id === profile?.id),
    [advances, profile?.id]
  );

  const personalStats = useMemo(() => {
    if (!profile) {
      return {
        todayEarnings: 0,
        weekEarnings: 0,
        monthEarnings: 0,
        todayAdvances: 0,
        weekAdvances: 0,
        monthAdvances: 0,
        todayCuts: 0,
        weekCuts: 0,
        monthCuts: 0,
      };
    }
    const p = getBarberPeriodEarnings(transactions, profile.id, advances);
    return {
      todayEarnings: p.day.barberShare,
      weekEarnings: p.week.barberShare,
      monthEarnings: p.month.barberShare,
      todayAdvances: p.day.advances,
      weekAdvances: p.week.advances,
      monthAdvances: p.month.advances,
      todayCuts: p.day.cuts,
      weekCuts: p.week.cuts,
      monthCuts: p.month.cuts,
    };
  }, [transactions, advances, profile, salonDayKey]);

  const handleConfirm = async () => {
    if (!selectedService) return;
    setSubmitting(true);
    const res = await recordTransaction(selectedService);
    setSubmitting(false);
    if (res.error) {
      showError(formatActionError(res.error, t('app.actionError'), t('app.networkError')));
      return;
    }
    setSelectedService(null);
    showToast(t('pos.successToast'));
  };

  const handleAdvance = async (amount: AdvanceAmount) => {
    if (advancing) return;
    const confirmMsg = t('advances.confirmTake').replace('{amount}', String(amount));
    const accepted = await confirm({ message: confirmMsg });
    if (!accepted) return;
    setAdvancing(true);
    const res = await recordAdvance(amount);
    setAdvancing(false);
    if (res.error) {
      showError(formatActionError(res.error, t('app.actionError'), t('app.networkError')));
      return;
    }
    showToast(t('advances.addedToast').replace('{amount}', String(amount)));
  };

  const commissionRate = profile?.commission_rate ?? 50;

  const activeEarnings =
    earningsPeriod === 'day'
      ? {
          value: personalStats.todayEarnings,
          cuts: personalStats.todayCuts,
          cutsLabel: t('pos.todayCuts'),
          advances: personalStats.todayAdvances,
          accentClass: 'text-ink',
        }
      : earningsPeriod === 'week'
      ? {
          value: personalStats.weekEarnings,
          cuts: personalStats.weekCuts,
          cutsLabel: t('pos.weekCuts'),
          advances: personalStats.weekAdvances,
          accentClass: 'text-brass',
        }
      : {
          value: personalStats.monthEarnings,
          cuts: personalStats.monthCuts,
          cutsLabel: t('pos.monthCuts'),
          advances: personalStats.monthAdvances,
          accentClass: 'text-info',
        };

  return (
    <div className="space-y-4 lg:space-y-6 max-w-7xl 2xl:max-w-[1600px] mx-auto">
      {/* Compact Single-Line Header */}
      <div className="surface-card flex items-center justify-between gap-3 border border-line rounded-2xl px-4 py-3 sm:px-5 sm:py-4">
        <div className="flex items-center gap-3 min-w-0">
          <span aria-hidden="true" className="w-1 h-9 rounded-full bg-brass shrink-0" />
          <div className="min-w-0">
            <h2 className="font-display text-lg sm:text-xl lg:text-2xl font-bold text-ink truncate">
              {t('pos.welcome')}, {profile?.full_name}
            </h2>
            <p className="text-xs text-ink-3 truncate">
              {profile?.station_name || 'Poste de travail'} • {t('pos.stationReady')}
            </p>
          </div>
        </div>

        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface border border-line-strong text-brass text-xs font-semibold shrink-0">
          <Percent weight="bold" className="w-3.5 h-3.5 text-brass" />
          <span className="lux-nums">
            {isGerant
              ? t('roles.gerant')
              : `${t('pos.commissionBadge')}: ${commissionRate}%`}
          </span>
        </div>
      </div>

      {/* Mobile & Tablet Portrait: Always-Visible Daily Earnings Strip */}
      <div className="lg:hidden rounded-2xl bg-surface border border-brass/35 px-4 py-3 flex items-center justify-between gap-3">
        <div>
          <p className="text-xs text-brass font-medium">{t('pos.todayEarnings')}</p>
          <p className="text-xl font-extrabold text-ink">
            <LuxNumber value={personalStats.todayEarnings} format={formatDZD} />
          </p>
        </div>
        <div className="text-end shrink-0">
          <p className="text-xs font-semibold text-ink lux-nums">
            {personalStats.todayCuts} {t('pos.todayCuts').toLowerCase()}
          </p>
          {personalStats.todayAdvances > 0 && (
            <p className="text-xs text-danger font-semibold lux-nums">
              -{formatDZD(personalStats.todayAdvances)} {t('advances.shortLabel')}
            </p>
          )}
        </div>
      </div>

      <Toast message={toast?.message ?? null} tone={toast?.tone} />

      {/* Main Grid: Ergonomically Split on Tablet Landscape & Laptop */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
        {/* Left Area (8 cols on lg+): 2-Click Touch POS tiles */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-4">
          <div className="surface-card atelier-card rounded-3xl border border-line p-4 sm:p-6 lg:p-7">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h3 className="font-bold text-base sm:text-lg lg:text-xl text-ink flex items-center gap-2.5">
                  <Scissors weight="regular" className="w-5 h-5 text-brass" />
                  {t('pos.step1')}
                </h3>
                <p className="text-xs text-ink-3 mt-1">{t('pos.step2')}</p>
              </div>
              <span className="text-xs font-semibold px-3 py-1 rounded-full bg-surface text-ink-2 border border-line">
                {activeServices.length} {t('settings.servicesTitle').toLowerCase()}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5 sm:gap-4">
              {activeServices.map((srv, idx) => {
                const myShare = Math.round((srv.price * commissionRate) / 100);
                const isFrequent = topServiceIds.has(srv.id);
                return (
                  <button
                    key={srv.id}
                    onClick={() => setSelectedService(srv)}
                    style={{ '--i': idx } as React.CSSProperties}
                    className={`atelier-service-card lux-card lux-card-tap lux-stagger group text-start p-5 sm:p-5.5 rounded-2xl bg-surface hover:bg-surface-2 border cursor-pointer flex flex-col justify-between min-h-[128px] sm:min-h-[136px] ${
                      isFrequent ? 'border-brass/45' : 'border-line'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-bold text-base sm:text-lg text-ink group-hover:text-brass transition line-clamp-2">
                        {language === 'ar' ? srv.name_ar : srv.name_fr}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs text-ink-3 bg-surface-2 px-2.5 py-1 rounded-lg shrink-0 border border-line">
                        <Clock weight="regular" className="w-3 h-3 text-ink-3" />
                        {srv.duration_min}m
                      </span>
                    </div>
                    <div className="flex items-baseline justify-between mt-4 pt-3 border-t border-line">
                      <span className="text-xl sm:text-2xl font-extrabold text-ink lux-nums">
                        {formatDZD(srv.price)}
                      </span>
                      <span className="text-xs font-semibold text-success/90 lux-nums">
                        +{formatDZD(myShare)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Area (4-5 cols on lg+): Unified Segmented Earnings Card & Live Cuts Stream */}
        <div className="lg:col-span-5 xl:col-span-4 space-y-4 lg:sticky lg:top-20">
          {/* Unified Earnings Card with Segmented Control: Jour / Semaine / Mois */}
          <div className="atelier-card-featured lux-card rounded-2xl border border-brass/35 p-4 sm:p-5 space-y-4">
            <div className="lux-seg grid grid-cols-3 gap-1">
              {(
                [
                  { id: 'day', label: t('periods.day') },
                  { id: 'week', label: t('periods.week') },
                  { id: 'month', label: t('periods.month') },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={earningsPeriod === tab.id}
                  onClick={() => setEarningsPeriod(tab.id)}
                  className={`lux-seg-item py-1.5 text-xs font-semibold cursor-pointer ${
                    earningsPeriod === tab.id ? 'lux-seg-item-active' : ''
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex items-end justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs uppercase tracking-wider text-brass font-semibold">
                  {earningsPeriod === 'day'
                    ? t('pos.todayEarnings')
                    : earningsPeriod === 'week'
                    ? t('pos.weekEarnings')
                    : t('pos.monthEarnings')}
                </p>
                <p className={`text-2xl sm:text-3xl font-extrabold mt-1 truncate ${activeEarnings.accentClass}`}>
                  <LuxNumber value={activeEarnings.value} format={formatDZD} />
                </p>
              </div>
              <div className="text-end shrink-0">
                <p className="text-xs font-semibold text-ink lux-nums">
                  {activeEarnings.cuts} {activeEarnings.cutsLabel.toLowerCase()}
                </p>
                {activeEarnings.advances > 0 && (
                  <p className="text-xs text-danger font-semibold mt-0.5 lux-nums">
                    -{formatDZD(activeEarnings.advances)} {t('advances.shortLabel')}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-3 border-t border-line text-center">
              <div>
                <p className="text-xs text-ink-3">{t('periods.day')}</p>
                <p className="text-xs font-bold text-ink mt-0.5 lux-nums truncate">
                  {formatDZD(personalStats.todayEarnings)}
                </p>
              </div>
              <div>
                <p className="text-xs text-ink-3">{t('periods.week')}</p>
                <p className="text-xs font-bold text-brass mt-0.5 lux-nums truncate">
                  {formatDZD(personalStats.weekEarnings)}
                </p>
              </div>
              <div>
                <p className="text-xs text-ink-3">{t('periods.month')}</p>
                <p className="text-xs font-bold text-info mt-0.5 lux-nums truncate">
                  {formatDZD(personalStats.monthEarnings)}
                </p>
              </div>
            </div>
          </div>

          {/* Fixed Advances (-100, -200, -500 DZD) — Coiffeurs uniquement */}
          {!isGerant && (
            <div className="rounded-2xl bg-surface-2 border border-line p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-semibold text-ink text-xs sm:text-sm flex items-center gap-2">
                  <MinusCircle weight="regular" className="w-4 h-4 text-danger" />
                  {t('advances.takeTitle')}
                </h3>
                <span className="text-xs text-ink-3 text-end">{t('advances.deductNotice')}</span>
              </div>
              <div className="lux-seg grid grid-cols-3 gap-1.5">
                {([100, 200, 500] as AdvanceAmount[]).map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    disabled={advancing}
                    onClick={() => void handleAdvance(amt)}
                    className="lux-btn-secondary py-2.5 px-2 text-danger font-bold text-xs sm:text-sm cursor-pointer disabled:opacity-50 lux-nums"
                  >
                    -{amt} DA
                  </button>
                ))}
              </div>
              {myAdvances.length > 0 && (
                <div className="pt-2 border-t border-line space-y-1.5 max-h-28 overflow-y-auto">
                  {myAdvances.slice(0, 5).map((adv) => (
                    <div
                      key={adv.id}
                      className="flex items-center justify-between text-xs text-ink-3"
                    >
                      <span>
                        {new Date(adv.created_at).toLocaleString(
                          language === 'ar' ? 'ar-DZ' : 'fr-FR',
                          { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }
                        )}
                      </span>
                      <span className="font-bold text-danger">-{formatDZD(adv.amount)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Recent Cuts List */}
          <div className="rounded-3xl bg-surface-2 border border-line p-5 space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-ink text-sm sm:text-base">{t('pos.myHistory')}</h3>
              <span className="text-xs font-semibold text-ink-2 bg-surface px-2.5 py-0.5 rounded-full lux-nums">
                {myTransactions.length}
              </span>
            </div>

            <div className="inline-flex items-center gap-1.5 text-xs text-brass bg-surface px-3 py-1.5 rounded-xl border border-line-strong w-full">
              <ShieldCheck weight="fill" className="w-3.5 h-3.5 shrink-0 text-brass" />
              <span className="truncate">
                {isGerant ? t('dashboard.onlyGerantCanDelete') : t('pos.lockedNotice')}
              </span>
            </div>

            <div className="space-y-2 max-h-72 lg:max-h-[380px] overflow-y-auto pe-1">
              {myTransactions.slice(0, 20).map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between p-3 rounded-xl bg-surface border border-line text-sm hover:border-line-strong transition"
                >
                  <div className="min-w-0 pe-2">
                    <p className="font-medium text-ink truncate text-xs sm:text-sm">
                      {language === 'ar' ? tx.service_name_ar : tx.service_name_fr}
                    </p>
                    <p className="text-xs text-ink-3">
                      {new Date(tx.created_at).toLocaleString(language === 'ar' ? 'ar-DZ' : 'fr-FR', {
                        day: '2-digit',
                        month: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>
                  <div className="text-end shrink-0">
                    <p className="font-bold text-success text-xs sm:text-sm">
                      +{formatDZD(tx.barber_share)}
                    </p>
                    <p className="text-xs text-ink-3">{formatDZD(tx.amount)}</p>
                  </div>
                </div>
              ))}
              {myTransactions.length === 0 && (
                <p className="text-xs sm:text-sm text-ink-3 text-center py-8">{t('app.noData')}</p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Step 2 Confirmation Modal */}
      {selectedService && createPortal((
        <div
          className="lux-modal-backdrop fixed inset-0 z-50 bg-black/75 flex items-end sm:items-center justify-center p-4"
          onClick={closeConfirmModal}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pos-confirm-title"
            className="lux-modal-panel flex w-full max-w-md max-h-[90vh] max-h-[90dvh] flex-col overflow-hidden rounded-t-modal sm:rounded-modal bg-surface-2 border border-line shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
              <h3 id="pos-confirm-title" className="font-bold text-lg text-ink">
                {t('pos.confirmTitle')}
              </h3>
              <button
                type="button"
                onClick={closeConfirmModal}
                aria-label={t('app.close')}
                className="p-1.5 rounded-lg text-ink-3 hover:text-ink hover:bg-surface cursor-pointer"
              >
                <X weight="bold" className="w-5 h-5" />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-6">
              <div className="p-4 rounded-2xl bg-surface border border-line space-y-3">
                <p className="font-bold text-xl text-brass">
                  {language === 'ar' ? selectedService.name_ar : selectedService.name_fr}
                </p>
                <div className="flex justify-between gap-3 text-sm">
                  <span className="text-ink-3">{t('pos.totalAmount')}</span>
                  <span className="font-bold text-ink lux-nums">{formatDZD(selectedService.price)}</span>
                </div>
                <div className="flex justify-between gap-3 text-sm">
                  <span className="text-ink-3">
                    {t('pos.yourCommission')} ({commissionRate}%)
                  </span>
                  <span className="font-bold text-success lux-nums">
                    +{formatDZD(Math.round((selectedService.price * commissionRate) / 100))}
                  </span>
                </div>
              </div>
            </div>

            <div className="sticky bottom-0 flex shrink-0 gap-3 border-t border-line bg-surface-2 px-5 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:px-6 sm:pb-4">
              <button
                type="button"
                onClick={closeConfirmModal}
                disabled={submitting}
                className="lux-btn-secondary flex-1 py-3.5 text-sm font-semibold cursor-pointer disabled:opacity-60"
              >
                {t('app.cancel')}
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleConfirm()}
                className="lux-btn flex-[2] py-3.5 px-6 bg-brass hover:bg-brass-hover text-brass-ink font-extrabold text-sm cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {t('pos.confirmButton')}
              </button>
            </div>
          </div>
        </div>
      ), document.body)}
    </div>
  );
};
