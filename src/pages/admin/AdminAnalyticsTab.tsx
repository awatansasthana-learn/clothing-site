import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Calendar,
  Globe,
  Monitor,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { fetchAdminAnalyticsApi } from '../../lib/adminApi';
import type { AnalyticsReportData } from '../../types/admin';

function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function AdminAnalyticsTab() {
  const now = new Date();
  const [from, setFrom] = useState(
    toIsoDate(new Date(now.getTime() - 29 * 86400_000)),
  );
  const [to, setTo] = useState(toIsoDate(now));
  const [data, setData] = useState<AnalyticsReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminAnalyticsApi({ from, to });
      setData(res);
    } catch (err: any) {
      setError(err?.message || 'Failed to load visitor analytics.');
    } finally {
      setLoading(false);
    }
  }, [from, to]);

  useEffect(() => {
    load();
  }, [load]);

  const formatDuration = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return mins > 0 ? `${mins}m ${rem}s` : `${rem}s`;
  };

  return (
    <div className="space-y-6">
      <div className="bg-[#FFFCF8] border border-[#E8D9C5] p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 text-[#30251F]">
          <ShieldCheck className="w-4 h-4 text-[#16A34A]" />
          <span>
            Privacy-conscious first-party telemetry (consent-gated, anonymized
            session hashes — zero PII stored).
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 border border-[#E8D9C5] bg-[#FAF7F2] px-2.5 py-1.5">
            <Calendar className="w-3.5 h-3.5 text-[#B69A68]" />
            <input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="bg-transparent tabular-nums focus:outline-none"
            />
            <span className="text-[#30251F]/40">to</span>
            <input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="bg-transparent tabular-nums focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#E8D9C5] bg-[#FAF7F2] hover:border-[#B69A68]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-[#F3E5DF] border border-[#B77C83] text-xs">
          {error}
        </div>
      )}

      {data && (
        <>
          {!data.analyticsEnabled && (
            <div className="p-4 bg-[#FFFBEB] border border-[#FCD34D] text-xs text-[#92400E]">
              Storefront analytics tracking is currently paused in Settings.
              Historical database sessions remain visible below.
            </div>
          )}

          {/* Summary KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {[
              {
                label: 'Active Online (5m)',
                value: String(data.summary.onlineNow),
                highlight: true,
              },
              {
                label: 'Total Sessions',
                value: String(data.summary.totalSessions),
              },
              {
                label: 'Unique Visitors',
                value: String(data.summary.uniqueVisitors),
              },
              {
                label: 'Page Views',
                value: String(data.summary.totalPageViews),
              },
              {
                label: 'Avg Session Duration',
                value: formatDuration(data.summary.avgSessionDurationSec),
              },
              {
                label: 'Product Views',
                value: String(data.summary.productViews),
              },
              {
                label: 'Category Views',
                value: String(data.summary.categoryViews),
              },
              {
                label: 'Add to Cart Events',
                value: String(data.summary.addToCartCount),
              },
              {
                label: 'Checkout Starts',
                value: String(data.summary.checkoutStarts),
              },
              {
                label: 'Recorded Purchases',
                value: String(data.summary.purchases),
              },
            ].map((m) => (
              <div
                key={m.label}
                className="bg-[#FFFCF8] border border-[#E8D9C5] p-3.5"
              >
                <p className="text-[10.5px] uppercase tracking-[0.12em] text-[#30251F]/60">
                  {m.label}
                </p>
                <p
                  className={`mt-1.5 font-mono text-xl font-semibold tabular-nums ${
                    m.highlight ? 'text-[#16A34A]' : 'text-[#30251F]'
                  }`}
                >
                  {m.value}
                </p>
              </div>
            ))}
          </div>

          {/* 4 Breakdown Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
            <BreakdownCard
              icon={<Globe className="w-4 h-4 text-[#B69A68]" />}
              title="Traffic Sources"
              items={data.trafficSources}
            />
            <BreakdownCard
              icon={<Monitor className="w-4 h-4 text-[#B69A68]" />}
              title="Device Types"
              items={data.deviceBreakdown}
            />
            <BreakdownCard
              icon={<Globe className="w-4 h-4 text-[#B69A68]" />}
              title="Region / Timezone"
              items={data.regionBreakdown}
            />
            <BreakdownCard
              icon={<Activity className="w-4 h-4 text-[#B69A68]" />}
              title="Top Landing Pages"
              items={data.topLandingPages}
            />
          </div>

          {/* Recent First-Party Event Stream */}
          <div className="bg-[#FFFCF8] border border-[#E8D9C5]">
            <div className="px-5 py-3.5 border-b border-[#E8D9C5] flex items-center justify-between">
              <h3 className="font-serif text-xl text-[#30251F]">
                Recent Anonymized Storefront Events
              </h3>
              <span className="text-xs font-mono text-[#30251F]/55">
                Latest {data.recentEvents.length} events
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#FAF7F2] border-b border-[#E8D9C5] text-[#30251F]/65 uppercase tracking-[0.1em]">
                    <th className="py-2.5 px-4 font-medium">Time</th>
                    <th className="py-2.5 px-4 font-medium">Event</th>
                    <th className="py-2.5 px-4 font-medium">Path / Target</th>
                    <th className="py-2.5 px-4 font-medium">Source</th>
                    <th className="py-2.5 px-4 font-medium">Device</th>
                    <th className="py-2.5 px-4 font-medium">Region</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8D9C5]/60">
                  {data.recentEvents.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="py-8 text-center text-[#30251F]/55"
                      >
                        No consented storefront analytics events recorded yet in
                        this date range.
                      </td>
                    </tr>
                  ) : (
                    data.recentEvents.map((ev) => (
                      <tr key={ev.id} className="hover:bg-[#FAF7F2]/65">
                        <td className="py-2 px-4 font-mono text-[11px] text-[#30251F]/60 whitespace-nowrap">
                          {new Date(ev.createdAt).toLocaleString('en-IN')}
                        </td>
                        <td className="py-2 px-4 font-mono text-[#30251F]">
                          {ev.eventType}
                        </td>
                        <td className="py-2 px-4 font-mono text-[#30251F]/80">
                          {ev.path}
                        </td>
                        <td className="py-2 px-4 text-[#30251F]/70">
                          {ev.trafficSource}
                        </td>
                        <td className="py-2 px-4 capitalize text-[#30251F]/70">
                          {ev.deviceCategory}
                        </td>
                        <td className="py-2 px-4 text-[#30251F]/70">
                          {ev.region}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function BreakdownCard({
  icon,
  title,
  items,
}: {
  icon: React.ReactNode;
  title: string;
  items: Array<{ label: string; count: number }>;
}) {
  const max = Math.max(1, ...items.map((i) => i.count));
  return (
    <div className="bg-[#FFFCF8] border border-[#E8D9C5] p-4 space-y-3">
      <div className="flex items-center gap-2 border-b border-[#E8D9C5] pb-2.5">
        {icon}
        <h3 className="font-serif text-lg text-[#30251F]">{title}</h3>
      </div>
      {items.length === 0 ? (
        <p className="text-xs text-[#30251F]/50 py-4 text-center">No data yet</p>
      ) : (
        <div className="space-y-2.5 text-xs">
          {items.map((item) => (
            <div key={item.label} className="space-y-1">
              <div className="flex justify-between gap-2">
                <span className="truncate text-[#30251F]/80">{item.label}</span>
                <span className="font-mono font-semibold tabular-nums">
                  {item.count}
                </span>
              </div>
              <div className="h-1.5 bg-[#FAF7F2] border border-[#E8D9C5]/60">
                <div
                  className="h-full bg-[#B69A68]"
                  style={{ width: `${Math.round((item.count / max) * 100)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
