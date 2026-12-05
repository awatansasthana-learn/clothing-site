import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Download,
  LogIn,
  LogOut,
  Package,
  RotateCcw,
  User,
  XCircle,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { fetchOrdersApi, submitOrderServiceRequestApi } from '../lib/api';
import type { OrderRecord } from '../types/shop';
import { formatPaise } from '../utils/commerce';
import { downloadGstInvoice } from '../utils/invoice';

function formatPaymentStatusLabel(status: string): string {
  switch (status) {
    case 'paid':
      return 'Paid (Razorpay Verified)';
    case 'authorized':
      return 'Authorized (Razorpay)';
    case 'cod_pending':
      return 'Cash on Delivery (Payable on Delivery)';
    case 'refunded':
      return 'Refunded';
    case 'failed':
      return 'Payment Failed';
    default:
      return 'Payment Pending';
  }
}

const CANCEL_REASONS = [
  'Ordered by mistake',
  'Need to change garment or bangle size',
  'Found a different matching set',
  'Delivery timeline no longer suits my event',
];

const RETURN_REASONS = [
  'Size or fit exchange requested',
  'Shade differed slightly from expectation',
  'Jewellery or garment arrived damaged',
  'Missing piece from matching set',
];

export function AccountPage() {
  const {
    customer,
    signInWithGoogle,
    loginWithEmail,
    registerWithEmail,
    logout,
    wishlist,
    setWishlistOpen,
    showToast,
  } = useStore();

  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(true);

  // Auth panel tabs (when signed out)
  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPhone, setAuthPhone] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Inline cancellation / return request drawer per order
  const [activeRequestOrder, setActiveRequestOrder] = useState<{
    orderNumber: string;
    type: 'cancellation' | 'return_refund';
  } | null>(null);
  const [requestReason, setRequestReason] = useState('');
  const [requestDetails, setRequestDetails] = useState('');
  const [submittingRequest, setSubmittingRequest] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);

  useEffect(() => {
    setLoadingOrders(true);
    fetchOrdersApi()
      .then(setOrders)
      .catch(() => setOrders([]))
      .finally(() => setLoadingOrders(false));
  }, [customer?.uid]);

  const handleEmailAuth = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthBusy(true);
    try {
      if (authTab === 'login') {
        await loginWithEmail({ email: authEmail, password: authPassword });
      } else {
        await registerWithEmail({
          name: authName,
          email: authEmail,
          phone: authPhone || undefined,
          password: authPassword,
        });
      }
      setAuthPassword('');
    } catch (err: any) {
      setAuthError(err?.message || 'Authentication failed. Please try again.');
    } finally {
      setAuthBusy(false);
    }
  };

  const openServiceRequest = (
    orderNumber: string,
    type: 'cancellation' | 'return_refund',
  ) => {
    setActiveRequestOrder({ orderNumber, type });
    setRequestReason(
      type === 'cancellation' ? CANCEL_REASONS[0] : RETURN_REASONS[0],
    );
    setRequestDetails('');
    setRequestError(null);
  };

  const handleSubmitServiceRequest = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeRequestOrder) return;
    setRequestError(null);
    setSubmittingRequest(true);
    try {
      const res = await submitOrderServiceRequestApi(
        activeRequestOrder.orderNumber,
        {
          requestType: activeRequestOrder.type,
          reason: requestReason,
          details: requestDetails || undefined,
        },
      );
      setOrders((prev) =>
        prev.map((o) =>
          o.orderNumber === res.order.orderNumber ? res.order : o,
        ),
      );
      setActiveRequestOrder(null);
      showToast(
        activeRequestOrder.type === 'cancellation'
          ? 'Cancellation request submitted'
          : 'Return & refund request submitted',
      );
    } catch (err: any) {
      setRequestError(err?.message || 'Could not submit request.');
    } finally {
      setSubmittingRequest(false);
    }
  };

  return (
    <div className="bg-[#FAF7F2] min-h-[75vh] py-12 lg:py-16 px-5 sm:px-8">
      <div className="max-w-5xl mx-auto space-y-8">
        {/* Profile Header / Optional Sign In & Registration */}
        {customer ? (
          <div className="bg-[#FFFCF8] border border-[#E8D9C5] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 bg-[#F3E5DF] border border-[#E8D9C5] flex items-center justify-center text-[#30251F]">
                <User className="w-6 h-6 text-[#B69A68]" />
              </div>
              <div>
                <p className="text-[11px] tracking-[0.18em] uppercase text-[#B69A68]">
                  Atelier Member ·{' '}
                  {customer.authProvider === 'google'
                    ? 'Google Account'
                    : 'Email Account'}
                </p>
                <h1 className="font-serif text-3xl text-[#30251F]">
                  {customer.displayName || customer.email}
                </h1>
                <p className="text-xs text-[#30251F]/65 mt-0.5">
                  {customer.email}
                  {customer.phone ? ` · ${customer.phone}` : ''}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setWishlistOpen(true)}
                className="px-4 py-2.5 border border-[#E8D9C5] text-xs font-medium text-[#30251F] hover:border-[#B69A68]"
              >
                Saved Wishlist ({wishlist.length})
              </button>
              <button
                type="button"
                onClick={logout}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#30251F] text-[#FFFCF8] text-xs font-medium tracking-[0.12em] uppercase hover:bg-[#49382F]"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-[#FFFCF8] border border-[#E8D9C5] p-6 sm:p-8">
              <div className="flex items-center justify-between gap-4 border-b border-[#E8D9C5] pb-4 mb-6">
                <div className="flex gap-5">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthTab('login');
                      setAuthError(null);
                    }}
                    className={`text-xs uppercase tracking-[0.16em] pb-1 border-b-2 transition-colors ${
                      authTab === 'login'
                        ? 'border-[#30251F] text-[#30251F] font-semibold'
                        : 'border-transparent text-[#30251F]/55 hover:text-[#30251F]'
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthTab('register');
                      setAuthError(null);
                    }}
                    className={`text-xs uppercase tracking-[0.16em] pb-1 border-b-2 transition-colors ${
                      authTab === 'register'
                        ? 'border-[#30251F] text-[#30251F] font-semibold'
                        : 'border-transparent text-[#30251F]/55 hover:text-[#30251F]'
                    }`}
                  >
                    Create Account
                  </button>
                </div>
                <span className="text-[11px] text-[#B69A68] uppercase tracking-[0.14em]">
                  Optional
                </span>
              </div>

              <h1 className="font-serif text-3xl text-[#30251F]">
                {authTab === 'login'
                  ? 'Sign In to Your Atelier Account'
                  : 'Register Your Zari & Loom Profile'}
              </h1>
              <p className="mt-1.5 text-xs text-[#30251F]/70">
                Your current guest shopping bag and wishlist automatically
                synchronize once you sign in.
              </p>

              <form onSubmit={handleEmailAuth} className="mt-5 space-y-4">
                {authTab === 'register' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs uppercase tracking-[0.12em] text-[#30251F]/70 mb-1.5">
                        Full Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={authName}
                        onChange={(e) => setAuthName(e.target.value)}
                        placeholder="Meera Krishnan"
                        className="w-full bg-[#FAF7F2] border border-[#E8D9C5] px-3.5 py-2.5 text-sm text-[#30251F] focus:outline-none focus:border-[#B69A68]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs uppercase tracking-[0.12em] text-[#30251F]/70 mb-1.5">
                        Mobile Number (Optional)
                      </label>
                      <input
                        type="tel"
                        value={authPhone}
                        onChange={(e) => setAuthPhone(e.target.value)}
                        placeholder="+91 98765 43210"
                        className="w-full bg-[#FAF7F2] border border-[#E8D9C5] px-3.5 py-2.5 text-sm text-[#30251F] focus:outline-none focus:border-[#B69A68]"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs uppercase tracking-[0.12em] text-[#30251F]/70 mb-1.5">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                    placeholder="meera@example.com"
                    className="w-full bg-[#FAF7F2] border border-[#E8D9C5] px-3.5 py-2.5 text-sm text-[#30251F] focus:outline-none focus:border-[#B69A68]"
                  />
                </div>

                <div>
                  <label className="block text-xs uppercase tracking-[0.12em] text-[#30251F]/70 mb-1.5">
                    Password *
                  </label>
                  <input
                    type="password"
                    required
                    minLength={authTab === 'register' ? 8 : 1}
                    value={authPassword}
                    onChange={(e) => setAuthPassword(e.target.value)}
                    placeholder={
                      authTab === 'register'
                        ? 'Minimum 8 characters'
                        : 'Enter your password'
                    }
                    className="w-full bg-[#FAF7F2] border border-[#E8D9C5] px-3.5 py-2.5 text-sm text-[#30251F] focus:outline-none focus:border-[#B69A68]"
                  />
                </div>

                {authError && (
                  <p className="p-3 bg-[#F3E5DF] border border-[#B77C83] text-xs text-[#30251F]">
                    {authError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={authBusy}
                  className="w-full py-3.5 bg-[#30251F] text-[#FFFCF8] text-xs font-medium uppercase tracking-[0.14em] hover:bg-[#49382F] disabled:opacity-50 transition-colors"
                >
                  {authBusy
                    ? 'Please wait...'
                    : authTab === 'login'
                      ? 'Sign In with Email'
                      : 'Create Account'}
                </button>
              </form>
            </div>

            <div className="lg:col-span-5 bg-[#FFFCF8] border border-[#E8D9C5] p-6 sm:p-8 flex flex-col justify-between gap-6">
              <div>
                <p className="text-[11px] uppercase tracking-[0.16em] text-[#B69A68]">
                  Express Sign In
                </p>
                <h2 className="mt-1 font-serif text-2xl text-[#30251F]">
                  Continue with Google
                </h2>
                <p className="mt-2 text-xs text-[#30251F]/70 leading-relaxed">
                  Instantly access your order history, downloadable GST
                  invoices, and synchronized shopping bag across devices.
                </p>

                <button
                  type="button"
                  onClick={signInWithGoogle}
                  className="mt-5 w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 border border-[#30251F] text-xs font-medium tracking-[0.12em] uppercase text-[#30251F] hover:bg-[#30251F] hover:text-[#FFFCF8] transition-colors"
                >
                  <LogIn className="w-4 h-4" />
                  <span>Continue with Google</span>
                </button>
              </div>

              <div className="pt-5 border-t border-[#E8D9C5] space-y-3">
                <p className="text-xs text-[#30251F]/70">
                  Prefer shopping without an account? Guest checkout is always
                  enabled on Zari &amp; Loom.
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setWishlistOpen(true)}
                    className="px-4 py-2 border border-[#E8D9C5] text-xs font-medium text-[#30251F] hover:border-[#B69A68]"
                  >
                    Saved Wishlist ({wishlist.length})
                  </button>
                  <Link
                    to="/collections"
                    className="px-4 py-2 border border-[#E8D9C5] text-xs font-medium text-[#30251F] hover:border-[#B69A68]"
                  >
                    Continue Browsing
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Order History & Service Requests */}
        <section className="bg-[#FFFCF8] border border-[#E8D9C5] p-6 sm:p-8">
          <div className="flex items-center justify-between mb-6 pb-3 border-b border-[#E8D9C5]">
            <div>
              <h2 className="font-serif text-2xl text-[#30251F]">
                Order History
              </h2>
              <p className="text-xs text-[#30251F]/60 mt-0.5">
                Download GST invoices, track parcels, or submit cancellation and
                return requests.
              </p>
            </div>
            <Link
              to="/track-order"
              className="text-xs underline underline-offset-4 text-[#B69A68] hover:text-[#30251F] whitespace-nowrap"
            >
              Track by Order #
            </Link>
          </div>

          {loadingOrders ? (
            <p className="text-sm text-[#30251F]/60 py-6">
              Loading your orders...
            </p>
          ) : orders.length === 0 ? (
            <div className="py-10 text-center">
              <Package className="w-9 h-9 text-[#B69A68]/70 mx-auto mb-3" />
              <p className="font-serif text-2xl text-[#30251F]">
                No orders placed yet
              </p>
              <p className="mt-1.5 text-sm text-[#30251F]/65">
                Once you place an order, its reference, GST invoice, and
                delivery progress will appear right here.
              </p>
              <Link
                to="/collections"
                className="mt-5 inline-block px-6 py-3 bg-[#30251F] text-[#FFFCF8] text-xs tracking-[0.14em] uppercase"
              >
                Explore Matching Sets
              </Link>
            </div>
          ) : (
            <div className="space-y-5">
              {orders.map((order) => {
                const totalPaise =
                  order.totalPaise > 0
                    ? order.totalPaise
                    : order.totalInr * 100;
                const isEditingThis =
                  activeRequestOrder?.orderNumber === order.orderNumber;
                const existingRequests = order.requests ?? [];

                return (
                  <div
                    key={order.orderNumber}
                    className="p-5 bg-[#FAF7F2] border border-[#E8D9C5] space-y-4"
                  >
                    <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-2.5">
                          <p className="font-semibold text-sm text-[#30251F] tabular-nums">
                            {order.orderNumber}
                          </p>
                          <span className="text-[11px] text-[#30251F]/55">
                            {new Date(order.createdAt).toLocaleDateString(
                              'en-IN',
                              {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                              },
                            )}
                          </span>
                          <span className="text-xs font-medium text-[#B77C83]">
                            · {order.status}
                          </span>
                        </div>

                        <p className="text-xs text-[#30251F]/75 mt-1.5">
                          {order.items
                            .map((i) => `${i.productName} (×${i.quantity})`)
                            .join(' · ')}
                        </p>

                        <p className="text-[11px] text-[#8A6E43] mt-1">
                          Payment: {formatPaymentStatusLabel(order.paymentStatus)}
                          {order.couponCode
                            ? ` · Coupon ${order.couponCode}`
                            : ''}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                        <span className="font-semibold text-base tabular-nums text-[#30251F] mr-2">
                          {formatPaise(totalPaise)}
                        </span>
                        <button
                          type="button"
                          onClick={() => downloadGstInvoice(order)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#E8D9C5] bg-[#FFFCF8] text-xs text-[#30251F] hover:border-[#B69A68] transition-colors"
                        >
                          <Download className="w-3.5 h-3.5 text-[#B69A68]" />
                          <span>Invoice</span>
                        </button>
                        <Link
                          to={`/track-order?order=${encodeURIComponent(order.orderNumber)}`}
                          className="px-3.5 py-2 border border-[#30251F] text-xs font-medium text-[#30251F] hover:bg-[#30251F] hover:text-[#FFFCF8] transition-colors"
                        >
                          Track
                        </Link>
                      </div>
                    </div>

                    {/* Existing Cancellation / Return Requests */}
                    {existingRequests.length > 0 && (
                      <div className="pt-3 border-t border-[#E8D9C5]/80 space-y-1.5">
                        {existingRequests.map((req) => (
                          <div
                            key={req.id}
                            className="flex flex-wrap items-center justify-between gap-2 text-xs bg-[#FFFCF8] border border-[#E8D9C5] px-3.5 py-2"
                          >
                            <span className="inline-flex items-center gap-1.5 text-[#30251F]">
                              <CheckCircle2 className="w-3.5 h-3.5 text-[#B69A68]" />
                              <strong>
                                {req.requestType === 'cancellation'
                                  ? 'Cancellation Request'
                                  : 'Return & Refund Request'}
                              </strong>
                              : {req.reason}
                            </span>
                            <span className="text-[11px] uppercase tracking-[0.12em] text-[#B69A68]">
                              {req.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Action Bar for Cancellation / Return */}
                    <div className="pt-3 border-t border-[#E8D9C5]/70 flex flex-wrap items-center gap-4 text-xs">
                      <button
                        type="button"
                        onClick={() =>
                          openServiceRequest(order.orderNumber, 'cancellation')
                        }
                        className="inline-flex items-center gap-1.5 text-[#30251F]/70 hover:text-[#B77C83] transition-colors"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Request Cancellation</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          openServiceRequest(order.orderNumber, 'return_refund')
                        }
                        className="inline-flex items-center gap-1.5 text-[#30251F]/70 hover:text-[#B69A68] transition-colors"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Request Return / Refund</span>
                      </button>
                    </div>

                    {/* Inline Request Form */}
                    {isEditingThis && activeRequestOrder && (
                      <form
                        onSubmit={handleSubmitServiceRequest}
                        className="mt-3 p-4 bg-[#FFFCF8] border border-[#B69A68] space-y-3"
                      >
                        <div className="flex items-center justify-between">
                          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#30251F]">
                            {activeRequestOrder.type === 'cancellation'
                              ? 'Submit Cancellation Request'
                              : 'Submit Return & Refund Request'}
                          </p>
                          <button
                            type="button"
                            onClick={() => setActiveRequestOrder(null)}
                            className="text-xs text-[#30251F]/55 hover:text-[#30251F]"
                          >
                            Close
                          </button>
                        </div>

                        <div>
                          <label className="block text-[11px] uppercase tracking-[0.12em] text-[#30251F]/70 mb-1">
                            Reason
                          </label>
                          <select
                            value={requestReason}
                            onChange={(e) => setRequestReason(e.target.value)}
                            className="w-full bg-[#FAF7F2] border border-[#E8D9C5] px-3 py-2 text-xs text-[#30251F] focus:outline-none focus:border-[#B69A68]"
                          >
                            {(activeRequestOrder.type === 'cancellation'
                              ? CANCEL_REASONS
                              : RETURN_REASONS
                            ).map((r) => (
                              <option key={r} value={r}>
                                {r}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-[11px] uppercase tracking-[0.12em] text-[#30251F]/70 mb-1">
                            Additional Notes (Optional)
                          </label>
                          <textarea
                            rows={2}
                            value={requestDetails}
                            onChange={(e) => setRequestDetails(e.target.value)}
                            placeholder="Share preferred exchange size, refund UPI/account note, or pickup details..."
                            className="w-full bg-[#FAF7F2] border border-[#E8D9C5] px-3 py-2 text-xs text-[#30251F] focus:outline-none focus:border-[#B69A68]"
                          />
                        </div>

                        {requestError && (
                          <p className="text-xs text-[#B77C83]">
                            {requestError}
                          </p>
                        )}

                        <button
                          type="submit"
                          disabled={submittingRequest}
                          className="px-5 py-2.5 bg-[#30251F] text-[#FFFCF8] text-xs font-medium uppercase tracking-[0.12em] hover:bg-[#49382F] disabled:opacity-50"
                        >
                          {submittingRequest
                            ? 'Submitting...'
                            : 'Confirm Request'}
                        </button>
                      </form>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
