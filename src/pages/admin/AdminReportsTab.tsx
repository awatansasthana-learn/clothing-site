import { useCallback, useEffect, useState } from 'react';
import { Calendar, Download, FileSpreadsheet, RefreshCw } from 'lucide-react';
import { fetchAdminReportApi } from '../../lib/adminApi';
import type { AdminReportResponse } from '../../types/admin';
import { downloadCsvFile } from '../../utils/csv';

const REPORT_TYPES = [
  { key: 'daily_sales', label: 'Daily Sales Report' },
  { key: 'monthly_sales', label: 'Monthly Sales Report' },
  { key: 'product_performance', label: 'Product Performance Report' },
  { key: 'inventory', label: 'Inventory Valuation Report' },
  { key: 'customers', label: 'Customer Directory Report' },
  { key: 'orders', label: 'Orders Ledger Report' },
  { key: 'revenue', label: 'Revenue & Payment Reconciliation' },
] as const;

function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function AdminReportsTab({
  onNotify,
}: {
  onNotify: (msg: string) => void;
}) {
  const now = new Date();
  const [reportType, setReportType] = useState<string>('daily_sales');
  const [from, setFrom] = useState(
    toIsoDate(new Date(now.getTime() - 29 * 86400_000)),
  );
  const [to, setTo] = useState(toIsoDate(now));

  const [report, setReport] = useState<AdminReportResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchAdminReportApi({ type: reportType, from, to });
      setReport(res);
    } catch (err: any) {
      onNotify(err?.message || 'Failed to generate report.');
    } finally {
      setLoading(false);
    }
  }, [reportType, from, to, onNotify]);

  useEffect(() => {
    load();
  }, [load]);

  const handleExportCsv = () => {
    if (!report) return;
    downloadCsvFile(
      `zari-loom-${report.reportType}-${from}-to-${to}.csv`,
      report.columns,
      report.rows,
    );
    onNotify(`Exported ${report.title} (${report.rows.length} rows) as CSV.`);
  };

  return (
    <div className="space-y-5 text-xs">
      {/* Report Selector Tabs */}
      <div className="bg-[#FFFCF8] border border-[#E8D9C5] p-4 space-y-4">
        <div className="flex flex-wrap gap-2">
          {REPORT_TYPES.map((rt) => (
            <button
              key={rt.key}
              type="button"
              onClick={() => setReportType(rt.key)}
              className={`px-3 py-1.5 border font-medium transition-colors ${
                reportType === rt.key
                  ? 'bg-[#30251F] text-[#FFFCF8] border-[#30251F]'
                  : 'bg-[#FAF7F2] text-[#30251F] border-[#E8D9C5] hover:border-[#B69A68]'
              }`}
            >
              {rt.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#E8D9C5]">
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
              <span>Run Report</span>
            </button>
          </div>

          <button
            type="button"
            disabled={!report || loading}
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#30251F] text-[#FFFCF8] uppercase tracking-[0.12em] disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Report Summary Banner */}
      {report && (
        <div className="bg-[#FFFCF8] border border-[#E8D9C5] p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="w-5 h-5 text-[#B69A68]" />
            <div>
              <h2 className="font-serif text-xl text-[#30251F]">
                {report.title}
              </h2>
              <p className="text-[11px] text-[#30251F]/55">
                Live PostgreSQL query · {report.rows.length} rows
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-5">
            {Object.entries(report.summary).map(([key, val]) => (
              <div key={key} className="text-right">
                <p className="text-[10px] uppercase tracking-[0.12em] text-[#30251F]/55">
                  {key.replace(/([A-Z])/g, ' $1')}
                </p>
                <p className="font-mono text-sm font-semibold text-[#30251F] tabular-nums">
                  {String(val)}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Report Data Table */}
      <div className="bg-[#FFFCF8] border border-[#E8D9C5]">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#FAF7F2] border-b border-[#E8D9C5] text-[#30251F]/65 uppercase tracking-[0.1em]">
                {(report?.columns || []).map((col) => (
                  <th key={col} className="py-2.5 px-4 font-medium whitespace-nowrap">
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8D9C5]/60">
              {loading ? (
                <tr>
                  <td
                    colSpan={Math.max(1, report?.columns.length || 4)}
                    className="py-10 text-center text-[#30251F]/55"
                  >
                    Computing report from database...
                  </td>
                </tr>
              ) : !report || report.rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={Math.max(1, report?.columns.length || 4)}
                    className="py-10 text-center text-[#30251F]/55"
                  >
                    No matching records in this date window.
                  </td>
                </tr>
              ) : (
                report.rows.map((row, rIdx) => (
                  <tr key={rIdx} className="hover:bg-[#FAF7F2]/65">
                    {row.map((cell, cIdx) => (
                      <td
                        key={cIdx}
                        className="py-2.5 px-4 font-mono text-[11.5px] text-[#30251F] whitespace-nowrap tabular-nums"
                      >
                        {String(cell)}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
