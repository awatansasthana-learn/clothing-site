import { useCallback, useEffect, useState } from 'react';
import {
  Clock,
  Download,
  Eye,
  Printer,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Truck,
  X,
} from 'lucide-react';
import {
  fetchAdminOrderDetailApi,
  fetchAdminOrdersApi,
  processAdminOrderActionApi,
  updateAdminOrderApi,
} from '../../lib/adminApi';
import type { AdminOrderRow } from '../../types/admin';
import type { OrderRecord } from '../../types/shop';
import { formatPaiseAsInr } from '../../utils/commerce';
import { downloadGstInvoice } from '../../utils/invoice';

const STATUS_BADGE_MAP: Record<string, string> = {
  'Pending Payment': 'bg-[#FFFBEB] text-[#B45309] border-[#FCD34D]',
  Confirmed: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#93C5FD]',
  Processing: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#93C5FD]',
  Shipped: 'bg-[#F5F3FF] text-[#6D28D9] border-[#C4B5FD]',
  'Out for Delivery': 'bg-[#F5F3FF] text-[#6D28D9] border-[#C4B5FD]',
  Delivered: 'bg-[#ECFDF5] text-[#15803D] border-[#86EFAC]',
  Cancelled: 'bg-[#FEF2F2] text-[#DC2626] border-[#FCA5A5]',
  'Cancellation Requested': 'bg-[#FEF2F2] text-[#B91C1C] border-[#FCA5A5]',
  'Return Requested': 'bg-[#FFF7ED] text-[#C2410C] border-[#FDBA74]',
  Refunded: 'bg-[#F3F4F6] text-[#374151] border-[#D1D5DB]',
};

const COURIER_PARTNERS = [
  'Blue Dart',
  'Delhivery',
  'DTDC Express',
  'Xpressbees',
  'Shadowfax',
  'India Post Speed Post',
  'DHL Express (Intl)',
];

export function AdminOrdersTab({
  onNotify,
}: {
  onNotify: (msg: string) => void;
}) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);

  const [orders, setOrders] = useState<AdminOrderRow[]>([]);
  const [statuses, setStatuses] = useState<string[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  const [selectedOrder, setSelectedOrder] = useState<AdminOrderRow | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Editable fields in drawer
  const [editStatus, setEditStatus] = useState('');
  const [editPaymentStatus, setEditPaymentStatus] = useState('');
  const [editCourier, setEditCourier] = useState('');
  const [editTracking, setEditTracking] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [savingOrder, setSavingOrder] = useState(false);

  // Cancel / Refund panel
  const [actionMode, setActionMode] = useState<'cancel' | 'refund' | null>(null);
  const [actionRestock, setActionRestock] = useState(true);
  const [actionRefundInr, setActionRefundInr] = useState('');
  const [actionReason, setActionReason] = useState('');
  const [actionSaving, setActionSaving] = useState(false);

  // Inline print preview modal (safe in iframes without window.open)
  const [printPreviewOrder, setPrintPreviewOrder] =
    useState<AdminOrderRow | null>(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchAdminOrdersApi({
        search: search.trim() || undefined,
        status: statusFilter,
        page,
        pageSize: 20,
      });
      setOrders(res.orders);
      setTotal(res.total);
      if (res.statuses) setStatuses(res.statuses);
    } catch (err: any) {
      onNotify(err?.message || 'Failed to load orders.');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, page, onNotify]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const openOrderDetail = async (orderId: number) => {
    setDetailLoading(true);
    setActionMode(null);
    try {
      const { order } = await fetchAdminOrderDetailApi(orderId);
      setSelectedOrder(order);
      setEditStatus(order.status);
      setEditPaymentStatus(order.paymentStatus);
      setEditCourier(order.courierPartner || '');
      setEditTracking(order.trackingNumber || '');
      setEditNotes(order.internalNotes || '');
      setActionRefundInr(String(Math.round(order.totalPaise / 100)));
    } catch (err: any) {
      onNotify(err?.message || 'Could not load order details.');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleSaveOrder = async () => {
    if (!selectedOrder) return;
    setSavingOrder(true);
    try {
      const { order } = await updateAdminOrderApi(selectedOrder.id, {
        status: editStatus,
        paymentStatus: editPaymentStatus,
        courierPartner: editCourier,
        trackingNumber: editTracking,
        internalNotes: editNotes,
      });
      setSelectedOrder(order);
      onNotify(`Saved updates for ${order.orderNumber}.`);
      await loadOrders();
    } catch (err: any) {
      onNotify(err?.message || 'Could not update order.');
    } finally {
      setSavingOrder(false);
    }
  };

  const handleOrderAction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder || !actionMode) return;
    setActionSaving(true);
    try {
      const { order } = await processAdminOrderActionApi(selectedOrder.id, {
        actionType: actionMode,
        restockInventory: actionRestock,
        refundAmountPaise:
          actionMode === 'refund'
            ? Math.round(Number(actionRefundInr || 0) * 100)
            : undefined,
        reason: actionReason.trim(),
      });
      setSelectedOrder(order);
      setEditStatus(order.status);
      setEditPaymentStatus(order.paymentStatus);
      setActionMode(null);
      setActionReason('');
      onNotify(
        actionMode === 'refund'
          ? `Refund processed for ${order.orderNumber}.`
          : `Order ${order.orderNumber} cancelled.`,
      );
      await loadOrders();
    } catch (err: any) {
      onNotify(err?.message || 'Order action failed.');
    } finally {
      setActionSaving(false);
    }
  };

  const toInvoiceRecord = (ord: AdminOrderRow): OrderRecord => ({
    id: ord.id,
    orderNumber: ord.orderNumber,
    invoiceNumber: ord.invoiceNumber,
    customerName: ord.customerName,
    customerEmail: ord.customerEmail,
    customerPhone: ord.customerPhone,
    shippingAddress: ord.shippingAddress,
    houseStreet: ord.houseStreet,
    landmark: ord.landmark,
    city: ord.city,
    state: ord.state,
    pincode: ord.pincode,
    shippingMethod: (ord.shippingMethod === 'express'
      ? 'express'
      : 'standard') as 'standard' | 'express',
    couponCode: ord.couponCode,
    paymentMethod: ord.paymentMethod,
    paymentStatus: ord.paymentStatus as OrderRecord['paymentStatus'],
    razorpayOrderId: ord.razorpayOrderId,
    razorpayPaymentId: ord.razorpayPaymentId,
    paymentMethodDetail: ord.paymentMethodDetail,
    subtotalPaise: ord.subtotalPaise,
    savingsPaise: ord.savingsPaise,
    couponDiscountPaise: ord.couponDiscountPaise,
    shippingPaise: ord.shippingPaise,
    totalPaise: ord.totalPaise,
    subtotalInr: ord.subtotalInr,
    shippingInr: ord.shippingInr,
    savingsInr: ord.savingsInr,
    totalInr: ord.totalInr,
    status: ord.status,
    emailConfirmationSentAt: null,
    notes: ord.notes,
    createdAt: ord.createdAt,
    items: ord.items.map((item) => ({
      id: item.id,
      orderId: item.orderId ?? ord.id,
      productId: item.productId,
      productName: item.productName,
      productImage: item.productImage,
      purchaseMode:
        item.purchaseMode === 'individual' ? 'individual' : 'set',
      componentName: item.componentName,
      selectedSize: item.selectedSize,
      selectedBangleSize: item.selectedBangleSize,
      unitPricePaise: item.unitPricePaise,
      originalUnitPricePaise: item.originalUnitPricePaise,
      unitPriceInr: item.unitPriceInr,
      originalPriceInr: item.originalPriceInr,
      quantity: item.quantity,
    })),
  });

  const totalPages = Math.max(1, Math.ceil(total / 20));

  return (
    <div className="space-y-5">
      {/* Filter Bar */}
      <div className="bg-[#FFFCF8] border border-[#E8D9C5] p-3.5 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-4 h-4 text-[#30251F]/45 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search order #, customer, email, phone, or tracking #..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-[#E8D9C5] bg-[#FAF7F2] focus:outline-none focus:border-[#B69A68]"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => {
            setPage(1);
            setStatusFilter(e.target.value);
          }}
          className="border border-[#E8D9C5] bg-[#FAF7F2] px-3 py-2 text-xs focus:outline-none focus:border-[#B69A68]"
        >
          <option value="all">All Order Statuses ({total})</option>
          {statuses.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={loadOrders}
          className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#E8D9C5] bg-[#FAF7F2] text-xs hover:border-[#B69A68]"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh</span>
        </button>
      </div>

      {/* Orders Table */}
      <div className="bg-[#FFFCF8] border border-[#E8D9C5]">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#FAF7F2] border-b border-[#E8D9C5] text-[#30251F]/65 uppercase tracking-[0.1em]">
                <th className="py-3 px-4 font-medium">Order #</th>
                <th className="py-3 px-4 font-medium">Customer</th>
                <th className="py-3 px-4 font-medium">Payment</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium">Shipping / Tracking</th>
                <th className="py-3 px-4 font-medium text-right">Total</th>
                <th className="py-3 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8D9C5]/60">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-[#30251F]/55">
                    Loading orders ledger...
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-[#30251F]/55">
                    No orders match your filter criteria.
                  </td>
                </tr>
              ) : (
                orders.map((ord) => (
                  <tr
                    key={ord.id}
                    className="hover:bg-[#FAF7F2]/75 transition-colors"
                  >
                    <td className="py-3 px-4">
                      <p className="font-mono font-semibold text-[#30251F]">
                        {ord.orderNumber}
                      </p>
                      <p className="text-[11px] font-mono text-[#30251F]/55">
                        {new Date(ord.createdAt).toLocaleDateString('en-IN')} ·{' '}
                        {ord.itemCount ?? ord.items.length} item(s)
                      </p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-[#30251F]">
                        {ord.customerName}
                      </p>
                      <p className="text-[11px] text-[#30251F]/55">
                        {ord.city}, {ord.state}
                      </p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="text-[#30251F]">{ord.paymentMethod}</p>
                      <p className="text-[11px] uppercase tracking-wider text-[#30251F]/60">
                        {ord.paymentStatus}
                      </p>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-block px-2 py-0.5 text-[10.5px] font-medium border whitespace-nowrap ${
                          STATUS_BADGE_MAP[ord.status] ||
                          'bg-[#FAF7F2] text-[#30251F] border-[#E8D9C5]'
                        }`}
                      >
                        {ord.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-[11px]">
                      {ord.trackingNumber ? (
                        <div>
                          <p className="font-medium text-[#30251F]">
                            {ord.courierPartner || 'Courier'}
                          </p>
                          <p className="font-mono text-[#30251F]/65">
                            {ord.trackingNumber}
                          </p>
                        </div>
                      ) : (
                        <span className="text-[#30251F]/45">Not dispatched</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums">
                      {formatPaiseAsInr(ord.totalPaise)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openOrderDetail(ord.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-[#E8D9C5] bg-[#FAF7F2] hover:border-[#B69A68]"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Manage</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadGstInvoice(toInvoiceRecord(ord))}
                          title="Download GST Invoice"
                          className="p-1.5 border border-[#E8D9C5] bg-[#FAF7F2] hover:border-[#B69A68]"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                      </div>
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

      {/* Order Detail Slide-Over Drawer */}
      {(selectedOrder || detailLoading) && (
        <div className="fixed inset-0 z-50 bg-[#241A14]/65 flex justify-end">
          <div className="w-full max-w-2xl bg-[#FFFCF8] border-l border-[#E8D9C5] h-full flex flex-col shadow-2xl">
            <div className="px-6 py-4 border-b border-[#E8D9C5] flex items-center justify-between">
              <div>
                <p className="text-[11px] uppercase tracking-[0.16em] text-[#B69A68]">
                  Order Operations
                </p>
                <h3 className="font-serif text-2xl text-[#30251F]">
                  {selectedOrder?.orderNumber || 'Loading...'}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                {selectedOrder && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        downloadGstInvoice(toInvoiceRecord(selectedOrder))
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#E8D9C5] bg-[#FAF7F2] text-xs hover:border-[#B69A68]"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Invoice</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPrintPreviewOrder(selectedOrder)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#E8D9C5] bg-[#FAF7F2] text-xs hover:border-[#B69A68]"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Print</span>
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedOrder(null)}
                  className="p-1.5 text-[#30251F]/60 hover:text-[#30251F]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {detailLoading || !selectedOrder ? (
              <div className="p-10 text-center text-xs text-[#30251F]/55">
                Loading full order dossier...
              </div>
            ) : (
              <div className="p-6 overflow-y-auto space-y-6 text-xs">
                {/* Customer & Delivery Summary */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 bg-[#FAF7F2] border border-[#E8D9C5]">
                  <div className="space-y-1">
                    <p className="text-[10px] uppercase tracking-[0.14em] text-[#B69A68]">
                      Customer &amp; Delivery
                    </p>
                    <p className="font-semibold text-[#30251F]">
                      {selectedOrder.customerName}
                    </p>
                    <p className="text-[#30251F]/75">
                      {selectedOrder.customerEmail} · {selectedOrder.customerPhone}
                    </p>
                    <p className="text-[#30251F]/75">
                      {selectedOrder.shippingAddress}, {selectedOrder.city},{' '}
                      {selectedOrder.state} — {selectedOrder.pincode}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-[10px] uppercase tracking-[0.14em] text-[#B69A68]">
                      Payment &amp; Totals
                    </p>
                    <p>
                      Method:{' '}
                      <strong>
                        {selectedOrder.paymentMethod} ({selectedOrder.paymentStatus})
                      </strong>
                    </p>
                    {selectedOrder.razorpayPaymentId && (
                      <p className="font-mono text-[11px] text-[#30251F]/70">
                        Ref: {selectedOrder.razorpayPaymentId}
                      </p>
                    )}
                    <p className="font-mono text-sm font-semibold text-[#30251F] pt-1">
                      Total: {formatPaiseAsInr(selectedOrder.totalPaise)}
                    </p>
                    {selectedOrder.refundedAmountPaise > 0 && (
                      <p className="font-mono text-[11px] text-[#DC2626]">
                        Refunded:{' '}
                        {formatPaiseAsInr(selectedOrder.refundedAmountPaise)}
                      </p>
                    )}
                  </div>
                </div>

                {/* Ordered Items */}
                <div>
                  <h4 className="font-semibold uppercase tracking-[0.12em] text-[#30251F] mb-2">
                    Ordered Creations ({selectedOrder.items.length})
                  </h4>
                  <div className="border border-[#E8D9C5] divide-y divide-[#E8D9C5]/60">
                    {selectedOrder.items.map((item) => (
                      <div
                        key={item.id}
                        className="p-3 flex items-center justify-between gap-3 bg-[#FFFCF8]"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <img
                            src={item.productImage}
                            alt={item.productName}
                            className="w-10 h-12 object-cover border border-[#E8D9C5]"
                          />
                          <div className="min-w-0">
                            <p className="font-medium text-[#30251F] truncate">
                              {item.productName}
                            </p>
                            <p className="text-[11px] text-[#30251F]/60">
                              {item.purchaseMode === 'individual'
                                ? `Individual (${item.componentName})`
                                : 'Complete Matching Set'}{' '}
                              · Size {item.selectedSize}
                              {item.selectedBangleSize
                                ? ` · Bangle ${item.selectedBangleSize}`
                                : ''}
                            </p>
                          </div>
                        </div>
                        <div className="text-right font-mono shrink-0">
                          <p>
                            {item.quantity} ×{' '}
                            {formatPaiseAsInr(item.unitPricePaise)}
                          </p>
                          <p className="font-semibold text-[#30251F]">
                            {formatPaiseAsInr(
                              item.unitPricePaise * item.quantity,
                            )}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Status, Courier & Tracking Controls */}
                <div className="p-4 border border-[#E8D9C5] bg-[#FAF7F2] space-y-4">
                  <div className="flex items-center gap-2 text-[#30251F] font-semibold uppercase tracking-[0.12em]">
                    <Truck className="w-4 h-4 text-[#B69A68]" />
                    <span>Fulfillment, Tracking &amp; Status</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block mb-1 text-[11px] text-[#30251F]/70">
                        Order Status
                      </label>
                      <select
                        value={editStatus}
                        onChange={(e) => setEditStatus(e.target.value)}
                        className="w-full px-3 py-2 border border-[#E8D9C5] bg-[#FFFCF8]"
                      >
                        {statuses.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block mb-1 text-[11px] text-[#30251F]/70">
                        Payment Status
                      </label>
                      <select
                        value={editPaymentStatus}
                        onChange={(e) => setEditPaymentStatus(e.target.value)}
                        className="w-full px-3 py-2 border border-[#E8D9C5] bg-[#FFFCF8]"
                      >
                        <option value="pending">pending</option>
                        <option value="authorized">authorized</option>
                        <option value="paid">paid</option>
                        <option value="cod_pending">cod_pending</option>
                        <option value="failed">failed</option>
                        <option value="refunded">refunded</option>
                      </select>
                    </div>
                    <div>
                      <label className="block mb-1 text-[11px] text-[#30251F]/70">
                        Courier Partner
                      </label>
                      <input
                        list="courier-partners-list"
                        value={editCourier}
                        onChange={(e) => setEditCourier(e.target.value)}
                        placeholder="e.g. Blue Dart, Delhivery"
                        className="w-full px-3 py-2 border border-[#E8D9C5] bg-[#FFFCF8]"
                      />
                      <datalist id="courier-partners-list">
                        {COURIER_PARTNERS.map((cp) => (
                          <option key={cp} value={cp} />
                        ))}
                      </datalist>
                    </div>
                    <div>
                      <label className="block mb-1 text-[11px] text-[#30251F]/70">
                        Tracking / AWB Number
                      </label>
                      <input
                        value={editTracking}
                        onChange={(e) => setEditTracking(e.target.value)}
                        placeholder="e.g. BD99482710IN"
                        className="w-full px-3 py-2 font-mono border border-[#E8D9C5] bg-[#FFFCF8]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block mb-1 text-[11px] text-[#30251F]/70">
                      Internal Staff Notes (Admin Only)
                    </label>
                    <textarea
                      rows={2}
                      value={editNotes}
                      onChange={(e) => setEditNotes(e.target.value)}
                      placeholder="Quality check remarks, gift wrap request, dispatch notes..."
                      className="w-full px-3 py-2 border border-[#E8D9C5] bg-[#FFFCF8]"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setActionMode('cancel')}
                        className="px-3 py-1.5 border border-[#DC2626]/40 text-[#DC2626] bg-[#FEF2F2] hover:bg-[#FEE2E2]"
                      >
                        Cancel Order
                      </button>
                      <button
                        type="button"
                        onClick={() => setActionMode('refund')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 border border-[#D97706]/50 text-[#B45309] bg-[#FFFBEB] hover:bg-[#FEF3C7]"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Process Refund</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={handleSaveOrder}
                      disabled={savingOrder}
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#30251F] text-[#FFFCF8] uppercase tracking-[0.12em] disabled:opacity-50"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{savingOrder ? 'Saving...' : 'Save Updates'}</span>
                    </button>
                  </div>
                </div>

                {/* Cancel / Refund Confirmation Box */}
                {actionMode && (
                  <form
                    onSubmit={handleOrderAction}
                    className="p-4 border border-[#DC2626]/40 bg-[#FEF2F2] space-y-3"
                  >
                    <p className="font-semibold text-[#991B1B] uppercase tracking-[0.1em]">
                      {actionMode === 'refund'
                        ? 'Process Order Refund'
                        : 'Confirm Order Cancellation'}
                    </p>
                    {actionMode === 'refund' && (
                      <div>
                        <label className="block mb-1 text-[11px]">
                          Refund Amount (₹)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={Math.round(selectedOrder.totalPaise / 100)}
                          required
                          value={actionRefundInr}
                          onChange={(e) => setActionRefundInr(e.target.value)}
                          className="w-40 px-3 py-1.5 font-mono border border-[#E8D9C5] bg-white"
                        />
                      </div>
                    )}
                    <div>
                      <label className="block mb-1 text-[11px]">
                        Reason (Logged in Order Timeline) *
                      </label>
                      <input
                        required
                        value={actionReason}
                        onChange={(e) => setActionReason(e.target.value)}
                        placeholder="e.g. Customer requested cancellation prior to dispatch"
                        className="w-full px-3 py-1.5 border border-[#E8D9C5] bg-white"
                      />
                    </div>
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={actionRestock}
                        onChange={(e) => setActionRestock(e.target.checked)}
                      />
                      <span>
                        Automatically restock ordered items back into inventory
                      </span>
                    </label>
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="submit"
                        disabled={actionSaving}
                        className="px-4 py-1.5 bg-[#DC2626] text-white uppercase tracking-[0.1em] disabled:opacity-50"
                      >
                        {actionSaving
                          ? 'Processing...'
                          : actionMode === 'refund'
                            ? 'Confirm Refund'
                            : 'Confirm Cancellation'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setActionMode(null)}
                        className="px-3 py-1.5 border border-[#E8D9C5] bg-white"
                      >
                        Dismiss
                      </button>
                    </div>
                  </form>
                )}

                {/* Order Activity Timeline */}
                <div>
                  <div className="flex items-center gap-2 font-semibold uppercase tracking-[0.12em] text-[#30251F] mb-3">
                    <Clock className="w-4 h-4 text-[#B69A68]" />
                    <span>Order Activity Timeline</span>
                  </div>
                  {!selectedOrder.timeline ||
                  selectedOrder.timeline.length === 0 ? (
                    <p className="text-[#30251F]/55">
                      Order placed on{' '}
                      {new Date(selectedOrder.createdAt).toLocaleString('en-IN')}.
                      Updates will appear here automatically.
                    </p>
                  ) : (
                    <ol className="border-l-2 border-[#E8D9C5] pl-4 space-y-3">
                      {selectedOrder.timeline.map((ev) => (
                        <li key={ev.id} className="relative">
                          <span className="w-2.5 h-2.5 rounded-full bg-[#B69A68] absolute -left-[21px] top-1" />
                          <p className="font-medium text-[#30251F]">{ev.title}</p>
                          <p className="text-[#30251F]/75">{ev.description}</p>
                          <p className="text-[10.5px] font-mono text-[#30251F]/50 mt-0.5">
                            {new Date(ev.createdAt).toLocaleString('en-IN')} ·{' '}
                            {ev.actor}
                          </p>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Printable Invoice Preview Modal (iframe-safe, uses window.print) */}
      {printPreviewOrder && (
        <div className="fixed inset-0 z-[60] bg-[#241A14]/70 flex items-center justify-center p-4">
          <div className="w-full max-w-2xl bg-white border border-[#E8D9C5] p-6 max-h-[90vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between border-b border-[#E8D9C5] pb-3 print:hidden">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#B69A68]">
                Print Preview — {printPreviewOrder.invoiceNumber}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#30251F] text-white text-xs"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Now</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPrintPreviewOrder(null)}
                  className="p-1.5 border border-[#E8D9C5]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="space-y-4 text-xs text-[#30251F]">
              <div className="flex justify-between items-start border-b border-[#E8D9C5] pb-4">
                <div>
                  <h2 className="font-serif text-2xl tracking-[0.1em]">
                    ZARI &amp; LOOM
                  </h2>
                  <p className="text-[11px] text-[#30251F]/65">
                    GST Tax Invoice · Matching Sets, Made for Her
                  </p>
                </div>
                <div className="text-right font-mono">
                  <p>Invoice: {printPreviewOrder.invoiceNumber}</p>
                  <p>Order: {printPreviewOrder.orderNumber}</p>
                  <p>
                    Date:{' '}
                    {new Date(printPreviewOrder.createdAt).toLocaleDateString(
                      'en-IN',
                    )}
                  </p>
                </div>
              </div>
              <div>
                <p className="font-semibold">{printPreviewOrder.customerName}</p>
                <p>
                  {printPreviewOrder.shippingAddress}, {printPreviewOrder.city},{' '}
                  {printPreviewOrder.state} — {printPreviewOrder.pincode}
                </p>
                <p>
                  {printPreviewOrder.customerEmail} ·{' '}
                  {printPreviewOrder.customerPhone}
                </p>
              </div>
              <table className="w-full border-collapse">
                <thead>
                  <tr className="border-b border-[#30251F]">
                    <th className="py-2 text-left">Item</th>
                    <th className="py-2 text-center">Qty</th>
                    <th className="py-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8D9C5]">
                  {printPreviewOrder.items.map((item) => (
                    <tr key={item.id}>
                      <td className="py-2">
                        {item.productName} ({item.selectedSize})
                      </td>
                      <td className="py-2 text-center font-mono">
                        {item.quantity}
                      </td>
                      <td className="py-2 text-right font-mono">
                        {formatPaiseAsInr(item.unitPricePaise * item.quantity)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="text-right font-mono space-y-1 pt-2 border-t border-[#30251F]">
                <p>Subtotal: {formatPaiseAsInr(printPreviewOrder.subtotalPaise)}</p>
                {printPreviewOrder.couponDiscountPaise > 0 && (
                  <p>
                    Coupon ({printPreviewOrder.couponCode}): −
                    {formatPaiseAsInr(printPreviewOrder.couponDiscountPaise)}
                  </p>
                )}
                <p>Shipping: {formatPaiseAsInr(printPreviewOrder.shippingPaise)}</p>
                <p className="text-sm font-bold">
                  Grand Total (Incl. GST):{' '}
                  {formatPaiseAsInr(printPreviewOrder.totalPaise)}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
