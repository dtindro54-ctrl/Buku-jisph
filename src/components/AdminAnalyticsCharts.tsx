import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, TrendingUp } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import {
  formatIDR,
  type MonthlyAnalyticsPoint,
  type OrderStatus,
  type OrderStatusBreakdownItem,
} from '../types/marketplace';

interface AdminAnalyticsChartsProps {
  monthlyAnalytics: MonthlyAnalyticsPoint[];
  statusBreakdown: OrderStatusBreakdownItem[];
}

const STATUS_COLORS: Record<OrderStatus, string> = {
  approved: '#16A34A',
  awaiting_verification: '#2563EB',
  pending_payment: '#D97706',
  rejected: '#DC2626',
  expired: '#94A3B8',
};

function formatCompactIDR(value: number): string {
  if (value === 0) return 'Rp 0';
  if (value >= 1_000_000_000) {
    return `Rp ${(value / 1_000_000_000).toFixed(1).replace('.', ',')} M`;
  }
  if (value >= 1_000_000) {
    return `Rp ${(value / 1_000_000).toFixed(1).replace('.', ',')} jt`;
  }
  if (value >= 1_000) {
    return `Rp ${Math.round(value / 1_000)} rb`;
  }
  return `Rp ${value}`;
}

interface RevenueTooltipProps {
  active?: boolean;
  label?: string;
  payload?: Array<{
    value?: number;
    payload?: MonthlyAnalyticsPoint;
  }>;
}

function RevenueTooltip({ active, label, payload }: RevenueTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  if (!point) return null;

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-3 shadow-md text-xs space-y-1.5 min-w-[190px]">
      <p className="font-bold text-slate-900 dark:text-slate-100 border-b border-slate-100 dark:border-slate-800 pb-1">
        {label}
      </p>
      <div className="flex items-center justify-between gap-4">
        <span className="text-slate-500 dark:text-slate-400">Pendapatan Disetujui</span>
        <span className="font-mono font-bold tabular-nums text-blue-700 dark:text-blue-400">
          {formatIDR(point.approvedRevenue)}
        </span>
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-slate-500 dark:text-slate-400">Pesanan Disetujui</span>
        <span className="font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
          {point.approvedCount} transaksi
        </span>
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-slate-500 dark:text-slate-400">Total Pesanan Masuk</span>
        <span className="font-mono tabular-nums text-slate-700 dark:text-slate-200">
          {point.totalOrders}
        </span>
      </div>
    </div>
  );
}

interface StatusTooltipProps {
  active?: boolean;
  label?: string;
  payload?: Array<{
    name?: string;
    value?: number;
    color?: string;
  }>;
}

function StatusTrendTooltip({ active, label, payload }: StatusTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const total = payload.reduce((sum, entry) => sum + Number(entry.value || 0), 0);

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-3 shadow-md text-xs space-y-1.5 min-w-[200px]">
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-1">
        <span className="font-bold text-slate-900 dark:text-slate-100">{label}</span>
        <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
          {total} pesanan
        </span>
      </div>
      <div className="space-y-1">
        {payload.map((entry) => (
          <div key={entry.name} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              <span
                className="w-2.5 h-2.5 rounded-xs shrink-0"
                style={{ backgroundColor: entry.color }}
              />
              {entry.name}
            </span>
            <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {entry.value ?? 0}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminAnalyticsCharts({
  monthlyAnalytics,
  statusBreakdown,
}: AdminAnalyticsChartsProps) {
  const { isDark } = useTheme();
  const [rangeMonths, setRangeMonths] = useState<6 | 12>(6);

  const gridStroke = isDark ? '#1E293B' : '#E2E8F0';
  const axisTickColor = isDark ? '#94A3B8' : '#64748B';
  const axisLineColor = isDark ? '#334155' : '#CBD5E1';
  const dotStrokeColor = isDark ? '#0F172A' : '#FFFFFF';
  const areaStrokeColor = isDark ? '#60A5FA' : '#2563EB';
  const barCursorFill = isDark ? 'rgba(51, 65, 85, 0.35)' : 'rgba(226, 232, 240, 0.45)';

  const visibleSeries = useMemo(() => {
    if (monthlyAnalytics.length <= rangeMonths) return monthlyAnalytics;
    return monthlyAnalytics.slice(-rangeMonths);
  }, [monthlyAnalytics, rangeMonths]);

  const periodMetrics = useMemo(() => {
    const totalRevenue = visibleSeries.reduce((acc, m) => acc + m.approvedRevenue, 0);
    const totalApproved = visibleSeries.reduce((acc, m) => acc + m.approvedCount, 0);
    const totalOrders = visibleSeries.reduce((acc, m) => acc + m.totalOrders, 0);
    const avgMonthly = visibleSeries.length > 0 ? Math.round(totalRevenue / visibleSeries.length) : 0;
    return { totalRevenue, totalApproved, totalOrders, avgMonthly };
  }, [visibleSeries]);

  const totalAllStatuses = useMemo(
    () => statusBreakdown.reduce((acc, item) => acc + item.count, 0),
    [statusBreakdown]
  );

  const hasAnyOrderData = periodMetrics.totalOrders > 0 || periodMetrics.totalRevenue > 0;

  return (
    <section aria-label="Visualisasi Analitik Pendapatan dan Tren Pesanan" className="space-y-6">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Grafik 1: Pendapatan Bulanan Disetujui */}
        <div className="xl:col-span-7 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 flex flex-col justify-between gap-5">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Pendapatan Bulanan Disetujui
                </h2>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Akumulasi transaksi berstatus{' '}
                <span className="font-medium text-slate-700 dark:text-slate-200">approved</span>{' '}
                dalam Rupiah ({rangeMonths} bulan terakhir).
              </p>
            </div>

            <div
              className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 self-start"
              role="group"
              aria-label="Rentang bulan grafik"
            >
              <button
                type="button"
                onClick={() => setRangeMonths(6)}
                className={`h-8 px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  rangeMonths === 6
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                6 Bulan
              </button>
              <button
                type="button"
                onClick={() => setRangeMonths(12)}
                className={`h-8 px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  rangeMonths === 12
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                12 Bulan
              </button>
            </div>
          </div>

          {/* Ringkasan Angka Periode */}
          <div className="grid grid-cols-3 gap-4 py-3 border-y border-slate-100 dark:border-slate-800">
            <div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Total Periode ({rangeMonths} Bln)
              </p>
              <p className="text-sm sm:text-base font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                {formatIDR(periodMetrics.totalRevenue)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Rata-rata / Bulan</p>
              <p className="text-sm sm:text-base font-bold font-mono tabular-nums text-indigo-700 dark:text-indigo-400 mt-0.5">
                {formatIDR(periodMetrics.avgMonthly)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Transaksi Disetujui</p>
              <p className="text-sm sm:text-base font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-0.5">
                {periodMetrics.totalApproved}
              </p>
            </div>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={visibleSeries}
                margin={{ top: 8, right: 12, left: 4, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="approvedRevenueFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={areaStrokeColor} stopOpacity={isDark ? 0.32 : 0.26} />
                    <stop offset="95%" stopColor="#4338CA" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis
                  dataKey="monthLabel"
                  tick={{ fill: axisTickColor, fontSize: 11 }}
                  axisLine={{ stroke: axisLineColor }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={formatCompactIDR}
                  tick={{ fill: axisTickColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={76}
                  allowDecimals={false}
                />
                <Tooltip content={<RevenueTooltip />} />
                <Area
                  type="monotone"
                  dataKey="approvedRevenue"
                  name="Pendapatan Disetujui"
                  stroke={areaStrokeColor}
                  strokeWidth={2.5}
                  fill="url(#approvedRevenueFill)"
                  activeDot={{ r: 5, fill: areaStrokeColor, stroke: dotStrokeColor, strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          {!hasAnyOrderData && (
            <p className="text-xs text-slate-500 dark:text-slate-400 text-center">
              Belum ada transaksi pada periode {rangeMonths} bulan terakhir. Grafik akan otomatis
              memperbarui diri saat pembayaran diverifikasi dan disetujui.
            </p>
          )}
        </div>

        {/* Grafik 2: Tren Status Pesanan Bulanan */}
        <div className="xl:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 flex flex-col justify-between gap-5">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Tren Status Pesanan
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Distribusi bulanan pesanan berdasarkan status verifikasi ({rangeMonths} bulan terakhir).
            </p>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={visibleSeries}
                margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
                barCategoryGap="24%"
              >
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis
                  dataKey="monthLabel"
                  tick={{ fill: axisTickColor, fontSize: 11 }}
                  axisLine={{ stroke: axisLineColor }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: axisTickColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<StatusTrendTooltip />} cursor={{ fill: barCursorFill }} />
                <Legend
                  iconType="square"
                  iconSize={8}
                  wrapperStyle={{
                    fontSize: '11px',
                    paddingTop: '8px',
                    color: axisTickColor,
                  }}
                />
                <Bar
                  dataKey="approvedCount"
                  name="Disetujui"
                  stackId="orders"
                  fill={STATUS_COLORS.approved}
                  radius={[0, 0, 0, 0]}
                />
                <Bar
                  dataKey="awaitingVerificationCount"
                  name="Menunggu Verifikasi"
                  stackId="orders"
                  fill={STATUS_COLORS.awaiting_verification}
                />
                <Bar
                  dataKey="pendingPaymentCount"
                  name="Menunggu Bayar"
                  stackId="orders"
                  fill={STATUS_COLORS.pending_payment}
                />
                <Bar
                  dataKey="rejectedCount"
                  name="Ditolak"
                  stackId="orders"
                  fill={STATUS_COLORS.rejected}
                />
                <Bar
                  dataKey="expiredCount"
                  name="Kedaluwarsa"
                  stackId="orders"
                  fill={STATUS_COLORS.expired}
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Ringkasan Proporsi Status Keseluruhan */}
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2 text-xs">
            {statusBreakdown.map((item) => {
              const pct =
                totalAllStatuses > 0 ? Math.round((item.count / totalAllStatuses) * 100) : 0;
              return (
                <div key={item.status} className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 truncate">
                    <span
                      className="w-2.5 h-2.5 rounded-xs shrink-0"
                      style={{ backgroundColor: STATUS_COLORS[item.status] }}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 shrink-0">
                    {item.count}{' '}
                    <span className="text-slate-400 dark:text-slate-500 font-normal">({pct}%)</span>
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
