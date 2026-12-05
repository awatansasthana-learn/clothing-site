import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateBundleSavingsPaise,
  calculateCartTotalsPaise,
  calculateCouponDiscountPaise,
  calculateDiscountPct,
  estimateIndianDelivery,
  EXPRESS_SHIPPING_FEE_PAISE,
  formatPaise,
  FREE_SHIPPING_THRESHOLD_PAISE,
  generateOrderNumber,
  isValidIndianMobile,
  isValidIndianPincode,
  matchesPriceRangePaise,
  normalizeIndianMobile,
  STANDARD_SHIPPING_FEE_PAISE,
} from './commerce.ts';

test('formatPaise formats integer paise in Indian numbering system cleanly', () => {
  assert.equal(formatPaise(0), '₹0');
  assert.equal(formatPaise(89900), '₹899');
  assert.equal(formatPaise(269900), '₹2,699');
  assert.equal(formatPaise(269950), '₹2,699.50');
  assert.equal(formatPaise(12499900), '₹1,24,999');
});

test('calculateDiscountPct computes accurate discount percentage in paise', () => {
  assert.equal(calculateDiscountPct(229900, 279900), 18);
  assert.equal(calculateDiscountPct(150000, 150000), 0);
  assert.equal(calculateDiscountPct(150000, null), 0);
});

test('calculateBundleSavingsPaise computes combined value and savings in paise', () => {
  const result = calculateBundleSavingsPaise(269900, [229900, 109900]);
  assert.equal(result.combinedIndividualPaise, 339800);
  assert.equal(result.savingsPaise, 69900);
  assert.equal(result.savingsPct, 21);
});

test('matchesPriceRangePaise partitions every configured price tier cleanly', () => {
  assert.equal(matchesPriceRangePaise(89900, 'under-999'), true);
  assert.equal(matchesPriceRangePaise(99900, 'under-999'), false);
  assert.equal(matchesPriceRangePaise(99900, '999-1999'), true);
  assert.equal(matchesPriceRangePaise(199900, '999-1999'), true);
  assert.equal(matchesPriceRangePaise(200000, '1999-2999'), true);
  assert.equal(matchesPriceRangePaise(299900, '1999-2999'), true);
  assert.equal(matchesPriceRangePaise(300000, 'above-2999'), true);
});

test('calculateCouponDiscountPaise enforces minOrderPaise and maxDiscountPaise', () => {
  const pctCoupon = {
    code: 'ZARI10',
    description: '10% off above ₹1,500',
    discountType: 'percent' as const,
    discountValue: 10,
    minOrderPaise: 150000,
    maxDiscountPaise: 50000,
  };
  assert.equal(calculateCouponDiscountPaise(120000, pctCoupon), 0);
  assert.equal(calculateCouponDiscountPaise(200000, pctCoupon), 20000);
  assert.equal(calculateCouponDiscountPaise(900000, pctCoupon), 50000);

  const flatCoupon = {
    code: 'FESTIVE500',
    description: '₹500 off above ₹3,500',
    discountType: 'flat_paise' as const,
    discountValue: 50000,
    minOrderPaise: 350000,
    maxDiscountPaise: null,
  };
  assert.equal(calculateCouponDiscountPaise(349900, flatCoupon), 0);
  assert.equal(calculateCouponDiscountPaise(400000, flatCoupon), 50000);
});

test('calculateCartTotalsPaise handles shipping methods, coupons, and thresholds', () => {
  const belowThreshold = calculateCartTotalsPaise([
    { unitPricePaise: 149900, originalUnitPricePaise: 189900, quantity: 1 },
  ]);
  assert.equal(belowThreshold.itemCount, 1);
  assert.equal(belowThreshold.subtotalPaise, 149900);
  assert.equal(belowThreshold.savingsPaise, 40000);
  assert.equal(belowThreshold.shippingPaise, STANDARD_SHIPPING_FEE_PAISE);
  assert.equal(
    belowThreshold.totalPaise,
    149900 + STANDARD_SHIPPING_FEE_PAISE,
  );
  assert.equal(
    belowThreshold.amountToFreeShippingPaise,
    FREE_SHIPPING_THRESHOLD_PAISE - 149900,
  );

  const expressAboveThreshold = calculateCartTotalsPaise(
    [{ unitPricePaise: 200000, originalUnitPricePaise: 250000, quantity: 2 }],
    {
      shippingMethod: 'express',
      coupon: {
        code: 'ZARI10',
        description: '10% off',
        discountType: 'percent',
        discountValue: 10,
        minOrderPaise: 150000,
        maxDiscountPaise: 50000,
      },
    },
  );
  assert.equal(expressAboveThreshold.couponDiscountPaise, 40000);
  assert.equal(expressAboveThreshold.shippingPaise, EXPRESS_SHIPPING_FEE_PAISE);
  assert.equal(
    expressAboveThreshold.totalPaise,
    400000 - 40000 + EXPRESS_SHIPPING_FEE_PAISE,
  );
});

test('Indian mobile number and PIN code validators work accurately', () => {
  assert.equal(normalizeIndianMobile('98450 12345'), '+919845012345');
  assert.equal(normalizeIndianMobile('+91 81234-56789'), '+918123456789');
  assert.equal(normalizeIndianMobile('07890123456'), '+917890123456');
  assert.equal(isValidIndianMobile('5123456789'), false);
  assert.equal(isValidIndianMobile('98450'), false);

  assert.equal(isValidIndianPincode('560038'), true);
  assert.equal(isValidIndianPincode('110001'), true);
  assert.equal(isValidIndianPincode('056003'), false);
  assert.equal(isValidIndianPincode('56003'), false);

  const metro = estimateIndianDelivery('560038');
  assert.equal(metro.valid, true);
  assert.equal(metro.standardDays, '3–5 business days');
});

test('generateOrderNumber uses expected brand prefix and pattern', () => {
  const orderNo = generateOrderNumber(new Date('2026-11-15T00:00:00Z'));
  assert.match(orderNo, /^ZL-202611-\d{6}$/);
});
