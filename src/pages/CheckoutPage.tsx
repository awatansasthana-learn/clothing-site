import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  CreditCard,
  Download,
  Lock,
  Mail,
  MapPin,
  Package,
  ShieldCheck,
  Tag,
  Truck,
  UserPlus,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  createRazorpayOrderApi,
  fetchPaymentConfigApi,
  placeCodOrderApi,
  validateCartInventoryApi,
  verifyRazorpayPaymentApi,
} from '../lib/api';
import type { OrderRecord, RazorpayConfigResponse } from '../types/shop';
import {
  EXPRESS_SHIPPING_FEE_PAISE,
  FREE_SHIPPING_THRESHOLD_PAISE,
  STANDARD_SHIPPING_FEE_PAISE,
  estimateIndianDelivery,
  formatPaise,
  isValidIndianMobile,
  isValidIndianPincode,
  type ShippingMethodKey,
} from '../utils/commerce';
import { downloadGstInvoice } from '../utils/invoice';
import { LuxuryImage } from '../components/LuxuryImage';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, any>) => {
      open: () => void;
      on: (event: string, cb: (resp: any) => void) => void;
    };
  }
}

const INDIAN_STATES = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chandigarh',
  'Chhattisgarh',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jammu & Kashmir',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Puducherry',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
];

const STEPS = [
  { id: 1, label: 'Contact' },
  { id: 2, label: 'Delivery' },
  { id: 3, label: 'Shipping' },
  { id: 4, label: 'Summary' },
  { id: 5, label: 'Payment' },
] as const;

let razorpayScriptPromise: Promise<boolean> | null = null;
function loadRazorpayCheckoutScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  if (!razorpayScriptPromise) {
    razorpayScriptPromise = new Promise((resolve) => {
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.async = true;
      script.onload = () => resolve(true);
      script.onerror = () => {
        razorpayScriptPromise = null;
        resolve(false);
      };
      document.body.appendChild(script);
    });
  }
  return razorpayScriptPromise;
}

function formatPaymentStatusBadge(status: string): string {
  switch (status) {
    case 'paid':
      return 'Paid · Verified via Razorpay';
    case 'authorized':
      return 'Authorized · Razorpay';
    case 'cod_pending':
      return 'Payable on Delivery (COD)';
    case 'failed':
      return 'Payment Failed';
    case 'refunded':
      return 'Refunded';
    default:
      return 'Payment Pending';
  }
}

export function CheckoutPage() {
  const {
    cart,
    appliedCouponCode,
    applyCoupon,
    removeCoupon,
    refreshCart,
    customer,
    claimPostOrderAccount,
    showToast,
  } = useStore();

  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [paymentConfig, setPaymentConfig] =
    useState<RazorpayConfigResponse | null>(null);

  // Step 1: Contact Details
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');

  // Step 2: Delivery Address
  const [pincode, setPincode] = useState('');
  const [stateName, setStateName] = useState('Karnataka');
  const [city, setCity] = useState('');
  const [houseStreet, setHouseStreet] = useState('');
  const [landmark, setLandmark] = useState('');
  const [notes, setNotes] = useState('');

  // Step 3: Shipping Method
  const [shippingMethod, setShippingMethod] =
    useState<ShippingMethodKey>('standard');

  // Step 4: Coupon input
  const [couponInput, setCouponInput] = useState('');
  const [couponError, setCouponError] = useState<string | null>(null);
  const [validatingInventory, setValidatingInventory] = useState(false);

  // Step 5: Payment choice
  const [paymentChoice, setPaymentChoice] = useState<'razorpay' | 'cod'>(
    'razorpay',
  );
  const [submitting, setSubmitting] = useState(false);
  const [stepError, setStepError] = useState<string | null>(null);

  // Confirmation & Post-Order Account Creation
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(
    null,
  );
  const [claimPassword, setClaimPassword] = useState('');
  const [claimBusy, setClaimBusy] = useState(false);
  const [claimError, setClaimError] = useState<string | null>(null);
  const [claimSuccess, setClaimSuccess] = useState(false);

  useEffect(() => {
    if (customer) {
      if (!customerName && customer.displayName) {
        setCustomerName(customer.displayName);
      }
      if (!customerEmail && customer.email) {
        setCustomerEmail(customer.email);
      }
      if (!customerPhone && customer.phone) {
        setCustomerPhone(customer.phone);
      }
    }
  }, [customer, customerName, customerEmail, customerPhone]);

  useEffect(() => {
    fetchPaymentConfigApi()
      .then((cfg) => setPaymentConfig(cfg))
      .catch(() => null);
  }, []);

  useEffect(() => {
    refreshCart(shippingMethod);
  }, [shippingMethod, refreshCart]);

  const handleSelectShipping = (method: ShippingMethodKey) => {
    setShippingMethod(method);
  };

  const validateAndAdvance = async (currentStep: 1 | 2 | 3 | 4) => {
    setStepError(null);
    if (currentStep === 1) {
      if (customerName.trim().length < 2) {
        setStepError('Please enter your full name.');
        return;
      }
      if (!isValidIndianMobile(customerPhone)) {
        setStepError(
          'Please enter a valid 10-digit Indian mobile number (starting with 6–9).',
        );
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail.trim())) {
        setStepError('Please enter a valid email address for order updates.');
        return;
      }
      setStep(2);
      return;
    }

    if (currentStep === 2) {
      if (!isValidIndianPincode(pincode)) {
        setStepError(
          'Please enter a valid 6-digit Indian PIN code (e.g. 560038).',
        );
        return;
      }
      if (!stateName.trim()) {
        setStepError('Please select your state.');
        return;
      }
      if (city.trim().length < 2) {
        setStepError('Please enter your city.');
        return;
      }
      if (houseStreet.trim().length < 5) {
        setStepError('Please enter your house/flat number and street name.');
        return;
      }
      setStep(3);
      return;
    }

    if (currentStep === 3) {
      setStep(4);
      return;
    }

    if (currentStep === 4) {
      setValidatingInventory(true);
      try {
        const res = await validateCartInventoryApi({
          couponCode: appliedCouponCode,
          shippingMethod,
        });
        if (!res.valid) {
          setStepError(
            res.cart.inventoryIssues[0] ||
              'One or more items in your bag are out of stock.',
          );
          return;
        }
        setStep(5);
      } catch (err: any) {
        setStepError(err?.message || 'Unable to validate stock right now.');
      } finally {
        setValidatingInventory(false);
      }
    }
  };

  const handleApplySummaryCoupon = async (e: FormEvent) => {
    e.preventDefault();
    setCouponError(null);
    const res = await applyCoupon(couponInput, shippingMethod);
    if (!res.ok) {
      setCouponError(res.error || 'Could not apply coupon');
    } else {
      setCouponInput('');
    }
  };

  const buildCheckoutPayload = () => ({
    customerName: customerName.trim(),
    customerEmail: customerEmail.trim(),
    customerPhone: customerPhone.trim(),
    houseStreet: houseStreet.trim(),
    landmark: landmark.trim(),
    city: city.trim(),
    state: stateName.trim(),
    pincode: pincode.trim(),
    shippingMethod,
    couponCode: appliedCouponCode,
    notes: notes.trim() || undefined,
  });

  const handleCompletePayment = async () => {
    setStepError(null);
    setSubmitting(true);

    try {
      if (paymentChoice === 'cod') {
        const order = await placeCodOrderApi(buildCheckoutPayload());
        setConfirmedOrder(order);
        await refreshCart('standard');
        showToast(`Order ${order.orderNumber} confirmed`);
        return;
      }

      // Razorpay Standard Checkout (Real server order creation + server verification)
      const rzpOrder = await createRazorpayOrderApi(buildCheckoutPayload());
      const sdkLoaded = await loadRazorpayCheckoutScript();
      if (!sdkLoaded || !window.Razorpay) {
        throw new Error(
          'Could not load Razorpay Checkout SDK. Please check your connection and try again.',
        );
      }

      await new Promise<void>((resolve, reject) => {
        const rzp = new window.Razorpay!({
          key: rzpOrder.keyId,
          amount: rzpOrder.amountPaise,
          currency: rzpOrder.currency,
          name: 'Zari & Loom',
          description: `Order ${rzpOrder.orderNumber} — Matching Sets Atelier`,
          order_id: rzpOrder.razorpayOrderId,
          prefill: rzpOrder.prefill,
          notes: {
            orderNumber: rzpOrder.orderNumber,
          },
          theme: {
            color: '#30251F',
          },
          handler: async (response: {
            razorpay_payment_id: string;
            razorpay_order_id: string;
            razorpay_signature: string;
          }) => {
            try {
              // NEVER mark order paid from frontend alone — verify cryptographically on server
              const verification = await verifyRazorpayPaymentApi({
                orderNumber: rzpOrder.orderNumber,
                razorpayOrderId: response.razorpay_order_id,
                razorpayPaymentId: response.razorpay_payment_id,
                razorpaySignature: response.razorpay_signature,
              });
              setConfirmedOrder(verification.order);
              await refreshCart('standard');
              showToast(`Payment verified · Order ${verification.order.orderNumber}`);
              resolve();
            } catch (verifyErr: any) {
              reject(verifyErr);
            }
          },
          modal: {
            ondismiss: () => {
              reject(
                new Error(
                  'Razorpay checkout was closed before payment completed. Your order has not been charged.',
                ),
              );
            },
          },
        });

        rzp.on('payment.failed', (failure: any) => {
          reject(
            new Error(
              failure?.error?.description ||
                'Payment failed. Please retry or select another payment method.',
            ),
          );
        });

        rzp.open();
      });
    } catch (err: any) {
      setStepError(
        err?.message || 'Payment could not be completed. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleClaimAccount = async (e: FormEvent) => {
    e.preventDefault();
    if (!confirmedOrder) return;
    setClaimError(null);
    setClaimBusy(true);
    try {
      await claimPostOrderAccount(confirmedOrder.orderNumber, claimPassword);
      setClaimSuccess(true);
      setClaimPassword('');
    } catch (err: any) {
      setClaimError(err?.message || 'Could not create account.');
    } finally {
      setClaimBusy(false);
    }
  };

  // ==========================================
  // Order Confirmation View
  // ==========================================
  if (confirmedOrder) {
    const subtotalPaise =
      confirmedOrder.subtotalPaise > 0
        ? confirmedOrder.subtotalPaise
        : confirmedOrder.subtotalInr * 100;
    const shippingPaise =
      confirmedOrder.shippingPaise > 0
        ? confirmedOrder.shippingPaise
        : confirmedOrder.shippingInr * 100;
    const totalPaise =
      confirmedOrder.totalPaise > 0
        ? confirmedOrder.totalPaise
        : confirmedOrder.totalInr * 100;
    const couponDiscountPaise = confirmedOrder.couponDiscountPaise ?? 0;

    return (
      <div className="bg-[#FAF7F2] py-12 lg:py-18 px-5 sm:px-8">
        <div className="max-w-3xl mx-auto space-y-6">
          <div className="bg-[#FFFCF8] border border-[#E8D9C5] p-7 sm:p-11">
            <div className="flex items-start justify-between gap-4 flex-wrap">
              <div>
                <div className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.16em] text-[#B69A68]">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Order Confirmed</span>
                </div>
                <h1 className="mt-2 font-serif text-3xl sm:text-4xl text-[#30251F]">
                  Thank You, {confirmedOrder.customerName}
                </h1>
                <p className="mt-2 text-sm text-[#30251F]/75">
                  Your matching set order has been registered at our Jaipur
                  atelier.
                </p>
              </div>
              <button
                type="button"
                onClick={() => downloadGstInvoice(confirmedOrder)}
                className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#30251F] text-xs font-medium uppercase tracking-[0.12em] text-[#30251F] hover:bg-[#30251F] hover:text-[#FFFCF8] transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download GST Invoice</span>
              </button>
            </div>

            {/* Key Order Reference Bar */}
            <div className="mt-7 bg-[#FAF7F2] border border-[#E8D9C5] p-5 grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
              <div>
                <p className="text-[11px] uppercase tracking-[0.14em] text-[#B69A68]">
                  Order Number
                </p>
                <p className="mt-1 font-semibold text-[#30251F] tabular-nums">
                  {confirmedOrder.orderNumber}
                </p>
                <p className="text-[11px] text-[#30251F]/55 mt-0.5">
                  Invoice: {confirmedOrder.invoiceNumber}
                </p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-[0.14em] text-[#B69A68]">
                  Payment Status
                </p>
                <p className="mt-1 font-medium text-[#30251F]">
                  {formatPaymentStatusBadge(confirmedOrder.paymentStatus)}
                </p>
                {confirmedOrder.razorpayPaymentId && (
                  <p className="text-[11px] text-[#30251F]/55 mt-0.5 tabular-nums">
                    Ref: {confirmedOrder.razorpayPaymentId}
                  </p>
                )}
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-[0.14em] text-[#B69A68]">
                  Delivery Destination
                </p>
                <p className="mt-1 text-[#30251F]">
                  {confirmedOrder.city}, {confirmedOrder.state}{' '}
                  {confirmedOrder.pincode}
                </p>
                <p className="text-[11px] text-[#30251F]/55 mt-0.5">
                  {confirmedOrder.shippingMethod === 'express'
                    ? 'Express Atelier Air'
                    : 'Standard Insured Courier'}
                </p>
              </div>
            </div>

            {/* Confirmation Email Status */}
            <div className="mt-4 flex items-center gap-2.5 text-xs text-[#30251F]/75 bg-[#FAF7F2]/70 border border-[#E8D9C5]/80 px-4 py-3">
              <Mail className="w-4 h-4 text-[#B69A68] shrink-0" />
              <span>
                Order confirmation receipt recorded for{' '}
                <strong className="text-[#30251F]">
                  {confirmedOrder.customerEmail}
                </strong>
                . You can also download your GST tax invoice above anytime.
              </span>
            </div>

            {/* Line Items */}
            <div className="mt-6 border-t border-[#E8D9C5] pt-5">
              <p className="text-xs uppercase tracking-[0.14em] text-[#B69A68] mb-3">
                Ordered Creations ({confirmedOrder.items.length})
              </p>
              <ul className="divide-y divide-[#E8D9C5]/70">
                {confirmedOrder.items.map((item) => {
                  const unitPaise =
                    item.unitPricePaise > 0
                      ? item.unitPricePaise
                      : item.unitPriceInr * 100;
                  return (
                    <li
                      key={item.id}
                      className="py-3 flex items-center justify-between gap-4 text-sm"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-14 overflow-hidden border border-[#E8D9C5] shrink-0">
                          <LuxuryImage
                            src={item.productImage}
                            alt={item.productName}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div>
                          <p className="font-medium text-[#30251F]">
                            {item.productName}
                          </p>
                          <p className="text-xs text-[#30251F]/60">
                            Size {item.selectedSize}
                            {item.selectedBangleSize
                              ? ` · Bangle ${item.selectedBangleSize}`
                              : ''}{' '}
                            · Qty {item.quantity}
                          </p>
                        </div>
                      </div>
                      <span className="font-semibold text-[#30251F] tabular-nums">
                        {formatPaise(unitPaise * item.quantity)}
                      </span>
                    </li>
                  );
                })}
              </ul>

              <div className="mt-4 pt-4 border-t border-[#E8D9C5] space-y-1.5 text-sm tabular-nums">
                <div className="flex justify-between text-[#30251F]/70">
                  <span>Subtotal</span>
                  <span>{formatPaise(subtotalPaise)}</span>
                </div>
                {couponDiscountPaise > 0 && (
                  <div className="flex justify-between text-[#8A6E43]">
                    <span>Coupon ({confirmedOrder.couponCode})</span>
                    <span>−{formatPaise(couponDiscountPaise)}</span>
                  </div>
                )}
                <div className="flex justify-between text-[#30251F]/70">
                  <span>Shipping</span>
                  <span>
                    {shippingPaise === 0
                      ? 'Complimentary'
                      : formatPaise(shippingPaise)}
                  </span>
                </div>
                <div className="flex justify-between font-semibold text-base text-[#30251F] pt-2 border-t border-[#E8D9C5]">
                  <span>Total</span>
                  <span>{formatPaise(totalPaise)}</span>
                </div>
              </div>
            </div>

            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to={`/track-order?order=${encodeURIComponent(confirmedOrder.orderNumber)}`}
                className="px-6 py-3 bg-[#30251F] text-[#FFFCF8] text-xs tracking-[0.14em] uppercase hover:bg-[#49382F] transition-colors"
              >
                Track This Order
              </Link>
              <Link
                to="/account"
                className="px-6 py-3 border border-[#30251F]/25 text-xs tracking-[0.14em] uppercase text-[#30251F] hover:border-[#B69A68]"
              >
                View Order History
              </Link>
              <Link
                to="/collections"
                className="px-6 py-3 border border-[#E8D9C5] text-xs tracking-[0.14em] uppercase text-[#30251F]/80 hover:border-[#B69A68]"
              >
                Continue Exploring
              </Link>
            </div>
          </div>

          {/* Optional Post-Order Guest Account Creation */}
          {!customer && !claimSuccess && (
            <div className="bg-[#FFFCF8] border border-[#E8D9C5] p-6 sm:p-8">
              <div className="flex items-start gap-3">
                <UserPlus className="w-5 h-5 text-[#B69A68] shrink-0 mt-0.5" />
                <div className="flex-1">
                  <p className="text-[11px] uppercase tracking-[0.16em] text-[#B69A68]">
                    Optional · One-Step Account Setup
                  </p>
                  <h2 className="mt-1 font-serif text-2xl text-[#30251F]">
                    Save Your Details &amp; Track Future Orders Easily
                  </h2>
                  <p className="mt-1 text-xs text-[#30251F]/70">
                    Create an account for{' '}
                    <strong className="text-[#30251F]">
                      {confirmedOrder.customerEmail}
                    </strong>{' '}
                    by choosing a password. This order will be automatically
                    linked to your profile.
                  </p>

                  <form
                    onSubmit={handleClaimAccount}
                    className="mt-4 flex flex-col sm:flex-row gap-3"
                  >
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={claimPassword}
                      onChange={(e) => setClaimPassword(e.target.value)}
                      placeholder="Create a password (min. 8 characters)"
                      aria-label="Create account password"
                      className="flex-1 bg-[#FAF7F2] border border-[#E8D9C5] px-4 py-2.5 text-sm text-[#30251F] focus:outline-none focus:border-[#B69A68]"
                    />
                    <button
                      type="submit"
                      disabled={claimBusy}
                      className="px-6 py-2.5 bg-[#30251F] text-[#FFFCF8] text-xs font-medium uppercase tracking-[0.14em] hover:bg-[#49382F] disabled:opacity-50 transition-colors whitespace-nowrap"
                    >
                      {claimBusy ? 'Creating...' : 'Create Account'}
                    </button>
                  </form>
                  {claimError && (
                    <p className="mt-2 text-xs text-[#B77C83]">{claimError}</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {claimSuccess && (
            <div className="bg-[#FAF7F2] border border-[#B69A68] p-5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5 text-sm text-[#30251F]">
                <CheckCircle2 className="w-5 h-5 text-[#B69A68] shrink-0" />
                <span>
                  Account created and signed in! Order{' '}
                  <strong>{confirmedOrder.orderNumber}</strong> is now saved in
                  your profile.
                </span>
              </div>
              <Link
                to="/account"
                className="text-xs uppercase tracking-[0.14em] font-medium text-[#30251F] underline underline-offset-4 whitespace-nowrap"
              >
                Open Account
              </Link>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Empty Bag Guard
  if (cart.items.length === 0) {
    return (
      <div className="bg-[#FAF7F2] py-24 px-5 text-center">
        <div className="max-w-md mx-auto">
          <h1 className="font-serif text-4xl text-[#30251F]">
            Your Bag Is Empty
          </h1>
          <p className="mt-3 text-sm text-[#30251F]/70">
            Add a matching kurti set or individual heirloom piece to proceed
            with checkout.
          </p>
          <Link
            to="/collections"
            className="mt-6 inline-block px-7 py-3.5 bg-[#30251F] text-[#FFFCF8] text-xs tracking-[0.14em] uppercase"
          >
            Browse Collections
          </Link>
        </div>
      </div>
    );
  }

  const deliveryPreview = isValidIndianPincode(pincode)
    ? estimateIndianDelivery(pincode)
    : null;

  const standardFeeDisplay =
    Math.max(0, cart.totals.subtotalPaise - cart.totals.couponDiscountPaise) >=
    FREE_SHIPPING_THRESHOLD_PAISE
      ? 'Complimentary'
      : formatPaise(STANDARD_SHIPPING_FEE_PAISE);

  return (
    <div className="bg-[#FAF7F2] py-10 lg:py-14 px-5 sm:px-8 lg:px-12">
      <div className="max-w-[1220px] mx-auto">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-[11px] tracking-[0.2em] uppercase text-[#B69A68]">
              Encrypted Boutique Checkout
            </p>
            <h1 className="mt-1 font-serif text-3xl sm:text-4xl text-[#30251F]">
              Complete Your Order
            </h1>
          </div>
          {customer ? (
            <p className="text-xs text-[#30251F]/70">
              Signed in as{' '}
              <strong className="text-[#30251F]">{customer.email}</strong>
            </p>
          ) : (
            <p className="text-xs text-[#30251F]/70">
              Guest checkout enabled ·{' '}
              <Link
                to="/account"
                className="underline underline-offset-4 text-[#30251F] hover:text-[#B69A68]"
              >
                Sign in (optional)
              </Link>
            </p>
          )}
        </div>

        {/* 5-Step Progress Header */}
        <ol
          aria-label="Checkout steps"
          className="grid grid-cols-5 gap-2 mb-8 border-y border-[#E8D9C5] py-4"
        >
          {STEPS.map((s) => {
            const active = step === s.id;
            const completed = step > s.id;
            return (
              <li key={s.id}>
                <button
                  type="button"
                  disabled={s.id > step}
                  onClick={() => {
                    if (s.id < step) {
                      setStepError(null);
                      setStep(s.id);
                    }
                  }}
                  className={`w-full text-left flex items-center gap-2 transition-colors ${
                    s.id <= step ? 'cursor-pointer' : 'cursor-default opacity-50'
                  }`}
                >
                  <span
                    className={`w-6 h-6 text-[11px] font-semibold flex items-center justify-center border shrink-0 tabular-nums ${
                      active
                        ? 'bg-[#30251F] border-[#30251F] text-[#FFFCF8]'
                        : completed
                          ? 'bg-[#B69A68] border-[#B69A68] text-[#FFFCF8]'
                          : 'bg-[#FFFCF8] border-[#E8D9C5] text-[#30251F]/60'
                    }`}
                  >
                    {s.id}
                  </span>
                  <span
                    className={`text-xs uppercase tracking-[0.1em] truncate ${
                      active
                        ? 'font-semibold text-[#30251F]'
                        : 'text-[#30251F]/65'
                    }`}
                  >
                    {s.label}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Active Step Panel */}
          <div className="lg:col-span-7 bg-[#FFFCF8] border border-[#E8D9C5] p-6 sm:p-8">
            {/* STEP 1: Contact Details */}
            {step === 1 && (
              <div className="space-y-5">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.16em] text-[#B69A68]">
                    Step 1 of 5
                  </p>
                  <h2 className="mt-1 font-serif text-2xl text-[#30251F]">
                    Contact Details
                  </h2>
                  <p className="mt-1 text-xs text-[#30251F]/65">
                    We&apos;ll send your invoice, dispatch tracking, and courier
                    SMS updates here.
                  </p>
                </div>

                <div className="space-y-4">
                  <div>
                    <label
                      htmlFor="chk-name"
                      className="block text-xs uppercase tracking-[0.12em] text-[#30251F]/70 mb-1.5"
                    >
                      Full Name *
                    </label>
                    <input
                      id="chk-name"
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="e.g. Ananya Sharma"
                      className="w-full bg-[#FAF7F2] border border-[#E8D9C5] px-4 py-3 text-sm text-[#30251F] focus:outline-none focus:border-[#B69A68]"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="chk-phone"
                        className="block text-xs uppercase tracking-[0.12em] text-[#30251F]/70 mb-1.5"
                      >
                        Indian Mobile Number *
                      </label>
                      <input
                        id="chk-phone"
                        type="tel"
                        required
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        placeholder="+91 98765 43210"
                        className="w-full bg-[#FAF7F2] border border-[#E8D9C5] px-4 py-3 text-sm text-[#30251F] focus:outline-none focus:border-[#B69A68]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="chk-email"
                        className="block text-xs uppercase tracking-[0.12em] text-[#30251F]/70 mb-1.5"
                      >
                        Email Address *
                      </label>
                      <input
                        id="chk-email"
                        type="email"
                        required
                        value={customerEmail}
                        onChange={(e) => setCustomerEmail(e.target.value)}
                        placeholder="ananya@example.com"
                        className="w-full bg-[#FAF7F2] border border-[#E8D9C5] px-4 py-3 text-sm text-[#30251F] focus:outline-none focus:border-[#B69A68]"
                      />
                    </div>
                  </div>
                </div>

                {stepError && (
                  <p className="p-3 bg-[#F3E5DF] border border-[#B77C83] text-xs text-[#30251F]">
                    {stepError}
                  </p>
                )}

                <div className="pt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={() => validateAndAdvance(1)}
                    className="inline-flex items-center gap-2 px-7 py-3.5 bg-[#30251F] text-[#FFFCF8] text-xs font-medium uppercase tracking-[0.14em] hover:bg-[#49382F] transition-colors"
                  >
                    <span>Continue to Delivery</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 2: Delivery Address */}
            {step === 2 && (
              <div className="space-y-5">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.16em] text-[#B69A68]">
                    Step 2 of 5
                  </p>
                  <h2 className="mt-1 font-serif text-2xl text-[#30251F]">
                    Delivery Address
                  </h2>
                </div>

                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label
                        htmlFor="chk-pincode"
                        className="block text-xs uppercase tracking-[0.12em] text-[#30251F]/70 mb-1.5"
                      >
                        6-Digit PIN Code *
                      </label>
                      <input
                        id="chk-pincode"
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        required
                        value={pincode}
                        onChange={(e) =>
                          setPincode(e.target.value.replace(/\D/g, ''))
                        }
                        placeholder="560038"
                        className="w-full bg-[#FAF7F2] border border-[#E8D9C5] px-4 py-3 text-sm text-[#30251F] focus:outline-none focus:border-[#B69A68]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="chk-state"
                        className="block text-xs uppercase tracking-[0.12em] text-[#30251F]/70 mb-1.5"
                      >
                        State *
                      </label>
                      <select
                        id="chk-state"
                        value={stateName}
                        onChange={(e) => setStateName(e.target.value)}
                        className="w-full bg-[#FAF7F2] border border-[#E8D9C5] px-3.5 py-3 text-sm text-[#30251F] focus:outline-none focus:border-[#B69A68]"
                      >
                        {INDIAN_STATES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label
                        htmlFor="chk-city"
                        className="block text-xs uppercase tracking-[0.12em] text-[#30251F]/70 mb-1.5"
                      >
                        City *
                      </label>
                      <input
                        id="chk-city"
                        type="text"
                        required
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder="Bengaluru"
                        className="w-full bg-[#FAF7F2] border border-[#E8D9C5] px-4 py-3 text-sm text-[#30251F] focus:outline-none focus:border-[#B69A68]"
                      />
                    </div>
                  </div>

                  {deliveryPreview && (
                    <div className="flex items-center gap-2 text-xs text-[#30251F]/75 bg-[#FAF7F2] border border-[#E8D9C5] px-3.5 py-2.5">
                      <MapPin className="w-3.5 h-3.5 text-[#B69A68] shrink-0" />
                      <span>
                        {deliveryPreview.zoneLabel} · Standard{' '}
                        {deliveryPreview.standardDays} · Express{' '}
                        {deliveryPreview.expressDays}
                      </span>
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="chk-house"
                      className="block text-xs uppercase tracking-[0.12em] text-[#30251F]/70 mb-1.5"
                    >
                      House Number, Flat &amp; Street *
                    </label>
                    <input
                      id="chk-house"
                      type="text"
                      required
                      value={houseStreet}
                      onChange={(e) => setHouseStreet(e.target.value)}
                      placeholder="Flat 402, Lotus Residency, 100 Feet Road, Indiranagar"
                      className="w-full bg-[#FAF7F2] border border-[#E8D9C5] px-4 py-3 text-sm text-[#30251F] focus:outline-none focus:border-[#B69A68]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="chk-landmark"
                      className="block text-xs uppercase tracking-[0.12em] text-[#30251F]/70 mb-1.5"
                    >
                      Landmark (Optional)
                    </label>
                    <input
                      id="chk-landmark"
                      type="text"
                      value={landmark}
                      onChange={(e) => setLandmark(e.target.value)}
                      placeholder="Near CMH Metro Station"
                      className="w-full bg-[#FAF7F2] border border-[#E8D9C5] px-4 py-3 text-sm text-[#30251F] focus:outline-none focus:border-[#B69A68]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="chk-notes"
                      className="block text-xs uppercase tracking-[0.12em] text-[#30251F]/70 mb-1.5"
                    >
                      Delivery or Gift Note (Optional)
                    </label>
                    <input
                      id="chk-notes"
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Call upon arrival / Include keepsake gift card"
                      className="w-full bg-[#FAF7F2] border border-[#E8D9C5] px-4 py-3 text-sm text-[#30251F] focus:outline-none focus:border-[#B69A68]"
                    />
                  </div>
                </div>

                {stepError && (
                  <p className="p-3 bg-[#F3E5DF] border border-[#B77C83] text-xs text-[#30251F]">
                    {stepError}
                  </p>
                )}

                <div className="pt-2 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setStepError(null);
                      setStep(1);
                    }}
                    className="inline-flex items-center gap-2 px-5 py-3 border border-[#E8D9C5] text-xs uppercase tracking-[0.12em] text-[#30251F] hover:border-[#B69A68]"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => validateAndAdvance(2)}
                    className="inline-flex items-center gap-2 px-7 py-3.5 bg-[#30251F] text-[#FFFCF8] text-xs font-medium uppercase tracking-[0.14em] hover:bg-[#49382F] transition-colors"
                  >
                    <span>Continue to Shipping</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 3: Shipping Method */}
            {step === 3 && (
              <div className="space-y-5">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.16em] text-[#B69A68]">
                    Step 3 of 5
                  </p>
                  <h2 className="mt-1 font-serif text-2xl text-[#30251F]">
                    Shipping Method
                  </h2>
                  <p className="mt-1 text-xs text-[#30251F]/65">
                    Every Zari &amp; Loom parcel is velvet-wrapped, moisture
                    sealed, and transit-insured.
                  </p>
                </div>

                <div className="space-y-3">
                  <label
                    className={`flex items-start justify-between gap-4 p-5 border cursor-pointer transition-colors ${
                      shippingMethod === 'standard'
                        ? 'bg-[#FAF7F2] border-[#30251F]'
                        : 'bg-[#FFFCF8] border-[#E8D9C5] hover:border-[#B69A68]'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="radio"
                        name="shipping-method"
                        checked={shippingMethod === 'standard'}
                        onChange={() => handleSelectShipping('standard')}
                        className="mt-1 accent-[#30251F]"
                      />
                      <div>
                        <p className="text-sm font-semibold text-[#30251F]">
                          Standard Insured Courier
                        </p>
                        <p className="text-xs text-[#30251F]/65 mt-0.5">
                          Estimated{' '}
                          {deliveryPreview?.standardDays || '3–5 business days'}{' '}
                          · Complimentary on orders above ₹2,999
                        </p>
                      </div>
                    </div>
                    <span className="text-sm font-semibold text-[#30251F] tabular-nums shrink-0">
                      {standardFeeDisplay}
                    </span>
                  </label>

                  <label
                    className={`flex items-start justify-between gap-4 p-5 border cursor-pointer transition-colors ${
                      shippingMethod === 'express'
                        ? 'bg-[#FAF7F2] border-[#30251F]'
                        : 'bg-[#FFFCF8] border-[#E8D9C5] hover:border-[#B69A68]'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="radio"
                        name="shipping-method"
                        checked={shippingMethod === 'express'}
                        onChange={() => handleSelectShipping('express')}
                        className="mt-1 accent-[#30251F]"
                      />
                      <div>
                        <p className="text-sm font-semibold text-[#30251F]">
                          Express Atelier Air Priority
                        </p>
                        <p className="text-xs text-[#30251F]/65 mt-0.5">
                          Estimated{' '}
                          {deliveryPreview?.expressDays || '1–2 business days'}{' '}
                          · Priority dispatch for weddings &amp; festivities
                        </p>
                      </div>
                    </div>
                    <span className="text-sm font-semibold text-[#30251F] tabular-nums shrink-0">
                      {formatPaise(EXPRESS_SHIPPING_FEE_PAISE)}
                    </span>
                  </label>
                </div>

                <div className="pt-2 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="inline-flex items-center gap-2 px-5 py-3 border border-[#E8D9C5] text-xs uppercase tracking-[0.12em] text-[#30251F] hover:border-[#B69A68]"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => validateAndAdvance(3)}
                    className="inline-flex items-center gap-2 px-7 py-3.5 bg-[#30251F] text-[#FFFCF8] text-xs font-medium uppercase tracking-[0.14em] hover:bg-[#49382F] transition-colors"
                  >
                    <span>Review Order Summary</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 4: Order Summary & Inventory Validation */}
            {step === 4 && (
              <div className="space-y-6">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.16em] text-[#B69A68]">
                    Step 4 of 5
                  </p>
                  <h2 className="mt-1 font-serif text-2xl text-[#30251F]">
                    Review Your Order
                  </h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs bg-[#FAF7F2] border border-[#E8D9C5] p-4">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="uppercase tracking-[0.12em] text-[#B69A68]">
                        Contact
                      </span>
                      <button
                        type="button"
                        onClick={() => setStep(1)}
                        className="underline text-[#30251F]/70 hover:text-[#30251F]"
                      >
                        Edit
                      </button>
                    </div>
                    <p className="font-medium text-[#30251F]">{customerName}</p>
                    <p className="text-[#30251F]/70">{customerPhone}</p>
                    <p className="text-[#30251F]/70">{customerEmail}</p>
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="uppercase tracking-[0.12em] text-[#B69A68]">
                        Ship To
                      </span>
                      <button
                        type="button"
                        onClick={() => setStep(2)}
                        className="underline text-[#30251F]/70 hover:text-[#30251F]"
                      >
                        Edit
                      </button>
                    </div>
                    <p className="text-[#30251F]">{houseStreet}</p>
                    {landmark && (
                      <p className="text-[#30251F]/70">Near {landmark}</p>
                    )}
                    <p className="text-[#30251F]/70">
                      {city}, {stateName} — {pincode}
                    </p>
                  </div>
                </div>

                {/* Coupon Section inside Step 4 */}
                <div>
                  <p className="text-xs uppercase tracking-[0.12em] text-[#30251F]/70 mb-2">
                    Atelier Coupon Code
                  </p>
                  {cart.appliedCoupon ? (
                    <div className="flex items-center justify-between px-4 py-2.5 bg-[#FAF7F2] border border-[#B69A68] text-xs">
                      <span className="inline-flex items-center gap-2">
                        <Tag className="w-3.5 h-3.5 text-[#B69A68]" />
                        <strong>{cart.appliedCoupon.code}</strong> —{' '}
                        {cart.appliedCoupon.description}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeCoupon(shippingMethod)}
                        className="text-[#B77C83] uppercase tracking-[0.1em]"
                      >
                        Remove
                      </button>
                    </div>
                  ) : (
                    <form
                      onSubmit={handleApplySummaryCoupon}
                      className="flex gap-2"
                    >
                      <input
                        type="text"
                        value={couponInput}
                        onChange={(e) => {
                          setCouponInput(e.target.value.toUpperCase());
                          setCouponError(null);
                        }}
                        placeholder="ZARI10, FESTIVE500, or WELCOME15"
                        className="flex-1 bg-[#FAF7F2] border border-[#E8D9C5] px-3.5 py-2.5 text-xs uppercase tracking-[0.06em] focus:outline-none focus:border-[#B69A68]"
                      />
                      <button
                        type="submit"
                        disabled={!couponInput.trim()}
                        className="px-4 py-2.5 border border-[#30251F] text-xs uppercase tracking-[0.12em] text-[#30251F] hover:bg-[#30251F] hover:text-[#FFFCF8] disabled:opacity-40"
                      >
                        Apply
                      </button>
                    </form>
                  )}
                  {couponError && (
                    <p className="mt-1.5 text-xs text-[#B77C83]">
                      {couponError}
                    </p>
                  )}
                </div>

                {stepError && (
                  <p className="p-3 bg-[#F3E5DF] border border-[#B77C83] text-xs text-[#30251F]">
                    {stepError}
                  </p>
                )}

                <div className="pt-2 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="inline-flex items-center gap-2 px-5 py-3 border border-[#E8D9C5] text-xs uppercase tracking-[0.12em] text-[#30251F] hover:border-[#B69A68]"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back</span>
                  </button>
                  <button
                    type="button"
                    disabled={validatingInventory}
                    onClick={() => validateAndAdvance(4)}
                    className="inline-flex items-center gap-2 px-7 py-3.5 bg-[#30251F] text-[#FFFCF8] text-xs font-medium uppercase tracking-[0.14em] hover:bg-[#49382F] disabled:opacity-50 transition-colors"
                  >
                    <span>
                      {validatingInventory
                        ? 'Checking Inventory...'
                        : 'Continue to Payment'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 5: Payment (Razorpay Standard Checkout & COD) */}
            {step === 5 && (
              <div className="space-y-5">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.16em] text-[#B69A68]">
                    Step 5 of 5
                  </p>
                  <h2 className="mt-1 font-serif text-2xl text-[#30251F]">
                    Secure Payment
                  </h2>
                  <p className="mt-1 text-xs text-[#30251F]/65">
                    Online payments are created and cryptographically verified
                    on our server via Razorpay.
                  </p>
                </div>

                <div className="space-y-3">
                  <label
                    className={`block p-5 border cursor-pointer transition-colors ${
                      paymentChoice === 'razorpay'
                        ? 'bg-[#FAF7F2] border-[#30251F]'
                        : 'bg-[#FFFCF8] border-[#E8D9C5] hover:border-[#B69A68]'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="radio"
                        name="payment-choice"
                        checked={paymentChoice === 'razorpay'}
                        onChange={() => {
                          setPaymentChoice('razorpay');
                          setStepError(null);
                        }}
                        className="mt-1 accent-[#30251F]"
                      />
                      <div className="flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#30251F]">
                            <CreditCard className="w-4 h-4 text-[#B69A68]" />
                            <span>Razorpay Standard Checkout</span>
                          </span>
                          <span className="text-[11px] uppercase tracking-[0.12em] text-[#B69A68]">
                            {paymentConfig?.razorpayConfigured
                              ? paymentConfig.isTestMode
                                ? 'Test Mode Active'
                                : 'Live Mode'
                              : 'Awaiting API Keys'}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-[#30251F]/70">
                          UPI (GPay, PhonePe, Paytm), Credit &amp; Debit Cards,
                          Net Banking, and Wallets.
                        </p>

                        {paymentConfig && !paymentConfig.razorpayConfigured && (
                          <div className="mt-3 p-3 bg-[#FFFCF8] border border-[#E8D9C5] text-[11px] text-[#30251F]/75 flex items-start gap-2">
                            <AlertCircle className="w-4 h-4 text-[#B69A68] shrink-0 mt-0.5" />
                            <span>
                              Add <code>RAZORPAY_KEY_ID</code> and{' '}
                              <code>RAZORPAY_KEY_SECRET</code> in Settings →
                              Secrets to open the live Razorpay Test Checkout
                              modal. Orders are never falsely marked paid
                              without server verification.
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  </label>

                  <label
                    className={`block p-5 border cursor-pointer transition-colors ${
                      paymentChoice === 'cod'
                        ? 'bg-[#FAF7F2] border-[#30251F]'
                        : 'bg-[#FFFCF8] border-[#E8D9C5] hover:border-[#B69A68]'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="radio"
                        name="payment-choice"
                        checked={paymentChoice === 'cod'}
                        onChange={() => {
                          setPaymentChoice('cod');
                          setStepError(null);
                        }}
                        className="mt-1 accent-[#30251F]"
                      />
                      <div className="flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#30251F]">
                            <Package className="w-4 h-4 text-[#B69A68]" />
                            <span>Cash on Delivery (COD)</span>
                          </span>
                          <span className="text-[11px] uppercase tracking-[0.12em] text-[#30251F]/60">
                            Pay at Doorstep
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-[#30251F]/70">
                          Pay via cash or doorstep UPI scan upon receiving your
                          velvet-packed parcel.
                        </p>
                      </div>
                    </div>
                  </label>
                </div>

                {stepError && (
                  <p className="p-3.5 bg-[#F3E5DF] border border-[#B77C83] text-xs text-[#30251F]">
                    {stepError}
                  </p>
                )}

                <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setStepError(null);
                      setStep(4);
                    }}
                    className="inline-flex items-center gap-2 px-5 py-3 border border-[#E8D9C5] text-xs uppercase tracking-[0.12em] text-[#30251F] hover:border-[#B69A68]"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back</span>
                  </button>

                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleCompletePayment}
                    className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-8 py-4 bg-[#30251F] text-[#FFFCF8] text-xs font-medium tracking-[0.14em] uppercase hover:bg-[#49382F] disabled:opacity-50 transition-colors"
                  >
                    <Lock className="w-4 h-4 text-[#E8D9C5]" />
                    <span>
                      {submitting
                        ? 'Processing...'
                        : paymentChoice === 'razorpay'
                          ? `Pay ${formatPaise(cart.totals.totalPaise)} with Razorpay`
                          : `Confirm COD Order · ${formatPaise(cart.totals.totalPaise)}`}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right: Persistent Live Order Summary */}
          <aside className="lg:col-span-5 bg-[#FFFCF8] border border-[#E8D9C5] p-6 sm:p-7 lg:sticky lg:top-[120px]">
            <h2 className="font-serif text-2xl text-[#30251F] mb-5">
              Bag Summary ({cart.totals.itemCount})
            </h2>

            <ul className="divide-y divide-[#E8D9C5]/75 max-h-[340px] overflow-y-auto pr-1">
              {cart.items.map((item) => (
                <li key={item.id} className="py-3 first:pt-0 flex gap-3.5">
                  <div className="w-16 h-20 shrink-0 overflow-hidden border border-[#E8D9C5]">
                    <LuxuryImage
                      src={item.displayImage || item.product.imageUrl}
                      alt={item.displayName}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-serif text-[15px] text-[#30251F] line-clamp-2">
                      {item.displayName}
                    </p>
                    <p className="text-[11px] text-[#30251F]/60 mt-0.5">
                      Size {item.selectedSize}
                      {item.selectedBangleSize
                        ? ` · Bangle ${item.selectedBangleSize}`
                        : ''}{' '}
                      · Qty {item.quantity}
                    </p>
                  </div>
                  <span className="text-sm font-semibold text-[#30251F] tabular-nums shrink-0">
                    {formatPaise(item.unitPricePaise * item.quantity)}
                  </span>
                </li>
              ))}
            </ul>

            <div className="mt-5 pt-5 border-t border-[#E8D9C5] space-y-2 text-sm tabular-nums">
              <div className="flex justify-between text-[#30251F]/75">
                <span>Subtotal</span>
                <span>{formatPaise(cart.totals.subtotalPaise)}</span>
              </div>
              {cart.totals.savingsPaise > 0 && (
                <div className="flex justify-between text-[#B77C83]">
                  <span>Matching Set Savings</span>
                  <span>−{formatPaise(cart.totals.savingsPaise)}</span>
                </div>
              )}
              {cart.totals.couponDiscountPaise > 0 && (
                <div className="flex justify-between text-[#8A6E43]">
                  <span>Coupon ({cart.totals.appliedCouponCode})</span>
                  <span>−{formatPaise(cart.totals.couponDiscountPaise)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#30251F]/75">
                <span>
                  {shippingMethod === 'express'
                    ? 'Express Air Shipping'
                    : 'Standard Shipping'}
                </span>
                <span>
                  {cart.totals.shippingPaise === 0
                    ? 'Complimentary'
                    : formatPaise(cart.totals.shippingPaise)}
                </span>
              </div>
              <div className="flex justify-between pt-3 border-t border-[#E8D9C5] text-base font-semibold text-[#30251F]">
                <span>Total Payable</span>
                <span>{formatPaise(cart.totals.totalPaise)}</span>
              </div>
            </div>

            <div className="mt-6 pt-5 border-t border-[#E8D9C5] space-y-2 text-xs text-[#30251F]/70">
              <p className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#B69A68] shrink-0" />
                <span>256-bit encrypted &amp; server-verified payments</span>
              </p>
              <p className="flex items-center gap-2">
                <Truck className="w-4 h-4 text-[#B69A68] shrink-0" />
                <span>Insured pan-India dispatch with live tracking</span>
              </p>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
