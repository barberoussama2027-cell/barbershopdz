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
import { getPeriodRange, getBarberPeriodEarnings } from '../lib/periods';

export const ManagerDashboardPage: React.FC = () => {
  const { transactions, expenses, profiles, advances, deleteTransaction, deleteAdvance } =
    useSalonData();
  const { language, t, formatDZD } = useLanguage();
  const [period, setPeriod] = useState<PeriodFilter>('month');
  const [trafficMode, setTrafficMode] = useState<'hourly' | 'daily'>('hourly');

  const handleDeleteTx = async (id: string) => {
    if (!window.confirm(t('dashboard.deleteTxConfirm'))) return;
    await deleteTransaction(id);
  };

  const periodRange = useMemo(() => getPeriodRange(period), [period, transactions]);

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
  }, [profiles, filteredTx, filteredAdvances, transactions, advances]);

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
  }, [profiles, transactions]);

  const periods: PeriodFilter[] = ['day', 'week', 'month', 'year'];

  return (
    <div className="space-y-6">
      {/* Header + Period Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F8FAFC]">
            {t('dashboard.title')}
          </h2>
          <p className="text-sm text-[#64748B] mt-1">{t('dashboard.subtitle')}</p>
        </div>

        <div className="flex flex-col sm:items-end gap-1.5 w-full sm:w-auto">
          <div className="lux-seg grid grid-cols-2 sm:inline-flex gap-1 w-full sm:w-auto">
            {periods.map((p) => (
              <button
                key={p}
                onClick={() => setPeriod(p)}
                className={`lux-seg-item px-3 sm:px-3.5 py-2 text-xs sm:text-sm font-semibold cursor-pointer text-center ${
                  period === p ? 'lux-seg-item-active' : ''
                }`}
              >
                {t(`periods.${p}`)}
              </button>
            ))}
          </div>
          <p className="text-[11px] text-[#64748B] px-1">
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

      {/* Ligne 2 — Bandeau asymétrique : Bénéfice net + 3 KPIs unifiés */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div
          style={{ '--i': 0 } as React.CSSProperties}
          className={`xl:col-span-5 lux-card lux-stagger rounded-2xl p-5 lg:p-6 border flex flex-col justify-between ${
            kpis.netMargin >= 0
              ? 'bg-[#0D231E] border-[#1B4B3E]'
              : 'bg-[#27131A] border-[#5B1D2D]'
          }`}
        >
          <div className="flex items-center justify-between text-[#3B82F6] text-xs font-semibold">
            <span>{t('dashboard.netMargin')}</span>
            <div className="w-9 h-9 rounded-lg bg-[#34D399]/20 text-[#34D399] flex items-center justify-center">
              <Wallet weight="fill" className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4">
            <p className="text-3xl sm:text-4xl font-extrabold text-[#F8FAFC] tracking-tight">
              <LuxNumber value={kpis.netMargin} format={formatDZD} />
            </p>
            <p className="text-[11px] text-[#64748B] mt-2">{t('dashboard.netMarginFormula')}</p>
          </div>
        </div>

        <div
          style={{ '--i': 1 } as React.CSSProperties}
          className="xl:col-span-7 premium-card lux-card lux-stagger rounded-2xl border border-[#262B38] grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#262B38]"
        >
          <div className="p-5 lg:p-6 flex flex-col justify-between">
            <div className="flex items-center justify-between text-[#64748B] text-xs font-semibold">
              <span>{t('dashboard.grossRevenue')}</span>
              <TrendUp weight="regular" className="w-4 h-4 text-[#3B82F6]" />
            </div>
            <p className="text-xl sm:text-2xl font-bold text-[#F8FAFC] mt-3">
              <LuxNumber value={kpis.grossRevenue} format={formatDZD} />
            </p>
            <p className="text-xs text-[#64748B] mt-1.5 lux-nums">
              {kpis.totalCuts} {t('dashboard.totalCuts').toLowerCase()}
            </p>
          </div>

          <div className="p-5 lg:p-6 flex flex-col justify-between">
            <div className="flex items-center justify-between text-[#64748B] text-xs font-semibold">
              <span>{t('dashboard.barberCommissions')}</span>
              <Users weight="regular" className="w-4 h-4 text-[#38BDF8]" />
            </div>
            <p className="text-xl sm:text-2xl font-bold text-[#38BDF8] mt-3">
              <LuxNumber value={kpis.barberCommissions} format={formatDZD} />
            </p>
            <p className="text-xs text-[#64748B] mt-1.5 lux-nums">
              {t('dashboard.avgTicket')}: {formatDZD(kpis.avgTicket)}
            </p>
          </div>

          <div className="p-5 lg:p-6 flex flex-col justify-between">
            <div className="flex items-center justify-between text-[#64748B] text-xs font-semibold">
              <span>{t('dashboard.totalExpenses')}</span>
              <Receipt weight="regular" className="w-4 h-4 text-[#FB7185]" />
            </div>
            <p className="text-xl sm:text-2xl font-bold text-[#FB7185] mt-3">
              <LuxNumber value={kpis.totalExpenses} format={formatDZD} />
            </p>
            <p className="text-xs text-[#64748B] mt-1.5 lux-nums">
              {filteredExpenses.length} {t('nav.expenses').toLowerCase()}
            </p>
          </div>
        </div>
      </div>

      {/* Chiffre Journalier (Aujourd'hui) par Poste — sans pourcentage */}
      <div className="rounded-2xl bg-[#181B23] border border-[#262B38] p-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 mb-4">
          <div>
            <h3 className="font-semibold text-[#F8FAFC] flex items-center gap-2">
              <Scissors weight="regular" className="w-4 h-4 text-[#3B82F6]" />
              {t('dashboard.dailyStationGrossTitle')}
            </h3>
            <p className="text-xs text-[#64748B] mt-0.5">
              {t('dashboard.dailyStationGrossSubtitle')}
            </p>
          </div>
          <span className="text-xs font-bold text-[#34D399] bg-[#0D231E] border border-[#1B4B3E] px-3 py-1 rounded-full self-start sm:self-auto">
            {formatDZD(dailyStationGross.reduce((sum, item) => sum + item.gross, 0))}
          </span>
        </div>

        <div className="flex overflow-x-auto gap-3 pb-1 -mx-1 px-1 sm:mx-0 sm:px-0 sm:pb-0 sm:grid sm:grid-cols-2 lg:grid-cols-4 sm:gap-3.5">
          {dailyStationGross.map(({ profile: p, gross, cuts }, idx) => (
            <div
              key={p.id}
              style={{ '--i': idx } as React.CSSProperties}
              className={`lux-card lux-stagger min-w-[168px] sm:min-w-0 shrink-0 sm:shrink rounded-xl bg-[#13161D] p-4 border ${
                p.role === 'gerant'
                  ? 'border-[#363D4F]'
                  : 'border-[#262B38]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#F8FAFC] truncate">{p.full_name}</p>
                {p.role === 'gerant' && (
                  <span className="text-[10px] uppercase tracking-wider bg-[#13161D] text-[#3B82F6] px-1.5 py-0.5 rounded-md font-bold shrink-0">
                    {t('roles.gerant')}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[#64748B] truncate mt-0.5">
                {p.station_name || '-'}
              </p>
              <p
                className={`text-xl font-bold mt-2 truncate ${
                  p.role === 'gerant' ? 'text-[#3B82F6]' : 'text-[#34D399]'
                }`}
              >
                {formatDZD(gross)}
              </p>
              <p className="text-[11px] text-[#64748B] mt-0.5">
                {cuts} {t('barbers.cutsCount').toLowerCase()}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Charts Grid — Recettes (2/3) + Affluence avec onglet segmenté (1/3) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 rounded-2xl bg-[#181B23] border border-[#262B38] p-5">
          <div className="flex items-center gap-2 mb-4">
            <ChartBar weight="regular" className="w-5 h-5 text-[#3B82F6]" />
            <h3 className="font-semibold text-[#F8FAFC]">{t('dashboard.revenueChartTitle')}</h3>
          </div>
          <RevenueProfitChart data={revenueChartData} />
        </div>

        <div className="rounded-2xl bg-[#181B23] border border-[#262B38] p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 min-w-0">
              {trafficMode === 'hourly' ? (
                <Clock weight="regular" className="w-4 h-4 text-[#3B82F6] shrink-0" />
              ) : (
                <CalendarBlank weight="regular" className="w-4 h-4 text-[#3B82F6] shrink-0" />
              )}
              <h3 className="font-semibold text-sm text-[#F8FAFC] truncate">
                {trafficMode === 'hourly'
                  ? t('dashboard.trafficChartTitle')
                  : t('dashboard.dailyTrafficTitle')}
              </h3>
            </div>
            <div className="lux-seg inline-flex gap-0.5 shrink-0">
              <button
                type="button"
                onClick={() => setTrafficMode('hourly')}
                className={`lux-seg-item px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                  trafficMode === 'hourly' ? 'lux-seg-item-active' : ''
                }`}
              >
                {language === 'ar' ? 'ساعة' : 'Heure'}
              </button>
              <button
                type="button"
                onClick={() => setTrafficMode('daily')}
                className={`lux-seg-item px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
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
        <div className="rounded-2xl bg-[#181B23] border border-[#262B38] p-5">
          <h3 className="font-semibold text-[#F8FAFC] mb-4 flex items-center gap-2">
            <Users weight="regular" className="w-4 h-4 text-[#3B82F6]" />
            {t('dashboard.barberPerformance')}
          </h3>
          <div className="space-y-3">
            {barberStats.map(
              ({ barber, cuts, revenue, barberShare, periodAdvances, salonShare, breakdown }) => (
              <div
                key={barber.id}
                className="p-3.5 rounded-xl bg-[#13161D] border border-[#262B38] space-y-2.5 hover:border-[#363D4F] transition"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-sm text-[#F8FAFC] flex items-center gap-1.5 flex-wrap">
                      <span className="truncate">{barber.full_name}</span>
                      {barber.role === 'gerant' && (
                        <span className="text-[10px] uppercase tracking-wider bg-[#13161D] text-[#3B82F6] px-1.5 py-0.5 rounded-md font-bold">
                          {t('roles.gerant')}
                        </span>
                      )}
                      <span className="text-xs text-[#3B82F6] font-normal">
                        ({barber.commission_rate}%)
                      </span>
                    </p>
                    <p className="text-xs text-[#64748B] truncate">
                      {barber.station_name || '-'} • {cuts} {t('barbers.cutsCount').toLowerCase()} ({t(`periods.${period}`)})
                    </p>
                  </div>
                  <div className="text-end shrink-0">
                    <p className="text-sm font-bold text-[#F8FAFC]">{formatDZD(revenue)}</p>
                    <p className="text-[11px] text-[#64748B]">
                      <span className="text-[#38BDF8] font-medium">{formatDZD(barberShare)}</span> /{' '}
                      <span className="text-[#34D399] font-medium">{formatDZD(salonShare)}</span>
                    </p>
                    {periodAdvances > 0 && (
                      <p className="text-[10px] text-[#FB7185] font-semibold">
                        -{formatDZD(periodAdvances)} {t('advances.shortLabel')}
                      </p>
                    )}
                  </div>
                </div>

                {/* Mini breakdown Jour / Semaine / Mois pour ce poste */}
                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#262B38] text-center">
                  <div className="p-1.5 rounded-lg bg-[#181B23] border border-[#1B4B3E]">
                    <p className="text-[10px] text-[#64748B] font-medium">{t('periods.day')}</p>
                    <p className="text-xs font-bold text-[#34D399] mt-0.5">
                      {formatDZD(breakdown.day.barberShare)}
                    </p>
                    <p className="text-[9px] text-[#64748B]">
                      CA: {formatDZD(breakdown.day.revenue)}
                    </p>
                  </div>
                  <div className="p-1.5 rounded-lg bg-[#181B23] border border-[#363D4F]">
                    <p className="text-[10px] text-[#64748B] font-medium">{t('periods.week')}</p>
                    <p className="text-xs font-bold text-[#3B82F6] mt-0.5">
                      {formatDZD(breakdown.week.barberShare)}
                    </p>
                    <p className="text-[9px] text-[#64748B]">
                      CA: {formatDZD(breakdown.week.revenue)}
                    </p>
                  </div>
                  <div className="p-1.5 rounded-lg bg-[#181B23] border border-[#253D63]">
                    <p className="text-[10px] text-[#64748B] font-medium">{t('periods.month')}</p>
                    <p className="text-xs font-bold text-[#38BDF8] mt-0.5">
                      {formatDZD(breakdown.month.barberShare)}
                    </p>
                    <p className="text-[9px] text-[#64748B]">
                      CA: {formatDZD(breakdown.month.revenue)}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl bg-[#181B23] border border-[#262B38] p-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 mb-4">
            <h3 className="font-semibold text-[#F8FAFC] flex items-center gap-2">
              <Scissors weight="regular" className="w-4 h-4 text-[#3B82F6]" />
              {t('dashboard.recentTransactions')}
            </h3>
            <span className="text-[11px] text-[#3B82F6]">
              {t('dashboard.onlyGerantCanDelete')}
            </span>
          </div>
          <div className="space-y-2.5 max-h-80 overflow-y-auto pe-1">
            {filteredTx.slice(0, 12).map((tx) => {
              const barber = profiles.find((p) => p.id === tx.barber_id);
              return (
                <div
                  key={tx.id}
                  className="flex items-center justify-between p-3 rounded-xl bg-[#13161D] border border-[#262B38] text-sm"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-[#F8FAFC] truncate">
                      {language === 'ar' ? tx.service_name_ar : tx.service_name_fr}
                    </p>
                    <p className="text-xs text-[#64748B] truncate">
                      {barber?.full_name ?? 'Coiffeur'} •{' '}
                      {new Date(tx.created_at).toLocaleTimeString(
                        language === 'ar' ? 'ar-DZ' : 'fr-FR',
                        { hour: '2-digit', minute: '2-digit' }
                      )}
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0 ms-3">
                    <div className="text-end">
                      <p className="font-bold text-[#F8FAFC]">{formatDZD(tx.amount)}</p>
                      <p className="text-[11px] text-[#34D399]">
                        +{formatDZD(tx.salon_share)} {t('dashboard.salonShare').toLowerCase()}
                      </p>
                    </div>
                    <button
                      onClick={() => void handleDeleteTx(tx.id)}
                      className="lux-btn-danger p-1.5 cursor-pointer"
                      title={t('app.delete')}
                    >
                      <Trash weight="regular" className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
            {filteredTx.length === 0 && (
              <p className="text-sm text-[#64748B] text-center py-8">{t('app.noData')}</p>
            )}
          </div>
        </div>
      </div>

      {/* Suivi compact des acomptes pris (visible uniquement au Gérant) */}
      <div className="rounded-2xl bg-[#181B23] border border-[#262B38] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#262B38] flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold text-sm text-[#F8FAFC] flex items-center gap-2">
            <MinusCircle weight="regular" className="w-4 h-4 text-[#FB7185]" />
            {t('advances.historyTitle')} ({t(`periods.${period}`)})
          </h3>
          <span className="text-xs font-bold text-[#FB7185] bg-[#27131A] border border-[#5B1D2D] px-2.5 py-0.5 rounded-full lux-nums">
            -{formatDZD(filteredAdvances.reduce((s, a) => s + Number(a.amount), 0))}
          </span>
        </div>
        {filteredAdvances.length > 0 ? (
          <div className="divide-y divide-[#262B38] max-h-60 overflow-y-auto">
            {filteredAdvances.map((adv) => {
              const barber = profiles.find((p) => p.id === adv.barber_id);
              return (
                <div
                  key={adv.id}
                  className="flex items-center justify-between gap-3 px-5 py-2.5 text-xs sm:text-sm hover:bg-[#13161D] transition"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-medium text-[#F8FAFC] truncate">
                      {barber?.full_name ?? 'Coiffeur'}
                    </span>
                    <span className="text-xs text-[#64748B] truncate hidden sm:inline">
                      {barber?.station_name || '-'}
                    </span>
                    <span className="text-[11px] text-[#64748B] shrink-0 lux-nums">
                      {new Date(adv.created_at).toLocaleString(
                        language === 'ar' ? 'ar-DZ' : 'fr-FR',
                        { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }
                      )}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-bold text-[#FB7185] lux-nums">-{formatDZD(adv.amount)}</span>
                    <button
                      onClick={() => {
                        if (window.confirm(t('advances.deleteConfirm'))) {
                          void deleteAdvance(adv.id);
                        }
                      }}
                      className="lux-btn-danger p-1.5 cursor-pointer"
                      title={t('app.delete')}
                    >
                      <Trash weight="regular" className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-sm text-[#64748B] text-center py-5">{t('app.noData')}</p>
        )}
      </div>
    </div>
  );
};
