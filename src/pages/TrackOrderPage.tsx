import { useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  Download,
  Package,
  RotateCcw,
  Search,
  Truck,
  XCircle,
} from 'lucide-react';
import {
  fetchOrdersApi,
  submitOrderServiceRequestApi,
  trackOrderApi,
} from '../lib/api';
import type { OrderRecord } from '../types/shop';
import { formatPaise } from '../utils/commerce';
import { downloadGstInvoice } from '../utils/invoice';
import { useStore } from '../context/StoreContext';

const STEPS = [
  'Confirmed',
  'Quality Check',
  'Hand-Packed',
  'Dispatched',
  'Delivered',
];

function formatPaymentStatus(status: string): string {
  switch (status) {
    case 'paid':
      return 'Paid · Verified via Razorpay';
    case 'authorized':
      return 'Authorized · Razorpay';
    case 'cod_pending':
      return 'Payable on Delivery (COD)';
    case 'refunded':
      return 'Refunded';
    case 'failed':
      return 'Payment Failed';
    default:
      return 'Payment Pending';
  }
}

export function TrackOrderPage() {
  const [searchParams] = useSearchParams();
  const { showToast } = useStore();
  const initialOrder = searchParams.get('order') || '';

  const [orderNumber, setOrderNumber] = useState(initialOrder);
  const [contact, setContact] = useState('');
  const [tracked, setTracked] = useState<OrderRecord | null>(null);
  const [recentOrders, setRecentOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Service request state on tracked order
  const [serviceMode, setServiceMode] = useState<
    'cancellation' | 'return_refund' | null
  >(null);
  const [serviceReason, setServiceReason] = useState('');
  const [serviceDetails, setServiceDetails] = useState('');
  const [serviceContact, setServiceContact] = useState('');
  const [serviceBusy, setServiceBusy] = useState(false);
  const [serviceError, setServiceError] = useState<string | null>(null);

  useEffect(() => {
    fetchOrdersApi()
      .then(setRecentOrders)
      .catch(() => setRecentOrders([]));
  }, []);

  useEffect(() => {
    if (!initialOrder) return;
    setLoading(true);
    trackOrderApi(initialOrder)
      .then((res) => {
        setTracked(res);
        setError(null);
      })
      .catch((err: any) => {
        setError(err?.message || 'Order not found.');
      })
      .finally(() => setLoading(false));
  }, [initialOrder]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!orderNumber.trim()) {
      setError(
        'Please enter your order number (for example, ZL-202612-123456).',
      );
      return;
    }
    setLoading(true);
    setError(null);
    setServiceMode(null);
    try {
      const result = await trackOrderApi(orderNumber, contact || undefined);
      setTracked(result);
    } catch (err: any) {
      setTracked(null);
      setError(
        err?.message || 'Could not locate an order with those details.',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitService = async (e: FormEvent) => {
    e.preventDefault();
    if (!tracked || !serviceMode) return;
    setServiceError(null);
    setServiceBusy(true);
    try {
      const res = await submitOrderServiceRequestApi(tracked.orderNumber, {
        requestType: serviceMode,
        reason: serviceReason,
        details: serviceDetails || undefined,
        contactHint: serviceContact || contact || undefined,
      });
      setTracked(res.order);
      setServiceMode(null);
      setServiceDetails('');
      showToast(
        serviceMode === 'cancellation'
          ? 'Cancellation request submitted'
          : 'Return & refund request submitted',
      );
    } catch (err: any) {
      setServiceError(err?.message || 'Could not submit your request.');
    } finally {
      setServiceBusy(false);
    }
  };

  const currentStepIdx = tracked
    ? Math.max(0, STEPS.indexOf(tracked.status))
    : 0;

  return (
    <div className="bg-[#FAF7F2] min-h-[75vh] py-12 lg:py-16 px-5 sm:px-8">
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-10">
          <p className="text-[11px] tracking-[0.2em] uppercase text-[#B69A68]">
            Order Concierge
          </p>
          <h1 className="mt-2 font-serif text-4xl sm:text-5xl text-[#30251F]">
            Track Your Order
          </h1>
          <p className="mt-2.5 text-sm text-[#30251F]/70 max-w-lg mx-auto">
            Enter your Zari &amp; Loom order reference number to check atelier
            inspection, download your GST invoice, or request a cancellation or
            return.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="bg-[#FFFCF8] border border-[#E8D9C5] p-6 sm:p-8 grid grid-cols-1 sm:grid-cols-12 gap-4 items-end"
        >
          <div className="sm:col-span-5">
            <label
              htmlFor="track-order-num"
              className="block text-xs uppercase tracking-[0.12em] text-[#30251F]/75 mb-1.5"
            >
              Order Reference *
            </label>
            <input
              id="track-order-num"
              type="text"
              required
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value)}
              placeholder="ZL-202612-123456"
              className="w-full bg-[#FAF7F2] border border-[#E8D9C5] px-3.5 py-2.5 text-sm text-[#30251F] focus:border-[#B69A68] focus:outline-none"
            />
          </div>

          <div className="sm:col-span-4">
            <label
              htmlFor="track-contact"
              className="block text-xs uppercase tracking-[0.12em] text-[#30251F]/75 mb-1.5"
            >
              Email or Phone (Optional)
            </label>
            <input
              id="track-contact"
              type="text"
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder="meera@example.com"
              className="w-full bg-[#FAF7F2] border border-[#E8D9C5] px-3.5 py-2.5 text-sm text-[#30251F] focus:border-[#B69A68] focus:outline-none"
            />
          </div>

          <div className="sm:col-span-3">
            <button
              type="submit"
              disabled={loading}
              className="w-full h-[42px] inline-flex items-center justify-center gap-2 bg-[#30251F] text-[#FFFCF8] text-xs font-medium tracking-[0.14em] uppercase hover:bg-[#49382F] disabled:opacity-50 transition-colors"
            >
              <Search className="w-3.5 h-3.5 text-[#E8D9C5]" />
              <span>{loading ? 'Searching...' : 'Track'}</span>
            </button>
          </div>
        </form>

        {error && (
          <div
            role="alert"
            className="mt-5 p-4 bg-[#F3E5DF] border border-[#B77C83] text-sm text-[#30251F]"
          >
            {error}
          </div>
        )}

        {/* Tracked Order Result */}
        {tracked && (
          <div className="mt-8 bg-[#FFFCF8] border border-[#E8D9C5] p-6 sm:p-9 space-y-7">
            <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-[#E8D9C5]">
              <div>
                <p className="text-[11px] uppercase tracking-[0.16em] text-[#B69A68]">
                  Order Reference
                </p>
                <h2 className="font-serif text-2xl sm:text-3xl text-[#30251F] tabular-nums">
                  {tracked.orderNumber}
                </h2>
                <p className="text-xs text-[#30251F]/65 mt-0.5">
                  Recipient: {tracked.customerName} · {tracked.city},{' '}
                  {tracked.state} {tracked.pincode}
                </p>
                <p className="text-xs text-[#8A6E43] mt-1">
                  {formatPaymentStatus(tracked.paymentStatus)} ·{' '}
                  {tracked.shippingMethod === 'express'
                    ? 'Express Atelier Air'
                    : 'Standard Insured Courier'}
                </p>
              </div>
              <div className="flex flex-col items-end gap-2">
                <div className="text-right">
                  <p className="text-xs uppercase tracking-[0.12em] text-[#B77C83] font-medium">
                    Current Status
                  </p>
                  <p className="font-serif text-xl text-[#30251F]">
                    {tracked.status}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => downloadGstInvoice(tracked)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#30251F] text-xs font-medium text-[#30251F] hover:bg-[#30251F] hover:text-[#FFFCF8] transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download GST Invoice</span>
                </button>
              </div>
            </div>

            {/* Fulfillment Timeline */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {STEPS.map((step, i) => {
                const done = i <= currentStepIdx;
                return (
                  <div
                    key={step}
                    className={`p-3 border text-center ${
                      done
                        ? 'bg-[#FAF7F2] border-[#B69A68] text-[#30251F]'
                        : 'bg-[#FFFCF8] border-[#E8D9C5]/70 text-[#30251F]/40'
                    }`}
                  >
                    <div className="flex justify-center mb-1.5">
                      {done ? (
                        <CheckCircle2 className="w-4 h-4 text-[#B69A68]" />
                      ) : i === 3 ? (
                        <Truck className="w-4 h-4" />
                      ) : (
                        <Package className="w-4 h-4" />
                      )}
                    </div>
                    <p className="text-xs font-medium">{step}</p>
                  </div>
                );
              })}
            </div>

            {/* Items */}
            <div>
              <p className="text-[11px] uppercase tracking-[0.16em] text-[#B69A68] mb-3">
                Ordered Ensembles
              </p>
              <ul className="divide-y divide-[#E8D9C5]/80 border-y border-[#E8D9C5]">
                {tracked.items.map((item) => {
                  const unitPaise =
                    item.unitPricePaise > 0
                      ? item.unitPricePaise
                      : item.unitPriceInr * 100;
                  return (
                    <li
                      key={item.id}
                      className="py-3 flex items-center justify-between gap-4 text-sm"
                    >
                      <div>
                        <p className="font-medium text-[#30251F]">
                          {item.productName}
                        </p>
                        <p className="text-xs text-[#30251F]/65">
                          Size {item.selectedSize}
                          {item.selectedBangleSize
                            ? ` · Bangles ${item.selectedBangleSize}`
                            : ''}{' '}
                          · Qty {item.quantity}
                        </p>
                      </div>
                      <span className="font-semibold tabular-nums">
                        {formatPaise(unitPaise * item.quantity)}
                      </span>
                    </li>
                  );
                })}
              </ul>
              <div className="mt-4 flex justify-between text-sm font-semibold tabular-nums">
                <span>Total ({tracked.paymentMethod})</span>
                <span>
                  {formatPaise(
                    tracked.totalPaise > 0
                      ? tracked.totalPaise
                      : tracked.totalInr * 100,
                  )}
                </span>
              </div>
            </div>

            {/* Existing Service Requests */}
            {tracked.requests && tracked.requests.length > 0 && (
              <div className="space-y-2 pt-3 border-t border-[#E8D9C5]">
                <p className="text-[11px] uppercase tracking-[0.16em] text-[#B69A68]">
                  Active Requests
                </p>
                {tracked.requests.map((req) => (
                  <div
                    key={req.id}
                    className="flex flex-wrap items-center justify-between gap-2 text-xs bg-[#FAF7F2] border border-[#E8D9C5] px-4 py-2.5"
                  >
                    <span>
                      <strong>
                        {req.requestType === 'cancellation'
                          ? 'Cancellation Request'
                          : 'Return & Refund Request'}
                      </strong>{' '}
                      — {req.reason}
                    </span>
                    <span className="uppercase tracking-[0.12em] text-[#B69A68]">
                      {req.status}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Cancellation & Return Triggers */}
            <div className="pt-4 border-t border-[#E8D9C5] flex flex-wrap items-center gap-4 text-xs">
              <button
                type="button"
                onClick={() => {
                  setServiceMode('cancellation');
                  setServiceReason('Ordered by mistake');
                  setServiceError(null);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#E8D9C5] text-[#30251F] hover:border-[#B77C83] hover:text-[#B77C83] transition-colors"
              >
                <XCircle className="w-3.5 h-3.5" />
                <span>Request Cancellation</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setServiceMode('return_refund');
                  setServiceReason('Size or fit exchange requested');
                  setServiceError(null);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#E8D9C5] text-[#30251F] hover:border-[#B69A68] hover:text-[#B69A68] transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Request Return / Refund</span>
              </button>
            </div>

            {serviceMode && (
              <form
                onSubmit={handleSubmitService}
                className="p-5 bg-[#FAF7F2] border border-[#B69A68] space-y-3"
              >
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#30251F]">
                    {serviceMode === 'cancellation'
                      ? 'Order Cancellation Request'
                      : 'Return & Refund Request'}
                  </p>
                  <button
                    type="button"
                    onClick={() => setServiceMode(null)}
                    className="text-xs text-[#30251F]/60 hover:text-[#30251F]"
                  >
                    Close
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] uppercase tracking-[0.12em] text-[#30251F]/70 mb-1">
                      Reason
                    </label>
                    <input
                      type="text"
                      required
                      value={serviceReason}
                      onChange={(e) => setServiceReason(e.target.value)}
                      className="w-full bg-[#FFFCF8] border border-[#E8D9C5] px-3 py-2 text-xs text-[#30251F]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] uppercase tracking-[0.12em] text-[#30251F]/70 mb-1">
                      Order Email or Phone (for verification)
                    </label>
                    <input
                      type="text"
                      value={serviceContact}
                      onChange={(e) => setServiceContact(e.target.value)}
                      placeholder={tracked.customerEmail || 'email or phone'}
                      className="w-full bg-[#FFFCF8] border border-[#E8D9C5] px-3 py-2 text-xs text-[#30251F]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] uppercase tracking-[0.12em] text-[#30251F]/70 mb-1">
                    Details (Optional)
                  </label>
                  <textarea
                    rows={2}
                    value={serviceDetails}
                    onChange={(e) => setServiceDetails(e.target.value)}
                    placeholder="Add any exchange size or pickup instructions..."
                    className="w-full bg-[#FFFCF8] border border-[#E8D9C5] px-3 py-2 text-xs text-[#30251F]"
                  />
                </div>

                {serviceError && (
                  <p className="text-xs text-[#B77C83]">{serviceError}</p>
                )}

                <button
                  type="submit"
                  disabled={serviceBusy}
                  className="px-5 py-2.5 bg-[#30251F] text-[#FFFCF8] text-xs font-medium uppercase tracking-[0.12em] hover:bg-[#49382F] disabled:opacity-50"
                >
                  {serviceBusy ? 'Submitting...' : 'Submit Request'}
                </button>
              </form>
            )}
          </div>
        )}

        {/* Recent Orders Placed in This Browser / Account */}
        {recentOrders.length > 0 && (
          <div className="mt-10">
            <p className="text-[11px] tracking-[0.18em] uppercase text-[#B69A68] mb-3">
              Your Recent Orders
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {recentOrders.map((ord) => (
                <button
                  key={ord.orderNumber}
                  type="button"
                  onClick={() => {
                    setOrderNumber(ord.orderNumber);
                    setTracked(ord);
                    setError(null);
                    setServiceMode(null);
                  }}
                  className="text-left p-4 bg-[#FFFCF8] border border-[#E8D9C5] hover:border-[#B69A68] transition-colors"
                >
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-semibold text-[#30251F] tabular-nums">
                      {ord.orderNumber}
                    </span>
                    <span className="text-xs text-[#B77C83] font-medium">
                      {ord.status}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#30251F]/65 tabular-nums">
                    {ord.items.length} item(s) ·{' '}
                    {formatPaise(
                      ord.totalPaise > 0 ? ord.totalPaise : ord.totalInr * 100,
                    )}
                  </p>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
