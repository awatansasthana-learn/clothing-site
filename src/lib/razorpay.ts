import crypto from 'node:crypto';

export interface RazorpayOrderCreateResponse {
  id: string;
  entity: string;
  amount: number;
  amount_paid: number;
  amount_due: number;
  currency: string;
  receipt: string;
  status: string;
}

export interface RazorpayPaymentFetchResponse {
  id: string;
  entity: string;
  amount: number;
  currency: string;
  status: 'created' | 'authorized' | 'captured' | 'refunded' | 'failed';
  order_id: string | null;
  method: string | null;
  captured: boolean;
  email?: string;
  contact?: string;
}

export function getRazorpayConfig() {
  const keyId = (process.env.RAZORPAY_KEY_ID || '').trim();
  const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
  const webhookSecret = (process.env.RAZORPAY_WEBHOOK_SECRET || '').trim();

  return {
    keyId,
    keySecret,
    webhookSecret,
    configured: Boolean(keyId && keySecret),
    webhookConfigured: Boolean(webhookSecret),
    isTestMode: keyId.startsWith('rzp_test_'),
  };
}

function getBasicAuthHeader(keyId: string, keySecret: string): string {
  const encoded = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
  return `Basic ${encoded}`;
}

export async function createRazorpayOrder(params: {
  amountPaise: number;
  receipt: string;
  notes?: Record<string, string>;
}): Promise<RazorpayOrderCreateResponse> {
  const cfg = getRazorpayConfig();
  if (!cfg.configured) {
    throw new Error(
      'Razorpay test keys are not configured on the server. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in your environment secrets to enable live Razorpay checkout.',
    );
  }

  const response = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: getBasicAuthHeader(cfg.keyId, cfg.keySecret),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: Math.round(params.amountPaise),
      currency: 'INR',
      receipt: params.receipt,
      payment_capture: 1,
      notes: params.notes ?? {},
    }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const desc =
      data?.error?.description ||
      data?.error?.reason ||
      'Razorpay order creation failed.';
    throw new Error(`Razorpay error: ${desc}`);
  }

  return data as RazorpayOrderCreateResponse;
}

export async function fetchRazorpayPayment(
  paymentId: string,
): Promise<RazorpayPaymentFetchResponse> {
  const cfg = getRazorpayConfig();
  if (!cfg.configured) {
    throw new Error('Razorpay credentials are not configured on the server.');
  }

  const safeId = paymentId.trim();
  if (!/^pay_[A-Za-z0-9]+$/.test(safeId)) {
    throw new Error('Invalid Razorpay payment identifier.');
  }

  const response = await fetch(
    `https://api.razorpay.com/v1/payments/${encodeURIComponent(safeId)}`,
    {
      method: 'GET',
      headers: {
        Authorization: getBasicAuthHeader(cfg.keyId, cfg.keySecret),
      },
    },
  );

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const desc =
      data?.error?.description || 'Unable to verify payment status with Razorpay.';
    throw new Error(desc);
  }
  return data as RazorpayPaymentFetchResponse;
}

export function verifyRazorpayPaymentSignature(params: {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
  secretOverride?: string;
}): boolean {
  const secret = (
    params.secretOverride ??
    process.env.RAZORPAY_KEY_SECRET ??
    ''
  ).trim();
  if (!secret || !params.razorpaySignature) return false;

  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${params.razorpayOrderId}|${params.razorpayPaymentId}`)
    .digest('hex');

  const expectedBuf = Buffer.from(expected, 'utf8');
  const receivedBuf = Buffer.from(params.razorpaySignature.trim(), 'utf8');
  if (expectedBuf.length !== receivedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, receivedBuf);
}

export function verifyRazorpayWebhookSignature(params: {
  rawBody: Buffer | string;
  signatureHeader: string;
  secretOverride?: string;
}): boolean {
  const secret = (
    params.secretOverride ??
    process.env.RAZORPAY_WEBHOOK_SECRET ??
    ''
  ).trim();
  if (!secret || !params.signatureHeader) return false;

  const expected = crypto
    .createHmac('sha256', secret)
    .update(params.rawBody)
    .digest('hex');

  const expectedBuf = Buffer.from(expected, 'utf8');
  const receivedBuf = Buffer.from(params.signatureHeader.trim(), 'utf8');
  if (expectedBuf.length !== receivedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, receivedBuf);
}
