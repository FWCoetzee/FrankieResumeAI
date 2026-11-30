import { NextResponse } from 'next/server';
import { z } from 'zod';

import { getDb } from '@/lib/db';
import { verifyOwnedActiveResume } from '@/lib/resume-owner';
import { getAnonymousOwnerHashFromRequest } from '@/lib/anonymous-session';
import { getPaymentProvider } from '@/lib/payments/factory';
import {
  getMarketPaymentConfig,
  inferPaymentMarket,
  isKnownPaymentProvider,
  resolvePaymentProvider,
} from '@/lib/payments/routing';
import { PaymentProviderUnavailableError } from '@/lib/payments/types';
import { createPaymentTransaction, issuePaidDownloadToken, markPaymentRedirected } from '@/lib/payments/store';
import { createTraceId, logStepCheck } from '@/lib/stage-verification';

const createPaymentSchema = z.object({
  resumeId: z.coerce.number().int().positive(),
  provider: z.string().optional(),
  paymentMethod: z.enum(['card', 'gateway']).optional(),
});

export async function POST(request: Request) {
  const traceId = createTraceId();
  const ownerHash = getAnonymousOwnerHashFromRequest(request);
  if (!ownerHash) {
    logStepCheck('payment-create', 'session', 'failed', { traceId, status: 401 });
    return NextResponse.json({ error: 'Anonymous session required.' }, { status: 401, headers: { 'X-Trace-Id': traceId } });
  }
  logStepCheck('payment-create', 'session', 'passed', { traceId });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    logStepCheck('payment-create', 'input-validation', 'failed', { traceId, status: 400, reason: 'invalid-json' });
    return NextResponse.json({ error: 'Invalid payment request.' }, { status: 400, headers: { 'X-Trace-Id': traceId } });
  }

  const parsed = createPaymentSchema.safeParse(body);
  if (!parsed.success) {
    logStepCheck('payment-create', 'input-validation', 'failed', { traceId, status: 400 });
    return NextResponse.json({ error: 'Invalid payment request.', details: parsed.error.flatten() }, { status: 400, headers: { 'X-Trace-Id': traceId } });
  }
  const resumeId = parsed.data.resumeId;
  logStepCheck('payment-create', 'input-validation', 'passed', { traceId, resumeId });

  const db = await getDb();
  if (!(await verifyOwnedActiveResume(db, resumeId, ownerHash))) {
    logStepCheck('payment-create', 'ownership', 'failed', { traceId, resumeId, status: 403 });
    return NextResponse.json({ error: 'You do not own this resume.' }, { status: 403, headers: { 'X-Trace-Id': traceId } });
  }
  logStepCheck('payment-create', 'ownership', 'passed', { traceId, resumeId });

  const existingPaid = await issuePaidDownloadToken(db, resumeId, ownerHash);
  if (existingPaid) {
    logStepCheck('payment-create', 'existing-paid-check', 'passed', {
      traceId,
      resumeId,
      transactionId: existingPaid.transaction.id,
      provider: existingPaid.transaction.provider,
    });
    return NextResponse.json({
      alreadyPaid: true,
      transactionId: existingPaid.transaction.id,
      provider: existingPaid.transaction.provider,
      downloadToken: existingPaid.downloadToken,
      downloadUrl: `/api/resumes/export?token=${encodeURIComponent(existingPaid.downloadToken)}`,
      amount: Number(existingPaid.transaction.amount),
      currency: existingPaid.transaction.currency,
    }, { headers: { 'X-Trace-Id': traceId } });
  }

  const country = request.headers.get('cf-ipcountry') ??
    request.headers.get('x-vercel-ip-country') ??
    request.headers.get('x-country-code');
  const market = inferPaymentMarket(country);
  const marketConfig = getMarketPaymentConfig(market);
  const preferredProvider = isKnownPaymentProvider(parsed.data.provider)
    ? parsed.data.provider
    : undefined;
  const provider = resolvePaymentProvider(market, preferredProvider, parsed.data.paymentMethod ?? 'gateway');
  logStepCheck('payment-create', 'provider-routing', 'passed', { traceId, resumeId, provider, status: market });

  const adapter = getPaymentProvider(provider);

  if (!adapter.isConfigured()) {
    logStepCheck('payment-create', 'provider-configured', 'failed', { traceId, resumeId, provider, status: 503 });
    return NextResponse.json({
      error: `${provider} is unavailable.`,
      alternatives: marketConfig.providers.filter((candidate) => {
        if (candidate === provider) return false;
        return getPaymentProvider(candidate).isConfigured();
      }),
      amount: marketConfig.amount,
      currency: marketConfig.currency,
    }, { status: 503, headers: { 'X-Trace-Id': traceId } });
  }
  logStepCheck('payment-create', 'provider-configured', 'passed', { traceId, resumeId, provider });

  const origin = new URL(request.url).origin;
  try {
    const transaction = await createPaymentTransaction(db, {
      resumeId,
      ownerHash,
      provider,
      amount: marketConfig.amount,
      currency: marketConfig.currency,
    });
    logStepCheck('payment-create', 'transaction-create', 'passed', {
      traceId,
      resumeId,
      transactionId: transaction.id,
      provider,
    });

    const checkout = await adapter.createCheckout({
      transactionId: transaction.id,
      resumeId,
      ownerHash,
      provider,
      amount: marketConfig.amount,
      currency: marketConfig.currency,
      returnUrl: `${origin}/payment/complete?resumeId=${encodeURIComponent(String(resumeId))}`,
      cancelUrl: `${origin}/payment/cancelled?resumeId=${encodeURIComponent(String(resumeId))}`,
    });
    logStepCheck('payment-create', 'gateway-checkout', 'passed', {
      traceId,
      resumeId,
      transactionId: transaction.id,
      provider,
    });

    await markPaymentRedirected(db, transaction.id, checkout.providerReference);
    logStepCheck('payment-create', 'completed', 'passed', {
      traceId,
      resumeId,
      transactionId: transaction.id,
      provider,
    });

    return NextResponse.json({
      transactionId: transaction.id,
      provider: checkout.provider,
      checkoutUrl: checkout.checkoutUrl,
      method: checkout.method ?? 'GET',
      fields: checkout.fields,
      providerReference: checkout.providerReference,
      amount: marketConfig.amount,
      currency: marketConfig.currency,
    }, { headers: { 'X-Trace-Id': traceId } });
  } catch (error) {
    logStepCheck('payment-create', 'gateway-checkout', 'failed', { traceId, resumeId, provider, status: 502 });
    if (error instanceof PaymentProviderUnavailableError) {
      return NextResponse.json({ error: error.message }, { status: 503, headers: { 'X-Trace-Id': traceId } });
    }
    console.error(`[payment:create] provider=${provider} traceId=${traceId}`, error);
    return NextResponse.json({ error: `${provider} could not start checkout.` }, { status: 502, headers: { 'X-Trace-Id': traceId } });
  }
}
