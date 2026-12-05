// All monetary values across database, API, and calculations are integer PAISE (1 INR = 100 paise)
export const FREE_SHIPPING_THRESHOLD_PAISE = 299900; // ₹2,999.00
export const STANDARD_SHIPPING_FEE_PAISE = 14900; // ₹149.00
export const EXPRESS_SHIPPING_FEE_PAISE = 29900; // ₹299.00

// Legacy aliases kept in sync for clarity
export const FREE_SHIPPING_THRESHOLD_INR = 2999;
export const STANDARD_SHIPPING_FEE_INR = 149;

export type ShippingMethodKey = 'standard' | 'express';

export type PriceRangeKey =
  | 'all'
  | 'under-999'
  | '999-1999'
  | '1999-2999'
  | 'above-2999';

export type OccasionKey = 'all' | 'Official' | 'Casual' | 'Ethnic' | 'Festive';

export interface PricedLineItemPaise {
  unitPricePaise: number;
  originalUnitPricePaise?: number | null;
  quantity: number;
}

export interface AppliedCouponRule {
  code: string;
  description: string;
  discountType: 'percent' | 'flat_paise';
  discountValue: number;
  minOrderPaise: number;
  maxDiscountPaise: number | null;
}

export interface CartTotals {
  itemCount: number;
  subtotalPaise: number;
  originalSubtotalPaise: number;
  savingsPaise: number;
  couponDiscountPaise: number;
  shippingPaise: number;
  totalPaise: number;
  amountToFreeShippingPaise: number;
  freeShippingProgressPct: number;
  appliedCouponCode: string | null;
  // Derived convenience integer INR fields
  subtotalInr: number;
  originalSubtotalInr: number;
  savingsInr: number;
  couponDiscountInr: number;
  shippingInr: number;
  totalInr: number;
  amountToFreeShippingInr: number;
}

export function paiseToInr(paise: number): number {
  if (!Number.isFinite(paise)) return 0;
  return paise / 100;
}

export function inrToPaise(inr: number): number {
  if (!Number.isFinite(inr)) return 0;
  return Math.round(inr * 100);
}

/**
 * Formats integer paise to clean Indian Rupee currency string (e.g. ₹2,299 or ₹2,299.50).
 */
export function formatPaise(paise: number): string {
  const safePaise = Number.isFinite(paise) ? Math.max(0, Math.round(paise)) : 0;
  const rupees = safePaise / 100;
  const hasFraction = safePaise % 100 !== 0;
  return `₹${rupees.toLocaleString('en-IN', {
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: hasFraction ? 2 : 0,
  })}`;
}

export const formatPaiseAsInr = formatPaise;

export function formatInr(amountInr: number): string {
  const safe = Number.isFinite(amountInr) ? Math.max(0, Math.round(amountInr)) : 0;
  return `₹${safe.toLocaleString('en-IN')}`;
}

export function calculateDiscountPct(
  pricePaise: number,
  originalPricePaise?: number | null,
): number {
  if (!originalPricePaise || originalPricePaise <= pricePaise || pricePaise < 0) {
    return 0;
  }
  return Math.round(((originalPricePaise - pricePaise) / originalPricePaise) * 100);
}

export function calculateBundleSavingsPaise(
  bundlePricePaise: number,
  individualPricesPaise: number[],
): {
  combinedIndividualPaise: number;
  savingsPaise: number;
  savingsPct: number;
} {
  const combinedIndividualPaise = individualPricesPaise.reduce(
    (sum, p) => sum + Math.max(0, Math.round(p)),
    0,
  );
  const savingsPaise = Math.max(0, combinedIndividualPaise - bundlePricePaise);
  const savingsPct =
    combinedIndividualPaise > 0
      ? Math.round((savingsPaise / combinedIndividualPaise) * 100)
      : 0;
  return { combinedIndividualPaise, savingsPaise, savingsPct };
}

export function matchesPriceRangePaise(
  pricePaise: number,
  range: PriceRangeKey,
): boolean {
  switch (range) {
    case 'under-999':
      return pricePaise < 99900;
    case '999-1999':
      return pricePaise >= 99900 && pricePaise <= 199900;
    case '1999-2999':
      return pricePaise > 199900 && pricePaise <= 299900;
    case 'above-2999':
      return pricePaise > 299900;
    case 'all':
    default:
      return true;
  }
}

export function calculateCouponDiscountPaise(
  subtotalPaise: number,
  coupon?: AppliedCouponRule | null,
): number {
  if (!coupon || subtotalPaise <= 0 || subtotalPaise < coupon.minOrderPaise) {
    return 0;
  }
  let rawDiscount = 0;
  if (coupon.discountType === 'percent') {
    rawDiscount = Math.round((subtotalPaise * coupon.discountValue) / 100);
  } else {
    rawDiscount = Math.round(coupon.discountValue);
  }
  if (coupon.maxDiscountPaise && coupon.maxDiscountPaise > 0) {
    rawDiscount = Math.min(rawDiscount, coupon.maxDiscountPaise);
  }
  return Math.max(0, Math.min(subtotalPaise, rawDiscount));
}

export function calculateCartTotalsPaise(
  items: PricedLineItemPaise[],
  options: {
    coupon?: AppliedCouponRule | null;
    shippingMethod?: ShippingMethodKey;
  } = {},
): CartTotals {
  let itemCount = 0;
  let subtotalPaise = 0;
  let originalSubtotalPaise = 0;

  for (const item of items) {
    const qty = Math.max(0, Math.floor(item.quantity));
    if (qty === 0) continue;
    itemCount += qty;
    const unit = Math.max(0, Math.round(item.unitPricePaise));
    subtotalPaise += unit * qty;
    const orig =
      item.originalUnitPricePaise && item.originalUnitPricePaise > unit
        ? Math.round(item.originalUnitPricePaise)
        : unit;
    originalSubtotalPaise += orig * qty;
  }

  const savingsPaise = Math.max(0, originalSubtotalPaise - subtotalPaise);
  const couponDiscountPaise = calculateCouponDiscountPaise(
    subtotalPaise,
    options.coupon,
  );
  const discountedSubtotalPaise = Math.max(
    0,
    subtotalPaise - couponDiscountPaise,
  );

  const method = options.shippingMethod ?? 'standard';
  let shippingPaise = 0;
  if (subtotalPaise > 0) {
    if (method === 'express') {
      shippingPaise = EXPRESS_SHIPPING_FEE_PAISE;
    } else {
      shippingPaise =
        discountedSubtotalPaise >= FREE_SHIPPING_THRESHOLD_PAISE
          ? 0
          : STANDARD_SHIPPING_FEE_PAISE;
    }
  }

  const totalPaise = discountedSubtotalPaise + shippingPaise;
  const amountToFreeShippingPaise = Math.max(
    0,
    FREE_SHIPPING_THRESHOLD_PAISE - discountedSubtotalPaise,
  );
  const freeShippingProgressPct = Math.min(
    100,
    Math.round((discountedSubtotalPaise / FREE_SHIPPING_THRESHOLD_PAISE) * 100),
  );

  return {
    itemCount,
    subtotalPaise,
    originalSubtotalPaise,
    savingsPaise,
    couponDiscountPaise,
    shippingPaise,
    totalPaise,
    amountToFreeShippingPaise,
    freeShippingProgressPct,
    appliedCouponCode:
      couponDiscountPaise > 0 && options.coupon ? options.coupon.code : null,
    subtotalInr: Math.round(subtotalPaise / 100),
    originalSubtotalInr: Math.round(originalSubtotalPaise / 100),
    savingsInr: Math.round(savingsPaise / 100),
    couponDiscountInr: Math.round(couponDiscountPaise / 100),
    shippingInr: Math.round(shippingPaise / 100),
    totalInr: Math.round(totalPaise / 100),
    amountToFreeShippingInr: Math.round(amountToFreeShippingPaise / 100),
  };
}

/**
 * Validates Indian mobile numbers: 10 digits starting with 6-9, optionally prefixed with +91 or 0.
 */
export function normalizeIndianMobile(raw: string): string | null {
  const digits = raw.replace(/[\s()-]/g, '');
  const stripped = digits.startsWith('+91')
    ? digits.slice(3)
    : digits.startsWith('91') && digits.length === 12
      ? digits.slice(2)
      : digits.startsWith('0') && digits.length === 11
        ? digits.slice(1)
        : digits;

  if (!/^[6-9]\d{9}$/.test(stripped)) {
    return null;
  }
  return `+91${stripped}`;
}

export function isValidIndianMobile(raw: string): boolean {
  return normalizeIndianMobile(raw) !== null;
}

/**
 * Validates Indian 6-digit PIN codes (first digit must be 1-9).
 */
export function isValidIndianPincode(raw: string): boolean {
  return /^[1-9]\d{5}$/.test(raw.trim());
}

/**
 * Estimates delivery window by Indian PIN code zone (metro vs non-metro).
 */
export function estimateIndianDelivery(
  pincode: string,
  baseMinDays = 3,
  baseMaxDays = 5,
): {
  valid: boolean;
  zoneLabel: string;
  standardDays: string;
  expressDays: string;
  codAvailable: boolean;
} {
  const clean = pincode.trim();
  if (!isValidIndianPincode(clean)) {
    return {
      valid: false,
      zoneLabel: 'Enter a valid 6-digit Indian PIN code',
      standardDays: `${baseMinDays}–${baseMaxDays} business days`,
      expressDays: '2–3 business days',
      codAvailable: true,
    };
  }
  const firstDigit = clean[0];
  const isMetroZone = ['1', '4', '5', '6', '7'].includes(firstDigit);
  const minD = isMetroZone ? baseMinDays : baseMinDays + 2;
  const maxD = isMetroZone ? baseMaxDays : baseMaxDays + 2;
  return {
    valid: true,
    zoneLabel: isMetroZone
      ? 'Express Metro Atelier Corridor'
      : 'Insured Pan-India Courier Network',
    standardDays: `${minD}–${maxD} business days`,
    expressDays: isMetroZone ? '1–2 business days' : '2–4 business days',
    codAvailable: true,
  };
}

export function generateOrderNumber(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const randomPart = Math.floor(100000 + Math.random() * 900000);
  return `ZL-${year}${month}-${randomPart}`;
}

export function generateInvoiceNumber(orderNumber: string): string {
  return orderNumber.replace(/^ZL-/, 'INV-ZL-');
}
