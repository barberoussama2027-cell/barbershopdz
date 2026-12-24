import React, { useState } from 'react';
import { useLanguage } from '../context/LanguageContext';

export interface ChartPoint {
  label: string;
  revenue: number;
  netProfit: number;
  count: number;
}

export const RevenueProfitChart: React.FC<{ data: ChartPoint[] }> = ({ data }) => {
  const { formatDZD, t } = useLanguage();
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (data.length === 0) {
    return (
      <div className="h-56 flex items-center justify-center text-sm text-ink-3">
        {t('app.noData')}
      </div>
    );
  }

  const maxVal = Math.max(1000, ...data.map((d) => Math.max(d.revenue, Math.abs(d.netProfit))));

  return (
    <div className="space-y-4" role="img" aria-label={t('dashboard.revenueChartTitle')}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-xs text-ink-3">
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-brass" />
            {t('dashboard.grossRevenue')}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-success" />
            {t('dashboard.netMargin')}
          </span>
        </div>
        {hoveredIdx !== null && data[hoveredIdx] && (
          <div className="text-ink font-medium">
            {data[hoveredIdx].label} :{' '}
            <span className="text-brass font-semibold">{formatDZD(data[hoveredIdx].revenue)}</span> |{' '}
            <span className="text-success font-semibold">{formatDZD(data[hoveredIdx].netProfit)}</span>
          </div>
        )}
      </div>

      <div className="overflow-x-auto pb-1 -mx-1 px-1">
        <div
          className={`h-52 sm:h-64 lg:h-72 flex items-end gap-2 sm:gap-2.5 pt-4 border-b border-line pb-2 ${
            data.length > 7 ? 'min-w-[440px] sm:min-w-0' : ''
          }`}
        >
          {data.map((point, idx) => {
            const revH = Math.max(4, Math.round((point.revenue / maxVal) * 100));
            const netH = Math.max(
              4,
              Math.round((Math.max(0, point.netProfit) / maxVal) * 100)
            );
            const isHovered = hoveredIdx === idx;
            return (
              <div
                key={point.label}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                onClick={() => setHoveredIdx(isHovered ? null : idx)}
                className="flex-1 flex flex-col items-center h-full justify-end group cursor-pointer"
              >
                <div className="w-full flex items-end justify-center gap-1 h-full">
                  <div
                    style={{
                      height: `${revH}%`,
                      '--i': idx,
                    } as React.CSSProperties}
                    className={`lux-bar-grow w-2.5 sm:w-4 rounded-t-md transition-all duration-300 ${
                      hoveredIdx !== null && !isHovered ? 'opacity-40' : ''
                    } ${
                      isHovered ? 'bg-warning' : 'bg-brass'
                    }`}
                    title={`${point.label} - ${formatDZD(point.revenue)}`}
                  />
                  <div
                    style={{
                      height: `${netH}%`,
                      '--i': idx,
                    } as React.CSSProperties}
                    className={`lux-bar-grow w-2.5 sm:w-4 rounded-t-md transition-all duration-300 ${
                      hoveredIdx !== null && !isHovered ? 'opacity-40' : ''
                    } ${
                      point.netProfit < 0
                        ? 'bg-danger'
                        : isHovered
                        ? 'bg-success'
                        : 'bg-success'
                    }`}
                    title={`${point.label} - ${formatDZD(point.netProfit)}`}
                  />
                </div>
                <span className="mt-2 text-xs text-ink-3 truncate max-w-full">
                  {point.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export interface TrafficPoint {
  label: string;
  count: number;
}

export const TrafficBarChart: React.FC<{ data: TrafficPoint[]; accent?: 'amber' | 'sky' }> = ({
  data,
  accent = 'sky',
}) => {
  const { t } = useLanguage();
  if (data.length === 0) {
    return (
      <div className="h-44 flex items-center justify-center text-sm text-ink-3">
        {t('app.noData')}
      </div>
    );
  }

  const maxCount = Math.max(1, ...data.map((d) => d.count));
  const chartLabel =
    accent === 'amber' ? t('dashboard.dailyTrafficTitle') : t('dashboard.trafficChartTitle');

  return (
    <div className="overflow-x-auto pb-1 -mx-1 px-1" role="img" aria-label={chartLabel}>
      <div
        className={`h-44 sm:h-48 lg:h-56 flex items-end gap-1.5 sm:gap-2 pt-4 border-b border-line pb-2 ${
          data.length > 8 ? 'min-w-[430px] sm:min-w-0' : ''
        }`}
      >
        {data.map((d, idx) => {
          const heightPct = d.count === 0 ? 3 : Math.max(8, Math.round((d.count / maxCount) * 100));
          return (
            <div key={d.label} className="flex-1 flex flex-col items-center h-full justify-end group">
              <span
                className={`text-xs mb-1 transition ${
                  d.count > 0
                    ? 'text-ink-2 opacity-100 sm:opacity-0 sm:group-hover:opacity-100'
                    : 'text-ink-3 opacity-0 group-hover:opacity-100'
                }`}
              >
                {d.count}
              </span>
              <div
                style={{
                  height: `${heightPct}%`,
                  '--i': idx,
                } as React.CSSProperties}
                className={`lux-bar-grow w-full max-w-[26px] rounded-t-md transition-all ${
                  d.count === 0
                    ? 'bg-surface'
                    : accent === 'amber'
                    ? 'bg-ink-3/80 group-hover:bg-ink-2'
                    : 'bg-brass/80 group-hover:bg-brass'
                }`}
                title={`${d.label}: ${d.count}`}
              />
              <span className="mt-2 text-xs text-ink-3 truncate max-w-full">{d.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
