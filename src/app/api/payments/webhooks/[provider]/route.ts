import { createHash, createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';

import { getDb } from '@/lib/db';
import { markPaymentPaid } from '@/lib/payments/store';
import type { PaymentProvider } from '@/lib/payments/types';
import { createTraceId, logStepCheck } from '@/lib/stage-verification';

function safeEqual(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function verifyPayPalWebhook(request: Request, payload: unknown): Promise<boolean> {
  const webhookId = process.env.PAYPAL_WEBHOOK_ID;
  const clientId = process.env.PAYPAL_CLIENT_ID;
  const clientSecret = process.env.PAYPAL_CLIENT_SECRET;
  if (!webhookId || !clientId || !clientSecret) return false;

  const baseUrl = process.env.PAYPAL_API_BASE_URL ??
    (process.env.PAYPAL_MODE === 'live'
      ? 'https://api-m.paypal.com'
      : 'https://api-m.sandbox.paypal.com');
  const tokenResponse = await fetch(`${baseUrl}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      Authorization: 'Basic ' + Buffer.from(clientId + ':' + clientSecret).toString('base64'),
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  });
  if (!tokenResponse.ok) return false;
  const tokenBody = await tokenResponse.json() as { access_token?: string };
  if (!tokenBody.access_token) return false;

  const verificationResponse = await fetch(`${baseUrl}/v1/notifications/verify-webhook-signature`, {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + tokenBody.access_token,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      auth_algo: request.headers.get('paypal-auth-algo'),
      cert_url: request.headers.get('paypal-cert-url'),
      transmission_id: request.headers.get('paypal-transmission-id'),
      transmission_sig: request.headers.get('paypal-transmission-sig'),
      transmission_time: request.headers.get('paypal-transmission-time'),
      webhook_id: webhookId,
      webhook_event: payload,
    }),
  });
  if (!verificationResponse.ok) return false;
  const verification = await verificationResponse.json() as { verification_status?: string };
  return verification.verification_status === 'SUCCESS';
}

export async function POST(request: Request, context: { params: Promise<{ provider: string }> }) {
  const traceId = createTraceId();
  const { provider } = await context.params;
  const supported = ['paypal', 'payfast', 'lemonsqueezy'] as const;
  if (!supported.includes(provider as (typeof supported)[number])) {
    logStepCheck('payment-webhook', 'provider-validation', 'failed', { traceId, provider, status: 404 });
    return NextResponse.json({ error: 'Unsupported provider.' }, { status: 404, headers: { 'X-Trace-Id': traceId } });
  }
  logStepCheck('payment-webhook', 'provider-validation', 'passed', { traceId, provider });

  const rawBody = await request.text();
  let payload: any;
  try {
    payload = provider === 'payfast'
      ? Object.fromEntries(new URLSearchParams(rawBody))
      : JSON.parse(rawBody);
  } catch {
    logStepCheck('payment-webhook', 'payload-parse', 'failed', { traceId, provider, status: 400 });
    return NextResponse.json({ error: 'Invalid webhook payload.' }, { status: 400, headers: { 'X-Trace-Id': traceId } });
  }
  logStepCheck('payment-webhook', 'payload-parse', 'passed', { traceId, provider });

  let verified = false;
  let eventId = '';
  let providerReference = '';
  let transactionId: string | undefined;
  let amount = 0;
  let currency: 'USD' | 'ZAR' = 'USD';

  if (provider === 'lemonsqueezy') {
    const signature = request.headers.get('x-signature') ?? '';
    const secret = process.env.LEMONSQUEEZY_WEBHOOK_SECRET ?? '';
    const eventName = String(payload.meta?.event_name ?? '');
    const orderStatus = String(payload.data?.attributes?.status ?? '').toLowerCase();
    const isPaidEvent = (eventName === 'order_created' || eventName === 'order_paid') &&
      (orderStatus === '' || orderStatus === 'paid');
    verified = Boolean(secret) &&
      isPaidEvent &&
      safeEqual(signature, createHmac('sha256', secret).update(rawBody).digest('hex'));
    eventId = String(payload.data?.id ?? createHash('sha256').update(rawBody).digest('hex'));
    const customTxId = payload.meta?.custom_data?.transactionId;
    if (typeof customTxId === 'string' && customTxId.trim().length > 0) {
      transactionId = customTxId.trim();
    }
    providerReference = String(payload.meta?.custom_data?.checkoutId ?? payload.data?.id ?? '');
    amount = Number(payload.meta?.custom_data?.amount ?? payload.data?.attributes?.total ?? 0) / 100;
    currency = String(payload.data?.attributes?.currency ?? 'USD').toUpperCase() === 'ZAR' ? 'ZAR' : 'USD';
  } else if (provider === 'payfast') {
    const signature = String(payload.signature ?? '');
    const unsigned = Object.entries(payload)
      .filter(([key]) => key !== 'signature')
      .map(([key, value]) => `${key}=${encodeURIComponent(String(value)).replace(/%20/g, '+')}`)
      .join('&');
    const passphrase = process.env.PAYFAST_PASSPHRASE;
    const signed = passphrase
      ? `${unsigned}&passphrase=${encodeURIComponent(passphrase).replace(/%20/g, '+')}`
      : unsigned;
    const paymentStatus = String(payload.payment_status ?? 'COMPLETE').toUpperCase();
    verified = paymentStatus === 'COMPLETE' &&
      safeEqual(signature, createHash('md5').update(signed).digest('hex'));
    eventId = String(payload.pf_payment_id ?? createHash('sha256').update(rawBody).digest('hex'));
    providerReference = String(payload.m_payment_id ?? '');
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(providerReference)) {
      transactionId = providerReference;
    }
    amount = Number(payload.amount_gross ?? 0);
    currency = 'ZAR';
  } else {
    verified = payload.event_type?.startsWith('PAYMENT.CAPTURE.') === true &&
      await verifyPayPalWebhook(request, payload);
    eventId = String(payload.id ?? createHash('sha256').update(rawBody).digest('hex'));
    providerReference = String(
      payload.resource?.supplementary_data?.related_ids?.order_id ??
      payload.resource?.id ??
      payload.resource?.custom_id ??
      ''
    );
    amount = Number(payload.resource?.amount?.value ?? 0);
    currency = String(payload.resource?.amount?.currency_code ?? 'USD').toUpperCase() === 'ZAR' ? 'ZAR' : 'USD';
  }

  if (!verified) {
    logStepCheck('payment-webhook', 'signature-verify', 'failed', { traceId, provider, status: 401 });
    return NextResponse.json({ error: 'Invalid webhook signature.' }, { status: 401, headers: { 'X-Trace-Id': traceId } });
  }
  logStepCheck('payment-webhook', 'signature-verify', 'passed', { traceId, provider });

  if ((!providerReference && !transactionId) || !eventId || amount <= 0) {
    logStepCheck('payment-webhook', 'field-validation', 'failed', { traceId, provider, status: 400 });
    return NextResponse.json({ error: 'Incomplete payment event.' }, { status: 400, headers: { 'X-Trace-Id': traceId } });
  }
  logStepCheck('payment-webhook', 'field-validation', 'passed', { traceId, provider });

  const db = await getDb();
  const existingEvent = await db.query(
    `SELECT id FROM public.payment_webhook_events
     WHERE provider = $1 AND event_id = $2
     LIMIT 1`,
    [provider, eventId]
  );
  if (existingEvent.rows.length > 0) {
    logStepCheck('payment-webhook', 'idempotency-dedup', 'skipped', { traceId, provider, reason: 'duplicate' });
    return NextResponse.json({ received: true, duplicate: true }, { headers: { 'X-Trace-Id': traceId } });
  }

  const inserted = await db.query(
    `INSERT INTO public.payment_webhook_events (id, provider, event_id)
     VALUES ($1, $2, $3)
     ON CONFLICT (provider, event_id) DO NOTHING
     RETURNING id`,
    [randomUUID(), provider, eventId]
  );
  if (inserted.rows.length === 0) {
    logStepCheck('payment-webhook', 'idempotency-dedup', 'skipped', { traceId, provider, reason: 'duplicate' });
    return NextResponse.json({ received: true, duplicate: true }, { headers: { 'X-Trace-Id': traceId } });
  }
  logStepCheck('payment-webhook', 'idempotency-dedup', 'passed', { traceId, provider });

  const paid = await markPaymentPaid(db, {
    provider: provider as PaymentProvider,
    providerReference,
    transactionId,
    amount,
    currency,
  });
  if (!paid) {
    logStepCheck('payment-webhook', 'mark-paid', 'failed', { traceId, provider, status: 409 });
    return NextResponse.json({ error: 'Payment transaction mismatch.' }, { status: 409, headers: { 'X-Trace-Id': traceId } });
  }
  logStepCheck('payment-webhook', 'completed', 'passed', {
    traceId,
    provider,
    transactionId: paid.transaction.id,
  });
  return NextResponse.json({ received: true, transactionId: paid.transaction.id }, { headers: { 'X-Trace-Id': traceId } });
}
