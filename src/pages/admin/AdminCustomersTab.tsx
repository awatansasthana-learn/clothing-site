import { useCallback, useEffect, useState } from 'react';
import { Eye, RefreshCw, Search, ShieldAlert, ShieldCheck, X } from 'lucide-react';
import {
  fetchAdminCustomerDetailApi,
  fetchAdminCustomersApi,
  updateCustomerStatusApi,
} from '../../lib/adminApi';
import type {
  AdminCustomerRow,
  AdminInquiryRow,
  AdminOrderRow,
} from '../../types/admin';
import { formatPaiseAsInr } from '../../utils/commerce';

export function AdminCustomersTab({
  onNotify,
}: {
  onNotify: (msg: string) => void;
}) {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [customers, setCustomers] = useState<AdminCustomerRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  const [detail, setDetail] = useState<{
    customer: {
      email: string;
      userId: number | null;
      name: string;
      phone: string;
      accountStatus: 'active' | 'suspended' | 'guest';
      createdAt: string;
    };
    orders: AdminOrderRow[];
    inquiries: AdminInquiryRow[];
  } | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchAdminCustomersApi({
        search: search.trim() || undefined,
        page,
        pageSize: 20,
      });
      setCustomers(res.customers);
      setTotal(res.total);
    } catch (err: any) {
      onNotify(err?.message || 'Failed to load customers.');
    } finally {
      setLoading(false);
    }
  }, [search, page, onNotify]);

  useEffect(() => {
    load();
  }, [load]);

  const openCustomer = async (email: string) => {
    setDetailLoading(true);
    try {
      const res = await fetchAdminCustomerDetailApi(email);
      setDetail(res);
    } catch (err: any) {
      onNotify(err?.message || 'Could not load customer profile.');
    } finally {
      setDetailLoading(false);
    }
  };

  const toggleStatus = async (userId: number, current: 'active' | 'suspended') => {
    const next = current === 'active' ? 'suspended' : 'active';
    try {
      await updateCustomerStatusApi(userId, next);
      onNotify(`Customer account marked ${next}.`);
      await load();
      if (detail) {
        await openCustomer(detail.customer.email);
      }
    } catch (err: any) {
      onNotify(err?.message || 'Could not update account status.');
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / 20));

  return (
    <div className="space-y-5">
      <div className="bg-[#FFFCF8] border border-[#E8D9C5] p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-4 h-4 text-[#30251F]/45 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search customers by name, email, or phone..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-[#E8D9C5] bg-[#FAF7F2] focus:outline-none focus:border-[#B69A68]"
          />
        </div>
        <div className="flex items-center gap-3 text-xs text-[#30251F]/70">
          <span className="font-mono">{total} customers</span>
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#E8D9C5] bg-[#FAF7F2] hover:border-[#B69A68]"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      <div className="bg-[#FFFCF8] border border-[#E8D9C5]">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#FAF7F2] border-b border-[#E8D9C5] text-[#30251F]/65 uppercase tracking-[0.1em]">
                <th className="py-3 px-4 font-medium">Customer</th>
                <th className="py-3 px-4 font-medium">Contact</th>
                <th className="py-3 px-4 font-medium">Account</th>
                <th className="py-3 px-4 font-medium text-right">Orders</th>
                <th className="py-3 px-4 font-medium text-right">Total Spend</th>
                <th className="py-3 px-4 font-medium">Last Order</th>
                <th className="py-3 px-4 font-medium text-right">Profile</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8D9C5]/60">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-[#30251F]/55">
                    Loading customer directory...
                  </td>
                </tr>
              ) : customers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-[#30251F]/55">
                    No customer accounts or guest orders yet.
                  </td>
                </tr>
              ) : (
                customers.map((c) => (
                  <tr
                    key={c.email}
                    className="hover:bg-[#FAF7F2]/75 transition-colors"
                  >
                    <td className="py-3 px-4 font-medium text-[#30251F]">
                      {c.name}
                    </td>
                    <td className="py-3 px-4">
                      <p className="text-[#30251F]">{c.email}</p>
                      <p className="text-[11px] font-mono text-[#30251F]/55">
                        {c.phone}
                      </p>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-block px-2 py-0.5 text-[10.5px] uppercase tracking-[0.08em] font-medium border ${
                          c.accountStatus === 'suspended'
                            ? 'bg-[#FEF2F2] text-[#DC2626] border-[#FCA5A5]'
                            : c.accountStatus === 'active'
                              ? 'bg-[#ECFDF5] text-[#15803D] border-[#86EFAC]'
                              : 'bg-[#FAF7F2] text-[#30251F]/70 border-[#E8D9C5]'
                        }`}
                      >
                        {c.accountStatus}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {c.totalOrders}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums">
                      {formatPaiseAsInr(c.totalSpentPaise)}
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-[#30251F]/65">
                      {c.lastOrderAt
                        ? new Date(c.lastOrderAt).toLocaleDateString('en-IN')
                        : '—'}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => openCustomer(c.email)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-[#E8D9C5] bg-[#FAF7F2] hover:border-[#B69A68]"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>View</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="px-4 py-3 border-t border-[#E8D9C5] flex items-center justify-between text-xs">
            <span>
              Page {page} of {totalPages}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1 border border-[#E8D9C5] disabled:opacity-40"
              >
                Prev
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1 border border-[#E8D9C5] disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Customer Detail Drawer */}
      {(detail || detailLoading) && (
        <div className="fixed inset-0 z-50 bg-[#241A14]/60 flex justify-end">
          <div className="w-full max-w-xl bg-[#FFFCF8] border-l border-[#E8D9C5] h-full flex flex-col shadow-2xl">
            <div className="px-6 py-4 border-b border-[#E8D9C5] flex items-center justify-between">
              <div>
                <p className="text-[11px] uppercase tracking-[0.16em] text-[#B69A68]">
                  Customer Profile
                </p>
                <h3 className="font-serif text-2xl text-[#30251F]">
                  {detail?.customer.name || 'Loading...'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDetail(null)}
                className="p-1.5 text-[#30251F]/55 hover:text-[#30251F]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {detailLoading || !detail ? (
              <div className="p-10 text-center text-xs text-[#30251F]/55">
                Loading order history &amp; support records...
              </div>
            ) : (
              <div className="p-6 overflow-y-auto space-y-6 text-xs">
                <div className="p-4 bg-[#FAF7F2] border border-[#E8D9C5] flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1">
                    <p className="font-medium text-[#30251F]">
                      {detail.customer.email}
                    </p>
                    <p className="font-mono text-[#30251F]/65">
                      {detail.customer.phone} · Status:{' '}
                      <strong className="uppercase">
                        {detail.customer.accountStatus}
                      </strong>
                    </p>
                  </div>

                  {detail.customer.userId && (
                    <button
                      type="button"
                      onClick={() =>
                        toggleStatus(
                          detail.customer.userId!,
                          detail.customer.accountStatus === 'suspended'
                            ? 'suspended'
                            : 'active',
                        )
                      }
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 border text-[11px] uppercase tracking-[0.1em] ${
                        detail.customer.accountStatus === 'suspended'
                          ? 'border-[#16A34A] text-[#16A34A] bg-[#ECFDF5]'
                          : 'border-[#DC2626] text-[#DC2626] bg-[#FEF2F2]'
                      }`}
                    >
                      {detail.customer.accountStatus === 'suspended' ? (
                        <>
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>Reactivate Account</span>
                        </>
                      ) : (
                        <>
                          <ShieldAlert className="w-3.5 h-3.5" />
                          <span>Suspend Account</span>
                        </>
                      )}
                    </button>
                  )}
                </div>

                {/* Order History */}
                <div>
                  <h4 className="font-semibold uppercase tracking-[0.12em] text-[#30251F] mb-2.5">
                    Order History ({detail.orders.length})
                  </h4>
                  {detail.orders.length === 0 ? (
                    <p className="text-[#30251F]/55">No orders placed yet.</p>
                  ) : (
                    <div className="space-y-2">
                      {detail.orders.map((ord) => (
                        <div
                          key={ord.id}
                          className="p-3 border border-[#E8D9C5] bg-[#FAF7F2] flex items-center justify-between gap-3"
                        >
                          <div>
                            <p className="font-mono font-semibold text-[#30251F]">
                              {ord.orderNumber}
                            </p>
                            <p className="text-[11px] text-[#30251F]/60">
                              {new Date(ord.createdAt).toLocaleDateString('en-IN')}{' '}
                              · {ord.status} ({ord.paymentStatus})
                            </p>
                          </div>
                          <span className="font-mono font-semibold text-[#30251F]">
                            {formatPaiseAsInr(ord.totalPaise)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Support Inquiries */}
                <div>
                  <h4 className="font-semibold uppercase tracking-[0.12em] text-[#30251F] mb-2.5">
                    Support Messages ({detail.inquiries.length})
                  </h4>
                  {detail.inquiries.length === 0 ? (
                    <p className="text-[#30251F]/55">
                      No support inquiries from this customer.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {detail.inquiries.map((inq) => (
                        <div
                          key={inq.id}
                          className="p-3 border border-[#E8D9C5] bg-[#FAF7F2] space-y-1"
                        >
                          <div className="flex items-center justify-between">
                            <p className="font-medium text-[#30251F]">
                              {inq.subject}
                            </p>
                            <span className="text-[10px] uppercase tracking-wider text-[#B69A68]">
                              {inq.status}
                            </span>
                          </div>
                          <p className="text-[#30251F]/75">{inq.message}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
