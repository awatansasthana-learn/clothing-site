import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
} from './razorpay.ts';
import {
  hashPassword,
  signCustomerToken,
  verifyCustomerToken,
  verifyPassword,
} from './sessionAuth.ts';

test('Razorpay payment signature verification accepts valid HMAC-SHA256 and rejects tampered payloads', () => {
  const secret = 'rzp_test_secret_unit_12345';
  const orderId = 'order_Test987654321';
  const paymentId = 'pay_Test123456789';

  const validSig = crypto
    .createHmac('sha256', secret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');

  assert.equal(
    verifyRazorpayPaymentSignature({
      razorpayOrderId: orderId,
      razorpayPaymentId: paymentId,
      razorpaySignature: validSig,
      secretOverride: secret,
    }),
    true,
  );

  assert.equal(
    verifyRazorpayPaymentSignature({
      razorpayOrderId: orderId,
      razorpayPaymentId: 'pay_Tampered999',
      razorpaySignature: validSig,
      secretOverride: secret,
    }),
    false,
  );

  assert.equal(
    verifyRazorpayPaymentSignature({
      razorpayOrderId: orderId,
      razorpayPaymentId: paymentId,
      razorpaySignature: 'invalid_sig',
      secretOverride: secret,
    }),
    false,
  );
});

test('Razorpay raw-body webhook signature verification validates exact bytes', () => {
  const webhookSecret = 'whsec_test_zari_loom_999';
  const rawBody = Buffer.from(
    JSON.stringify({
      event: 'payment.captured',
      payload: { payment: { entity: { id: 'pay_1', order_id: 'order_1' } } },
    }),
    'utf8',
  );

  const validHeader = crypto
    .createHmac('sha256', webhookSecret)
    .update(rawBody)
    .digest('hex');

  assert.equal(
    verifyRazorpayWebhookSignature({
      rawBody,
      signatureHeader: validHeader,
      secretOverride: webhookSecret,
    }),
    true,
  );

  assert.equal(
    verifyRazorpayWebhookSignature({
      rawBody: Buffer.from('{"event":"payment.captured","tampered":true}'),
      signatureHeader: validHeader,
      secretOverride: webhookSecret,
    }),
    false,
  );
});

test('scrypt password hashing verifies correct passwords and rejects wrong ones', () => {
  const hashed = hashPassword('AtelierSilk#2026');
  assert.ok(hashed.includes(':'));
  assert.equal(verifyPassword('AtelierSilk#2026', hashed), true);
  assert.equal(verifyPassword('WrongPassword!2026', hashed), false);
});

test('customer Bearer token signs, verifies, and rejects tampered or expired tokens', () => {
  const token = signCustomerToken(
    {
      uid: 'usr_abc123',
      email: 'ananya@example.com',
      displayName: 'Ananya Verma',
      authProvider: 'email',
    },
    300,
  );

  const decoded = verifyCustomerToken(token);
  assert.ok(decoded);
  assert.equal(decoded?.uid, 'usr_abc123');
  assert.equal(decoded?.email, 'ananya@example.com');

  const tampered = `${token.slice(0, -4)}AAAA`;
  assert.equal(verifyCustomerToken(tampered), null);

  const expired = signCustomerToken(
    {
      uid: 'usr_abc123',
      email: 'ananya@example.com',
      displayName: 'Ananya Verma',
      authProvider: 'email',
    },
    -10,
  );
  assert.equal(verifyCustomerToken(expired), null);
});
