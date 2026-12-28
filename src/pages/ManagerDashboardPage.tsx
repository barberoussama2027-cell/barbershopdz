import React, { useMemo, useState } from 'react';
import {
  TrendUp,
  Wallet,
  Receipt,
  Users,
  Scissors,
  ChartBar,
  Clock,
  CalendarBlank,
  Trash,
  MinusCircle,
} from '@phosphor-icons/react';
import { useSalonData } from '../context/SalonDataContext';
import { useLanguage } from '../context/LanguageContext';
import type { PeriodFilter } from '../types';
import { RevenueProfitChart, TrafficBarChart, type ChartPoint, type TrafficPoint } from '../components/Charts';
import { LuxNumber } from '../components/LuxNumber';
import { Toast } from '../components/Toast';
import { useConfirm } from '../components/ConfirmProvider';
import { getPeriodRange, getBarberPeriodEarnings } from '../lib/periods';
import { useSalonDayKey } from '../hooks/useSalonDayKey';
import { formatActionError, useToast } from '../hooks/useToast';

export const ManagerDashboardPage: React.FC = () => {
  const { transactions, expenses, profiles, advances, appointments, deleteTransaction, deleteAdvance } =
    useSalonData();
  const { language, t, formatDZD } = useLanguage();
  const confirm = useConfirm();
  const salonDayKey = useSalonDayKey();
  const { toast, showError } = useToast();
  const [period, setPeriod] = useState<PeriodFilter>('month');
  const [trafficMode, setTrafficMode] = useState<'hourly' | 'daily'>('hourly');

  const nextAppointment = useMemo(
    () =>
      appointments
        .filter(
          (appointment) =>
            appointment.status === 'scheduled' &&
            new Date(appointment.appointment_at).getTime() >= Date.now()
        )
        .sort(
          (a, b) =>
            new Date(a.appointment_at).getTime() - new Date(b.appointment_at).getTime()
        )[0] ?? null,
    [appointments]
  );
  const nextAppointmentDate = nextAppointment ? new Date(nextAppointment.appointment_at) : null;

  const handleDeleteTx = async (id: string) => {
    const accepted = await confirm({
      message: t('dashboard.deleteTxConfirm'),
      tone: 'danger',
      confirmLabel: t('app.delete'),
    });
    if (!accepted) return;
    const res = await deleteTransaction(id);
    if (res.error) {
      showError(formatActionError(res.error, t('app.actionError'), t('app.networkError')));
    }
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

  const periodRange = useMemo(() => getPeriodRange(period), [period, salonDayKey]);

  const filteredTx = useMemo(
    () =>
      transactions
        .filter((tx) => {
          const d = new Date(tx.created_at);
          return d >= periodRange.start && d < periodRange.end;
        })
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()),
    [transactions, periodRange]
  );

  const filteredExpenses = useMemo(
    () =>
      expenses.filter((exp) => {
        const d = new Date(exp.expense_date + 'T12:00:00');
        return d >= periodRange.start && d < periodRange.end;
      }),
    [expenses, periodRange]
  );

  const filteredAdvances = useMemo(
    () =>
      advances
        .filter((adv) => {
          const d = new Date(adv.created_at);
          return d >= periodRange.start && d < periodRange.end;
        })
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()),
    [advances, periodRange]
  );

  const kpis = useMemo(() => {
    const grossRevenue = filteredTx.reduce((sum, tx) => sum + Number(tx.amount), 0);
    const barberCommissions = filteredTx.reduce((sum, tx) => sum + Number(tx.barber_share), 0);
    const totalExpenses = filteredExpenses.reduce((sum, exp) => sum + Number(exp.amount), 0);
    const netMargin = grossRevenue - totalExpenses - barberCommissions;
    const totalCuts = filteredTx.length;
    const avgTicket = totalCuts > 0 ? grossRevenue / totalCuts : 0;
    return {
      grossRevenue,
      barberCommissions,
      totalExpenses,
      netMargin,
      totalCuts,
      avgTicket,
    };
  }, [filteredTx, filteredExpenses]);

  // Données pour le graphique Recettes & Bénéfice Net
  const revenueChartData: ChartPoint[] = useMemo(() => {
    const map = new Map<string, { revenue: number; commissions: number; expenses: number; count: number }>();

    const keyForDate = (date: Date): string => {
      if (period === 'day') return `${String(date.getHours()).padStart(2, '0')}h`;
      if (period === 'year') {
        return date.toLocaleDateString(language === 'ar' ? 'ar-DZ' : 'fr-FR', { month: 'short' });
      }
      return date.toLocaleDateString(language === 'ar' ? 'ar-DZ' : 'fr-FR', {
        day: '2-digit',
        month: '2-digit',
      });
    };

    // Trier chronologiquement
    const sortedTx = [...filteredTx].sort(
      (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    );

    for (const tx of sortedTx) {
      const k = keyForDate(new Date(tx.created_at));
      const cur = map.get(k) ?? { revenue: 0, commissions: 0, expenses: 0, count: 0 };
      cur.revenue += Number(tx.amount);
      cur.commissions += Number(tx.barber_share);
      cur.count += 1;
      map.set(k, cur);
    }

    for (const exp of filteredExpenses) {
      const d = new Date(exp.expense_date + 'T12:00:00');
      const k = period === 'day' ? '12h' : keyForDate(d);
      const cur = map.get(k) ?? { revenue: 0, commissions: 0, expenses: 0, count: 0 };
      cur.expenses += Number(exp.amount);
      map.set(k, cur);
    }

    return Array.from(map.entries())
      .slice(-14)
      .map(([label, v]) => ({
        label,
        revenue: v.revenue,
        netProfit: v.revenue - v.commissions - v.expenses,
        count: v.count,
      }));
  }, [filteredTx, filteredExpenses, period, language]);

  // Affluence par heure (08h - 01h)
  const hourlyTraffic: TrafficPoint[] = useMemo(() => {
    const hours = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 0];
    const counts = new Map<number, number>();
    for (const h of hours) counts.set(h, 0);
    for (const tx of filteredTx) {
      const h = new Date(tx.created_at).getHours();
      if (counts.has(h)) counts.set(h, (counts.get(h) ?? 0) + 1);
    }
    return hours.map((h) => ({ label: `${String(h).padStart(2, '0')}h`, count: counts.get(h) ?? 0 }));
  }, [filteredTx]);

  // Affluence par jour de la semaine (Samedi à Vendredi)
  const dailyTraffic: TrafficPoint[] = useMemo(() => {
    const dayLabels =
      language === 'ar'
        ? ['السبت', 'الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة']
        : ['Sam', 'Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven'];
    const counts = new Array(7).fill(0) as number[];
    for (const tx of filteredTx) {
      const txDate = new Date(tx.created_at);
      // Règle salon 01h-01h : les transactions avant 01h appartiennent à la veille
      const salonDate = new Date(txDate);
      if (salonDate.getHours() < 1) {
        salonDate.setDate(salonDate.getDate() - 1);
      }
      const jsDay = salonDate.getDay(); // 0=Dim..6=Sam
      const idx = (jsDay + 1) % 7; // Sam=0, Dim=1, Lun=2, Mar=3, Mer=4, Jeu=5, Ven=6
      counts[idx] += 1;
    }
    return dayLabels.map((label, idx) => ({ label, count: counts[idx] }));
  }, [filteredTx, language]);

  // Performance par coiffeur / poste (incluant le gérant s'il effectue des coupes)
  const barberStats = useMemo(() => {
    const barbers = profiles.filter(
      (p) =>
        p.role === 'coiffeur' ||
        (p.role === 'gerant' && transactions.some((t) => t.barber_id === p.id))
    );
    return barbers.map((b) => {
      const txs = filteredTx.filter((t) => t.barber_id === b.id);
      const advs = filteredAdvances.filter((a) => a.barber_id === b.id);
      const revenue = txs.reduce((s, t) => s + Number(t.amount), 0);
      const grossBarberShare = txs.reduce((s, t) => s + Number(t.barber_share), 0);
      const periodAdvances = advs.reduce((s, a) => s + Number(a.amount), 0);
      const barberShare = grossBarberShare - periodAdvances;
      const salonShare = txs.reduce((s, t) => s + Number(t.salon_share), 0);
      const breakdown = getBarberPeriodEarnings(transactions, b.id, advances);

      return {
        barber: b,
        cuts: txs.length,
        revenue,
        barberShare,
        periodAdvances,
        salonShare,
        breakdown,
      };
    });
  }, [profiles, filteredTx, filteredAdvances, transactions, advances, salonDayKey]);

  // Chiffre journalier brut (sans pourcentage) pour le gérant et chaque poste actif
  const dailyStationGross = useMemo(() => {
    const dayRange = getPeriodRange('day');
    const todayTxs = transactions.filter((tx) => {
      const d = new Date(tx.created_at);
      return d >= dayRange.start && d < dayRange.end;
    });

    const orderedProfiles = [...profiles]
      .filter((p) => p.role === 'gerant' || p.is_active || todayTxs.some((t) => t.barber_id === p.id))
      .sort((a, b) => {
        if (a.role === 'gerant' && b.role !== 'gerant') return -1;
        if (a.role !== 'gerant' && b.role === 'gerant') return 1;
        return 0;
      });

    return orderedProfiles.map((p) => {
      const pTxs = todayTxs.filter((tx) => tx.barber_id === p.id);
      const gross = pTxs.reduce((s, tx) => s + Number(tx.amount), 0);
      return {
        profile: p,
        gross,
        cuts: pTxs.length,
      };
    });
  }, [profiles, transactions, salonDayKey]);

  const periods: PeriodFilter[] = ['day', 'week', 'month', 'year'];

  return (
    <div className="space-y-6">
      <Toast message={toast?.message ?? null} tone={toast?.tone} />
      {/* Header + Period Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-ink">
            {t('dashboard.title')}
          </h2>
          <p className="text-sm text-ink-3 mt-1">{t('dashboard.subtitle')}</p>
        </div>

        <div className="flex flex-col sm:items-end gap-1.5 w-full sm:w-auto">
          <div className="lux-seg grid grid-cols-2 sm:inline-flex gap-1 w-full sm:w-auto">
            {periods.map((p) => (
              <button
                key={p}
                type="button"
                aria-pressed={period === p}
                onClick={() => setPeriod(p)}
                className={`lux-seg-item px-3 sm:px-3.5 py-2 text-xs sm:text-sm font-semibold cursor-pointer text-center ${
                  period === p ? 'lux-seg-item-active' : ''
                }`}
              >
                {t(`periods.${p}`)}
              </button>
            ))}
          </div>
          <p className="text-xs text-ink-3 px-1">
            {periodRange.start.toLocaleDateString(language === 'ar' ? 'ar-DZ' : 'fr-FR', {
              weekday: 'short',
              day: '2-digit',
              month: '2-digit',
            })}{' '}
            01h00 →{' '}
            {periodRange.end.toLocaleDateString(language === 'ar' ? 'ar-DZ' : 'fr-FR', {
              weekday: 'short',
              day: '2-digit',
              month: '2-digit',
            })}{' '}
            01h00
          </p>
        </div>
      </div>

      <section
        className="surface-card lux-card rounded-2xl border border-brass/30 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        aria-label={t('appointments.kpiUpcoming')}
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-brass text-xs font-bold uppercase tracking-wider">
            <CalendarBlank weight="regular" className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t('appointments.kpiUpcoming')}</span>
          </div>
          {nextAppointment ? (
            <>
              <p className="font-display text-lg sm:text-xl font-bold text-ink mt-2">
                {nextAppointment.client_first_name} {nextAppointment.client_last_name}
              </p>
              {nextAppointment.notes && (
                <p className="text-xs text-ink-2 mt-1 line-clamp-2">{nextAppointment.notes}</p>
              )}
            </>
          ) : (
            <p className="text-sm text-ink-2 mt-2">{t('app.noData')}</p>
          )}
        </div>
        {nextAppointmentDate && (
          <div className="shrink-0 sm:text-end">
            <p className="font-display text-3xl font-bold text-ink lux-nums">
              {nextAppointmentDate.toLocaleTimeString(language === 'ar' ? 'ar-DZ' : 'fr-FR', {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </p>
            <p className="text-xs text-ink-2 mt-1">
              {nextAppointmentDate.toLocaleDateString(language === 'ar' ? 'ar-DZ' : 'fr-FR', {
                weekday: 'short',
                day: '2-digit',
                month: 'short',
              })}
            </p>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-info/25 bg-info/10 px-2.5 py-1 text-xs font-semibold text-info mt-2">
              <Clock weight="regular" className="w-3.5 h-3.5" aria-hidden="true" />
              {t('appointments.status.scheduled')}
            </span>
          </div>
        )}
      </section>

      {/* Ligne 2 — Bandeau asymétrique : Bénéfice net + 3 KPIs unifiés */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div
          style={{ '--i': 0 } as React.CSSProperties}
          className={`xl:col-span-5 atelier-card-featured lux-card lux-stagger rounded-2xl p-5 lg:p-6 border flex flex-col justify-between ${
            kpis.netMargin >= 0
              ? 'bg-success-soft border-success-line'
              : 'bg-danger-soft border-danger-line'
          }`}
        >
          <div className="flex items-center justify-between text-brass text-xs font-semibold">
            <span>{t('dashboard.netMargin')}</span>
            <div
              className={`w-9 h-9 rounded-lg flex items-center justify-center ${
                kpis.netMargin >= 0
                  ? 'bg-success/20 text-success'
                  : 'bg-danger/20 text-danger'
              }`}
            >
              <Wallet weight="fill" className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4">
            <p className="text-3xl sm:text-4xl font-extrabold text-ink tracking-tight">
              <LuxNumber value={kpis.netMargin} format={formatDZD} />
            </p>
            <p className="text-xs text-ink-3 mt-2">{t('dashboard.netMarginFormula')}</p>
          </div>
        </div>

        <div
          style={{ '--i': 1 } as React.CSSProperties}
          className="xl:col-span-7 surface-card lux-card lux-stagger rounded-2xl border border-line grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-line"
        >
          <div className="p-5 lg:p-6 flex flex-col justify-between">
            <div className="flex items-center justify-between text-ink-3 text-xs font-semibold">
              <span>{t('dashboard.grossRevenue')}</span>
              <TrendUp weight="regular" className="w-4 h-4 text-brass" />
            </div>
            <p className="text-xl sm:text-2xl font-bold text-ink mt-3">
              <LuxNumber value={kpis.grossRevenue} format={formatDZD} />
            </p>
            <p className="text-xs text-ink-3 mt-1.5 lux-nums">
              {kpis.totalCuts} {t('dashboard.totalCuts').toLowerCase()}
            </p>
          </div>

          <div className="p-5 lg:p-6 flex flex-col justify-between">
            <div className="flex items-center justify-between text-ink-3 text-xs font-semibold">
              <span>{t('dashboard.barberCommissions')}</span>
              <Users weight="regular" className="w-4 h-4 text-info" />
            </div>
            <p className="text-xl sm:text-2xl font-bold text-info mt-3">
              <LuxNumber value={kpis.barberCommissions} format={formatDZD} />
            </p>
            <p className="text-xs text-ink-3 mt-1.5 lux-nums">
              {t('dashboard.avgTicket')}: {formatDZD(kpis.avgTicket)}
            </p>
          </div>

          <div className="p-5 lg:p-6 flex flex-col justify-between">
            <div className="flex items-center justify-between text-ink-3 text-xs font-semibold">
              <span>{t('dashboard.totalExpenses')}</span>
              <Receipt weight="regular" className="w-4 h-4 text-danger" />
            </div>
            <p className="text-xl sm:text-2xl font-bold text-danger mt-3">
              <LuxNumber value={kpis.totalExpenses} format={formatDZD} />
            </p>
            <p className="text-xs text-ink-3 mt-1.5 lux-nums">
              {filteredExpenses.length} {t('nav.expenses').toLowerCase()}
            </p>
          </div>
        </div>
      </div>

      {/* Chiffre Journalier (Aujourd'hui) par Poste — sans pourcentage */}
      <section className="space-y-3.5 pt-1">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5">
          <div>
            <h3 className="font-semibold text-ink flex items-center gap-2">
              <Scissors weight="regular" className="w-4 h-4 text-brass" />
              {t('dashboard.dailyStationGrossTitle')}
            </h3>
            <p className="text-xs text-ink-3 mt-0.5">
              {t('dashboard.dailyStationGrossSubtitle')}
            </p>
          </div>
          <span className="text-xs font-bold text-success bg-success-soft border border-success-line px-3 py-1 rounded-full self-start sm:self-auto lux-nums">
            {formatDZD(dailyStationGross.reduce((sum, item) => sum + item.gross, 0))}
          </span>
        </div>

        <div className="flex overflow-x-auto gap-3 pb-1 -mx-1 px-1 sm:mx-0 sm:px-0 sm:pb-0 sm:grid sm:grid-cols-2 lg:grid-cols-4 sm:gap-3.5">
          {dailyStationGross.map(({ profile: p, gross, cuts }, idx) => (
            <div
              key={p.id}
              style={{ '--i': idx } as React.CSSProperties}
              className={`lux-card lux-stagger min-w-[168px] sm:min-w-0 shrink-0 sm:shrink rounded-xl bg-surface-2 p-4 border ${
                p.role === 'gerant'
                  ? 'border-line-strong'
                  : 'border-line'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-ink truncate">{p.full_name}</p>
                {p.role === 'gerant' && (
                  <span className="text-xs bg-brass/10 text-brass px-2 py-0.5 rounded-md font-semibold shrink-0">
                    {t('roles.gerant')}
                  </span>
                )}
              </div>
              <p className="text-xs text-ink-3 truncate mt-0.5">
                {p.station_name || '-'}
              </p>
              <p
                className={`text-xl font-bold mt-2 truncate lux-nums ${
                  p.role === 'gerant' ? 'text-brass' : 'text-success'
                }`}
              >
                {formatDZD(gross)}
              </p>
              <p className="text-xs text-ink-3 mt-0.5 lux-nums">
                {cuts} {t('barbers.cutsCount').toLowerCase()}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Charts Grid — Recettes (2/3) + Affluence avec onglet segmenté (1/3) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 rounded-2xl bg-surface-2 border border-line p-5">
          <div className="flex items-center gap-2 mb-4">
            <ChartBar weight="regular" className="w-5 h-5 text-brass" />
            <h3 className="font-semibold text-ink">{t('dashboard.revenueChartTitle')}</h3>
          </div>
          <RevenueProfitChart data={revenueChartData} />
        </div>

        <div className="rounded-2xl bg-surface-2 border border-line p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 min-w-0">
              {trafficMode === 'hourly' ? (
                <Clock weight="regular" className="w-4 h-4 text-brass shrink-0" />
              ) : (
                <CalendarBlank weight="regular" className="w-4 h-4 text-brass shrink-0" />
              )}
              <h3 className="font-semibold text-sm text-ink truncate">
                {trafficMode === 'hourly'
                  ? t('dashboard.trafficChartTitle')
                  : t('dashboard.dailyTrafficTitle')}
              </h3>
            </div>
            <div className="lux-seg inline-flex gap-0.5 shrink-0">
              <button
                type="button"
                aria-pressed={trafficMode === 'hourly'}
                onClick={() => setTrafficMode('hourly')}
                className={`lux-seg-item px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                  trafficMode === 'hourly' ? 'lux-seg-item-active' : ''
                }`}
              >
                {language === 'ar' ? 'ساعة' : 'Heure'}
              </button>
              <button
                type="button"
                aria-pressed={trafficMode === 'daily'}
                onClick={() => setTrafficMode('daily')}
                className={`lux-seg-item px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                  trafficMode === 'daily' ? 'lux-seg-item-active' : ''
                }`}
              >
                {language === 'ar' ? 'يوم' : 'Jour'}
              </button>
            </div>
          </div>
          <TrafficBarChart
            data={trafficMode === 'hourly' ? hourlyTraffic : dailyTraffic}
            accent={trafficMode === 'hourly' ? 'sky' : 'amber'}
          />
        </div>
      </div>

      {/* Barber Performance + Recent Transactions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-2xl bg-surface-2 border border-line p-5">
          <h3 className="font-semibold text-ink mb-4 flex items-center gap-2">
            <Users weight="regular" className="w-4 h-4 text-brass" />
            {t('dashboard.barberPerformance')}
          </h3>
          <div className="space-y-3">
            {barberStats.map(
              ({ barber, cuts, revenue, barberShare, periodAdvances, salonShare, breakdown }) => (
              <div
                key={barber.id}
                className="p-3.5 rounded-xl bg-surface border border-line space-y-2.5 hover:border-line-strong transition"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-sm text-ink flex items-center gap-1.5 flex-wrap">
                      <span className="truncate">{barber.full_name}</span>
                      {barber.role === 'gerant' && (
                        <span className="text-xs bg-brass/10 text-brass px-2 py-0.5 rounded-md font-semibold">
                          {t('roles.gerant')}
                        </span>
                      )}
                      <span className="text-xs text-brass font-normal">
                        ({barber.commission_rate}%)
                      </span>
                    </p>
                    <p className="text-xs text-ink-3 truncate">
                      {barber.station_name || '-'} • {cuts} {t('barbers.cutsCount').toLowerCase()} ({t(`periods.${period}`)})
                    </p>
                  </div>
                  <div className="text-end shrink-0">
                    <p className="text-sm font-bold text-ink">{formatDZD(revenue)}</p>
                    <p className="text-xs text-ink-3">
                      <span className="text-info font-medium">{formatDZD(barberShare)}</span> /{' '}
                      <span className="text-success font-medium">{formatDZD(salonShare)}</span>
                    </p>
                    {periodAdvances > 0 && (
                      <p className="text-xs text-danger font-semibold">
                        -{formatDZD(periodAdvances)} {t('advances.shortLabel')}
                      </p>
                    )}
                  </div>
                </div>

                {/* Mini breakdown Jour / Semaine / Mois pour ce poste */}
                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-line text-center">
                  <div className="p-1.5 rounded-lg bg-surface-2 border border-success-line">
                    <p className="text-xs text-ink-3 font-medium">{t('periods.day')}</p>
                    <p className="text-xs font-bold text-success mt-0.5">
                      {formatDZD(breakdown.day.barberShare)}
                    </p>
                    <p className="text-xs text-ink-3 leading-snug">
                      CA: {formatDZD(breakdown.day.revenue)}
                    </p>
                  </div>
                  <div className="p-1.5 rounded-lg bg-surface-2 border border-line-strong">
                    <p className="text-xs text-ink-3 font-medium">{t('periods.week')}</p>
                    <p className="text-xs font-bold text-brass mt-0.5">
                      {formatDZD(breakdown.week.barberShare)}
                    </p>
                    <p className="text-xs text-ink-3 leading-snug">
                      CA: {formatDZD(breakdown.week.revenue)}
                    </p>
                  </div>
                  <div className="p-1.5 rounded-lg bg-surface-2 border border-info/30">
                    <p className="text-xs text-ink-3 font-medium">{t('periods.month')}</p>
                    <p className="text-xs font-bold text-info mt-0.5">
                      {formatDZD(breakdown.month.barberShare)}
                    </p>
                    <p className="text-xs text-ink-3 leading-snug">
                      CA: {formatDZD(breakdown.month.revenue)}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl bg-surface-2 border border-line p-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 mb-4">
            <h3 className="font-semibold text-ink flex items-center gap-2">
              <Scissors weight="regular" className="w-4 h-4 text-brass" />
              {t('dashboard.recentTransactions')}
            </h3>
            <span className="text-xs text-brass">
              {t('dashboard.onlyGerantCanDelete')}
            </span>
          </div>
          <div className="space-y-2.5 max-h-80 overflow-y-auto pe-1">
            {filteredTx.slice(0, 12).map((tx) => {
              const barber = profiles.find((p) => p.id === tx.barber_id);
              return (
                <div
                  key={tx.id}
                  className="flex items-center justify-between p-3 rounded-xl bg-surface border border-line text-sm"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-ink truncate">
                      {language === 'ar' ? tx.service_name_ar : tx.service_name_fr}
                    </p>
                    <p className="text-xs text-ink-3 truncate">
                      {barber?.full_name ?? 'Coiffeur'} •{' '}
                      {new Date(tx.created_at).toLocaleTimeString(
                        language === 'ar' ? 'ar-DZ' : 'fr-FR',
                        { hour: '2-digit', minute: '2-digit' }
                      )}
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0 ms-3">
                    <div className="text-end">
                      <p className="font-bold text-ink">{formatDZD(tx.amount)}</p>
                      <p className="text-xs text-success">
                        +{formatDZD(tx.salon_share)} {t('dashboard.salonShare').toLowerCase()}
                      </p>
                    </div>
                    <button
                      onClick={() => void handleDeleteTx(tx.id)}
                      className="lux-btn-danger p-1.5 cursor-pointer"
                      title={t('app.delete')}
                      aria-label={`${t('app.delete')} — ${language === 'ar' ? tx.service_name_ar : tx.service_name_fr} ${formatDZD(tx.amount)}`}
                    >
                      <Trash weight="regular" className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
            {filteredTx.length === 0 && (
              <p className="text-sm text-ink-3 text-center py-8">{t('app.noData')}</p>
            )}
          </div>
        </div>
      </div>

      {/* Suivi compact des acomptes pris (visible uniquement au Gérant) */}
      <div className="rounded-2xl bg-surface-2 border border-line overflow-hidden">
        <div className="px-5 py-3.5 border-b border-line flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold text-sm text-ink flex items-center gap-2">
            <MinusCircle weight="regular" className="w-4 h-4 text-danger" />
            {t('advances.historyTitle')} ({t(`periods.${period}`)})
          </h3>
          <span className="text-xs font-bold text-danger bg-danger-soft border border-danger-line px-2.5 py-0.5 rounded-full lux-nums">
            -{formatDZD(filteredAdvances.reduce((s, a) => s + Number(a.amount), 0))}
          </span>
        </div>
        {filteredAdvances.length > 0 ? (
          <div className="divide-y divide-line max-h-60 overflow-y-auto">
            {filteredAdvances.map((adv) => {
              const barber = profiles.find((p) => p.id === adv.barber_id);
              return (
                <div
                  key={adv.id}
                  className="flex items-center justify-between gap-3 px-5 py-2.5 text-xs sm:text-sm hover:bg-surface transition"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-medium text-ink truncate">
                      {barber?.full_name ?? 'Coiffeur'}
                    </span>
                    <span className="text-xs text-ink-3 truncate hidden sm:inline">
                      {barber?.station_name || '-'}
                    </span>
                    <span className="text-xs text-ink-3 shrink-0 lux-nums">
                      {new Date(adv.created_at).toLocaleString(
                        language === 'ar' ? 'ar-DZ' : 'fr-FR',
                        { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }
                      )}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-bold text-danger lux-nums">-{formatDZD(adv.amount)}</span>
                    <button
                      onClick={() => void handleDeleteAdvance(adv.id)}
                      className="lux-btn-danger p-1.5 cursor-pointer"
                      title={t('app.delete')}
                      aria-label={`${t('app.delete')} ${t('advances.shortLabel').toLowerCase()} ${barber?.full_name ?? ''} -${formatDZD(adv.amount)}`}
                    >
                      <Trash weight="regular" className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-sm text-ink-3 text-center py-5">{t('app.noData')}</p>
        )}
      </div>
    </div>
  );
};
