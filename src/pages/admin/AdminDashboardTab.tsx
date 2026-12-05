import { useCallback, useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  Calendar,
  RefreshCw,
  TrendingUp,
} from 'lucide-react';
import { fetchAdminDashboard } from '../../lib/adminApi';
import type { DashboardOverviewData } from '../../types/admin';
import { formatPaiseAsInr } from '../../utils/commerce';

type PresetKey = 'today' | '7d' | '30d' | '90d' | 'all' | 'custom';

function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getPresetRange(preset: PresetKey): { from: string; to: string } {
  const now = new Date();
  const to = toIsoDate(now);
  if (preset === 'today') return { from: to, to };
  if (preset === '7d') {
    return { from: toIsoDate(new Date(now.getTime() - 6 * 86400_000)), to };
  }
  if (preset === '90d') {
    return { from: toIsoDate(new Date(now.getTime() - 89 * 86400_000)), to };
  }
  if (preset === 'all') {
    return { from: '2024-01-01', to };
  }
  return { from: toIsoDate(new Date(now.getTime() - 29 * 86400_000)), to };
}

export function AdminDashboardTab({
  onJumpToTab,
}: {
  onJumpToTab: (tab: string) => void;
}) {
  const initial = getPresetRange('30d');
  const [preset, setPreset] = useState<PresetKey>('30d');
  const [fromDate, setFromDate] = useState(initial.from);
  const [toDate, setToDate] = useState(initial.to);
  const [granularity, setGranularity] = useState<'day' | 'week' | 'month'>('day');

  const [data, setData] = useState<DashboardOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminDashboard({
        from: fromDate,
        to: toDate,
        granularity,
      });
      setData(res);
    } catch (err: any) {
      setError(err?.message || 'Unable to load dashboard metrics.');
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate, granularity]);

  useEffect(() => {
    load();
  }, [load]);

  const applyPreset = (next: PresetKey) => {
    setPreset(next);
    if (next !== 'custom') {
      const range = getPresetRange(next);
      setFromDate(range.from);
      setToDate(range.to);
    }
  };

  return (
    <div className="space-y-6">
      {/* Filter & Date Range Toolbar */}
      <div className="bg-[#FFFCF8] border border-[#E8D9C5] p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { key: 'today', label: 'Today' },
              { key: '7d', label: '7D' },
              { key: '30d', label: '30D' },
              { key: '90d', label: '90D' },
              { key: 'all', label: 'All Time' },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => applyPreset(item.key)}
              className={`px-3 py-1.5 text-xs font-medium border transition-colors whitespace-nowrap ${
                preset === item.key
                  ? 'bg-[#30251F] border-[#30251F] text-[#FFFCF8]'
                  : 'bg-[#FAF7F2] border-[#E8D9C5] text-[#30251F]/80 hover:border-[#B69A68]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <div className="inline-flex items-center gap-1.5 border border-[#E8D9C5] bg-[#FAF7F2] px-2.5 py-1.5">
            <Calendar className="w-3.5 h-3.5 text-[#B69A68]" />
            <input
              type="date"
              aria-label="Start date"
              value={fromDate}
              onChange={(e) => {
                setPreset('custom');
                setFromDate(e.target.value);
              }}
              className="bg-transparent text-[#30251F] focus:outline-none tabular-nums"
            />
            <span className="text-[#30251F]/40">to</span>
            <input
              type="date"
              aria-label="End date"
              value={toDate}
              onChange={(e) => {
                setPreset('custom');
                setToDate(e.target.value);
              }}
              className="bg-transparent text-[#30251F] focus:outline-none tabular-nums"
            />
          </div>

          <select
            aria-label="Chart granularity"
            value={granularity}
            onChange={(e) =>
              setGranularity(e.target.value as 'day' | 'week' | 'month')
            }
            className="border border-[#E8D9C5] bg-[#FAF7F2] px-2.5 py-1.5 text-xs text-[#30251F] focus:outline-none focus:border-[#B69A68]"
          >
            <option value="day">By Day</option>
            <option value="week">By Week</option>
            <option value="month">By Month</option>
          </select>

          <button
            type="button"
            onClick={load}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#E8D9C5] bg-[#FFFCF8] text-[#30251F] hover:border-[#B69A68] transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-[#F3E5DF] border border-[#B77C83] text-sm text-[#30251F]">
          {error}
        </div>
      )}

      {loading && !data ? (
        <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-3">
          {Array.from({ length: 14 }).map((_, i) => (
            <div
              key={i}
              className="h-24 bg-[#E8D9C5]/35 border border-[#E8D9C5] animate-pulse"
            />
          ))}
        </div>
      ) : data ? (
        <>
          {/* 14 Live Database KPIs — Structured Single-Elevation Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-3">
            <KpiCell
              label="Total Revenue"
              value={formatPaiseAsInr(data.kpis.totalRevenuePaise)}
              accent="gold"
            />
            <KpiCell
              label="Today's Revenue"
              value={formatPaiseAsInr(data.kpis.todayRevenuePaise)}
            />
            <KpiCell
              label="Total Orders"
              value={String(data.kpis.totalOrders)}
            />
            <KpiCell
              label="Today's Orders"
              value={String(data.kpis.todayOrders)}
            />
            <KpiCell
              label="Pending Payments"
              value={String(data.kpis.pendingPayments)}
              accent={data.kpis.pendingPayments > 0 ? 'amber' : undefined}
            />
            <KpiCell
              label="Completed Orders"
              value={String(data.kpis.completedOrders)}
              accent="green"
            />
            <KpiCell
              label="Cancelled Orders"
              value={String(data.kpis.cancelledOrders)}
              accent={data.kpis.cancelledOrders > 0 ? 'crimson' : undefined}
            />
            <KpiCell
              label="Website Visitors"
              value={String(data.kpis.totalVisitors)}
            />
            <KpiCell
              label="Unique Visitors"
              value={String(data.kpis.uniqueVisitors)}
            />
            <KpiCell
              label="Online Now (5m)"
              value={
                data.analyticsEnabled
                  ? String(data.kpis.visitorsOnlineNow)
                  : 'Paused'
              }
              subtext={
                data.analyticsEnabled
                  ? 'Active consented sessions'
                  : 'Tracking paused in Settings'
              }
            />
            <KpiCell
              label="Conversion Rate"
              value={`${data.kpis.conversionRatePercent.toFixed(2)}%`}
            />
            <KpiCell
              label="Total Products"
              value={String(data.kpis.totalProducts)}
            />
            <KpiCell
              label="Low-Stock Items"
              value={String(data.kpis.lowStockProducts)}
              accent={data.kpis.lowStockProducts > 0 ? 'amber' : undefined}
            />
            <KpiCell
              label="Out-of-Stock"
              value={String(data.kpis.outOfStockProducts)}
              accent={data.kpis.outOfStockProducts > 0 ? 'crimson' : undefined}
            />
          </div>

          {/* Primary Charts Row: Revenue & Orders Over Time */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <div className="bg-[#FFFCF8] border border-[#E8D9C5] p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.16em] text-[#B69A68] font-medium">
                    Financial Performance
                  </p>
                  <h2 className="font-serif text-xl text-[#30251F]">
                    Revenue Over Time (INR)
                  </h2>
                </div>
                <span className="text-xs text-[#30251F]/60 tabular-nums">
                  {data.charts.timeSeries.length} periods
                </span>
              </div>
              <div className="h-[260px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.charts.timeSeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E8D9C5" />
                    <XAxis
                      dataKey="bucket"
                      tick={{ fontSize: 11, fill: '#30251F' }}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: '#30251F' }}
                      tickLine={false}
                    />
                    <Tooltip
                      formatter={(val: any) => [
                        `₹${Number(val || 0).toLocaleString('en-IN')}`,
                        'Revenue',
                      ]}
                      contentStyle={{
                        backgroundColor: '#FFFCF8',
                        borderColor: '#E8D9C5',
                        fontSize: 12,
                      }}
                    />
                    <Bar dataKey="revenueInr" fill="#B69A68" radius={[2, 2, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-[#FFFCF8] border border-[#E8D9C5] p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.16em] text-[#B69A68] font-medium">
                    Traffic Telemetry
                  </p>
                  <h2 className="font-serif text-xl text-[#30251F]">
                    Visitors Over Time
                  </h2>
                </div>
                <span className="text-xs text-[#30251F]/60">
                  First-party DB sessions
                </span>
              </div>
              <div className="h-[260px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.charts.timeSeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E8D9C5" />
                    <XAxis
                      dataKey="bucket"
                      tick={{ fontSize: 11, fill: '#30251F' }}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: '#30251F' }}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFCF8',
                        borderColor: '#E8D9C5',
                        fontSize: 12,
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="visitors"
                      name="Sessions"
                      stroke="#30251F"
                      fill="#E8D9C5"
                      fillOpacity={0.6}
                    />
                    <Area
                      type="monotone"
                      dataKey="uniqueVisitors"
                      name="Unique Visitors"
                      stroke="#B77C83"
                      fill="#F3E5DF"
                      fillOpacity={0.5}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Secondary Charts Row: Orders Over Time + Bestselling Categories + Conversion Funnel */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            <div className="bg-[#FFFCF8] border border-[#E8D9C5] p-5">
              <p className="text-[11px] uppercase tracking-[0.16em] text-[#B69A68] font-medium">
                Order Velocity
              </p>
              <h2 className="font-serif text-xl text-[#30251F] mb-4">
                Orders Over Time
              </h2>
              <div className="h-[230px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data.charts.timeSeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E8D9C5" />
                    <XAxis
                      dataKey="bucket"
                      tick={{ fontSize: 10, fill: '#30251F' }}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: '#30251F' }}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFCF8',
                        borderColor: '#E8D9C5',
                        fontSize: 12,
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="orders"
                      stroke="#30251F"
                      strokeWidth={2}
                      dot={{ r: 3, fill: '#B69A68' }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-[#FFFCF8] border border-[#E8D9C5] p-5">
              <p className="text-[11px] uppercase tracking-[0.16em] text-[#B69A68] font-medium">
                Category Demand
              </p>
              <h2 className="font-serif text-xl text-[#30251F] mb-4">
                Bestselling Categories
              </h2>
              {data.charts.bestsellingCategories.length === 0 ? (
                <div className="h-[230px] flex items-center justify-center text-xs text-[#30251F]/55 text-center px-4">
                  No completed category sales in the selected date window yet.
                </div>
              ) : (
                <div className="h-[230px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={data.charts.bestsellingCategories}
                      layout="vertical"
                      margin={{ left: 10, right: 10 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E8D9C5" />
                      <XAxis type="number" tick={{ fontSize: 10 }} />
                      <YAxis
                        type="category"
                        dataKey="categoryName"
                        width={110}
                        tick={{ fontSize: 10, fill: '#30251F' }}
                      />
                      <Tooltip
                        formatter={(val: any) => [
                          `₹${Number(val || 0).toLocaleString('en-IN')}`,
                          'Revenue',
                        ]}
                        contentStyle={{
                          backgroundColor: '#FFFCF8',
                          borderColor: '#E8D9C5',
                          fontSize: 12,
                        }}
                      />
                      <Bar dataKey="revenueInr" fill="#30251F" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="bg-[#FFFCF8] border border-[#E8D9C5] p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.16em] text-[#B69A68] font-medium">
                    Storefront Funnel
                  </p>
                  <h2 className="font-serif text-xl text-[#30251F]">
                    Conversion Breakdown
                  </h2>
                </div>
                <TrendingUp className="w-4 h-4 text-[#B69A68]" />
              </div>
              <div className="space-y-3 mt-4">
                {data.charts.conversionFunnel.map((stage, idx) => {
                  const maxVal = Math.max(
                    1,
                    ...data.charts.conversionFunnel.map((s) => s.count),
                  );
                  const pct = Math.round((stage.count / maxVal) * 100);
                  return (
                    <div key={stage.stage} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#30251F]/80">{stage.stage}</span>
                        <span className="font-mono font-semibold text-[#30251F] tabular-nums">
                          {stage.count.toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div className="h-2 bg-[#FAF7F2] border border-[#E8D9C5]/70 overflow-hidden">
                        <div
                          className="h-full transition-all duration-300"
                          style={{
                            width: `${pct}%`,
                            backgroundColor:
                              idx === data.charts.conversionFunnel.length - 1
                                ? '#16A34A'
                                : '#B69A68',
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Bottom Row: Top-Performing Products & Low Stock Alerts */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            <div className="xl:col-span-8 bg-[#FFFCF8] border border-[#E8D9C5]">
              <div className="px-5 py-4 border-b border-[#E8D9C5] flex items-center justify-between">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.16em] text-[#B69A68] font-medium">
                    Product Leaders
                  </p>
                  <h2 className="font-serif text-xl text-[#30251F]">
                    Top-Performing Products
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => onJumpToTab('inventory')}
                  className="text-xs uppercase tracking-[0.12em] text-[#30251F] hover:text-[#B69A68] underline underline-offset-4"
                >
                  Manage Inventory
                </button>
              </div>
              {data.topProducts.length === 0 ? (
                <div className="p-8 text-center text-sm text-[#30251F]/60">
                  No product sales recorded in this date range yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-[#E8D9C5] bg-[#FAF7F2] text-[#30251F]/65 uppercase tracking-[0.1em]">
                        <th className="py-2.5 px-4 font-medium">Product</th>
                        <th className="py-2.5 px-4 font-medium">SKU</th>
                        <th className="py-2.5 px-4 font-medium text-right">
                          Units Sold
                        </th>
                        <th className="py-2.5 px-4 font-medium text-right">
                          Revenue
                        </th>
                        <th className="py-2.5 px-4 font-medium text-right">
                          In Stock
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E8D9C5]/60">
                      {data.topProducts.map((p) => (
                        <tr
                          key={p.productId}
                          className="hover:bg-[#FAF7F2]/80 transition-colors"
                        >
                          <td className="py-2.5 px-4 font-medium text-[#30251F]">
                            {p.name}
                          </td>
                          <td className="py-2.5 px-4 font-mono text-[#30251F]/70">
                            {p.sku}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                            {p.unitsSold}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono font-semibold tabular-nums">
                            {formatPaiseAsInr(p.revenuePaise)}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                            {p.stockCount}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="xl:col-span-4 bg-[#FFFCF8] border border-[#E8D9C5] flex flex-col">
              <div className="px-5 py-4 border-b border-[#E8D9C5] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-[#D97706]" />
                  <h2 className="font-serif text-xl text-[#30251F]">
                    Stock Alerts
                  </h2>
                </div>
                <span className="text-xs font-mono text-[#30251F]/60 tabular-nums">
                  {data.kpis.lowStockProducts + data.kpis.outOfStockProducts} flagged
                </span>
              </div>
              <div className="p-4 space-y-2.5 flex-1">
                {data.outOfStockList.length === 0 &&
                data.lowStockList.length === 0 ? (
                  <p className="text-xs text-[#16A34A] py-6 text-center">
                    All active SKUs are currently above their low-stock thresholds.
                  </p>
                ) : (
                  <>
                    {data.outOfStockList.map((item) => (
                      <div
                        key={`oos-${item.id}`}
                        className="flex items-center justify-between gap-2 p-2.5 border border-[#DC2626]/30 bg-[#FEF2F2] text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-medium text-[#30251F] truncate">
                            {item.name}
                          </p>
                          <p className="font-mono text-[11px] text-[#30251F]/60">
                            {item.sku}
                          </p>
                        </div>
                        <span className="font-mono font-semibold text-[#DC2626] shrink-0">
                          0 left
                        </span>
                      </div>
                    ))}
                    {data.lowStockList.map((item) => (
                      <div
                        key={`low-${item.id}`}
                        className="flex items-center justify-between gap-2 p-2.5 border border-[#D97706]/30 bg-[#FFFBEB] text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-medium text-[#30251F] truncate">
                            {item.name}
                          </p>
                          <p className="font-mono text-[11px] text-[#30251F]/60">
                            {item.sku} · Threshold {item.lowStockThreshold}
                          </p>
                        </div>
                        <span className="font-mono font-semibold text-[#D97706] shrink-0">
                          {item.stockCount} left
                        </span>
                      </div>
                    ))}
                  </>
                )}
              </div>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}

function KpiCell({
  label,
  value,
  subtext,
  accent,
}: {
  label: string;
  value: string;
  subtext?: string;
  accent?: 'gold' | 'green' | 'amber' | 'crimson';
}) {
  const valueColor =
    accent === 'green'
      ? 'text-[#16A34A]'
      : accent === 'amber'
        ? 'text-[#D97706]'
        : accent === 'crimson'
          ? 'text-[#DC2626]'
          : accent === 'gold'
            ? 'text-[#8C6D3B]'
            : 'text-[#30251F]';

  return (
    <div className="bg-[#FFFCF8] border border-[#E8D9C5] p-3.5 flex flex-col justify-between min-w-0">
      <p className="text-[10.5px] uppercase tracking-[0.12em] text-[#30251F]/60 truncate">
        {label}
      </p>
      <p
        className={`mt-2 font-mono text-xl font-semibold tabular-nums truncate ${valueColor}`}
      >
        {value}
      </p>
      {subtext && (
        <p className="mt-1 text-[10px] text-[#30251F]/50 truncate">{subtext}</p>
      )}
    </div>
  );
}
