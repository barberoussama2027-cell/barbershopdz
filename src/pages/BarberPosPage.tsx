import React, { useMemo, useState } from 'react';
import { Scissors, CheckCircle, ShieldCheck, Clock, Percent, X, MinusCircle } from '@phosphor-icons/react';
import { useAuth } from '../context/AuthContext';
import { useSalonData } from '../context/SalonDataContext';
import { useLanguage } from '../context/LanguageContext';
import type { AdvanceAmount, Service } from '../types';
import { BarberLogo } from '../components/BarberLogo';
import { LuxNumber } from '../components/LuxNumber';
import { getBarberPeriodEarnings } from '../lib/periods';

export const BarberPosPage: React.FC = () => {
  const { profile } = useAuth();
  const { services, transactions, advances, recordTransaction, recordAdvance } = useSalonData();
  const { language, t, formatDZD } = useLanguage();

  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [advancing, setAdvancing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [earningsPeriod, setEarningsPeriod] = useState<'day' | 'week' | 'month'>('day');

  const isGerant = profile?.role === 'gerant';
  const activeServices = useMemo(() => services.filter((s) => s.is_active), [services]);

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
  }, [transactions, advances, profile]);

  const handleConfirm = async () => {
    if (!selectedService) return;
    setSubmitting(true);
    const res = await recordTransaction(selectedService);
    setSubmitting(false);
    if (!res.error) {
      setSelectedService(null);
      setToast(t('pos.successToast'));
      setTimeout(() => setToast(null), 2800);
    }
  };

  const handleAdvance = async (amount: AdvanceAmount) => {
    if (advancing) return;
    const confirmMsg = t('advances.confirmTake').replace('{amount}', String(amount));
    if (!window.confirm(confirmMsg)) return;
    setAdvancing(true);
    const res = await recordAdvance(amount);
    setAdvancing(false);
    if (!res.error) {
      setToast(t('advances.addedToast').replace('{amount}', String(amount)));
      setTimeout(() => setToast(null), 2800);
    }
  };

  const commissionRate = profile?.commission_rate ?? 50;

  const activeEarnings =
    earningsPeriod === 'day'
      ? {
          value: personalStats.todayEarnings,
          cuts: personalStats.todayCuts,
          cutsLabel: t('pos.todayCuts'),
          advances: personalStats.todayAdvances,
          accentClass: 'text-[#F8FAFC]',
        }
      : earningsPeriod === 'week'
      ? {
          value: personalStats.weekEarnings,
          cuts: personalStats.weekCuts,
          cutsLabel: t('pos.weekCuts'),
          advances: personalStats.weekAdvances,
          accentClass: 'text-[#3B82F6]',
        }
      : {
          value: personalStats.monthEarnings,
          cuts: personalStats.monthCuts,
          cutsLabel: t('pos.monthCuts'),
          advances: personalStats.monthAdvances,
          accentClass: 'text-[#38BDF8]',
        };

  return (
    <div className="space-y-4 lg:space-y-6 max-w-7xl 2xl:max-w-[1600px] mx-auto">
      {/* Compact Single-Line Header */}
      <div className="surface-card flex items-center justify-between gap-3 border border-[#262B38] rounded-2xl px-4 py-3 sm:px-5 sm:py-4">
        <div className="flex items-center gap-3 min-w-0">
          <BarberLogo size="sm" />
          <div className="min-w-0">
            <h2 className="font-display text-lg sm:text-xl lg:text-2xl font-bold text-[#F8FAFC] truncate">
              {t('pos.welcome')}, {profile?.full_name}
            </h2>
            <p className="text-[11px] sm:text-xs text-[#64748B] truncate">
              {profile?.station_name || 'Poste de travail'} • {t('pos.stationReady')}
            </p>
          </div>
        </div>

        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#13161D] border border-[#363D4F] text-[#3B82F6] text-xs font-semibold shrink-0">
          <Percent weight="bold" className="w-3.5 h-3.5 text-[#3B82F6]" />
          <span className="lux-nums">
            {isGerant
              ? t('roles.gerant')
              : `${t('pos.commissionBadge')}: ${commissionRate}%`}
          </span>
        </div>
      </div>

      {/* Mobile & Tablet Portrait: Always-Visible Daily Earnings Strip */}
      <div className="lg:hidden rounded-2xl bg-[#13161D] border border-[#3B82F6]/35 px-4 py-3 flex items-center justify-between gap-3">
        <div>
          <p className="text-[11px] text-[#3B82F6] font-medium">{t('pos.todayEarnings')}</p>
          <p className="text-xl font-extrabold text-[#F8FAFC]">
            <LuxNumber value={personalStats.todayEarnings} format={formatDZD} />
          </p>
        </div>
        <div className="text-end shrink-0">
          <p className="text-xs font-semibold text-[#F8FAFC] lux-nums">
            {personalStats.todayCuts} {t('pos.todayCuts').toLowerCase()}
          </p>
          {personalStats.todayAdvances > 0 && (
            <p className="text-[11px] text-[#F43F5E] font-semibold lux-nums">
              -{formatDZD(personalStats.todayAdvances)} {t('advances.shortLabel')}
            </p>
          )}
        </div>
      </div>

      {toast && (
        <div className="lux-toast flex items-center gap-2.5 px-4 py-3.5 rounded-2xl bg-[#0D231E] border border-[#1B4B3E] text-[#F8FAFC] font-semibold text-sm">
          <CheckCircle weight="fill" className="lux-check-pop w-5 h-5 text-[#34D399] shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Main Grid: Ergonomically Split on Tablet Landscape & Laptop */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
        {/* Left Area (8 cols on lg+): 2-Click Touch POS tiles */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-4">
          <div className="surface-card rounded-3xl border border-[#262B38] p-4 sm:p-6 lg:p-7">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h3 className="font-bold text-base sm:text-lg lg:text-xl text-[#F8FAFC] flex items-center gap-2.5">
                  <Scissors weight="regular" className="w-5 h-5 text-[#3B82F6]" />
                  {t('pos.step1')}
                </h3>
                <p className="text-xs text-[#64748B] mt-1">{t('pos.step2')}</p>
              </div>
              <span className="text-xs font-semibold px-3 py-1 rounded-full bg-[#13161D] text-[#CBD5E1] border border-[#262B38]">
                {activeServices.length} {t('settings.servicesTitle').toLowerCase()}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5 sm:gap-4">
              {activeServices.map((srv, idx) => {
                const myShare = Math.round((srv.price * commissionRate) / 100);
                return (
                  <button
                    key={srv.id}
                    onClick={() => setSelectedService(srv)}
                    style={{ '--i': idx } as React.CSSProperties}
                    className="lux-card lux-card-tap lux-stagger group text-start p-5 sm:p-5.5 rounded-2xl bg-[#13161D] hover:bg-[#181B23] border border-[#262B38] cursor-pointer flex flex-col justify-between min-h-[128px] sm:min-h-[136px]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-bold text-base sm:text-lg text-[#F8FAFC] group-hover:text-[#3B82F6] transition line-clamp-2">
                        {language === 'ar' ? srv.name_ar : srv.name_fr}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] text-[#64748B] bg-[#181B23] px-2.5 py-1 rounded-lg shrink-0 border border-[#262B38]">
                        <Clock weight="regular" className="w-3 h-3 text-[#64748B]" />
                        {srv.duration_min}m
                      </span>
                    </div>
                    <div className="flex items-baseline justify-between mt-4 pt-3 border-t border-[#262B38]">
                      <span className="text-xl sm:text-2xl font-extrabold text-[#F8FAFC]">
                        {formatDZD(srv.price)}
                      </span>
                      <span className="text-xs sm:text-sm font-bold text-[#34D399] bg-[#0D231E] px-2 py-0.5 rounded-md border border-[#1B4B3E]">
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
          <div className="lux-card rounded-2xl bg-[#13161D] border border-[#3B82F6]/35 p-4 sm:p-5 space-y-4">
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
                <p className="text-[11px] uppercase tracking-wider text-[#3B82F6] font-semibold">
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
                <p className="text-xs font-semibold text-[#F8FAFC] lux-nums">
                  {activeEarnings.cuts} {activeEarnings.cutsLabel.toLowerCase()}
                </p>
                {activeEarnings.advances > 0 && (
                  <p className="text-[11px] text-[#F43F5E] font-semibold mt-0.5 lux-nums">
                    -{formatDZD(activeEarnings.advances)} {t('advances.shortLabel')}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-3 border-t border-[#262B38] text-center">
              <div>
                <p className="text-[10px] text-[#64748B]">{t('periods.day')}</p>
                <p className="text-xs font-bold text-[#F8FAFC] mt-0.5 lux-nums truncate">
                  {formatDZD(personalStats.todayEarnings)}
                </p>
              </div>
              <div>
                <p className="text-[10px] text-[#64748B]">{t('periods.week')}</p>
                <p className="text-xs font-bold text-[#3B82F6] mt-0.5 lux-nums truncate">
                  {formatDZD(personalStats.weekEarnings)}
                </p>
              </div>
              <div>
                <p className="text-[10px] text-[#64748B]">{t('periods.month')}</p>
                <p className="text-xs font-bold text-[#38BDF8] mt-0.5 lux-nums truncate">
                  {formatDZD(personalStats.monthEarnings)}
                </p>
              </div>
            </div>
          </div>

          {/* Fixed Advances (-100, -200, -500 DZD) — Coiffeurs uniquement */}
          {!isGerant && (
            <div className="rounded-2xl bg-[#181B23] border border-[#262B38] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-semibold text-[#F8FAFC] text-xs sm:text-sm flex items-center gap-2">
                  <MinusCircle weight="regular" className="w-4 h-4 text-[#FB7185]" />
                  {t('advances.takeTitle')}
                </h3>
                <span className="text-[10px] text-[#64748B]">{t('advances.deductNotice')}</span>
              </div>
              <div className="lux-seg grid grid-cols-3 gap-1.5">
                {([100, 200, 500] as AdvanceAmount[]).map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    disabled={advancing}
                    onClick={() => void handleAdvance(amt)}
                    className="lux-btn-secondary py-2.5 px-2 text-[#FB7185] font-bold text-xs sm:text-sm cursor-pointer disabled:opacity-50 lux-nums"
                  >
                    -{amt} DA
                  </button>
                ))}
              </div>
              {myAdvances.length > 0 && (
                <div className="pt-2 border-t border-[#262B38] space-y-1.5 max-h-28 overflow-y-auto">
                  {myAdvances.slice(0, 5).map((adv) => (
                    <div
                      key={adv.id}
                      className="flex items-center justify-between text-[11px] text-[#64748B]"
                    >
                      <span>
                        {new Date(adv.created_at).toLocaleString(
                          language === 'ar' ? 'ar-DZ' : 'fr-FR',
                          { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }
                        )}
                      </span>
                      <span className="font-bold text-[#FB7185]">-{formatDZD(adv.amount)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Recent Cuts List */}
          <div className="rounded-3xl bg-[#181B23] border border-[#262B38] p-5 space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-[#F8FAFC] text-sm sm:text-base">{t('pos.myHistory')}</h3>
              <span className="text-[11px] text-[#CBD5E1] bg-[#13161D] px-2.5 py-0.5 rounded-full">
                {myTransactions.length}
              </span>
            </div>

            <div className="inline-flex items-center gap-1.5 text-[11px] text-[#3B82F6] bg-[#13161D] px-3 py-1.5 rounded-xl border border-[#363D4F] w-full">
              <ShieldCheck weight="fill" className="w-3.5 h-3.5 shrink-0 text-[#3B82F6]" />
              <span className="truncate">
                {isGerant ? t('dashboard.onlyGerantCanDelete') : t('pos.lockedNotice')}
              </span>
            </div>

            <div className="space-y-2 max-h-72 lg:max-h-[380px] overflow-y-auto pe-1">
              {myTransactions.slice(0, 20).map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between p-3 rounded-xl bg-[#13161D] border border-[#262B38] text-sm hover:border-[#363D4F] transition"
                >
                  <div className="min-w-0 pe-2">
                    <p className="font-medium text-[#F8FAFC] truncate text-xs sm:text-sm">
                      {language === 'ar' ? tx.service_name_ar : tx.service_name_fr}
                    </p>
                    <p className="text-[11px] text-[#64748B]">
                      {new Date(tx.created_at).toLocaleString(language === 'ar' ? 'ar-DZ' : 'fr-FR', {
                        day: '2-digit',
                        month: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>
                  <div className="text-end shrink-0">
                    <p className="font-bold text-[#34D399] text-xs sm:text-sm">
                      +{formatDZD(tx.barber_share)}
                    </p>
                    <p className="text-[10px] text-[#64748B]">{formatDZD(tx.amount)}</p>
                  </div>
                </div>
              ))}
              {myTransactions.length === 0 && (
                <p className="text-xs sm:text-sm text-[#64748B] text-center py-8">{t('app.noData')}</p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Step 2 Confirmation Modal */}
      {selectedService && (
        <div className="lux-modal-backdrop fixed inset-0 z-50 bg-black/75 flex items-end sm:items-center justify-center p-4">
          <div className="lux-modal-panel w-full max-w-md max-h-[90vh] overflow-y-auto rounded-3xl bg-[#181B23] border border-[#262B38] p-6 shadow-xl space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-lg text-[#F8FAFC]">{t('pos.confirmTitle')}</h3>
              <button
                onClick={() => setSelectedService(null)}
                className="p-1.5 rounded-lg text-[#64748B] hover:text-[#F8FAFC] hover:bg-[#13161D] cursor-pointer"
              >
                <X weight="bold" className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-[#13161D] border border-[#262B38] space-y-3">
              <p className="font-bold text-xl text-[#3B82F6]">
                {language === 'ar' ? selectedService.name_ar : selectedService.name_fr}
              </p>
              <div className="flex justify-between text-sm">
                <span className="text-[#64748B]">{t('pos.totalAmount')}</span>
                <span className="font-bold text-[#F8FAFC]">{formatDZD(selectedService.price)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-[#64748B]">
                  {t('pos.yourCommission')} ({commissionRate}%)
                </span>
                <span className="font-bold text-[#34D399]">
                  +{formatDZD(Math.round((selectedService.price * commissionRate) / 100))}
                </span>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setSelectedService(null)}
                className="lux-btn-secondary flex-1 py-3.5 text-sm font-semibold cursor-pointer"
              >
                {t('app.cancel')}
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleConfirm()}
                className="lux-btn flex-2 py-3.5 px-6 rounded-xl bg-[#2563EB] hover:bg-[#3B82F6] text-[#F8FAFC] font-extrabold text-sm cursor-pointer disabled:opacity-60"
              >
                {t('pos.confirmButton')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
